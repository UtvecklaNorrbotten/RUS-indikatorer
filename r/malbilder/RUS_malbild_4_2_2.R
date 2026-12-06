# ---- Hämta publicerade värden från förstakällan ----
fil <- tempfile(fileext = ".csv")
status <- system2("python3", c("scripts/hamta_transport.py", "flyg"), stdout = fil)
if (status != 0L) stop("Källhämtningen misslyckades; tidigare data behålls.")
df <- read.csv(fil, colClasses = c(Regionkod = "character"), na.strings = "", check.names = FALSE)
unlink(fil)
df$Varde <- as.numeric(df$Varde)
attr(df, "tillganglighetsdatum") <- as.Date(NA)
list(Flygpassagerare = df)
