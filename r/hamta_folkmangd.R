# ---- Hitta nya årstabeller via SCB:s katalogmetadata ----

folkmangdens_arstabeller <- local({
  sparade <- NULL

  function() {
    if (!is.null(sparade)) return(sparade)
    # Katalogen fångar även om SCB lägger efterföljande år i en ny årstabell.
    katalog <- httr2::request(sub("/$", "", scb_api)) |>
      httr2::req_url_query(lang = "sv", query = "utökade åldersgrupper", pageSize = 100L) |>
      httr2::req_retry(max_tries = 3) |>
      httr2::req_timeout(30) |>
      httr2::req_perform() |>
      httr2::resp_body_json(simplifyVector = TRUE)
    tabeller <- katalog$tables
    prefix <- "Folkmängden efter region, ålder (utökade åldersgrupper) och kön."
    stopifnot(is.data.frame(tabeller), katalog$page$totalPages == 1L)
    tabeller <- tabeller[startsWith(tabeller$label, prefix) &
      grepl("^[0-9]{4}$", tabeller$lastPeriod) & tabeller$lastPeriod >= "2025", ]
    if (!nrow(tabeller)) stop("SCB:s årstabell för folkmängd från 2025 saknas.")
    sparade <<- tabeller[order(tabeller$updated, decreasing = TRUE), ]
    sparade
  }
})


# ---- Hämta folkmängd per 31 december för gemensam användning ----

hamta_folkmangd <- local({
  sparad <- NULL

  function(geografier) {
    if (identical(sparad$geografier, geografier)) return(sparad)

    aldre <- pxweb2_hamta_data("TAB638", list(
      Region = geografier, Civilstand = NA_character_, Kon = c("1", "2"),
      Alder = c(as.character(0:99), "100+", "tot"),
      ContentsCode = "BE0101N1", Tid = as.character(1995:2024)
    )) |>
      transmute(
        Ar = as.integer(Tid), Regionkod = Region, Kon,
        Aldersgrupp = case_when(
          Alder == "tot" ~ "Totalt",
          Alder %in% as.character(0:19) ~ "0–19 år",
          Alder %in% as.character(20:64) ~ "20–64 år",
          TRUE ~ "65+ år"
        ),
        Antal = value
      ) |>
      summarise(Antal = sum(Antal), .by = c(Ar, Regionkod, Kon, Aldersgrupp))
    aldre <- bind_rows(aldre, aldre |>
      summarise(Antal = sum(Antal), .by = c(Ar, Regionkod, Aldersgrupp)) |>
      mutate(Kon = "TotSa"))

    tabeller <- folkmangdens_arstabeller()

    grupper <- c("-19" = "0–19 år", "20-64" = "20–64 år", "65+" = "65+ år", TotSA = "Totalt")
    nyare <- bind_rows(lapply(tabeller$id, function(tabell) {
      meta <- pxweb2_meta(tabell)
      innehall <- names(meta$dimension$ContentsCode$category$label)
      stopifnot(length(innehall) == 1L)
      ar <- names(meta$dimension$Tid$category$label)
      ar <- ar[grepl("^[0-9]{4}$", ar) & ar >= "2025"]
      pxweb2_hamta_data(tabell, list(
        Region = geografier, Alder = names(grupper), Kon = c("TotSa", "1", "2"),
        ContentsCode = innehall, Tid = ar
      )) |>
        transmute(Ar = as.integer(Tid), Regionkod = Region, Kon,
                  Aldersgrupp = unname(grupper[Alder]), Antal = value, Tabell = tabell)
    })) |>
      distinct(Ar, Regionkod, Kon, Aldersgrupp, .keep_all = TRUE)
    stopifnot(setequal(unique(nyare$Ar), seq.int(2025L, as.integer(max(tabeller$lastPeriod)))))

    data <- bind_rows(aldre, select(nyare, -Tabell)) |>
      mutate(Kon = recode(Kon, "1" = "Män", "2" = "Kvinnor", TotSa = "Totalt")) |>
      left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
    stopifnot(all(is.na(data$Antal) | (data$Antal >= 0 & data$Antal == floor(data$Antal))))

    sparad <<- list(
      geografier = geografier, data = data, tabeller = c("TAB638", unique(nyare$Tabell)),
      styrande = unique(nyare$Tabell[nyare$Ar == max(nyare$Ar)])
    )
    sparad
  }
})

# ---- Spara årsvisa totaler från samma uttag som 2.1/2 ----

spara_folkmangd <- function(geografier, fil) {
  totaler <- hamta_folkmangd(geografier)$data |>
    filter(Kon == "Totalt", Aldersgrupp == "Totalt") |>
    select(Ar, Regionkod, Antal) |>
    arrange(Ar, Regionkod)
  stopifnot(!anyNA(totaler), all(totaler$Antal > 0),
            setequal(totaler$Regionkod, geografier),
            setequal(totaler$Ar, seq.int(1995L, max(totaler$Ar))),
            all(table(totaler$Ar, totaler$Regionkod) == 1L))
  dir.create(dirname(fil), showWarnings = FALSE, recursive = TRUE)
  temp <- tempfile(tmpdir = dirname(fil))
  on.exit(unlink(temp))
  totaler$Antal <- as.integer(totaler$Antal)
  write.csv(totaler, temp, quote = FALSE, row.names = FALSE)
  stopifnot(file.rename(temp, fil))
}
