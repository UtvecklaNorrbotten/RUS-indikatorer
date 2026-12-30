# ---- Framförda persontåg och RT60 i Norrbottens län ----

hamta_tag <- function(ar) {
  svar <- httr2::request("https://api.trafa.se/api/data") |>
    httr2::req_url_query(query = paste0("t0604_rt_ar|ar:", ar, "|framtag|rt60|lan:25")) |>
    httr2::req_retry(max_tries = 3) |>
    httr2::req_timeout(45) |>
    httr2::req_error(is_error = function(resp) FALSE) |>
    httr2::req_perform()
  # Ett ännu inte publicerat år kan sakna rader eller ge ett felsvar.
  if (httr2::resp_is_error(svar)) {
    if (ar > 2025L && httr2::resp_status(svar) %in% c(400L, 404L, 500L)) return(NULL)
    httr2::resp_check_status(svar)
  }
  rader <- httr2::resp_body_json(svar)$Rows
  if (!length(rader) && ar > 2025L) return(NULL)
  stopifnot(length(rader) == 1L)
  celler <- rader[[1]]$Cell
  v <- setNames(vapply(celler, function(x) x$Value, ""), vapply(celler, function(x) x$Column, ""))
  stopifnot(v[["ar"]] == as.character(ar), v[["lan"]] == "Norrbottens län")
  antal <- as.numeric(v[["framtag"]])
  andel <- as.numeric(sub(",", ".", v[["rt60"]], fixed = TRUE))
  stopifnot(is.finite(antal), antal >= 0, antal == floor(antal), between(andel, 0, 100))
  tibble(Ar = ar, Regionkod = "25", Region = v[["lan"]], Persontag = antal, Punktlighet = andel)
}
if (!exists("tagdata", envir = .GlobalEnv, inherits = FALSE)) {
  ar <- 2013L:as.integer(format(Sys.Date(), "%Y"))
  tabell <- bind_rows(lapply(ar, hamta_tag))
  stopifnot(all(diff(tabell$Ar) == 1L))
  assign("tagdata", tabell, envir = .GlobalEnv)
}
df <- mutate(tagdata, Varde = .data[[installningar$dataset]])
attr(df, "tillganglighetsdatum") <- as.Date(NA_character_)
setNames(list(df), installningar$dataset)
