"""Kartklick, jämförelser och exakta CSV-värden i desktop- och mobilbredd."""
import csv
import io
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

# Starta egen server i samma körning som webbläsaren.
import http.server
import threading
class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
base_url = os.environ.get('RUS_TEST_URL', f'http://127.0.0.1:{server.server_port}')
configs = json.loads(Path('assets/indikatorer.json').read_text())
pages = ['3.1/1', '3.1/3', '3.1/3/konkurser', '3.2/2', '3.4/3']


def export_csv(page):
    page.get_by_text('Ladda ned', exact=True).click()
    with page.expect_download() as pending:
        page.get_by_role('button', name='Valda data (CSV)', exact=True).click()
    file = pending.value.path()
    return list(csv.reader(io.StringIO(Path(file).read_text(encoding='utf-8-sig')), delimiter=';'))


def verify_csv(records, config, data):
    header, *records = records
    dimensions = list(data['dimensions'])
    periods = data.get('periods', data.get('years'))
    expected = {}
    for row in data['series']:
        parts = tuple(data['dimensions'][key][row[i + 1]] for i, key in enumerate(dimensions))
        for period, value in zip(periods, row[-1]):
            expected[(str(period), row[0], *parts)] = value
    assert records
    for row in records:
        key = (row[0], row[1], *row[3:3 + len(dimensions)])
        assert key in expected, key
        actual = row[3 + len(dimensions)]
        value = expected[key]
        if value is None:
            assert actual == '', (key, actual)
        else:
            assert math.isclose(float(actual.replace(',', '.')), value, abs_tol=1e-9), (key, value, actual)
    return records


with sync_playwright() as p:
    launch = {'executable_path': os.environ['RUS_CHROMIUM']} if os.environ.get('RUS_CHROMIUM') else {}
    browser = p.chromium.launch(**launch)
    for width in [1400, 390]:
        context = browser.new_context(viewport={'width': width, 'height': 1000}, accept_downloads=True)
        for indicator in pages:
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'{base_url}/{indicator}/')
            config = configs[indicator]
            datafile = Path(indicator, 'data.json')
            assert datafile.exists(), datafile
            data = json.loads(datafile.read_text())
            page.wait_for_selector('svg.map path')
            expect(page.locator('svg.map path')).to_have_count(14)
            expect(page.locator('tbody tr')).to_have_count(14)
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), (width, indicator)
            records = verify_csv(export_csv(page), config, data)
            assert len(records) == 14
            if indicator == '3.1/1':
                values = [int(t.replace(' ', '')) for t in page.locator('tbody td').all_text_contents()]
                assert values == sorted(values), values
            page.locator('svg.map path[data-region="2580"]').dispatch_event('click')
            expect(page.get_by_role('combobox', name='Geografi', exact=True)).to_have_value('2580')
            expect(page.locator('svg.map')).to_be_hidden()
            expect(page.locator('svg.chart')).to_be_visible()
            if indicator == '3.2/2':
                page.get_by_role('combobox', name='Bransch', exact=True).select_option(label='handel')
                page.get_by_role('combobox', name='Kön', exact=True).select_option('__compare')
            if indicator == '3.4/3':
                page.get_by_role('combobox', name='Yrkesområde', exact=True).select_option('__compare')
            records = verify_csv(export_csv(page), config, data)
            if indicator == '3.2/2':
                record = next(row for row in records if row[0] == '2024' and row[4] == 'Kvinnor')
                assert math.isclose(float(record[5].replace(',', '.')), 100 * 67 / (67 + 216), abs_tol=1e-10)
            if indicator == '3.4/3':
                values = [float(row[5].replace(',', '.')) for row in records if row[0] == '2024']
                assert sorted(values) == [2783, 7660]
            if indicator == '3.1/3':
                assert len(records) == 62
                assert next(row for row in records if row[0] == '2026K2')[3] == '128'
            if indicator == '3.1/3/konkurser':
                assert len(records) == len(data['years'])
                assert all(row[0].isdigit() for row in records)
                expect(page.locator('h1')).to_have_text('Företagskonkurser per år')
                page.get_by_role('combobox', name='Geografi', exact=True).select_option('2505')
                page.get_by_role('combobox', name='År', exact=True).select_option('2002')
                expect(page.locator('tbody td')).to_have_text('Saknas')
                masked = verify_csv(export_csv(page), config, data)
                assert next(row for row in masked if row[0] == '2002')[3] == ''
            if indicator == '3.1/1':
                ticks = page.locator('svg.chart text').evaluate_all('(els) => els.map(e => [e.textContent, Number(e.getAttribute("y"))])')
                y1 = next(y for text, y in ticks if text == '1')
                y290 = next(y for text, y in ticks if text == '290')
                assert y1 < y290, ticks
                assert all(row[-2:] == [config['source'], config['sourceUrl']] for row in records)
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), (width, indicator)
            # Hover/touch keeps the table visible and layout stable.
            before = page.locator('.visual').bounding_box()
            page.locator('svg.chart').dispatch_event('pointermove', {'clientX': 180, 'clientY': 250})
            expect(page.locator('tbody')).to_be_visible()
            after = page.locator('.visual').bounding_box()
            assert abs(before['y'] - after['y']) < 1
            assert not errors, errors
            if os.environ.get('RUS_SCREENSHOTS'):
                path = Path(os.environ['RUS_SCREENSHOTS'], indicator.replace('/', '-') + f'-{width}.png')
                path.parent.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(path), full_page=True)
            if indicator in ['3.1/3', '3.1/3/konkurser']:
                other = 'Företagskonkurser per år' if indicator == '3.1/3' else 'Nystartade företag per kvartal'
                page.get_by_role('navigation', name='Välj statistikserie').get_by_role('link', name=other, exact=True).click()
                expect(page.locator('h1')).to_have_text(other)
                page.wait_for_selector('svg.map path')
            print(width, indicator, 'karta, tidsserie, jämförelse, CSV, layout OK')
            page.close()
        # Regression: ordinary line chart still starts at zero, not ranking scale.
        page = context.new_page()
        page.goto(f'{base_url}/2.1/5/')
        page.get_by_role('button', name='Tidsserie', exact=True).click()
        expect(page.locator('svg.chart text', has_text='0').first).to_be_visible()
        page.close()
        context.close()
    browser.close()
