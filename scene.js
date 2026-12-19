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
  // Anime-himmel: flera färgtoner, varmt ljus vid horisonten, solsken med strålar och reflexer (dag) eller måne, stjärnor och stjärnfall (natt).
  s.append(
    svg('defs', {},
      svg('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'sky-top' }), svg('stop', { offset: 0.38, class: 'sky-mid' }), svg('stop', { offset: 0.6, class: 'sky-low' }), svg('stop', { offset: 0.68, class: 'sky-hor' })),
      svg('linearGradient', { id: 'grd', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'grd-far' }), svg('stop', { offset: 1, class: 'grd-near' })),
      svg('radialGradient', { id: 'glow' }, svg('stop', { offset: 0, class: 'glow-in' }), svg('stop', { offset: 1, class: 'glow-out' })),
      svg('linearGradient', { id: 'ray', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'ray-in' }), svg('stop', { offset: 1, class: 'ray-out' })),
      svg('linearGradient', { id: 'haze', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'haze-in' }), svg('stop', { offset: 1, class: 'haze-out' })),
      // mangakontur: formen förstoras lite, fylls med bläckfärg och läggs under
      svg('filter', { id: 'ink', x: '-15%', y: '-15%', width: '130%', height: '130%' }, svg('feMorphology', { in: 'SourceAlpha', operator: 'dilate', radius: 1.8, result: 'd' }), svg('feFlood', { class: 'ink-c' }), svg('feComposite', { in2: 'd', operator: 'in', result: 'o' }),
        svg('feMerge', {}, svg('feMergeNode', { in: 'o' }), svg('feMergeNode', { in: 'SourceGraphic' })))),
    svg('rect', { x: 0, y: 0, width: 400, height: 800, fill: 'url(#sky)' }),
    svg('g', { class: 'rays' }, [[-30, 90], [10, 70], [55, 110], [95, 60]].map(([a, w]) => svg('path', { d: `M318 120 L${318 + Math.cos((a + 90) * Math.PI / 180) * 900} ${120 + Math.sin((a + 90) * Math.PI / 180) * 900} l${w} 0 Z`, fill: 'url(#ray)' }))),
    svg('circle', { cx: 318, cy: 120, r: 120, fill: 'url(#glow)', class: 'glow' }),
    svg('g', { class: 'stars' }, [[40, 60], [120, 110], [210, 50], [260, 150], [350, 70], [80, 190], [300, 230], [170, 210], [20, 300], [380, 320], [140, 280], [240, 330], [90, 30], [330, 20]].map(([x, y], i) => svg('circle', { cx: x, cy: y, r: i % 3 ? 1.2 : 1.8, class: 'tw tw' + (i % 4) }))),
    svg('g', { class: 'sparks' }, [[70, 120, 1], [230, 250, 0.7], [370, 190, 0.8], [150, 60, 0.6], [36, 250, 0.9]].map(([x, y, k], i) => svg('path', { d: `M${x} ${y - 9 * k} Q${x + 1.4 * k} ${y - 1.4 * k} ${x + 9 * k} ${y} Q${x + 1.4 * k} ${y + 1.4 * k} ${x} ${y + 9 * k} Q${x - 1.4 * k} ${y + 1.4 * k} ${x - 9 * k} ${y} Q${x - 1.4 * k} ${y - 1.4 * k} ${x} ${y - 9 * k} Z`, class: 'tw tw' + (i % 4) }))),
    svg('path', { d: 'M0 0 l46 -14', class: 'shoot' }),
    svg('g', { class: 'sunrays ink' }, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; const p = (r, da) => (318 + Math.cos(a + da) * r).toFixed(1) + ' ' + (120 + Math.sin(a + da) * r).toFixed(1); return svg('path', { d: `M${p(34, -0.12)} L${p(52, 0)} L${p(34, 0.12)} Z` }); })),
    svg('circle', { cx: 318, cy: 120, r: 26, class: 'sun ink' }),
    svg('g', { class: 'flare' }, svg('circle', { cx: 262, cy: 190, r: 9 }), svg('circle', { cx: 228, cy: 232, r: 4 }), svg('circle', { cx: 196, cy: 272, r: 14 })),
    svg('g', { class: 'contrail' }, svg('path', { d: 'M-20 250 Q140 214 300 186', class: 'trail' }), svg('path', { d: 'M300 186 l9 -2 l-3 -3 z M300 186 l2 3 l3 -2 z', class: 'tiny' })),
    cloud(70, 170, 1.15), cloud(250, 100, 0.85, 'c2'), cloud(340, 260, 0.7, 'c3'), cloud(-40, 330, 0.9, 'c4'),
  );
  // bakgrund: berg, hav eller stad efter landskapet
  s.append(hills(look));
  // marken och banan
  s.append(svg('rect', { x: 0, y: 520, width: 400, height: 280, fill: 'url(#grd)' }));
  s.append(svg('path', { d: 'M-40 640 L440 596 L440 628 L-40 690 Z', class: 'runway' }),
    svg('path', { d: 'M0 664 L400 612', class: 'runway-line' }),
    svg('path', { d: 'M-20 720 L420 668 L420 676 L-20 730 Z', class: 'taxiway' }),
    // banljus längs kanterna och solsken på marken
    svg('g', { class: 'rwl' }, Array.from({ length: 12 }, (_, i) => [svg('circle', { cx: i * 38, cy: 637 - i * 3.6, r: 1.8 }), svg('circle', { cx: i * 38, cy: 688 - i * 4.2, r: 1.8 })]).flat()),
    svg('path', { d: 'M0 520 L400 520 L400 548 Q200 536 0 556 Z', class: 'grd-lit' }));
  // terminal och torn, större flygplatser har längre terminal
  const tw = 90 + sizeK * 35;
  s.append(svg('g', { class: 'terminal ink' },
    svg('rect', { x: 20, y: 560 - 8 * sizeK, width: tw, height: 30 + 8 * sizeK, rx: 3, class: 'bld' }),
    svg('rect', { x: 26, y: 566 - 8 * sizeK, width: tw - 12, height: 8, class: 'win' }),
    svg('path', { d: `M${40} ${574 - 8 * sizeK} l8 -8 M${56} ${574 - 8 * sizeK} l4 -8 M${tw - 20} ${574 - 8 * sizeK} l8 -8`, class: 'glint' }),
    look === 'eastasia' ? svg('path', { d: `M12 ${560 - 8 * sizeK} Q${20 + tw / 2} ${540 - 8 * sizeK} ${28 + tw} ${560 - 8 * sizeK} Z`, class: 'roof' }) : null,
    svg('rect', { x: 30 + tw, y: 490, width: 10, height: 100, class: 'bld' }),
    svg('rect', { x: 24 + tw, y: 478, width: 22, height: 16, rx: 3, class: 'tower' })));
  s.append(props(look, season));
  // plan: ett vid gaten, ett som taxar, ett som startar och ett som landar
  s.append(svg('g', { class: 'pl-gate ink' }, plane(60 + tw * 0.4, 600, 0.55, false)),
    svg('g', { class: 'pl-taxi ink' }, plane(0, 0, 0.5, true)),
    svg('g', { class: 'pl-takeoff ink' }, plane(0, 0, 0.6, true)),
    svg('g', { class: 'pl-land ink' }, plane(0, 0, 0.45, false)));
  if (season === 0 && !dry && look !== 'tropic' && look !== 'savanna' && look !== 'sunbelt') s.append(svg('g', { class: 'snow' }, Array.from({ length: 26 }, (_, i) => svg('circle', { cx: (i * 53) % 400, cy: (i * 97) % 520, r: 1.6 }))));
  if (look === 'gb') s.append(svg('g', { class: 'rain' }, Array.from({ length: 18 }, (_, i) => svg('path', { d: `M${(i * 71) % 400} ${(i * 43) % 300 + 100}l-4 12` }))));
  s.append(office());
  host.replaceChildren(s);
}
// Kontorsfönstret man tittar ut genom: karm, spröjsar, persienn, reflexer i glaset och fönsterbrädan med saker på.
function office() {
  const g = svg('g', { class: 'office' });
  g.append(
    svg('g', { class: 'glass-glint' }, svg('path', { d: 'M30 420 L120 330 L136 330 L46 420 Z' }), svg('path', { d: 'M60 420 L150 330 L158 330 L68 420 Z' }), svg('path', { d: 'M250 250 L330 170 L346 170 L266 250 Z' })),
    // persienn, halvvägs uppdragen
    svg('g', { class: 'blinds ink' }, Array.from({ length: 5 }, (_, i) => svg('rect', { x: 0, y: i * 13, width: 400, height: 9, rx: 2 })), svg('path', { d: 'M330 0 L330 86', class: 'cord' }), svg('circle', { cx: 330, cy: 90, r: 4, class: 'cord-end' })),
    // karm och spröjsar
    svg('path', { d: 'M0 0 H400 V800 H0 Z M14 64 V742 H386 V64 Z', 'fill-rule': 'evenodd', class: 'frame ink' }),
    svg('rect', { x: 196, y: 64, width: 8, height: 678, class: 'frame ink' }),
    svg('rect', { x: 14, y: 300, width: 372, height: 8, class: 'frame ink' }),
    // fönsterbrädan
    svg('rect', { x: -10, y: 738, width: 420, height: 18, rx: 4, class: 'sill ink' }),
    svg('rect', { x: -10, y: 756, width: 420, height: 60, class: 'wall' }),
    // krukväxt
    svg('g', { class: 'ink' }, svg('path', { d: 'M28 738 L32 712 L60 712 L64 738 Z', class: 'pot' }),
      svg('path', { d: 'M46 712 Q30 690 20 694 Q32 700 44 712 Z M46 712 Q46 680 56 672 Q54 692 48 712 Z M46 712 Q66 694 76 698 Q62 704 50 712 Z', class: 'plant' })),
    // modellplan på ställ, i bolagets färg
    svg('g', { class: 'ink' }, svg('rect', { x: 296, y: 722, width: 30, height: 16, rx: 3, class: 'stand' }), svg('rect', { x: 309, y: 704, width: 4, height: 18, class: 'stand' }),
      svg('g', { transform: 'translate(311 700) scale(.42)' }, svg('path', { d: 'M-50 0 Q-50 -8 -40 -9 L36 -9 Q50 -8 54 0 Q50 6 36 6 L-40 6 Q-50 6 -50 0 Z', class: 'fus' }), svg('path', { d: 'M-40 -8 L-52 -28 L-40 -28 L-24 -8 Z', class: 'tail' }), svg('path', { d: 'M-6 2 L-22 18 L-10 18 L14 2 Z', class: 'wing' }))),
    // kaffekopp med ånga
    svg('g', { class: 'ink' }, svg('path', { d: 'M350 716 H372 L370 738 H352 Z', class: 'mug' }), svg('path', { d: 'M372 720 Q382 722 380 730 Q378 734 370 734', class: 'mug-h' })),
    svg('path', { d: 'M356 708 Q352 700 358 694 M366 708 Q362 698 368 690', class: 'steam' }));
  return g;
}
function cloud(x, y, k, cls = '') {
  // stackmoln: blåskuggad platt undersida, vita bollar ovanpå och en ljus kant
  return svg('g', { class: 'cloud ink ' + cls, transform: `translate(${x} ${y}) scale(${k})` },
    svg('path', { d: 'M-62 10 Q-64 -6 -44 -6 L48 -6 Q66 -4 64 10 Z', class: 'cl-shade' }),
    svg('circle', { cx: -34, cy: -8, r: 20, class: 'cl-body' }), svg('circle', { cx: -6, cy: -22, r: 28, class: 'cl-body' }), svg('circle', { cx: 26, cy: -12, r: 22, class: 'cl-body' }), svg('circle', { cx: 46, cy: -2, r: 14, class: 'cl-body' }),
    svg('path', { d: 'M-56 4 Q-30 12 0 8 Q30 12 58 4 L60 10 L-60 10 Z', class: 'cl-shade' }),
    svg('path', { d: 'M-24 -40 Q-8 -52 12 -44', class: 'cl-rim' }));
}
function hills(look) {
  const g = svg('g', { class: 'far ink' });
  // ett disigt lager längst bort (luftperspektiv) och dis vid horisonten
  g.append(svg('path', { d: 'M0 500 L50 452 L90 470 L140 428 L200 466 L250 440 L320 476 L370 446 L400 460 L400 530 L0 530 Z', class: 'mtn-far' }));
  if (look === 'alps' || look === 'nordic' || look === 'na') g.append(svg('path', { d: 'M0 520 L60 430 L100 470 L170 380 L230 460 L290 400 L360 470 L400 440 L400 530 L0 530 Z', class: 'mtn' }),
    svg('path', { d: 'M60 430 L0 520 L60 530 Z M170 380 L100 470 L130 530 L170 530 Z M290 400 L230 460 L250 530 L290 530 Z', class: 'mtn-shade' }),
    look !== 'na' ? svg('path', { d: 'M150 405 L170 380 L188 402 L178 398 L170 408 L160 398 Z M272 418 L290 400 L306 420 L296 416 Z', class: 'cap' }) : null);
  else if (look === 'med' || look === 'tropic' || look === 'oz') g.append(svg('rect', { x: 0, y: 490, width: 400, height: 34, class: 'sea' }), svg('path', { d: 'M0 492 Q80 470 160 490 T400 486 L400 494 L0 494 Z', class: 'mtn' }));
  else if (look === 'desert') g.append(svg('path', { d: 'M0 520 Q70 480 140 512 T280 500 T400 506 L400 530 L0 530 Z', class: 'dune' }));
  else if (look === 'savanna') g.append(svg('path', { d: 'M0 520 L120 470 L170 488 L230 450 L300 500 L400 490 L400 530 L0 530 Z', class: 'mtn' }));
  else g.append(svg('path', { d: 'M0 520 Q100 480 200 505 T400 495 L400 530 L0 530 Z', class: 'mtn' }));
  // stadssiluett långt bort
  const city = svg('g', { class: 'skyline' });
  [[250, 30], [262, 52], [276, 38], [290, 64], [304, 44], [318, 30], [330, 48]].forEach(([x, h]) => city.append(svg('rect', { x, y: 520 - h, width: 12, height: h })));
  g.append(city, svg('rect', { x: 0, y: 470, width: 400, height: 70, fill: 'url(#haze)' }));
  return g;
}
// Små tecken för land och världsdel, utan varumärken.
function props(look, season) {
  const g = svg('g', { class: 'props ink' });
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
