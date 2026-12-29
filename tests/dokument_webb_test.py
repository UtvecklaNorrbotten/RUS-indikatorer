"""Exercise the actual static app in Chromium at desktop and mobile widths.

Requests are served from the checkout at a virtual origin, including real
modules, fonts, geometry, JSON and downloads. No live source can alter the test.
Set CHROMIUM_PATH for an existing browser; otherwise Playwright's browser is used.
"""
import argparse
import csv
import io
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / 'assets/dokumentindikatorer.json').read_text())
ANCHORS = {'3.4/4': (2025, 355376505.29), '3.4/5': (2025, 70), '3.4/6': (2025, 6),
           '3.4/7': (2024, 21), '4.4/5': (2025, 94.58), '4.4/6': (2024, 84.5699354730762)}


def serve(route):
    path = (ROOT / unquote(urlparse(route.request.url).path).lstrip('/')).resolve()
    if path.is_dir():
        path /= 'index.html'
    if ROOT not in path.parents or not path.is_file():
        route.fulfill(status=404, body='Not found')
        return
    route.fulfill(status=200, body=path.read_bytes(),
                  content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')


def read_csv(download):
    content = Path(download.path()).read_text(encoding='utf-8-sig')
    return list(csv.DictReader(io.StringIO(content), delimiter=';'))


def selected_csv(page):
    page.get_by_role('button',name='Ladda ned',exact=True).click()
    with page.expect_download() as pending:
        page.get_by_role('button', name='Valda data (CSV)', exact=True).click()
    return read_csv(pending.value)


def no_overflow(page):
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), 'Horizontal overflow'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--screenshots', type=Path)
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        launch = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
        if path := os.environ.get('CHROMIUM_PATH'):
            launch['executable_path'] = path
            if 'headless-shell' in path:
                launch['args'] += ['--no-zygote', '--single-process']
        browser = playwright.chromium.launch(**launch)
        errors = []
        context = browser.new_context(viewport={'width': 1400, 'height': 1000}, accept_downloads=True)
        context.route('http://rus.test/**', serve)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        for width in [1400, 390]:
            page.set_viewport_size({'width': width, 'height': 1000})
            for id, config in CONFIG.items():
                page.goto(f'http://rus.test/{id}/')
                page.wait_for_selector('.document-table tbody tr',state='attached')
                page.wait_for_function('document.fonts.status === "loaded"')
                no_overflow(page)
                if args.screenshots:
                    page.screenshot(path=str(args.screenshots / f'{id.replace("/", "-")}-{width}.png'), full_page=True)
                if config.get('map'):
                    paths = page.locator('.map path[data-region]')
                    assert paths.count() == 14
                    map_data = selected_csv(page)
                    assert len(map_data) == 14
                    assert {r['Regionkod'] for r in map_data} == set(config['regionCodes']) - {'00', '25'}
                    # Map -> municipal trend works with keyboard and preserves selection.
                    page.locator('.map path[data-region="2580"]').focus()
                    page.keyboard.press('Enter')
                    if width<=700: page.get_by_role('button',name='Visa tidsserie').click()
                    page.get_by_role('button',name='Filter',exact=True).click()
                    assert page.get_by_label('Geografi', exact=True).input_value() == '2580'
                    assert page.get_by_role('button', name='Tidsserie', exact=True).get_attribute('aria-pressed') == 'true'
                    page.get_by_label('Geografi', exact=True).select_option('25')
                    page.get_by_label('Jämför med', exact=True).select_option('00')
                elif config.get('countyComparison'):
                    page.get_by_role('button',name='Filter',exact=True).click()
                    assert page.get_by_label('Jämför med', exact=True).input_value() == '24'
                    page.get_by_label('Jämför med', exact=True).select_option('01')
                    assert 'Stockholms län' in page.locator('.plot-header h2').inner_text()
                rows = selected_csv(page)
                year, expected = ANCHORS[id]
                if id == '3.4/4':
                    data = json.loads((ROOT / id / 'data.json').read_text())
                    year = data['priceYear']
                    assert {r['Inflationsjustering'] for r in rows} == {'Ja'}
                    assert {r['Prisniva'] for r in rows} == {f'{year} års priser'}
                    expected = float(next(r['Kallvarde (kr)'] for r in rows if int(r['Ar']) == year)) / 1_000_000
                    assert {r['Enhet'] for r in rows} == {'mnkr'}
                    assert 'Energimyndigheten' in page.locator('footer').inner_text()
                    assert 'Data hämtade ' + data['updated'] in page.locator('footer').inner_text()
                    assert page.get_by_role('link', name='Energimyndigheten', exact=True).count() == 1
                    page.get_by_role('button', name='Filter', exact=True).click()
                    control = page.get_by_label('Inflationsjustering', exact=True)
                    control.select_option('Nej')
                    page.get_by_role('button', name='Filter', exact=True).click()
                    nominal = selected_csv(page)
                    assert {r['Prisniva'] for r in nominal} == {'Löpande priser'}
                    for fixed, raw in zip(rows, nominal, strict=True):
                        assert fixed['Ar'] == raw['Ar']
                        assert abs(float(fixed['Varde'].replace(',', '.')) -
                                   float(raw['Kallvarde (kr)']) * float(rows[-1]['KPI'].replace(',', '.')) /
                                   float(raw['KPI'].replace(',', '.')) / 1_000_000) < 0.000000006
                    page.get_by_role('button', name='Filter', exact=True).click()
                    page.get_by_role('button', name='Återställ urval', exact=True).click()
                    assert control.input_value() == 'Ja'
                    if page.locator('.controls').is_visible():
                        page.get_by_role('button', name='Filter', exact=True).click()
                anchor = [r for r in rows if r['Regionkod'] == '25' and r['Ar'] == str(year)]
                assert len(anchor) == 1, (id, anchor)
                assert float(anchor[0]['Varde'].replace(',', '.')) == expected, (id, anchor)
                if id == '4.4/5':
                    assert anchor[0]['Namnare'] == '125960'
                    assert anchor[0]['Position'] == 'O116'
                    page.get_by_role('button', name='Filter', exact=True).click()
                    page.get_by_label('Hushåll eller företag', exact=True).select_option('Företag')
                    page.get_by_label('Områdestyp', exact=True).select_option('Glesbebyggt')
                    selected = selected_csv(page)
                    assert all(r['Bas'] == 'Företag' and r['Omradestyp'] == 'Glesbebyggt' for r in selected)
                if id == '4.4/6':
                    page.get_by_role('button', name='Filter', exact=True).click()
                    page.get_by_label('Dämpning', exact=True).select_option('+16 dB')
                    selected = selected_csv(page)
                    assert {r['Dampning'] for r in selected} == {'+16 dB'}
                    assert '2020' in page.locator('.document-breaks').inner_text()
                    # Every line path starts a second segment at the method break.
                    paths = page.locator('.chart path[stroke-width="2.8"]').evaluate_all('(items) => items.map(n => n.getAttribute("d"))')
                    assert paths and all(d.count('M') >= 2 for d in paths), paths
                    page.get_by_role('button', name='Filter', exact=True).click()
                    page.get_by_label('Geografi', exact=True).select_option('2580')
                    page.get_by_label('Dämpning', exact=True).select_option('Grund (0 dB)')
                    assert '>99,99' in page.locator('tbody').inner_text()
                    selected = selected_csv(page)
                    assert any(r['Kvalificering'] == '>' and r['Kallvarde'] == '>99,99%' for r in selected)
                if id == '3.4/7':
                    assert '2141' in page.locator('.document-issues').inner_text()
                    assert '2441' in page.locator('.document-issues').inner_text()
                if not config.get('snapshot'):
                    # Hover changes the visible year, then leave restores latest.
                    chart = page.locator('.chart')
                    box = chart.bounding_box()
                    page.mouse.move(box['x'] + box['width'] * .4, box['y'] + box['height'] * .5)
                    page.mouse.move(0, 0)
                    assert page.get_by_label('År', exact=True).input_value() == str(year)
                # Explicit year pinning must update table and survive pointer leave.
                year_label = 'Årsbok' if config.get('snapshot') else 'År'
                year_select = page.get_by_label(year_label, exact=True)
                first = year_select.locator('option').first.get_attribute('value')
                year_select.evaluate('(el,v)=>{el.value=v;el.dispatchEvent(new Event("change"))}',first)
                assert first in page.locator('caption').inner_text()
                if not config.get('snapshot'):
                    if not page.locator('.controls').is_visible():
                        page.get_by_role('button', name='Filter', exact=True).click()
                    page.get_by_role('button', name='Återställ urval', exact=True).click()
                assert year_select.input_value() == str(year)
                no_overflow(page)
                print(f'{id} {width}px: diagram/karta, kontroller, originalankare, CSV och layout OK')
        context.close()
        browser.close()
        assert not errors, errors


if __name__ == '__main__':
    main()
