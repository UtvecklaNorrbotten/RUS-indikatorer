# ---- Hämta och kontrollera SCB:s metadata och urval ----

pxweb2_meta <- local({
  metadata <- new.env(parent = emptyenv())
  function(tabell) {
    if (!exists(tabell, envir = metadata, inherits = FALSE)) {
      metadata[[tabell]] <- pxweb2r::pxweb2_get_metadata(tabell, base_url = scb_api)
    }
    metadata[[tabell]]
  }
})

pxweb2_hamta_data <- function(tabell, query) {
  meta <- pxweb2_meta(tabell)
  stopifnot(setequal(names(query), unlist(meta$id)))
  urval <- query[!vapply(query, function(x) length(x) == 1L && is.na(x), logical(1))]
  etiketter <- lapply(names(urval), function(falt) {
    etikett <- unlist(meta$dimension[[falt]]$category$label)
    koder <- urval[[falt]]
    if (identical(koder, "*")) koder <- names(etikett)
    stopp <- setdiff(koder, names(etikett))
    if (length(stopp)) {
      stop(tabell, " saknar ", falt, ": ", paste(stopp, collapse = ", "))
    }
    valda <- etikett[koder]
    if (anyDuplicated(valda)) stop("Tvetydiga etiketter i ", tabell, " (", falt, ").")
    valda
  })
  names(etiketter) <- names(urval)

  svar <- pxweb2r::pxweb2_get_data(
    table = meta, query = query, base_url = scb_api, allow_label_values = FALSE,
    strip_code_in_label = FALSE, split_deso_regso_by_municipality = FALSE, quiet = TRUE
  )
  # Pxweb2r returnerar etiketter. Återställ de valda koderna före bearbetning.
  data <- lapply(names(urval), function(falt) {
    namn <- meta$dimension[[falt]]$label
    if (!namn %in% names(svar)) stop("Oväntade kolumner i SCB:s svar för ", tabell, ".")
    valda <- etiketter[[falt]]
    names(valda)[match(svar[[namn]], valda)]
  })
  names(data) <- names(urval)
  data <- as_tibble(data)
  if (nrow(data) != prod(lengths(etiketter)) || anyNA(data) || anyDuplicated(data) ||
      !is.numeric(svar$value) || !any(is.finite(svar$value)) || any(is.infinite(svar$value))) {
    stop("SCB gav ofullständigt eller ogiltigt svar för ", tabell, ".")
  }
  mutate(data, value = as.numeric(svar$value))
}

# ---- Koppla SCB:s källdatum till den färdiga tabellen ----

lagg_till_pxweb2_metadata <- function(df, tabeller) {
  datum <- vapply(tabeller, function(tabell) {
    as.character(pxweb2_meta(tabell)$updated)[1]
  }, character(1))
  attr(df, "dataset_metadata") <- tibble(
    Kalla_id = tabeller,
    Kalla_uppdaterad_datum = as.Date(substr(datum, 1, 10))
  )
  df
}


# ---- Hitta efterföljande årstabeller inom samma statistiktabell ----

pxweb2_arstabeller <- local({
  sparade <- new.env(parent = emptyenv())

  function(sokord, prefix, forsta_tabell) {
    if (exists(forsta_tabell, envir = sparade, inherits = FALSE)) {
      return(sparade[[forsta_tabell]])
    }

    katalog <- httr2::request(scb_api) |>
      httr2::req_url_query(lang = "sv", query = sokord, pageSize = 100L) |>
      httr2::req_retry(max_tries = 3) |>
      httr2::req_timeout(30) |>
      httr2::req_perform() |>
      httr2::resp_body_json(simplifyVector = TRUE)
    tabeller <- katalog$tables
    stopifnot(is.data.frame(tabeller), katalog$page$totalPages == 1L)

    matchar <- startsWith(tabeller$label, prefix) &
      grepl("^[0-9]{4}$", tabeller$lastPeriod) & tabeller$lastPeriod >= "2025"
    arstabeller <- tabeller[matchar, ]
    stopifnot(forsta_tabell %in% arstabeller$id)
    sparade[[forsta_tabell]] <- arstabeller[order(arstabeller$updated, decreasing = TRUE), ]
    sparade[[forsta_tabell]]
  }
})
