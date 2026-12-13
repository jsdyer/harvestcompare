import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {area,decode,urlFor,unpack,point,N,dominant,changingSample,compareCells} from '../web/field-model.mjs';
import {bounds,period,windows} from '../web/period-model.mjs';

const json=path=>JSON.parse(readFileSync(new URL('../web/'+path,import.meta.url)));
const place=rows=>({series:new Map(rows.map(r=>[r[0],r]))});
test('annual production and area use matched samples with a pooled yield',()=>{
  const p=place([[2010,10,2],[2011,4,5],[2012,100,null],[2013,null,3],[2014,0,0]]);
  assert.deepEqual(period(p,2010,6),{production:7,area:3.5,yield:2,observed:[2010,2011]});
  assert.equal(period(p,2012,3).yield,null);
  assert.equal(period(place([[2002,0,6]]),2001,2).production,0);
});
test('comparison starts a generation apart when possible and never overlaps',()=>{
  const p=place([[2000,1,1],[2020,1,1],[2025,4,5]]);
  const q=place([[1961,3,10],[2020,2,2],[2026,0,null]]);
  const extent=bounds([p,q]);
  assert.deepEqual(extent,{min:1961,max:2025,lastPair:2020});
  const a=windows(extent);
  assert.equal(a.now,2011);assert.equal(a.then,1986);
  assert.equal(bounds([place([[2000,1,0],[2022,1,1]])]),null);
  for(const years of [-1,1,10,15,30,100,'n']){
    const x=windows(extent,{years,then:2000,now:2000});
    assert.ok(x.then>=1961 && x.then+x.years<=x.now && x.now+x.years<=2026);
  }
});
test('every configured example has cells, consistent bounds, classified years and a valid palette',()=>{
 const info=json('data/fields.json'),config=json('config.json').fields;
 for(const e of config.examples){
   const data=json('data/fields-'+e.id+'.json'),bounds=area(e.lat,e.lon,e.km),frames=[];
   assert.equal(config.widths.includes(e.km),true);
   assert.deepEqual(Object.keys(data).map(Number),info.years);
   for(const y of info.years){
     const row=data[y],grid=unpack(row.grid);
     assert.equal(row.url,urlFor(y,bounds));
     assert.equal(grid.length,N*N);
     const classes=dominant(grid);
     assert.ok(classes.every(([code])=>info.classes[code]));
     if(y>=2011) assert.ok(classes.length>1);
     frames.push(grid);
   }
   const i=changingSample(frames);
   assert.ok(new Set(frames.map(g=>g[i])).size>1);
 }
});
test('national coordinate handling and map alignment reject invalid inputs',()=>{
 const bounds=area(45.44,-76.18,32);
 const center=point(bounds,(N-1)/2,(N-1)/2);
 assert.ok(Math.abs(center[0]-45.44)<.000001 && Math.abs(center[1]+76.18)<.000001);
 assert.throws(()=>area(45,76,8));assert.throws(()=>area(91,-100,20));
 assert.throws(()=>area(NaN,-80,20));assert.throws(()=>unpack('AQE='));
 assert.throws(()=>decode(new ArrayBuffer(70),bounds));
 assert.throws(()=>urlFor('2009/other',bounds));
});

test('match only mapped years across both sampling grids',()=>{
  const a=new Map([[2010,0],[2011,123],[2012,140],[2013,0],[2014,255],[2015,19]]);
  const b=new Map([[2010,0],[2011,134],[2012,140],[2013,131],[2014,255],[2015,19],[2016,101]]);
  assert.deepEqual(compareCells([...b.keys()],a,b),{shared:3,matches:2});
  assert.deepEqual(compareCells([2010,2013,2014,2016],a,b),{shared:0,matches:0});
});
