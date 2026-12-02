# ---- Hämta bostadsstatistik från SCB:s PxWeb 2.0 ----

tabell_id <- installningar$tableId
url <- paste0(scb_api, tabell_id, "/data")
svar <- httr2::request(url) |>
  httr2::req_url_query(
    lang = "sv", outputFormat = "json-stat2",
    `valueCodes[Region]` = paste(installningar$regionCodes, collapse = ","),
    `valueCodes[Hustyp]` = "*", `valueCodes[Upplatelseform]` = "*",
    `valueCodes[ContentsCode]` = "*", `valueCodes[Tid]` = "*"
  ) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(60) |>
  httr2::req_perform()

json <- httr2::resp_body_string(svar)
metadata <- jsonlite::fromJSON(json, simplifyVector = FALSE)
kolumner <- c("Region", "Hustyp", "Upplatelseform", "ContentsCode", "Tid")
stopifnot(
  setequal(unlist(metadata$id), kolumner),
  length(metadata$dimension$ContentsCode$category$label) == 1L
)

# ---- Sätt svenska etiketter och beräkna totaler ----

scb_data <- rjstat::fromJSONstat(json, naming = "id")
hustyper <- unlist(metadata$dimension$Hustyp$category$label)
upplatelseformer <- unlist(metadata$dimension$Upplatelseform$category$label)

bostader <- scb_data |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region,
    Hustyp = unname(hustyper[Hustyp]),
    Upplatelseform = unname(upplatelseformer[Upplatelseform]),
    Varde = value
  )

stopifnot(
  nrow(bostader) == prod(unlist(metadata$size)),
  !anyDuplicated(bostader[c("Ar", "Regionkod", "Hustyp", "Upplatelseform")]),
  all(bostader$Varde >= 0 & bostader$Varde == floor(bostader$Varde), na.rm = TRUE)
)

bostader <- bind_rows(
  bostader,
  bostader |> summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Hustyp)) |>
    mutate(Upplatelseform = "Totalt"),
  bostader |> summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Upplatelseform)) |>
    mutate(Hustyp = "Totalt"),
  bostader |> summarise(Varde = sum(Varde), .by = c(Ar, Regionkod)) |>
    mutate(Hustyp = "Totalt", Upplatelseform = "Totalt")
) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")

# ---- Lägg till källmetadata ----

attr(bostader, "dataset_metadata") <- tibble(
  Kalla_id = tabell_id,
  Kalla_uppdaterad_datum = as.Date(substr(metadata$updated, 1, 10))
)
bostader <- lagg_till_styrande_metadata(bostader, tabell_id)

setNames(list(bostader), installningar$dataset)
