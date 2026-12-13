import {value} from './model.mjs';

// Restrict all three metrics to the same set of valid observations per place.
export function period(place, start, years) {
  let tonnes=0, hectares=0;
  const observed=[];
  for(let y=start; y<start+years; y++){
    const row=place.series.get(y);
    if(value(row,'yield')==null) continue;
    tonnes+=row[1];
    hectares+=row[2];
    observed.push(y);
  }
  const n=observed.length;
  return {observed, production:n?tonnes/n:null, area:n?hectares/n:null, yield:n?tonnes/hectares:null};
}

export function bounds(pair) {
  const all = pair.map(p=>[...p.series.values()].filter(row=>value(row,'yield')!=null).map(row=>row[0]));
  const common=all[0].filter(y=>all.every(years=>years.includes(y)));
  const annual=all.flat();
  if (new Set(annual).size<2) return null;
  return {min:Math.min(...annual),max:Math.max(...annual),lastPair:common.at(-1)};
}

// Both windows must fit without overlap. Preserve valid choices when switching crops.
export function windows({min,max,lastPair}, request={}) {
  const limit=Math.floor((max-min+1)/2);
  const duration=Number(request.years);
  const years=Number.isInteger(duration)&&duration>0&&duration<=limit ? duration : Math.min(10,limit);
  const final=max-years+1;
  const valid=(x,lo,hi)=>Number.isInteger(+x)&&+x>=lo&&+x<=hi;
  const then=valid(request.then,min,final-years)?Number(request.then):null;
  const last=lastPair>=min+2*years-1?lastPair:max;
  const now=valid(request.now,(then??min)+years,final)?Number(request.now):Math.max(last-years+1,(then??min)+years);
  return {years,then:then??Math.max(min, now-Math.max(25,years)),now,limit,final};
}
