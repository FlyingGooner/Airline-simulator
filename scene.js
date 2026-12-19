// scene.js – bakgrunden: utsikten över flygplatsen där man är (SPEC: Utsikten över flygplatsen). Egen tecknad stil i SVG.
// Himlen följer mobilens ljusa/mörka läge (CSS), marken följer årstiden i spelet (halvklotet räknas med),
// och små tecken visar världsdel och land. Rörelsen är enkel CSS (moln, ett plan som taxar, start och landning) och stängs av
// vid "minska rörelse" och under automatiska tester (html.still).
import { svg } from './ui.js';
import { W, monthOf } from './sim.js';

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

let last = '';
export function drawScene(host, apId, m) {
  const a = W.airports[apId] || W.airports.LHR;
  const season = seasonAt(a.lat, m), look = lookOf(a.cc, a.lat);
  const sizeK = a.size;
  const key = apId + '|' + season + '|' + look;
  if (key === last && host.firstChild) return;
  last = key;
  const dry = look === 'desert';
  const s = svg('svg', { viewBox: '0 0 400 800', preserveAspectRatio: 'xMidYMax slice', class: 'scene look-' + look + ' ' + (dry ? 'g-dry' : GROUND[season]), 'aria-hidden': 'true' });
  s.append(
    svg('defs', {},
      svg('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'sky-top' }), svg('stop', { offset: 1, class: 'sky-low' })),
      svg('linearGradient', { id: 'grd', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'grd-far' }), svg('stop', { offset: 1, class: 'grd-near' }))),
    svg('rect', { x: 0, y: 0, width: 400, height: 800, fill: 'url(#sky)' }),
    svg('circle', { cx: 318, cy: 120, r: 26, class: 'sun' }),
    svg('g', { class: 'stars' }, [[40, 60], [120, 110], [210, 50], [260, 150], [350, 70], [80, 190], [300, 230], [170, 210]].map(([x, y]) => svg('circle', { cx: x, cy: y, r: 1.4 }))),
    cloud(60, 150, 1), cloud(240, 90, 0.8, 'c2'), cloud(330, 230, 0.6, 'c3'),
  );
  // bakgrund: berg, hav eller stad efter landskapet
  s.append(hills(look));
  // marken och banan
  s.append(svg('rect', { x: 0, y: 520, width: 400, height: 280, fill: 'url(#grd)' }));
  s.append(svg('path', { d: 'M-40 640 L440 596 L440 628 L-40 690 Z', class: 'runway' }),
    svg('path', { d: 'M0 664 L400 612', class: 'runway-line' }),
    svg('path', { d: 'M-20 720 L420 668 L420 676 L-20 730 Z', class: 'taxiway' }));
  // terminal och torn, större flygplatser har längre terminal
  const tw = 90 + sizeK * 35;
  s.append(svg('g', { class: 'terminal' },
    svg('rect', { x: 20, y: 560 - 8 * sizeK, width: tw, height: 30 + 8 * sizeK, rx: 3, class: 'bld' }),
    svg('rect', { x: 26, y: 566 - 8 * sizeK, width: tw - 12, height: 8, class: 'win' }),
    look === 'eastasia' ? svg('path', { d: `M12 ${560 - 8 * sizeK} Q${20 + tw / 2} ${540 - 8 * sizeK} ${28 + tw} ${560 - 8 * sizeK} Z`, class: 'roof' }) : null,
    svg('rect', { x: 30 + tw, y: 490, width: 10, height: 100, class: 'bld' }),
    svg('rect', { x: 24 + tw, y: 478, width: 22, height: 16, rx: 3, class: 'tower' })));
  s.append(props(look, season));
  // plan: ett vid gaten, ett som taxar, ett som startar och ett som landar
  s.append(svg('g', { class: 'pl-gate' }, plane(60 + tw * 0.4, 600, 0.55, false)),
    svg('g', { class: 'pl-taxi' }, plane(0, 0, 0.5, true)),
    svg('g', { class: 'pl-takeoff' }, plane(0, 0, 0.6, true)),
    svg('g', { class: 'pl-land' }, plane(0, 0, 0.45, false)));
  if (season === 0 && !dry && look !== 'tropic' && look !== 'savanna' && look !== 'sunbelt') s.append(svg('g', { class: 'snow' }, Array.from({ length: 26 }, (_, i) => svg('circle', { cx: (i * 53) % 400, cy: (i * 97) % 520, r: 1.6 }))));
  if (look === 'gb') s.append(svg('g', { class: 'rain' }, Array.from({ length: 18 }, (_, i) => svg('path', { d: `M${(i * 71) % 400} ${(i * 43) % 300 + 100}l-4 12` }))));
  host.replaceChildren(s);
}
function cloud(x, y, k, cls = '') {
  return svg('g', { class: 'cloud ' + cls, transform: `translate(${x} ${y}) scale(${k})` },
    svg('ellipse', { cx: 0, cy: 0, rx: 46, ry: 16 }), svg('ellipse', { cx: -18, cy: -10, rx: 22, ry: 16 }), svg('ellipse', { cx: 14, cy: -14, rx: 24, ry: 18 }));
}
function hills(look) {
  const g = svg('g', { class: 'far' });
  if (look === 'alps' || look === 'nordic' || look === 'na') g.append(svg('path', { d: 'M0 520 L60 430 L100 470 L170 380 L230 460 L290 400 L360 470 L400 440 L400 530 L0 530 Z', class: 'mtn' }),
    look !== 'na' ? svg('path', { d: 'M150 405 L170 380 L188 402 L178 398 L170 408 L160 398 Z M272 418 L290 400 L306 420 L296 416 Z', class: 'cap' }) : null);
  else if (look === 'med' || look === 'tropic' || look === 'oz') g.append(svg('rect', { x: 0, y: 490, width: 400, height: 34, class: 'sea' }), svg('path', { d: 'M0 492 Q80 470 160 490 T400 486 L400 494 L0 494 Z', class: 'mtn' }));
  else if (look === 'desert') g.append(svg('path', { d: 'M0 520 Q70 480 140 512 T280 500 T400 506 L400 530 L0 530 Z', class: 'dune' }));
  else if (look === 'savanna') g.append(svg('path', { d: 'M0 520 L120 470 L170 488 L230 450 L300 500 L400 490 L400 530 L0 530 Z', class: 'mtn' }));
  else g.append(svg('path', { d: 'M0 520 Q100 480 200 505 T400 495 L400 530 L0 530 Z', class: 'mtn' }));
  // stadssiluett långt bort
  const city = svg('g', { class: 'skyline' });
  [[250, 30], [262, 52], [276, 38], [290, 64], [304, 44], [318, 30], [330, 48]].forEach(([x, h]) => city.append(svg('rect', { x, y: 520 - h, width: 12, height: h })));
  g.append(city);
  return g;
}
// Små tecken för land och världsdel, utan varumärken.
function props(look, season) {
  const g = svg('g', { class: 'props' });
  const tree = (x, y, k = 1) => svg('g', { transform: `translate(${x} ${y}) scale(${k})` }, svg('rect', { x: -2, y: 0, width: 4, height: 18, class: 'trunk' }), svg('circle', { cx: 0, cy: -6, r: 12, class: 'leaves' }));
  const conifer = (x, y, k = 1) => svg('path', { d: `M${x} ${y - 34 * k} L${x + 12 * k} ${y} L${x - 12 * k} ${y} Z`, class: 'conifer' });
  const palm = (x, y) => svg('g', { transform: `translate(${x} ${y})` }, svg('path', { d: 'M0 0 Q4 -24 2 -44', class: 'palm-trunk' }),
    svg('path', { d: 'M2 -44 q-18 -4 -26 8 M2 -44 q18 -6 26 6 M2 -44 q-6 -16 -20 -16 M2 -44 q8 -14 22 -12', class: 'palm-leaf' }));
  if (look === 'nordic') g.append(svg('g', {}, svg('rect', { x: 300, y: 548, width: 34, height: 22, class: 'house-red' }), svg('path', { d: 'M296 548 L317 532 L338 548 Z', class: 'roof-dark' }), svg('rect', { x: 312, y: 556, width: 8, height: 14, class: 'trim' })), conifer(360, 574), conifer(380, 578, 0.8), conifer(280, 572, 0.9));
  else if (look === 'gb') g.append(svg('g', {}, svg('rect', { x: 290, y: 548, width: 56, height: 26, rx: 4, class: 'bus' }), svg('rect', { x: 294, y: 552, width: 48, height: 6, class: 'win' }), svg('rect', { x: 294, y: 562, width: 48, height: 6, class: 'win' }),
    svg('rect', { x: 360, y: 538, width: 12, height: 34, rx: 2, class: 'booth' })), tree(270, 556, 0.9));
  else if (look === 'med') g.append(svg('path', { d: 'M290 572 Q296 530 300 524 Q304 530 310 572 Z', class: 'cypress' }), svg('path', { d: 'M320 572 Q326 534 330 528 Q334 534 340 572 Z', class: 'cypress' }),
    svg('rect', { x: 350, y: 550, width: 36, height: 22, class: 'house-white' }), svg('path', { d: 'M346 550 L368 538 L390 550 Z', class: 'roof-terra' }));
  else if (look === 'alps') g.append(svg('rect', { x: 300, y: 546, width: 40, height: 24, class: 'chalet' }), svg('path', { d: 'M292 548 L320 528 L348 548 Z', class: 'roof-dark' }), conifer(362, 574), conifer(278, 572, 0.8));
  else if (look === 'na' || look === 'sunbelt') g.append(svg('g', {}, svg('rect', { x: 330, y: 520, width: 4, height: 50, class: 'trunk' }), svg('rect', { x: 352, y: 520, width: 4, height: 50, class: 'trunk' }),
    svg('ellipse', { cx: 343, cy: 512, rx: 22, ry: 14, class: 'tank' })), look === 'sunbelt' ? palm(290, 574) : tree(290, 556));
  else if (look === 'tropic') g.append(palm(290, 574), palm(320, 576), palm(372, 574), svg('rect', { x: 330, y: 556, width: 30, height: 16, class: 'house-color' }));
  else if (look === 'savanna') g.append(svg('g', { transform: 'translate(320 560)' }, svg('rect', { x: -2, y: -4, width: 4, height: 20, class: 'trunk' }), svg('ellipse', { cx: 0, cy: -8, rx: 30, ry: 7, class: 'leaves' })));
  else if (look === 'desert') g.append(palm(300, 574), palm(330, 576), svg('path', { d: 'M350 572 L350 548 Q366 528 382 548 L382 572 Z', class: 'house-white' }));
  else if (look === 'eastasia') g.append(svg('g', {}, svg('rect', { x: 316, y: 548, width: 40, height: 22, class: 'house-white' }), svg('path', { d: 'M304 550 Q336 538 368 550 L356 542 Q336 532 316 542 Z', class: 'roof-terra' })),
    season === 1 ? svg('g', { class: 'blossom' }, tree(286, 556, 0.9)) : tree(286, 556, 0.9));
  else if (look === 'oz') g.append(tree(300, 556, 1.1), svg('rect', { x: 330, y: 556, width: 40, height: 16, class: 'house-color' }));
  else g.append(tree(290, 556), tree(320, 560, 0.8), svg('rect', { x: 340, y: 548, width: 36, height: 22, class: 'house-white' }), svg('path', { d: 'M336 548 L358 534 L380 548 Z', class: 'roof-terra' }));
  return g;
}
// Ett enkelt plan från sidan, nosen åt höger.
function plane(x, y, k, right) {
  return svg('g', { transform: `translate(${x} ${y}) scale(${right ? k : -k} ${k})` },
    svg('path', { d: 'M-50 0 Q-50 -8 -40 -9 L36 -9 Q50 -8 54 0 Q50 6 36 6 L-40 6 Q-50 6 -50 0 Z', class: 'fus' }),
    svg('path', { d: 'M-40 -8 L-52 -28 L-40 -28 L-24 -8 Z', class: 'tail' }),
    svg('path', { d: 'M-6 2 L-22 18 L-10 18 L14 2 Z', class: 'wing' }),
    svg('path', { d: 'M-30 -4 L30 -4', class: 'windows' }));
}
