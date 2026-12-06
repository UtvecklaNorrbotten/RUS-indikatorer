# ---- Nystartade företag per kvartal och kommun, Tillväxtanalys ----
url <- paste0("https://statistik.tillvaxtanalys.se/PxWeb/api/v1/sv/",
              utils::URLencode("Tillväxtanalys statistikdatabas/Nystartade företag/", reserved = FALSE),
              "nystartade_foretag_kvartal_kom.px")
foretag <- hamta_tva_kommun(url, unlist(installningar$regionCodes), "0", "Antal nystartade företag", kvartal = TRUE)
list(Nystartade_foretag_kvartal = foretag)
