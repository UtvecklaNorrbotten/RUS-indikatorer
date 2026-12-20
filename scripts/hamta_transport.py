"""Förstakällor för cykelväg och hamntrafik. CSV läses av det gemensamma R-flödet."""
import json
from pathlib import Path
import argparse
import csv
import io
import re
import sys
from urllib.parse import urljoin
import requests
import openpyxl
from bs4 import BeautifulSoup

SJO = 'https://www.trafa.se/sjofart/sjotrafik/'
CYKEL = 'https://2030.miljobarometern.se/report//nationella-indikatorer/beteendet/tillgang-till-gang-och-cykelvagar-b3j/cykelvaglangd/data/'

def get(url):
    r = requests.get(url, timeout=90)
    r.raise_for_status()
    return r

def value(v):
    if v is None or str(v).strip() in ('', '..', '.', 'U', '…'):
        return None
    if str(v).strip() in ('–', '−', '-'):
        return 0
    n = float(str(v).replace('\xa0', '').replace(' ', '').replace(',', '.'))
    if n < 0:
        raise ValueError(f'Negativt källvärde: {v}')
    return n

def cykel():
    import json
    names = json.load(open('r/regionnamn.json'))
    codes = {n: c for c, n in names.items() if c == '00' or len(c) == 4}
    sheet = openpyxl.load_workbook(io.BytesIO(get(CYKEL).content), data_only=True).active
    rows = list(sheet.values)
    assert rows[0] == ('Name', 'Sign', 'Measure area', 'Date', 'Year', 'Value')
    data = {}
    for name, sign, area, date, year, val in rows[1:]:
        if area in codes and year >= 2021:
            assert name == 'Cykelväglängd' and sign == 'N.B3.J.2'
            key = (int(year), codes[area], area)
            assert key not in data
            data[key] = value(val)
    years = sorted({key[0] for key in data})
    assert years and any(k[1] == '00' for k in data)
    # Utebliven rapportering saknar rad i exporten. Komplettera med tomt värde, aldrig noll.
    return ['Ar', 'Regionkod', 'Region', 'Varde'], [
        (y, c, n, data.get((y, c, n))) for y in years for n, c in codes.items()
    ]

def sjofart(kind):
    soup = BeautifulSoup(get(SJO).text, 'html.parser')
    annual = {}
    for a in soup.select('a[href]'):
        m = re.search(r'/sjotrafik-(\d{4})\.xlsx$', a['href'])
        if m:
            annual[int(m[1])] = urljoin(SJO, a['href'])
    assert annual, 'Ingen årsarbetsbok hittad'
    # Senaste filen innehåller reviderat föregående år. Äldre publicerad historik behålls av R-skriptet.
    latest = max(annual)
    book = openpyxl.load_workbook(io.BytesIO(get(annual[latest]).content), data_only=True)
    sheet = book['Tabell 20' if kind == 'gods' else 'Tabell 19']
    rows = list(sheet.values)
    title = str(rows[1][0])
    assert ('Godshantering' in title and '1000' in title) if kind == 'gods' else 'Handelsfartyg' in title
    assert rows[7][1] == latest and rows[7][2] == latest - 1
    if kind == 'gods':
        assert rows[5][4] == 'Lossat' and rows[5][8] == 'Lastat'
    else:
        assert 'ankommande fartyg' in rows[4][1]
    result = []
    for row in rows:
        if row[0] not in ('Luleå', 'Piteå'):
            continue
        for year, shift in [(latest, 0), (latest - 1, 2)]:
            columns = [('Lossat gods', 4 + shift), ('Lastat gods', 8 + shift)] if kind == 'gods' else [('Ankommande fartyg', 1 if shift == 0 else 2)]
            for direction, col in columns:
                result.append((year, '25', 'Norrbottens län', row[0], direction, value(row[col])))
    assert len(result) == (8 if kind == 'gods' else 4)
    print(f'Källfil: {annual[latest]}', file=sys.stderr)
    page = '4.2/3' if kind == 'gods' else '4.2/3/fartyg'
    old_file = Path(page, 'data.json')
    if old_file.exists():
        old = json.loads(old_file.read_text())
        assert old['version'] == 2
        for code, port, direction, values in old['series']:
            for year, v in zip(old['years'], values):
                if year < latest - 1:
                    result.append((year, code, old['regions'][code], old['dimensions']['Hamn'][port], old['dimensions']['Riktning'][direction], v))
    return ['Ar', 'Regionkod', 'Region', 'Hamn', 'Riktning', 'Varde'], result

FLYG = 'https://transportstyrelsen.entryscape.net/rowstore/dataset/4742f5c5-e877-4baa-b45c-4e3ab39a629e/json'
AIRPORTS = ['ARVIDSJAUR', 'GÄLLIVARE', 'KIRUNA', 'LULEÅ', 'PAJALA']

def flyg():
    from collections import defaultdict
    from datetime import date
    from concurrent.futures import ThreadPoolExecutor
    def airport(name):
        rows = []
        offset = 0
        while True:
            r = requests.get(FLYG, params={'rapporterande flygplats - namn': name, '_limit': 5000, '_offset': offset}, timeout=90)
            r.raise_for_status()
            obj = r.json()
            assert obj['results'], 'Ofullständig flygplatshämtning'
            rows.extend(obj['results'])
            offset += len(obj['results'])
            if offset >= obj['resultCount']:
                assert offset == obj['resultCount']
                break
        return name, rows
    return aggregate_flyg(dict(ThreadPoolExecutor(max_workers=5).map(airport, AIRPORTS)))

def aggregate_flyg(airports):
    from collections import defaultdict
    from datetime import date
    result = []
    for name, rows in airports.items():
        sums = defaultdict(list)
        months = defaultdict(set)
        for r in rows:
            assert r['rapporterande flygplats - namn'] == name
            year = int(r['period - år'])
            if year >= date.today().year:
                continue  # Visa bara avslutade kalenderår; ingen årssiffra för del av året.
            months[year].add(int(r['period - månadsnummer']))
            if r['rörelseklass - rörelseklass'] not in ('Linjefart', 'Charter'):
                continue
            direction = r['ankomst/avgång - ankomst-avgång']
            assert direction in ('Ankomst', 'Avgång')
            raw = r['passagerare']
            sums[(year, direction)].append(None if raw in ('-', '..', 'U', '') else value(raw))
        for year in sorted(months):
            totals = {}
            for direction in ['Ankomst', 'Avgång']:
                vs = sums[(year, direction)]
                totals[direction] = sum(vs) if vs and all(v is not None for v in vs) and len(months[year]) == 12 else None
                result.append((year, '25', 'Norrbottens län', name.title(), direction, totals[direction]))
            total = sum(totals.values()) if all(v is not None for v in totals.values()) else None
            result.append((year, '25', 'Norrbottens län', name.title(), 'Totalt', total))
    return ['Ar', 'Regionkod', 'Region', 'Flygplats', 'Riktning', 'Varde'], result

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('source', choices=['cykel', 'gods', 'fartyg', 'flyg'])
    args = p.parse_args()
    header, rows = cykel() if args.source == 'cykel' else flyg() if args.source == 'flyg' else sjofart(args.source)
    writer = csv.writer(sys.stdout)
    writer.writerow(header)
    writer.writerows(rows)
