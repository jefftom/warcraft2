// The lines on the end screen: how each side did as the battle went on.

const NS = 'http://www.w3.org/2000/svg';
const H = 190;
const PAD = { top: 12, right: 12, bottom: 22, left: 46 };
// Lines differ in more than their colour.
const DASHES = ['', '9 4', '2 4', '12 4 2 4', '5 3'];

const svg = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
const html = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** A round number that divides `max` into two to five steps. */
export function niceStep(max) {
  let unit = 1;
  while (unit * 50 <= max) unit *= 10;
  return [1, 2, 5, 10, 20].map((n) => n * unit).find((s) => max / s <= 5);
}

export const short = (n) => (n < 10000 ? n.toLocaleString('en-US') : `${Math.round(n / 100) / 10}K`);

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Draws lines over time into `host`.
 * @param {{ name, color, values: number[] }[]} series one value for each of `times`
 * @param {number[]} times seconds
 */
export function lineChart(host, { series, times, label }) {
  const width = Math.max(260, host.clientWidth || 480);
  const inner = { w: width - PAD.left - PAD.right, h: H - PAD.top - PAD.bottom };
  const end = times.at(-1) || 1;
  const top = Math.max(1, ...series.flatMap((s) => s.values));
  const step = niceStep(top);
  const ceiling = Math.ceil(top / step) * step;
  const X = (t) => PAD.left + (t / end) * inner.w;
  const Y = (v) => PAD.top + inner.h - (v / ceiling) * inner.h;

  const root = svg('svg', { viewBox: `0 0 ${width} ${H}`, width, height: H, role: 'img', tabindex: 0, 'aria-label': label });
  for (let v = 0; v <= ceiling; v += step) {
    root.append(svg('line', { x1: PAD.left, x2: width - PAD.right, y1: Y(v), y2: Y(v), class: 'grid' }));
    root.append(svg('text', { x: PAD.left - 7, y: Y(v) + 4, 'text-anchor': 'end' }, short(v)));
  }
  const minutes = [1, 2, 5, 10, 20, 30, 60].find((m) => end / 60 / m <= 6) || 120;
  for (let m = 0; m * 60 <= end; m += minutes) root.append(svg('text', { x: X(m * 60), y: H - 5, 'text-anchor': 'middle' }, m ? `${m} min` : '0'));

  series.forEach((s, i) => {
    const points = s.values.map((v, k) => `${X(times[k]).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    root.append(svg('polyline', { points, class: 'line', stroke: s.color, 'stroke-dasharray': DASHES[i % DASHES.length] }));
  });

  // The pointer picks a moment, and every side answers.
  const hair = svg('line', { y1: PAD.top, y2: PAD.top + inner.h, class: 'hair', visibility: 'hidden' });
  const dots = series.map((s) => svg('circle', { r: 4.5, fill: s.color, class: 'dot', visibility: 'hidden' }));
  root.append(hair, ...dots);
  const tip = html('div', 'chart-tip');
  tip.hidden = true;

  const legend = html('div', 'chart-legend');
  const key = (i) => {
    const mark = svg('svg', { width: 24, height: 8, 'aria-hidden': 'true' });
    mark.append(svg('line', { x1: 0, x2: 24, y1: 4, y2: 4, class: 'line', stroke: series[i].color, 'stroke-dasharray': DASHES[i % DASHES.length] }));
    return mark;
  };
  series.forEach((s, i) => {
    const item = html('span', '');
    item.append(key(i), s.name);
    legend.append(item);
  });

  let at = -1;
  const show = (k) => {
    at = k;
    const off = k < 0;
    tip.hidden = off;
    for (const e of [hair, ...dots]) e.setAttribute('visibility', off ? 'hidden' : 'visible');
    if (off) return;
    const x = X(times[k]);
    hair.setAttribute('x1', x);
    hair.setAttribute('x2', x);
    dots.forEach((d, i) => {
      d.setAttribute('cx', x);
      d.setAttribute('cy', Y(series[i].values[k]));
    });
    tip.replaceChildren(html('div', 'chart-time', clock(times[k])));
    series.forEach((s, i) => {
      const row = html('div', 'chart-row');
      row.append(key(i), html('b', '', short(s.values[k])), html('span', '', s.name));
      tip.append(row);
    });
    const wide = tip.offsetWidth;
    tip.style.left = `${x + 14 + wide > width ? Math.max(0, x - 14 - wide) : x + 14}px`;
  };
  const nearest = (e) => {
    const box = root.getBoundingClientRect();
    const t = (((e.clientX - box.left) / box.width) * width - PAD.left) / inner.w * end;
    let best = 0;
    for (let k = 1; k < times.length; k++) if (Math.abs(times[k] - t) < Math.abs(times[best] - t)) best = k;
    show(best);
  };
  root.addEventListener('pointermove', nearest);
  root.addEventListener('pointerdown', nearest);
  root.addEventListener('pointerleave', () => show(-1));
  root.addEventListener('blur', () => show(-1));
  root.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    show(Math.max(0, Math.min(times.length - 1, at < 0 ? times.length - 1 : at + move)));
  });

  const plot = html('div', 'chart-plot');
  plot.append(root, tip);
  host.replaceChildren(legend, plot);
}
