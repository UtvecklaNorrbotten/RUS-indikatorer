"""Kontrollera fördelning, period och dubletter med syntetiska exempel."""
from decimal import Decimal
from datetime import date
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'scripts'))
import gdp
import uppdatera_dokumentdata as documents


def page(number):
    data = [{'diarienummer': number, 'beslutadFinansiering': [
        dict(ar=year, belopp=value, valuta='SEK',
             finansieradOrganisation={'landskod': 'SE', 'lan': county})
        for year, value, county in [(2017, 1, 'Norrbottens län'), (2018, 75, 'Norrbottens län'),
                                    (2018, 25, 'Stockholms län'), (2018, 5, None),
                                    (2099, 100, 'Norrbottens län')]]}]
    response = io.BytesIO(json.dumps(data).encode())
    response.headers = {'x-totalrecords': '2'}
    return response


class Funding(unittest.TestCase):
    @patch.dict('os.environ', GDP_VR_API_KEY='syntetiskt-exempel')
    @patch('gdp.request.build_opener')
    def test_allocation(self, client):
        client.return_value.open.side_effect = [page('A'), page('B')]
        totals = gdp.from_api('vr')
        self.assertEqual(totals, {(2018,'25'): Decimal(150), (2018,'01'): Decimal(50),
                                  (2018,'00'): Decimal(210)})
        self.assertIn('offset=1', client.return_value.open.call_args.args[0].full_url)

    @patch.dict('os.environ', GDP_VR_API_KEY='syntetiskt-exempel')
    @patch('gdp.request.build_opener')
    def test_duplicate(self, client):
        client.return_value.open.side_effect = [page('A'), page('A')]
        with self.assertRaisesRegex(ValueError, 'Dubblett'):
            gdp.from_api('vr')


class Energy(unittest.TestCase):
    def fixture(self):
        def line(year, amount, county, country='SE'):
            return dict(ar=year, belopp=amount, valuta='SEK', stodgrund=None,
                        finansieradOrganisation=dict(landskod=country, lan=county,
                            roll='FinansieradOrganisation', organisationsnummer='test', namn='Syntetisk'))
        activity = dict(finansiarNamn='Energimyndigheten', diarienummer='A', beslutadFinansiering=[
            line(year, 100, 'Norrbottens län') for year in range(gdp.START, date.today().year)] + [
            line(2018, 25, None), line(2018, 10, None, None), line(2018, -5, 'Norrbottens län'),
            line(2099, 500, 'Norrbottens län')])
        return {'finansieradeaktiviteter': [activity]}

    def parse(self, fixture):
        return gdp.from_energy_json(json.dumps(fixture).encode())

    def test_signed_amount_county_and_national(self):
        totals = self.parse(self.fixture())
        self.assertEqual(totals[2018,'25'], Decimal(95))
        self.assertEqual(totals[2018,'00'], Decimal(120))
        self.assertNotIn((2099,'25'), totals)

    def test_missing_year_duplicate_line_duplicate_activity_currency_role(self):
        for variant in ('missing', 'line', 'activity', 'currency', 'role'):
            with self.subTest(variant=variant):
                fixture = self.fixture()
                a = fixture['finansieradeaktiviteter'][0]
                lines = a['beslutadFinansiering']
                if variant == 'missing':
                    a['beslutadFinansiering'] = [x for x in lines if x['ar'] != 2019]
                elif variant == 'line': lines.append(lines[0])
                elif variant == 'activity': fixture['finansieradeaktiviteter'].append(a)
                elif variant == 'currency': lines[0]['valuta'] = 'EUR'
                else: lines[0]['finansieradOrganisation']['roll'] = 'Koordinator'
                with self.assertRaises(ValueError):
                    self.parse(fixture)

    def test_discover_versioned_link_and_reject_external(self):
        site = 'https://www.energimyndigheten.se/aktuella-gdp-data/'
        suffix = '/globalassets/sharepoint-dokument/gdp/dokument/finansieradeaktiviteter.json'
        correct = '/nyversion' + suffix
        raw = f'<a href="https://example.invalid{suffix}">X</a><a href="{correct}">Fil</a>'.encode()
        self.assertEqual(documents.energy_asset_url(raw, site), 'https://www.energimyndigheten.se'+correct)
        with self.assertRaises(ValueError):
            documents.energy_asset_url(f'<a href="https://example.invalid{suffix}">X</a>'.encode(), site)
        with self.assertRaises(ValueError):
            documents.energy_asset_url(raw + f'<a href="/annan{suffix}">Y</a>'.encode(), site)


if __name__ == '__main__':
    unittest.main()
