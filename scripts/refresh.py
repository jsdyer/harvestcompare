"""Turn both annual crop tables into one small browser download per crop."""
from collections import defaultdict
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
WDS = 'https://www150.statcan.gc.ca/t1/wds/rest/'
CATALOGUE = 'https://bulks-faostat.fao.org/production/datasets_E.json'
QCL = 'https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip'
CANADA = 'https://www150.statcan.gc.ca/n1/tbl/csv/32100359-eng.zip'


def download(url, output=None, payload=None):
    cmd = ['curl', '--fail', '--location', '--silent', '--show-error', '--retry', '3',
           '--max-time', '220', '--proto', '=https', '--proto-redir', '=https', url]
    if payload:
        cmd += ['-H', 'Content-Type: application/json', '--data', json.dumps(payload)]
    if output:
        subprocess.run(cmd + ['-o', str(output)], check=True)
    else:
        return json.loads(subprocess.check_output(cmd))


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n',
                    encoding='utf-8')


def number(value):
    n = float(value)
    if not math.isfinite(n) or n < 0:
        raise ValueError('Invalid metric quantity')
    return int(n) if n.is_integer() else n


# From the symbol legend inside 32100359-eng.zip. A status and a
# revision symbol can occur together in the same cell.
CA_FLAGS = {'r': 'Revised', '..': 'Not available for this period',
            'F': 'Too unreliable to publish', 'x': 'Withheld for confidentiality',
            'Fr': 'Too unreliable to publish, revised', 'xr': 'Withheld for confidentiality, revised'}


class Harvest:
    def __init__(self, source):
        self.source = source
        self.areas = {}
        self.names = {}
        self.blank_flags = {}
        self.values = defaultdict(lambda: defaultdict(dict))

    def store(self, area, place, group, item, name, year, metric, value, flag):
        if not (item.isdecimal() and area.isdecimal() and 1800 < year <= datetime.now(timezone.utc).year):
            raise ValueError('Unexpected crop, place or year')
        # The other measure can come first or last. Keep its companion
        # status without creating a place or year from an empty cell.
        if value == '':
            if flag:
                key = (item, area, year, metric)
                identity = (name, place, group, flag)
                if self.blank_flags.setdefault(key, identity) != identity:
                    raise ValueError(f'Conflicting missing-value flags at {key}')
            return
        if self.names.setdefault(item, name) != name or self.areas.setdefault(area, [place, group]) != [place, group]:
            raise ValueError('Conflicting code')
        row = self.values[item][area].setdefault(year, [year, None, None, '', ''])
        if row[metric] is not None:
            raise ValueError(f'Duplicate {item}/{area}/{year}/{metric}')
        row[metric] = number(value)
        row[metric + 2] = flag

    def write(self, folder, edition, archive, link, flags):
        crops = []
        used = set()
        start, end, count = 9999, 0, 0
        for item, series in self.values.items():
            # Restrict FAO to crops. Animal and processed products do not have harvested hectares.
            if not any(row[2] is not None for years in series.values() for row in years.values()):
                continue
            records = {area: [years[y] for y in sorted(years)] for area, years in series.items()}
            for area, rows in records.items():
                for row in rows:
                    for metric in (1, 2):
                        key = (item, area, row[0], metric)
                        blank = self.blank_flags.get(key)
                        if blank:
                            if row[metric] is not None or blank[:3] != (self.names[item], *self.areas[area]):
                                raise ValueError(f'Missing flag conflicts with reported data at {key}')
                            row[metric + 2] = blank[3]
            used.update(records)
            n = sum(map(len, records.values()))
            count += n
            first = min(r[0][0] for r in records.values())
            last = max(r[-1][0] for r in records.values())
            start, end = min(start, first), max(end, last)
            crops.append(dict(id=item, name=self.names[item], first=first, last=last, count=n))
            save(folder / f'{self.source}-{item}.json', records)
        with archive.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        return dict(crops=sorted(crops, key=lambda c: c['name']), first=start, last=end, records=count,
                    places={a: self.areas[a] for a in sorted(used)}, edition=edition, sha256=digest,
                    url=link, flags=flags)


def read_fao(rows, data):
    columns = next(rows)
    if columns[:14] != ['Area Code', 'Area Code (M49)', 'Area', 'Item Code', 'Item Code (CPC)',
                        'Item', 'Element Code', 'Element', 'Year Code', 'Year', 'Unit', 'Value', 'Flag', 'Note']:
        raise ValueError('Changed FAOSTAT columns')
    for row in rows:
        area, _, place, item, cpc, name, code, label, _, year, unit, value, flag, note = row[:14]
        if code not in ('5312', '5510') or cpc.lstrip("'").startswith('F'):
            continue
        if (label, unit) != (('Production', 't') if code == '5510' else ('Area harvested', 'ha')):
            raise ValueError(f'Unexpected FAOSTAT measure {code}/{unit}')
        group = int(area) >= 5000 or area == '351'  # Includes the overlapping China total.
        data.store(area, place, group, item, name, int(year), 1 if code == '5510' else 2, value, flag)


def read_ca(rows, data):
    metrics = {'Production (metric tonnes)': (1, 'Metric tonnes', '19'),
               'Harvested area (hectares)': (2, 'Hectares', '17')}
    for row in rows:
        kind = row['Harvest disposition']
        if kind not in metrics:
            continue
        metric, unit, disposition = metrics[kind]
        area, category, item = row['COORDINATE'].split('.')
        if unit != row['UOM'] or category != disposition or row['SCALAR_FACTOR'] != 'units':
            raise ValueError('Changed Statistics Canada unit or coordinate')
        data.store(area, row['GEO'], area in {'1', '2', '8', '14', '15'}, item, row['Type of crop'],
                   int(row['REF_DATE']), metric, row['VALUE'], row['STATUS'] + row['SYMBOL'])


def collect(folder, work):
    dataset = next(d for d in download(CATALOGUE)['Datasets']['Dataset'] if d['DatasetCode'] == 'QCL')
    can = download(WDS + 'getFullTableDownloadCSV/32100359/en')
    info = download(WDS + 'getCubeMetadata', payload=[{'productId': 32100359}])[0]['object']
    if (dataset['FileLocation'] != QCL or can['status'] != 'SUCCESS' or can['object'] != CANADA
            or info['productId'] != '32100359'):
        raise ValueError('Source changed, review the official catalogue before updating')
    answer = {}
    for source, link, edition in [('ca', can['object'], info['releaseTime'][:10]),
                                  ('fao', dataset['FileLocation'], dataset['DateUpdate'][:10])]:
        archive = work / f'{source}.zip'
        download(link, archive)
        data = Harvest(source)
        with ZipFile(archive) as z:
            if source == 'fao':
                name = 'Production_Crops_Livestock_E_'
                with z.open(name + 'All_Data_(Normalized).csv') as stream:
                    read_fao(csv.reader(io.TextIOWrapper(stream, encoding='utf-8-sig')), data)
                with z.open(name + 'Flags.csv') as stream:
                    flags = dict(list(csv.reader(io.TextIOWrapper(stream, encoding='utf-8-sig')))[1:])
            else:
                with z.open('32100359.csv') as stream:
                    read_ca(csv.DictReader(io.TextIOWrapper(stream, encoding='utf-8-sig')), data)
                flags = CA_FLAGS
        answer[source] = data.write(folder, edition, archive, link, flags)
        print(source, edition, len(answer[source]['crops']), answer[source]['records'], flush=True)
    return answer


def validate(sources, previous):
    for key, minimum in [('ca', 10000), ('fao', 300000)]:
        current = sources[key]
        old = previous.get(key, {})
        if (current['records'] < max(minimum, old.get('records', 0) * 0.98)
                or current['last'] < old.get('last', 0) or current['edition'] < old.get('edition', '')
                or current['first'] > old.get('first', 9999)):
            raise ValueError(f'{key} coverage or edition regressed')
        sizes = {c['id']: c['count'] for c in current['crops']}
        if any(sizes.get(c['id'], 0) < c['count'] * 0.90 for c in old.get('crops', [])):
            raise ValueError(f'{key} lost crop coverage')


def main():
    dest = ROOT / 'web/data'
    with TemporaryDirectory(dir=ROOT) as tmp:
        work = Path(tmp)
        folder = work / 'next'
        folder.mkdir()
        sources = collect(folder, work)
        validate(sources, json.loads((dest / 'index.json').read_text()) if dest.exists() else {})
        stamp = datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')
        save(folder / 'index.json', sources)
        save(folder / 'status.json', dict(checked_at=stamp, records=sum(s['records'] for s in sources.values())))
        # Reuse historical map layers, check the official year list and stage new years before publishing.
        subprocess.run(['node', str(ROOT / 'scripts/fields.mjs'), str(folder)], check=True)
        old = work / 'old'
        if dest.exists():
            dest.rename(old)
        try:
            folder.rename(dest)
        except OSError:
            if old.exists():
                old.rename(dest)
            raise


if __name__ == '__main__':
    main()
