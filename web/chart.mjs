import {chartData, value} from './model.mjs';

const ink = '#fff6d8', colours = ['#ffd26c', '#7dedcf'];
const compact = new Intl.NumberFormat('en-CA', {notation:'compact', maximumSignificantDigits:3});
function svg(parent, type, attributes, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', type);
  for (const [key, entry] of Object.entries(attributes)) node.setAttribute(key, entry);
  if (text != null) node.textContent = text;
  parent.append(node);
  return node;
}
function mark(parent, i, x, y, radius) {
  const style = {fill:colours[i], stroke:'#34172b', 'stroke-width':1.8};
  if (i === 0) svg(parent, 'circle', {cx:x, cy:y, r:radius, ...style});
  else svg(parent, 'rect', {x:x-radius, y:y-radius, width:radius*2, height:radius*2, ...style});
}

export function chart(element, pair, metric, first, last) {
  const width = Math.max(230, element.clientWidth), height = element.clientHeight;
  element.replaceChildren();
  element.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  const {lines, max} = chartData(pair, metric, first, last);
  const left = 54, right = width - 19, bottom = height - 31, top = 14;
  const x = y => first === last ? (left + right) / 2 : left + (y - first) * (right - left) / (last - first);
  const y = n => bottom - (bottom - top) * n / max;
  const text = {fill:ink, 'font-size':12};
  for (let i = 0; i <= 4; i++) {
    const tick = i * max / 4, h = y(tick);
    svg(element, 'line', {x1:left, x2:right, y1:h, y2:h, stroke:'#70465e'});
    svg(element, 'text', {x:left - 7, y:h+4, 'text-anchor':'end', ...text}, compact.format(tick));
  }
  const intervals = Math.min(Math.floor((right-left)/61), last-first);
  for (let i = 0; i <= intervals; i++) {
    const year = intervals ? first + Math.round(i * (last-first)/intervals) : first;
    svg(element,'text',{x:x(year), y:bottom+23, 'text-anchor':'middle', ...text},year);
  }
  for (const [i, runs] of lines.entries()) {
    for (const run of runs) {
      const points = run.map(([year,n]) => [x(year), y(n)]);
      svg(element,'polyline',{points:points.map(p=>p.join(',')).join(' '), stroke:colours[i], fill:'none',
        'stroke-width':2.7, 'stroke-linejoin':'round', 'stroke-linecap':'round', 'stroke-dasharray':i ? '6 5':'none'});
      if (run.length === 1 || last-first <= 12) {
        for (const [cx,cy] of points) mark(element,i,cx,cy,3.8);
      }
    }
  }
  const focus = svg(element,'g',{});
  return {
    point(clientX) {
      const fraction = (clientX - element.getBoundingClientRect().left - left) / (right-left);
      return Math.min(last,Math.max(first,Math.round(first + fraction * (last-first))));
    },
    select(year) {
      focus.replaceChildren();
      const cx = x(year);
      svg(focus,'line',{x1:cx,x2:cx,y1:top-6,y2:bottom,stroke:ink,'stroke-dasharray':'2 3'});
      for (const [i,p] of pair.entries()) {
        const n = value(p.series.get(year),metric);
        if (n != null) mark(focus,i,cx,y(n),6);
      }
    }
  };
}
