# ---- Inställningar för öppna datakällor ----

library(dplyr)
library(tidyr)

source("r/exportera_webbdata.R", encoding = "UTF-8")

source("r/webbkallor.R", encoding = "UTF-8")
source("r/hamta_arsfiler.R", encoding = "UTF-8")

argument <- commandArgs(trailingOnly = TRUE)
tvinga <- "--force" %in% argument
kallargument <- grep("^--source=", argument, value = TRUE)
valda <- setdiff(argument, c("--force", kallargument))
kallor <- if (length(kallargument)) sub("^--source=", "", kallargument) else names(webbkallor)
stopifnot(all(kallor %in% names(webbkallor)), length(kallargument) <= 1L)

skript <- do.call(c, unname(webbkallor[kallor]))
kalla_per_sida <- setNames(rep(kallor, lengths(webbkallor[kallor])), names(skript))
if (length(valda)) {
  stopifnot(all(valda %in% names(skript)))
  skript <- skript[unique(valda)]
}
kallor <- unique(kalla_per_sida[names(skript)])
indikatorer <- jsonlite::read_json("assets/indikatorer.json")[names(skript)]
stopifnot(all(lengths(indikatorer) > 0L))
lan_kod <- "25"


# ---- Förbered geografier och källfunktioner ----

regioner <- sort(unique(unlist(lapply(indikatorer, function(x) x$regionCodes))))
regionnamn <- unlist(jsonlite::read_json("r/regionnamn.json"))
if ("tillvaxtanalys" %in% kallor) source("r/hamta_tillvaxtanalys.R", encoding = "UTF-8")
if ("kolada" %in% kallor) source("r/hamta_kolada.R", encoding = "UTF-8")
if ("scb" %in% kallor) {
  scb_api <- "https://api.scb.se/OV0104/v2beta/api/v2/tables/"
  source("r/hamta_pxweb2.R", encoding = "UTF-8")
  source("r/hamta_folkmangd.R", encoding = "UTF-8")
  source("r/hamta_bas_yrken.R", encoding = "UTF-8")
  regionnamn <- tryCatch(
    unlist(pxweb2_meta("TAB5557")$dimension$Region$category$label),
    error = function(fel) {
      message("Kunde inte läsa SCB:s regionmetadata, använder sparade regionnamn.")
      regionnamn
    }
  )
}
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

las_dataset <- function(sida, installningar, kallversion = NULL) {
  message("Hämtar ", installningar$dataset, " för ", sida, ".")
  fil <- file.path("r", "malbilder", skript[[sida]][[1L]])
  miljo <- new.env()
  miljo$installningar <- installningar
  miljo$kallversion <- kallversion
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

# ---- Jämför metadata med senast validerade export ----

statusfil <- function(kalla) file.path(".github", "kallstatus", paste0(kalla, ".json"))
metadatakallor <- intersect(c("scb", "strada", "rf", "energi"), kallor)
status <- setNames(lapply(metadatakallor, function(kalla) {
  fil <- statusfil(kalla)
  if (file.exists(fil)) jsonlite::read_json(fil) else list()
}), metadatakallor)
hash <- function(filer) as.list(unname(tools::md5sum(filer)))
gemensam_kod <- hash(c("r/uppdatera_webbdata.R", "r/exportera_webbdata.R", "r/webbkallor.R",
                       "r/regionnamn.json", "r/hamta_arsfiler.R"))
kod_per_kalla <- list()
if ("scb" %in% kallor) {
  kod_per_kalla$scb <- hash(c("r/hamta_pxweb2.R", "r/hamta_folkmangd.R",
                             "r/hamta_bas_yrken.R", ".github/workflows/webbdata.yml"))
}
datafalt <- c("dataset", "regionCodes", "periodType", "dimensions", "uncertainty",
              "tableId", "measureCode", "extraValue", "files")

misslyckade <- oforandrade <- hamtade <- character()
for (sida in names(indikatorer)) {
  kalla <- kalla_per_sida[[sida]]
  installningar <- indikatorer[[sida]]
  tryCatch({
    fil <- file.path(sida, "data.json")
    exportfiler <- fil
    if (sida == "2.1/2") exportfiler <- c(fil, "data/folkmangd.csv")
    version <- tryCatch(
      las_kallversion(kalla, skript[[sida]], installningar),
      error = function(fel) {
        message("Metadatakontrollen för ", sida, " misslyckades, försöker hämta data: ",
                conditionMessage(fel))
        NULL
      }
    )
    underlag <- list(
      version = version,
      kod = c(gemensam_kod, kod_per_kalla[[kalla]],
              hash(file.path("r", "malbilder", skript[[sida]][[1L]]))),
      urval = installningar[intersect(datafalt, names(installningar))]
    )
    sparad <- status[[kalla]][[sida]]
    if (!tvinga && length(version) && all(file.exists(exportfiler)) &&
        identical(sparad, c(underlag, list(data = hash(exportfiler))))) {
      message(sida, ": oförändrad källmetadata. Hoppar över datahämtningen.")
      oforandrade <- c(oforandrade, sida)
      next
    }

    exportera_webbdata(indikatorer[sida], function(sida, installningar) {
      las_dataset(sida, installningar, version)
    })
    if (sida == "2.1/2") {
      spara_folkmangd(unlist(installningar$regionCodes), exportfiler[2])
    }
    hamtade <- c(hamtade, sida)
    if (kalla %in% metadatakallor) {
      status[[kalla]][sida] <- if (length(version)) {
        list(c(underlag, list(data = hash(exportfiler))))
      } else {
        list(NULL)
      }
    }
  }, error = function(fel) {
    message("Fel för ", sida, ": ", conditionMessage(fel))
    misslyckade <<- c(misslyckade, sida)
  })
}

for (kalla in names(status)) {
  fil <- statusfil(kalla)
  aktuell <- Filter(Negate(is.null), status[[kalla]][intersect(names(webbkallor[[kalla]]),
                                                             names(status[[kalla]]))])
  if (length(aktuell) || file.exists(fil)) {
    dir.create(dirname(fil), recursive = TRUE, showWarnings = FALSE)
    jsonlite::write_json(aktuell, fil, auto_unbox = TRUE, pretty = TRUE, null = "null")
  }
}

github_output <- Sys.getenv("GITHUB_OUTPUT")
if (nzchar(github_output)) {
  utfall <- list(valda = names(indikatorer), hamtade = hamtade, oforandrade = oforandrade,
                 misslyckade = misslyckade)
  for (namn in names(utfall)) {
    cat(namn, "=", paste(utfall[[namn]], collapse = " "), "\n",
        sep = "", file = github_output, append = TRUE)
  }
} else if (length(misslyckade)) {
  stop("Hämtning misslyckades för: ", paste(misslyckade, collapse = ", "))
}
