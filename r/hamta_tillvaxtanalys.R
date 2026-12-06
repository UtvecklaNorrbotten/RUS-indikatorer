# ---- Läs kommunserier från Tillväxtanalys PxWeb ----
# Återanvänds för nyföretagande och konkurser. Ingen summering av delvärden.
hamta_tva_kommun <- function(url, regionkoder, variabelkod, variabelnamn, kvartal = FALSE) {
  meta <- httr2::request(url) |> httr2::req_retry(max_tries = 3) |>
    httr2::req_timeout(90) |> httr2::req_perform() |> httr2::resp_body_json()
  variabler <- setNames(meta$variables, vapply(meta$variables, function(x) x$code, ""))
  stopifnot(setequal(names(variabler), c("Tid", "Kommun", "variabel")),
            variabelkod %in% unlist(variabler$variabel$values),
            unlist(variabler$variabel$valueTexts)[match(variabelkod, unlist(variabler$variabel$values))] == variabelnamn)
  urval <- list(Tid = unlist(variabler$Tid$values),
                Kommun = regionkoder, variabel = variabelkod)
  stopifnot(all(urval$Kommun %in% unlist(variabler$Kommun$values)))
  query <- lapply(names(urval), function(kod) {
    list(code = kod, selection = list(filter = "item", values = as.list(unname(urval[[kod]]))))
  })
  svar <- httr2::request(url) |>
    httr2::req_body_json(list(query = query, response = list(format = "json"))) |>
    httr2::req_retry(max_tries = 3) |> httr2::req_timeout(90) |>
    httr2::req_perform() |> httr2::resp_body_json()
  stopifnot(identical(vapply(svar$columns[1:3], function(x) x$code, ""),
                      c("Tid", "Kommun", "variabel")),
            length(svar$columns) == 4L, svar$columns[[4]]$type == "c",
            length(svar$data) == prod(lengths(urval)))
  foretag <- bind_rows(lapply(svar$data, function(rad) {
    koder <- unlist(rad$key)
    text <- unlist(rad$values)
    stopifnot(length(koder) == 3L, length(text) == 1L,
              text %in% c("..", ".", "...", ":", "") || grepl("^[0-9]+$", text))
    tibble(Tid = koder[1], Regionkod = koder[2],
           Varde = if (grepl("^[0-9]+$", text)) as.numeric(text) else NA_real_)
  })) |>
    left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
  if (kvartal) {
    foretag <- foretag |> mutate(Period = sub("Q", "K", Tid, fixed = TRUE)) |> select(-Tid)
  } else {
    stopifnot(all(grepl("^[0-9]{4}$", foretag$Tid)))
    foretag <- foretag |> mutate(Ar = as.integer(Tid)) |> select(-Tid)
  }
  stopifnot(!anyDuplicated(foretag[c(if (kvartal) "Period" else "Ar", "Regionkod")]))
  # API:t anger för närvarande 9999-12-31. Acceptera ett riktigt datum om det rättas.
  uppdaterad <- svar$metadata[[1]]$updated
  kalltid <- if (is.character(uppdaterad) && length(uppdaterad) == 1L &&
                 grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}T", uppdaterad) &&
                 !startsWith(uppdaterad, "9999")) as.Date(substr(uppdaterad, 1, 10)) else as.Date(NA)
  attr(foretag, "dataset_metadata") <- tibble(Kalla_id = url, Kalla_uppdaterad_datum = kalltid)
  attr(foretag, "styrande_kalla") <- url
  attr(foretag, "tillganglighetsdatum") <- kalltid
  foretag
}
