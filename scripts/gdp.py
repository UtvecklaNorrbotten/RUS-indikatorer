"""Hämta GDP:s mottagarbelopp: fyra API/CSV-källor och Energimyndighetens JSON."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from decimal import Decimal
from pathlib import Path
from urllib import request, error
import csv, io, json, os, time

COUNTIES = {name: code for code, name in json.loads(
    Path(__file__).with_name('lan.json').read_text()).items()}
AGENCIES = {'vinnova': 'stvinndatalagret', 'formas': 'stformdatalagret',
            'forte': 'stfortdatalagret', 'vr': 'stvrdatalagret'}
FILES = {a: f'https://{host}.gdp.{a}.se/csvfiles/1a.beslutadFinansiering.csv'
         for a, host in AGENCIES.items()}
START = 2018


class Direct(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def add(totals, year, country, county, amount):
    if country != 'SE' or not START <= int(year) < date.today().year:
        return
    value = Decimal(str(amount).replace(',', '.'))
    if not value.is_finite():
        raise ValueError('Ogiltigt belopp')
    totals[int(year), '00'] += value
    if county:
        totals[int(year), COUNTIES[county]] += value


def from_csv(content):
    result = defaultdict(Decimal)
    for row in csv.DictReader(io.TextIOWrapper(io.BytesIO(content), encoding='utf-16'), delimiter=';'):
        if row['organisationRoll'] == 'FinansieradOrganisation':
            add(result, row['beslutadFinansieringAr'], row['organisationLandskod'],
                row['organisationLan'], row['beslutadFinansieringBelopp'])
    return result


def from_api(agency):
    key = os.environ['GDP_' + agency.upper() + '_API_KEY'].strip()
    if not key:
        raise ValueError('Nyckel saknas')
    client = request.build_opener(Direct)
    seen, totals = set(), defaultdict(Decimal)
    count, limit = None, 500
    while count is None or len(seen) < count:
        url = f'https://api.{agency}.se/gdp_{agency}/finansieradeaktiviteter?limit={limit}&offset={len(seen)}'
        for attempt in range(4):
            try:
                with client.open(request.Request(url, headers={'Authorization': key}), timeout=90) as r:
                    size = int(r.headers['x-totalrecords'])
                    page = json.load(r, parse_float=Decimal)
                break
            except (OSError, error.HTTPError) as exc:
                if attempt == 3 or getattr(exc, 'code', 500) in (401, 403):
                    raise
                if getattr(exc, 'code', 500) == 400:
                    limit = 100
                time.sleep(3 * 2**attempt)
        if not page or not isinstance(page, list) or count not in (None, size):
            raise ValueError('Ofullständig eller ändrad sidindelning')
        count = size
        for activity in page:
            number = activity['diarienummer']
            if not number or number in seen:
                raise ValueError('Dubblett eller saknat diarienummer')
            seen.add(number)
            for item in activity['beslutadFinansiering'] or []:
                org = item['finansieradOrganisation'] or {}
                if org.get('landskod') != 'SE':
                    continue
                if item['valuta'] != 'SEK':
                    raise ValueError('Avvikande valuta')
                add(totals, item['ar'], 'SE', org.get('lan'), item['belopp'])
    if len(seen) != count:
        raise ValueError('Fel antal aktiviteter')
    print(f'GDP: {agency} {count} aktiviteter', flush=True)
    return totals


def from_energy_json(content):
    """Energimyndighetens öppna GDP 2.0-fil, samma mått som tabell 1a."""
    activities = json.loads(content, parse_float=Decimal)['finansieradeaktiviteter']
    if not isinstance(activities, list) or not activities:
        raise ValueError('Energimyndigheten: tom aktivitetslista')
    totals, seen = defaultdict(Decimal), set()
    count, excluded_years = 0, defaultdict(int)
    for activity in activities:
        number = activity['diarienummer']
        if activity['finansiarNamn'] != 'Energimyndigheten' or not number or number in seen:
            raise ValueError('Energimyndigheten: dubblett, saknat diarienummer eller fel finansiär')
        seen.add(number)
        funding = activity['beslutadFinansiering']
        if not isinstance(funding, list) or not funding:
            raise ValueError('Energimyndigheten: beslutad finansiering saknas')
        lines = set()
        for item in funding:
            org = item['finansieradOrganisation']
            if org['roll'] != 'FinansieradOrganisation' or item['valuta'] != 'SEK':
                raise ValueError('Energimyndigheten: fel mottagarroll eller valuta')
            year, amount = item['ar'], item['belopp']
            if type(year) is not int or type(amount) not in (int, Decimal) or not Decimal(amount).is_finite():
                raise ValueError('Energimyndigheten: ogiltigt år eller belopp')
            # Exact duplicate funding entries cannot safely be counted twice.
            line = (year, Decimal(amount), item.get('stodgrund'), org.get('organisationsnummer'),
                    org.get('namn'), org.get('landskod'), org.get('lan'))
            if line in lines:
                raise ValueError('Energimyndigheten: dubblerad finansieringsrad')
            lines.add(line)
            count += 1
            if year < 2010 or year > 2100:
                excluded_years[year] += 1
            add(totals, year, org['landskod'], org['lan'], amount)
    if not all(totals.get((y, '00'), 0) > 0 for y in range(START, date.today().year)):
        raise ValueError('Energimyndigheten: år saknas i finansierade aktiviteter')
    print(f'Energimyndigheten: {len(seen)} aktiviteter, {count} finansieringsrader', flush=True)
    if excluded_years:
        print(f'Energimyndigheten: år utanför rimlig period (ej inkluderade): {dict(excluded_years)}', flush=True)
    return totals


def verified(agency, content):
    reference = from_csv(content)
    if not all(reference.get((y,'00'), 0) > 0 for y in range(START,date.today().year)):
        raise ValueError(f'{agency}: år saknas i tabell 1a')
    api = from_api(agency)
    diffs = [(year, code) for year, code in reference.keys() | api.keys()
             if abs(api[year, code] - reference[year, code]) > Decimal('0.01')]
    if diffs:
        raise ValueError(f'{agency}: {len(diffs)} avvikelser, första {sorted(diffs)[0]}')
    return api


if __name__ == '__main__':
    def check(a):
        try:
            with request.urlopen(FILES[a], timeout=100) as response:
                verified(a, response.read())
            print('GDP:', a, 'OK')
            return True
        except Exception as exc:
            print('GDP:', a, type(exc).__name__, getattr(exc, 'code', ''), str(exc)[:100] if isinstance(exc, (ValueError, KeyError)) else '')
            return False
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(check, AGENCIES))
    raise SystemExit(int(not all(results)))
