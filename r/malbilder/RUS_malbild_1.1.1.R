# ---- Hämta kostnad för det egna kulturåtagandet ----

geografier <- unlist(installningar$regionCodes)
kommuner <- intersect(geografier, region_tabell$Regionkod[region_tabell$Typ == "Kommun"])
kommun_tabell <- "TAB4199"
region_tabell_id <- "TAB4242"
stopifnot(length(kommuner) == 14L,
          pxweb2_meta(kommun_tabell)$dimension$ContentsCode$category$unit[["00000060"]]$base == "tkr",
          pxweb2_meta(region_tabell_id)$dimension$ContentsCode$category$unit[["000000A8"]]$base == "mnkr")

# Studieförbund, allmän kultur, bibliotek och musik-/kulturskola. Fritid ingår inte.
kommunala <- pxweb2_hamta_data(kommun_tabell, list(
  Region = c("00", kommuner), Verksomrkom = c("310", "315", "320", "330"),
  ContentsCode = "00000060", Tid = "*"
)) |>
  summarise(Kronor = 1000 * sum(value), .by = c(Region, Tid)) |>
  rename(Regionkod = Region, Ar = Tid) |>
  # Kommunal statistik finns först från 2014; tidigare riksvärden är inte observationer.
  filter(as.integer(Ar) >= 2014L)

lanssumma <- kommunala |>
  filter(Regionkod %in% kommuner) |>
  summarise(Kronor = sum(Kronor), .by = Ar) |>
  mutate(Regionkod = lan_kod)
kommunala <- bind_rows(kommunala, lanssumma)

regionala <- pxweb2_hamta_data(region_tabell_id, list(
  Region = c("00", paste0(lan_kod, "L")), Verksomrkom = "6",
  ContentsCode = "000000A8", Tid = "*"
)) |>
  transmute(Regionkod = sub("L$", "", Region), Ar = Tid, Kronor = 1e6 * value)

# ---- Beräkna kronor per invånare för gemensamma år ----

folkmangd <- hamta_folkmangd(geografier)
befolkning <- folkmangd$data |>
  filter(Kon == "Totalt", Aldersgrupp == "Totalt") |>
  select(Ar, Regionkod, Region, Antal)
gemensamma_ar <- Reduce(intersect, list(as.integer(kommunala$Ar), as.integer(regionala$Ar), befolkning$Ar))
stopifnot(length(gemensamma_ar) > 0L)

# En regions samlade kostnad kan endast visas för länet och riket.
sammanlagt <- inner_join(kommunala, regionala, by = c("Ar", "Regionkod"),
                         suffix = c("_kommun", "_region"), relationship = "one-to-one") |>
  transmute(Ar, Regionkod, Kronor = Kronor_kommun + Kronor_region)
kostnad <- bind_rows("Kommuner" = kommunala, "Region" = regionala,
                     "Kommuner och region" = sammanlagt, .id = "Huvudman") |>
  mutate(Ar = as.integer(Ar)) |>
  filter(Ar %in% befolkning$Ar) |>
  left_join(befolkning, by = c("Ar", "Regionkod"), relationship = "many-to-one")
stopifnot(all(is.finite(kostnad$Antal) & kostnad$Antal > 0),
          all(is.na(kostnad$Kronor) | kostnad$Kronor >= 0))

# ---- Koppla källdatum till senaste gemensamma år ----

senaste <- max(gemensamma_ar)
styrande <- c(if (max(as.integer(kommunala$Ar)) == senaste) kommun_tabell,
              if (max(as.integer(regionala$Ar)) == senaste) region_tabell_id,
              if (max(befolkning$Ar) == senaste) folkmangd$styrande)
kostnad <- kostnad |>
  transmute(Ar, Regionkod, Region, Huvudman, Varde = Kronor / Antal) |>
  lagg_till_pxweb2_metadata(c(kommun_tabell, region_tabell_id, folkmangd$tabeller)) |>
  lagg_till_styrande_metadata(styrande)

list(Kulturkostnad_per_invanare = kostnad)
