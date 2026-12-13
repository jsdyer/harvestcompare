// Annual Crop Inventory values are class codes, including built-up areas and water.
export const directory = 'https://agriculture.canada.ca/imagery-images/rest/services/annual_crop_inventory';
export const N = 256;
const earth = 6378137, degree = Math.PI / 180;
export function area(lat, lon, km) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 41 || lat > 84 || lon < -142 || lon > -52 ||
      !Number.isFinite(km) || km<1 || km>128) throw Error('Use coordinates in the Canadian map extent.');
  const x = earth * lon * degree, y = earth * Math.asinh(Math.tan(lat * degree));
  const half = 500 * km / Math.cos(lat * degree);
  return [x-half,y-half,x+half,y+half].map(v=>Number(v.toFixed(2)));
}
export function point([w,s,e,n], col, row) {
  const y = n - (row+.5)*(n-s)/N, x = w + (col+.5)*(e-w)/N;
  return [Math.atan(Math.sinh(y/earth))/degree, x/earth/degree];
}
export function urlFor(year,bbox) {
  if (!/^20\d\d$/.test(year)) throw Error('Invalid year');
  const args = new URLSearchParams({bbox:bbox.join(','),bboxSR:3857,size:N+','+N,imageSR:3857,format:'tiff',
    compression:'None',interpolation:'RSP_NearestNeighbor',renderingRule:'{"rasterFunction":"None"}',f:'image'});
  return directory+'/'+year+'/ImageServer/exportImage?'+args;
}
// Read only the requested 8-bit tiled GeoTIFF. ArcGIS encodes empty tiles with
// zero offsets. A mismatched extent must never appear in the same history.
export function decode(buffer,bounds) {
  const d = new DataView(buffer);
  const u16 = pos=>d.getUint16(pos,true), u32 = pos=>d.getUint32(pos,true);
  const fail = ()=>{throw Error('Unexpected inventory raster')};
  if (d.byteLength>2e6 || u32(0)!==0x002a4949) fail();
  const tags = new Map(), at=u32(4);
  if (u16(at)>100) fail();
  for (let i=0;i<u16(at);i++) {
    const p=at+2+i*12;
    tags.set(u16(p),p);
  }
  function tag(id,i=0) {
    const p=tags.get(id);
    if (!p) fail();
    const type=u16(p+2), len={3:2,4:4,12:8}[type], count=u32(p+4);
    if (!len || i>=count) fail();
    const off=(count*len<=4 ? p+8 : u32(p+8))+i*len;
    return len===2?u16(off):len===4?u32(off):d.getFloat64(off,true);
  }
  const side=tag(322);
  if (tag(256)!==N || tag(257)!==N || tag(258)!==8 || tag(259)!==1 || tag(277)!==1 ||
      tag(323)!==side || side<16 || side>N || N%side) fail();
  const [w,s,e,n]=bounds;
  if (![tag(33922,3)-w,tag(33922,4)-n,tag(33550)*N-(e-w),tag(33550,1)*N-(n-s)].every(v=>Math.abs(v)<0.1)) fail();
  const grid = new Uint8Array(N*N);
  for (let i=0;i<(N/side)**2;i++) {
    const offset=tag(324,i), size=tag(325,i);
    if (offset===0 && size===0) continue;
    if (!offset || size!==side*side || offset+size>d.byteLength) fail();
    const left=(i%(N/side))*side, top=Math.floor(i/(N/side))*side;
    for (let y=0;y<side;y++) grid.set(new Uint8Array(buffer,offset+y*side,side), (top+y)*N+left);
  }
  return grid;
}
export function unpack(str) {
  const encoded=atob(str),grid=new Uint8Array(N*N);
  let cursor=0;
  for(let i=0;i<encoded.length;i+=2) {
    const count=encoded.charCodeAt(i);
    if (!count || i+1>=encoded.length || cursor+count>grid.length) throw Error('Invalid run');
    grid.fill(encoded.charCodeAt(i+1),cursor,cursor+count);
    cursor+=count;
  }
  if(cursor!==grid.length) throw Error('Incomplete example');
  return grid;
}
export function dominant(grid) {
  const tally=new Map();
  for(const v of grid) tally.set(v,(tally.get(v)||0)+1);
  return [...tally].sort((a,b)=>b[1]-a[1]);
}
export const known = code => code!=null && code!==0 && code!==255;
export function changingSample(frames) {
  let best=-1, index=(N/2)*(N+1);
  // Favour changes across the interior of a mapped field over noisy edges.
  for(let row=2;row<N-2;row+=2)for(let col=2;col<N-2;col+=2){
    const i=row*N+col;
    const codes=frames.map(g=>g[i]).filter(c=>c>=122 && c<=199);
    if(!codes.length)continue;
    const stable=frames.filter(g=>g[i]>=122&&g[i]<=199&&g[i]===g[i-1]&&g[i]===g[i+1]&&g[i]===g[i-N]&&g[i]===g[i+N]);
    const score = new Set(stable.map(g=>g[i])).size + stable.length*.7 + codes.length*.12 - Math.hypot(col-N/2,row-N/2)/45;
    if(score>best){best=score;index=i}
  }
  return index;
}

// A year without both classifications is absent from the denominator.
export function compareCells(years, here, reference){
  let shared=0, matches=0;
  for(const year of years){
    const a=here.get(year),b=reference.get(year);
    if(!known(a)||!known(b))continue;
    shared++;
    if(a===b)matches++;
  }
  return {shared,matches};
}
