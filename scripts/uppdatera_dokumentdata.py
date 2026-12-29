#!/usr/bin/env python3
"""PRV/PTS/Vinnova first-source documents -> validated RUS data and audit CSV.

Run from repository root. Original documents stay in a temporary directory.
Each indicator is staged and validated before replacing its published files.
No API substitutes and no reconstruction of missing/qualified source values.
"""
from __future__ import annotations

import argparse
from datetime import date
from decimal import Decimal
import csv
import hashlib
import io
import json
import math
import os
import re
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
REGIONS = json.loads((ROOT / 'r/regionnamn.json').read_text())
REGIONS.update(json.loads((ROOT / 'scripts/lan.json').read_text()))
SOURCES = json.loads((ROOT / 'scripts/dokumentkallor.json').read_text())
COUNTIES = {k: v for k, v in REGIONS.items() if len(k) == 2 and k != '00'}
PTS_CODES = ['00', '25'] + sorted(k for k in REGIONS if len(k) == 4 and k.startswith('25'))
AREAS = {'total': 'Totalt', 'tätbyggt': 'Tätbebyggt', 'glesbyggt': 'Glesbebyggt'}
FIELDS = ['Ar', 'Regionkod', 'Region', 'Bas', 'Omradestyp', 'Dampning', 'Mottagare',
          'Varde', 'Enhet', 'Kallvarde', 'Kvalificering', 'Namnare', 'Metodperiod',
          'Kalla', 'Kallfil', 'Kallversion', 'Tabell', 'Position']


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def compact(value):
    return re.sub(r'\s+', ' ', str(value or '')).strip()


def county_name(value):
    name = re.sub(r's? län$', '', compact(value), flags=re.I).strip().casefold()
    return 'dalarna' if name == 'dalarnas' else name


COUNTY_CODES = {county_name(v): k for k, v in COUNTIES.items()}
MUNICIPAL_CODES = {compact(v).casefold(): k for k, v in REGIONS.items() if len(k) == 4}


def count_value(token):
    if token in ('-', '–', '—'):
        return None, 'Saknas i källan (-)'
    require(bool(re.fullmatch(r'\d+', token)), f'Oväntat antal: {token!r}')
    return int(token), ''


def percent_value(value):
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        require(math.isfinite(value) and 0 <= value <= 1, f'Ogiltig andel: {value!r}')
        return float(Decimal(str(value)) * 100), ''
    if value in ('*', '-', 'n.a.', None):
        return None, {'*': 'Undertryckt (högst 20 i nämnaren)', '-': 'Saknas i källan',
                      'n.a.': 'Ej tillgängligt', None: 'Saknas i källan'}[value]
    if value == '>99,99%':
        # Keep the bound distinct from an exact observation. The chart uses a
        # labelled marker at its lower boundary, never an invented exact 100%.
        return 99.99, '>'
    require(False, f'Oväntat procentvärde: {value!r}')


class Documents:
    def __init__(self, source, offline=None):
        self.source, self.offline = source, Path(offline) if offline else None
        self.bodies, self.versions, self.pdfs = {}, {}, {}

    def pdf_text(self, name):
        if name not in self.pdfs:
            import pdfplumber
            with pdfplumber.open(io.BytesIO(self.body(name))) as pdf:
                self.pdfs[name] = [p.extract_text() or '' for p in pdf.pages]
        return self.pdfs[name]

    def request(self, url, method='GET'):
        for attempt in range(3):
            try:
                with urlopen(Request(url, method=method, headers={
                    'User-Agent': 'RUS-indikatorer/1.0 (+https://github.com/UtvecklaNorrbotten/RUS-indikatorer)'
                }), timeout=60) as response:
                    return (response.read() if method == 'GET' else b'', {
                        'url': response.url,
                        'etag': response.headers.get('ETag'),
                        'lastModified': response.headers.get('Last-Modified'),
                    })
            except HTTPError as exc:
                if exc.code < 500:
                    raise
            except OSError:
                if attempt == 2:
                    raise
            time.sleep(attempt + 1)
        raise RuntimeError(f'Kunde inte hämta {url}')

    def body(self, name):
        if name not in self.bodies:
            url = SOURCES[self.source]['files'][name]['url']
            if self.offline:
                data, headers = (self.offline / name).read_bytes(), {'url': url}
            else:
                data, headers = self.request(url)
            require(len(data) > 100, f'Tom fil: {name}')
            if name.endswith('.pdf'):
                require(data.startswith(b'%PDF'), f'Källan är inte PDF: {name}')
            if name.endswith('.xlsx'):
                require(data.startswith(b'PK'), f'Källan är inte Excel: {name}')
            if name.endswith('.html'):
                require(b'Radware Page' not in data, f'Skyddssida istället för källdata: {name}')
            self.bodies[name] = data
            self.versions[name] = {**headers, 'sha256': sha(data)}
            if name.endswith('.html'):
                from lxml import html
                main = html.fromstring(data).xpath('//main')
                require(len(main) == 1, f'{name}: huvudinnehållet har ändrats')
                self.versions[name]['contentHash'] = sha(compact(main[0].text_content()).encode())
        return self.bodies[name]

    def unchanged(self, saved):
        if self.offline:
            return False
        for name, item in SOURCES[self.source]['files'].items():
            previous = saved.get(name, {})
            try:
                _, head = self.request(item['url'], 'HEAD')
                # A weak ETag or Last-Modified alone cannot guarantee byte identity.
                etag = head.get('etag')
                if etag and not etag.startswith('W/'):
                    if head != {k: previous.get(k) for k in head}:
                        return False
                else:
                    self.body(name)
                    scope = 'contentHash' if name.endswith('.html') else 'sha256'
                    if self.versions[name][scope] != previous.get(scope):
                        return False
            except (HTTPError, OSError):
                self.body(name)
                scope = 'contentHash' if name.endswith('.html') else 'sha256'
                if self.versions[name][scope] != previous.get(scope):
                    return False
        return bool(saved)

    def row(self, name, year, code, value, raw, table, position, **extra):
        self.body(name)
        return {'Ar': int(year), 'Regionkod': code, 'Region': REGIONS[code],
                'Varde': value, 'Kallvarde': str(raw), 'Enhet': 'Antal ansökningar',
                'Kvalificering': '', 'Kalla': SOURCES[self.source]['files'][name]['url'],
                'Kallfil': name, 'Kallversion': self.versions[name]['sha256'],
                'Tabell': table, 'Position': position, **extra}


def prv_yearbook(documents, name, year, metric):
    title = f'Nationella {metric}ansökningar per län till PRV'
    matches = []
    for page_no, text in enumerate(documents.pdf_text(name), 1):
        if title in text and 'Tabellen baseras' in text:
            matches.append((page_no, text))
    require(len(matches) == 1, f'{name}: exakt en länstabell för {metric} krävs')
    page_no, text = matches[0]
    header = re.search(r'Län\s+((?:20\d{2}\s+){4}20\d{2})', text)
    require(header, f'{name}: årsrubrik har ändrats')
    years = [int(y) for y in header[1].split()]
    require(years == list(range(year - 4, year + 1)), f'{name}: oväntade tabellår {years}')
    require('svensk adress' in text, f'{name}: geografidefinitionen har ändrats')
    printed_page = text.strip().splitlines()[-1]
    require(printed_page.isdigit(), f'{name}: tryckt sidnummer saknas')
    rows, found = [], set()
    for line in text.splitlines():
        match = re.fullmatch(r'(.+?)\s+((?:[\d–—-]+\s+){4}[\d–—-]+)', line.strip())
        if not match or county_name(match[1]) not in COUNTY_CODES:
            continue
        code = COUNTY_CODES[county_name(match[1])]
        require(code not in found, f'{name}: dubblerad länsrad {code}')
        found.add(code)
        for y, token in zip(years, match[2].split(), strict=True):
            value, flag = count_value(token)
            rows.append(documents.row(name, y, code, value, token, title,
                f'Tryckt sida {printed_page}; PDF-sida {page_no}; {match[1]}; kolumn {y}',
                Kvalificering=flag, Arsutgava=year))
    require(found == set(COUNTIES), f'{name}: län saknas i {title}: {set(COUNTIES)-found}')
    return rows


def patents(documents):
    from lxml import html
    name = 'patent.html'
    tree = html.fromstring(documents.body(name))
    tables = tree.xpath('//table[caption[contains(., "Antal inkomna ansökningar per län")]]')
    require(len(tables) == 1, 'PRV: patenttabellens rubrik har ändrats')
    matrix = [[compact(c.text_content()) for c in r.xpath('./th|./td')]
              for r in tables[0].xpath('.//tr')]
    require(matrix[0][0] == 'Län', 'PRV: länsrubrik saknas')
    require(all(re.fullmatch(r'20\d{2}', x) for x in matrix[0][1:]), 'PRV: okända år')
    years = list(map(int, matrix[0][1:]))
    require(years == list(range(2014, max(years) + 1)), 'PRV: luckor i patentår')
    require(len(matrix) == 24, 'PRV: 21 län, utländska/okänt samt total krävs')
    require(matrix[-1][0] == 'Summa' and matrix[-2][0] == 'Utländska eller län ej fastställt',
            'PRV: patenternas kontrollrader har ändrats')
    require(all(len(r) == len(matrix[0]) for r in matrix), 'PRV: ojämn patenttabell')
    issues, output = [], []
    for col, year in enumerate(years, 1):
        tokens = [r[col] for r in matrix[1:]]
        require(all(x.isdigit() for x in tokens), 'PRV: patentantal ska vara heltal')
        actual, expected = sum(map(int, tokens[:-1])), int(tokens[-1])
        if actual != expected:
            require(year == max(years), f'PRV: fel i äldre år {year}; uppdateringen avbryts')
            issues.append(f'{year} hålls utanför: län samt utländska/okänt summerar till '
                          f'{actual}, källans totalrad anger {expected}. Inga värden har korrigerats.')
            continue
        found = set()
        for r in matrix[1:-2]:
            code = COUNTY_CODES.get(county_name(r[0]))
            require(code is not None and code not in found, 'PRV: okänt eller dubblerat län')
            found.add(code)
            output.append(documents.row(name, year, code, int(r[col]), r[col],
                tables[0].xpath('./caption')[0].text_content().strip(), f'{r[0]}; kolumn {year}'))
        require(found == set(COUNTIES), 'PRV: län saknas i patenttabellen')
    return output, issues


def extract_speed(documents):
    import openpyxl
    name = 'pts-speed2025.xlsx'
    workbook = openpyxl.load_workbook(io.BytesIO(documents.body(name)), data_only=True)
    info = ' '.join(compact(c.value) for row in workbook['Information'] for c in row if c.value)
    require('Hastighet' in info and '1 Gbit/s' in info and 'version 1.1' in info,
            'PTS: hastighetsbilagans titel/version har ändrats')
    rows = []
    for basis, label in [('hushåll', 'Hushåll'), ('företag', 'Företag')]:
        for level in ['sv', 'län', 'kommun']:
            sheet = workbook[f'Hastighet {level} {basis}']
            headers = [compact(c.value) for c in sheet[1]]
            require(len(headers) == len(set(headers)), 'PTS: dubblerade kolumnrubriker')
            index = {h: i for i, h in enumerate(headers)}
            required = ['Bas', 'Aggregerat på', 'Område', 'Årtal', f'Antal {basis}', 'I närhet av 1 Gbit/s']
            require(set(required) <= set(headers), f'PTS: saknade rubriker i {sheet.title}')
            require(headers[-1] == 'I närhet av 1 Gbit/s', 'PTS: måttkolumnens position har ändrats')
            for cells in sheet.iter_rows(min_row=2):
                values = [c.value for c in cells]
                if not any(x is not None for x in values):
                    continue
                row = dict(zip(headers, values, strict=True))
                year = row['Årtal']
                require(isinstance(year, int) and 2021 <= year <= 2025, f'PTS: ej granskad årgång {year}')
                if level == 'sv':
                    require(row['Sverige'] == 'Sverige' and row['Aggregerat på'] == 'riksnivå', 'PTS: fel riksrad')
                    code = '00'
                elif level == 'län':
                    code = COUNTY_CODES.get(county_name(row['Lännamn']))
                    require(code is not None and row['Aggregerat på'] == 'län', 'PTS: okänt län')
                else:
                    if COUNTY_CODES.get(county_name(row['Lännamn'])) != '25':
                        continue
                    code = MUNICIPAL_CODES.get(compact(row['Kommunnamn']).casefold())
                    require(code is not None and code[:2] == COUNTY_CODES.get(county_name(row['Lännamn']))
                            and row['Aggregerat på'] == 'kommun', 'PTS: fel kommun/länkoppling')
                if code not in PTS_CODES:
                    continue
                require(row['Bas'] == basis and row['Område'] in AREAS, f'PTS: okänd bas/områdestyp {sheet.title}')
                cell = cells[index['I närhet av 1 Gbit/s']]
                value, flag = percent_value(cell.value)
                denominator = row[f'Antal {basis}']
                require(isinstance(denominator, int) and denominator >= 0, 'PTS: ogiltig nämnare')
                require(denominator > 20 or value is None, 'PTS: oväntat oskyddat värde i liten grupp')
                rows.append(documents.row(name, year, code, value, cell.value,
                    sheet.title, cell.coordinate, Bas=label, Omradestyp=AREAS[row['Område']],
                    Enhet='Procent', Namnare=denominator, Kvalificering=flag,
                    Metodperiod=('2025: ny närhetsmodell och ortsindelning' if year == 2025 else
                                 '2022–2024: kompletterad närhetsmodell' if year >= 2022 else
                                 '2021: folkbokföringsbaserade hushåll')))
    require(len(rows) == len(PTS_CODES) * 5 * 2 * 3, 'PTS: ofullständig hastighetstabell')
    return {'rows': rows, 'updated': '2026-05-13'}


def extract_mobile(documents):
    import openpyxl
    name = 'pts-mobile2024.xlsx'
    workbook = openpyxl.load_workbook(io.BytesIO(documents.body(name)), data_only=True)
    sheet = workbook['Yttäckning - aggregerad']
    require('1 oktober 2024' in compact(sheet['A1'].value), 'PTS: mättidpunkt har ändrats')
    require('100x100' in compact(sheet['A2'].value) and '2020' in str(sheet['A2'].value),
            'PTS: metodbrottets information har ändrats')
    title = 'Yttäckning för tal 2G, 3G och 4G (exkl. 450 MHz)'
    starts = [c.column for c in sheet[3] if compact(c.value) == title]
    require(len(starts) == 1, 'PTS: exakt en talrubrik med rätt teknikurval krävs')
    start = starts[0]
    columns = []
    for i, year in enumerate(range(2016, 2025)):
        col = start + 3 * i
        require(sheet.cell(4, col).value == year, 'PTS: ändrad årskolumn för tal')
        for offset, source_label, label in [(0, 'Grund', 'Grund (0 dB)'), (1, '+ 8db', '+8 dB'), (2, '+ 16db', '+16 dB')]:
            require(sheet.cell(5, col + offset).value == source_label, 'PTS: ändrad dämpningsrubrik')
            columns.append((year, col + offset, label))
    rows, found = [], set()
    for cells in sheet.iter_rows(min_row=6):
        raw_code = cells[1].value
        if raw_code is None:
            continue
        code = '00' if compact(cells[0].value) in ('Sverige', 'Riket', 'Hela landet') and str(raw_code) == 'riket' else str(raw_code).zfill(2)
        if code not in PTS_CODES:
            continue
        require(code not in found, f'PTS: dubblerad talrad {code}')
        found.add(code)
        for year, col, label in columns:
            cell = cells[col - 1]
            value, flag = percent_value(cell.value)
            rows.append(documents.row(name, year, code, value, cell.value, sheet.title,
                cell.coordinate, Dampning=label, Enhet='Procent', Kvalificering=flag,
                Metodperiod='100 × 100 meter (2020–2024)' if year >= 2020 else '250 × 250 meter (2016–2019)'))
    require(found == set(PTS_CODES), 'PTS: någon geografi saknas för tal')
    return {'rows': rows, 'updated': '2025-04-11', 'issues': [
        '2025 ingår inte: den nya bilagans allmänna talrubrik saknar det uttryckliga '
        'teknikurvalet 2G/3G/4G exklusive 450 MHz. Jämförbarheten behöver verifieras.']}


def extract_heu2023(documents):
    name = 'heu2023.pdf'
    # Stable table number, title, currency and source-period guards.
    texts = documents.pdf_text(name)
    require('Horisont Europa' in texts[0], 'Vinnova: fel publikation')
    require(any('februari 2024' in t and 'ackumulerad' in t for t in texts), 'Vinnova: dataperiod har ändrats')
    candidates = [(i + 1, t) for i, t in enumerate(texts) if 'Tabell 78. Deltagare från Norrbotten' in t]
    require(len(candidates) == 1, 'Vinnova: tabell 78 saknas eller dubbleras')
    page_no, text = candidates[0]
    text = text.split('Tabell 78.')[1].split('Tabell 79.')[0]
    require('Beviljade medel (€)' in text, 'Vinnova: valuta eller mått har ändrats')
    # The county total is the authoritative metric. Organisation breakdown is
    # not summed: rounded source entries can differ from the published total.
    match = re.search(r'Norrbottens län\s+(\d+)\s+(\d+)\s+(\d+)\s+([\d ]+)\s*€', text)
    require(match is not None, 'Vinnova: Norrbottens länstotal kunde inte läsas')
    participants, coordinators, other = map(int, match.group(1, 2, 3))
    require(participants == coordinators + other, 'Vinnova: deltagandesumman stämmer inte')
    value = int(match[4].replace(' ', ''))
    row = documents.row(name, 2023, '25', value, match[4] + ' €',
        'Tabell 78. Deltagare från Norrbotten', f'Sida {page_no}; raden Norrbottens län',
        Enhet='Euro', Metodperiod='Ackumulerat från programstart 2021; bilagor till och med februari 2024')
    return {'3.4/4': {'rows': [row], 'updated': '2024-04-19', 'snapshot': True}}


def extract_vinnova(documents):
    name = 'heu2025.pdf'
    # Stable table number, title, currency and source-period guards.
    texts = documents.pdf_text(name)
    require('Horisont Europa' in texts[0], 'Vinnova: fel publikation')
    require(any('början av februari 2026' in t for t in texts), 'Vinnova: dataperiod har ändrats')
    candidates = [(i + 1, t) for i, t in enumerate(texts) if 'Tabell 86. Deltagare från Norrbotten' in t]
    require(len(candidates) == 1, 'Vinnova: tabell 86 saknas eller dubbleras')
    page_no, text = candidates[0]
    text = text.split('Tabell 86.')[1].split('Tabell 87.')[0]
    require('Beviljade medel' in text, 'Vinnova: valuta eller mått har ändrats')
    # The county total is the authoritative metric. Organisation breakdown is
    # not summed: rounded source entries can differ from the published total.
    match = re.search(r'Norrbottens län\s+(\d+)\s+(\d+)\s+(\d+)\s+([\d ]+)\s*€', text)
    require(match is not None, 'Vinnova: Norrbottens länstotal kunde inte läsas')
    participants, coordinators, other = map(int, match.group(1, 2, 3))
    require(participants == coordinators + other, 'Vinnova: deltagandesumman stämmer inte')
    value = int(match[4].replace(' ', ''))
    row = documents.row(name, 2025, '25', value, match[4] + ' €',
        'Tabell 86. Deltagare från Norrbotten', f'Sida {page_no}; raden Norrbottens län',
        Enhet='Euro', Metodperiod='Ackumulerat från programstart 2021; årsbok 2025, början av 2026')
    return {'3.4/4': {'rows': extract_heu2023(documents)['3.4/4']['rows'] + [row], 'updated': '2026-04-20', 'snapshot': True}}


def extract_national_funding(documents):
    name = '1a.beslutadFinansiering.csv'
    reader = csv.DictReader(io.TextIOWrapper(io.BytesIO(documents.body(name)), encoding='utf-16'), delimiter=';')
    totals = {}
    for item in reader:
        if item['organisationLan'] != 'Norrbottens län':
            continue
        require(item['finansiarNamn'] == 'Vinnova' and item['organisationLandskod'] == 'SE'
                and item['organisationRoll'] == 'FinansieradOrganisation', 'Kontrollera Vinnovas mottagare')
        year = int(item['beslutadFinansieringAr'])
        if year >= date.today().year:
            continue
        amount = Decimal(item['beslutadFinansieringBelopp'].replace(',', '.'))
        require(amount.is_finite(), 'Ogiltigt finansieringsbelopp')
        totals[year] = totals.get(year, Decimal(0)) + amount
    require(totals and set(totals) == set(range(min(totals), max(totals)+1)), 'Ofullständig årsserie')
    rows = [documents.row(name, year, '25', float(value), str(value), 'Beslutad finansiering',
                          f'Norrbottens län, planerat utbetalningsår {year}', Enhet='Kronor')
            for year, value in sorted(totals.items())]
    return {'3.4/4/vinnova': {'rows': rows, 'updated': date.today().isoformat()}}


def validate(rows, config):
    require(rows, 'Tomt dataset får inte publiceras')
    dimensions = [d['field'] for d in config['dimensions']]
    keys = [(r['Ar'], r['Regionkod'], *(r[d] for d in dimensions)) for r in rows]
    require(len(keys) == len(set(keys)), 'Dubblerade geografi/år/dimensioner')
    require({r['Regionkod'] for r in rows} == set(config['regionCodes']), 'Fel geografisk täckning')
    for row in rows:
        require(row['Region'] == REGIONS[row['Regionkod']], 'Fel geografinamn')
        value = row['Varde']
        require(value is None or isinstance(value, (int, float)) and math.isfinite(value) and value >= 0,
                'Ogiltigt värde')
        require(row['Enhet'] == config['unit'], 'Enheten stämmer inte med indikatorsidan')
        require(value is None or config['unit'] != 'Procent' or value <= 100, 'Procent över 100')
    return rows


def csv_bytes(rows):
    output = io.StringIO(newline='')
    writer = csv.DictWriter(output, FIELDS, delimiter=';', extrasaction='ignore', lineterminator='\r\n')
    writer.writeheader()
    for row in rows:
        writer.writerow({k: str(v).replace('.', ',') if isinstance(v, float) else v for k, v in row.items()})
    return ('\ufeff' + output.getvalue()).encode('utf-8')


def export(source, documents, datasets, configs, selected, root):
    successful, failed = [], []
    for page in selected:
        try:
            data = datasets[page]
            rows = validate(data['rows'], configs[page])
            dimensions = [d['field'] for d in configs[page]['dimensions']]
            rows.sort(key=lambda r: (r['Ar'], r['Regionkod'], *(str(r[d]) for d in dimensions)))
            previous = root / page / 'data.json'
            if previous.exists():
                old = json.loads(previous.read_text())
                old_keys = {(r['Ar'], r['Regionkod'], *(r[d] for d in dimensions)) for r in old['rows']}
                new_keys = {(r['Ar'], r['Regionkod'], *(r[d] for d in dimensions)) for r in rows}
                require(old_keys <= new_keys, 'Tidigare publicerade observationer saknas')
                old_valid = {tuple([r['Ar'], r['Regionkod'], *(r[d] for d in dimensions)])
                             for r in old['rows'] if r['Varde'] is not None}
                new_valid = {tuple([r['Ar'], r['Regionkod'], *(r[d] for d in dimensions)])
                             for r in rows if r['Varde'] is not None}
                require(old_valid <= new_valid, 'Tidigare värden ersätts av saknade; kräver granskning')
            data['version'] = 3
            data['csvFields'] = FIELDS
            data['dataset'] = configs[page]['dataset']
            data['regions'] = {k: REGIONS[k] for k in configs[page]['regionCodes']}
            used_files = {r['Kallfil'] for r in rows}
            data['sources'] = {n: documents.versions[n] for n in sorted(used_files)}
            encoded = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode() + b'\n'
            csv_data = csv_bytes(rows)
            # Round-trip the audit export before replacing any public file.
            decoded = list(csv.DictReader(io.StringIO(csv_data.decode('utf-8-sig')), delimiter=';'))
            require(len(decoded) == len(rows), 'Fel antal CSV-rader')
            for original, exported in zip(rows, decoded, strict=True):
                value = None if not exported['Varde'] else float(exported['Varde'].replace(',', '.'))
                require(value == original['Varde'] and exported['Position'] == original['Position'], 'CSV-värdet avviker')
            directory = root / page
            directory.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix='.dokument-', dir=root) as stage:
                stage = Path(stage)
                (stage / 'data.json').write_bytes(encoded)
                (stage / 'data.csv').write_bytes(csv_data)
                os.replace(stage / 'data.csv', directory / 'data.csv')
                os.replace(stage / 'data.json', directory / 'data.json')
            successful.append(page)
            print(f'{page}: {len(rows)} validerade observationer', flush=True)
        except Exception as exc:
            failed.append(page)
            print(f'Fel för {page}: {exc}', file=sys.stderr)
    return successful, failed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', choices=SOURCES, required=True)
    parser.add_argument('--force', action='store_true')
    parser.add_argument('--offline', help='Explicit local original documents for reproducible validation')
    parser.add_argument('--output-root', type=Path, default=ROOT)
    parser.add_argument('pages', nargs='*')
    args = parser.parse_args()
    source, root = args.source, args.output_root
    root.mkdir(parents=True, exist_ok=True)
    configs = json.loads((ROOT / 'assets/dokumentindikatorer.json').read_text())
    selected = args.pages or SOURCES[source]['pages']
    require(set(selected) <= set(SOURCES[source]['pages']), 'Indikator tillhör en annan källa')
    document = Documents(source, args.offline)
    status_file = root / '.github/kallstatus' / f'{source}.json'
    status = json.loads(status_file.read_text()) if status_file.exists() else {}
    code_hash = sha(Path(__file__).read_bytes() + (ROOT / 'scripts/dokumentkallor.json').read_bytes()
                    + (ROOT / 'scripts/requirements-dokument.txt').read_bytes()
                    + (ROOT / 'scripts/lan.json').read_bytes() + (ROOT / 'r/regionnamn.json').read_bytes()
                    + json.dumps({p: configs[p] for p in SOURCES[source]['pages']}, sort_keys=True).encode())
    if source == 'vinnova':
        code_hash = sha(f'{code_hash}-{date.today().year}'.encode())
    skipped, success, failed = [], [], []
    complete = all((root / p / f).exists() and status.get('outputs', {}).get(f'{p}/{f}') == sha((root / p / f).read_bytes())
                   for p in selected for f in ['data.json', 'data.csv'])
    if not args.force and status.get('codeHash') == code_hash and complete and document.unchanged(status.get('files', {})):
        skipped = selected
        print(f'{source}: oförändrad källversion och data; ingen ny bearbetning')
    else:
        # Each shared document is fetched and parsed once per source execution.
        # PRV patent failure must not prevent the two independent yearbook metrics.
        datasets = {}
        try:
            if source == 'prv':
                for page, metric in [('3.4/5', 'varumärkes'), ('3.4/6', 'design')]:
                    if page not in selected:
                        continue
                    try:
                        rows, revisions = {}, []
                        for edition in [2024, 2025]:
                            for row in prv_yearbook(document, f'prv{edition}.pdf', edition, metric):
                                key = (row['Ar'], row['Regionkod'])
                                old = rows.get(key)
                                if old and (old['Varde'], old['Kallvarde']) != (row['Varde'], row['Kallvarde']):
                                    revisions.append({'Ar': key[0], 'Regionkod': key[1], 'fore': old['Kallvarde'],
                                                      'efter': row['Kallvarde'], 'utgava': edition})
                                rows[key] = row
                        datasets[page] = {'rows': list(rows.values()), 'updated': None, 'revisions': revisions}
                    except Exception as exc:
                        print(f'{page}: {exc}', file=sys.stderr)
                if '3.4/7' in selected:
                    try:
                        rows, issues = patents(document)
                        datasets['3.4/7'] = {'rows': rows, 'updated': None, 'issues': issues}
                    except Exception as exc:
                        print(f'3.4/7: {exc}', file=sys.stderr)
            elif source == 'pts':
                for page, extract in [('4.4/5', extract_speed), ('4.4/6', extract_mobile)]:
                    if page in selected:
                        try:
                            datasets[page] = extract(document)
                        except Exception as exc:
                            print(f'{page}: {exc}', file=sys.stderr)
            else:
                for page, extract in [('3.4/4', extract_vinnova), ('3.4/4/vinnova', extract_national_funding)]:
                    if page in selected:
                        try:
                            datasets.update(extract(document))
                        except Exception as exc:
                            print(f'{page}: {exc}', file=sys.stderr)
        except Exception as exc:
            print(f'{source}: {exc}', file=sys.stderr)
        success, failed = export(source, document, datasets, configs, selected, root)
        if success:
            # Save versions only after all requested indicators validate; partial
            # failure retains previous reference so failed pages are retried.
            if not failed and not args.offline and set(selected) == set(SOURCES[source]['pages']):
                outputs = {f'{p}/{f}': sha((root / p / f).read_bytes())
                           for p in selected for f in ['data.json', 'data.csv']}
                status_file.parent.mkdir(parents=True, exist_ok=True)
                status_file.write_text(json.dumps({'codeHash': code_hash, 'files': document.versions,
                                                 'outputs': outputs}, indent=2, ensure_ascii=False) + '\n')
    if output := os.environ.get('GITHUB_OUTPUT'):
        with open(output, 'a') as stream:
            for name, pages in [('valda', selected), ('hamtade', success), ('oforandrade', skipped), ('misslyckade', failed)]:
                stream.write(f'{name}={" ".join(pages)}\n')
        # The shared workflow commits successful indicators, then fails in its
        # summary if another indicator was rejected; old failed data stays intact.
    return int(bool(failed) and not os.environ.get('GITHUB_OUTPUT'))


if __name__ == '__main__':
    sys.exit(main())
