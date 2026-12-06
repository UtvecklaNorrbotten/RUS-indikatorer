# ---- Företagskonkurser per år och kommun, Tillväxtanalys ----
# Separat tabell godkänd av användaren. Variabel 0 avser antal konkurser.
url <- paste0("https://statistik.tillvaxtanalys.se/PxWeb/api/v1/sv/",
              utils::URLencode("Tillväxtanalys statistikdatabas/Konkurser och offentliga ackord/", reserved = FALSE),
              "05_konkurser_ar_kom.px")
konkurser <- hamta_tva_kommun(url, unlist(installningar$regionCodes), "0", "Antal konkurser")
list(Konkurser_ar = konkurser)
