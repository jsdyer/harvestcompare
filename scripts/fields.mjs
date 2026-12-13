// Add newly published image years to the offline field examples. Reuse previously
// validated layers by exact request URL. Never mix coordinates across years.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {area,directory,decode,urlFor,unpack,dominant} from '../web/field-model.mjs';

const web=resolve(dirname(fileURLToPath(import.meta.url)),'../web'), output=resolve(process.argv[2]||join(web,'data'));
const read=async f=>JSON.parse(await readFile(join(web,f),'utf8'));
const save=(f,data)=>writeFile(join(output,f),JSON.stringify(data)+'\n');
const config=(await read('config.json')).fields;
const get=async url=>(await promisify(execFile)('curl',['-fsSL','--proto','=https','--max-time','35','--retry','2',url],{encoding:'buffer',maxBuffer:3e6})).stdout;
const info=JSON.parse(await get('https://open.canada.ca/data/api/3/action/package_show?id=ba2645d5-4458-414d-b196-6303ac06c1c9')).result;
const legend=info.resources.find(r=>r.url.endsWith('aci_crop_classifications_iac_classifications_des_cultures.csv'))?.url;
if(info.license_title!=='Open Government Licence - Canada'||!legend?.startsWith('https://agriculture.canada.ca/')) throw Error('Review source and licence');
const classes={0:['No coverage','#dddddb'],255:['No coverage','#dddddb']};
const rows=(await get(legend)).toString('latin1').trim().split(/\r?\n/);
if(!rows.shift().startsWith('Code,Red,Green,Blue,RGB HEX,Label,'))throw Error('Check legend');
for(const row of rows){
 const m=row.match(/^(\d+),\d+,\d+,\d+,([a-fA-F\d]{6}),(?:"([^"]+)"|([^,]+)),/);
 if(!m)throw Error('Check legend row '+row);
 classes[m[1]]=[(m[3]||m[4]).trim(),'#'+m[2]];
}
const years=JSON.parse(await get(directory+'?f=json')).services.filter(s=>s.type==='ImageServer' && /^annual_crop_inventory\/20\d\d$/.test(s.name)).map(s=>Number(s.name.slice(-4))).sort((a,b)=>a-b);
if(years[0]!==2009||years.at(-1)<2025||years.some((y,i)=>y!==2009+i))throw Error('Review map coverage');
await mkdir(output,{recursive:true});
function pack(grid) {
 const bytes=[];
 for(let i=0;i<grid.length;){
   let n=1;
   while(n<255 && grid[i+n]===grid[i])n++;
   bytes.push(n,grid[i]);i+=n;
 }
 return Buffer.from(bytes).toString('base64');
}
for(const spec of config.examples){
 if(!/^[a-z-]+$/.test(spec.id))throw Error('Check example slug');
 const bounds=area(spec.lat,spec.lon,spec.km),file='fields-'+spec.id+'.json',layers={};
 const previous=await read('data/'+file).catch(e=>{if(e.code!=='ENOENT')throw e;return {}});
 if(Object.keys(previous).some(y=>!years.includes(+y)))throw Error('Lost map year');
 let cursor=0;
 async function collect(){
  while(cursor<years.length){
   const y=years[cursor++],url=urlFor(y,bounds);
   if(previous[y]?.url===url && !process.env.RECHECK_FIELDS) layers[y]=previous[y];
   else {
    console.log(spec.id,y);
    const raw=await get(url);
    const grid=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),bounds);
    layers[y]={url,grid:pack(grid),captured:new Date().toISOString().slice(0,10)};
   }
   const counts=dominant(unpack(layers[y].grid));
   if(counts.some(([k])=>!classes[k]) || (y>=2011 && counts.length<2))throw Error('Review '+spec.id+' '+y+' '+JSON.stringify(counts));
  }
 }
 await Promise.all([collect(),collect(),collect()]);
 await save(file,layers);
}
await save('fields.json',{years,legend,classes,checked:new Date().toISOString().slice(0,10)});
