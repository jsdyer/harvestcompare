import {period, bounds, windows} from './period-model.mjs';
import {units,relative} from './model.mjs';

const $=id=>document.getElementById(id);
function make(tag,text){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  return el;
}
const label=(start,length)=>length===1?String(start):start+'–'+(start+length-1);
function options(id,first,last,select,title){
  const items=[];
  for(let y=first;y<=last;y++)items.push(new Option(title(y),y));
  $(id).replaceChildren(...items);
  $(id).value=select;
}
function percent(now,then){
  const n=relative(now,then);
  if(n===null)return '—';
  return new Intl.NumberFormat('en-CA',{signDisplay:'exceptZero', maximumFractionDigits:1}).format(n)+'%';
}
export function generations({pair,display,format,crop,preset,share}){
  const extent=bounds(pair);
  const box=$('gen-cards');
  for(const id of ['eras','shortcuts','gen-cards','gen-link','gen-csv'])$(id).hidden=!extent;
  if(!extent){
    $('gen-range').textContent='Choose a crop and place with at least two years reporting both production and harvested area.';
    share({});
    return;
  }
  const {min,max}=extent;
  let wanted=windows(extent,preset);
  function render(request){
    wanted=windows(extent,request);
    const {then,now,years,limit,final}=wanted;
    const dates=[then,now].map(y=>label(y,years));
    $('gen-range').textContent=crop.name+' · '+min+'–'+max+' · Periods start '+(now-then)+' years apart.';
    options('duration',1,limit,years,String);
    options('then',min,final-years,then,y=>label(y,years));
    options('now',then+years,final,now,y=>label(y,years));
    $('generation').disabled=years>25||final<min+25;
    $('generation').onclick=()=>render({years,now:Math.max(min+25,now),then:Math.max(min,now-25)});
    $('bookends').onclick=()=>render({years,then:min,now:final});
    $('duration').onchange=()=>render({years:+$('duration').value,now:now+years-+$('duration').value,then});
    $('then').onchange=()=>render({then:+$('then').value,years,now});
    $('now').onchange=()=>render({then,years,now:+$('now').value});
    const values=pair.map(p=>[period(p,then,years),period(p,now,years)]);
    box.replaceChildren();
    for(const [i,p] of pair.entries()){
      const card=make('article'),rows=values[i];
      card.append(make('h3',display(p)));
      const counts=rows.map((r,j)=>dates[j]+' · '+r.observed.length+'/'+years+' years');
      card.append(make('small',counts.join('    /    ')));
      for(const metric of ['yield','area','production']){
        const cap=Math.max(...values.flat().map(v=>v[metric]??0));
        const title=make('div',units[metric][0]);
        title.className='metric-name';
        title.append(make('strong',percent(rows[1][metric],rows[0][metric])));
        card.append(title);
        for(const [i,rec] of rows.entries()){
          const n=rec[metric];
          const line=make('div'), bar=make('i');
          line.className='period-line';
          const mark=make('span',dates[i]);
          mark.className=i?'later':'earlier';
          line.append(mark,make('strong',n==null?'No record':format(n,metric)+' '+units[metric][2]));
          bar.style.width=(cap===0?0:100*(n??0)/cap)+'%';
          line.append(bar);
          card.append(line);
        }
      }
      if(rows.some(r=>r.observed.length!==years)){
        card.append(make('p','Partial coverage. Check the years below before comparing these figures.'));
      }
      const detail=make('details');
      detail.append(make('summary','Years used in the averages'));
      for(const [i,r] of rows.entries()) detail.append(make('p',dates[i]+' · '+(r.observed.join(', ')||'None')));
      card.append(detail);box.append(card);
    }
    $('gen-link').href=share({then,now,years});
  }
  render(wanted);
}
