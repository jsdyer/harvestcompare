import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chartData,choices,csv,extent,milestones,query,ranking,relative,selectPair,value} from '../web/model.mjs';

const json = path => JSON.parse(readFileSync(new URL('../web/'+path,import.meta.url)));
const catalog = json('data/index.json'), config = json('config.json');
test('production divided by harvested hectares and explicit gaps', () => {
  assert.equal(value([2020,12,4],'yield'),3);
  assert.equal(value([2020,0,4],'yield'),0);
  assert.equal(value([2020,12,0],'yield'),null);
  assert.equal(value([2020,null,3],'yield'),null);
  assert.equal(value(undefined,'area'),null);
  assert.equal(relative(3,0),null);
  assert.equal(relative(3,2),50);
});
test('published wheat series and independent country and province codes', () => {
  const list = choices(json('data/fao-15.json'),catalog.fao,'yield');
  const pair = selectPair(list,'33','229');
  assert.equal(pair[0].name,'Canada');
  assert.equal(pair[1].name.startsWith('United Kingdom'),true);
  const country = pair[0].series.get(2024);
  assert.ok(value(country,'yield')>2 && value(country,'yield')<5);
  assert.ok(value(country,'yield')<value(pair[1].series.get(2024),'yield'));
  assert.ok(country[1]>pair[1].series.get(2024)[1]);
  assert.ok(!ranking(list,2024,'area').some(p => p.group));
  assert.equal(catalog.ca.places['10'][0],'Saskatchewan');
});
test('visitor input supports unfamiliar crops, dynamic places and partial periods', () => {
  const source = {places:{new:['A',false],other:['B',false]}};
  const entries = {new:[[2001,4,1],[2003,1,1],[2004,2,4]],other:[[2002,1,1],[2003,1,1]]};
  const pair = selectPair(choices(entries,source,'yield'),'new','other');
  assert.deepEqual(extent(pair,'yield'),{first:2001,last:2004,shared:2003});
  const c = chartData(pair,'yield',2001,2004);
  assert.equal(c.lines[0].length,2);
  assert.equal(milestones(pair,'yield',2001,2004)[0].drop.year,2004);
  const extra = {fao:{crops:[{id:'12999',name:'New series'}]}};
  const q = query('#source=fao&crop=12999&range=30&year=2003',extra,{...config,ranges:[30]});
  assert.equal(q.crop,'12999');
  assert.equal(q.range,30);
  assert.equal(q.year,2003);
  assert.equal(query('#source=constructor&crop=../../x&metric=__proto__',catalog,config).crop,'15');
  const output = csv(pair,{id:'12999',name:'=sum("X")'},'id','edition','credit');
  assert.ok(output.includes("'=sum("));
  assert.ok(output.includes('credit'));
});
test('every configured example is available and the pair shares a harvest', () => {
  for (const spec of config.examples) {
    const {source,crop,a,b,metric} = spec;
    const list = choices(json('data/'+source+'-'+crop+'.json'),catalog[source],metric);
    const pair = selectPair(list,a,b);
    assert.deepEqual(pair.map(p => p.id),[a,b]);
    assert.ok(extent(pair,metric).shared);
  }
});

test('CSV keeps blank quantities, suppressed flags and zero quantities separate', () => {
  const series = new Map([[2017,[2017,null,6,'x','r']],[2018,[2018,0,null,'','F']]]);
  const s = csv([{id:'10',name:'Test',series}], {id:'9',name:'Crop'}, 'ca', '2020', 'source');
  assert.ok(s.includes('"2017","","6","","x","r"'));
  assert.ok(s.includes('"2018","0","","","","F"'));
});
