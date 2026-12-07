# ---- Ohälsotalet efter geografi och kön, 20–64 år ----

# De två tabellerna motsvarar originalets sparade SCB-uttag.
kon <- c("1+2" = "Totalt", "1" = "Män", "2" = "Kvinnor")
koder <- unlist(installningar$regionCodes)
kommuner <- koder[nchar(koder) == 4L]
lan <- setdiff(koder, kommuner)

ohalsa_kommun <- pxweb2_hamta_data("TAB1767", list(
  Region = kommuner, Bakgrund = names(kon), ContentsCode = "AA00038G", Tid = "*"
)) |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region,
    Kon = unname(kon[Bakgrund]), Varde = value
  )

ohalsa_lan <- pxweb2_hamta_data("TAB1768", list(
  Region = lan, Kon = names(kon), Bakgrund = "tot20-64",
  ContentsCode = "AA0003CO", Tid = "*"
)) |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region,
    Kon = unname(kon[Kon]), Varde = value
  )

# Behåll de publicerade könsraderna och totalraden var för sig.
ohalsa <- bind_rows(ohalsa_kommun, ohalsa_lan) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")

stopifnot(all(is.na(ohalsa$Varde) | between(ohalsa$Varde, 0, 366)))

ohalsa <- ohalsa |>
  lagg_till_pxweb2_metadata(c("TAB1767", "TAB1768")) |>
  lagg_till_styrande_metadata(c("TAB1767", "TAB1768"))

list(Ohalsotalet = ohalsa)
