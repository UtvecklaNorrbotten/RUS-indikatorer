# ---- Inflyttning och befolkning efter födelseregion och kön ----

geografier <- unlist(installningar$regionCodes, use.names = FALSE)
kon <- c("1" = "Män", "2" = "Kvinnor", TotSa = "Totalt")
fodda <- c("09" = "Inrikes födda", "11" = "Utrikes födda", samt = "Totalt")
typer <- c("Inflyttningar från kommuner inom länet", "Inflyttningar från övriga län",
           "Utrikes inflyttningar", "Samtliga inflyttningar")

hamta_grupper <- function(tabell, flytt, historik = FALSE) {
  meta <- pxweb2_meta(tabell)
  etiketter <- unlist(meta$dimension$ContentsCode$category$label)
  koder <- if (flytt) names(etiketter)[match(typer, etiketter)] else names(etiketter)
  stopifnot(!anyNA(koder), flytt || length(koder) == 1L)
  data <- pxweb2_hamta_data(tabell, list(
    Region = geografier,
    Alder = if (!historik) "TotSA" else if (flytt) "tot" else NA_character_,
    Kon = if (historik) c("1", "2") else names(kon),
    Fodelseregion = if (historik) c("09", "11") else names(fodda),
    ContentsCode = koder, Tid = if (historik) as.character(2002:2024) else "*"
  )) |>
    transmute(Ar = as.integer(Tid), Regionkod = Region, Kon = unname(kon[Kon]),
              Fodelseregion = unname(fodda[Fodelseregion]),
              Variabel = unname(etiketter[ContentsCode]), Varde = value, Tabell = tabell)
  # Från 2025 hämtas publicerade totaler direkt på grund av CKM.
  if (historik) {
    data <- bind_rows(data, data |>
      summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Kon, Variabel, Tabell)) |>
      mutate(Fodelseregion = "Totalt"))
    data <- bind_rows(data, data |>
      summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Fodelseregion, Variabel, Tabell)) |>
      mutate(Kon = "Totalt"))
  }
  data
}

# ---- Behåll senaste versionen när årstabeller överlappar ----

flytt_tabeller <- pxweb2_arstabeller("Flyttningar", "Flyttningar efter födelseregion, region, ålder och kön.", "TAB6657")
bef_tabeller <- pxweb2_arstabeller('"Inrikes och utrikes födda efter region"', "Inrikes och utrikes födda efter region, ålder och kön.", "TAB6645")
flytt <- bind_rows(hamta_grupper("TAB4693", TRUE, TRUE),
                   lapply(flytt_tabeller$id, hamta_grupper, flytt = TRUE)) |>
  distinct(Ar, Regionkod, Kon, Fodelseregion, Variabel, .keep_all = TRUE)
bef <- bind_rows(hamta_grupper("TAB4823", FALSE, TRUE),
                 lapply(bef_tabeller$id, hamta_grupper, flytt = FALSE)) |>
  distinct(Ar, Regionkod, Kon, Fodelseregion, .keep_all = TRUE) |>
  rename(Folkmangd = Varde)

# ---- Matcha varje grupp med dess egen folkmängd ----

statistik <- flytt |>
  left_join(select(bef, -Variabel, -Tabell), by = c("Ar", "Regionkod", "Kon", "Fodelseregion"),
            relationship = "many-to-one") |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  mutate(Varde_per_1000 = if_else(Folkmangd > 0, Varde / Folkmangd * 1000, NA_real_))
senaste_ar <- max(flytt$Ar)
stopifnot(!anyNA(statistik$Folkmangd), all(statistik$Folkmangd >= 0),
          nrow(statistik) == length(geografier) * 9 * length(typer) * (senaste_ar - 2001),
          all(is.na(statistik$Varde) | statistik$Varde >= 0))
styrande <- unique(c(flytt$Tabell[flytt$Ar == senaste_ar], bef$Tabell[bef$Ar == senaste_ar]))
statistik <- statistik |>
  lagg_till_pxweb2_metadata(unique(c(flytt$Tabell, bef$Tabell))) |>
  lagg_till_styrande_metadata(styrande)
setNames(list(statistik), installningar$dataset)
