# ---- Publicerade rankingplaceringar från Svenskt Näringsliv ----
# Villkoren tillåter kommunanalys men klargör inte återpublicering av data/CSV.
# Ingen publik export förrän tillstånd dokumenterats, se docs/fyra-foretags-yrkesindikatorer.md.
stopifnot(identical(Sys.getenv("FORETAGSKLIMAT_PUBLICERING_GODKAND"), "true"))
url <- "https://www.foretagsklimat.se/ladda-ner/"
html <- httr2::request(url) |> httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(90) |> httr2::req_perform() |> httr2::resp_body_string()
# Hämta den aktuella länken, inte ett daterat fil-id.
doc <- xml2::read_html(html)
lankar <- xml2::xml_find_all(doc, ".//a[contains(@href, 'Rankingresultat.xlsx')]")
stopifnot(length(lankar) > 0L)
filurl <- xml2::url_absolute(xml2::xml_attr(lankar[[1]], "href"), url)
fil <- tempfile(fileext = ".xlsx")
httr2::request(filurl) |> httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(90) |> httr2::req_perform(path = fil)
raw <- readxl::read_excel(fil, col_types = "text")
unlink(fil)
stopifnot(all(c("Kommun", "Län", "Faktor") %in% names(raw)))
rank <- raw |>
  filter(Faktor == "Totalranking", Län == "Norrbottens län") |>
  select(Kommun, matches("^[0-9]{4}$"))
stopifnot(nrow(rank) == 14L, !anyDuplicated(rank$Kommun))
rank <- rank |>
  pivot_longer(-Kommun, names_to = "Ar", values_to = "Text") |>
  mutate(Ar = as.integer(Ar), Varde = suppressWarnings(as.numeric(Text))) |>
  left_join(select(region_tabell, Regionkod, Region), by = c("Kommun" = "Region")) |>
  rename(Region = Kommun)
stopifnot(!anyNA(rank$Regionkod), all(is.na(rank$Text) | !is.na(rank$Varde)),
          all(is.na(rank$Varde) | (between(rank$Varde, 1, 290) & rank$Varde == floor(rank$Varde))))
# Tidiga år i filen har inga publicerade totalrankingvärden.
giltiga_ar <- rank |> group_by(Ar) |> summarise(finns = any(!is.na(Varde))) |> filter(finns)
rank <- rank |> filter(Ar %in% giltiga_ar$Ar) |> select(Ar, Regionkod, Region, Varde)
attr(rank, "dataset_metadata") <- tibble(Kalla_id = url, Kalla_uppdaterad_datum = as.Date(NA))
attr(rank, "styrande_kalla") <- url
attr(rank, "tillganglighetsdatum") <- as.Date(NA)
list(Lokalt_foretagsklimat_ranking = rank)
