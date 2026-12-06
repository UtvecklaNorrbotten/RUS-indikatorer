# ---- Syntetiska exempel: skydda mot andelar från ofullständiga summor ----
library(dplyr)
library(tidyr)
region_tabell <- tibble(Regionkod = "2580", Region = "Luleå")
installningar <- list(regionCodes = list("2580"))
pxweb2_meta <- function(...) list(dimension = list(SNI2007 = list(category = list(label = c(G = "handel")))))
lagg_till_pxweb2_metadata <- lagg_till_styrande_metadata <- function(df, ...) df
exempel <- expand_grid(Tid = "2024", Region = "2580", SNI2007 = "G", Kon = c("1", "2"),
                       Yrke2012 = c("111", "112", "211", "212", "311")) |>
  mutate(value = if_else(Kon == "1", 3, 1))
hamta_bas_yrken <- function(...) exempel
chefer <- source("r/malbilder/RUS_malbild_3.2.2.R", local = new.env())$value[[1]]
stopifnot(chefer$Varde[chefer$Kon == "Kvinnor"] == 25,
          chefer$Varde[chefer$Kon == "Män"] == 75)
yrken <- source("r/malbilder/RUS_malbild_3.4.3.R", local = new.env())$value[[1]]
stopifnot(setequal(yrken$Varde, c(6, 2, 3, 1)), length(unique(yrken$Yrkesomrade)) == 2L)
exempel$value[exempel$Yrke2012 == "111" & exempel$Kon == "2"] <- NA_real_
chefer <- source("r/malbilder/RUS_malbild_3.2.2.R", local = new.env())$value[[1]]
stopifnot(all(is.na(chefer$Varde)))
exempel$value[exempel$Yrke2012 == "211" & exempel$Kon == "2"] <- NA_real_
yrken <- source("r/malbilder/RUS_malbild_3.4.3.R", local = new.env())$value[[1]]
stopifnot(is.na(yrken$Varde[yrken$Kon == "Kvinnor" & grepl("fördjupad", yrken$Yrkesomrade)]))
exempel$value[] <- 0
chefer <- source("r/malbilder/RUS_malbild_3.2.2.R", local = new.env())$value[[1]]
stopifnot(all(is.na(chefer$Varde)))
message("Andelar, separata huvudgrupper, saknade delar och nollnämnare: OK")
# Även den generiska Parquet-till-webb-vägen måste stoppa rankingexport.
source("r/exportera_webbdata.R", encoding = "UTF-8")
Sys.unsetenv("FORETAGSKLIMAT_PUBLICERING_GODKAND")
spärr <- tryCatch({ bygg_webbdata(NULL, "ranking", list(ranking = TRUE)); FALSE },
                  error = function(e) grepl("Rankingexport", conditionMessage(e)))
stopifnot(spärr)
