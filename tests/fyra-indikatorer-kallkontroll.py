"""Små direkta uttag från förstakällorna, oberoende av R-bearbetningen."""
import itertools
import json
import math
from pathlib import Path
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen


def read_url(url, body=None):
    request = Request(url, None if body is None else json.dumps(body).encode(),
                      {'Content-Type': 'application/json'})
    with urlopen(request, timeout=90) as response:
        return json.load(response)


def observation(page, period, region, *parts):
    data = json.loads(Path(page, 'data.json').read_text())
    position = (data.get('years') or data['periods']).index(period)
    for row in data['series']:
        if row[0] == region and all(data['dimensions'][key][row[i + 1]] == value
                                   for i, (key, value) in enumerate(zip(data['dimensions'], parts))):
            return row[-1][position]
    raise AssertionError((page, period, region, parts))


def jsonstat_rows(data):
    dimensions = data['dimension']
    codes = []
    for key in data['id']:
        index = dimensions[key]['category']['index']
        codes.append(index if isinstance(index, list) else sorted(index, key=index.get))
    for position, keys in enumerate(itertools.product(*codes)):
        value = data['value'][position] if isinstance(data['value'], list) else data['value'].get(str(position))
        yield dict(zip(data['id'], keys)), value


api = 'https://api.scb.se/OV0104/v2beta/api/v2/tables/TAB4436/'
meta = read_url(api + 'metadata?lang=sv')
year = max(meta['dimension']['Tid']['category']['label'])
occupations = [key for key in meta['dimension']['Yrke2012']['category']['label']
               if len(key) == 3 and key[0] in '123' and key.isdigit()]
selection = dict(Region=['2580'], Yrke2012=occupations, SNI2007=['*'], Kon=['1', '2'],
                 ContentsCode=['000006XZ'], Tid=[year])
params = {'lang': 'sv', 'outputFormat': 'json-stat2'}
params.update({f'valueCodes[{key}]': ','.join(values) for key, values in selection.items()})
source = read_url(api + 'data?' + urlencode(params))
rows = list(jsonstat_rows(source))
assert len(rows) == len(occupations) * 16 * 2
managers = {sex: [v for key, v in rows if key['Yrke2012'][0] == '1'
                 and key['SNI2007'] == 'G' and key['Kon'] == sex] for sex in ['1', '2']}
assert all(len(v) == 30 and all(x is not None for x in v) for v in managers.values())
counts = {sex: sum(values) for sex, values in managers.items()}
share = counts['2'] / sum(counts.values()) * 100
actual = observation('3.2/2', int(year), '2580', 'handel', 'Kvinnor')
assert math.isclose(actual, share, abs_tol=1e-10), (actual, share)
results = {'3.2/2': {'year': year, 'municipality': 'Luleå', 'branch': 'handel',
                       'women': counts['2'], 'men': counts['1'], 'share_women': share}}
for group, title in [('2', 'Yrken med krav på fördjupad högskolekompetens'),
                     ('3', 'Yrken med krav på högskolekompetens eller motsvarande')]:
    values = [v for key, v in rows if key['Yrke2012'][0] == group and key['Kon'] == '2']
    assert all(x is not None for x in values)
    expected = sum(values)
    assert observation('3.4/3', int(year), '2580', title, 'Kvinnor') == expected
    results['3.4/3 grupp ' + group] = {'year': year, 'municipality': 'Luleå', 'women': expected}

url = quote('https://statistik.tillvaxtanalys.se/PxWeb/api/v1/sv/Tillväxtanalys statistikdatabas/'
            'Nystartade företag/nystartade_foretag_kvartal_kom.px', safe=':/')
meta = read_url(url)
quarter = next(v for v in meta['variables'] if v['code'] == 'Tid')['values'][-1]
query = {'query': [{'code': key, 'selection': {'filter': 'item', 'values': values}}
                   for key, values in [('Tid', [quarter]), ('Kommun', ['2580']), ('variabel', ['0'])]],
         'response': {'format': 'json'}}
source = read_url(url, query)
assert len(source['data']) == 1
value = int(source['data'][0]['values'][0])
assert observation('3.1/3', quarter.replace('Q', 'K'), '2580') == value
results['3.1/3'] = {'period': quarter.replace('Q', 'K'), 'municipality': 'Luleå', 'value': value}
# Separat celluttag från den godkända årsvisa konkurstabellen.
url = quote('https://statistik.tillvaxtanalys.se/PxWeb/api/v1/sv/Tillväxtanalys statistikdatabas/'
            'Konkurser och offentliga ackord/05_konkurser_ar_kom.px', safe=':/')
meta = read_url(url)
year = next(v for v in meta['variables'] if v['code'] == 'Tid')['values'][-1]
query = {'query': [{'code': key, 'selection': {'filter': 'item', 'values': values}}
                   for key, values in [('Tid', [year]), ('Kommun', ['2580']), ('variabel', ['0'])]],
         'response': {'format': 'json'}}
source = read_url(url, query)
assert len(source['data']) == 1
value = int(source['data'][0]['values'][0])
assert observation('3.1/3/konkurser', int(year), '2580') == value
results['3.1/3 konkurser'] = {'year': year, 'municipality': 'Luleå', 'value': value}
# En känt sekretessmarkerad cell ska aldrig bli noll vid export.
query['query'][0]['selection']['values'] = ['2002']
query['query'][1]['selection']['values'] = ['2505']
masked = read_url(url, query)
assert masked['data'][0]['values'][0] == '..'
assert observation('3.1/3/konkurser', 2002, '2505') is None
results['3.1/3 sekretesskontroll'] = {'year': 2002, 'municipality': 'Arvidsjaur', 'source': '..', 'export': None}
# Kontrollera publicerad ranking mot en separat hämtning av officiell Excel.
import openpyxl
with urlopen('https://www.foretagsklimat.se/ladda-ner/', timeout=90) as response:
    from html.parser import HTMLParser
    from urllib.parse import urljoin
    class Links(HTMLParser):
        links = []
        def handle_starttag(self, tag, attrs):
            href = dict(attrs).get('href', '')
            if tag == 'a' and 'Rankingresultat.xlsx' in href:
                self.links.append(href)
    parser = Links()
    parser.feed(response.read().decode())
import io
with urlopen(urljoin('https://www.foretagsklimat.se/ladda-ner/', parser.links[0]), timeout=90) as response:
    workbook = openpyxl.load_workbook(io.BytesIO(response.read()), read_only=True)
records = iter(workbook.active.values)
header = next(records)
row = next(r for r in records if r[0] == 'Luleå' and r[4] == 'Totalranking')
latest = max((int(label), value) for label, value in zip(header[5:], row[5:]) if value is not None)
assert observation('3.1/1', latest[0], '2580') == latest[1]
results['3.1/1'] = {'year': latest[0], 'municipality': 'Luleå', 'rank': latest[1]}
print(json.dumps(results, ensure_ascii=False, indent=2))
