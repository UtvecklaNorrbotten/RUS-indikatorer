# ---- Hämta regional och nationell olycksstatistik från Strada ----

blad <- c(Län = "Län_Olyckstyp (P+S)", Riket = "Skadade (P+S)")
kallor <- c(
  Län = "Strada:regional_arsstatistik:Län_Olyckstyp_P+S",
  Riket = "Strada:nationell_arstatistik:Skadade_P+S"
)
olyckstyper <- c(
  "Gående (fallolyckor)" = "Fallolyckor bland gående",
  "Gående (påkörningsolyckor)" = "Påkörningsolyckor bland gående",
  "Cykel-moped" = "Cykel-moped"
)
skadegrader <- c(
  "Allvarligt skadad (ISS 9-)",
  "Måttligt skadad (ISS 4-8)",
  "Lindrigt skadad (ISS 1-3)"
)

strada_data <- list()
strada_metadata <- list()

for (typ in names(strada_filer)) {
  fil <- tempfile(fileext = ".xlsx")
  begaran <- httr2::request(strada_filer[[typ]]) |>
    httr2::req_timeout(60) |>
    httr2::req_retry(max_tries = 5, retry_on_failure = TRUE)
  svar <- httr2::req_perform(begaran, path = fil)
  if (length(kallversion) && !identical(httr2::resp_header(svar, "etag"), kallversion[[typ]])) {
    unlink(fil)
    stop("Stradas fil för ", typ, " ändrades mellan metadatakontrollen och hämtningen.")
  }
  raw <- readxl::read_excel(
    fil, sheet = blad[[typ]], col_names = FALSE, col_types = "text",
    .name_repair = "unique_quiet"
  )
  info <- readxl::read_excel(
    fil, sheet = "Info", range = if (typ == "Län") "D2" else "D3",
    col_names = FALSE, col_types = "date", .name_repair = "unique_quiet"
  )
  unlink(fil)

  datum <- as.Date(info[[1]][1])
  if (is.na(datum)) warning("Källans uppdateringsdatum saknas för Strada (", typ, ").")
  strada_metadata[[typ]] <- tibble(
    Kalla_system = "Transportstyrelsen, Strada",
    Kalla_id = kallor[[typ]],
    Kalla_uppdaterad = as.character(datum),
    Kalla_uppdaterad_datum = datum,
    Hamtad_datum = Sys.Date()
  )

  # Båda arbetsböckerna har en rubrikrad med de tre olyckstyperna.
  # Den nationella filen har dessutom separata avsnitt för t.ex. färdsätt.
  rubrikrader <- which(apply(raw, 1, function(rad) {
    sum(rad == "År", na.rm = TRUE) == length(skadegrader) &&
      all(names(olyckstyper) %in% rad)
  }))
  if (length(rubrikrader) != 1L) {
    stop("Kunde inte identifiera Stradas kolumnrubriker för olyckstyp.")
  }
  rubrikrad <- rubrikrader[[1]]
  rubriker <- unlist(raw[rubrikrad, ], use.names = FALSE)
  ar_kolumner <- which(rubriker == "År")
  data_rader <- seq.int(rubrikrad + 1L, nrow(raw))
  if (typ == "Riket") {
    # Det nationella olyckstypsavsnittet slutar vid första raden utan år.
    ar_i_avsnitt <- stringr::str_detect(raw[[ar_kolumner[1]]][data_rader], "^[0-9]{4}$")
    sista_rad <- match(FALSE, !is.na(ar_i_avsnitt) & ar_i_avsnitt, nomatch = length(data_rader) + 1L)
    data_rader <- head(data_rader, sista_rad - 1L)
  }

  for (i in seq_along(skadegrader)) {
    ar_kolumn <- ar_kolumner[[i]]
    slutkolumn <- c(ar_kolumner[-1L] - 1L, ncol(raw))[[i]]
    block <- seq.int(ar_kolumn + 1L, slutkolumn)
    kolumner <- block[match(names(olyckstyper), rubriker[block])]
    gradkolumn <- ar_kolumn + if (typ == "Län") 0L else 1L
    grad_rader <- seq.int(max(1L, rubrikrad - 5L), rubrikrad - 1L)
    if (anyNA(kolumner) || !skadegrader[[i]] %in% raw[[gradkolumn]][grad_rader]) {
      stop("Kunde inte verifiera kolumnblocket för skadegrad i Strada.")
    }

    delar <- raw[data_rader, c(ar_kolumn, kolumner)]
    names(delar) <- c("Ar", unname(olyckstyper))
    if (typ == "Län") {
      delar$Region <- raw[[ar_kolumn - 1L]][data_rader]
      delar <- delar %>%
        tidyr::fill(Region) %>%
        filter(Region == region_tabell$Region[match(lan_kod, region_tabell$Regionkod)])
    } else {
      delar$Region <- "Riket"
    }

    delar <- delar %>%
      filter(stringr::str_detect(Ar, "^[0-9]{4}$")) %>%
      pivot_longer(all_of(unname(olyckstyper)), names_to = "Olyckstyp", values_to = "Varde")
    # Tomma celler i källans pivottabell är noll. Övriga tecken kan vara bortfall.
    if (nrow(delar) == 0L ||
        any(!is.na(delar$Varde) & !stringr::str_detect(delar$Varde, "^[0-9]+$"))) {
      stop("Strada saknar årsdata eller innehåller ett oväntat värde för antal skadade.")
    }
    strada_data[[paste(typ, skadegrader[[i]])]] <- delar %>%
      mutate(
        Ar = as.integer(Ar),
        Varde = tidyr::replace_na(as.numeric(Varde), 0),
        Skadegrad = skadegrader[[i]]
      )
  }
}

df_vagtrafik_detalj <- bind_rows(strada_data)
nyckel <- c("Region", "Ar", "Olyckstyp", "Skadegrad")
if (length(strada_data) != length(strada_filer) * length(skadegrader) ||
    anyDuplicated(df_vagtrafik_detalj[nyckel]) ||
    any(count(df_vagtrafik_detalj, Region, Ar)$n != length(olyckstyper) * length(skadegrader))) {
  stop("Strada-data saknar kombinationer av region, år, olyckstyp och skadegrad.")
}


# ---- Beräkna totaler för de valda olyckstyperna och skadegraderna ----

df_vagtrafik_med_olyckstyp_total <- bind_rows(
  df_vagtrafik_detalj,
  df_vagtrafik_detalj %>%
    summarise(Varde = sum(Varde), .by = c(Region, Ar, Skadegrad)) %>%
    mutate(Olyckstyp = "Totalt")
)

df_vagtrafik <- bind_rows(
  df_vagtrafik_med_olyckstyp_total,
  df_vagtrafik_med_olyckstyp_total %>%
    summarise(Varde = sum(Varde), .by = c(Region, Ar, Olyckstyp)) %>%
    mutate(Skadegrad = "Totalt")
) %>%
  left_join(region_tabell, by = "Region") %>%
  mutate(
    Variabel = "Skadade i fall-, påkörnings- och cykel-mopedolyckor, antal",
    Variabel_kort = "Skadade i vägtrafikolyckor"
  ) %>%
  select(
    Region, Olyckstyp, Skadegrad, Varde, Ar, Variabel, Variabel_kort,
    Regionkod, Regionkod_kolada, Region_kort, Lan, Lan_kort, Typ
  )

if (!setequal(unique(df_vagtrafik$Regionkod), c(lan_kod, "00"))) {
  stop("Strada-data saknar uppgifter för valt län eller riket.")
}


# ---- Lägg till metadata och returnera resultat ----

attr(df_vagtrafik, "dataset_metadata") <- bind_rows(strada_metadata)
df_vagtrafik <- lagg_till_styrande_metadata(
  df_vagtrafik, styrande_kallor = unname(kallor)
)

list(
  Vägtrafikolyckor = df_vagtrafik
)
