# ---- Hämta utsläpp från Nationella emissionsdatabasen ----

# Den nationella länsrapporten innehåller både rikstotalen och kommunerna.
smhi_url <- paste0(
  "https://nationellaemissionsdatabasen.smhi.se/api/getexcelfile/",
  "?county=0&municipality=0&sub=GGT"
)
smhi_kalla_id <- "NED:GGT:county=0:municipality=0"

smhi_fil <- tempfile(fileext = ".xlsx")
httr2::request(smhi_url) %>%
  httr2::req_retry(max_tries = 5, retry_on_failure = TRUE) %>%
  httr2::req_perform(path = smhi_fil)

smhi_raw <- readxl::read_excel(
  smhi_fil,
  sheet = "Växthusgaser totalt",
  col_names = FALSE,
  col_types = "text",
  .name_repair = "unique_quiet"
)
unlink(smhi_fil)

smhi_uppdaterad_datum <- smhi_raw[[2]][1] %>%
  stringr::str_extract("[0-9]{4}-[0-9]{2}-[0-9]{2}") %>%
  as.Date()
if (is.na(smhi_uppdaterad_datum)) warning("Källans uppdateringsdatum saknas för SMHI.")

ar_rubrik <- unlist(smhi_raw[6, ], use.names = FALSE)
ar_kolumner <- which(stringr::str_detect(ar_rubrik, "^[0-9]{4}$"))
smhi_ar <- ar_rubrik[ar_kolumner]

if (length(smhi_ar) == 0 || anyDuplicated(smhi_ar) ||
    !identical(unname(unlist(smhi_raw[7, 1:4])), c("Huvudsektor", "Undersektor", "Län", "Kommun"))) {
  stop("SMHI-filens kolumner för geografi och år kunde inte identifieras.")
}

smhi_data <- smhi_raw[-(1:7), c(1:4, ar_kolumner)]
names(smhi_data) <- c("Huvudsektor", "Undersektor", "Lan_kalla", "Kommun_kalla", smhi_ar)


# ---- Bearbeta utsläpp från transporter ----

df_utslapp_transporter <- smhi_data %>%
  filter(Huvudsektor == "Transporter") %>%
  mutate(
    Typ = case_when(
      Lan_kalla == "Alla" & Kommun_kalla == "Alla" ~ "Riket",
      Kommun_kalla == "Alla" ~ "Län",
      TRUE ~ "Kommun"
    ),
    Region = case_when(
      Typ == "Riket" ~ "Riket",
      Typ == "Län" ~ Lan_kalla,
      TRUE ~ Kommun_kalla
    ),
    Lan = if_else(Typ == "Riket", "Riket", Lan_kalla),
    Undersektor = if_else(Undersektor == "Alla", "Transporter totalt", Undersektor)
  ) %>%
  inner_join(
    filter(region_tabell, Regionkod %in% regioner),
    by = c("Region", "Typ", "Lan")
  ) %>%
  pivot_longer(all_of(smhi_ar), names_to = "Ar", values_to = "Varde") %>%
  mutate(
    Ar = as.integer(Ar),
    Varde = readr::parse_double(Varde, locale = readr::locale(decimal_mark = ".")),
    Variabel = "Utsläpp av växthusgaser från transportsektorn, ton CO2-ekvivalenter",
    Variabel_kort = "Växthusgasutsläpp från transporter"
  ) %>%
  select(
    Region, Undersektor, Varde, Ar, Variabel, Variabel_kort,
    Regionkod, Regionkod_kolada, Region_kort, Lan, Lan_kort, Typ
  )

nyckel <- c("Regionkod", "Undersektor", "Ar")
if (!setequal(unique(df_utslapp_transporter$Regionkod), regioner) ||
    anyDuplicated(df_utslapp_transporter[nyckel]) ||
    any(!is.finite(df_utslapp_transporter$Varde)) ||
    any(df_utslapp_transporter$Varde < 0)) {
  stop("SMHI-data saknar förväntade geografier eller innehåller dubbletter eller ogiltiga värden.")
}


# ---- Lägg till metadata och returnera resultat ----

attr(df_utslapp_transporter, "dataset_metadata") <- tibble(
  Kalla_system = "Nationella emissionsdatabasen (SMHI)",
  Kalla_id = smhi_kalla_id,
  Kalla_uppdaterad = as.character(smhi_uppdaterad_datum),
  Kalla_uppdaterad_datum = smhi_uppdaterad_datum,
  Hamtad_datum = Sys.Date()
)
df_utslapp_transporter <- lagg_till_styrande_metadata(
  df_utslapp_transporter, styrande_kallor = smhi_kalla_id
)

list(
  Utsläpp_transport = df_utslapp_transporter
)
