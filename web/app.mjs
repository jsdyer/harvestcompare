import {choices, csv, extent, milestones, query, ranking, relative, selectPair, units, value} from './model.mjs';
import {chart} from './chart.mjs';
import {fields} from './fields.mjs';
import {generations} from './generations.mjs';

let view='chart', periodPreset={}, mapPreset={}, maps;
function parseView(){
  const params=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  view=['generations','fields'].includes(params.view)?params.view:'chart';
  periodPreset=params;
  mapPreset=params;
}
function saveHash(url){
  clearTimeout(linkTimer);
  if(location.hash!==url)history.replaceState(null,'',url);
  return url;
}
function renderView(){
  clearTimeout(linkTimer);
  choiceGroup('views',view);
  $('annual').hidden=$('leaders').hidden=view!=='chart';
  $('generations').hidden=view!=='generations';
  $('fields-map').hidden=view!=='fields';
  for(const id of ['settings','examples','about','downloads'])$(id).hidden=view==='fields';
  if(view==='fields'){
    saveHash('#view=fields');
    maps.open(mapPreset);
    mapPreset={};
    return;
  }
  maps.pause();
  if(view==='generations'){
    generations({pair,display,format,crop,preset:periodPreset,share(settings){
      periodPreset=settings;
      return saveHash(hash(state)+'&'+new URLSearchParams({view,...settings}));
    }});
  }else{
    draw();setYear(state.year);
  }
}

const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-CA',{maximumFractionDigits:3});
const decimal = new Intl.NumberFormat('en-CA',{maximumFractionDigits:2,minimumFractionDigits:2});
const date = new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'});
const links = {
  fao:'https://www.fao.org/faostat/en/#data/QCL',
  ca:'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3210035901'
};
const licences = {
  fao:'https://www.fao.org/contact-us/terms/db-terms-of-use/',
  ca:'https://www.statcan.gc.ca/en/terms-conditions/open-licence'
};
const cache = new Map();
let sources, config, status, state, source, crop, records, list, pair, span, graph, start;
let serial = 0, rankTimer, linkTimer;
const isWorld = () => state.source === 'fao';
const display = p => config.shortNames[state.source]?.[p.id] || p.name;
const row = p => p.series.get(state.year);
const reading = p => value(row(p),state.metric);
function format(n, metric = state.metric) {
  if (n == null) return '—';
  if (n > 0 && n < .005) return n.toPrecision(2);
  return (metric === 'yield' ? decimal : number).format(n);
}
function node(tag, text) {
  const out = document.createElement(tag);
  if (text != null) out.textContent = text;
  return out;
}
function anchor(url, text) {
  const link = node('a', text);
  link.href = url;
  link.rel = 'noreferrer';
  return link;
}
function choiceGroup(container, id) {
  for (const b of $(container).querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.id === String(id));
}
function hash(settings) {
  const params = new URLSearchParams();
  for (const key of ['source','crop','a','b','metric','year','range']) {
    if (settings[key]) params.set(key, settings[key]);
  }
  return '#' + params;
}
async function fetchData(path) {
  const response = await fetch('./' + path, {credentials:'omit', referrerPolicy:'no-referrer'});
  if (!response.ok) throw new Error('Crop file unavailable');
  return response.json();
}
function failure() {
  $('desk').hidden = true;
  $('notice').replaceChildren('Could not open the saved crop records. ', anchor(location.href,'Reload'));
  $('notice').lastChild.onclick = e => { e.preventDefault(); location.reload(); };
}

function citation() {
  const checked = date.format(new Date(status.checked_at));
  if (isWorld()) return 'FAO. ' + source.edition.slice(0,4) + '. FAOSTAT: Crops and livestock products. [Accessed on ' +
    checked + ']. ' + links.fao + ' Licence: CC-BY-4.0. Adapted by CoolCode. Yield is calculated from tonnes and hectares.';
  return 'Adapted from Statistics Canada, table 32-10-0359-01, Estimated areas, yield, production, average farm price and total farm value of principal field crops, ' +
    source.first + '–' + source.last + ' (released ' + source.edition + '). This does not constitute an endorsement by Statistics Canada of this product.';
}
function origins() {
  $('source').href = links[state.source];
  $('source').textContent = isWorld() ? 'FAOSTAT QCL' : 'Table 32-10-0359-01';
  $('attribution').replaceChildren(citation() + ' ', anchor(licences[state.source],isWorld() ? 'FAO terms' : 'Statistics Canada Open Licence'));
  if (isWorld()) $('attribution').append(' · ',anchor('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'));
  $('checked').replaceChildren('Source edition ' + source.edition + ' · Checked ' + date.format(new Date(status.checked_at)) +
    ' UTC. CoolCode checks weekly and keeps the last verified copy if a check fails. ',anchor(source.url,'Download the publisher’s ZIP'));
  if (Date.now() - Date.parse(status.checked_at) > 10 * 86400000) {
    $('checked').prepend(node('strong','Check overdue. '));
    $('notice').textContent = 'The weekly check is overdue. Using the copy checked ' + date.format(new Date(status.checked_at)) + '.';
  }
}
function selections() {
  choiceGroup('sources', state.source);
  $('coverage').textContent = source.crops.length + ' crops · ' + source.first + '–' + source.last +
    (isWorld() ? ' · FAOSTAT' : ' · Statistics Canada');
  $('crop').replaceChildren(...source.crops.map(c => new Option(c.name,c.id)));
  $('crop').value = state.crop;
  for (const [i, id] of ['a','b'].entries()) {
    const select = $(id);
    const places = node('optgroup'), totals = node('optgroup');
    places.label = isWorld() ? 'Countries and territories' : 'Provinces';
    totals.label = isWorld() ? 'Regions and totals' : 'Canada and regional totals';
    for (const p of [...list].sort((a,b) => display(a).localeCompare(display(b)))) {
      const opt = new Option(display(p), p.id);
      opt.disabled = p === pair[1-i];
      (p.group ? totals : places).append(opt);
    }
    $(id+'label').textContent = (i ? 'Second' : 'First') + ' place';
    select.replaceChildren(places, totals);
    select.value = pair[i]?.id || '';
    select.disabled = !pair[i];
    select.title = pair[i]?.name || 'No other place with this measure';
  }
  choiceGroup('metrics', state.metric);
  for (const b of $('metrics').children) {
    b.disabled = !Object.values(records).some(rows => rows.some(r => value(r,b.dataset.id) != null));
  }
  $('side').value = pair[1] ? 'b' : 'a';
  $('side').options[1].disabled = !pair[1];
  $('filter').value = '';
  origins();
}

async function load(wanted) {
  const ticket = ++serial;
  clearTimeout(linkTimer);
  $('desk').setAttribute('aria-busy','true');
  const spec = query(hash(wanted),sources,config);
  const path = 'data/' + spec.source + '-' + spec.crop + '.json';
  let fresh;
  try {
    fresh = cache.get(path) || await fetchData(path);
  } catch {
    if (ticket === serial) failure();
    return;
  }
  if (ticket !== serial) return;
  cache.set(path,fresh);
  if (cache.size > 10) cache.delete(cache.keys().next().value);
  records = fresh;
  state = spec;
  source = sources[state.source];
  crop = source.crops.find(c => c.id === state.crop);
  list = choices(records,source,state.metric);
  pair = selectPair(list,state.a,state.b);
  if (!pair.length) return failure();
  state.a = pair[0].id;
  state.b = pair[1]?.id;
  span = extent(pair,state.metric);
  if (state.year < span.first || state.year > span.last) state.year = span.shared ?? span.last;
  if (state.range && state.year < span.last-state.range+1) state.range = 0;
  $('notice').textContent = '';
  $('desk').hidden = false;
  $('desk').removeAttribute('aria-busy');
  selections();
  table();
  renderView();
}

function draw() {
  start = state.range ? Math.max(span.first, span.last-state.range+1) : span.first;
  choiceGroup('ranges',state.range);
  $('subject').textContent = crop.name + ' · ' + units[state.metric][1] + ' · ' + start + (span.last === start ? '' : '–' + span.last);
  $('year').min = start;
  $('year').max = span.last;
  $('latest').disabled = span.shared == null;
  graph = chart($('graph'),pair,state.metric,start,span.last);
  const highlights = $('highlights');
  highlights.replaceChildren();
  for (const {p,peak,drop} of milestones(pair,state.metric,start,span.last)) {
    if (!peak) continue;
    const block = node('div');
    block.append(node('strong',display(p)));
    function jump(year, text) {
      const button = node('button',text);
      button.onclick = () => setYear(year);
      block.append(button);
    }
    jump(peak.year,'Peak in ' + peak.year + ' · ' + format(peak.n) + ' ' + units[state.metric][2]);
    if (drop) jump(drop.year,'Steepest annual fall · ' + Math.abs(drop.diff).toFixed(1) + '% in ' + drop.year);
    highlights.append(block);
  }
}
function comparison() {
  const [a,b] = pair;
  if (!b) return 'This measure is available in one place for this crop.';
  const x = reading(a), y = reading(b);
  if (x == null || y == null) {
    if (span.shared == null) return 'These records have no year in common. Choose another place to compare.';
    return (x == null && y == null ? 'Neither place has a' : display(x == null ? a : b) + ' has no') +
      ' figure for ' + state.year + '. Try ' + span.shared + '.';
  }
  if (x === y) return 'Both places have the same ' + units[state.metric][0].toLowerCase() + ' in ' + state.year + '.';
  const [high, low] = x > y ? [a,b] : [b,a];
  const pct = relative(reading(high),reading(low));
  const excess = pct == null || pct > 1000 || pct < .05
    ? format(Math.abs(x-y)) + ' ' + units[state.metric][2]
    : pct.toFixed(1) + '%';
  const intro = {area:'Harvested area',production:'Production',yield:'Yield'}[state.metric];
  const the = place => (['United Kingdom','United States','Netherlands','World','Philippines'].includes(display(place)) ? 'the ' : '') + display(place);
  return intro + ' was ' + excess + ' higher in ' + the(high) + ' than in ' + the(low) + ' in ' + state.year + '.';
}
function setYear(year) {
  state.year = Math.max(start,Math.min(year,span.last));
  $('year').value = state.year;
  $('date').textContent = state.year;
  $('previous').disabled = state.year === start;
  $('next').disabled = state.year === span.last;
  graph.select(state.year);
  for (const [i, id] of ['A','B'].entries()) {
    const p = pair[i];
    $('name'+id).parentElement.hidden = !p;
    if (!p) continue;
    $('name'+id).textContent = display(p);
    $('value'+id).textContent = format(reading(p));
    $('value'+id).title = units[state.metric][1];
  }
  $('compare').textContent = comparison();
  const url = hash(state);
  $('permalink').href = url;
  clearTimeout(linkTimer);
  if (location.hash !== url) linkTimer = setTimeout(() => history.replaceState(null,'',url), 65);
  showProof();
  clearTimeout(rankTimer);
  rankTimer = setTimeout(rank,70);
}
function showProof() {
  const box = $('proof');
  box.replaceChildren(node('p',crop.name + ' · ' + state.year + ' · edition ' + source.edition +
    (isWorld() ? '. In the normalized CSV use Item Code ' + crop.id + ', Year ' + state.year +
      ', and Element Codes 5510 (production) and 5312 (area harvested).' :
      '. In 32100359.csv use REF_DATE ' + state.year + ' and the two COORDINATE values below.')));
  for (const p of pair) {
    const r = row(p);
    const keys = isWorld() ? 'Area Code ' + p.id : p.id + '.19.' + crop.id + ' and ' + p.id + '.17.' + crop.id;
    const text = node('p');
    text.append(node('strong',p.name + ' (' + keys + ') '));
    if (!r) text.append('No record for this year.');
    else {
      const flag = code => code ? ' (' + (source.flags[code] || code) + ')' : '';
      const t = (r[1] != null ? number.format(r[1]) + ' t' : 'production unavailable') + flag(r[3]);
      const ha = (r[2] != null ? number.format(r[2]) + ' ha' : 'area unavailable') + flag(r[4]);
      const n = value(r,'yield');
      text.append(n == null ? t + ' · ' + ha + '. No yield can be calculated.' :
        t + ' ÷ ' + ha + ' ≈ ' + format(n,'yield') + ' t/ha.');
    }
    box.append(text);
  }
  $('series').querySelector('[aria-current]')?.removeAttribute('aria-current');
  $('row'+state.year)?.setAttribute('aria-current','true');
}
function table() {
  const t = node('table');
  t.createCaption().textContent = crop.name + ' · ' + units[state.metric][1] + ' · all years';
  const head = t.createTHead().insertRow();
  for (const label of ['Year',...pair.map(display)]) head.append(node('th',label));
  const body = t.createTBody();
  for (let year=span.last; year>=span.first; year--) {
    const tr = body.insertRow();
    tr.id = 'row'+year;
    const th = node('th');
    th.append(anchor(hash({...state,year,range:0}),year));
    tr.append(th);
    for (const p of pair) tr.insertCell().textContent = format(value(p.series.get(year),state.metric));
  }
  $('series').replaceChildren(t);
}
function rank() {
  const rows = ranking(list,state.year,state.metric);
  $('rankTitle').textContent = crop.name + ' in ' + state.year;
  $('rankHint').textContent = 'Choose a name to change the chart. ' + rows.length +
    (isWorld() ? ' countries and territories' : ' provinces') + ' with a figure, ordered by ' +
    units[state.metric][0].toLowerCase() + '. Regional totals are excluded.';
  const t = node('table');
  const head = t.createTHead().insertRow();
  for (const [label,cls] of [['#','rank'],['Place',''],['','bar'],[units[state.metric][2],'']]) {
    const th = node('th',label); th.className = cls; head.append(th);
  }
  const body = t.createTBody(), filter = $('filter').value.trim().toLocaleLowerCase();
  let rankNumber = 0;
  for (const [i, p] of rows.entries()) {
    if (i === 0 || rows[i-1].n !== p.n) rankNumber = i+1;
    if (!(display(p)+' '+p.name).toLocaleLowerCase().includes(filter)) continue;
    const tr = body.insertRow();
    if (pair.some(entry => entry.id === p.id)) tr.className = 'selected';
    const order = tr.insertCell();
    order.textContent = rankNumber;
    order.className = 'rank';
    const button = node('button',display(p));
    button.dataset.place = p.id;
    const th = node('th'); th.append(button); tr.append(th);
    const bar = tr.insertCell(); bar.className = 'bar';
    const level = node('span');
    level.style.width = (rows[0].n ? p.n / rows[0].n * 100 : 0) + '%';
    bar.append(level);
    tr.insertCell().textContent = format(p.n);
  }
  $('list').replaceChildren(body.rows.length ? t : node('p', rows.length
    ? 'No match in this year. Try an earlier year or clear the place search.' : 'No individual records this year.'));
}

function choosePlace(side,id) {
  const other = side === 'a' ? 'b' : 'a';
  const change = {[side]:id};
  if (id === state[other]) change[other] = state[side];
  return load({...state,...change});
}
function bind() {
  maps=fields(config.fields,settings=>{
    if(view==='fields')return saveHash('#'+new URLSearchParams({view,...settings}));
  });
  for(const button of $('views').children)button.onclick=()=>{
    if(button.dataset.id===view)return;
    view=button.dataset.id;
    history.pushState(null,'',view==='chart'?hash(state):view==='fields'?'#view=fields':hash(state)+'&view=generations');
    renderView();
  };
  $('gen-csv').onclick=()=>$('export').click();
  $('examples').append(node('strong','Try'));
  for (const spec of config.examples) {
    const button = node('button',spec.label);
    button.onclick = () => load(spec);
    $('examples').append(button);
  }
  for (const n of [...config.ranges,0]) {
    const button = node('button',n ? n + ' years' : 'All years');
    button.dataset.id = n;
    button.onclick = () => { state.range = n; draw(); setYear(state.year); };
    $('ranges').append(button);
  }
  for (const button of $('sources').children) button.onclick = () => {
    if (state.source !== button.dataset.id) load({source:button.dataset.id,metric:state.metric});
  };
  for (const b of $('metrics').children) b.onclick = () => load({...state,metric:b.dataset.id});
  $('crop').onchange = e => load({...state,crop:e.target.value,year:null});
  for (const id of ['a','b']) $(id).onchange = e => choosePlace(id,e.target.value);
  $('surprise').onclick = () => {
    const alternatives = source.crops.filter(c => c !== crop);
    const next = alternatives[Math.floor(Math.random()*alternatives.length)] || crop;
    load({source:state.source,crop:next.id,metric:state.metric,a:'random',b:'random'});
  };
  $('previous').onclick = () => setYear(state.year - 1);
  $('next').onclick = () => setYear(state.year + 1);
  $('latest').onclick = () => {
    if (span.shared < start) { state.range = 0; draw(); }
    setYear(span.shared);
  };
  $('year').oninput = e => setYear(Number(e.target.value));
  $('graph').onpointerdown = e => {
    $('graph').setPointerCapture(e.pointerId);
    setYear(graph.point(e.clientX));
  };
  $('graph').onpointermove = e => {
    if ($('graph').hasPointerCapture(e.pointerId)) setYear(graph.point(e.clientX));
  };
  $('filter').oninput = rank;
  $('list').onclick = async e => {
    if (!e.target.dataset.place) return;
    await choosePlace($('side').value,e.target.dataset.place);
    $('subject').scrollIntoView({block:'center'});
  };
  $('export').onclick = () => {
    const content = csv(pair,crop,isWorld() ? 'FAOSTAT QCL' : 'Statistics Canada 32-10-0359-01',
      source.edition, citation() + ' ' + licences[state.source] + ' ' + links[state.source]);
    const url = URL.createObjectURL(new Blob([content], {type:'text/csv;charset=utf-8'}));
    const a = anchor(url,'CSV');
    a.download = 'harvest-' + [state.source,state.crop,state.a,state.b].filter(Boolean).join('-') + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  window.addEventListener('hashchange', () => {
    parseView();
    load(query(location.hash,sources,config));
  });
  new ResizeObserver(() => {
    if (view==='chart' && graph && !$('desk').hidden) { draw(); graph.select(state.year); }
  }).observe($('graph'));
}

async function init() {
  [sources, config, status] = await Promise.all(['data/index.json','config.json','data/status.json'].map(fetchData));
  parseView();
  bind();
  await load(query(location.hash,sources,config));
}
init().catch(failure);
