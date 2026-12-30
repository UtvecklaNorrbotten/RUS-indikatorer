# ---- Regionalräkenskaper och FoU ----

koder <- unlist(installningar$regionCodes)
geo <- filter(region_tabell, Regionkod %in% koder)
id <- installningar$tableId
nycklar <- c("Regionkod", "Ar")

hamta <- function(tabell, ..., Tid = "*") {
  pxweb2_hamta_data(tabell, list(Region = koder, ..., Tid = Tid)) |>
    rename(Regionkod = Region) |>
    mutate(Ar = as.integer(Tid))
}

if (id %in% c("N07702", "TAB5798")) {
  brp <- hamta("TAB3138", ContentsCode = c("NR0105AH", "NR0105AI")) |>
    select(Regionkod, Ar, ContentsCode, value) |>
    pivot_wider(names_from = ContentsCode, values_from = value) |>
    rename(lopande = NR0105AH, volym = NR0105AI)
}

# ---- Utsläpp per miljon kronor i 2024 års priser ----

if (id == "N07702") {
  source("r/hamta_kolada.R", local = TRUE, encoding = "UTF-8")
  fasta <- brp |>
    arrange(Regionkod, Ar) |>
    group_by(Regionkod) |>
    mutate(index = cumprod(1 + if_else(Ar == min(Ar), 0, volym) / 100),
           fast = index / index[Ar == 2024] * lopande[Ar == 2024]) |>
    ungroup()
  stopifnot(all(is.finite(fasta$fast)), all(fasta$fast > 0))
  df <- kolada_hamta_data(id, geo, c(T = "Totalt")) |>
    inner_join(fasta, by = nycklar, relationship = "one-to-one") |>
    filter(is.finite(Varde)) |>
    mutate(Varde = Varde / fast)
  # Kolada anger nästa planerade publicering. Använd SCB:s verifierade BRP-datum.
  df <- df |>
    lagg_till_pxweb2_metadata("TAB3138") |>
    lagg_till_styrande_metadata("TAB3138")
} else {
  etikett <- function(falt, kod) {
    namn <- unlist(pxweb2_meta(id)$dimension[[falt]]$category$label)
    unname(namn[kod])
  }

  # ---- Utgifter som andel av BRP i löpande priser ----

  if (id == "TAB5798") {
    kallor <- c(id, "TAB3138")
    df <- hamta(id, Sektor = "*", ContentsCode = "00000511") |>
      inner_join(brp, by = nycklar, relationship = "many-to-one") |>
      mutate(Varde = 100 * value / lopande)
  } else {
    # ---- Arbetsställets belägenhet, RAMS till 2019 och BAS från 2020 ----

    stopifnot(id == "TAB5806")
    kallor <- c(id, "TAB900", "TAB5837", "TAB3157")
    rams <- bind_rows(
      hamta("TAB900", SNI2007 = "*", Kon = "*", ContentsCode = "AM0207I6"),
      hamta("TAB5837", SNI2007 = "*", Kon = "*", ContentsCode = "00000544", Tid = "2019")
    ) |>
      group_by(Regionkod, Ar) |>
      summarise(antal = sum(value), .groups = "drop")
    bas <- hamta("TAB3157", Kon = "1+2", SNI2007 = "A-U+US",
                 Fodelseregion = "tot", ContentsCode = "000002BN") |>
      filter(Ar >= 2020) |>
      select(Regionkod, Ar, antal = value)
    sysselsatta <- bind_rows(rams, bas)
    stopifnot(all(is.finite(sysselsatta$antal)), all(sysselsatta$antal > 0))
    df <- hamta(id, Sektor = "*", Yrke = "*", ContentsCode = "0000051Y") |>
      inner_join(sysselsatta, by = nycklar, relationship = "many-to-one") |>
      mutate(Yrke = etikett("Yrke", Yrke), Varde = 100000 * value / antal)
  }
  df <- df |>
    filter(!is.na(Varde)) |>
    mutate(Sektor = etikett("Sektor", Sektor)) |>
    left_join(geo, by = "Regionkod") |>
    lagg_till_pxweb2_metadata(kallor) |>
    lagg_till_styrande_metadata(kallor)
}
stopifnot(nrow(df) > 0L, all(is.finite(df$Varde)), all(df$Varde >= 0))
setNames(list(df), installningar$dataset)
