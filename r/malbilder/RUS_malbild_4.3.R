# ---- Fossiloberoende personbilar ----

kpi_fossiloberoende <- "U00501"

# ---- Hämta och bearbeta fossiloberoende personbilar från Kolada ----

df_fossiloberoende <- hamta_kolada_data(
  regioner = regioner,
  kpi = kpi_fossiloberoende
) %>%
  mutate(
    Ar = as.integer(Ar),
    Varde = as.numeric(Varde),
    Variabel = paste0(
      "Fossiloberoende personbilar, andel av totalt antal bilar ",
      "i det geografiska området (%)"
    ),
    Variabel_kort = "Fossiloberoende personbilar, andel (%)"
  ) %>%
  left_join(
    region_tabell,
    by = "Regionkod_kolada"
  ) %>%
  select(
    Region,
    Kon,
    Varde,
    Ar,
    Variabel,
    Variabel_kort,
    Regionkod,
    Regionkod_kolada,
    Region_kort,
    Lan,
    Lan_kort,
    Typ,
    everything()
  )

if (nrow(df_fossiloberoende) == 0) {
  stop("Kolada returnerade inga värden för U00501.", call. = FALSE)
}

if (any(is.na(df_fossiloberoende$Regionkod))) {
  stop(
    "Minst en Kolada-geografi kunde inte matchas mot region_tabell.",
    call. = FALSE
  )
}

if (any(
  df_fossiloberoende$Varde < 0 |
  df_fossiloberoende$Varde > 100,
  na.rm = TRUE
)) {
  warning(
    "U00501 innehåller värden utanför intervallet 0-100.",
    call. = FALSE
  )
}


# ---- Lägg till metadata ----

df_fossiloberoende <- df_fossiloberoende %>%
  lagg_till_kolada_metadata(kpi = kpi_fossiloberoende) %>%
  lagg_till_styrande_metadata(
    styrande_kallor = kpi_fossiloberoende
  )


# ---- Returnera resultat ----

stopifnot(is.integer(df_fossiloberoende$Ar))
stopifnot(!is.null(attr(df_fossiloberoende, "dataset_metadata", exact = TRUE)))
stopifnot(length(attr(df_fossiloberoende, "styrande_kalla", exact = TRUE)) > 0)

list(
  Fossiloberoende_personbilar = df_fossiloberoende
)
