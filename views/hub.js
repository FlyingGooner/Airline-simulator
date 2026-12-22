// views/hub.js – fliken Karta: basen med karta eller lista, utforska linjer och flygplatsens lager (underlag, konkurrenter, öppna linje).
import { W, yearOf, distKm, hubsOf, hubCost, hubBlock, openHub, marketInfo, routeEstimate, routeCandidates, airportStats, suggestPrices, maxTrips, flyOk, minDist, addRoute, apOpen, mainAirport, campaign, campaignCost, classMult, CLASS_MULT, seatsOf } from '../sim.js';
import { S, el, btn, card, fold, money, fare, int, pct, me, apName, cityName, CITY_EN, typeName, seg, logo, kv, svg, country, slider, priceZone } from '../ui.js';
import { bounds, drawMap } from '../map.js';
import { hubChief } from '../sim.js';
import { stateChip } from './staff.js';

const myRouteTo = (P, a, b) => P.routes.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
const hubOf = () => (S.hub && hubsOf(me()).includes(S.hub) ? S.hub : me().home);

function campText(cc) {
  const on = me().camp && me().camp[cc] > S.g.m;
  return 'Introduktionspris −35 % i 6 månader' + (on ? '. Reklam pågår redan i landet.' : ' och reklam i landet i 3 månader för ' + money(campaignCost(S.g, cc, 3)) + '.');
}
export function render() {
  const P = me(), hub = hubOf(), A = W.airports[hub], y = yearOf(S.g.m);
  const cands = routeCandidates(S.g, P, hub, 14);
  const mine = P.routes.filter((r) => r.a === hub || r.b === hub);
  const head = el('header', { class: 'hub-head' },
    el('div', { class: 'hub-id' }, logo(P, 36), el('div', {}, el('b', { 'data-no-tr': '', text: P.name }), el('small', { 'data-no-tr': '', text: A.name + ' · ' + cityName(A.city) }))),
    seg('mapmode', [['map', 'Karta'], ['list', 'Lista']], S.set.view));
  const out = [head];
  const hs = hubsOf(P);
  if (hs.length > 1) out.push(el('div', { class: 'hub-chips', role: 'group', 'aria-label': 'Nav' }, hs.map((h) => btn(W.airports[h].id, 'sethub', { class: 'chip' + (h === hub ? ' on' : ''), 'data-id': h, 'data-no-tr': '', title: W.airports[h].name }))));
  // navets hubbchef: öppna kortet eller anställ
  const hc = hubChief(P, hub);
  out.push(el('div', { class: 'hub-chief' }, hc ? el('button', { type: 'button', class: 'chip on', 'data-act': 'staff', 'data-id': hc.id }, el('span', { text: 'Hubbchef: ' }), el('b', { 'data-no-tr': '', text: hc.n }))
    : btn('Anställ hubbchef', 'hire', { class: 'chip', 'data-role': 'hub', 'data-at': hub }), hc ? stateChip(S.g, P, hc) : null));
  if (P.hubStat && P.hubStat[hub]) out.push(el('p', { class: 'muted hub-xfer', text: 'Bytesresenärer här förra månaden: ' + int(P.hubStat[hub]) }));
  if (S.set.view === 'map') {
    const world = S.set.zoom === 'world';
    const near = cands.filter((c) => distKm(A, W.airports[c.ap]) < 2500).slice(0, 8);
    const ids = [hub, ...mine.map((r) => (r.a === hub ? r.b : r.a)), ...(near.length >= 3 ? near : cands.slice(0, 6)).map((c) => c.ap)];
    // Världen: hela kartan med stadens största öppna flygplats i de största städerna (utan namn, tryck för att se mer)
    const big = world ? W.cityList.filter((c) => c.p20 >= 2).map((c) => mainAirport(c.id, y)).filter((id) => id && id !== hub && !ids.includes(id)) : [];
    const all = P.routes.map((r) => ({ a: r.a, b: r.b, cls: 'mine' }));
    const rivals = [];
    for (const al of Object.values(S.g.al)) if (al.id !== 'P' && !al.dead) for (const r of al.routes) if (r.a === hub || r.b === hub) rivals.push({ a: r.a, b: r.b, cls: 'rival' });
    const dots = [...new Set([...ids, ...hs.filter((h) => world || distKm(A, W.airports[h]) < 3000)])].map((id) => ({ id, cls: hs.includes(id) ? 'hub' : mine.some((r) => r.a === id || r.b === id) ? 'mine' : 'cand', label: world && id !== hub && !hs.includes(id) ? '' : W.cities[W.airports[id].city].name }));
    for (const id of big) dots.unshift({ id, cls: 'far', label: '' });
    const mapSvg = drawMap(world ? [0, 18, 360, 140] : bounds(ids), [...rivals.slice(0, 60), ...all], dots, hub);
    if (world) mapSvg.classList.add('world');
    out.push(card('map-card', seg('mapzoom', [['near', 'Nära'], ['world', 'Världen']], world ? 'world' : 'near'), mapSvg,
      el('p', { class: 'legend' }, el('span', { class: 'lg mine', text: 'Dina linjer' }), el('span', { class: 'lg rival', text: 'Konkurrenter' }), el('span', { class: 'lg lg-cand', text: 'Möjliga mål' }))));
  }
  // hopfälld (förenkling 2026-12-22): samma linjer finns under Linjer; utforska nya linjer kommer först
  const mineCard = !mine.length ? null : fold('hubmine', card('', el('h2', { text: 'Dina linjer härifrån' }), el('ul', { class: 'rows' }, mine.map((r) => {
    const other = r.a === hub ? r.b : r.a, st = r.st;
    return el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'route', 'data-id': r.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(W.airports[other].city) }), el('small', { text: st ? int(st.pax) + ' resenärer · ' + pct(st.load) : 'Ny linje' })),
      st ? el('span', { class: 'amt ' + (st.profit >= 0 ? 'pos' : 'neg'), text: money(st.profit, { sign: true }) }) : null));
  }))), ['', String(mine.length)]);
  out.push(card('', el('h2', { text: 'Utforska nya linjer' }),
    el('p', { class: 'muted', text: 'Resenärer per månad mellan städerna och platser som redan finns. Störst outnyttjat underlag först.' }),
    el('ul', { class: 'rows' }, cands.map((c) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'airport', 'data-id': c.ap },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(c.city) }), el('small', { text: int(c.monthly) + ' resenärer/mån · ' + int(c.seats) + ' platser' })),
      el('span', { class: 'km', text: int(distKm(A, W.airports[c.ap])) + ' km' }))))),
    el('input', { type: 'search', class: 'search', placeholder: 'Sök flygplats eller stad', value: S.q || '', 'data-live': 'apsearch', autocomplete: 'off' }),
    el('ul', { class: 'rows', id: 'ap-search' }, searchHits(S.q, y))));
  if (mineCard) out.push(mineCard);
  return out;
}
function searchHits(q, y) {
  q = (q || '').trim().toLowerCase();
  if (!q) return [];
  return W.apList.filter((a) => apOpen(a, y) && a.id !== hubOf() && (a.name.toLowerCase().includes(q) || (W.cities[a.city].name + ' ' + (CITY_EN[W.cities[a.city].name] || '')).toLowerCase().includes(q) || a.id.toLowerCase() === q)).slice(0, 8)
    .map((a) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'airport', 'data-id': a.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: a.name }), el('small', { 'data-no-tr': '', text: cityName(a.city) + ', ' + country(a.cc) })))));
}

/* ---------- Flygplatsens lager: underlag, konkurrenter och öppna linje ---------- */
function airportSheet(sh) {
  const g = S.g, P = me(), hub = hubOf(), B = W.airports[sh.id], A = W.airports[hub], y = yearOf(g.m);
  const info = marketInfo(g, hub, sh.id), stats = airportStats(g, sh.id);
  const mine = myRouteTo(P, hub, sh.id);
  const out = [
    el('h2', { class: 'sheet-title', 'data-no-tr': '', text: B.name }),
    el('p', { class: 'muted', 'data-no-tr': '', text: cityName(B.city) + ', ' + country(B.cc) }),
    el('p', { class: 'muted', text: ['', 'Liten flygplats', 'Mellanstor flygplats', 'Stor flygplats', 'Mycket stor flygplats'][B.size] + ' · bana ' + int(B.runway) + ' m · ' + int(info.d) + ' km' }),
    el('div', { class: 'stats3' },
      el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: int(info.monthly) }), el('span', { text: 'resenärer/mån' })),
      el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: pct(info.biz) }), el('span', { text: 'affärsresor' })),
      el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: (info.grow >= 1 ? '+' : '') + pct(info.grow - 1) }), el('span', { text: 'om 5 år' }))),
    el('h3', { class: 'sub-h', text: 'Säsong' }), seasonBars(info.season, g.m % 12),
    el('h3', { class: 'sub-h', text: 'Bolag på sträckan' }),
    info.rivals.length ? rivalTable(info.rivals, info.d) : el('p', { class: 'muted', text: 'Ingen flyger här i dag. Hela underlaget är ledigt.' }),
    el('p', { class: 'muted', text: 'Platser per månad: ' + int(info.seats) + ' · resenärer: ' + int(info.pax) + ' · referenspris ' + fare(info.ref) }),
  ];
  if (mine) out.push(btn('Visa din linje', 'route', { class: 'btn primary', 'data-id': mine.id }));
  else if (sh.id !== hub) out.push(openForm(sh, A, B, y));
  out.push(hubBox(sh.id, y));
  out.push(el('h3', { class: 'sub-h', text: 'Flygplatsen förra månaden' }),
    el('p', { class: 'muted', text: int(stats.pax) + ' resenärer · ' + int(stats.deps) + ' avgångar' }),
    stats.dest.length ? el('p', { class: 'muted', 'data-no-tr': '', text: stats.dest.slice(0, 6).map(([c]) => cityName(c)).join(', ') }) : null,
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' })));
  return out;
}
// Nav: bygga ett nav här, eller gå till det om det redan är ett.
const WHY = { closed: 'Flygplatsen är inte öppen än.', country: 'Före avregleringen får du bara ha nav i ditt hemland.', region: 'Nav får bara ligga i din egen världsdel.', max: 'Du har redan sex nav utöver hemmabasen.' };
function hubBox(ap, y) {
  const P = me(), box = el('div', { class: 'open-form' }, el('h3', { class: 'sub-h', text: 'Nav' }));
  if (hubsOf(P).includes(ap)) { box.append(el('p', { class: 'muted', text: 'Det här är ett av dina nav.' }), btn('Gå till navet', 'sethub', { class: 'btn', 'data-id': ap })); return box; }
  const c = hubCost(ap, y), why = hubBlock(S.g, P, ap);
  box.append(el('p', { class: 'muted', text: 'Från ett nav kan du öppna linjer, och resenärer kan byta mellan dina linjer där. Ett nav lönar sig när många linjer går därifrån.' }),
    el('div', { class: 'est' }, kv('Bygga', money(c.one)), kv('Per månad', money(c.month))));
  if (why) box.append(el('p', { class: 'muted', text: WHY[why] || '' }));
  else box.append(btn('Bygg nav här', 'hubq', { class: 'btn', 'data-id': ap }));
  return box;
}
function hubConfirm(sh) {
  const c = hubCost(sh.id, yearOf(S.g.m)), A = W.airports[sh.id];
  return [el('h2', { text: 'Bygga nav?' }), el('p', { 'data-no-tr': '', text: A.name }),
    el('p', { text: 'Engångskostnad ' + money(c.one) + ', sedan ' + money(c.month) + ' i månaden.' }),
    el('div', { class: 'dlg-actions' }, btn('Bygg', 'hubok', { class: 'btn primary', 'data-id': sh.id }), btn('Avbryt', 'close', { class: 'btn' }))];
}
function seasonBars(season, cur) {
  const mx = Math.max(...season), s = svg('svg', { viewBox: '0 0 240 44', class: 'season', role: 'img', 'aria-label': 'Säsong' });
  season.forEach((v, i) => { const h = Math.max(2, (v / mx) * 36); s.append(svg('rect', { x: i * 20 + 3, y: 38 - h, width: 14, height: h, rx: 2, class: i === cur ? 'bar-cur' : 'bar' })); });
  'JFMAMJJASOND'.split('').forEach((ch, i) => s.append(svg('text', { x: i * 20 + 10, y: 44, 'text-anchor': 'middle', 'font-size': 6, text: ch, 'data-no-tr': '' })));
  return s;
}
// Konkurrenterna på sträckan: turer, pris per klass, standard och beläggning.
export function rivalTable(rivals, d) {
  return el('ul', { class: 'rivals' }, rivals.map(({ al, r }) => {
    const svc = ['minimal', 'låg', 'normal', 'hög', 'högsta'][al.inv.service];
    const classes = [r.p.E ? 'Eko ' + fare(r.p.E) : null, hasClass(al, r, 'W') ? 'Premium eko ' + fare(r.p.W || r.p.E * 1.45) : null, hasClass(al, r, 'B') ? 'Business ' + fare(r.p.B) : null, hasClass(al, r, 'F') ? 'Första ' + fare(r.p.F) : null].filter(Boolean);
    return el('li', { class: al.id === 'P' ? 'me' : '' }, logo(al, 24),
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: al.name }), el('small', { text: r.freq + ' turer/v · service ' + svc + (r.st ? ' · ' + pct(r.st.load) + ' fullt' : '') }), el('small', { text: classes.join(' · ') })));
  }));
}
const hasClass = (al, r, c) => al.fleet.some((p) => p.r === r.id && p.cab[c] > 0);

function openForm(sh, A, B, y) {
  const P = me(), d = distKm(A, B);
  const idle = P.fleet.filter((p) => !p.r && !(p.del > S.g.m));
  const fit = idle.filter((p) => flyOk(W.types[p.t], A, B, y));
  const box = el('div', { class: 'open-form' }, el('h3', { class: 'sub-h', text: 'Öppna linje' }),
    el('p', { class: 'muted' }, el('span', { text: 'Från ditt nav ' }), el('b', { 'data-no-tr': '', text: A.name + ' (' + cityName(A.city) + ')' }), el('span', { text: '. Linjer kan bara gå från ett nav; byt nav överst på kartan.' })));
  if (!fit.length) {
    // varför (användaren 2026-12-19: A70 London–New York): en rad per typ med det som stoppar den
    const why = (t) => d > t.range ? `räcker ${int(t.range)} km, sträckan är ${int(d)} km`
      : A.runway < t.runway ? `banan på ${A.name} är ${int(A.runway)} m, behöver ${int(t.runway)} m`
      : B.runway < t.runway ? `banan på ${B.name} är ${int(B.runway)} m, behöver ${int(t.runway)} m`
      : `får inte flyga kortare än ${int(minDist(t))} km`;
    box.append(el('p', { class: 'muted', text: idle.length ? 'Inget av dina lediga plan passar här:' : 'Du har inget ledigt plan. Köp eller flytta ett plan under Flotta.' }),
      idle.length ? el('ul', { class: 'why-list' }, [...new Set(idle.map((p) => p.t))].map((id) => el('li', {}, el('b', { 'data-no-tr': '', text: typeName(id) + ': ' }), el('span', { text: why(W.types[id]) })))) : null,
      btn('Till Flotta', 'gofleet', { class: 'btn' }));
    return box;
  }
  if (!fit.some((p) => p.id === sh.plane)) sh.plane = fit[0].id;
  const pl = P.fleet.find((p) => p.id === sh.plane), t = W.types[pl.t];
  const mx = maxTrips(d, t, y);
  if (!sh.freq || sh.freq > mx) sh.freq = Math.min(mx, 7);
  const sug = suggestPrices(A.id, B.id, y);
  if (!sh.pE) sh.pE = sug.E;
  const prices = { E: sh.pE, B: Math.round(sh.pE * classMult('B', d)), F: Math.round(sh.pE * CLASS_MULT.F) };
  const est = routeEstimate(S.g, P, A.id, B.id, pl.t, pl.preset, sh.freq, prices);
  box.append(
    el('label', { class: 'field' }, el('span', { text: 'Plan' }), el('select', { 'data-on': 'oplane' }, fit.map((p) => el('option', { value: p.id, selected: p.id === sh.plane ? true : null, 'data-no-tr': '', text: typeName(p.t) + ' · ' + seatsOf(p.cab) + ' platser' })))),
    slider({ label: 'Turer per vecka (tur och retur)', act: 'ofreq', value: sh.freq, min: 1, max: mx, text: sh.freq + ' av ' + mx }),
    slider({ label: 'Pris ekonomi, enkel resa', act: 'oprice', value: Math.round(sh.pE / sug.E * 100), min: 40, max: 200, text: priceText(sh.pE, sug.E),
      marks: [[70, 'Lågt'], [100, 'Förslag'], [130, 'Högt']] }),
    el('div', { class: 'est' }, kv('Uppskattade resenärer/mån', int(est.pax)), kv('Beläggning', pct(est.load)), kv('Intäkter/mån', money(est.rev)), kv('Kostnader/mån', money(est.cost)),
      kv('Resultat/mån', money(est.profit, { sign: true }), est.profit >= 0 ? 'pos' : 'neg')),
    el('p', { class: 'muted', text: 'Uppskattningen gäller när resenärerna lärt känna dig. Nya linjer tar några månader att växa.' }),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', role: 'switch', 'data-on': 'ocamp', checked: sh.camp ? true : null }), el('span', { text: 'Öppningskampanj' })),
    el('p', { class: 'muted', text: campText(B.cc) }),
    btn('Öppna linjen', 'openroute', { class: 'btn primary' }));
  return box;
}
// Pris med nivå: "1 234 kr · medel (100 %)"
export const priceText = (p, ref) => fare(p) + ' · ' + priceZone(p / ref) + ' (' + Math.round(p / ref * 100) + ' %)';

// Bygga nytt nav: flygplatser där du får bygga, störst ledigt underlag först (efterfrågan som ingen flyger i dag).
function hubPick() {
  const g = S.g, P = me(), y = yearOf(g.m), have = new Set(hubsOf(P));
  const list = W.apList.filter((a) => a.size >= 2 && apOpen(a, y) && !have.has(a.id) && !hubBlock(g, P, a.id))
    .map((a) => ({ a, gap: routeCandidates(g, P, a.id, 8).reduce((s2, c) => s2 + Math.max(0, c.gap), 0), c: hubCost(a.id, y) }))
    .sort((x, z) => z.gap - x.gap).slice(0, 12);
  return [el('h2', { class: 'sheet-title', text: 'Bygg nytt nav' }),
    el('p', { class: 'muted', text: 'Från ett nav kan du öppna linjer, och resenärer kan byta mellan dina linjer där. Före avregleringen bara i hemlandet, efter i hela världsdelen.' }),
    list.length ? el('ul', { class: 'rows' }, list.map(({ a, gap, c }) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'hubq', 'data-id': a.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: a.name }), el('small', { text: money(c.one) + ' + ' + money(c.month) + '/mån · ledigt underlag ' + int(gap) + ' resenärer/mån' })))))) 
      : el('p', { text: 'Det finns ingen flygplats där du kan bygga ett nav just nu.' }),
    el('p', { class: 'muted', text: 'Ledigt underlag: resenärer per månad på de bästa nya linjerna därifrån som ingen flyger i dag.' }),
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
}
export const SHEETS = { airport: airportSheet, hubq: hubConfirm, hubpick: hubPick };
export const ACTS = {
  seg_mapmode: (t, c) => { S.set.view = t.dataset.v; c.render(); },
  seg_mapzoom: (t, c) => { S.set.zoom = t.dataset.v; c.render(); },
  airport: (t, c) => { if (t.dataset.id === hubOf()) return; S.sheet = { kind: 'airport', id: t.dataset.id }; S.sheet2 = null; c.render(); },
  apsearch: (t) => { S.q = t.value; document.getElementById('ap-search')?.replaceChildren(...searchHits(S.q, yearOf(S.g.m))); },
  gofleet: (t, c) => { S.sheet = null; c.go('fleet'); },
  sethub: (t, c) => { S.hub = t.dataset.id; S.sheet = null; S.sheet2 = null; if (S.view !== 'map') c.go('map'); else c.render(); },
  hubq: (t, c) => { S.sheet2 = { kind: 'hubq', id: t.dataset.id }; c.render(); },
  hubpick: (t, c) => { S.sheet = { kind: 'hubpick' }; S.sheet2 = null; c.render(); },
  hubok: (t, c) => {
    const why = openHub(S.g, me(), t.dataset.id);
    if (why) { S.sheet2 = null; c.render(); c.toast(why === 'cash' ? 'Kassan räcker inte' : 'Det gick inte'); return; }
    S.hub = t.dataset.id; S.sheet2 = null; S.sheet = null; c.persist(); c.render(); c.toast('Navet är byggt');
  },
  ocamp: (t, c) => { S.sheet.camp = t.checked; c.render(); },
  oplane: (t, c) => { S.sheet.plane = t.value; S.sheet.freq = 0; c.render(); },
  ofreq_set: (v, t) => { S.sheet.freq = Math.max(1, Math.round(v)); return S.sheet.freq + ' av ' + t.max; },
  oprice_set: (v) => { const sh = S.sheet, sug = suggestPrices(hubOf(), sh.id, yearOf(S.g.m)); sh.pE = Math.max(5, Math.round(sug.E * v / 100)); return priceText(sh.pE, sug.E); },
  ofreq: (t, c) => { S.sheet.freq = Math.max(1, S.sheet.freq + +t.dataset.d); c.render(); },
  oprice: (t, c) => { S.sheet.pE = Math.max(5, Math.round(S.sheet.pE * (+t.dataset.d > 0 ? 1.05 : 0.95))); c.render(); },
  openroute: (t, c) => {
    const sh = S.sheet, P = me(), hub = hubOf(), d = distKm(W.airports[hub], W.airports[sh.id]);
    const r = addRoute(S.g, P, hub, sh.id, [sh.plane], sh.freq, { E: sh.pE, B: Math.round(sh.pE * classMult('B', d)), F: Math.round(sh.pE * CLASS_MULT.F) });
    if (!r) { c.toast('Linjer kan bara gå från ett nav'); return; }
    // öppningskampanj: introduktionspris −35 % i 6 månader, och reklam i landet i 3 månader om ingen redan pågår
    let msg = '';
    if (sh.camp) {
      campaign(S.g, P, 'promo', r.id, 35, 6);
      const cc = W.airports[sh.id].cc;
      if (!(P.camp && P.camp[cc] > S.g.m)) msg = campaign(S.g, P, 'ad', cc, 0, 3) ? 'Kampanjen startar' : 'Kassan räcker inte till reklamen';
    }
    S.sheet = { kind: 'route', id: r.id };
    c.persist(); c.render(); if (msg) c.toast(msg);
  },
};
