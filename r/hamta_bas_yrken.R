# ---- Gemensamt BAS-uttag för 3.2/2 och 3.4/3 ----
# Endast treställiga SSYK-koder summeras. Saknade delar ger saknad summa.
hamta_bas_yrken <- local({
  cache <- new.env(parent = emptyenv())
  function(regionkoder) {
    nyckel <- paste(sort(regionkoder), collapse = ",")
    if (!exists(nyckel, envir = cache, inherits = FALSE)) {
      meta <- pxweb2_meta("TAB4436")
      yrken <- names(unlist(meta$dimension$Yrke2012$category$label))
      yrken <- yrken[grepl("^[123][0-9]{2}$", yrken)]
      stopifnot(length(yrken) > 0L, !anyDuplicated(yrken))
      # Ett år per anrop håller uttaget under SCB:s cellgräns.
      data <- bind_rows(lapply(names(unlist(meta$dimension$Tid$category$label)), function(ar) {
        pxweb2_hamta_data("TAB4436", list(
          Region = sort(regionkoder), Yrke2012 = yrken, SNI2007 = "*",
          Kon = c("1", "2"), ContentsCode = "000006XZ", Tid = ar
        ))
      }))
      stopifnot(all(is.na(data$value) | data$value >= 0))
      cache[[nyckel]] <- data
    }
    cache[[nyckel]]
  }
})
