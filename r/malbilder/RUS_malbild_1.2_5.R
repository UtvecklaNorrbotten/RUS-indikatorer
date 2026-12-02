# ---- HTTP-svar från Lantmäteriets NGP ----

ngp_json <- function(begaran, steg) {
  svar <- begaran |>
    httr2::req_error(is_error = function(resp) FALSE) |>
    httr2::req_perform()
  status <- httr2::resp_status(svar)
  if (status < 200L || status >= 300L) {
    fel <- tryCatch(httr2::resp_body_json(svar, simplifyVector = FALSE),
                    error = function(e) NULL)
    kod <- NULL
    if (is.list(fel)) {
      kod <- fel$code
      if (is.null(kod) && is.list(fel$fault)) kod <- fel$fault$code
      if (is.null(kod)) kod <- fel$error
    }
    # Logga bara kända felkoder. Svarstext, token och nycklar ska stanna utanför loggen.
    tillaten_kod <- length(kod) == 1L && (is.numeric(kod) || is.character(kod)) &&
      !is.na(kod) && grepl(
        "^(10[0-9]{4}|900[0-9]{3}|invalid_client|unauthorized_client|invalid_scope|invalid_grant|invalid_request|access_denied|unsupported_grant_type)$",
        as.character(kod)
      )
    stop("NGP ", steg, ": HTTP ", status,
         if (tillaten_kod) paste0(" (", kod, ")") else "", ".", call. = FALSE)
  }
  httr2::resp_body_json(svar, simplifyVector = FALSE)
}

# ---- Autentisera mot Lantmäteriets NGP ----

ngp_url <- "https://api.lantmateriet.se/distribution/geodatakatalog/sokning/v1/detaljplan/v2"
token <- httr2::request("https://apimanager.lantmateriet.se/oauth2/token") |>
  httr2::req_auth_basic(Sys.getenv("NGP_CLIENT_ID"), Sys.getenv("NGP_CLIENT_SECRET")) |>
  httr2::req_body_form(grant_type = "client_credentials") |>
  httr2::req_options(followlocation = 0L) |>
  httr2::req_timeout(30) |>
  ngp_json("POST /oauth2/token (Client Credentials)")
stopifnot(is.character(token$access_token), length(token$access_token) == 1L,
          nzchar(token$access_token))
message("NGP POST /oauth2/token: åtkomsttoken utfärdad.")

ngp_anrop <- function(sokvag) {
  httr2::request(paste0(ngp_url, sokvag)) |>
    httr2::req_auth_bearer_token(token$access_token) |>
    httr2::req_options(followlocation = 0L) |>
    httr2::req_timeout(60) |>
    httr2::req_retry(max_tries = 3)
}

# ---- Räkna unika planobjekt per kommun ----

kommuner <- unlist(installningar$regionCodes, use.names = FALSE)
katalog <- ngp_anrop("/collections") |>
  ngp_json("GET /collections")
stopifnot(is.list(katalog$collections), length(katalog$collections) > 0L)
message("NGP GET /collections: katalog hämtad.")
samlingar <- vapply(katalog$collections, function(x) x$id, "")
stopifnot(!anyDuplicated(samlingar), any(kommuner %in% samlingar))

planantal <- function(kommun) {
  if (!kommun %in% samlingar) {
    return(0L)
  }

  sokning <- ngp_anrop("/search") |>
    httr2::req_body_json(list(
      collections = list(kommun),
      limit = 500L,
      query = list("feature.typ" = list(eq = "detaljplan"))
    ))

  efter_id <- character()
  referenser <- character()
  plan_id <- character()
  repeat {
    begaran <- if (length(efter_id)) httr2::req_url_query(sokning, afterId = efter_id) else sokning
    sida <- ngp_json(begaran, paste0("POST /search (kommun ", kommun, ")"))
    stopifnot(identical(sida$type, "FeatureCollection"), is.list(sida$features))
    objekten <- sida$features

    referens_id <- vapply(objekten, function(x) x$id, "")
    stopifnot(all(nzchar(referens_id)), !anyDuplicated(c(referenser, referens_id)))
    referenser <- c(referenser, referens_id)
    plan_id <- c(plan_id, vapply(objekten, function(x) {
      stopifnot(identical(x$properties$feature$typ, "detaljplan"))
      x$properties$detaljplan$objektidentitet
    }, ""))

    nasta <- any(vapply(sida$links, function(x) identical(x$rel, "next"), FALSE))
    if (!nasta) {
      if (!is.null(sida$numberMatched)) {
        stopifnot(length(referenser) == sida$numberMatched)
      }
      break
    }
    stopifnot(length(referens_id) > 0L)
    efter_id <- tail(referens_id, 1L)
  }
  stopifnot(all(nzchar(plan_id)))
  length(unique(plan_id))
}

# ---- Spara årets senaste ögonblicksbild och behåll äldre mätår ----

mat_ar <- as.integer(format(Sys.time(), "%Y", tz = "Europe/Stockholm"))
detaljplaner <- tibble(
  Ar = mat_ar,
  Regionkod = kommuner,
  Varde = vapply(kommuner, planantal, 0L, USE.NAMES = FALSE)
)
tidigare_fil <- file.path("1.2", "5", "data.json")
if (file.exists(tidigare_fil)) {
  tidigare <- jsonlite::read_json(tidigare_fil)
  tidigare_ar <- as.integer(unlist(tidigare$years))
  stopifnot(tidigare$version == 2L, identical(tidigare$dataset, installningar$dataset),
            all(tidigare_ar <= mat_ar))
  historik <- bind_rows(lapply(tidigare$series, function(serie) {
    tibble(Ar = tidigare_ar, Regionkod = serie[[1L]],
           Varde = vapply(serie[[2L]], function(x) if (is.null(x)) NA_real_ else x, 0))
  }))
  detaljplaner <- bind_rows(filter(historik, Ar < mat_ar), detaljplaner)
}
detaljplaner <- left_join(detaljplaner, select(region_tabell, Regionkod, Region), by = "Regionkod")

attr(detaljplaner, "dataset_metadata") <- tibble(
  Kalla_id = "NGP Detaljplan", Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(detaljplaner, "styrande_kalla") <- "NGP Detaljplan"
attr(detaljplaner, "tillganglighetsdatum") <- as.Date(NA_character_)

list(Digitala_detaljplaner = detaljplaner)
