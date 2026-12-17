"""Uppdatera 1.4/5 från Brås årsvisa kommun- och rikstabeller."""
import argparse
import csv
import json
from datetime import date
from pathlib import Path

FILE = Path("1.4/5/data.json")
# Brås region-id och motsvarande kommunkod i SCB:s indelning.
CODES = {
    8430: "2505", 8431: "2506", 8432: "2510", 8433: "2513",
    8434: "2514", 8435: "2518", 8436: "2521", 8437: "2523",
    8438: "2560", 8439: "2580", 8440: "2581", 8441: "2582",
    8442: "2583", 8443: "2584",
}
CRIMES = {11086: 0, 11087: 1}
MEASURES = {"per capita": 0, "count": 1}


def update(data, topic, full, codes):
    years = sorted({p.period_start.year for p in topic.periods
                    if p.periodicity == "yearly" and p.period_start.year >= 1996})
    old = data["years"]
    if not years or years != list(range(1996, years[-1] + 1)) or years[:len(old)] != old:
        raise ValueError("Brås årsserie är ofullständig")
    start = 0 if full else max(0, len(old) - 2)
    regions = [r.label for r in topic.regions if int(r.id) in codes]
    crimes = [c.label for c in topic.crimes if int(c.id) in CRIMES]
    if len(regions) != len(codes) or len(crimes) != 2:
        raise ValueError("Kontrollera Brås kommuner och brottsgrupper")
    result = topic.query(regions=regions, crimes=crimes, measures=list(MEASURES),
                         period_start=f"{years[start]}-01-01", period_end=f"{years[-1]}-12-31")
    values = {}
    for row in result.data:
        period = row["period"]
        if period.periodicity != "yearly" or "prelim" in period.label.lower():
            raise ValueError(period.label)
        key = (codes[int(row["region"].id)], CRIMES[int(row["crime"].id)],
               MEASURES[row["measure"].id], period.period_start.year)
        value = row["value"]
        if key in values or (value is not None and (value < 0 or int(value) != value)):
            raise ValueError(key)
        values[key] = None if value is None else int(value)
    if len(values) != len(codes) * 4 * (len(years) - start):
        raise ValueError("Ofullständigt svar från Brå")
    for code, crime, measure, series in data["series"]:
        if code not in codes.values():
            continue
        new = [values[code, crime, measure, y] for y in years[start:]]
        if all(v is None for v in new):
            raise ValueError((code, crime, measure))
        series[start:] = new
    data["years"] = years



def county_population():
    totals = {}
    with Path("data/folkmangd.csv").open(encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            if row["Regionkod"] != "25":
                continue
            year, count = int(row["Ar"]), int(row["Antal"])
            if year in totals or count <= 0:
                raise ValueError(f"Ogiltig folkmängd för Norrbotten {year}")
            totals[year] = count
    return totals


def county_series(data):
    population = county_population()
    missing = set(range(data["years"][0] - 1, data["years"][-1] + 1)) - population.keys()
    if missing:
        raise ValueError(f"SCB:s folkmängd saknas för {sorted(missing)}")
    for crime in CRIMES.values():
        counts = [series for code, group, metric, series in data["series"]
                  if code in CODES.values() and group == crime and metric == 1]
        if len(counts) != 14:
            raise ValueError("Alla 14 kommuner krävs")
        totals, rates = [], []
        for i, year in enumerate(data["years"]):
            values = [row[i] for row in counts]
            total = None if None in values else sum(values)
            mean = (population[year - 1] + population[year]) / 2
            totals.append(total)
            rates.append(None if total is None else int(total * 100000 / mean + 0.5))
        yield ["25", crime, 0, rates]
        yield ["25", crime, 1, totals]


def fetch_crimes(data, full):
    from bra_scraper.BRA import BRA

    all_topics = BRA().topics
    topics = [t for t in all_topics if all(word in t.label.lower() for word in
              ("årsvis", "kommun", "1996")) and t.level == "brottstyp"]
    if len(topics) != 1:
        raise RuntimeError("Brås årsvisa kommuntabell saknas eller är tvetydig")
    national, = [t for t in all_topics if "årsvis" in t.label.lower()
                 and "land" in t.label.lower() and "1975" in t.label and t.level == "brottstyp"]
    # Båda uttagen ska utgå från samma tidigare årslista.
    old_years = data["years"]
    update(data, topics[0], full, CODES)
    municipal_years = data["years"]
    data["years"] = old_years
    update(data, national, full, {8291: "00"})
    if data["years"] != municipal_years:
        raise ValueError("Brås kommun- och riksserier har olika slutår")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--full", action="store_true")
    mode.add_argument("--population-only", action="store_true",
                      help="Räkna om länet från sparade kommuntal och aktuell folkmängd")
    args = parser.parse_args()
    data = json.loads(FILE.read_text(encoding="utf-8"))
    before = json.dumps(data)
    if not args.population_only:
        fetch_crimes(data, args.full)
    data["series"] = [s for s in data["series"] if s[0] != "25"]
    data["series"].extend(county_series(data))
    if json.dumps(data) != before:
        data["updated"] = date.today().isoformat()
        temp = FILE.with_suffix(".tmp")
        temp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        temp.replace(FILE)
