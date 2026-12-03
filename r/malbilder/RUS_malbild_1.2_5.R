# ---- Läs ett JSON-svar från Lantmäteriets NGP ----

ngp_json <- function(begaran, steg) {
  svar <- begaran |>
    httr2::req_options(followlocation = 0L) |>
    httr2::req_error(is_error = function(resp) FALSE) |>
    httr2::req_perform()
  status <- httr2::resp_status(svar)
  if (status < 200L || status >= 300L) {
    # Logga endast status och kända felkoder. Ett felsvar kan innehålla känslig information.
    fel <- tryCatch(httr2::resp_body_json(svar, simplifyVector = FALSE), error = function(e) NULL)
    kod <- NULL
    if (is.list(fel)) {
      kod <- fel$code
      if (is.null(kod) && is.list(fel$fault)) kod <- fel$fault$code
      if (is.null(kod)) kod <- fel$error
    }
    godkand <- length(kod) == 1L && (is.numeric(kod) || is.character(kod)) && !is.na(kod) &&
      grepl("^(10[0-9]{4}|900[0-9]{3}|invalid_client|unauthorized_client|invalid_scope|invalid_grant|invalid_request|access_denied|unsupported_grant_type)$", kod)
    text <- paste0("NGP ", steg, " gav HTTP ", status, if (godkand) paste0(" (", kod, ")"), ".")
    stop(errorCondition(text, class = "ngp_httpfel"))
  }
  httr2::resp_body_json(svar, simplifyVector = FALSE)
}

# ---- Räkna unika detaljplaner i de valda kommunernas samlingar ----

hamta_ngp <- function(kommuner) {
  token <- httr2::request("https://apimanager.lantmateriet.se/oauth2/token") |>
    httr2::req_auth_basic(Sys.getenv("NGP_CLIENT_ID"), Sys.getenv("NGP_CLIENT_SECRET")) |>
    httr2::req_body_form(grant_type = "client_credentials") |>
    httr2::req_timeout(30) |>
    ngp_json("POST /oauth2/token")
  stopifnot(is.character(token$access_token), length(token$access_token) == 1L,
            nzchar(token$access_token))

  url <- "https://api.lantmateriet.se/distribution/geodatakatalog/sokning/v1/detaljplan/v2/search"
  sidstorlek <- 500L
  sokning <- httr2::request(url) |>
    httr2::req_auth_bearer_token(token$access_token) |>
    httr2::req_body_json(list(collections = as.list(kommuner), limit = sidstorlek,
                              query = list("feature.typ" = list(eq = "detaljplan")))) |>
    httr2::req_timeout(60) |>
    httr2::req_retry(max_tries = 3)

  begaran <- sokning
  referenser <- character()
  planer <- tibble(Regionkod = character(), Plan = character())
  totalt <- NULL
  repeat {
    sida <- ngp_json(begaran, "POST /search")
    stopifnot(identical(sida$type, "FeatureCollection"), is.list(sida$features),
              is.null(sida$links) || is.list(sida$links))
    if (!is.null(sida$numberMatched)) {
      stopifnot(is.null(totalt) || totalt == sida$numberMatched)
      totalt <- sida$numberMatched
    }
    objekt <- sida$features
    id <- vapply(objekt, function(x) x$id, "")
    referenser <- c(referenser, id)
    stopifnot(all(nzchar(id)), !anyDuplicated(referenser))
    rader <- tibble(
      Regionkod = vapply(objekt, function(x) x$collection, ""),
      Plan = vapply(objekt, function(x) {
        stopifnot(identical(x$properties$feature$typ, "detaljplan"))
        x$properties$detaljplan$objektidentitet
      }, "")
    )
    stopifnot(all(rader$Regionkod %in% kommuner), all(nzchar(rader$Plan)))
    planer <- bind_rows(planer, rader)
    har_nasta <- any(vapply(sida$links, function(x) identical(x$rel, "next"), FALSE))
    if (!har_nasta && (length(id) < sidstorlek || isTRUE(length(referenser) == totalt))) break
    stopifnot(length(id) > 0L)
    begaran <- httr2::req_url_query(sokning, afterId = tail(id, 1L))
  }
  stopifnot(is.null(totalt) || length(referenser) == totalt,
            length(referenser) > 0L || identical(as.integer(totalt), 0L))
  planer <- distinct(planer, Regionkod, Plan)
  as.integer(table(factor(planer$Regionkod, levels = kommuner)))
}

# ---- Läs den offentliga NGP-sammanställningen vid åtkomstfel ----

las_kommunstatistik <- function(dokument, kommunnamn) {
  riket <- xml2::xml_find_first(dokument, "//main//section[@class='national-summary']")
  rikslank <- "/data/sverige-senaste/"
  totaltext <- xml2::xml_text(xml2::xml_find_first(riket, paste0(".//a[@href='", rikslank, "']")))
  total <- as.integer(stringr::str_match(totaltext, "\\(([0-9]+) planer\\)")[, 2])
  datumtext <- xml2::xml_text(xml2::xml_find_first(riket, ".//p[contains(., 'Senaste datauppdatering i riket')]"))
  datum <- as.Date(stringr::str_extract(datumtext, "[0-9]{4}-[0-9]{2}-[0-9]{2}"))

  # Rikets egen rad finns också i kommunlistan och ska aldrig summeras en andra gång.
  rader <- xml2::xml_find_all(dokument, paste0("//main//li[a/strong and not(a[@href='", rikslank, "'])]"))
  namn <- xml2::xml_text(xml2::xml_find_first(rader, "./a/strong"), trim = TRUE)
  antaltext <- xml2::xml_text(xml2::xml_find_first(rader, "./div/text()[normalize-space()]"), trim = TRUE)
  antal <- as.integer(stringr::str_match(antaltext, "^([0-9]+) plan(?:er)?$")[, 2])
  # Ett saknat kommunnamn, ett ändrat sidformat eller en avklippt lista får aldrig ge nollor.
  if (is.na(datum) || is.na(total) || total <= 0L || !length(antal) || anyNA(antal) ||
      anyNA(namn) || any(!nzchar(namn)) || anyDuplicated(namn) ||
      sum(antal) != total || !all(kommunnamn %in% namn)) {
    stop("Reservkällans kommunlista, rikssumma eller datum kunde inte verifieras.", call. = FALSE)
  }
  list(antal = antal[match(kommunnamn, namn)], datum = datum)
}

kommuner <- unlist(installningar$regionCodes, use.names = FALSE)
idag <- as.Date(format(Sys.time(), "%Y-%m-%d", tz = "Europe/Stockholm"))
antal <- NULL
if (all(nzchar(Sys.getenv(c("NGP_CLIENT_ID", "NGP_CLIENT_SECRET"))))) {
  antal <- tryCatch(hamta_ngp(kommuner),
    ngp_httpfel = function(fel) { message(conditionMessage(fel)); NULL },
    httr2_failure = function(fel) { message("Anslutningen till NGP misslyckades."); NULL }
  )
}
if (is.null(antal)) {
  kalla <- "Digitala detaljplaner"
  url <- "https://digitaladetaljplaner.se/data/"
  # Separat publik begäran utan OAuth-uppgifter.
  dokument <- httr2::request(url) |>
    httr2::req_timeout(30) |>
    httr2::req_retry(max_tries = 3) |>
    httr2::req_perform() |>
    httr2::resp_body_raw() |>
    xml2::read_html(encoding = "UTF-8")
  kommunnamn <- region_tabell$Region[match(kommuner, region_tabell$Regionkod)]
  reserv <- las_kommunstatistik(dokument, kommunnamn)
  antal <- reserv$antal
  matdatum <- reserv$datum
} else {
  kalla <- "NGP:s sök-API"
  url <- installningar$sourceUrl
  matdatum <- idag
}
stopifnot(matdatum <= idag)
message("NGP-underlag via ", kalla, ", ", matdatum, ": ", sum(antal), " planer i ", length(kommuner), " kommuner.")

# ---- Spara årets senaste ögonblicksbild och behåll äldre mätår ----

mat_ar <- as.integer(format(matdatum, "%Y"))
detaljplaner <- tibble(Ar = mat_ar, Regionkod = kommuner, Varde = antal)
matningar <- list()
tidigare_fil <- file.path("1.2", "5", "data.json")
if (file.exists(tidigare_fil)) {
  tidigare <- jsonlite::read_json(tidigare_fil)
  tidigare_ar <- as.integer(unlist(tidigare$years))
  stopifnot(tidigare$version == 2L, identical(tidigare$dataset, installningar$dataset))
  matningar <- tidigare$snapshots
  senaste <- matningar[[as.character(max(tidigare_ar))]]
  if (mat_ar < max(tidigare_ar) || (!is.null(senaste) &&
      (matdatum < as.Date(senaste$date) || (matdatum == as.Date(senaste$date) &&
       senaste$via == "NGP:s sök-API" && kalla != senaste$via)))) {
    stop("Det nya underlaget är äldre än eller ersätter en direktmätning samma dag. Senaste data behålls.", call. = FALSE)
  }
  historik <- bind_rows(lapply(tidigare$series, function(serie) {
    tibble(Ar = tidigare_ar, Regionkod = serie[[1L]],
           Varde = vapply(serie[[2L]], function(x) if (is.null(x)) NA_real_ else x, 0))
  }))
  detaljplaner <- bind_rows(filter(historik, Ar < mat_ar), detaljplaner)
}
detaljplaner <- left_join(detaljplaner, select(region_tabell, Regionkod, Region), by = "Regionkod")
matningar[[as.character(mat_ar)]] <- list(date = as.character(matdatum), via = kalla, url = url)
attr(detaljplaner, "snapshots") <- matningar
# NGP saknar gemensamt ändringsdatum för alla planer. Mätningarnas datum följer respektive år.
attr(detaljplaner, "dataset_metadata") <- tibble(Kalla_id = "NGP Detaljplan", Kalla_uppdaterad_datum = as.Date(NA_character_))
attr(detaljplaner, "styrande_kalla") <- "NGP Detaljplan"
attr(detaljplaner, "tillganglighetsdatum") <- as.Date(NA_character_)

list(Digitala_detaljplaner = detaljplaner)
