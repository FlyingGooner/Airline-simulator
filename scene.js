// scene.js – bakgrunden: utsikt från takterrassen över flygplatsen där man är (SPEC: Utsikten över flygplatsen).
// Stillbild i tecknad stil (användaren 2026-12-20: "Sommardag" med byggnader, inget stort moln i mitten, och samma bild
// som natt i mörkt läge). Dag och natt är samma bild: färgerna är tokens i CSS (#scene), och några delar syns bara
// på dagen (.day) eller natten (.night). Marken följer årstiden (halvklotet räknas med), landskapet världsdelen,
// byggnaderna flygplatsens storlek och planen bolagen och plantyperna som flyger där.
import { svg } from './ui.js';
import { W, monthOf, yearOf, cityPop, distKm } from './sim.js';

// Årstid 0 vinter, 1 vår, 2 sommar, 3 höst; tropikerna har bara "sommar".
export function seasonAt(lat, m) {
  if (Math.abs(lat) < 23) return 2;
  let mo = monthOf(m);
  if (lat < 0) mo = (mo + 6) % 12;
  return mo <= 1 || mo === 11 ? 0 : mo <= 4 ? 1 : mo <= 7 ? 2 : 3;
}
// Landskapstyp efter världsdel och land.
export function lookOf(cc, lat) {
  const reg = W.countries[cc] ? W.countries[cc].reg : 'EU';
  if (['AE', 'QA', 'SA', 'EG', 'JO'].includes(cc)) return 'desert';
  if (cc === 'GB' || cc === 'IE') return 'gb';
  if (['SE', 'NO', 'FI', 'DK', 'IS', 'EE'].includes(cc)) return 'nordic';
  if (['ES', 'PT', 'IT', 'GR', 'TR', 'HR', 'TN', 'MA', 'IL'].includes(cc)) return 'med';
  if (['CH', 'AT'].includes(cc)) return 'alps';
  if (reg === 'EU') return 'eu';
  if (reg === 'NA') return Math.abs(lat) < 30 ? 'sunbelt' : 'na';
  if (reg === 'LA') return 'tropic';
  if (reg === 'AF') return 'savanna';
  if (reg === 'ME') return 'desert';
  if (reg === 'OC') return 'oz';
  if (['JP', 'KR', 'CN', 'TW', 'HK'].includes(cc)) return 'eastasia';
  return 'tropic';
}
const GROUND = { 0: 'g-winter', 1: 'g-spring', 2: 'g-summer', 3: 'g-autumn' };
const COAST = new Set(['med', 'tropic', 'oz', 'eastasia', 'gb', 'nordic', 'sunbelt']);
const PALMS = new Set(['tropic', 'med', 'desert', 'sunbelt', 'oz']), PINES = new Set(['nordic', 'alps', 'na']);
// Standardfärger när inget spel är igång (startskärmen).
const DEF_LIV = [{ c: '#1f6fc5', a: '#ffd23f' }, { c: '#b3261e', a: '#ffffff' }, { c: '#16a085', a: '#f1c40f' }, { c: '#0a3d62', a: '#e74c3c' }, { c: '#f39c12', a: '#1c2833' }, { c: '#00a8e8', a: '#ffffff' }];
const H = 548, B0 = 572;   // horisonten och byggnadernas grundlinje på andra sidan banan
const n1 = (v) => Math.round(v * 10) / 10;
const path = (d, cls, extra = {}) => svg('path', { d, class: cls, ...extra });
const rect = (x, y, w, h, cls, extra = {}) => svg('rect', { x: n1(x), y: n1(y), width: n1(w), height: n1(h), class: cls, ...extra });
const circ = (cx, cy, r, cls, extra = {}) => svg('circle', { cx: n1(cx), cy: n1(cy), r: n1(r), class: cls, ...extra });
const grad = (id, stops, o = {}) => svg(o.radial ? 'radialGradient' : 'linearGradient', { id, ...(o.radial ? {} : { x1: 0, y1: 0, x2: o.x2 ?? 0, y2: o.y2 ?? 1 }), ...o.attr },
  stops.map(([off, cls]) => svg('stop', { offset: off, class: cls })));

let last = '';
// opt: { liv: [{c, a}] bolagen som flyger här (mest trafik först), busy: 1–3 trafiknivå, types: plantyper som flyger hit }
export function drawScene(host, apId, m, opt = {}) {
  const a = W.airports[apId] || W.airports.LHR;
  const season = seasonAt(a.lat, m), look = lookOf(a.cc, a.lat), y = yearOf(m);
  const sizeK = a.size, liv = opt.liv && opt.liv.length ? opt.liv : DEF_LIV;
  const cap = sizeK <= 1 ? 1 : sizeK === 2 ? 2 : 3, busy = Math.max(1, Math.min(cap, opt.busy || cap));
  const key = apId + '|' + season + '|' + look + '|' + busy + '|' + Math.floor(y / 5) + '|' + liv.map((x) => x.c + x.a).join() + '|' + (opt.types || []).slice(0, 8).join();
  if (key === last && host.firstChild) return;
  last = key;
  const L = (i) => liv[i % liv.length];
  // plantyper: de som flyger här i spelet, annars sådana som fanns det året och klarar banan
  const fits = (t) => t && t.runway <= a.runway && t.from <= y;
  let types = (opt.types || []).map((id) => W.types[id]).filter(fits);
  if (!types.length) types = W.typeList.filter((t) => fits(t) && t.to + 12 >= y && (sizeK >= 3 || !t.wide) && (sizeK >= 4 || t.size !== 'jumbo'));
  if (!types.length) types = [null];
  const T = (i) => types[(i * 7 + Math.round(Math.abs(a.lon) * 3)) % types.length];
  const dry = look === 'desert' || (look === 'savanna' && season !== 1);
  const winter = season === 0 && !['tropic', 'savanna', 'sunbelt', 'desert'].includes(look);
  const s = svg('svg', { viewBox: '0 0 400 800', preserveAspectRatio: 'xMidYMax slice', class: 'scene look-' + look + ' ' + (dry ? 'g-dry' : GROUND[season]) + (winter ? ' snowy' : ''), 'aria-hidden': 'true' });
  s.append(svg('defs', {},
    grad('sky', [[0, 'sk-1'], [0.35, 'sk-2'], [0.7, 'sk-3'], [1, 'sk-4']]),
    grad('flare', [[0, 'fl-1'], [0.12, 'fl-2'], [0.4, 'fl-3'], [1, 'fl-4']], { radial: true, attr: { cx: 340, cy: 80, r: 230, gradientUnits: 'userSpaceOnUse' } }),
    grad('sea', [[0, 'se-1'], [1, 'se-2']]),
    grad('grd', [[0, 'grd-far'], [1, 'grd-near']]),
    grad('deck', [[0, 'dk-1'], [1, 'dk-2']]),
    grad('rail', [[0, 'gr-1'], [0.5, 'gr-2'], [1, 'gr-3']], { x2: 1, y2: 1 }),
    grad('tglass', [[0, 'tg-1'], [1, 'tg-2']]),
    grad('fin', [[0, 'fn-1'], [1, 'fn-2']]),
    grad('lampg', [[0, 'lp-1'], [1, 'lp-2']], { radial: true }),
    svg('filter', { id: 'soft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, svg('feGaussianBlur', { stdDeviation: 3 }))));
  // himlen, solen eller månen, stjärnor
  s.append(rect(0, 0, 400, 800, '', { fill: 'url(#sky)' }), stars(), rect(0, 0, 400, 600, '', { fill: 'url(#flare)' }),
    svg('g', { class: 'sun' }, circ(340, 80, 16, 'disc'), circ(333, 74, 3.5, 'crater'), circ(346, 87, 2.4, 'crater'), circ(344, 71, 1.6, 'crater')),
    svg('g', { class: 'day flares' }, [[290, 140, 10, 0.18], [250, 190, 5, 0.25], [200, 260, 18, 0.1], [160, 310, 7, 0.2]].map(([x, yy, r, o]) => circ(x, yy, r, 'flare-dot', { opacity: o }))));
  // molnen: låga sommarmoln vid horisonten och några små högre upp, cel-skuggade med ljuset uppe till höger. Mitten är fri himmel.
  s.append(cumulus(-14, 516, 1.05, WIDE), cumulus(232, 526, 0.75, SMALL), cumulus(318, 520, 0.9, WIDE), cumulus(28, 170, 0.7, SMALL), cumulus(344, 360, 0.5, SMALL), cumulus(18, 420, 0.45, SMALL));
  // högt uppe: ett plan på marschhöjd med kondensstrimmor (större flygplatser)
  if (busy >= 2) s.append(svg('g', { transform: 'translate(250 210) rotate(-4)' }, path('M-230 0 L-8 0', 'contrail'), path('M-230 3 L-8 3', 'contrail c2'), plane(0, 0, 0, 0.11, L(3), T(3))));
  // horisonten: hav med udde vid kusten, annars slätt med berg eller dyner, och staden
  const c = W.cities[a.city], dc = c ? distKm(a, c) : 99;
  const pop = c ? cityPop(c, y) * (dc < 25 ? 1 : dc < 50 ? 0.55 : dc < 80 ? 0.2 : 0.06) : 0.1;
  s.append(horizon(look, pop, y, a.id, { EU: 0.6, NA: 1, AS: 1.1, ME: 1.15 }[W.countries[a.cc] && W.countries[a.cc].reg] || 0.8));
  // marken med klippt gräs i ränder
  s.append(rect(0, H, 400, 800 - H, '', { fill: 'url(#grd)' }), svg('g', { class: 'mow' }, [0, 1, 2].map((i) => path(`M-10 ${618 + i * 22} L410 ${600 + i * 20} L410 ${610 + i * 20} L-10 ${629 + i * 22} Z`))));
  // flygplatsen på andra sidan banan
  s.append(airport(sizeK, busy, L, T, look, season));
  // banan tvärs över bilden i lätt perspektiv, banljus som lyser på natten, taxibana med blå ljus
  s.append(path('M-20 592 L420 580 L420 596 L-20 610 Z', 'runway'), path('M-20 601 L420 588', 'rw-line'), path('M-20 593.3 L420 581.2 M-20 608.6 L420 594.8', 'rw-edge'),
    path('M376 581 l0 15 M383 580.8 l0 15 M390 580.6 l0 15 M397 580.4 l0 15', 'rw-piano'),
    svg('g', { class: 'rw-lights' }, Array.from({ length: 22 }, (_, i) => { const x = -6 + i * 19.5; return [circ(x, 592.6 - x * 0.0273, 1), circ(x, 609.8 - x * 0.0314, 1.2)]; }).flat()),
    path('M-20 622 L420 606 L420 611 L-20 628 Z', 'taxiway'), path('M-20 625 L420 608.5', 'taxi-line'),
    svg('g', { class: 'tw-lights' }, Array.from({ length: 14 }, (_, i) => circ(6 + i * 30, 629.5 - (6 + i * 30) * 0.0386, 1))));
  // trafiken: ett plan lyfter (med landningsljus på natten), ett taxar, på stora fält ett till
  if (busy >= 2) s.append(path('M296 566 L210 600 L214 610 Z', 'night beam'), plane(304, 560, -9, 0.4, L(0), T(0), { gear: true }));
  else s.append(plane(250, 594, -2, 0.34, L(0), T(0), { gear: true, flip: true }));
  s.append(plane(80, 617, 0, 0.3, L(1), T(1), { gear: true, flip: true, shadow: true }));
  if (busy >= 3) s.append(plane(184, 613, 0, 0.27, L(4), T(4), { gear: true, shadow: true }));
  // snö i luften på vintern
  if (winter) s.append(svg('g', { class: 'flakes' }, Array.from({ length: 34 }, (_, i) => circ((i * 53 + 17) % 400, (i * 97 + 31) % 600, i % 3 ? 1.2 : 1.8))));
  // förgrunden: takterrassen med glasräcke, kikare, lampor och stjärtfenan på planet vid gaten nedanför
  s.append(deck(L(0)));
  host.replaceChildren(s);
}

// Stjärnor (syns på natten), några med kors.
function stars() {
  let r = 11; const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) % 10000) / 10000;
  const g = svg('g', { class: 'night sky-stars' });
  for (let i = 0; i < 64; i++) { const yy = 30 + rnd() * rnd() * 430; g.append(circ(rnd() * 400, yy, 0.4 + rnd() * 1.1, '', { opacity: n1(0.35 + rnd() * 0.65) })); }
  g.append(...[[290, 120], [190, 70], [50, 250], [370, 330]].map(([x, yy]) => path(`M${x - 6} ${yy} L${x + 6} ${yy} M${x} ${yy - 6} L${x} ${yy + 6}`, 'twinkle')));
  return g;
}

// Cumulusmoln i tecknad stil: bullarna ritas uppifrån och ner, var och en med skuggfärg, ljus kropp förskjuten mot ljuset
// och en högdager – så får varje bulle en egen skuggad kant mot bullen bakom.
const WIDE = [[0, 0, 22], [22, -12, 27], [48, -6, 22], [70, 4, 15], [-20, 6, 14], [34, 6, 20]];
const SMALL = [[0, 0, 16], [18, -9, 20], [38, -2, 15], [52, 5, 10], [-14, 5, 10]];
function cumulus(x, y, k, cs) {
  const g = svg('g', { class: 'cloud', transform: `translate(${x} ${y}) scale(${k})` });
  for (const [cx, cy, r] of cs.slice().sort((p, q) => (p[1] - p[2] * 0.3) - (q[1] - q[2] * 0.3))) {
    g.append(circ(cx, cy, r, 'cl-sh'), circ(cx + r * 0.12, cy - r * 0.16, r * 0.84, 'cl-body'));
    if (r > 14) g.append(circ(cx + r * 0.34, cy - r * 0.4, r * 0.38, 'cl-hl'));
  }
  return g;
}

// Horisonten: hav och udde med staden (kust), annars slätt med stad, berg (Alperna, Nordamerika) eller dyner (öken).
function horizon(look, pop, y, seed, tall) {
  const g = svg('g', {});
  const coast = COAST.has(look);
  if (coast) {
    g.append(rect(0, H - 22, 400, 22, '', { fill: 'url(#sea)' }), path(`M0 ${H - 22} L400 ${H - 22}`, 'sea-line'),
      path(`M330 ${H - 20} l8 0 M326 ${H - 15} l16 0 M332 ${H - 10} l6 0 M328 ${H - 5} l12 0`, 'night moon-glint'),
      path(`M190 ${H - 22} Q250 ${H - 44} 320 ${H - 34} Q370 ${H - 28} 400 ${H - 32} L400 ${H} L190 ${H} Z`, 'cape'));
  } else if (look === 'desert') {
    g.append(path(`M0 ${H} L0 ${H - 14} Q80 ${H - 30} 160 ${H - 18} T320 ${H - 20} T400 ${H - 16} L400 ${H} Z`, 'dune'));
  } else {
    const hi = look === 'alps' ? 2 : look === 'na' ? 1.2 : 0.8, top = (x) => H - 10 - hi * (14 + 12 * Math.sin(x / 47) + 9 * Math.cos(x / 19));
    let d = `M0 ${H}`; for (let x = 0; x <= 400; x += 40) d += ` L${x} ${n1(top(x))}`;
    g.append(path(d + ` L400 ${H} Z`, 'mtn'));
    if (look === 'alps' || look === 'na') { let sn = ''; for (let x = 40; x < 400; x += 80) sn += `M${x - 9} ${n1(top(x) + 7)} L${x} ${n1(top(x))} L${x + 9} ${n1(top(x) + 7)} Z `; g.append(path(sn, 'snowcap')); }
  }
  g.append(skyline(pop, y, seed, tall, coast));
  if (PALMS.has(look)) g.append(palm(204, H - (coast ? 6 : 0), 0.55), palm(222, H - (coast ? 10 : 0), 0.45));
  else if (PINES.has(look)) g.append(pine(206, H, 0.6), pine(220, H + 1, 0.5), pine(234, H, 0.55));
  return g;
}
// Staden: fler och högre hus ju större staden är; skyskrapor växer med åren. Varje hus har en skuggsida och fönster som lyser på natten.
function skyline(pop, y, seed, tall, coast) {
  let r = [...String(seed)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) % 10000) / 10000;
  const g = svg('g', { class: 'city' }), lit = svg('g', { class: 'night city-win' });
  const base = coast ? H - 26 : H, x0 = coast ? 250 : 220, span = coast ? 150 : 180;
  if (pop < 0.12) { for (let i = 0; i < 3; i++) g.append(rect(x0 + 40 + i * 16, base - 8, 12, 8, 'bd')); return g; }
  const era = y < 1965 ? 0.55 : y < 1980 ? 0.75 : y < 2000 ? 0.9 : y < 2015 ? 1 : 1.15;
  const n = Math.max(5, Math.min(30, Math.round(5 + Math.log2(pop + 1) * 6)));
  const maxH = Math.min(96, (14 + Math.sqrt(pop) * 20) * era * (y < 1975 ? Math.min(1, tall + 0.2) : tall));
  for (let i = 0; i < n; i++) {
    const w = 6 + rnd() * 9, x = x0 + rnd() * (span - w), centre = 1 - Math.abs((x - (x0 + span * 0.55)) / span) * 1.3;
    const h = Math.max(6, maxH * (0.25 + rnd() * 0.75) * Math.max(0.35, centre));
    g.append(rect(x, base - h, w, h, 'bd'), rect(x + w * 0.62, base - h, w * 0.38, h, 'bd-sh'));
    if (h > 48 && rnd() < 0.5) g.append(path(`M${n1(x + w / 2)} ${n1(base - h)} l0 -7`, 'spire'));
    for (let k = 0; k < Math.floor(h / 7); k++) if (rnd() < 0.42) lit.append(rect(x + 1 + rnd() * (w - 3), base - h + 3 + k * 7, 1.6, 1.6, ''));
  }
  g.append(lit);
  return g;
}
const palm = (x, yy, k) => svg('g', { class: 'palm', transform: `translate(${x} ${yy}) scale(${k})` }, path('M0 0 Q4 -24 2 -44', 'palm-trunk'), path('M2 -44 q-18 -4 -26 8 M2 -44 q18 -6 26 6 M2 -44 q-6 -16 -20 -16 M2 -44 q8 -14 22 -12', 'palm-leaf'));
const pine = (x, yy, k) => svg('g', { class: 'pine' }, path(`M${x} ${n1(yy - 30 * k)} L${n1(x + 10 * k)} ${yy} L${n1(x - 10 * k)} ${yy} Z`, 'pine-a'), path(`M${x} ${n1(yy - 30 * k)} L${n1(x + 10 * k)} ${yy} L${n1(x + 2 * k)} ${yy} Z`, 'pine-b'));
const tree = (x, yy, k) => svg('g', { class: 'tree', transform: `translate(${x} ${yy}) scale(${k})` }, rect(-1.5, -6, 3, 8, 'trunk'), circ(0, -12, 9, 'leaf'), circ(-5, -8, 6, 'leaf'), circ(5, -8, 6, 'leaf'), circ(3, -9, 5, 'leaf-sh'), circ(-3, -15, 3.5, 'leaf-hl'));

// Flygplatsen på andra sidan banan: hangar, torn, terminal med plan vid gaterna, frakthall, parkeringshus och tankar.
// Storleken avgör vad som finns och hur stort det är. Snö på taken på vintern.
function airport(sizeK, busy, L, T, look, season) {
  const g = svg('g', { class: 'airport' }), snow = season === 0 && !['tropic', 'savanna', 'sunbelt', 'desert'].includes(look);
  // hangar längst till vänster
  if (sizeK >= 2) {
    const hx = 8, hw = 62, hh = 26;
    g.append(svg('g', {}, path(`M${hx} ${B0} L${hx} ${B0 - hh + 8} Q${hx + hw / 2} ${B0 - hh - 6} ${hx + hw} ${B0 - hh + 8} L${hx + hw} ${B0} Z`, 'bld'),
      path(`M${hx + hw / 2} ${B0 - hh - 1} Q${hx + hw * 0.78} ${B0 - hh} ${hx + hw} ${B0 - hh + 8} L${hx + hw} ${B0} L${hx + hw / 2} ${B0} Z`, 'bld-sh'),
      rect(hx + 8, B0 - 16, hw - 16, 16, 'door'), path(Array.from({ length: 5 }, (_, i) => `M${n1(hx + 8 + (i + 1) * (hw - 16) / 6)} ${B0 - 16} l0 16`).join(' '), 'door-line'),
      snow ? path(`M${hx} ${B0 - hh + 8} Q${hx + hw / 2} ${B0 - hh - 6} ${hx + hw} ${B0 - hh + 8} L${hx + hw} ${B0 - hh + 10.5} Q${hx + hw / 2} ${B0 - hh - 3.5} ${hx} ${B0 - hh + 10.5} Z`, 'roof-snow') : null));
  }
  // flygledartornet
  const tx = sizeK >= 2 ? 92 : 40, th = 46 + sizeK * 10;
  g.append(svg('g', {}, path(`M${tx - 4} ${B0} L${tx - 2.5} ${B0 - th} L${tx + 2.5} ${B0 - th} L${tx + 4} ${B0} Z`, 'bld'), path(`M${tx} ${B0} L${tx} ${B0 - th} L${tx + 2.5} ${B0 - th} L${tx + 4} ${B0} Z`, 'bld-sh'),
    path(`M${tx - 8} ${B0 - th + 1} L${tx + 8} ${B0 - th + 1} L${tx + 11} ${B0 - th - 11} L${tx - 11} ${B0 - th - 11} Z`, 'cab'), rect(tx - 10, B0 - th - 9, 20, 6, 'cab-glass'),
    rect(tx - 11, B0 - th - 15, 22, 4, 'roofline'), path(`M${tx} ${B0 - th - 15} l0 -8`, 'antenna'), circ(tx, B0 - th - 24, 1.6, 'beacon'), circ(tx, B0 - th - 24, 5, 'night beacon-glow')));
  // terminalen: glasfasad som speglar himlen (lyser varmt på natten), tak med skuggad takfot, plan vid gaterna framför
  const x0 = tx + 18, tw = Math.min(380 - tx - 18, 86 + sizeK * 30), tH = 18 + sizeK * 4;
  g.append(svg('g', {}, rect(x0, B0 - tH, tw, tH, 'bld'), rect(x0 - 3, B0 - tH - 4, tw + 6, 5, 'roofline'), rect(x0, B0 - tH + 1, tw, 2.5, 'eave'),
    rect(x0 + 4, B0 - tH + 5, tw - 8, tH - 9, 'tglass', { fill: 'url(#tglass)' }),
    path(Array.from({ length: Math.floor((tw - 8) / 10) }, (_, i) => `M${n1(x0 + 8 + i * 10)} ${B0 - tH + 5} l0 ${tH - 9}`).join(' '), 'mullion'),
    path(`M${n1(x0 + tw * 0.15)} ${B0 - tH + 5} l8 0 l-6 ${tH - 9} l-8 0 Z M${n1(x0 + tw * 0.55)} ${B0 - tH + 5} l5 0 l-4 ${tH - 9} l-5 0 Z`, 'day glass-hl'),
    snow ? rect(x0 - 3, B0 - tH - 6, tw + 6, 2.4, 'roof-snow') : null));
  const gates = Math.max(1, Math.min(sizeK + 1, Math.floor(tw / 44))), parked = busy === 1 ? 1 : gates;
  for (let i = 0; i < parked; i++) {
    const gx = x0 + 22 + i * (tw - 30) / Math.max(1, gates - 0.6);
    g.append(path(`M${n1(gx - 6)} ${B0 - 6} L${n1(gx + 4)} ${B0 - 1} l0 2.4 L${n1(gx - 6)} ${B0 - 3.6} Z`, 'bridge'), plane(gx + 8, B0 + 2, 0, 0.24, L(i + 2), T(i + 6), { gear: true }));
  }
  // frakthall (stora flygplatser), parkeringshus (de största), bränsletankar (mellanstora och större)
  const rx = x0 + tw + 8;
  if (sizeK >= 3 && rx < 340) g.append(svg('g', {}, rect(rx, B0 - 16, 46, 16, 'bld'), rect(rx + 30, B0 - 16, 16, 16, 'bld-sh'), rect(rx - 1, B0 - 18, 48, 3, 'roofline'),
    path(`M${rx + 4} ${B0 - 10} l26 0 M${rx + 4} ${B0 - 6} l26 0`, 'cargo-line'), snow ? rect(rx - 1, B0 - 20, 48, 2.2, 'roof-snow') : null));
  if (sizeK >= 4 && rx + 52 < 352) g.append(svg('g', {}, rect(rx + 52, B0 - 22, 30, 22, 'bld'), rect(rx + 72, B0 - 22, 10, 22, 'bld-sh'), path(`M${rx + 52} ${B0 - 15} l30 0 M${rx + 52} ${B0 - 8} l30 0`, 'deck-line'),
    path(`M${rx + 54} ${B0 - 18.5} l26 0 M${rx + 54} ${B0 - 11.5} l26 0`, 'night garage-lit')));
  if (sizeK >= 2) for (let i = 0; i < 2; i++) g.append(rect(352 + i * 18, B0 - 8, 16, 8, 'tank'), svg('ellipse', { cx: 360 + i * 18, cy: B0 - 8, rx: 8, ry: 2.6, class: 'tank-top' }));
  // träd vid flygplatsen efter landskapet och årstiden
  if (PALMS.has(look)) g.append(palm(4, B0 + 2, 0.55), palm(394, B0 + 4, 0.5));
  else if (PINES.has(look)) g.append(pine(76, B0 + 2, 0.55), pine(384, B0 + 4, 0.6), pine(394, B0 + 5, 0.5));
  else if (look !== 'desert') g.append(tree(78, B0 + 2, 0.7), tree(392, B0 + 4, 0.75));
  return g;
}

// Ett plan från sidan, nosen åt höger (spegelvänt med flip), ritat efter plantypen:
// längd efter platser, bred kropp högre, jumbo med puckel, propellrar på prop/turbo, motorer bak eller under vingen.
// liv = bolagets färger (stjärtfena, fuskrand och topp på fenan). Cel-skugga under buken och ljus strimma längs ryggen.
function plane(x, y, rot, k, liv, t, o = {}) {
  const seats = t ? t.seats : 150, f = Math.max(0.72, Math.min(1.6, 0.68 + seats / 380)), wide = t && t.wide;
  const L = 112 * f, Hh = wide ? 14 : seats < 80 ? 9 : 11.5, X0 = -L / 2, X1 = L / 2;
  const prop = t && (t.size === 'prop' || t.size === 'turbo'), rear = t && t.mount === 'r', quad = t && t.engines >= 4;
  const wx = X0 + L * 0.5, ws = Math.min(1.35, 0.8 + f * 0.3), fh = 24 * (wide ? 1.15 : 1);
  const fin = path(`M${n1(X0 + 12)} ${n1(-Hh + 1)} L${n1(X0 + 1)} ${n1(-Hh - fh)} L${n1(X0 + 15)} ${n1(-Hh - fh)} L${n1(X0 + 36 * Math.min(f, 1.2))} ${n1(-Hh + 1)} Z`, '');
  const tip = path(`M${n1(X0 + 4)} ${n1(-Hh - fh * 0.68)} L${n1(X0 + 20)} ${n1(-Hh - fh * 0.68)}`, 'pl-tip');
  const cheat = path(`M${n1(X0 + 8)} ${n1(Hh * 0.2)} L${n1(X1 - 12)} ${n1(Hh * 0.2)}`, 'cheat');
  fin.style.fill = liv.c; tip.style.stroke = liv.a; cheat.style.stroke = liv.c;
  const g = svg('g', { transform: `translate(${n1(x)} ${n1(y)}) rotate(${rot}) scale(${o.flip ? -k : k} ${k})` });
  if (o.shadow) g.append(svg('ellipse', { cx: 0, cy: n1(Hh * 0.5 + 15), rx: n1(L * 0.46), ry: 3.5, class: 'pl-shadow' }));
  g.append(fin, tip, path(`M${n1(wx - 4)} -2 L${n1(wx - 26 * ws)} ${n1(-13 * ws)} L${n1(wx - 18 * ws)} ${n1(-13 * ws)} L${n1(wx + 14 * ws)} -2 Z`, 'pl-far'));
  g.append(path(`M${n1(X0)} 0 Q${n1(X0)} ${n1(-Hh)} ${n1(X0 + 14)} ${n1(-Hh)} L${n1(X1 - 22)} ${n1(-Hh)} Q${n1(X1 - 4)} ${n1(-Hh + 1)} ${n1(X1)} -1 Q${n1(X1 - 2)} ${n1(Hh * 0.5)} ${n1(X1 - 20)} ${n1(Hh * 0.5)} L${n1(X0 + 12)} ${n1(Hh * 0.5)} Q${n1(X0)} ${n1(Hh * 0.5)} ${n1(X0)} 0 Z`, 'pl-body'));
  if (t && t.deck2) g.append(path(`M${n1(X1 - 62)} ${n1(-Hh + 0.5)} Q${n1(X1 - 42)} ${n1(-Hh - 8)} ${n1(X1 - 14)} ${n1(-Hh + 1.5)} Z`, 'pl-body'));
  g.append(path(`M${n1(X0 + 2)} ${n1(Hh * 0.05)} L${n1(X1 - 3)} ${n1(Hh * 0.05)} Q${n1(X1 - 2)} ${n1(Hh * 0.5)} ${n1(X1 - 20)} ${n1(Hh * 0.5)} L${n1(X0 + 12)} ${n1(Hh * 0.5)} Q${n1(X0)} ${n1(Hh * 0.5)} ${n1(X0 + 2)} ${n1(Hh * 0.05)} Z`, 'pl-belly'),
    path(`M${n1(X0 + 16)} ${n1(-Hh + 1.8)} L${n1(X1 - 24)} ${n1(-Hh + 1.8)}`, 'pl-hl'), cheat,
    path(`M${n1(X0 + 22)} ${n1(-Hh * 0.42)} L${n1(X1 - 26)} ${n1(-Hh * 0.42)}`, 'pl-win'), path(`M${n1(X1 - 12)} ${n1(-Hh * 0.55)} L${n1(X1 - 5)} ${n1(-Hh * 0.3)}`, 'pl-cockpit'),
    path(`M${n1(wx + 2)} 2 L${n1(wx - 28 * ws)} ${n1(24 * ws)} L${n1(wx - 17 * ws)} ${n1(24 * ws)} L${n1(wx + 24 * ws)} 2 Z`, 'pl-wing'),
    path(`M${n1(wx + 15)} 2 L${n1(wx - 14 * ws)} ${n1(24 * ws)} L${n1(wx - 17 * ws)} ${n1(24 * ws)} L${n1(wx + 24 * ws)} 2 Z`, 'pl-wing-sh'));
  if (rear) g.append(svg('ellipse', { cx: n1(X0 + 30), cy: n1(-Hh + 2), rx: 9, ry: 3.6, class: 'pl-eng' }));
  else if (prop) g.append(svg('ellipse', { cx: n1(wx + 6), cy: 6, rx: 7, ry: 2.8, class: 'pl-eng' }), svg('ellipse', { cx: n1(wx + 14), cy: 6, rx: 1.3, ry: 8, class: 'pl-prop' }));
  else {
    const ey = n1(Hh * 0.5 + 6), rx = wide ? 12 : 9;
    g.append(svg('ellipse', { cx: n1(wx - 2), cy: ey, rx, ry: n1(rx * 0.44), class: 'pl-eng' }), svg('ellipse', { cx: n1(wx - 2 + rx * 0.82), cy: ey, rx: 2, ry: n1(rx * 0.4), class: 'pl-intake' }));
    if (quad) g.append(svg('ellipse', { cx: n1(wx - 22 * ws), cy: n1(Hh * 0.5 + 12), rx: rx - 1, ry: n1((rx - 1) * 0.44), class: 'pl-eng' }));
  }
  if (o.gear) g.append(path(`M${n1(wx - 6)} ${n1(Hh * 0.5)} l0 8 M${n1(X1 - 20)} ${n1(Hh * 0.5)} l0 7`, 'pl-gear'), circ(wx - 6, Hh * 0.5 + 9, 2.4, 'pl-tyre'), circ(X1 - 20, Hh * 0.5 + 8, 2, 'pl-tyre'));
  g.append(circ(X1 - 18, Hh * 0.5 + 1, 1.6, 'night pl-light'), circ(X0 + 3, -Hh - 2, 1.4, 'night pl-red'));
  return g;
}

// Förgrunden: takterrassens golv, glasräcket med stolpar, en kikare, två lampor och stjärtfenan på planet vid gaten.
function deck(liv) {
  const g = svg('g', { class: 'deck' });
  g.append(path('M0 700 L400 664 L400 800 L0 800 Z', 'floor', { fill: 'url(#deck)' }), path('M0 700 L400 664', 'floor-edge'),
    svg('ellipse', { cx: 150, cy: 724, rx: 80, ry: 18, fill: 'url(#lampg)', class: 'night' }), svg('ellipse', { cx: 300, cy: 710, rx: 66, ry: 15, fill: 'url(#lampg)', class: 'night' }),
    path('M0 700 L400 664 L400 612 L0 644 Z', 'rail-glass', { fill: 'url(#rail)' }), path('M0 644 L400 612', 'rail-top'), path('M0 646 L400 614', 'rail-hl'));
  for (let i = 0; i < 6; i++) { const x = 20 + i * 76; g.append(path(`M${x} ${n1(644 - x * 0.08)} L${x} ${n1(700 - x * 0.09)}`, 'post')); }
  // lampor på räcket: varmt sken på natten
  for (const [x, yy] of [[150, 620], [300, 608]]) g.append(path(`M${x} ${yy} l0 ${n1(644 - x * 0.08 - yy)}`, 'post'), circ(x, yy - 2, 3, 'lamp'), circ(x, yy - 2, 12, 'night lamp-glow', { filter: 'url(#soft)' }));
  // kikaren
  g.append(svg('g', { transform: 'translate(70 728)' }, path('M0 0 L0 60', 'scope-post'), rect(-16, -14, 32, 16, 'scope', { rx: 6 }), circ(-10, -6, 5, 'scope-lens'), circ(10, -6, 5, 'scope-lens'), path('M-12 -12 L12 -12', 'scope-hl')));
  // stjärtfenan: bolagets färg med ljus framkant och skuggad bakkant, upplyst underifrån på natten
  const fin = path('M-20 0 L40 -200 L120 -200 L110 0 Z', ''), top = path('M40 -200 L120 -200 L116 -170 L32 -170 Z', '');
  fin.style.fill = liv.c; top.style.fill = liv.a;
  g.append(svg('g', { transform: 'translate(300 800)' }, fin, top, path('M58 -146 l36 0 l-6 22 l-36 0 Z', 'fin-logo'), path('M95 -200 L120 -200 L110 0 L84 0 Z', 'fin-sh'),
    path('M42 -196 L-14 -10', 'fin-hl'), path('M-20 0 L40 -200 L120 -200 L110 0 Z', 'night fin-light', { fill: 'url(#fin)' })));
  // taket ovanför (ramar in bilden upptill)
  g.append(path('M0 0 L400 0 L400 24 Q200 38 0 20 Z', 'roof-edge'), path('M0 20 Q200 38 400 24', 'roof-line'));
  return g;
}
