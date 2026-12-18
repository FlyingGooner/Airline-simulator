// views/hub.js – fliken Karta: basen med karta eller lista, utforska linjer och flygplatsens lager (underlag, konkurrenter, öppna linje).
import { W, yearOf, distKm, marketInfo, routeEstimate, routeCandidates, airportStats, suggestPrices, maxTrips, canFly, addRoute, apOpen, classMult, CLASS_MULT, seatsOf } from '../sim.js';
import { S, el, btn, card, money, fare, int, pct, me, apName, cityName, typeName, seg, logo, kv, svg, country } from '../ui.js';
import { bounds, drawMap } from '../map.js';

const myRouteTo = (P, a, b) => P.routes.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
const hubOf = () => S.hub || me().home;

export function render() {
  const P = me(), hub = hubOf(), A = W.airports[hub], y = yearOf(S.g.m);
  const cands = routeCandidates(S.g, P, hub, 14);
  const mine = P.routes.filter((r) => r.a === hub || r.b === hub);
  const head = el('header', { class: 'hub-head' },
    el('div', { class: 'hub-id' }, logo(P, 36), el('div', {}, el('b', { 'data-no-tr': '', text: P.name }), el('small', { 'data-no-tr': '', text: A.name + ' · ' + W.cities[A.city].name }))),
    seg('mapmode', [['map', 'Karta'], ['list', 'Lista']], S.set.view));
  const out = [head];
  if (S.set.view === 'map') {
    const near = cands.filter((c) => distKm(A, W.airports[c.ap]) < 2500).slice(0, 8);
    const ids = [hub, ...mine.map((r) => (r.a === hub ? r.b : r.a)), ...(near.length >= 3 ? near : cands.slice(0, 6)).map((c) => c.ap)];
    const all = P.routes.map((r) => ({ a: r.a, b: r.b, cls: 'mine' }));
    const rivals = [];
    for (const al of Object.values(S.g.al)) if (al.id !== 'P' && !al.dead) for (const r of al.routes) if (r.a === hub || r.b === hub) rivals.push({ a: r.a, b: r.b, cls: 'rival' });
    const dots = [...new Set(ids)].map((id) => ({ id, cls: id === hub ? 'hub' : mine.some((r) => r.a === id || r.b === id) ? 'mine' : 'cand', label: W.cities[W.airports[id].city].name }));
    out.push(card('map-card', drawMap(bounds(ids), [...rivals.slice(0, 60), ...all], dots, hub),
      el('p', { class: 'legend' }, el('span', { class: 'lg mine', text: 'Dina linjer' }), el('span', { class: 'lg rival', text: 'Konkurrenter' }), el('span', { class: 'lg cand', text: 'Möjliga mål' }))));
  }
  if (mine.length) out.push(card('', el('h2', { text: 'Dina linjer härifrån' }), el('ul', { class: 'rows' }, mine.map((r) => {
    const other = r.a === hub ? r.b : r.a, st = r.st;
    return el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'route', 'data-id': r.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(W.airports[other].city) }), el('small', { text: st ? int(st.pax) + ' resenärer · ' + pct(st.load) : 'Ny linje' })),
      st ? el('span', { class: 'amt ' + (st.profit >= 0 ? 'pos' : 'neg'), text: money(st.profit, { sign: true }) }) : null));
  }))));
  out.push(card('', el('h2', { text: 'Utforska nya linjer' }),
    el('p', { class: 'muted', text: 'Resenärer per månad mellan städerna och platser som redan finns. Störst outnyttjat underlag först.' }),
    el('ul', { class: 'rows' }, cands.map((c) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'airport', 'data-id': c.ap },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(c.city) }), el('small', { text: int(c.monthly) + ' resenärer/mån · ' + int(c.seats) + ' platser' })),
      el('span', { class: 'km', text: int(distKm(A, W.airports[c.ap])) + ' km' }))))),
    el('input', { type: 'search', class: 'search', placeholder: 'Sök flygplats eller stad', value: S.q || '', 'data-live': 'apsearch', autocomplete: 'off' }),
    el('ul', { class: 'rows', id: 'ap-search' }, searchHits(S.q, y))));
  return out;
}
function searchHits(q, y) {
  q = (q || '').trim().toLowerCase();
  if (!q) return [];
  return W.apList.filter((a) => apOpen(a, y) && a.id !== hubOf() && (a.name.toLowerCase().includes(q) || W.cities[a.city].name.toLowerCase().includes(q) || a.id.toLowerCase() === q)).slice(0, 8)
    .map((a) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'airport', 'data-id': a.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: a.name }), el('small', { 'data-no-tr': '', text: W.cities[a.city].name + ', ' + country(a.cc) })))));
}

/* ---------- Flygplatsens lager: underlag, konkurrenter och öppna linje ---------- */
function airportSheet(sh) {
  const g = S.g, P = me(), hub = hubOf(), B = W.airports[sh.id], A = W.airports[hub], y = yearOf(g.m);
  const info = marketInfo(g, hub, sh.id), stats = airportStats(g, sh.id);
  const mine = myRouteTo(P, hub, sh.id);
  const out = [
    el('h2', { class: 'sheet-title', 'data-no-tr': '', text: B.name }),
    el('p', { class: 'muted', 'data-no-tr': '', text: W.cities[B.city].name + ', ' + country(B.cc) }),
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
  out.push(el('h3', { class: 'sub-h', text: 'Flygplatsen förra månaden' }),
    el('p', { class: 'muted', text: int(stats.pax) + ' resenärer · ' + int(stats.deps) + ' avgångar' }),
    stats.dest.length ? el('p', { class: 'muted', 'data-no-tr': '', text: stats.dest.slice(0, 6).map(([c]) => cityName(c)).join(', ') }) : null,
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' })));
  return out;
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
    const classes = [r.p.E ? 'Eko ' + fare(r.p.E) : null, hasClass(al, r, 'B') ? 'Business ' + fare(r.p.B) : null, hasClass(al, r, 'F') ? 'Första ' + fare(r.p.F) : null].filter(Boolean);
    return el('li', { class: al.id === 'P' ? 'me' : '' }, logo(al, 24),
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: al.name }), el('small', { text: r.freq + ' turer/v · service ' + svc + (r.st ? ' · ' + pct(r.st.load) + ' fullt' : '') }), el('small', { text: classes.join(' · ') })));
  }));
}
const hasClass = (al, r, c) => al.fleet.some((p) => p.r === r.id && p.cab[c] > 0);

function openForm(sh, A, B, y) {
  const P = me(), d = distKm(A, B);
  const idle = P.fleet.filter((p) => !p.r && !(p.del > S.g.m));
  const fit = idle.filter((p) => canFly(W.types[p.t], A, B, y));
  const box = el('div', { class: 'open-form' }, el('h3', { class: 'sub-h', text: 'Öppna linje' }));
  if (!fit.length) {
    box.append(el('p', { class: 'muted', text: idle.length ? 'Inget av dina lediga plan når hit (räckvidd eller banlängd).' : 'Du har inget ledigt plan. Köp eller flytta ett plan under Flotta.' }), btn('Till Flotta', 'gofleet', { class: 'btn' }));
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
    stepper('Turer per vecka (tur och retur)', String(sh.freq) + ' av ' + mx, 'ofreq'),
    stepper('Pris ekonomi, enkel resa', fare(sh.pE) + ' (förslag ' + fare(sug.E) + ')', 'oprice'),
    el('div', { class: 'est' }, kv('Uppskattade resenärer/mån', int(est.pax)), kv('Beläggning', pct(est.load)), kv('Intäkter/mån', money(est.rev)), kv('Kostnader/mån', money(est.cost)),
      kv('Resultat/mån', money(est.profit, { sign: true }), est.profit >= 0 ? 'pos' : 'neg')),
    el('p', { class: 'muted', text: 'Uppskattningen gäller när resenärerna lärt känna dig. Nya linjer tar några månader att växa.' }),
    btn('Öppna linjen', 'openroute', { class: 'btn primary' }));
  return box;
}
const stepper = (label, value, act) => el('div', { class: 'stepper' }, el('span', { class: 'st-label', text: label }),
  el('div', { class: 'st-row' }, btn('−', act, { class: 'icon-btn', 'data-d': -1, 'aria-label': 'Minska' }), el('b', { text: value }), btn('+', act, { class: 'icon-btn', 'data-d': 1, 'aria-label': 'Öka' })));

export const SHEETS = { airport: airportSheet };
export const ACTS = {
  seg: (t, c) => { if (t.dataset.name === 'mapmode') { S.set.view = t.dataset.v; c.render(); } else if (ACTS['seg_' + t.dataset.name]) ACTS['seg_' + t.dataset.name](t, c); },
  airport: (t, c) => { if (t.dataset.id === hubOf()) return; S.sheet = { kind: 'airport', id: t.dataset.id }; S.sheet2 = null; c.render(); },
  apsearch: (t) => { S.q = t.value; document.getElementById('ap-search')?.replaceChildren(...searchHits(S.q, yearOf(S.g.m))); },
  gofleet: (t, c) => { S.sheet = null; c.go('fleet'); },
  oplane: (t, c) => { S.sheet.plane = t.value; S.sheet.freq = 0; c.render(); },
  ofreq: (t, c) => { S.sheet.freq = Math.max(1, S.sheet.freq + +t.dataset.d); c.render(); },
  oprice: (t, c) => { S.sheet.pE = Math.max(5, Math.round(S.sheet.pE * (+t.dataset.d > 0 ? 1.05 : 0.95))); c.render(); },
  openroute: (t, c) => {
    const sh = S.sheet, P = me(), hub = hubOf(), d = distKm(W.airports[hub], W.airports[sh.id]);
    const r = addRoute(S.g, P, hub, sh.id, [sh.plane], sh.freq, { E: sh.pE, B: Math.round(sh.pE * classMult('B', d)), F: Math.round(sh.pE * CLASS_MULT.F) });
    S.sheet = { kind: 'route', id: r.id };
    c.persist(); c.render();
  },
};
