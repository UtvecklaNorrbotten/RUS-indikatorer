# ---- Indikatorernas källor och skript ----

webbkallor <- list(
  flyg = list("4.2/2" = "RUS_malbild_4_2_2.R"),
  miljobarometern = list("4.1/3" = "RUS_malbild_4_1_3.R"),
  sjotrafik = list("4.2/3" = "RUS_malbild_4_2_3.R", "4.2/3/fartyg" = "RUS_malbild_4_2_3_fartyg.R"),
  tillvaxtanalys = list(
    "3.1/3" = "RUS_malbild_3.1.3.R",
    "3.1/3/konkurser" = "RUS_malbild_3.1.3_konkurser.R"
  ),
  foretagsklimat = list("3.1/1" = "RUS_malbild_3.1.1.R"),
  persontag = list(
    "4.2/4" = "RUS_malbild_4.2.4.R",
    "4.2/4/punktlighet" = "RUS_malbild_4.2.4.R"
  ),
  scb = list(
    "3.3/1" = "RUS_malbild_3_brp_fou.R",
    "3.4/1" = c("RUS_malbild_3_brp_fou.R", "TAB3138"),
    "3.4/2" = c("RUS_malbild_3_brp_fou.R", "TAB900", "TAB5837", "TAB3157"),
    "1.1/1" = c("RUS_malbild_1.1.1.R", "TAB4199", "TAB4242", "folkmangd"),
    "1.2/1" = "RUS_malbild_1.2_bostader.R",
    "1.2/1/ombyggnad" = "RUS_malbild_1.2_forandring.R",
    "1.2/1/rivning" = "RUS_malbild_1.2_forandring.R",
    "1.2/2" = "RUS_malbild_1.2_bostader.R",
    "1.4/1" = "RUS_malbild_1.4.1.R",
    "2.1/1" = c("RUS_malbild_2.1.1.R", "TAB2527", "TAB6056", "TAB6533"),
    "2.1/2" = c("RUS_malbild_2.1.2.R", "folkmangd"),
    "2.1/3" = c("RUS_malbild_2.1_behorighet.R", "TAB1804", "TAB1807", "TAB1813"),
    "2.1/4" = c("RUS_malbild_2.1_behorighet.R", "TAB1804", "TAB1807", "TAB1813"),
    "2.1/5" = c("RUS_malbild_2.1.5.R", "TAB3157", "folkmangd"),
    "2.2/1" = "RUS_malbild_2.2.1.R",
    "3.2/2" = "RUS_malbild_3.2.2.R",
    "3.4/3" = "RUS_malbild_3.4.3.R",
    "2.2/2" = "RUS_malbild_2.2.2.R",
    "2.2/3" = "RUS_malbild_2.2.3.R",
    "2.2/4" = "RUS_malbild_2.2_arbetsmarknadsstatus.R",
    "2.2/6" = "RUS_malbild_2.2_arbetsmarknadsstatus.R",
    "2.3/1" = "RUS_malbild_2.3.1.R",
    "2.3/3" = "RUS_malbild_2.3.3.R",
    "2.3/4" = "RUS_malbild_2.3.4.R",
    "2.4/1" = c("RUS_malbild_2.4.1.R", "TAB4693", "TAB4823", "inflyttning"),
    "3.1/2" = "RUS_malbild_3.1.2.R"
  ),
  kolada = list(
    "4.1/1" = "RUS_malbild_4_kolada.R",
    "4.3/1" = "RUS_malbild_4_kolada.R",
    "1.2/3" = "RUS_malbild_1.2_3.R",
    "1.2/6" = "RUS_malbild_1.2.6_3.2.1.R",
    "1.4/2" = "RUS_malbild_1.4_kolada.R",
    "1.4/2/vab" = "RUS_malbild_1.4_kolada.R",
    "1.4/3" = "RUS_malbild_1.4.3.R",
    "1.4/4" = "RUS_malbild_1.4_kolada.R",
    "2.2/5" = "RUS_malbild_2_kolada.R",
    "2.3/2" = "RUS_malbild_2_kolada.R",
    "4.2/1" = "RUS_malbild_4.2.1.R",
    "3.2/1" = "RUS_malbild_1.2.6_3.2.1.R"
  ),
  rf = list("1.1/5" = "RUS_malbild_1.1.5.R"),
  energi = list("4.4/3" = "RUS_malbild_4.4.3.R"),
  ngp = list("1.2/5" = "RUS_malbild_1.2_5.R"),
  smhi = list("4.3/2" = "RUS_malbild_4.3_2.R"),
  strada = list("4.3/3" = "RUS_malbild_4.3_3.R")
)

strada_filer <- setNames(
  paste0(
    "https://www.transportstyrelsen.se/globalassets/global/press/statistik/olycksstatistik/",
    c("regional_arsstatistik.xlsx", "nationell_arstatistik.xlsx")
  ),
  c("Län", "Riket")
)


# ---- Kontrollera källversion via metadata ----

las_kallversion <- function(kalla, skriptinfo, installningar) {
  if (kalla == "scb") {
    # Kolada kan revidera utsläpp även när BRP är oförändrad.
    if (identical(installningar$tableId, "N07702")) return(NULL)
    tabeller <- c(installningar$tableId, skriptinfo[-1L])
    if ("folkmangd" %in% tabeller) {
      tabeller <- c(setdiff(tabeller, "folkmangd"), "TAB638", folkmangdens_arstabeller()$id)
    }
    if ("inflyttning" %in% tabeller) {
      tabeller <- c(setdiff(tabeller, "inflyttning"),
                    pxweb2_arstabeller("Flyttningar", "Flyttningar efter födelseregion, region, ålder och kön.", "TAB6657")$id,
                    pxweb2_arstabeller('"Inrikes och utrikes födda efter region"', "Inrikes och utrikes födda efter region, ålder och kön.", "TAB6645")$id)
    }
    tabeller <- sort(unique(tabeller))
    stopifnot(length(tabeller) > 0L)
    versioner <- vapply(tabeller, function(tabell) {
      meta <- pxweb2_meta(tabell)
      uppdaterad <- meta$updated
      if (length(uppdaterad) != 1L ||
          !isTRUE(grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$", uppdaterad))) {
        return(NA_character_)
      }
      uppdaterad
    }, "")
    if (anyNA(versioner)) return(NULL)
    return(as.list(versioner))
  }

  if (kalla == "strada") {
    versioner <- vapply(strada_filer, function(url) {
      svar <- httr2::request(url) |>
        httr2::req_method("HEAD") |>
        httr2::req_timeout(15) |>
        httr2::req_perform()
      etag <- httr2::resp_header(svar, "etag")
      if (is.null(etag) || !grepl('^"[^"]+"$', etag)) return(NA_character_)
      etag
    }, "")
    if (anyNA(versioner)) return(NULL)
    return(as.list(versioner))
  }

  if (kalla == "rf") return(arsfiler_version(rf_arsfiler()))
  if (kalla == "energi") return(arsfiler_version(unlist(installningar$files)))

  NULL
}
