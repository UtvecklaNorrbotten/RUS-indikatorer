# ---- Läs kommunstatistik från Digitala detaljplaner ----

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
    stop("Källans kommunlista, rikssumma eller datum kunde inte verifieras.", call. = FALSE)
  }
  list(antal = antal[match(kommunnamn, namn)], datum = datum)
}

kommuner <- unlist(installningar$regionCodes, use.names = FALSE)
idag <- as.Date(format(Sys.time(), "%Y-%m-%d", tz = "Europe/Stockholm"))
kalla <- "Digitala detaljplaner"
url <- "https://digitaladetaljplaner.se/data/"
dokument <- httr2::request(url) |>
  httr2::req_timeout(30) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_perform() |>
  httr2::resp_body_raw() |>
  xml2::read_html(encoding = "UTF-8")
kommunnamn <- region_tabell$Region[match(kommuner, region_tabell$Regionkod)]
underlag <- las_kommunstatistik(dokument, kommunnamn)
antal <- underlag$antal
matdatum <- underlag$datum
stopifnot(matdatum <= idag)
message("Underlag via ", kalla, ", ", matdatum, ": ", sum(antal), " planer i ", length(kommuner), " kommuner.")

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
# Sammanställningens datadatum är inte nödvändigtvis publiceringsdatum.
attr(detaljplaner, "dataset_metadata") <- tibble(Kalla_id = "Digitala detaljplaner", Kalla_uppdaterad_datum = matdatum)
attr(detaljplaner, "styrande_kalla") <- "Digitala detaljplaner"
attr(detaljplaner, "tillganglighetsdatum") <- as.Date(NA_character_)

list(Digitala_detaljplaner = detaljplaner)
