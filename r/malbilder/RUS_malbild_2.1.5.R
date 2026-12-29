# ---- Hämta slutlig BAS-statistik efter bostadens belägenhet ----

geografier <- unlist(installningar$regionCodes)
tabell <- "TAB3157"
sysselsatta <- pxweb2_hamta_data(tabell, list(
  Region = geografier, Kon = "1+2", SNI2007 = "A-U+US", Fodelseregion = "tot",
  ContentsCode = "000002BO", Tid = "*"
)) |>
  transmute(Ar = as.integer(Tid), Regionkod = Region, Sysselsatta = value)
stopifnot(all(is.na(sysselsatta$Sysselsatta) | sysselsatta$Sysselsatta >= 0))

# ---- Beräkna antal ej sysselsatta per 100 sysselsatta ----

folkmangd <- hamta_folkmangd(geografier)
invanare <- folkmangd$data |>
  filter(Kon == "Totalt", Aldersgrupp == "Totalt") |>
  select(Ar, Regionkod, Region, Invanare = Antal)
gemensamma_ar <- intersect(sysselsatta$Ar, invanare$Ar)
stopifnot(length(gemensamma_ar) > 0L)
forsorjningskvot <- sysselsatta |>
  filter(Ar %in% gemensamma_ar) |>
  left_join(invanare, by = c("Ar", "Regionkod"), relationship = "one-to-one") |>
  mutate(Varde = if_else(Sysselsatta > 0, 100 * (Invanare - Sysselsatta) / Sysselsatta, NA_real_))
stopifnot(all(is.na(forsorjningskvot$Varde) | forsorjningskvot$Varde >= 0))

# ---- Lägg till källmetadata ----

senaste_ar <- max(gemensamma_ar)
styrande <- c(
  if (max(sysselsatta$Ar) == senaste_ar) tabell,
  if (max(invanare$Ar) == senaste_ar) folkmangd$styrande
)
forsorjningskvot <- forsorjningskvot |>
  lagg_till_pxweb2_metadata(c(tabell, folkmangd$tabeller)) |>
  lagg_till_styrande_metadata(styrande)

list(
  Ekonomisk_forsorjningskvot = forsorjningskvot
)
