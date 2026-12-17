"""Uppdatera 1.4/5 från Brås årsvisa kommuntabell."""
import argparse
import json
from datetime import date
from pathlib import Path

from bra_scraper.BRA import BRA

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


def update(data, topic, full):
    years = sorted({p.period_start.year for p in topic.periods
                    if p.periodicity == "yearly" and p.period_start.year >= 1996})
    old = data["years"]
    if not years or years != list(range(1996, years[-1] + 1)) or years[:len(old)] != old:
        raise ValueError("Brås årsserie är ofullständig")
    start = 0 if full else max(0, len(old) - 2)
    regions = [r.label for r in topic.regions if int(r.id) in CODES]
    crimes = [c.label for c in topic.crimes if int(c.id) in CRIMES]
    if len(regions) != 14 or len(crimes) != 2:
        raise ValueError("Kontrollera Brås kommuner och brottsgrupper")
    result = topic.query(regions=regions, crimes=crimes, measures=list(MEASURES),
                         period_start=f"{years[start]}-01-01", period_end=f"{years[-1]}-12-31")
    values = {}
    for row in result.data:
        period = row["period"]
        if period.periodicity != "yearly" or "prelim" in period.label.lower():
            raise ValueError(period.label)
        key = (CODES[int(row["region"].id)], CRIMES[int(row["crime"].id)],
               MEASURES[row["measure"].id], period.period_start.year)
        value = row["value"]
        if key in values or (value is not None and (value < 0 or int(value) != value)):
            raise ValueError(key)
        values[key] = None if value is None else int(value)
    if len(values) != 56 * (len(years) - start):
        raise ValueError("Ofullständigt svar från Brå")
    for code, crime, measure, series in data["series"]:
        new = [values[code, crime, measure, y] for y in years[start:]]
        if all(v is None for v in new):
            raise ValueError((code, crime, measure))
        series[start:] = new
    data["years"] = years


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--full", action="store_true")
    args = parser.parse_args()
    data = json.loads(FILE.read_text(encoding="utf-8"))
    before = json.dumps(data)
    all_topics = BRA().topics
    topics = [t for t in all_topics if all(word in t.label.lower() for word in
              ("årsvis", "kommun", "1996")) and t.level == "brottstyp"]
    if len(topics) != 1:
        raise RuntimeError("Brås årsvisa kommuntabell saknas eller är tvetydig")
    update(data, topics[0], args.full)
    if json.dumps(data) != before:
        data["updated"] = date.today().isoformat()
        temp = FILE.with_suffix(".tmp")
        temp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        temp.replace(FILE)

    for t in all_topics:
        if 'årsvis' in t.label.lower() and t.level == 'brottstyp':
            print('TOPIC', t.label, [(r.id,r.label) for r in t.regions][:4])
            print('GROUPS', [(c.id,c.label) for c in t.crimes if c.label.lower().endswith(('brott mot person','brott mot förmögenhet'))][:4])
            national = [r.label for r in t.regions if r.label.lower() in ('hela landet','riket','sverige')]
            groups = [c.label for c in t.crimes if c.label.lower().endswith(('brott mot person','brott mot förmögenhet'))]
            if national and len(groups)==2:
                result=t.query(regions=national,crimes=groups,period_start='1996-01-01',period_end='2025-12-31',measures=list(MEASURES))
                print('SERIES',json.dumps([[r['period'].period_start.year,r['crime'].id,r['measure'].id,r['value']] for r in result.data]))
