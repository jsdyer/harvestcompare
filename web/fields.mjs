import {area, point, N, decode, urlFor, unpack, dominant, changingSample, known, compareCells} from './field-model.mjs';
const $=id=>document.getElementById(id);
const provinces={10:'NL',11:'PE',12:'NS',13:'NB',24:'QC',35:'ON',46:'MB',47:'SK',48:'AB',59:'BC',60:'YT',61:'NT',62:'NU'};
const clamp=n=>Math.min(N-1,Math.max(0,n));
function element(tag,text){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  return el;
}
function button(text,fn){
  const el=element('button',text);
  el.type='button';
  el.onclick=fn;
  return el;
}
async function get(url,signal,binary=false) {
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',
    signal:AbortSignal.any([signal,AbortSignal.timeout(22000)])});
  if(!response.ok) throw Error('No map response');
  return binary?response.arrayBuffer():response.json();
}
export function fields(config,share){
  const canvas=$('grid'),ctx=canvas.getContext('2d',{alpha:false});
  const cache=new Map();
  let pinned, cycle, region, frames, bounds, years, legend, mapYear, marker, timer, placeRequest;
  const label=code=>legend[code]?.[0]??('Unlisted class '+code);
  const color=code=>legend[code]?.[1]??'#999999';
  const status=text=>$('field-status').textContent=text;
  function stop(){
    clearInterval(timer);timer=null;
    $('play').textContent='Play';$('play').setAttribute('aria-label','Play years');
  }
  function save(){
    // Keep custom locations private, including on accidental link shares.
    const shareable=region.id&&(!pinned||pinned.region.id);
    const pair=pinned?{pinArea:pinned.region.id,pinCell:pinned.cell}:{};
    const url=share(shareable ? {area:region.id,cell:marker,mapYear,...pair} : {});
    const link=$('map-link');
    link.hidden=!shareable;
    link.textContent=pinned?'Link to both spots':'Link to this spot';
    if(shareable&&url)link.href=url;
    else link.removeAttribute('href');
  }
  function swatch(code){
    const dot=element('i');dot.className='tile';
    dot.style.backgroundColor=color(code);return dot;
  }
  const validCell=value=>/^\d{1,5}$/.test(value)&&+value<N*N;
  function snapshot(region,cell,bounds,frames){
    const codes=new Map(years.map(y=>[y,frames.get(y)?.grid[cell]]));
    const [lat,lon]=point(bounds,cell%N,Math.floor(cell/N));
    return {region,cell,bounds,codes,lat,lon};
  }
  $('pin').onclick=()=>{stop();pinned=snapshot(region,marker,bounds,frames);inspect();};
  $('unpin').onclick=()=>{pinned=null;inspect();$('pin').focus();};
  function compare(history){
    history.classList.toggle('paired',!!pinned);
    $('unpin').hidden=$('pair-head').hidden=!pinned;
    $('pin').textContent=pinned?'Move pin here':'Pin this spot to compare';
    $('fixed').hidden=true;
    $('pinned').textContent='';
    if(!pinned)return;
    const {cell,region:other,lat,lon}=pinned;
    const same=region.lat===other.lat&&region.lon===other.lon&&region.km===other.km;
    if(same){
      $('fixed').hidden=false;
      $('fixed').style.left=(cell%N+.5)/N*100+'%';
      $('fixed').style.top=(Math.floor(cell/N)+.5)/N*100+'%';
    }
    const {shared,matches}=compareCells(years,snapshot(region,marker,bounds,frames).codes,pinned.codes);
    const msg=same&&cell===marker?'Choose a second spot on the map, try Find a changing spot or select another area.':
      shared?'Same class in '+matches+' of '+shared+' years mapped at both spots. An equals sign marks a match.':'No years mapped at both spots.';
    $('pinned').textContent='Pinned · '+other.name+' · '+lat.toFixed(5)+'° N, '+(-lon).toFixed(5)+'° W. '+msg;
  }
  function inspect(){
    const col=marker%N,row=Math.floor(marker/N),[lat,lon]=point(bounds,col,row);
    $('marker').style.left=(col+.5)/N*100+'%';
    $('marker').style.top=(row+.5)/N*100+'%';
    $('position').textContent=lat.toFixed(5)+'° N, '+(-lon).toFixed(5)+'° W';
    const selected=frames.get(mapYear);
    $('classification').textContent=mapYear+' · '+(selected?label(selected.grid[marker]):'No map loaded');
    const history=$('chronology');
    history.replaceChildren();compare(history);
    const identified=[];
    for(const y of years){
      const f=frames.get(y),code=f?.grid[marker];
      const item=button('',()=>{stop();draw(y)});
      item.disabled=!f;
      item.dataset.year=y;
      item.setAttribute('aria-pressed',String(y===mapYear));
      if(known(code))identified.push(code);
      item.append(element('b',y));
      if(pinned){
        const ref=pinned.codes.get(y);
        for(const value of [ref,code]){
          const cell=element('span');
          cell.append(swatch(value),value==null?'Unavailable':label(value));
          item.append(cell);
        }
        item.classList.toggle('match',known(ref)&&ref===code);
        item.setAttribute('aria-label',y+' · Pinned '+(ref==null?'unavailable':label(ref))+' · Selected '+(f?label(code):'unavailable'));
      }else item.append(swatch(code),element('span',f?label(code):'Unavailable'));
      history.append(item);
    }
    $('observed').textContent=identified.length?
      identified.length+' years with a mapped class · '+new Set(identified).size+' distinct classes':
      'No mapped class at this spot. Choose another cell or search another area.';
    save();
  }
  function draw(y){
    const frame=frames.get(y);
    if(!frame)return;
    mapYear=y;$('map-year').value=y;$('map-date').textContent=y;
    const img=ctx.createImageData(N,N),colors={};
    const classes=$('classes');classes.replaceChildren();
    for(const [k,total] of dominant(frame.grid)){
      const s=color(k),line=element('div');
      colors[k]=[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
      line.append(swatch(k),label(k)+' · '+(100*total/(N*N)).toFixed(1)+'%');
      classes.append(line);
    }
    for(let j=0;j<frame.grid.length;j++){
      const [r,g,b]=colors[frame.grid[j]],i=j*4;
      img.data[i]=r;img.data[i+1]=g;img.data[i+2]=b;img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);
    const a=element('a','Source grid · GeoTIFF');
    a.rel='noreferrer';a.href=urlFor(y,bounds);
    $('capture').replaceChildren(frame.captured?'Saved '+frame.captured+' · ':'Live lookup · ',a);
    inspect();
  }
  function next(){
    const i=years.indexOf(mapYear);
    const y=years.slice(i+1).concat(years).find(y=>frames.has(y));
    if(y)draw(y);
  }
  function paintInitial(spec,data,options){
    region=spec;bounds=area(spec.lat,spec.lon,spec.km);frames=data;
    $('grid-wrap').closest('.panel').hidden=false;
    $('map-place').textContent=spec.name;
    $('map-year').min=years[0];$('map-year').max=years.at(-1);
    $('scale').value=$('zoom').value=spec.km;
    $('regions').value=spec.id||'';
    $('extent').textContent='North up · about '+spec.km+' km across · samples about '+Math.round(spec.km*1000/N)+' m apart';
    marker=spec.id?changingSample([...frames.values()].map(f=>f.grid)):(N/2)*(N+1);
    if(validCell(options.cell))marker=+options.cell;
    const latest=years.findLast(y=>frames.has(y)&&frames.get(y).grid.some(known))??Math.max(...frames.keys());
    draw(frames.has(+options.mapYear)?+options.mapYear:latest);
  }
  async function saved(spec,signal){
    const extent=area(spec.lat,spec.lon,spec.km);
    const records=cache.get(spec.id)??await get('./data/fields-'+spec.id+'.json',signal);
    cache.set(spec.id,records);
    const data=new Map();
    for(const y of years){
      const row=records[y];
      if(row.url!==urlFor(y,extent))throw Error('Check example');
      data.set(y,{grid:unpack(row.grid),captured:row.captured});
    }
    return data;
  }
  async function load(spec,options={}){
    stop();
    cycle?.abort();cycle=new AbortController();
    const {signal}=cycle;
    const data=new Map();
    $('field-results').hidden=true;
    $('found').replaceChildren();
    showSearch(false);
    try{
      const extent=area(spec.lat,spec.lon,spec.km);
      if(spec.id){
        status('Opening saved maps…');
        for(const [y,row] of await saved(spec,signal))data.set(y,row);
        if(options.area){
          const ref=config.examples.find(s=>s.id===options.pinArea);
          const restore=ref&&validCell(options.pinCell);
          const other=restore?(ref===spec?data:await saved(ref,signal)):null;
          if(signal.aborted)return;
          pinned=restore?snapshot(ref,+options.pinCell,area(ref.lat,ref.lon,ref.km),other):null;
        }
        status('Tap a spot to see its history. Use the arrow keys to move one cell at a time.');
      }else{
        const queue=years.slice();
        let done=0;
        function progress(){
          status('Checking '+spec.name+' · '+done+' of '+years.length+' years');
          $('field-status').append(' ',button('Stop',()=>{cycle.abort();status('Map lookup stopped.');$('field-results').hidden=!region}));
        }
        progress();
        async function read(){
          while(queue.length&&!signal.aborted){
            const year=queue.pop();
            try{
              const bytes=await get(urlFor(year,extent),signal,true);
              const grid=decode(bytes,extent);
              data.set(year,{grid});
            }catch{ /* Leave a visible gap in the time series. */ }
            if(!signal.aborted){done++;progress()}
          }
        }
        await Promise.all([read(),read(),read()]);
        if(signal.aborted)return;
        if(!data.size)throw Error('No live response');
        const missing=years.length-data.size;
        status('Live map · '+data.size+' years loaded.'+(missing?' '+missing+' unavailable.':'')+' Custom locations stay out of shared links.');
        if(missing)$('field-status').append(' ', button('Try again',()=>load(spec)));
      }
      if(!signal.aborted)paintInitial(spec,data,options);
    }catch{
      if(signal.aborted)return;
      status('Could not open that area. Try another Canadian location or a saved example.');
      $('field-results').hidden=!region;
    }
  }
  async function lookup(event){
    event.preventDefault();
    const q=$('query').value.trim(),km=+$('scale').value;
    if(!q)return;
    cycle?.abort();stop();placeRequest?.abort();
    $('found').replaceChildren();$('field-results').hidden=!region;
    if(/^[+\d.,\s\-]+$/.test(q)){
      const values=q.split(/\s*,\s*|\s+/).map(Number);
      if(values.length!==2)return status('Enter latitude, longitude. Use a minus sign for west.');
      const [lat,lon]=values;
      try{area(lat,lon,km)}catch{return status('Use latitude 41–84 and longitude −142 to −52 for Canada.')}
      return load({name:lat.toFixed(3)+'° N, '+(-lon).toFixed(3)+'° W',lat,lon,km});
    }
    placeRequest=new AbortController();
    const {signal}=placeRequest;
    status('Searching Canadian place names…');
    try{
      const query=new URLSearchParams({q,num:30});
      const {items}=await get('https://geogratis.gc.ca/services/geoname/en/geonames.json?'+query,signal);
      const matches=items.filter(r=>r.status?.code==='official'&&Number.isFinite(r.latitude)&&Number.isFinite(r.longitude));
      const exact=item=>Number(item.name.toLowerCase()===q.toLowerCase());
      matches.sort((a,b)=>exact(b)-exact(a));
      if(!matches.length)return status('No current match. Try just the place name, or latitude and longitude.');
      status('Choose a location to load crop maps.');
      for(const r of matches){
        const name=r.name+', '+(provinces[r.province?.code]||'Canada');
        const text=name+' · '+r.latitude.toFixed(3)+', '+r.longitude.toFixed(3);
        $('found').append(button(text,()=>load({name,lat:r.latitude,lon:r.longitude,km:+$('scale').value})));
      }
    }catch{if(!signal.aborted)status('Place search unavailable. Enter coordinates or choose a saved area.')}
  }
  $('field-results').hidden=true;
  $('locate').onsubmit=lookup;
  function showSearch(open) {
    $('search-panel').hidden=!open;
    $('open-search').setAttribute('aria-expanded',String(open));
    if(open)$('query').focus();
  }
  $('open-search').onclick=()=>showSearch($('search-panel').hidden);
  for(const spec of config.examples)$('regions').append(new Option(spec.name,spec.id));
  $('regions').onchange=()=>{
    placeRequest?.abort();
    load(config.examples.find(s=>s.id===$('regions').value));
  };
  for(const w of config.widths){
    $('scale').append(new Option(w+' km',w));
    $('zoom').append(new Option(w+' km',w));
  }
  $('map-csv').onclick=()=>{
    const [lat,lon]=point(bounds,marker%N,Math.floor(marker/N)).map(n=>n.toFixed(5));
    const rows=['year,latitude,longitude,approx_width_km,class_code,AAFC_Annual_Crop_Inventory,source'+(pinned?',spot':'')];
    for(const y of years){
      function write(lat,lon,width,code,bounds,spot){
        const name=code==null?'Unavailable':label(code);
        rows.push([y,lat,lon,width,code,'"'+name.replaceAll('"','""')+'"',urlFor(y,bounds),...(pinned?[spot]:[])].join(','));
      }
      if(pinned)write(pinned.lat.toFixed(5),pinned.lon.toFixed(5),pinned.region.km,pinned.codes.get(y),pinned.bounds,'Pinned');
      write(lat,lon,region.km,frames.get(y)?.grid[marker],bounds,'Selected');
    }
    const url=URL.createObjectURL(new Blob([rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    const link=element('a');link.href=url;link.download='annual-crop-inventory.csv';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  $('focus-map').onclick=()=>{
    const [lat,lon]=point(bounds,marker%N,Math.floor(marker/N));
    load({lat,lon,km:+$('zoom').value,name:'Near '+lat.toFixed(3)+'° N, '+(-lon).toFixed(3)+'° W'});
  };
  $('play').onclick=()=>{
    if(timer)return stop();
    next();timer=setInterval(next,1200);
    $('play').textContent='Pause';$('play').setAttribute('aria-label','Pause years');
  };
  $('change-spot').onclick=()=>{
    const grids=[...frames.values()].map(f=>f.grid);
    let best=marker,score=-1;
    for(let k=0;k<500;k++){
      const i=Math.floor(Math.random()*N*N);
      if(i===marker)continue;
      const crops=grids.map(g=>g[i]).filter(c=>c>=122&&c<=199);
      const rating=new Set(crops).size+crops.length/10;
      if(rating>score&&crops.length){score=rating;best=i}
    }
    marker=best;inspect();
  };
  $('map-year').oninput=event=>{
    stop();
    const y=+event.target.value;
    if(!frames.has(y)){
      $('map-year').value=mapYear;
      status('The '+y+' grid is unavailable. Pick a year in the list.');
    }else draw(y);
  };
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect();
    marker=clamp(Math.floor(N*(e.clientX-r.left)/r.width))+N*clamp(Math.floor(N*(e.clientY-r.top)/r.height));
    inspect();
  };
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!delta)return;
    e.preventDefault();
    const step=e.shiftKey?10:1;
    marker=clamp(marker%N+delta[0]*step)+N*clamp(Math.floor(marker/N)+delta[1]*step);
    inspect();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {
    pause(){stop();cycle?.abort();placeRequest?.abort();$('field-results').hidden=!region; if(region)status('Showing '+region.name+'.')},
    async open(options={}){
      try{
        if(!years){
          const meta=await get('./data/fields.json',new AbortController().signal);
          years=meta.years;legend=meta.classes;
          $('legend-source').href=meta.legend;
          $('field-checked').textContent='Inventory list checked '+meta.checked+' · '+years[0]+'–'+years.at(-1)+'.';
        }
        if(!options.area&&region){save();return}
        await load(config.examples.find(e=>e.id===options.area)||config.examples[0],options);
      }catch{status('Unable to open the map index. Reload to try again.')}
    }
  };
}
