# ---- Bygg webbdata av ett godkänt analysdataset ----

bygg_webbdata <- function(data, dataset, installningar, datum = NA_character_) {
  dimensioner <- vapply(installningar$dimensions, function(x) x$field, "")
  kvartal <- identical(installningar$periodType, "quarter")
  tidkolumn <- if (kvartal) "Period" else "Ar"
  marginal <- isTRUE(installningar$uncertainty)
  nycklar <- c(tidkolumn, "Regionkod", dimensioner)
  extra_varde <- installningar$extraValue
  stopifnot(is.null(extra_varde) || !marginal)
  krav <- c(nycklar, "Region", "Varde", if (marginal) "Marginal", extra_varde)
  if (!all(krav %in% names(data))) {
    stop("Saknade kolumner i ", dataset, ": ", paste(setdiff(krav, names(data)), collapse = ", "))
  }

  # Publicera bara angivna geografier och analyskolumner.
  df <- as.data.frame(data[data$Regionkod %in% installningar$regionCodes, krav])
  regioner <- unique(df[c("Regionkod", "Region")])
  tider <- df[[tidkolumn]]
  giltiga_tider <- if (kvartal) {
    is.character(tider) && all(grepl("^[0-9]{4}K[1-4]$", tider))
  } else {
    is.numeric(tider) && all(is.finite(tider) & tider == floor(tider))
  }
  if (!setequal(regioner$Regionkod, installningar$regionCodes) ||
      anyDuplicated(regioner$Regionkod) ||
      anyNA(df[c(nycklar, "Region")]) ||
      any(!nzchar(as.character(regioner$Region))) ||
      anyDuplicated(df[nycklar]) || !giltiga_tider ||
      !is.numeric(df$Varde) || any(is.infinite(df$Varde)) ||
      (!is.null(extra_varde) && (!is.numeric(df[[extra_varde]]) || any(is.infinite(df[[extra_varde]])))) ||
      (marginal && (!is.numeric(df$Marginal) ||
        any(!is.na(df$Marginal) & (!is.finite(df$Marginal) | df$Marginal < 0))))) {
    stop("Oväntade geografier, perioder, dubbletter eller ogiltiga värden i ", dataset, ".")
  }

  for (dim in installningar$dimensions) {
    if (!is.null(dim$total) && !all(
      installningar$regionCodes %in% df$Regionkod[df[[dim$field]] == dim$total]
    )) {
      stop("En geografi saknar totaler för ", dim$field, " i ", dataset, ".")
    }
  }

  # Perioder och kategorier lagras en gång. Värden och marginaler följer periodernas ordning.
  perioder <- sort(unique(tider))
  kategorier <- lapply(df[dimensioner], function(x) sort(unique(x), method = "radix"))
  kategorikoder <- Map(function(x, kategorier) match(x, kategorier) - 1L,
                        df[dimensioner], kategorier)
  serie_id <- do.call(paste, c(list(df$Regionkod), unname(kategorikoder), list(sep = ":")))
  serier <- lapply(unname(split(seq_len(nrow(df)), serie_id)), function(rader) {
    forsta_rad <- rader[[1]]
    position <- match(tider[rader], perioder)
    varden <- rep(NA_real_, length(perioder))
    varden[position] <- df$Varde[rader]
    extrakolumn <- if (marginal) "Marginal" else extra_varde
    extra <- NULL
    if (!is.null(extrakolumn)) {
      extra <- rep(NA_real_, length(perioder))
      extra[position] <- df[[extrakolumn]][rader]
    }
    c(
      list(df$Regionkod[[forsta_rad]]),
      unname(lapply(kategorikoder, function(x) x[[forsta_rad]])),
      list(I(varden)),
      if (!is.null(extra)) list(I(extra))
    )
  })
  c(list(
    version = 2L,
    dataset = dataset,
    updated = as.character(datum)[1],
    fetched = if (is.na(datum)) format(Sys.time(), "%Y-%m-%d", tz = "Europe/Stockholm") else NULL,
    regions = as.list(setNames(regioner$Region, regioner$Regionkod)[sort(regioner$Regionkod)])
  ), setNames(list(I(perioder)), if (kvartal) "periods" else "years"), list(
    dimensions = lapply(kategorier, I),
    series = serier
  ))
}


# ---- Spara validerade dataset tillsammans ----

exportera_webbdata <- function(indikatorer, las_dataset) {
  staging <- tempfile(pattern = ".webbdata-", tmpdir = ".")
  dir.create(staging)
  on.exit(unlink(staging, recursive = TRUE))

  for (sida in names(indikatorer)) {
    installningar <- indikatorer[[sida]]
    objekt <- las_dataset(sida, installningar)
    webbdata <- bygg_webbdata(objekt$data, installningar$dataset, installningar, objekt$datum)
    webbdata$snapshots <- attr(objekt$data, "snapshots", exact = TRUE)
    fil <- file.path(staging, gsub("/", "-", sida, fixed = TRUE))
    jsonlite::write_json(webbdata, fil, auto_unbox = TRUE, na = "null", digits = NA)
    message("Validerade ", sida, ": ", length(webbdata$series), " serier, ",
            length(c(webbdata$years, webbdata$periods)), " perioder, ", file.size(fil), " byte.")
  }

  # Validera hela publiceringsomgången före det första filbytet.
  for (sida in names(indikatorer)) {
    fil <- file.path(staging, gsub("/", "-", sida, fixed = TRUE))
    mal <- file.path(sida, "data.json")
    dir.create(dirname(mal), recursive = TRUE, showWarnings = FALSE)
    if (!file.rename(fil, mal)) {
      stop("Kunde inte skriva ", mal, ".")
    }
    message("Exporterade ", mal)
  }
}


# ---- Läs godkända Parquet-filer och exportera till webbplatsen ----

if (sys.nframe() == 0L) {
  argument <- commandArgs(trailingOnly = TRUE)
  if (length(argument) != 1L) {
    stop("Kör från webb-repots rot: Rscript r/exportera_webbdata.R <utdata_mapp>")
  }
  indata_mapp <- path.expand(argument[[1]])
  indikatorer <- jsonlite::read_json("assets/indikatorer.json")
  exportera_webbdata(indikatorer, function(sida, installningar) {
    dataset <- installningar$dataset
    data <- arrow::read_parquet(file.path(indata_mapp, paste0(dataset, ".parquet")))
    metadata_fil <- file.path(indata_mapp, paste0(dataset, ".metadata.json"))
    datum <- if (file.exists(metadata_fil)) {
      metadata <- jsonlite::read_json(metadata_fil)
      if (!identical(metadata$dataset, dataset)) {
        stop("Fel dataset angivet i ", basename(metadata_fil), ".")
      }
      as.Date(c(metadata$tillganglighetsdatum, NA_character_)[1])
    } else {
      NA_character_
    }

    list(data = data, datum = datum)
  })
}
