import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import shutil
import unittest
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from refresh import Harvest, read_ca, read_fao, validate

DATA = ROOT / 'web/data'


class HarvestTests(unittest.TestCase):
    def test_saved_coverage_and_dimensions(self):
        catalog = json.loads((DATA / 'index.json').read_text())
        status = json.loads((DATA / 'status.json').read_text())
        validate(catalog, {})
        count = 0
        for source, info in catalog.items():
            for c in info['crops']:
                places = json.loads((DATA / f"{source}-{c['id']}.json").read_text())
                self.assertEqual(sum(map(len, places.values())), c['count'])
                self.assertTrue(any(r[1] is not None and r[2] for rows in places.values() for r in rows))
                for place, rows in places.items():
                    self.assertIn(place, info['places'])
                    self.assertEqual([r[0] for r in rows], sorted({r[0] for r in rows}))
                    self.assertTrue(all((r[1] is not None or r[2] is not None) and len(r) == 5 for r in rows))
                    count += len(rows)
        self.assertEqual(status['records'],count)
        with self.assertRaises(ValueError):
            validate(dict(catalog,ca=dict(catalog['ca'],records=0)),catalog)
        with self.assertRaises(ValueError):
            validate(dict(catalog,fao=dict(catalog['fao'],crops=[])),catalog)

    def test_static_links_match_dataset_metadata(self):
        from build import build
        with TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copytree(ROOT / 'web', root / 'web')
            for filename in ('README.md', 'tool.json'):
                shutil.copyfile(ROOT / filename, root / filename)
            build(root)
            html = (root / 'dist/index.html').read_text()
            metadata = re.search(r'<script type="application/ld\+json">(.*?)</script>', html)
            datasets = json.loads(metadata.group(1))['@graph'][1:]
            self.assertEqual(len(datasets), 2)
            for record in datasets:
                self.assertIn('href="' + record['distribution']['contentUrl'] + '"', html)
                self.assertIn('edition ' + record['dateModified'], html)

    def test_statcan_excludes_imperial_and_refuses_mismatched_units(self):
        test = {'Harvest disposition':'Production (metric tonnes)', 'GEO':'Ontario',
                'UOM':'Metric tonnes','VALUE':'105', 'COORDINATE':'7.19.600',
                'Type of crop':'New','REF_DATE':'2018','SCALAR_FACTOR':'units','STATUS':'','SYMBOL':'r'}
        data = Harvest('ca')
        read_ca([test, dict(test,**{'Harvest disposition':'Production (tons)'})],data)
        self.assertEqual(data.values['600']['7'][2018],[2018,105,None,'r',''])
        with self.assertRaises(ValueError):
            read_ca([dict(test,UOM='Tons')],Harvest('ca'))
        with self.assertRaises(ValueError):
            read_ca([test],data)

    def test_fao_flags_and_missing_values(self):
        header = 'Area Code,Area Code (M49),Area,Item Code,Item Code (CPC),Item,Element Code,Element,Year Code,Year,Unit,Value,Flag,Note'.split(',')
        row = ['7','081','Place','8','12','Crop','5312','Area harvested','2022','2022','ha','214','E','']
        data = Harvest('fao')
        read_fao(iter([header,row,row[:11]+['','M','']]),data)
        self.assertEqual(data.values['8']['7'][2022],[2022,None,214,'','E'])
        for invalid in ['-5','nan','inf']:
            with self.assertRaises(ValueError):
                read_fao(iter([header,row[:11]+[invalid,'E','']]), Harvest('fao'))

    def test_partial_records_keep_missing_flags_in_either_order_without_adding_years(self):
        data = Harvest('ca')
        def cell(year, metric, value, flag=''):
            data.store('10', 'Saskatchewan', False, '9', 'Crop', year, metric, value, flag)
        cell(2016, 1, '', '..')
        cell(2016, 2, '', 'F')
        cell(2017, 1, '', 'x')
        cell(2017, 2, '6', 'r')
        cell(2018, 1, '0')
        cell(2018, 2, '', 'F')
        cell(2019, 2, '1')
        with TemporaryDirectory() as tmp:
            info = data.write(Path(tmp), '2020-01-01', Path(__file__), 'test', {})
            self.assertEqual(info['records'], 3)
            self.assertEqual(json.loads((Path(tmp) / 'ca-9.json').read_text())['10'], [
                [2017, None, 6, 'x', 'r'], [2018, 0, None, '', 'F'], [2019, None, 1, '', '']])
        with self.assertRaises(ValueError):
            cell(2017, 1, '', 'F')
        # A marked blank and a numeric value may never be silently combined.
        cell(2018, 1, '', 'x')
        with TemporaryDirectory() as tmp, self.assertRaisesRegex(ValueError, 'conflicts'):
            data.write(Path(tmp), '2020-01-01', Path(__file__), 'test', {})
