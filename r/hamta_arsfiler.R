# ---- Årsfiler från förstakällorna ----

rf_arsfiler <- function() {
  sida <- httr2::request("https://www.rf.se/forskning-och-statistik/statistik/lok-stod-per-omrade") |>
    httr2::req_retry(max_tries = 3) |>
    httr2::req_timeout(60) |>
    httr2::req_perform() |>
    httr2::resp_body_string()
  lankar <- regmatches(sida, gregexpr('href="[^"]+\\.xlsx"', sida))[[1]]
  lankar <- sub('"$', '', sub('^href="', '', lankar))
  lankar <- lankar[grepl("Antal%20LOK-deltagare%20per%20100", lankar, fixed = TRUE)]
  ar <- sub(".*(202[0-9]).*", "\\1", lankar)
  stopifnot(length(ar) > 0L, all(grepl("^202[0-9]$", ar)),
            !anyDuplicated(ar), all(as.character(2021:2024) %in% ar))
  setNames(paste0("https://www.rf.se", lankar), ar)
}

arsfiler_version <- function(filer) {
  versioner <- vapply(filer, function(url) {
    svar <- httr2::request(url) |>
      httr2::req_method("HEAD") |>
      httr2::req_timeout(20) |>
      httr2::req_perform()
    etag <- httr2::resp_header(svar, "etag")
    if (!is.null(etag) && nzchar(etag)) return(paste("ETag", etag))
    andrad <- httr2::resp_header(svar, "last-modified")
    storlek <- httr2::resp_header(svar, "content-length")
    if (is.null(andrad) || !nzchar(andrad) || is.null(storlek) ||
        !grepl("^[0-9]+$", storlek)) return(NA_character_)
    paste("Last-Modified", andrad, "Content-Length", storlek)
  }, "")
  if (anyNA(versioner)) return(NULL)
  # URL ingår så att även byte av fil med samma ETag upptäcks.
  as.list(setNames(paste(filer, versioner), names(filer)))
}
