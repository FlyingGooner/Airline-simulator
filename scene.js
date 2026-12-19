// scene.js – bakgrunden: utsikten över flygplatsen där man är (SPEC: Utsikten över flygplatsen). Egen tecknad stil i SVG.
// Himlen följer mobilens ljusa/mörka läge (CSS), marken följer årstiden i spelet (halvklotet räknas med),
// och små tecken visar världsdel och land. Rörelsen är enkel CSS (moln, ett plan som taxar, start och landning) och stängs av
// vid "minska rörelse" och under automatiska tester (html.still).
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

// Standardfärger när inget spel är igång (startskärmen).
const DEF_LIV = [{ c: '#1d4e89', a: '#e0a526' }, { c: '#b3261e', a: '#ffffff' }, { c: '#16a085', a: '#c0392b' }, { c: '#0a3d62', a: '#e74c3c' }, { c: '#f1c40f', a: '#1c2833' }, { c: '#00a8e8', a: '#ffffff' }];
// Banornas mittlinje i bilden (perspektiv: närmare = större och lägre). Spegel för planens lutning.
const NEAR = { y0: 681.6, k: -0.1104 }, FAR = { y0: 541.9, k: -0.028 };

let last = '';
// opt: { liv: [{c, a}] bolagen som flyger här (mest trafik först), busy: 1–3 trafiknivå }
export function drawScene(host, apId, m, opt = {}) {
  const a = W.airports[apId] || W.airports.LHR;
  const season = seasonAt(a.lat, m), look = lookOf(a.cc, a.lat);
  const sizeK = a.size, liv = opt.liv && opt.liv.length ? opt.liv : DEF_LIV;
  // trafiknivå 1–3: liten flygplats några rörelser i timmen, Heathrow-nivå en rörelse varannan minut (i spelets tempo)
  const cap = sizeK <= 1 ? 1 : sizeK === 2 ? 2 : 3, busy = Math.max(1, Math.min(cap, opt.busy || cap));
  const twoRwy = sizeK >= 3;
  const key = apId + '|' + season + '|' + look + '|' + busy + '|' + liv.map((x) => x.c + x.a).join();
  if (key === last && host.firstChild) return;
  last = key;
  const L = (i) => liv[i % liv.length];
  // plantyper: de som flyger här i spelet, annars sådana som fanns det året och klarar banan (inga jumbojet på små fält)
  const y = yearOf(m), fits = (t) => t && t.runway <= a.runway && t.from <= y;
  let types = (opt.types || []).map((id) => W.types[id]).filter(fits);
  if (!types.length) types = W.typeList.filter((t) => fits(t) && t.to + 12 >= y && (sizeK >= 3 || !t.wide) && (sizeK >= 4 || t.size !== 'jumbo'));
  if (!types.length) types = [null];
  const T = (i) => types[(i * 7 + Math.round(a.lon * 3)) % types.length >>> 0];
  const dry = look === 'desert';
  const s = svg('svg', { viewBox: '0 0 400 800', preserveAspectRatio: 'xMidYMax slice', class: 'scene look-' + look + ' ' + (dry ? 'g-dry' : GROUND[season]), 'aria-hidden': 'true' });
  s.append(
    svg('defs', {},
      svg('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'sky-top' }), svg('stop', { offset: 0.45, class: 'sky-mid' }), svg('stop', { offset: 0.8, class: 'sky-low' }), svg('stop', { offset: 1, class: 'sky-hor' })),
      // mangakontur: en tunn bläcklinje runt varje form (konturen räknas ut från formens kant)
      svg('filter', { id: 'ink', x: '-10%', y: '-10%', width: '120%', height: '120%' }, svg('feMorphology', { in: 'SourceAlpha', operator: 'dilate', radius: 0.9, result: 'd' }), svg('feFlood', { class: 'ink-c' }), svg('feComposite', { in2: 'd', operator: 'in', result: 'o' }),
        svg('feMerge', {}, svg('feMergeNode', { in: 'o' }), svg('feMergeNode', { in: 'SourceGraphic' }))),
      svg('linearGradient', { id: 'grd', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 'grd-far' }), svg('stop', { offset: 1, class: 'grd-near' }))),
    svg('rect', { x: 0, y: 0, width: 400, height: 800, fill: 'url(#sky)' }),
    svg('g', { class: 'sunrays ink' }, Array.from({ length: 10 }, (_, i) => { const t = i * Math.PI / 5, p = (r, d) => (318 + Math.cos(t + d) * r).toFixed(1) + ' ' + (120 + Math.sin(t + d) * r).toFixed(1); return svg('path', { d: `M${p(33, -0.12)} L${p(48, 0)} L${p(33, 0.12)} Z` }); })),
    svg('circle', { cx: 318, cy: 120, r: 26, class: 'sun ink' }),
    svg('g', { class: 'stars' }, [[40, 60], [120, 110], [210, 50], [260, 150], [350, 70], [80, 190], [300, 230], [170, 210]].map(([x, y]) => svg('circle', { cx: x, cy: y, r: 1.4 }))),
    cloud(60, 150, 1), cloud(240, 90, 0.8, 'c2'), cloud(330, 230, 0.6, 'c3'),
  );
  // högt uppe: ett plan på marschhöjd med kondensstrimma (stora flygplatser)
  const ph = Math.abs(Math.round(a.lat * 37 + a.lon * 11)) % 60;   // varje flygplats har sin egen takt
  if (busy >= 2) s.append(run(svg('g', { class: 'mv' }, svg('path', { d: 'M-140 0 L-8 0', class: 'contrail' }), plane(0, 0, 0.13, true, L(3), false, T(3))), CRUISE, 110, ph));
  // staden syns bakom flygplatsen efter hur stor den är det året och hur långt bort den ligger
  const c = W.cities[a.city], dc = c ? distKm(a, c) : 99;
  const cityM = c ? cityPop(c, y) * (dc < 25 ? 1 : dc < 50 ? 0.55 : dc < 80 ? 0.2 : 0.06) : 0.1;
  s.append(hills(look, cityM, y, a.id, { EU: 0.6, NA: 1, AS: 1.1, ME: 1.15 }[W.countries[a.cc] && W.countries[a.cc].reg] || 0.8));
  s.append(svg('rect', { x: 0, y: 520, width: 400, height: 280, fill: 'url(#grd)' }));
  // hangar och plan som står parkerade i bakgrunden, på andra sidan den bortre banan (till höger om tornet, där de syns)
  const tw = 90 + sizeK * 35, tx = 35 + tw;
  if (sizeK >= 2) s.append(svg('g', { class: 'hangar ink' }, svg('path', { d: 'M300 524 L300 508 Q322 496 344 508 L344 524 Z', class: 'bld' }), svg('path', { d: 'M306 524 L306 512 L338 512 L338 524 Z', class: 'door' }),
    svg('path', { d: 'M310 512 L310 524 M318 512 L318 524 M326 512 L326 524 M334 512 L334 524', class: 'door-line' })),
    plane(361, 520, 0.16, true, L(5), true, T(7)), sizeK >= 3 ? plane(386, 519.5, 0.16, false, L(6), true, T(8)) : null);
  // bortre banan (bakom terminalen) med egen trafik: landar, bromsar och svänger av till höger om tornet, startar därifrån
  if (twoRwy) {
    s.append(svg('path', { d: 'M-40 536 L440 523 L440 533 L-40 548 Z', class: 'runway' }), svg('path', { d: 'M0 541 L400 529.5', class: 'runway-line far-line' }),
      svg('path', { d: 'M384 523.5 l0 9 M389 523.4 l0 9 M394 523.2 l0 9', class: 'piano far-piano' }),
      svg('g', { class: 'rlights' }, Array.from({ length: 14 }, (_, i) => { const x = 250 + i * 12; return [svg('circle', { cx: x, cy: 534.9 - 0.027 * x, r: 0.8 }), svg('circle', { cx: x, cy: 546.8 - 0.031 * x, r: 0.9 })]; }).flat()));
    const P = busy >= 3 ? 46 : busy === 2 ? 120 : 0;
    if (P) s.append(run(svg('g', { class: 'mv' }, plane(0, 0, 0.27, false, L(2), true, T(4))), landFar(tx), P, ph + 7), run(svg('g', { class: 'mv' }, plane(0, 0, 0.27, false, L(4), true, T(5))), takeoffFar(tx), P, ph + 7 + P / 2));
  }
  // terminal, plattan och gaterna
  const top = 560 - 8 * sizeK;
  s.append(svg('path', { d: 'M0 588 L400 575 L400 606 L0 626 Z', class: 'apron' }));
  // terminal: tak, glasfasad med spröjs, entré; tornet med glashytt
  const th = 30 + 8 * sizeK, tb = top + th;
  s.append(svg('g', { class: 'terminal ink' },
    svg('rect', { x: 20, y: top, width: tw, height: th, class: 'bld' }),
    svg('rect', { x: 16, y: top - 4, width: tw + 8, height: 5, class: 'roofline' }),
    svg('rect', { x: 26, y: top + 6, width: tw - 12, height: th - 14, class: 'glass' }),
    svg('path', { d: Array.from({ length: Math.floor((tw - 12) / 9) }, (_, i) => `M${30 + i * 9} ${top + 6} L${30 + i * 9} ${top + th - 8}`).join(' ') + ` M26 ${top + 6 + (th - 14) / 2} L${tw + 14} ${top + 6 + (th - 14) / 2}`, class: 'mullion' }),
    look === 'eastasia' ? svg('path', { d: `M12 ${top - 3} Q${20 + tw / 2} ${top - 22} ${28 + tw} ${top - 3} Z`, class: 'roof' }) : null),
    svg('g', { class: 'tower-g ink' },
      svg('path', { d: `M${tx - 5} ${tb} L${tx - 3} 488 L${tx + 3} 488 L${tx + 5} ${tb} Z`, class: 'bld' }),
      svg('path', { d: `M${tx - 9} 489 L${tx + 9} 489 L${tx + 12} 476 L${tx - 12} 476 Z`, class: 'tower' }),
      svg('rect', { x: tx - 11, y: 471, width: 22, height: 5, class: 'roofline' }),
      svg('path', { d: `M${tx} 471 L${tx} 462`, class: 'antenna' }),
      svg('circle', { cx: tx, cy: 461, r: 2, class: 'beacon' })));
  // gaterna: bryggor på större flygplatser, trappor på små. En gate (och på de största en fjärrplats med buss) hålls ledig
  // för planen som landar på närmre banan: de taxar in, passagerarna går av och på, pushback och taxning ut.
  const gates = Math.max(1, Math.min(sizeK + 1, Math.floor((tw - 10) / 52))), stairs = sizeK <= 1, moving = !still();
  const P = busy >= 3 ? 100 : busy === 2 ? 110 : 200, rot = busy >= 3 ? [0, 25] : [0];
  const remote = rot.length > 1 ? { x: tx + 52, y: 603 } : null;
  const rotGate = gates - 1;
  const parked = busy === 1 ? 1 : gates;   // litet fält: ett plan står parkerat
  const gateLayer = svg('g', {}), paxLayer = svg('g', {});
  let rotTube = null;
  for (let i = 0; i < gates; i++) {
    const x = 52 + i * 52, y = 606 - i * 0.6, mine = i === rotGate && moving, right = mine || i % 2 === 0, t = T(i + 6), door = x + (right ? 1 : -1) * doorOff(mine ? T(2) : t);
    if (stairs) paxLayer.append(stairsAt(door, y, right));
    else {
      // brygga: rotunda vid terminalen, rör ner till planets främre dörr, ett ben under (dras in när gaten är ledig)
      const tube = svg('g', {}, svg('path', { d: `M${x - 1.8} ${tb} L${x + 1.8} ${tb} L${door + 1.8} ${y - 5} L${door - 1.8} ${y - 5} Z`, class: 'bridge' }), svg('path', { d: `M${door} ${y - 1} L${door} ${y + 5}`, class: 'antenna' }));
      gateLayer.append(svg('g', { class: 'ink' }, svg('rect', { x: x - 3, y: tb - 3, width: 6, height: 5, class: 'bridge' }), tube));
      if (mine) rotTube = { node: tube, x, y: tb };
    }
    if (!mine && (i < parked || i === rotGate)) gateLayer.append(svg('g', { class: 'pl-gate' }, plane(x, y, 0.42, right, L(i), true, t, true)));
  }
  if (remote) paxLayer.append(stairsAt(remote.x + doorOff(T(6)), remote.y, true));
  s.append(gateLayer);
  // bagagetåg som kör fram och tillbaka på plattan
  s.append(run(svg('g', { class: 'mv ink' }, svg('rect', { x: 0, y: -6, width: 10, height: 6, rx: 1.5, class: 'tug-car' }), svg('rect', { x: 12, y: -5, width: 8, height: 5, class: 'cart' }), svg('rect', { x: 22, y: -5, width: 8, height: 5, class: 'cart' })), TUG, busy === 1 ? 90 : 40, ph));
  // taxibana och närmre banan
  s.append(svg('path', { d: 'M-40 634 L440 600 L440 607 L-40 642 Z', class: 'taxiway' }), svg('path', { d: 'M-40 638 L440 603.5', class: 'taxi-line' }));
  s.append(svg('path', { d: 'M-40 660 L440 616 L440 650 L-40 712 Z', class: 'runway' }),
    svg('path', { d: `M0 ${NEAR.y0} L400 ${NEAR.y0 + NEAR.k * 400}`, class: 'runway-line' }),
    svg('path', { d: 'M372 621 l0 26 M380 620 l0 26 M388 619 l0 26 M396 618 l0 25', class: 'piano' }),
    svg('g', { class: 'rlights' }, Array.from({ length: 15 }, (_, i) => { const x = -10 + i * 30; return [svg('circle', { cx: x, cy: 656.3 - 0.0917 * x, r: 1.3 }), svg('circle', { cx: x, cy: 706.8 - 0.129 * x, r: 1.6 })]; }).flat()));
  s.append(svg('g', { class: 'windsock ink', transform: 'translate(352 700)' }, svg('path', { d: 'M0 0 L0 -26', class: 'pole' }), svg('path', { d: 'M0 -26 L16 -23 L16 -19 L0 -18 Z', class: 'sock' })));
  s.append(props(look, season));
  // rörelse: landar, taxar in till gaten, vänder, taxar ut och startar (samma plan hela vägen).
  // Rotationerna förskjuts så att banan aldrig används av två plan samtidigt (landning ca 22 s, start ca 16 s på banan).
  rot.forEach((o, j) => {
    const t0 = ph + o, i = j * 4, liv = L(i + 2), typ = T(i + 2), tk = P / 2;
    const g = j === 0 ? { x: 52 + rotGate * 52, y: 606 - rotGate * 0.6, bridge: !stairs, tube: rotTube } : { x: remote.x, y: remote.y, bus: true };
    if (moving) turnaround(s, paxLayer, g, { t0, tk, P, liv, typ, tb, tx, stairs });
    s.append(run(svg('g', { class: 'mv' }, plane(0, 0, 0.55, true, liv, true, typ)), TAKEOFF, P, t0 + tk),
      run(svg('g', { class: 'mv' }, plane(0, 0, 0.55, false, liv, true, typ)), LAND, P, t0));
  });
  s.append(paxLayer);
  if (season === 0 && !dry && look !== 'tropic' && look !== 'savanna' && look !== 'sunbelt') s.append(svg('g', { class: 'snow' }, Array.from({ length: 26 }, (_, i) => svg('circle', { cx: (i * 53) % 400, cy: (i * 97) % 520, r: 1.6 }))));
  if (look === 'gb') s.append(svg('g', { class: 'rain' }, Array.from({ length: 18 }, (_, i) => svg('path', { d: `M${(i * 71) % 400} ${(i * 43) % 300 + 100}l-4 12` }))));
  host.replaceChildren(s);
}
// Rörelser: [sekund, x, y, lutning, easing till nästa punkt, skala]. Börjar och slutar utanför bilden eller bakom terminalen.
// Mittlinjen: y = 681,6 − 0,11·x (närmre banan), 541,9 − 0,028·x (bortre); taxibanan y = 635,1 − 0,072·x.
const LAND = [[0, 600, 540, 1, 'linear'], [13, 270, 643, 1, 'ease-out'], [14.2, 240, 649, 4, 'linear'], [15.4, 214, 652, -6.3, 'cubic-bezier(.15,.6,.35,1)'], [24, -70, 683.3, -6.3]];
const TAKEOFF = [[0, -70, 683.3, -6.3, 'ease-out'], [2.5, -15, 677.3, -6.3, 'linear'], [6, -15, 677.3, -6.3, 'cubic-bezier(.55,0,.85,.55)'], [14, 250, 648, -6.3, 'ease-out'], [15.5, 300, 637, -15, 'linear'], [24, 600, 470, -16, null, 0.8]];
// Bortre banan: allt sker till höger om tornet (tx), annars skyms planen av terminalen. Planets mitt ligger 2,5 över mittlinjen.
const farY = (x) => 541.9 - 0.028 * x - 2.5;
const landFar = (tx) => [[0, 560, 486, 2, 'linear'], [9, 394, farY(394) - 1, 2, 'ease-out'], [10, 382, farY(382), -1.6, 'cubic-bezier(.15,.6,.35,1)'], [16.5, tx + 30, farY(tx + 30), -1.6]];
// start åt samma håll som landningen: rullar åt vänster och stiger över terminaltaket och staden
const takeoffFar = (tx) => [[0, 394, farY(394), -1.6, 'linear'], [2.5, 394, farY(394), -1.6, 'cubic-bezier(.55,0,.85,.55)'], [9, Math.max(318, tx + 50), farY(Math.max(318, tx + 50)), -1.6, 'ease-out'],
  [10.3, Math.max(298, tx + 30), farY(Math.max(298, tx + 30)) - 4, 15, 'linear'], [22, -60, 400, 17, null, 0.85]];
// Taxning: in längs y = 627 − 0,0717·(x + 70), ut längs y = 614,3 + 0,0717·(220 − x). Fart ca 17 px/s.
const laneIn = (x) => 627 - 0.0717 * (x + 70), laneOut = (x) => 614.3 + 0.0717 * (220 - x), V = 17, NPAX = 5, GAP = 0.9;
const fOf = (t) => Math.max(0.72, Math.min(1.6, 0.68 + (t ? t.seats : 150) / 380));
const doorOff = (t) => Math.max(8, (54 * fOf(t) - 20) * 0.42);
// Ett varv vid gaten. Tider räknas från att planet dyker upp på taxibanan (A = t0 + 21, när landningen rullat ut ur bilden).
// Planet ritas två gånger med perioden 2P: varvet kan vara längre än P (det står kvar medan nästa landar), gaten används en gång per P.
function turnaround(s, pax, g, o) {
  const { t0, tk, P, liv, typ, tb, tx } = o, A = t0 + 21, f = fOf(typ), door = g.x + doorOff(typ), nose = 54 * f * 0.42, tail = 50 * f * 0.42 + 3;
  const xs = g.x - 26, t1 = (xs + 70) / V, G = t1 + 4, xb = g.x - 30, yb = laneOut(xb), D = 8.5 + (xb + 70) / V;
  let Dp = tk - 1 - 21 - D;
  while (Dp < G + 30) Dp += P;
  const pts = [[0, -70, 627, 0, 'linear'], [t1, xs, laneIn(xs), 0, 'ease-out'], [G, g.x, g.y, 0, 'linear'], [Dp, g.x, g.y, 0, 'ease-in-out'],
    [Dp + 7, xb, yb, 0, 'ease-in-out'], [Dp + 8.5, xb, yb, 0, 'linear', -1], [Dp + D, -70, 635.1, 0, null, -1]];
  for (const k of [0, P]) s.append(run(svg('g', { class: 'mv' }, plane(0, 0, 0.42, true, liv, true, typ, true)), pts, 2 * P, A + k));
  // tryckbil: kör fram till nosen, trycker planet bakåt, kör iväg innan planet svänger
  s.append(run(svg('g', { class: 'mv ink' }, svg('rect', { x: 0, y: -4, width: 8, height: 4, rx: 1.2, class: 'tug-car' })),
    [[0, g.x + nose + 26, g.y + 4, 0, 'ease-out'], [3, g.x + nose + 2, g.y + 4, 0, 'linear'], [3.4, g.x + nose + 2, g.y + 4, 0, 'ease-in-out'], [10.4, xb + nose + 2, yb + 4, 0, 'ease-in'], [15, xb + nose + 40, yb - 4, 0]], P, A + Dp - 3.4));
  // passagerarna: via bryggan, eller nerför trappan och runt stjärten till terminalen (små fält), eller till bussen (fjärrplats)
  const top = [door, g.y - 3], foot = [door - 7, g.y + 6], busAt = [g.x - tail - 14, g.y + 9], busHome = [tx - 34, 597];
  const route = g.bridge ? [[door, g.y - 5], [g.x, tb - 1]] : g.bus ? [top, foot, [g.x - tail, g.y + 8], [busAt[0] + 6, busAt[1] - 1]] : [top, foot, [g.x - tail, g.y + 7], [g.x - tail - 4, tb + 1]];
  const walk = (r) => { const out = [[0, r[0][0], r[0][1], 0, 'linear']]; let t = 0; for (let k = 1; k < r.length; k++) { t += Math.hypot(r[k][0] - r[k - 1][0], r[k][1] - r[k - 1][1]) / 7; out.push([t, r[k][0], r[k][1], 0, 'linear']); } return out; };
  const off = walk(route), on = walk(route.slice().reverse()), dur = off[off.length - 1][0];
  const C = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#fb8c00'];
  const person = (k) => { const n = svg('g', { class: 'mv pax' }, svg('rect', { x: -1, y: -3.6, width: 2, height: 3.2, rx: 0.8 }), svg('circle', { cx: 0, cy: -4.6, r: 1.05, class: 'head' })); n.firstChild.style.fill = C[k % C.length]; return n; };
  const offAt = G + (g.bus ? 8 : 2), onEnd = Dp - 2;
  for (let k = 0; k < NPAX; k++) {
    pax.append(run(person(k), off, P, A + offAt + k * GAP), run(person(k + 2), on, P, A + onEnd - dur - (NPAX - 1 - k) * GAP));
  }
  // bryggan: utfälld från att planet stannat tills pushback, indragen annars (period P, gaten används en gång per P)
  if (g.tube && typeof g.tube.node.animate === 'function') {
    const n = g.tube.node, ext = 'scale(1)', ret = 'scale(0.5)', r = Dp % P, wrap = Dp >= P;
    n.style.transformBox = 'view-box'; n.style.transformOrigin = `${g.tube.x}px ${g.tube.y}px`;
    const fr = wrap ? [[0, ext], [r, ext], [r + 2, ret], [G - 2, ret], [G, ext], [P, ext]] : [[0, ret], [G - 2, ret], [G, ext], [r, ext], [r + 2, ret], [P, ret]];
    n.animate(fr.map(([t, tf]) => ({ offset: t / P, transform: tf, easing: 'ease-in-out' })), { duration: P * 1000, iterations: Infinity, delay: -(((P - A) % P + P) % P) * 1000 });
  }
  if (g.bus) {
    const busNode = () => svg('g', { class: 'mv ink' }, svg('rect', { x: -9, y: -6, width: 18, height: 6, rx: 1.5, class: 'apron-bus' }), svg('path', { d: 'M-7 -4.2 L7 -4.2', class: 'bus-win' }));
    const trip = (wait) => [[0, busHome[0], busHome[1], 0, 'ease-in-out'], [6, busAt[0], busAt[1], 0, 'linear'], [6 + wait, busAt[0], busAt[1], 0, 'ease-in-out'], [12 + wait, busHome[0], busHome[1], 0]];
    const w = (NPAX - 1) * GAP + dur + 1.5;
    s.append(run(busNode(), trip(offAt - G + w - 2), P, A + G - 4), run(busNode(), trip(w + 1), P, A + onEnd - dur - (NPAX - 1) * GAP - 7));
  }
}
function stairsAt(door, y, right) {
  const d = right ? -1 : 1;
  return svg('g', { class: 'ink' }, svg('path', { d: `M${door} ${y - 3} L${door + d * 2} ${y - 3} L${door + d * 10} ${y + 6} L${door + d * 7} ${y + 6} Z`, class: 'stairs' }),
    svg('path', { d: `M${door + d * 1} ${y - 5} L${door + d * 9} ${y + 4}`, class: 'rail' }));
}
const CRUISE = [[0, -60, 214, 0, 'linear'], [80, 560, 186, 0]];
const TUG = [[0, 330, 600, 0, 'ease-in-out'], [16, 70, 611, 0, 'linear'], [19, 70, 611, 0, null, -1], [35, 330, 600, 0, null, -1]];
const still = () => document.documentElement.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
// Spelar rörelsen en gång per period P (sekunder) med start vid sekund `at` i perioden; resten av tiden är noden dold.
function run(node, pts, P, at) {
  if (still() || typeof node.animate !== 'function') return node;
  const end = pts[pts.length - 1][0], tr = (p) => `translate(${p[1]}px, ${p[2]}px) rotate(${p[3]}deg)` + (p[5] ? ` scale(${p[5]}${p[5] < 0 ? ', 1' : ''})` : '');
  const kf = pts.map((p) => ({ offset: p[0] / P, opacity: 1, transform: tr(p), easing: p[4] || 'linear' }));
  kf.push({ offset: Math.min(1, end / P + 0.0005), opacity: 0, transform: tr(pts[pts.length - 1]) });
  if (kf[kf.length - 1].offset < 1) kf.push({ offset: 1, opacity: 0, transform: tr(pts[pts.length - 1]) });
  node.animate(kf, { duration: P * 1000, iterations: Infinity, delay: -(((P - at) % P + P) % P) * 1000 });
  return node;
}
function cloud(x, y, k, cls = '') {
  return svg('g', { class: 'cloud ink ' + cls, transform: `translate(${x} ${y}) scale(${k})` },
    svg('ellipse', { cx: 0, cy: 0, rx: 46, ry: 16 }), svg('ellipse', { cx: -18, cy: -10, rx: 22, ry: 16 }), svg('ellipse', { cx: 14, cy: -14, rx: 24, ry: 18 }));
}
function hills(look, pop, y, seed, tall) {
  const g = svg('g', { class: 'far ink' });
  // inga berg: låg horisont med skogsrand, hav vid kusten och dyner i öknen
  if (look === 'med' || look === 'tropic' || look === 'oz') g.append(svg('rect', { x: 0, y: 500, width: 400, height: 24, class: 'sea' }), svg('path', { d: 'M0 506 Q100 500 200 504 T400 502 L400 524 L0 524 Z', class: 'mtn' }));
  else if (look === 'desert') g.append(svg('path', { d: 'M0 520 Q70 506 140 514 T280 510 T400 512 L400 530 L0 530 Z', class: 'dune' }));
  else {
    const pine = look === 'nordic' || look === 'alps' || look === 'na';
    g.append(svg('path', { d: 'M0 520 Q100 510 200 515 T400 512 L400 530 L0 530 Z', class: 'mtn' }),
      svg('path', { d: Array.from({ length: 34 }, (_, i) => { const x = i * 12 - 4, h = 7 + ((i * 37) % 5); return pine ? `M${x} 521 L${x + 6} ${521 - h - 4} L${x + 12} 521 Z` : `M${x} 521 Q${x + 6} ${521 - h * 1.6} ${x + 12} 521 Z`; }).join(' '), class: 'treeline' }));
  }
  // stadssiluett långt bort
  g.append(skyline(pop, y, seed, tall));
  return g;
}
// Stadssiluetten: fler och högre hus ju större staden är; skyskrapor växer med åren. Samma stad ser alltid likadan ut.
function skyline(pop, y, seed, tall = 1) {
  let r = [...String(seed)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) % 10000) / 10000;
  const city = svg('g', { class: 'skyline' }), lit = svg('g', { class: 'sky-win' });
  if (pop < 0.12) {   // liten ort: några låga hus
    for (let i = 0; i < 3; i++) city.append(svg('rect', { x: 300 + i * 16, y: 512, width: 12, height: 8 }));
    return city;
  }
  const era = y < 1965 ? 0.55 : y < 1980 ? 0.75 : y < 2000 ? 0.9 : y < 2015 ? 1 : 1.15;
  const n = Math.max(4, Math.min(34, Math.round(4 + Math.log2(pop + 1) * 7)));
  const span = Math.min(390, 50 + pop * 26), maxH = Math.min(118, (16 + Math.sqrt(pop) * 22) * era * (y < 1975 ? Math.min(1, tall + 0.2) : tall));
  const x0 = 400 - span;
  for (let i = 0; i < n; i++) {
    const w = 6 + rnd() * 9, x = x0 + rnd() * (span - w), centre = 1 - Math.abs((x - (x0 + span * 0.6)) / span) * 1.4;
    const h = Math.max(6, maxH * (0.25 + rnd() * 0.75) * Math.max(0.35, centre));
    city.append(svg('rect', { x: x.toFixed(1), y: (520 - h).toFixed(1), width: w.toFixed(1), height: h.toFixed(1) }));
    if (h > 50 && rnd() < 0.5) city.append(svg('path', { d: `M${(x + w / 2).toFixed(1)} ${(520 - h).toFixed(1)} l0 -8`, class: 'spire' }));
    for (let k = 0; k < Math.floor(h / 14); k++) if (rnd() < 0.45) lit.append(svg('rect', { x: (x + 1.5 + rnd() * (w - 4)).toFixed(1), y: (520 - h + 5 + k * 13).toFixed(1), width: 2, height: 2 }));
  }
  city.append(lit);
  return city;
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
// Ett plan från sidan, nosen åt höger (spegelvänt åt vänster), ritat efter plantypen:
// längd efter platser, bred kropp högre, två våningar med puckel, propellrar på prop/turbo, motorer bak eller under vingen.
// liv = bolagets färger; gear = landställ ute.
function plane(x, y, k, right, liv, gear, t, shadow) {
  const seats = t ? t.seats : 150, f = Math.max(0.72, Math.min(1.6, 0.68 + seats / 380)), h = t && t.wide ? 1.3 : seats < 80 ? 0.85 : 1;
  const X0 = -50 * f, X1 = 54 * f, Tp = -9 * h, B = 6 * h, ht = t && t.wide ? 1.25 : 1;
  const prop = t && (t.size === 'prop' || t.size === 'turbo'), rear = t && t.mount === 'r', four = t && t.engines >= 4;
  const wx = X0 + (X1 - X0) * 0.47, ws = Math.min(1.35, 0.8 + f * 0.3);
  const n = (v) => Math.round(v * 10) / 10;
  const tail = svg('path', { d: `M${n(X0 + 10)} ${n(Tp + 1)} L${n(X0 - 2)} ${n(Tp - 19 * ht)} L${n(X0 + 10)} ${n(Tp - 19 * ht)} L${n(X0 + 26 * Math.min(f, 1.2))} ${n(Tp + 1)} Z`, class: 'tail' });
  const cheat = svg('path', { d: `M${n(X0 + 6)} ${n(B * 0.35)} L${n(X1 - 10)} ${n(B * 0.35)}`, class: 'cheat' });
  const tip = liv ? svg('path', { d: `M${n(X0 + 1)} ${n(Tp - 13 * ht)} L${n(X0 + 13)} ${n(Tp - 13 * ht)}`, class: 'tail-tip' }) : null;
  if (liv) { tail.style.fill = liv.c; cheat.style.stroke = liv.c; tip.style.stroke = liv.a; }
  const eng = [];
  if (rear) { eng.push(svg('ellipse', { cx: n(X0 + 24), cy: n(Tp + 2), rx: 9, ry: 3.4, class: 'eng' })); if (t.engines === 3) eng.push(svg('ellipse', { cx: n(X0 + 6), cy: n(Tp - 2), rx: 7, ry: 3, class: 'eng' })); }
  else if (prop) eng.push(svg('ellipse', { cx: n(wx + 4), cy: 7, rx: 7, ry: 2.6, class: 'eng' }), svg('ellipse', { cx: n(wx + 12), cy: 7, rx: 1.2, ry: 8, class: 'prop' }),
    four ? svg('ellipse', { cx: n(wx - 6), cy: 12, rx: 6, ry: 2.4, class: 'eng' }) : null, four ? svg('ellipse', { cx: n(wx + 1), cy: 12, rx: 1.1, ry: 7, class: 'prop' }) : null);
  else { eng.push(svg('ellipse', { cx: n(wx), cy: n(B + 4 * h), rx: n(8 * h), ry: n(3.2 * h), class: 'eng' })); if (four) eng.push(svg('ellipse', { cx: n(wx - 12 * ws), cy: n(B + 8 * h), rx: n(7 * h), ry: n(2.8 * h), class: 'eng' })); }
  const tf = `translate(${x} ${y}) scale(${right ? k : -k} ${k})`;
  // skuggan på marken ligger utanför bläckkonturen; planet får sin egen kontur
  return svg('g', {}, shadow ? svg('ellipse', { transform: tf, cx: n((X0 + X1) / 2), cy: n(B + 12), rx: n((X1 - X0) * 0.48), ry: 4, class: 'shadow' }) : null, svg('g', { class: 'ink', transform: tf },
    gear ? svg('path', { d: `M${n(wx - 2)} ${n(B)} L${n(wx - 2)} ${n(B + 6)} M${n(X1 - 16)} ${n(B)} L${n(X1 - 16)} ${n(B + 5)}`, class: 'gear' }) : null,
    svg('path', { d: `M${n(X0)} 0 Q${n(X0)} ${n(Tp + 1)} ${n(X0 + 10)} ${n(Tp)} L${n(X1 - 18)} ${n(Tp)} Q${n(X1 - 4)} ${n(Tp + 1)} ${n(X1)} 0 Q${n(X1 - 4)} ${n(B)} ${n(X1 - 18)} ${n(B)} L${n(X0 + 10)} ${n(B)} Q${n(X0)} ${n(B)} ${n(X0)} 0 Z`, class: 'fus' }),
    t && t.deck2 ? svg('path', { d: `M${n(X1 - 66)} ${n(Tp + 0.5)} Q${n(X1 - 46)} ${n(Tp - 9)} ${n(X1 - 14)} ${n(Tp + 1.5)} Z`, class: 'fus hump' }) : null,
    cheat, tail, tip,
    svg('path', { d: `M${n(wx + 6 * ws)} 2 L${n(wx - 12 * ws)} ${n(16 * ws)} L${n(wx - 2 * ws)} ${n(16 * ws)} L${n(wx + 22 * ws)} 2 Z`, class: 'wing' }),
    ...eng,
    svg('path', { d: `M${n(X0 + 20)} ${n(Tp * 0.45)} L${n(X1 - 20)} ${n(Tp * 0.45)}`, class: 'windows' })));
}
