"""Public data invariants and independently checked original-table anchors.

python tests/dokumentdata_test.py --originals /path/to/downloaded/originals
Without --originals, validates committed data, CSV and publication protections.
"""
import argparse
import contextlib
import copy
import csv
import importlib.util
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('documents', ROOT / 'scripts/uppdatera_dokumentdata.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
CONFIG = json.loads((ROOT / 'assets/dokumentindikatorer.json').read_text())
DATA = {page: json.loads((ROOT / page / 'data.json').read_text()) for page in CONFIG}
ANCHORS = {
    '3.4/4': ({'Ar': 2025, "Regionkod": "25"}, 54201263, 'Sida 102; raden Norrbottens län'),
    '3.4/5': ({'Ar': 2025, 'Regionkod': '25'}, 70, 'Tryckt sida 44; PDF-sida 45; Norrbotten; kolumn 2025'),
    '3.4/6': ({'Ar': 2025, 'Regionkod': '25'}, 6, 'Tryckt sida 51; PDF-sida 52; NORRBOTTEN; kolumn 2025'),
    '3.4/7': ({'Ar': 2024, 'Regionkod': '25'}, 21, 'Norrbotten; kolumn 2024'),
    '4.4/5': ({'Ar': 2025, 'Regionkod': '25', 'Bas': 'Hushåll', 'Omradestyp': 'Totalt'}, 94.58, 'O116'),
    '4.4/6': ({'Ar': 2024, 'Regionkod': '25', 'Dampning': 'Grund (0 dB)'}, 84.5699354730762, 'HK93'),
}
ORIGINALS = None


class PublicData(unittest.TestCase):
    def test_csv_matches_all_observations_and_source_locations(self):
        for page, data in DATA.items():
            with self.subTest(page=page):
                rows = module.validate(data['rows'], CONFIG[page])
                with (ROOT / page / 'data.csv').open(encoding='utf-8-sig', newline='') as file:
                    exported = list(csv.DictReader(file, delimiter=';'))
                self.assertEqual(len(rows), len(exported))
                for row, item in zip(rows, exported, strict=True):
                    value = float(item['Varde'].replace(',', '.')) if item['Varde'] else None
                    self.assertEqual(row['Varde'], value)
                    for field in ['Position', 'Tabell', 'Kallversion', 'Kvalificering']:
                        self.assertEqual(row[field], item[field])

    def test_independently_checked_original_anchors(self):
        for page, (selection, expected, position) in ANCHORS.items():
            with self.subTest(page=page):
                found = [r for r in DATA[page]['rows'] if all(r[k] == v for k, v in selection.items())]
                self.assertEqual(len(found), 1)
                self.assertEqual(found[0]['Varde'], expected)
                self.assertEqual(found[0]['Position'], position)

    def test_revisions_and_source_qualifiers(self):
        design = DATA['3.4/6']
        changed = {(r['Regionkod'], r['Ar']): (r['fore'], r['efter']) for r in design['revisions']}
        self.assertEqual(changed['04', 2022], ('8', '1'))
        self.assertEqual(changed['04', 2023], ('5', '2'))
        missing = [r for r in design['rows'] if r['Kallvarde'] == '-']
        self.assertTrue(missing)
        self.assertTrue(all(r['Varde'] is None for r in missing))
        mobile = DATA['4.4/6']['rows']
        bounds = [r for r in mobile if r['Kvalificering'] == '>']
        self.assertTrue(bounds)
        self.assertTrue(all(r['Varde'] == 99.99 and r['Kallvarde'] == '>99,99%' for r in bounds))
        self.assertEqual(module.percent_value(0), (0, ''))
        self.assertIsNone(module.percent_value('*')[0])

    def test_invalid_unit_duplicate_and_missing_geography_are_rejected(self):
        for page in CONFIG:
            data = DATA[page]['rows']
            with self.subTest(page=page), self.assertRaises(ValueError):
                module.validate(data + [data[0]], CONFIG[page])
            with self.subTest(page=page), self.assertRaises(ValueError):
                module.validate([r for r in data if r['Regionkod'] != '25'], CONFIG[page])
            changed = copy.deepcopy(data)
            changed[0]['Enhet'] = 'Fel enhet (syntetiskt test)'
            with self.subTest(page=page), self.assertRaises(ValueError):
                module.validate(changed, CONFIG[page])

    def test_older_values_cannot_disappear_on_publication(self):
        page = '3.4/5'
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / page).mkdir(parents=True)
            previous = (ROOT / page / 'data.json').read_bytes()
            old_csv = (ROOT / page / 'data.csv').read_bytes()
            (root / page / 'data.json').write_bytes(previous)
            (root / page / 'data.csv').write_bytes(old_csv)
            doc = module.Documents('prv')
            doc.versions = DATA[page]['sources']
            broken = copy.deepcopy(DATA[page])
            broken['rows'] = [r for r in broken['rows'] if r['Ar'] != 2020]
            with contextlib.redirect_stderr(io.StringIO()):
                success, failed = module.export('prv', doc, {page: broken}, CONFIG, [page], root)
            self.assertEqual(success, [])
            self.assertEqual(failed, [page])
            self.assertEqual((root / page / 'data.json').read_bytes(), previous)
            self.assertEqual((root / page / 'data.csv').read_bytes(), old_csv)

    def test_patent_suspect_year_excluded(self):
        self.assertEqual(max(r['Ar'] for r in DATA['3.4/7']['rows']), 2024)
        self.assertIn('2141', DATA['3.4/7']['issues'][0])
        self.assertIn('2441', DATA['3.4/7']['issues'][0])


@unittest.skipUnless(ORIGINALS, 'Use --originals for original file checks')
class OriginalFiles(unittest.TestCase):
    def test_excel_cells_and_denominator(self):
        import openpyxl
        speed = openpyxl.load_workbook(ORIGINALS / 'pts-speed2025.xlsx', data_only=True)
        row = speed['Hastighet län hushåll']
        self.assertEqual([row[f'{c}116'].value for c in ['A', 'C', 'D', 'E', 'F', 'O']],
                         ['hushåll', 'total', 2025, 'Norrbotten', 125960, 0.9458])
        mobile = openpyxl.load_workbook(ORIGINALS / 'pts-mobile2024.xlsx', data_only=True)
        row = mobile['Yttäckning - aggregerad']
        self.assertEqual(row['B93'].value, '25')
        self.assertEqual(row['HK93'].value, 0.845699354730762)
        self.assertEqual(row['HK5'].value, 'Grund')

    def test_visual_reviewed_pdf_pages(self):
        import pdfplumber
        with pdfplumber.open(ORIGINALS / 'prv2025.pdf') as pdf:
            self.assertIn('Norrbotten 125 114 111 91 70', pdf.pages[44].extract_text())
            self.assertIn('NORRBOTTEN 5 2 8 2 6', pdf.pages[51].extract_text())
        with pdfplumber.open(ORIGINALS / 'heu2025.pdf') as pdf:
            self.assertIn('Norrbottens län 93 10 83 54 201 263 €', pdf.pages[101].extract_text())

    def test_live_patent_table_independent_sum(self):
        from lxml import html
        tree = html.parse(str(ORIGINALS / 'patent.html'))
        table = tree.xpath('//table')[0]
        matrix = [[c.text_content().strip() for c in tr.xpath('./th|./td')] for tr in table.xpath('.//tr')]
        index = matrix[0].index('2024')
        self.assertEqual([r for r in matrix if r[0] == 'Norrbotten'][0][index], '21')
        self.assertEqual(sum(int(r[index]) for r in matrix[1:-1]), int(matrix[-1][index]))
        index = matrix[0].index('2025')
        self.assertEqual(sum(int(r[index]) for r in matrix[1:-1]), 2141)
        self.assertEqual(int(matrix[-1][index]), 2441)

    def test_changed_excel_measure_header_rejects_extraction(self):
        import openpyxl
        workbook = openpyxl.load_workbook(ORIGINALS / 'pts-speed2025.xlsx')
        workbook['Hastighet län hushåll']['O1'] = 'Har 1 Gbit/s (syntetiskt layoutfel)'
        stream = io.BytesIO()
        workbook.save(stream)
        doc = module.Documents('pts', ORIGINALS)
        doc.bodies['pts-speed2025.xlsx'] = stream.getvalue()
        doc.versions['pts-speed2025.xlsx'] = {'sha256': module.sha(stream.getvalue())}
        with self.assertRaisesRegex(ValueError, 'saknade rubriker'):
            module.extract_speed(doc)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--originals', type=Path)
    args, remaining = parser.parse_known_args()
    ORIGINALS = args.originals
    # unittest's class decorator is evaluated before command-line parsing.
    OriginalFiles.__unittest_skip__ = not bool(ORIGINALS)
    unittest.main(argv=[sys.argv[0], *remaining])
