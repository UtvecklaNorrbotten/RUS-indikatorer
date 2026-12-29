"""Kontrollera fördelning, period och dubletter med syntetiska exempel."""
from decimal import Decimal
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'scripts'))
import gdp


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


if __name__ == '__main__':
    unittest.main()
