# ---- Hämta bostadsmarknadsenkätens kommunbedömningar från Kolada ----

kpi <- c(
  U30446 = "Hela kommunen",
  U30456 = "Äldre – särskilt boende",
  U30458 = "Personer med funktionsnedsättning – särskilda boendeformer",
  U30460 = "Ungdomar",
  U30461 = "Självbosatta nyanlända"
)
kommuner <- unlist(installningar$regionCodes, use.names = FALSE)
url <- paste0(
  "https://api.kolada.se/v3/data/kpi/", paste(names(kpi), collapse = ","),
  "/municipality/", paste(kommuner, collapse = ",")
)
svar <- httr2::request(url) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(60) |>
  httr2::req_perform() |>
  httr2::resp_body_json(simplifyVector = FALSE)

# ---- Behåll kommunernas koder för underskott, balans och överskott ----

stopifnot(length(svar$values) == svar$count, is.null(svar$next_url))
bostadsmarknad <- bind_rows(lapply(svar$values, function(rad) {
  total <- Filter(function(x) identical(x$gender, "T"), rad$values)
  stopifnot(length(total) == 1L)
  cell <- total[[1L]]
  varde <- if (isTRUE(cell$isdeleted) || is.null(cell$value)) NA_real_ else cell$value

  tibble(Ar = as.integer(rad$period), Regionkod = rad$municipality,
         Grupp = unname(kpi[rad$kpi]), Varde = varde)
})) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")

stopifnot(
  all(is.na(bostadsmarknad$Varde) | bostadsmarknad$Varde %in% 0:2),
  all(unname(kpi) %in% bostadsmarknad$Grupp[!is.na(bostadsmarknad$Varde)]),
  setequal(kommuner, bostadsmarknad$Regionkod[bostadsmarknad$Grupp == kpi[["U30446"]]])
)

# ---- Lägg till källmetadata ----

# Koladas KPI-metadata annonserar nästa publicering för de här serierna.
# Utelämna källdatum tills ett faktiskt uppdateringsdatum finns för datan.
attr(bostadsmarknad, "dataset_metadata") <- tibble(
  Kalla_id = names(kpi), Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(bostadsmarknad, "styrande_kalla") <- "U30446"
attr(bostadsmarknad, "tillganglighetsdatum") <- as.Date(NA_character_)

list(Bostadsmarknadslage = bostadsmarknad)
