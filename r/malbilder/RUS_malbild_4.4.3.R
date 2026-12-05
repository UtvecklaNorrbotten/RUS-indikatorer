# ---- Läs faktisk energianvändning i förstakällans tabell T3.9 ----

filer <- unlist(installningar$files)
energi <- bind_rows(lapply(names(filer), function(ar) {
  fil <- tempfile(fileext = ".xlsx")
  on.exit(unlink(fil))
  httr2::request(filer[[ar]]) |>
    httr2::req_retry(max_tries = 3) |>
    httr2::req_timeout(90) |>
    httr2::req_perform(path = fil)
  df <- readxl::read_excel(fil, sheet = "T3.9", range = "A1:V30", col_names = FALSE,
                           col_types = "text", .name_repair = "minimal")
  rubrik <- df[[1]][2]
  stopifnot(grepl(ar, rubrik, fixed = TRUE), grepl("Energianvändning", rubrik, fixed = TRUE),
            grepl("Faktisk", df[[5]][4], fixed = TRUE),
            grepl("kWh/m2", df[[5]][5], fixed = TRUE),
            grepl("MWh/", gsub(" ", "", df[[7]][5]), fixed = TRUE))
  # Kolumn E och G är punktskattningar. F och H är osäkerhetsmått i 2024 års fil.
  lan <- trimws(coalesce(df[[2]], df[[1]]))
  regionkod <- region_tabell$Regionkod[match(lan, region_tabell$Region)]
  regionkod[lan == "HELA RIKET" & !is.na(lan)] <- "00"
  behall <- !is.na(regionkod)
  tal <- function(x) {
    saknas <- is.na(x) | trimws(x) %in% c("", "..", "...", "–", "-")
    v <- suppressWarnings(as.numeric(x))
    if (any(!saknas & is.na(v))) stop("Oväntad värdemarkering i T3.9.")
    v[saknas] <- NA_real_
    v
  }
  data <- tibble(Ar = as.integer(ar), Regionkod = regionkod[behall],
                 Per_kvadratmeter = tal(df[[5]][behall]),
                 Per_lagenhet = 1000 * tal(df[[7]][behall])) |>
    pivot_longer(c(Per_kvadratmeter, Per_lagenhet), names_to = "Matt", values_to = "Varde") |>
    mutate(Matt = recode(Matt, Per_kvadratmeter = "kWh per kvadratmeter",
                         Per_lagenhet = "kWh per lägenhet")) |>
    left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
  stopifnot(setequal(data$Regionkod, unlist(installningar$regionCodes)),
            !anyDuplicated(data[c("Regionkod", "Matt")]))
  data
}))
stopifnot(all(is.na(energi$Varde) | energi$Varde >= 0), any(is.finite(energi$Varde)))
# Ingen gissad publiceringsdag utifrån statistikåret eller HTTP Last-Modified.
attr(energi, "tillganglighetsdatum") <- as.Date(NA_character_)
list(Energi_flerbostadshus = energi)
