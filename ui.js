// ui.js – delat tillstånd och hjälpfunktioner för app.js och views/*.js. Rendering bara via el()/svg() (Trusted Types).
import { W, CURRENCIES, yearOf, monthOf, HAUL, fitFor, minDist } from './sim.js';
import { loadSettings } from './store.js';

export const S = {
  g: null,            // spelet som spelas (null = startskärmen)
  fold: new Set(),    // utfällda kort (id), bara under sessionen
  slot: 0,            // sparplatsen för spelet
  set: loadSettings(),
  view: 'map',        // flik: map, routes, fleet, company, settings
  hub: null,          // flygplatsen som visas i Karta (bas)
  mapMode: 'map',     // Karta eller Lista
  sheet: null,        // öppet lager: {kind, ...} (se nav.js)
  sheet2: null,       // lager ovanpå lagret (t.ex. bekräftelse)
  wiz: null,          // Nytt spel: guiden (ett lager på startskärmen)
  report: null,       // rapporten efter spelad period (ett lager)
  busy: false,
};

/* ---------- DOM ---------- */
export function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'text') n.textContent = v;
    else if (k === 'class') n.className = v;
    else if (k === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) n.value = v;
    else if (/^(on|style$|href$|src$|srcset$|action$|formaction$|xlink:href$)/i.test(k)) throw new Error('el: unsafe attribute ' + k);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c);
  return n;
}
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (/^(on|style$|href$|xlink:href$)/i.test(k)) throw new Error('svg: unsafe attribute ' + k);
    if (k === 'text') n.textContent = v; else if (k === 'class') n.setAttribute('class', v); else n.setAttribute(k, String(v));
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c);
  return n;
}
export const btn = (text, act, props = {}) => el('button', { type: 'button', 'data-act': act, ...props, text });

/* ---------- Tal, pengar och datum ---------- */
const nf = new Map();
const fmt = (o) => { const k = JSON.stringify(o); let f = nf.get(k); if (!f) nf.set(k, (f = new Intl.NumberFormat('sv-SE', o))); return f; };
export const cur = () => (S.g ? S.g.cur : 'SEK');
export const rate = () => CURRENCIES[cur()] || 1;
// Belopp i USD (2020) visas i vald valuta: 1,2 mn kr, 340 tn kr, 12 mdr kr.
export function money(usd, opt = {}) {
  let v = usd * rate(); if (Math.abs(v) < 0.5) v = 0;
  const a = Math.abs(v), c = cur();
  const sym = { SEK: 'kr', NOK: 'kr', DKK: 'kr', EUR: '€', USD: '$', GBP: '£', JPY: '¥', AUD: 'A$', CAD: 'C$', CHF: 'CHF' }[c];
  const en = !!(self.I18N && self.I18N.lang && self.I18N.lang() === 'en');
  const U = en ? [' bn', ' m', 'k'] : [' mdr', ' mn', ' tn'];
  let s;
  if (a >= 1e9) s = fmt({ maximumFractionDigits: a >= 1e11 ? 0 : 1 }).format(v / 1e9) + U[0];
  else if (a >= 1e6) s = fmt({ maximumFractionDigits: a >= 1e8 ? 0 : 1 }).format(v / 1e6) + U[1];
  else if (a >= 1e4 && !opt.exact) s = fmt({ maximumFractionDigits: 0 }).format(v / 1e3) + U[2];
  else s = fmt({ maximumFractionDigits: 0 }).format(v);
  if (opt.sign && v > 0) s = '+' + s;
  return s + ' ' + sym;
}
// Pris per biljett (hela kronor/euro).
export const fare = (usd) => money(usd, { exact: true });
export const toCur = (usd) => Math.round(usd * rate());
export const fromCur = (v) => v / rate();
export const int = (n) => fmt({ maximumFractionDigits: 0 }).format(n);
export const pct = (x, d = 0) => fmt({ maximumFractionDigits: d, minimumFractionDigits: d }).format(x * 100) + ' %';
export const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
export const monthName = (m) => MONTHS[monthOf(m)] + ' ' + yearOf(m);
export const shortMonth = (m) => MONTHS[monthOf(m)].slice(0, 3) + ' ' + yearOf(m);

/* ---------- Spelets data ---------- */
export const me = () => S.g.al[S.g.me];
export const ap = (id) => W.airports[id];
export const apName = (id) => { const a = W.airports[id]; return a ? a.name : id; };
// Engelska namn på städer som heter något annat på svenska (buggrättning 2026-12-22: "London – Rom" på engelska)
export const CITY_EN = { 'Göteborg': 'Gothenburg', 'Köpenhamn': 'Copenhagen', 'Helsingfors': 'Helsinki', 'Tammerfors': 'Tampere', 'München': 'Munich', 'Köln': 'Cologne', 'Bryssel': 'Brussels',
  'Genève': 'Geneva', 'Wien': 'Vienna', 'Teneriffa': 'Tenerife', 'Lissabon': 'Lisbon', 'Rom': 'Rome', 'Milano': 'Milan', 'Neapel': 'Naples', 'Venedig': 'Venice', 'Aten': 'Athens',
  'Rhodos': 'Rhodes', 'Warszawa': 'Warsaw', 'Prag': 'Prague', 'Moskva': 'Moscow', 'S:t Petersburg': 'St Petersburg', 'Havanna': 'Havana', 'Kairo': 'Cairo', 'Kapstaden': 'Cape Town',
  'Addis Abeba': 'Addis Ababa', 'Teheran': 'Tehran', 'Peking': 'Beijing', 'Hongkong': 'Hong Kong', 'Ho Chi Minh-staden': 'Ho Chi Minh City', 'Sotji': 'Sochi' };
export const cityName = (id) => { const n = W.cities[id] ? W.cities[id].name : id; return self.I18N && self.I18N.lang && self.I18N.lang() === 'en' ? CITY_EN[n] || n : n; };
export const country = (cc) => (W.countries[cc] ? W.countries[cc][self.I18N && self.I18N.lang && self.I18N.lang() === 'en' ? 'en' : 'sv'] : cc);
export const typeName = (tid) => { const t = W.types[tid]; return (S.g && S.g.al.P.tn && S.g.al.P.tn[tid]) || (t ? t.name : tid); };
export const routeName = (r) => apName(r.a) + ' – ' + apName(r.b);

/* ---------- Meddelande överst (toast) ---------- */
let toastTimer = 0;
// Toasten läggs i den översta öppna dialogen (annars döljs den bakom arket) och flyttas tillbaka när den stängs.
let snack = null;
export function toast(text, action, fn) {
  const t = snack = snack || document.getElementById('snackbar');
  if (!t) return;
  const dlgs = [...document.querySelectorAll('dialog[open]')], top = dlgs[dlgs.length - 1] || document.body;
  if (t.parentNode !== top) top.append(t);
  t.replaceChildren(el('span', { text }));
  if (action) { const b = el('button', { type: 'button', text: action }); b.addEventListener('click', () => { hideToast(); fn(); }); t.append(b); }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 8000 : 3500);
}
export function hideToast() { const t = snack || document.getElementById('snackbar'); if (!t) return; t.hidden = true; if (t.parentNode !== document.body) document.body.append(t); }

/* ---------- Byggstenar ---------- */
export const card = (cls, ...kids) => el('section', { class: 'card' + (cls ? ' ' + cls : '') }, ...kids);
// Ihopfällt kort: rubriken blir en knapp med en sammanfattning (etikett och värde). Ihopfällt syns bara rubriken
// och barn med klassen keep; utfällt allt. fold('id', card(...), ['Resultat', '+2 mn', 'pos']).
export function fold(id, c, sum) {
  if (!c) return c;
  const open = S.fold.has(id), h = c.querySelector(':scope > h2');
  if (!h) return c;
  const t = el('span', { class: 'fold-t', text: h.textContent }); if (h.hasAttribute('data-no-tr')) t.setAttribute('data-no-tr', '');
  const head = el('button', { type: 'button', class: 'fold-h', 'data-act': 'fold', 'data-k': id, 'aria-expanded': String(open) }, t,
    sum ? el('span', { class: 'fold-s' }, sum[0] ? el('span', { text: sum[0] }) : null, el('b', { class: sum[2] || '', text: sum[1] })) : null,
    el('span', { class: 'fold-c', 'aria-hidden': 'true' }));
  h.replaceWith(el('h2', { class: 'fold-h2' }, head));
  c.classList.add('fold'); if (open) c.classList.add('open');
  return c;
}
// Fällbar del i ett lager (förenkling 2026-12-22): samma knapp som fold(), öppen/stängd sparas i S.fold och klarar omritning.
// defOpen: öppen tills man fäller ihop den. sum = [etikett, värde, klass] som i fold().
export function sfold(id, title, kids, sum, defOpen = false) {
  const open = defOpen ? !S.fold.has(id) : S.fold.has(id);
  return el('div', { class: 'fold sfold' + (open ? ' open' : '') },
    el('button', { type: 'button', class: 'fold-h', 'data-act': 'fold', 'data-k': id, 'aria-expanded': String(open) }, el('span', { class: 'fold-t', text: title }),
      sum ? el('span', { class: 'fold-s' }, sum[0] ? el('span', { text: sum[0] }) : null, el('b', { class: sum[2] || '', text: sum[1] })) : null,
      el('span', { class: 'fold-c', 'aria-hidden': 'true' })),
    open ? el('div', { class: 'sfold-in' }, ...kids.flat().filter(Boolean)) : null);
}
export const kv = (k, v, cls) => el('div', { class: 'kv' + (cls ? ' ' + cls : '') }, el('span', { text: k }), el('b', { text: v }));
export const stat = (n, label, cls) => el('div', { class: 'stat' + (cls ? ' ' + cls : '') }, el('b', { class: 'stat-n', text: n }), el('span', { text: label }));
export const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
// Reglage med −/+ (håll in för att fortsätta) och markeringar under. Handlingen <act>_set(v, t) sätter värdet och ger texten;
// medan man drar visas bara texten, vyn ritas om när man släpper. marks: [[värde, text], …].
export function slider({ label, act, value, min, max, step = 1, text, marks = [], data = {} }) {
  const pos = (v) => ((Math.max(min, Math.min(max, v)) - min) / (max - min) * 100).toFixed(1) + '%';
  const d = Object.fromEntries(Object.entries(data).map(([k, v]) => ['data-' + k, v]));
  return el('div', { class: 'slider' },
    el('div', { class: 'sl-head' }, el('span', { class: 'st-label', text: label }), el('b', { class: 'sl-val', text })),
    el('div', { class: 'sl-row' }, btn('−', act, { class: 'icon-btn', 'data-d': -1, 'aria-label': 'Minska', ...d }),
      el('input', { type: 'range', min, max, step, value: Math.max(min, Math.min(max, value)), 'data-live': 'slide', 'data-on': 'slidedone', 'data-set': act + '_set', 'aria-label': label, ...d }),
      btn('+', act, { class: 'icon-btn', 'data-d': 1, 'aria-label': 'Öka', ...d })),
    marks.length ? el('div', { class: 'sl-marks', 'aria-hidden': 'true' }, marks.map(([v, t]) => { const m = el('span', { text: t }); m.style.left = pos(v); return m; })) : null);
}
// Prisnivå mot referenspriset: lågt, medel eller högt.
export const priceZone = (ratio) => (ratio < 0.85 ? 'lågt' : ratio > 1.15 ? 'högt' : 'medel');
export function seg(name, options, value) {
  // ett val, inte en ny sida: ingen sidledsglidning från motion.js (utom Karta/Lista)
  return el('div', { class: 'segs segmented', role: 'radiogroup', 'data-m3': name === 'mapmode' ? null : 'none' }, options.map(([v, label]) => el('button', { type: 'button', class: 'seg' + (v === value ? ' on' : ''), 'data-act': 'seg', 'data-name': name, 'data-v': v, 'aria-pressed': v === value ? 'true' : 'false', text: label })));
}
// Bolagets märke: färgad ring eller ruta med en enkel symbol.
export function logo(al, size = 28) {
  const s = svg('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'logo', 'aria-hidden': 'true' });
  s.append(al.logo && al.logo.shape === 'square' ? svg('rect', { x: 1, y: 1, width: 22, height: 22, rx: 5, fill: al.color }) : svg('circle', { cx: 12, cy: 12, r: 11, fill: al.color }));
  const SYM = { star: 'M12 4l2.2 5 5.3.4-4 3.4 1.3 5.2L12 15.2 7.2 18l1.3-5.2-4-3.4 5.3-.4z', wave: 'M4 14c3-4 5 2 8-2s5 2 8-2v4c-3 4-5-2-8 2s-5-2-8 2z',
    bird: 'M3 12c4-1 6-4 9-4 2 0 3 1 4 2l5-1-3 3c-1 4-5 6-9 5l2-3c-3 0-6-1-8-2z', arrow: 'M4 15l8-9 8 9h-5v4H9v-4z', sun: 'M12 7a5 5 0 1 0 .01 0zM12 2v3M12 19v3M2 12h3M19 12h3',
    leaf: 'M6 18C6 9 12 5 19 5c0 8-4 13-12 13zM6 18l6-6', crown: 'M4 17l1-9 4 4 3-6 3 6 4-4 1 9z' };
  s.append(svg('path', { d: SYM[(al.logo && al.logo.sym) || 'star'], fill: al.accent, stroke: al.accent, 'stroke-width': 0.6, 'stroke-linejoin': 'round' }));
  return s;
}
// Liten stapelserie (resultat per månad).
export function spark(vals, w = 300, h = 56) {
  const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'spark', role: 'img', 'aria-label': 'Diagram' });
  if (!vals.length) return s;
  const mx = Math.max(1, ...vals.map(Math.abs)), bw = w / vals.length, mid = vals.some((v) => v < 0) ? h / 2 : h - 2;
  vals.forEach((v, i) => {
    const bh = Math.max(1, (Math.abs(v) / mx) * (mid - 2));
    s.append(svg('rect', { x: (i * bw + bw * 0.15).toFixed(1), y: (v >= 0 ? mid - bh : mid).toFixed(1), width: (bw * 0.7).toFixed(1), height: bh.toFixed(1), class: v >= 0 ? 'bar-pos' : 'bar-neg', rx: 1 }));
  });
  return s;
}

// Räckviddsklass som märke (användaren 2026-12-19): Kort, Medel eller Lång linje, med egen färg.
const HAUL_TXT = { short: 'Kort', mid: 'Medel', long: 'Lång' };
export const haulTag = (t) => el('span', { class: 'haul haul-' + (HAUL[t.size] || 'mid'), text: HAUL_TXT[HAUL[t.size]] || 'Medel' });
// Kortaste sträcka: syns på planet om en gammal linje är kortare än typen får flyga (äldre sparfiler).
export function fitNote(t, d) {
  return fitFor(t, d) === 'ok' ? null : el('small', { class: 'fit-no', text: `Får inte flyga kortare än ${int(minDist(t))} km` });
}
