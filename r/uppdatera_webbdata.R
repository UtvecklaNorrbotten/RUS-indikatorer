# ---- Inställningar för öppna datakällor ----

library(dplyr)
library(tidyr)

source("r/exportera_webbdata.R", encoding = "UTF-8")

skript <- c(
  "1.2/1" = "RUS_malbild_1.2_bostader.R",
  "1.2/2" = "RUS_malbild_1.2_bostader.R",
  "1.2/3" = "RUS_malbild_1.2_3.R",
  "1.2/5" = "RUS_malbild_1.2_5.R",
  "2.1/1" = "RUS_malbild_2.1.1.R",
  "2.1/2" = "RUS_malbild_2.1.2.R",
  "2.1/4" = "RUS_malbild_2.1.4.R",
  "2.1/5" = "RUS_malbild_2.1.5.R",
  "2.2/1" = "RUS_malbild_2.2.1.R",
  "2.2/2" = "RUS_malbild_2.2.2.R",
  "2.2/3" = "RUS_malbild_2.2.3.R",
  "2.2/4" = "RUS_malbild_2.2_arbetsmarknadsstatus.R",
  "2.2/6" = "RUS_malbild_2.2_arbetsmarknadsstatus.R",
  "4.3/2" = "RUS_malbild_4.3_2.R",
  "4.3/3" = "RUS_malbild_4.3_3.R"
)
indikatorer <- jsonlite::read_json("assets/indikatorer.json")[names(skript)]
lan_kod <- "25"

valda <- commandArgs(trailingOnly = TRUE)
if (length(valda)) {
  stopifnot(all(valda %in% names(indikatorer)))
  indikatorer <- indikatorer[unique(valda)]
}


# ---- Hämta regionnamn från SCB:s PxWeb 2.0 ----

scb_api <- "https://api.scb.se/OV0104/v2beta/api/v2/tables/"
source("r/hamta_pxweb2.R", encoding = "UTF-8")
source("r/hamta_folkmangd.R", encoding = "UTF-8")
regioner <- sort(unique(unlist(lapply(indikatorer, function(x) x$regionCodes))))
regionnamn <- tryCatch(
  unlist(pxweb2_meta("TAB5557")$dimension$Region$category$label),
  error = function(fel) {
    message("Kunde inte läsa SCB:s regionmetadata, använder senaste publicerade regionnamn.")
    filer <- Sys.glob("*/*/data.json")
    namn <- unlist(lapply(filer, function(fil) jsonlite::read_json(fil)$regions))
    namn[!duplicated(names(namn))]
  }
)
saknade_regioner <- setdiff(regioner, names(regionnamn))
if (length(saknade_regioner) > 0) {
  stop("SCB:s regionmetadata saknar: ", paste(saknade_regioner, collapse = ", "))
}

region_tabell <- tibble(
  Regionkod = regioner,
  Region = unname(regionnamn[regioner]),
  Regionkod_kolada = stringr::str_pad(regioner, 4, side = "left", pad = "0")
) %>%
  mutate(
    Typ = case_when(
      Regionkod == "00" ~ "Riket",
      nchar(Regionkod) == 2L ~ "Län",
      TRUE ~ "Kommun"
    ),
    Lan = unname(regionnamn[substr(Regionkod, 1, 2)]),
    Region_kort = sub("s? län$", "", Region),
    Lan_kort = sub("s? län$", "", Lan)
  )
if (anyNA(region_tabell$Lan)) {
  stop("SCB:s regionmetadata kunde inte koppla alla regioner till län.")
}


# ---- Beräkna källans uppdateringsdatum ----

lagg_till_styrande_metadata <- function(df, styrande_kallor) {
  metadata <- attr(df, "dataset_metadata", exact = TRUE)
  datum <- metadata$Kalla_uppdaterad_datum[match(styrande_kallor, metadata$Kalla_id)]
  if (length(datum) != length(styrande_kallor) || anyNA(datum)) {
    stop("Uppdateringsdatum saknas för en styrande datakälla.")
  }
  attr(df, "styrande_kalla") <- styrande_kallor
  attr(df, "tillganglighetsdatum") <- max(datum)
  df
}


# ---- Hämta och validera webbstatistik ----

las_dataset <- function(sida, installningar) {
  message("Hämtar ", installningar$dataset, " för ", sida, ".")
  fil <- file.path("r", "malbilder", skript[[sida]])
  miljo <- new.env()
  miljo$installningar <- installningar
  resultat <- source(fil, local = miljo, encoding = "UTF-8")$value
  data <- resultat[[installningar$dataset]]
  datum <- attr(data, "tillganglighetsdatum", exact = TRUE)

  tidigare_fil <- file.path(sida, "data.json")
  if (file.exists(tidigare_fil)) {
    tidigare <- jsonlite::read_json(tidigare_fil)
    tidigare_perioder <- if (tidigare$version == 2L) {
      unlist(c(tidigare$years, tidigare$periods))
    } else {
      unique(vapply(tidigare$rows, function(rad) as.integer(rad[[1]]), integer(1)))
    }
    tidkolumn <- if (identical(installningar$periodType, "quarter")) "Period" else "Ar"
    if (!all(tidigare_perioder %in% data[[tidkolumn]])) {
      stop(installningar$dataset, " saknar tidigare publicerade perioder.")
    }
    if (!is.null(tidigare$updated) && (is.na(datum) || datum < as.Date(tidigare$updated))) {
      stop(installningar$dataset, " har ett äldre källdatum än publicerade data.")
    }
  }

  message("Källans uppdateringsdatum: ", if (is.na(datum)) "saknas" else as.character(datum))
  list(data = data, datum = datum)
}

misslyckade <- character()
for (sida in names(indikatorer)) {
  if (sida == "1.2/5" && !all(nzchar(Sys.getenv(c("NGP_CLIENT_ID", "NGP_CLIENT_SECRET"))))) {
    message("Hoppar över 1.2/5. GitHub-hemligheterna för Lantmäteriets NGP behöver läggas till.")
    next
  }

  tryCatch(
    exportera_webbdata(indikatorer[sida], las_dataset),
    error = function(fel) {
      message("Fel för ", sida, ": ", conditionMessage(fel))
      misslyckade <<- c(misslyckade, sida)
    }
  )
}

github_output <- Sys.getenv("GITHUB_OUTPUT")
if (nzchar(github_output)) {
  cat("misslyckade=", paste(misslyckade, collapse = " "), "\n",
      sep = "", file = github_output, append = TRUE)
} else if (length(misslyckade)) {
  stop("Hämtning misslyckades för: ", paste(misslyckade, collapse = ", "))
}
