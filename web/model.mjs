// Each source keeps its own identifiers. One crop file has a list for every place.
// A row is [year, metric tonnes, harvested hectares, tonnage flag, area flag].
export const units = {
  yield: ['Yield', 'tonnes per hectare', 't/ha'],
  area: ['Harvested area', 'hectares', 'ha'],
  production: ['Production', 'metric tonnes', 't'],
};

export function value(row, metric) {
  if (!row) return null;
  const [, t, ha] = row;
  if (metric === 'yield') return t != null && ha > 0 ? t / ha : null;
  return metric === 'area' ? ha : t;
}

export function choices(records, source, metric) {
  const list = [];
  for (const [id, rows] of Object.entries(records)) {
    const series = new Map(rows.map(r => [r[0], r]));
    const usable = rows.filter(r => value(r, metric) != null);
    if (usable.length) {
      const [name, group] = source.places[id];
      list.push({id, name, group, series, first: usable[0][0], last: usable.at(-1)[0],
        mass: usable.at(-1)[1] || 0});
    }
  }
  return list.sort((a, b) => Number(a.group) - Number(b.group) || b.last - a.last || b.mass - a.mass);
}

export function selectPair(list, a, b) {
  const first = list.find(p => p.id === a) || list.find(p => p.id !== b) || list[0];
  const second = list.find(p => p.id === b && p !== first) || list.find(p => p !== first);
  return [first, second].filter(Boolean);
}

export function extent(pair, metric) {
  const first = Math.min(...pair.map(p => p.first)), last = Math.max(...pair.map(p => p.last));
  let shared = null;
  for (let year = last; year >= first; year--) {
    if (pair.every(p => value(p.series.get(year), metric) != null)) {
      shared = year;
      break;
    }
  }
  return {first, last, shared};
}

export function ranking(list, year, metric) {
  return list.map(p => ({...p, n: value(p.series.get(year), metric)}))
    .filter(p => !p.group && p.n != null)
    .sort((p, q) => q.n - p.n || p.name.localeCompare(q.name));
}

export function query(hash, sources, config) {
  const values = Object.fromEntries(new URLSearchParams(hash.replace(/^#/, '')));
  const source = Object.hasOwn(sources, values.source) ? values.source : config.examples[0].source;
  const fallback = config.examples.find(e => e.source === source) || {};
  const found = sources[source].crops.find(c => c.id === values.crop);
  const crop = found?.id || fallback.crop || sources[source].crops[0].id;
  const metric = Object.hasOwn(units, values.metric) ? values.metric : fallback.metric || 'yield';
  const range = config.ranges.includes(Number(values.range)) ? Number(values.range) : 0;
  const year = /^\d{4}$/.test(values.year) ? Number(values.year) : null;
  return {source, crop, a:values.a || fallback.a, b:values.b || fallback.b, metric, year, range};
}

export function relative(x, y) {
  if (x == null || y == null || y <= 0) return null;
  return (x - y) / y * 100;
}

export function chartData(pair, metric, first, last) {
  const lines = pair.map(p => {
    const runs = [];
    let run;
    for (let year = first; year <= last; year++) {
      const n = value(p.series.get(year), metric);
      if (n == null) {
        run = null;
      } else {
        if (!run) runs.push(run = []);
        run.push([year, n]);
      }
    }
    return runs;
  });
  const peak = Math.max(0, ...lines.flat(2).map(point => point[1]));
  const scale = peak > 0 ? 10 ** Math.floor(Math.log10(peak / 4)) : 1;
  const step = ([1, 2, 2.5, 5, 10].find(n => n * scale >= peak / 4) || 10) * scale;
  return {lines, max: step * 4};
}

function quote(value) {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function csv(pair, crop, source, edition, citation) {
  const rows = [['dataset','edition','crop_id','crop','place_id','place','year','production_t',
    'harvested_ha','derived_t_per_ha','production_flag','area_flag','source_and_licence']];
  for (const p of pair) {
    for (const r of p.series.values()) {
      rows.push([source,edition,crop.id,crop.name,p.id,p.name,r[0],r[1],r[2],value(r,'yield'),r[3],r[4],citation]);
    }
  }
  return rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}

// Compare like years only. Annual gaps are never bridged for a year-on-year drop.
export function milestones(pair,metric,first,last) {
  const result = [];
  for (const p of pair) {
    let peak = null, drop = null;
    for (let y=first; y<=last; y++) {
      const n = value(p.series.get(y),metric);
      if (n == null) continue;
      if (!peak || n > peak.n) peak = {year:y,n};
      const diff = y === first ? null : relative(n, value(p.series.get(y-1),metric));
      if (diff != null && diff < 0 && (!drop || diff < drop.diff)) drop = {year:y,diff};
    }
    result.push({p, peak, drop});
  }
  return result;
}
