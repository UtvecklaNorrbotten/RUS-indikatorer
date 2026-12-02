# ---- Hämta SCB:s undersökning om rekryteringsbehov ----

kallor <- list(
  TAB2527 = list(
    delomrade = "Rekryteringsaktivitet", falt = "RekrytErf",
    svar = c(Rrek1Prob1 = "Upplevde problem med rekrytering",
             Rrek1Prob0 = "Rekryterade utan upplevda problem",
             Rrek0 = "Rekryterade inte eller hade inte kommit tillräckligt långt"),
    matt = c("000005VU", "000005VV")
  ),
  TAB6056 = list(
    delomrade = "Utfall av rekryteringen", falt = "LyckatsEjLyckats",
    svar = c(Rlir0 = "Lyckades rekrytera så många som söktes",
             Rlir = "Lyckades inte rekrytera så många som söktes"),
    matt = c("000007VP", "000007VQ")
  ),
  TAB6533 = list(
    delomrade = "Anställningsplaner", falt = "ForandringTotAnst",
    svar = c(Ranstplan1 = "Oförändrat antal anställda", Ranstplan2 = "Viss ökning",
             Ranstplan3 = "Stor ökning (mer än 10 %)", Ranstplan4 = "Viss minskning",
             Ranstplan5 = "Stor minskning (mer än 10 %)", Ranstplan6 = "Kan inte bedöma"),
    matt = c("000007W4", "000007W5")
  )
)

rekrytering <- bind_rows(lapply(names(kallor), function(tabell) {
  kalla <- kallor[[tabell]]
  query <- c(
    setNames(list(names(kalla$svar)), kalla$falt),
    list(Redovisningsgrupp = unlist(installningar$regionCodes), ContentsCode = kalla$matt, Tid = "*")
  )
  pxweb2_hamta_data(tabell, query) |>
    transmute(
      Period = Tid, Regionkod = Redovisningsgrupp,
      Delomrade = kalla$delomrade, Svar = unname(kalla$svar[.data[[kalla$falt]]]),
      Matt = if_else(ContentsCode == kalla$matt[1], "Varde", "Marginal"),
      value
    ) |>
    pivot_wider(names_from = Matt, values_from = value)
})) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")

# ---- Validera andelar och källdatum ----

stopifnot(
  all(is.na(rekrytering$Varde) | dplyr::between(rekrytering$Varde, 0, 100)),
  all(is.na(rekrytering$Marginal) | dplyr::between(rekrytering$Marginal, 0, 100)),
  all(is.na(rekrytering$Varde) == is.na(rekrytering$Marginal))
)
rekrytering <- rekrytering |>
  lagg_till_pxweb2_metadata(names(kallor)) |>
  lagg_till_styrande_metadata(names(kallor))

list(
  Rekryteringslage = rekrytering
)
