// views/fleet.js – fliken Flotta: dina plan, köp nya och begagnade, byt kabin, sälj.
import { cabinAge, refitName, refitCost, refitOk, refitPlane, distKm, minDist, W, yearOf, leaseFee, loanRate, inflation, buyoutPrice, buyoutLease, buyoutMany, typeAvail, cabinSeats, newPlanePrice, buyNew, usedMarket, usedPrice, buyUsed, sellPlane, saleNet, planeLoanPayoff, planeValue, fuelPrice, rating, BUSINESS_YEAR, replacementType, orderReplacement, renewSaving, swapPlan, doSwaps, replaceable, orderReplacements, orderFor, flyOk, autoCabin, commonTypes, replaceablePlanes, replaceMany } from '../sim.js';
import { launchCard } from './report.js';
import { S, el, btn, card, money, int, pct, me, typeName, cityName, kv, seg, svg, monthName, haulTag, fitNote } from '../ui.js';

const cabText = (cab) => [cab.F ? cab.F + ' F' : null, cab.B ? cab.B + ' B' : null, cab.W ? cab.W + ' PE' : null, cab.E + ' E'].filter(Boolean).join(' · ');
const SIZE = { prop: 'propeller', turbo: 'turboprop', region: 'regionaljet', jet: 'jetplan', wide: 'bredkropp', jumbo: 'jumbo' };

// Kassa mot kostnad vid köp: stapel (del av kassan som går åt), kassa efter köpet och vad det betyder.
function payBox(P, now, monthly, sale = 0) {
  const after = P.cash - now + sale, L = P.last, out = L ? Math.max(1, L.rev - L.ebitda + (L.interest || 0) + (L.amort || 0) + monthly) : 0;
  const share = P.cash > 0 ? Math.min(1, Math.max(0, now - sale) / P.cash) : now > sale ? 1 : 0;
  const bar = el('span', { class: 'cash-used ' + (after < 0 ? 'neg' : share > 0.6 ? 'warn' : 'ok') }); bar.style.width = Math.round(share * 100) + '%';
  const mo = out ? Math.floor(after / out) : null;
  let msg, cls;
  if (after < 0) { msg = 'Kassan räcker inte. Välj lån eller leasing, eller färre plan.'; cls = 'neg'; }
  else if (mo != null && mo < 2) { msg = 'Tunt: kassan efter köpet räcker till mindre än två månaders kostnader.'; cls = 'warn'; }
  else if (mo != null) { msg = mo >= 24 ? 'Kassan efter köpet räcker till mer än två års kostnader.' : 'Kassan efter köpet räcker till ungefär ' + mo + ' månaders kostnader.'; cls = mo < 6 ? 'warn' : 'pos'; }
  return el('div', { class: 'paybox' },
    el('div', { class: 'cash-bar', 'aria-hidden': 'true' }, bar),
    el('div', { class: 'est' }, kv('Kassa nu', money(P.cash)), kv('Från kassan nu', money(-now), now > 0 ? 'neg' : ''), sale ? kv('Försäljning av de gamla', money(sale), sale > 0 ? 'pos' : 'neg') : null, kv('Kassa efter köpet', money(after), after < 0 ? 'neg' : ''),
      monthly ? kv('Ny kostnad per månad', money(-monthly), 'neg') : null),
    msg ? el('p', { class: 'pay-msg ' + cls, text: msg }) : null);
}

export function render() {
  const g = S.g, P = me();
  const out = [el('h1', { class: 'title', text: 'Flotta' }),
    el('div', { class: 'btn-row' }, btn('Köp nytt plan', 'buynew', { class: 'btn primary' }), btn('Begagnat', 'buyused', { class: 'btn' }), P.fleet.some((p) => p.r) ? btn('Ersätt', 'mrep', { class: 'btn' }) : null)];
  if (!P.fleet.length) return [...out, card('g-empty', el('p', { text: 'Du har inga plan.' }))];
  const sw = swapPlan(g, P), idle = P.fleet.filter((p) => !p.r && !(p.del > g.m));
  // leasade plan (användaren 2026-12-20): egen knapp, så att de går att hitta och köpa loss
  const leased = P.fleet.filter((p) => p.lease && !(p.del > g.m));
  if (!idle.length && S.fleetSort === 'idle') S.fleetSort = 'type';
  if (!leased.length && S.fleetSort === 'lease') S.fleetSort = 'type';
  const list1 = S.fleetSort === 'idle' || S.fleetSort === 'lease';
  // Lediga plan visas alltid (användaren 2026-12-20: syntes inte när det fanns noll), grå vid noll
  out.push(el('div', { class: 'btn-row' },
    list1 ? btn('Visa alla plan', 'fall', { class: 'btn' }) : null,
    S.fleetSort !== 'idle' ? btn(`Lediga plan (${idle.length})`, 'fidle', { class: 'btn' + (list1 || !idle.length ? '' : ' primary'), disabled: idle.length ? null : true }) : null,
    leased.length && S.fleetSort !== 'lease' ? btn(`Leasade plan (${leased.length})`, 'flease', { class: 'btn' }) : null));
  if (sw.length) out.push(card('', el('p', { class: 'muted', text: 'Lediga plan kan ta över linjen från äldre motsvarande plan, som säljs direkt.' }),
    el('div', { class: 'btn-row' }, btn(`Byt in lediga plan (${sw.length})`, 'swapq', { class: 'btn primary' }))));
  if (!S.leaseSel) S.leaseSel = [];
  const sort = S.fleetSort || 'type', age = (p) => Math.max(0, Math.round((g.m - p.built) / 12)), repl = new Set(P.fleet.filter((p) => p.rep).map((p) => p.rep));
  const row = (p, flat) => {
    const r = p.r && P.routes.find((x) => x.id === p.r), worn = !(p.del > g.m) && (age(p) >= 22 || p.cond < 0.6);
    const where = p.del > g.m ? 'levereras om ' + (p.del - g.m) + ' mån' : r ? cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) : 'ledigt';
    const pick = sort === 'lease' && p.lease ? el('label', { class: 'sel-box' }, el('input', { type: 'checkbox', 'data-on': 'lsel', 'data-id': p.id, 'aria-label': 'Markera', checked: S.leaseSel.includes(p.id) ? true : null })) : null;
    return el('li', { class: pick ? 'sel-row' : null }, pick, el('button', { type: 'button', class: 'row', 'data-act': 'plane', 'data-id': p.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': r ? '' : null, text: where }),
        flat ? el('small', { 'data-no-tr': '', text: typeName(p.t) }) : null,
        el('small', { class: worn ? 'neg' : null, text: age(p) + ' år · skick ' + pct(p.cond) + (flat ? '' : ' · ' + cabText(p.cab)) }),
        p.lease ? el('small', { class: 'muted', text: 'Leasat · ' + money(p.lease.fee) + '/mån' }) : null,
        p.lease && sort === 'lease' ? el('small', { class: 'muted' }, el('span', { text: 'Köp loss kontant' }), el('span', { 'data-no-tr': '', text: ': ' + money(buyoutPrice(g, p)) })) : null,
        p.lease && sort === 'lease' ? (() => { const sv = buyoutSave(g, P, p, 'cash'); return el('small', { class: sv > 0 ? 'pos' : 'neg' }, el('span', { text: sv > 0 ? 'Sparar' : 'Kostar mer' }), el('span', { 'data-no-tr': '', text: ' ' + money(Math.abs(sv)) + '/' }), el('span', { text: 'mån' })); })() : null,
        repl.has(p.id) ? el('small', { class: 'muted', text: 'Ersättare beställd' }) : null,
        p.rf ? el('small', { class: 'muted', text: 'Renoverat ' + monthName(p.rf) }) : null),
      el('span', { class: 'chev', 'aria-hidden': 'true', text: '›' })));
  };
  if (sort === 'idle') {
    out.push(card('', el('h2', { text: 'Lediga plan' }), el('p', { class: 'muted', text: 'Sätt in dem på en ny linje under Karta, på en linje du har under Linjer, byt in dem mot äldre plan eller sälj dem.' }),
      idle.length > 1 ? el('div', { class: 'btn-row' }, btn(`Sälj alla lediga (${idle.length})`, 'sellallq', { class: 'btn danger' })) : null,
      el('ul', { class: 'rows' }, idle.sort((a, b) => b.built - a.built).map((p) => row(p, true)))));
    return out;
  }
  if (sort === 'lease') {
    S.leaseSel = S.leaseSel.filter((id) => leased.some((p) => p.id === id));
    out.push(selCard(g, P, leased));
    out.push(card('', el('h2', { text: 'Leasade plan' }), el('p', { class: 'muted', text: 'Billigast att köpa loss kontant först. Markera flera för att köpa loss dem på en gång, eller tryck på ett plan för att se det.' }),
      el('div', { class: 'est' }, kv('Leasade plan', String(leased.length)), kv('Hyra totalt', money(leased.reduce((t, p) => t + p.lease.fee, 0)) + '/mån'), kv('Köpa loss alla', money(leased.reduce((t, p) => t + buyoutPrice(g, p), 0))), kv('Sparar om alla köps loss', money(leased.reduce((t, p) => t + buyoutSave(g, P, p, 'cash'), 0), { sign: true }) + '/mån', 'pos')),
      el('ul', { class: 'rows' }, leased.sort((a, b) => buyoutPrice(g, a) - buyoutPrice(g, b)).map((p) => row(p, true)))));
    return out;
  }
  out.push(seg('fsort', [['type', 'Typ'], ['cond', 'Skick'], ['age', 'Ålder']], sort));
  // en rad per plantyp (användaren 2026-12-19): antal, ålder och skick som intervall; tryck för att se planen
  const groups = {};
  for (const p of P.fleet) (groups[p.t] = groups[p.t] || []).push(p);
  const byPlane = sort === 'cond' ? (a, b) => (a.del > g.m) - (b.del > g.m) || a.cond - b.cond || a.built - b.built : (a, b) => (a.del > g.m) - (b.del > g.m) || a.built - b.built || a.cond - b.cond;
  const live = (l) => l.filter((p) => !(p.del > g.m));
  const gs = Object.entries(groups).map(([tid, list]) => ({ tid, list: list.sort(byPlane), live: live(list) }));
  const minC = (x) => (x.live.length ? Math.min(...x.live.map((p) => p.cond)) : 2), maxA = (x) => (x.live.length ? Math.max(...x.live.map(age)) : -1);
  if (sort === 'cond') gs.sort((a, b) => minC(a) - minC(b)); else if (sort === 'age') gs.sort((a, b) => maxA(b) - maxA(a));
  const open = S.fleetOpen || (S.fleetOpen = []), span = (lo, hi, f) => (lo === hi ? f(lo) : f(lo) + '–' + f(hi));
  for (const x of gs) {
    const t = W.types[x.tid], L = x.live, isOpen = open.includes(x.tid), onRoute = L.some((p) => p.r);
    const worn = L.filter((p) => age(p) >= 22 || p.cond < 0.6).length, coming = x.list.length - L.length, free = L.filter((p) => !p.r).length;
    const ages = L.map(age), conds = L.map((p) => p.cond);
    const info = L.length ? span(Math.min(...ages), Math.max(...ages), String) + ' år · skick ' + span(Math.min(...conds), Math.max(...conds), (v) => pct(v).replace(' %', '')) + ' %' : '';
    const nl = L.filter((p) => p.lease).length;
    const flags = [worn ? worn + (worn === 1 ? ' slitet' : ' slitna') : null, free ? free + (free === 1 ? ' ledigt' : ' lediga') : null, nl ? nl + ' leasade' : null, coming ? coming + ' levereras' : null].filter(Boolean).join(' · ');
    out.push(card('', el('button', { type: 'button', class: 'type-head type-toggle', 'data-act': 'ftype', 'data-id': x.tid, 'aria-expanded': isOpen ? 'true' : 'false' },
      planeIcon(t),
      el('div', { class: 'row-main' }, el('h2', {}, el('span', { 'data-no-tr': '', text: typeName(x.tid) }), haulTag(t)),
        el('p', { class: 'muted', text: x.list.length + ' st · ' + SIZE[t.size] }),
        info ? el('p', { class: worn ? 'neg' : 'muted', text: info }) : null,
        flags ? el('p', { class: 'muted', text: flags }) : null),
      el('span', { class: 'chev', 'aria-hidden': 'true', text: isOpen ? '▾' : '›' })),
      onRoute ? el('div', { class: 'btn-row' }, btn(worn ? `Ersätt slitna (${worn})` : 'Ersätt', 'frepl', { class: 'btn small', 'data-id': x.tid })) : null,   // knapp per typ (användaren 2026-12-19)
      isOpen ? el('ul', { class: 'rows' }, x.list.map((p) => row(p, false))) : null));
  }
  return out;
}
// Planets siluett (SPEC: Plantyper): kropp, vinge, stjärt och motorer efter typ.
export function planeIcon(t) {
  const s = svg('svg', { viewBox: '0 0 120 40', class: 'plane-icon', 'aria-hidden': 'true' });
  const L = t.wide ? 112 : t.size === 'prop' || t.size === 'turbo' ? 84 : 100, H = t.wide ? 9 : 6, x0 = (120 - L) / 2;
  s.append(svg('path', { d: `M${x0} 22 q0 -${H} 10 -${H} L${x0 + L - 12} ${22 - H} q12 0 12 ${H / 1.5} q-2 ${H / 2} -12 ${H / 2} L${x0 + 10} 22 Z`, class: 'fus' }),
    svg('path', { d: `M${x0 + 4} ${22 - H} L${x0 - 2} ${6} L${x0 + 8} ${6} L${x0 + 18} ${22 - H} Z`, class: 'tail' }),
    svg('path', { d: `M${x0 + L * 0.42} 21 L${x0 + L * 0.3} 34 L${x0 + L * 0.38} 34 L${x0 + L * 0.58} 21 Z`, class: 'wing' }));
  if (t.deck2) s.append(svg('path', { d: `M${x0 + L - 40} ${22 - H} q8 -6 22 -2 L${x0 + L - 14} ${22 - H} Z`, class: 'fus' }));
  if (t.mount === 'r') s.append(svg('rect', { x: x0 + 14, y: 22 - H - 1, width: 12, height: 4, rx: 2, class: 'eng' }));
  else for (let i = 0; i < Math.min(2, Math.ceil(t.engines / 2)); i++) s.append(svg('rect', { x: x0 + L * (0.36 - i * 0.06), y: 25 + i * 3, width: 9, height: 4, rx: 2, class: t.size === 'prop' || t.size === 'turbo' ? 'prop' : 'eng' }));
  return s;
}

function buySheet(sh) {
  const g = S.g, P = me(), y = yearOf(g.m);
  // sh.r: plan till en full linje (rådet "behöver ett plan till"): bara typer som klarar sträckan, sätts in direkt
  const fr = sh.r && P.routes.find((x) => x.id === sh.r), A = fr && W.airports[fr.a], B = fr && W.airports[fr.b];
  const types = W.typeList.filter((t) => typeAvail(t, y) && (!fr || flyOk(t, A, B, y)));
  const out = [el('h2', { class: 'sheet-title', text: fr ? 'Plan till linjen' : 'Köp nytt plan' }),
    fr ? el('p', { 'data-no-tr': '', text: cityName(A.city) + ' – ' + cityName(B.city) + ' · ' + int(distKm(A, B)) + ' km' }) : null,
    el('p', { class: 'muted', text: 'Kassa ' + money(P.cash) + ' · kreditbetyg ' + rating(g, P) })];
  if (fr) out.push(el('p', { class: 'muted', text: 'Bara plan som klarar sträckan. Planet sätts in på linjen direkt och turerna ökas.' }));
  const credit = rating(g, P) !== 'CCC', loanDown = (t) => newPlanePrice(t, 1) * 0.2;
  const afford = (t) => newPlanePrice(t) <= P.cash ? ['ok', 'Ryms i kassan'] : !credit ? ['no', 'Kassan räcker inte'] : loanDown(t) <= P.cash ? ['mid', 'Med lån'] : ['mid', 'Bara leasing'];
  if (!sh.t || !types.some((t) => t.id === sh.t)) {
    out.push(el('ul', { class: 'rows' }, types.map((t) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'pickt', 'data-id': t.id },
      planeIcon(t), el('span', { class: 'row-main' }, el('b', {}, el('span', { 'data-no-tr': '', text: typeName(t.id) }), haulTag(t), t.from >= y - 1 ? el('span', { class: 'tag-new', text: 'Nyhet' }) : null),
        el('small', { text: t.seats + ' platser · ' + (minDist(t) ? int(minDist(t)) + '–' : '') + int(t.range) + ' km · ' + SIZE[t.size] }),
        el('small', { text: 'bränsle ' + fuelSeat(t, y) + ' per plats och timme · ' + money(newPlanePrice(t)) }),
        replaceable(g, P, t).length ? el('small', { class: 'repl-hint', text: `Kan ersätta ${replaceable(g, P, t).length} äldre plan` }) : null,
        el('span', { class: 'afford ' + afford(t)[0], text: afford(t)[1] })))))),
      el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' })));
    return out;
  }
  const t = W.types[sh.t], cand = fr ? [] : replaceable(g, P, t, sh.from);
  // ersätta äldre plan (användaren 2026-12-19): förval ersätt och sälj, alla som typen kan ersätta
  if (!cand.length) sh.rep = 'no'; else if (!sh.rep) { sh.rep = 'sell'; sh.n = cand.length; }
  const repl = sh.rep !== 'no';
  if (repl) sh.n = Math.min(sh.n || cand.length, cand.length);
  sh.n = sh.n || 1; sh.preset = autoCabin(t); sh.pay = sh.pay || (fr ? 'lease' : 'loan');   // plan till en linje: leasing som förval (användaren 2026-12-20)
  const nOpts = repl ? [...new Set([1, 2, 3, 5, cand.length].filter((v) => v <= cand.length))].sort((a, b) => a - b).map((v) => [String(v), v === cand.length && v > 1 ? 'Alla ' + v : String(v)]) : [['1', '1'], ['2', '2'], ['3', '3'], ['5', '5']];
  const ageOf = (p) => Math.round((g.m - p.built) / 12), where = (p) => { const r = p.r && P.routes.find((x) => x.id === p.r); return r ? cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) : 'ledigt'; };
  const price = newPlanePrice(t, sh.n) * sh.n, down = sh.pay === 'loan' ? price * 0.2 : price, cab = cabinSeats(t, sh.preset, y);
  out.push(el('div', { class: 'type-head' }, planeIcon(t), el('div', {}, el('h3', {}, el('span', { 'data-no-tr': '', text: typeName(t.id) }), haulTag(t)), el('p', { class: 'muted', text: 'Tillverkas till ' + t.to + ' · bana ' + int(t.runway) + ' m · ' + int(t.speed) + ' km/h' + (minDist(t) ? ' · linjer från ' + int(minDist(t)) + ' km' : '') }))),
    launchCard(t),
    cand.length ? el('h3', { class: 'sub-h', text: 'Ersätta äldre plan' }) : null,
    cand.length ? seg('brep', [['sell', 'Ersätt och sälj'], ['keep', 'Ersätt, behåll'], ['no', 'Bara köpa']], sh.rep) : null,
    cand.length ? el('p', { class: 'muted', text: sh.rep === 'sell' ? 'De nya planen tar över de gamlas linjer direkt, och de gamla säljs.' : sh.rep === 'keep' ? 'De nya planen tar över de gamlas linjer direkt. De gamla blir lediga under Flotta.' : 'Nya plan utan linje. De står lediga under Flotta.' }) : null,
    repl ? el('ul', { class: 'rows' }, cand.slice(0, sh.n).map((p) => el('li', {}, el('div', { class: 'row static' }, el('span', { class: 'row-main' },
      el('b', { 'data-no-tr': p.r ? '' : null, text: where(p) }), el('small', { text: typeName(p.t) + ' · ' + ageOf(p) + ' år · skick ' + pct(p.cond) })))))) : null,
    el('h3', { class: 'sub-h', text: 'Antal' }), seg('bn', nOpts, String(sh.n)),
    el('div', { class: 'est' }, kv('Kabin', cabText(cab))),
    el('p', { class: 'muted', text: y < BUSINESS_YEAR && cab.F ? 'Inredningen följer plantypen. F = första klass; business class kommer 1979.' : cab.W ? 'Inredningen följer plantypen. PE = premium ekonomi.' : 'Inredningen följer plantypen.' }),
    el('h3', { class: 'sub-h', text: 'Betalning' }), seg('bpay', [['loan', 'Lån 80 %'], ['lease', 'Leasa'], ['cash', 'Kontant']], sh.pay),
    sh.pay === 'lease' ? el('div', { class: 'est' }, kv('Avtal', '8 år')) :
    el('div', { class: 'est' }, kv('Pris', money(price)), sh.pay === 'loan' ? kv('Lån på 15 år', money(price - down)) : null),
    !credit && sh.pay !== 'cash' ? el('p', { class: 'pay-msg neg', text: 'Banken lånar inte ut och ingen leasar till er med kreditbetyg CCC. Bara kontant.' }) : null,
    payBox(P, sh.pay === 'lease' ? 0 : down, sh.pay === 'lease' ? leaseFee(t, sh.n, y) * sh.n : sh.pay === 'loan' ? Math.round((price - down) * (Math.max(-3, loanRate(g, P, 'plane') - inflation(y)) / 1200 + 1 / 180)) : 0,
      sh.rep === 'sell' ? cand.slice(0, sh.n).reduce((a, p) => a + saleNet(g, P, p), 0) : 0),
    el('p', { class: 'muted', text: sh.pay === 'lease' ? 'Leasing: ingen skuld och inget värde i bolaget. Hyran går som en kostnad varje månad. Kan lämnas tillbaka i förtid mot tre månaders hyra.' : sh.pay === 'loan' ? 'Lån: planet blir ditt, men skulden och räntan tynger kassan i 15 år.' : 'Kontant: billigast i längden men tar mycket av kassan.' }),
    el('div', { class: 'dlg-actions' }, btn(repl ? `Beställ ${sh.n} ersättare` : 'Köp', 'buyok', { class: 'btn primary' }), btn('Tillbaka', 'pickt', { class: 'btn', 'data-id': '' })));
  return out;
}
const fuelSeat = (t, y) => money(t.burn * fuelPrice(y) / t.seats, { exact: true });
function usedSheet(sh) {
  const g = S.g, P = me(), list = usedMarket(g);
  sh.pay = sh.pay || 'cash';
  return [el('h2', { class: 'sheet-title', text: 'Begagnade plan' }), el('p', { class: 'muted', text: 'Utbudet byts varje kvartal. Äldre plan är billiga men drar mer bränsle och kostar mer i underhåll.' }),
    seg('upay', [['cash', 'Kontant'], ['loan', 'Lån 75 %']], sh.pay),
    list.length ? el('ul', { class: 'rows' }, list.map((u) => el('li', {}, el('div', { class: 'row static' }, planeIcon(W.types[u.t]),
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: typeName(u.t) }), el('small', { text: Math.round((g.m - u.built) / 12) + ' år · skick ' + pct(u.cond) + ' · ' + money(usedPrice(g, u)) }),
        el('span', { class: 'afford ' + (usedPrice(g, u) * (sh.pay === 'loan' && rating(g, P) !== 'CCC' ? 0.25 : 1) <= P.cash ? 'ok' : 'no'), text: usedPrice(g, u) * (sh.pay === 'loan' && rating(g, P) !== 'CCC' ? 0.25 : 1) <= P.cash ? 'Ryms i kassan' : 'Kassan räcker inte' })),
      btn('Köp', 'buyu', { class: 'link', 'data-id': u.id }))))) : el('p', { class: 'muted', text: 'Inga plan till salu just nu.' }),
    el('p', { class: 'muted', text: 'Kassa ' + money(P.cash) }),
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
}
// Ersättare: motsvarande plan som säljs nu. Det tar över linjen direkt och det här planet blir ledigt (grenen med rep gäller bara gamla sparfiler med beställningar på väg).
function replBox(g, P, p, sh) {
  const rep = P.fleet.find((x) => x.rep === p.id), y = yearOf(g.m), out = [el('h3', { class: 'sub-h', text: 'Ersättare' })];
  if (rep) {
    const n = Math.max(0, rep.del - g.m);
    out.push(el('div', { class: 'est' }, kv('Beställd', typeName(rep.t)), kv('Kommer om', n + ' mån')),
      el('p', { class: 'muted', text: 'Det nya planet tar över linjen. Det här planet blir ledigt och du får ett meddelande, så att du kan sälja det eller sätta in det på en ny linje.' }));
    return out;
  }
  const t = replacementType(g, P, p);
  if (!t) return [...out, el('p', { class: 'muted', text: 'Inget motsvarande plan tillverkas just nu.' })];
  const pay = sh.rpay || 'loan', rs = sh.rsell || 'sell', price = newPlanePrice(t), save = renewSaving(g, P, p, t, y);
  const credit = rating(g, P) !== 'CCC';
  out.push(el('div', { class: 'est' }, kv('Motsvarande plan nu', typeName(t.id)), kv('Platser', t.seats + ' (nu ' + (p.cab.E + (p.cab.W || 0) + (p.cab.B || 0) + (p.cab.F || 0)) + ')'),
      save > 0 ? kv('Sparar ungefär', money(save) + '/mån', 'pos') : null),
    seg('rpay', [['loan', 'Lån 80 %'], ['lease', 'Leasa'], ['cash', 'Kontant']], pay),
    el('div', { class: 'est' }, pay === 'lease' ? kv('Hyra', money(leaseFee(t, 1, y)) + '/mån') : kv('Pris', money(price)), null),
    !credit && pay !== 'cash' ? el('p', { class: 'pay-msg neg', text: 'Banken lånar inte ut och ingen leasar till er med kreditbetyg CCC. Bara kontant.' }) : null,
    seg('rsell', [['sell', 'Sälj det här'], ['keep', 'Behåll det här']], rs),
    el('div', { class: 'est' }, pay === 'lease' ? null : kv('Från kassan nu', money(-(pay === 'loan' ? price * 0.2 : price)), 'neg'), rs === 'sell' ? kv('Försäljningen ger', money(saleNet(g, P, p)), saleNet(g, P, p) >= 0 ? 'pos' : 'neg') : null),
    el('div', { class: 'btn-row' }, btn('Ersätt nu', 'replok', { class: 'btn primary' })),
    el('p', { class: 'muted', text: rs === 'sell' ? 'Det nya planet tar över linjen direkt och det här säljs i samma köp.' : 'Det nya planet tar över linjen direkt och det här blir ledigt under Flotta.' }));
  return out;
}
// Byt in lediga plan: vad som ersätter vad och vad försäljningen ger.
// Ersätt plan (användaren 2026-12-19): markera valfria plan (oavsett skick), välj en ersättare som klarar alla deras linjer, köp alla på en gång.
// gammalt eller slitet: minst 15 år eller under 70 % skick (användaren 2026-12-22: en typ som slutat tillverkas gör inte alla dess plan gamla)
const oldOrWorn = (g, p) => (g.m - p.built) / 12 >= 15 || p.cond < 0.7;
function mrepSheet(sh) {
  const g = S.g, P = me(), y = yearOf(g.m), ps = replaceablePlanes(g, P).sort((a, b) => typeName(a.t).localeCompare(typeName(b.t)) || a.built - b.built);
  sh.ids = sh.ids.filter((id) => ps.some((p) => p.id === id));
  const on = new Set(sh.ids), ages = (p) => Math.round((g.m - p.built) / 12);
  const where = (p) => { const r = P.routes.find((x) => x.id === p.r); return cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) + ' · ' + int(kmOf(P, p)) + ' km'; };
  // distans (användaren 2026-12-22): annars blir den längsta linjen kravet för alla markerade
  const base = on.size ? ps.filter((p) => on.has(p.id)) : ps, nb = (k) => base.filter((p) => bandOf(kmOf(P, p)) === k).length;
  const sizes = [...new Set(ps.map((p) => W.types[p.t].size))], nOld = ps.filter((p) => oldOrWorn(g, p)).length;
  // grupperat per typ (användaren 2026-12-19: snyggare): tryck på typen markerar alla, pilen visar planen ett och ett
  const groups = [...new Set(ps.map((p) => p.t))].map((t) => ({ t, list: ps.filter((p) => p.t === t) })), open = sh.open || (sh.open = []);
  const span = (a, b) => (a === b ? String(a) : a + '–' + b);
  const out = [el('h2', { class: 'sheet-title', text: 'Ersätt plan' }), el('p', { class: 'muted', text: 'Markera planen som ska bytas. Ersättaren måste klara alla deras linjer.' }),
    el('div', { class: 'chips mrep-chips' }, nOld ? btn(`Gamla och slitna (${nOld})`, 'mall', { class: 'chip', 'data-k': 'old' }) : null,
      sizes.map((z) => btn(`Alla ${SIZE[z]} (${ps.filter((p) => W.types[p.t].size === z).length})`, 'mall', { class: 'chip', 'data-k': z })),
      on.size ? btn('Avmarkera', 'mall', { class: 'chip', 'data-k': 'none' }) : null),
    el('div', { class: 'chips mrep-chips' }, el('small', { class: 'muted', text: on.size ? 'Behåll bara:' : 'Linjer:' }),
      DIST.map(([k, l]) => (nb(k) ? btn(`${l} (${nb(k)})`, 'mdist', { class: 'chip', 'data-k': k }) : null))),
    el('ul', { class: 'rows mrep-list' }, groups.flatMap(({ t, list }) => {
      const n = list.filter((p) => on.has(p.id)).length, all = n === list.length, isOpen = open.includes(t), A = list.map(ages), C = list.map((p) => Math.round(p.cond * 100));
      const head = el('li', { class: 'mrep-type' }, el('button', { type: 'button', class: 'row pick' + (all ? ' on' : n ? ' part' : ''), 'data-act': 'mtsel', 'data-t': t, 'aria-pressed': all ? 'true' : n ? 'mixed' : 'false' },
        el('span', { class: 'mk', 'aria-hidden': 'true', text: all ? '✓' : n ? '–' : '' }),
        el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: typeName(t) }),
          el('small', { text: (n ? `${n} av ${list.length} markerade` : `${list.length} plan`) + ' · ' + span(Math.min(...A), Math.max(...A)) + ' år · skick ' + span(Math.min(...C), Math.max(...C)) + ' %' }))),
        el('button', { type: 'button', class: 'icon-btn', 'data-act': 'mtopen', 'data-t': t, 'aria-expanded': isOpen ? 'true' : 'false', 'aria-label': isOpen ? 'Dölj planen' : 'Visa planen', text: isOpen ? '▾' : '›' }));
      return [head, ...(isOpen ? list.map((p) => el('li', { class: 'mrep-plane' }, el('button', { type: 'button', class: 'row pick' + (on.has(p.id) ? ' on' : ''), 'data-act': 'msel', 'data-id': p.id, 'aria-pressed': on.has(p.id) ? 'true' : 'false' },
        el('span', { class: 'mk', 'aria-hidden': 'true', text: on.has(p.id) ? '✓' : '' }),
        el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: where(p) }),
          el('small', { class: oldOrWorn(g, p) ? 'neg' : null, text: ages(p) + ' år · skick ' + pct(p.cond) }))))) : [])];
    }))];
  if (!on.size) return [...out, el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
  const types = commonTypes(g, P, sh.ids);
  if (!types.length) return [...out, el('p', { class: 'pay-msg neg', text: 'Inget plan som går att köpa klarar alla de här linjerna. Markera färre.' }), el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
  if (!types.some((t) => t.id === sh.t)) sh.t = types[0].id;
  const t = W.types[sh.t], n = on.size, pay = sh.pay || 'loan', rs = sh.rs || 'sell', credit = rating(g, P) !== 'CCC';
  const price = newPlanePrice(t) * n, down = pay === 'loan' ? price * 0.2 : pay === 'lease' ? 0 : price;
  out.push(el('h3', { class: 'sub-h', text: `Ersättare för ${n} plan` }),
    el('ul', { class: 'rows' }, types.slice(0, 3).map((x) => el('li', {}, el('button', { type: 'button', class: 'row pick' + (x.id === t.id ? ' on' : ''), 'data-act': 'mtype', 'data-id': x.id, 'aria-pressed': x.id === t.id ? 'true' : 'false' },
      el('span', { class: 'mk', 'aria-hidden': 'true', text: x.id === t.id ? '✓' : '' }), planeIcon(x),
      el('span', { class: 'row-main' }, el('b', {}, el('span', { 'data-no-tr': '', text: typeName(x.id) }), haulTag(x)), el('small', { text: x.seats + ' platser · ' + int(x.range) + ' km · ' + money(newPlanePrice(x)) })))))),
    seg('mrs', [['sell', 'Sälj de gamla'], ['keep', 'Behåll de gamla']], rs),
    el('h3', { class: 'sub-h', text: 'Betalning' }), seg('mpay', [['loan', 'Lån 80 %'], ['lease', 'Leasa'], ['cash', 'Kontant']], pay),
    pay === 'lease' ? el('div', { class: 'est' }, kv('Hyra', money(leaseFee(t, 1, y) * n) + '/mån'), kv('Avtal', '8 år')) : el('div', { class: 'est' }, kv('Pris', money(price)), pay === 'loan' ? kv('Lån på 15 år', money(price - down)) : null),
    !credit && pay !== 'cash' ? el('p', { class: 'pay-msg neg', text: 'Banken lånar inte ut och ingen leasar till er med kreditbetyg CCC. Bara kontant.' }) : null,
    payBox(P, down, pay === 'lease' ? leaseFee(t, 1, y) * n : pay === 'loan' ? Math.round((price - down) * (Math.max(-3, loanRate(g, P, 'plane') - inflation(y)) / 1200 + 1 / 180)) : 0,
      rs === 'sell' ? ps.filter((p) => on.has(p.id)).reduce((a, p) => a + saleNet(g, P, p), 0) : 0),
    el('div', { class: 'dlg-actions' }, btn(`Köp ${n} ersättare`, 'mrepok', { class: 'btn primary' }), btn('Stäng', 'close', { class: 'btn' })));
  return out;
}
function swapSheet() {
  const g = S.g, P = me(), sw = swapPlan(g, P), age = (p) => Math.max(0, Math.round((g.m - p.built) / 12));
  const sum = sw.reduce((t, x) => t + x.v - x.loan, 0);
  return [el('h2', { class: 'sheet-title', text: 'Byt in lediga plan' }),
    el('p', { class: 'muted', text: 'Varje ledigt plan tar över linjen från det äldsta motsvarande planet. De gamla säljs direkt; leasade lämnas tillbaka.' }),
    el('ul', { class: 'rows' }, sw.map((x) => {
      const p = P.fleet.find((z) => z.id === x.nw), o = P.fleet.find((z) => z.id === x.old), r = P.routes.find((z) => z.id === x.r);
      return el('li', {}, el('div', { class: 'row static' }, el('span', { class: 'row-main' },
        el('b', { 'data-no-tr': '', text: cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) }),
        el('small', {}, el('span', { text: 'In:' }), el('span', { 'data-no-tr': '', text: ' ' + typeName(p.t) }), el('span', { text: ' · ' + age(p) + ' år' })),
        el('small', {}, el('span', { text: 'Ut:' }), el('span', { 'data-no-tr': '', text: ' ' + typeName(o.t) }), el('span', { text: ' · ' + age(o) + ' år · skick ' + pct(o.cond) })),
        el('small', { class: x.v < 0 ? 'neg' : null, text: o.lease ? (x.v < 0 ? 'Lämnas tillbaka (' + money(x.v) + ')' : 'Lämnas tillbaka') : 'Säljs för ' + money(x.v) + (x.loan ? ', lån ' + money(x.loan) + ' löses' : '') }))));
    })),
    el('div', { class: 'est' }, kv('Till kassan', money(sum, { sign: true }), sum >= 0 ? 'pos' : 'neg')),
    el('div', { class: 'dlg-actions' }, btn('Byt in och sälj', 'swapok', { class: 'btn primary' }), btn('Avbryt', 'close', { class: 'btn' }))];
}
// Vad ett loss-köp sparar per månad i resultatet (användaren 2026-12-20): hyran minus avskrivningen (0,6 % av värdet/mån, som i closeMonth), med lån även minus räntan.
function buyoutSave(g, P, p, pay) {
  const v = planeValue(p, W.types[p.t], g.m), rent = p.lease ? p.lease.fee : 0, dep = v * 0.006;
  const interest = pay === 'loan' ? buyoutPrice(g, p) * 0.8 * loanRate(g, P, 'plane') / 1200 : 0;
  return Math.round(rent - dep - interest);
}
// Markerade leasade plan (användaren 2026-12-20): pris och besparing direkt, köp loss kontant eller med lån 80 %. Står kvar överst när listan skrollas.
function selCard(g, P, leased) {
  const sel = leased.filter((p) => S.leaseSel.includes(p.id)), all = sel.length === leased.length;
  const tools = el('span', { class: 'sel-tools' }, sel.length && !all ? btn('Avmarkera', 'lnone', { class: 'btn small' }) : null, btn(all ? 'Avmarkera alla' : 'Markera alla', all ? 'lnone' : 'lall', { class: 'btn small' }));
  const pay = (act, label, amount, extra) => el('button', { type: 'button', 'data-act': act, ...extra }, el('span', { text: label }), el('b', { 'data-no-tr': '', text: amount }));
  if (!sel.length) return card('sel-sum', el('div', { class: 'sel-head' }, el('p', { class: 'muted', text: 'Markera plan för att köpa loss flera på en gång.' }), tools));
  const price = sel.reduce((t, p) => t + buyoutPrice(g, p), 0), down = sel.reduce((t, p) => t + Math.round(buyoutPrice(g, p) * 0.2), 0);
  const sc = sel.reduce((t, p) => t + buyoutSave(g, P, p, 'cash'), 0), sl = sel.reduce((t, p) => t + buyoutSave(g, P, p, 'loan'), 0), ccc = rating(g, P) === 'CCC';
  return card('sel-sum', el('div', { class: 'sel-head' }, el('h2', { text: sel.length === 1 ? '1 plan markerat' : sel.length + ' plan markerade' }), tools),
    el('div', { class: 'est' }, kv('Kostar kontant', money(price), P.cash < price ? 'neg' : null), kv('Sparar kontant', money(sc, { sign: true }) + '/mån', sc > 0 ? 'pos' : 'neg'),
      ccc ? null : kv('Sparar med lån', money(sl, { sign: true }) + '/mån', sl > 0 ? 'pos' : 'neg')),
    el('div', { class: 'pay2' }, pay('lbuy', 'Kontant', money(price), { class: 'btn primary', 'data-pay': 'cash', disabled: P.cash < price ? true : null }),
      ccc ? null : pay('lbuy', 'Lån 80 %, nu', money(down), { class: 'btn', 'data-pay': 'loan', disabled: P.cash < down ? true : null })),
    P.cash < down ? el('p', { class: 'muted neg', text: 'Kassan räcker inte. Markera färre plan.' }) : null);
}
function planeSheet(sh) {
  const g = S.g, P = me(), p = P.fleet.find((x) => x.id === sh.id);
  if (!p) return [el('p', { text: 'Planet finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const t = W.types[p.t], v = planeValue(p, t, g.m), r = p.r && P.routes.find((x) => x.id === p.r);
  const out = [el('div', { class: 'type-head' }, planeIcon(t), el('div', {}, el('h2', { class: 'sheet-title' }, el('span', { 'data-no-tr': '', text: typeName(p.t) }), haulTag(t)), el('p', { class: 'muted', text: SIZE[t.size] + ' · ' + int(t.range) + ' km' }),
      r ? fitNote(t, distKm(W.airports[r.a], W.airports[r.b])) : null)),
    el('div', { class: 'est' }, kv('Ålder', Math.max(0, Math.round((g.m - p.built) / 12)) + ' år'), kv('Skick', pct(p.cond)), p.lease ? kv('Leasat', money(p.lease.fee) + '/mån till ' + monthName(p.lease.until)) : kv('Värde', money(v)), kv('Kabin', cabText(p.cab)),
      kv('Linje', r ? cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) : p.del > g.m ? 'levereras om ' + (p.del - g.m) + ' mån' : 'ledigt'))];
  if (p.lease && !(p.del > g.m)) {
    const bp = buyoutPrice(g, p), y = yearOf(g.m), lm = Math.round(bp * 0.8 * (Math.max(-3, loanRate(g, P, 'plane') - inflation(y)) / 1200 + 1 / 180)), ccc = rating(g, P) === 'CCC', sc = buyoutSave(g, P, p, 'cash'), sl = buyoutSave(g, P, p, 'loan');
    out.push(el('h3', { class: 'sub-h', text: 'Köpa loss planet' }),
      el('p', { class: 'muted', text: p.lease.until > g.m ? 'Leasingbolaget säljer till marknadsvärdet plus 8 % så länge avtalet gäller. Efter avtalet bara marknadsvärdet.' : 'Avtalet har gått ut: planet kan köpas till marknadsvärdet.' }),
      el('div', { class: 'est' }, kv('Pris', money(bp)), kv('Hyran som försvinner', money(p.lease.fee) + '/mån', 'pos'),
        kv('Sparar kontant', money(sc, { sign: true }) + '/mån', sc > 0 ? 'pos' : 'neg'), ccc ? null : kv('Sparar med lån', money(sl, { sign: true }) + '/mån', sl > 0 ? 'pos' : 'neg'),
        kv('Lån 80 % på 15 år', '≈ ' + money(lm) + '/mån'), kv('Kassa', money(P.cash), P.cash < bp * 0.2 ? 'neg' : null)),
      el('p', { class: 'muted', text: 'Sparar = hyran minus avskrivningen på planet, med lån även minus räntan. Amorteringen är inte en kostnad men tar av kassan.' }),
      ccc ? el('p', { class: 'pay-msg neg', text: 'Banken lånar inte ut med kreditbetyg CCC. Bara kontant.' }) : null,
      el('div', { class: 'btn-row' }, btn('Kontant ' + money(bp), 'buyout', { class: 'btn' + (P.cash >= bp ? ' primary' : ''), 'data-id': p.id, 'data-pay': 'cash', disabled: P.cash < bp ? true : null }),
        ccc ? null : btn('Lån 80 %, ' + money(bp * 0.2) + ' nu', 'buyout', { class: 'btn', 'data-id': p.id, 'data-pay': 'loan', disabled: P.cash < bp * 0.2 ? true : null })));
  }
  // renovering (användaren 2026-12-22): tid sedan kabinen var ny, och knappen när det är dags
  if (!(p.del > g.m)) {
    const ca = Math.floor(cabinAge(g, p) / 12), ok = refitOk(g, p), cost = refitCost(g, p);
    out.push(el('div', { class: 'est' }, kv('Kabinen', p.rf ? 'renoverad ' + monthName(p.rf) : 'från ' + monthName(p.built)), kv('Sedan kabinen var ny', ca + ' år'),
      P.autoRefit && (g.m - p.built) / 12 < 22 ? kv('Nästa renovering', Math.max(0, (P.autoRefit === 1 ? 12 : P.autoRefit) - ca) ? 'om ' + Math.max(0, (P.autoRefit === 1 ? 12 : P.autoRefit) - ca) + ' år' : 'nu') : null,
      p.fix > g.m && p.rf && p.rf >= g.m - 1 ? kv('På verkstad', 'flyger igen ' + monthName(p.fix)) : null));
    if (ok) out.push(el('p', { class: 'muted', text: refitName(yearOf(g.m)) + ': resenärerna upplever planet som nytt, skicket höjs 25 procentenheter. Planet står en månad. Underhållet räknas fortfarande på planets ålder.' }),
      el('div', { class: 'est' }, kv('Värde nu', money(planeValue(p, t, g.m))), kv('Värde efter renovering', money(planeValue({ ...p, rf: g.m, cond: Math.min(0.95, p.cond + 0.25) }, t, g.m)), 'pos')),
      el('div', { class: 'btn-row' }, btn('Renovera ' + money(cost), 'refit', { class: 'btn' + (P.cash >= cost ? ' primary' : ''), 'data-id': p.id, disabled: P.cash < cost ? true : null })));
  }
  // ersättare bara för gamla, slitna eller utgångna plan, eller om en redan är beställd (förenkling 2026-12-19)
  if (!(p.del > g.m) && ((g.m - p.built) / 12 >= 15 || p.cond < 0.7 || !typeAvail(W.types[p.t], yearOf(g.m)) || P.fleet.some((x) => x.rep === p.id))) out.push(...replBox(g, P, p, sh));
  if (r) out.push(btn('Visa linjen', 'route', { class: 'btn', 'data-id': r.id }));
  else if (!(p.del > g.m)) out.push(el('p', { class: 'muted', text: 'Ett ledigt plan sätter du in på en ny linje under Karta eller på en linje du redan har under Linjer.' }));
  out.push(el('div', { class: 'dlg-actions' }, p.del > g.m ? null : p.lease ? btn(p.lease.until > g.m ? 'Lämna tillbaka (' + money(p.lease.fee * 3) + ')' : 'Lämna tillbaka', 'sellq', { class: 'btn danger' }) : btn('Sälj för ' + money(v * 0.95), 'sellq', { class: 'btn danger' }), btn('Stäng', 'close', { class: 'btn' })));
  return out;
}
export const SHEETS = {
  buy: buySheet, used: usedSheet, plane: planeSheet, swapq: swapSheet, mrep: mrepSheet,
  // alla lediga plan på en gång (användaren 2026-12-22): ägda säljs, leasade lämnas tillbaka
  sellallq: () => {
    const g = S.g, P = me(), ps = idleList(g, P), own = ps.filter((p) => !p.lease), ls = ps.filter((p) => p.lease);
    const sale = own.reduce((t, p) => t + planeValue(p, W.types[p.t], g.m) * 0.95, 0), loans = own.reduce((t, p) => t + planeLoanPayoff(P, p.id), 0);
    const fees = ls.reduce((t, p) => t + (p.lease.until > g.m ? p.lease.fee * 3 : 0), 0);
    return [el('h2', { text: 'Sälja alla lediga plan?' }),
      el('div', { class: 'est' }, own.length ? kv('Ägda plan som säljs', int(own.length)) : null, own.length ? kv('Försäljning', money(sale), 'pos') : null, loans > 0 ? kv('Lån på planen som löses', money(-loans), 'neg') : null,
        ls.length ? kv('Leasade plan som lämnas tillbaka', int(ls.length)) : null, fees > 0 ? kv('Avtal som bryts (tre månaders hyra)', money(-fees), 'neg') : null,
        kv('Till kassan', money(sale - loans - fees, { sign: true }), sale - loans - fees >= 0 ? 'pos' : 'neg')),
      el('div', { class: 'dlg-actions' }, btn('Ja, sälj alla', 'sellallok', { class: 'btn danger' }), btn('Avbryt', 'close', { class: 'btn' }))];
  },
  sellq: (sh) => { const p = me().fleet.find((x) => x.id === sh.id), lease = p && p.lease;
    return [el('h2', { text: lease ? 'Lämna tillbaka planet?' : 'Sälja planet?' }), el('p', { text: lease ? (lease.until > S.g.m ? 'Avtalet bryts i förtid: du betalar tre månaders hyra.' : 'Avtalet har gått ut.') : 'Planet säljs på begagnatmarknaden.' }), el('p', { text: 'Har det en linje får linjen färre turer.' }),
      !lease && p && planeLoanPayoff(me(), p.id) > 0 ? el('div', { class: 'est' }, kv('Lån på planet som löses', money(planeLoanPayoff(me(), p.id)), 'neg'), kv('Kvar till kassan', money(planeValue(p, W.types[p.t], S.g.m) * 0.95 - planeLoanPayoff(me(), p.id)))) : null,
      el('div', { class: 'dlg-actions' }, btn(lease ? 'Lämna tillbaka' : 'Sälj', 'sellok', { class: 'btn danger', 'data-id': sh.id }), btn('Avbryt', 'close', { class: 'btn' }))]; },
};
const fail = { cash: 'Kassan räcker inte', credit: 'Banken lånar inte ut till dig just nu', notavail: 'Typen tillverkas inte längre', range: 'Planet klarar inte sträckan', gone: 'Planet är redan sålt' };
export const ACTS = {
  fidle: (t, c) => { S.fleetSort = 'idle'; c.render(); window.scrollTo(0, 0); },
  lsel: (t, c) => { const id = t.dataset.id; S.leaseSel = t.checked ? [...new Set([...S.leaseSel, id])] : S.leaseSel.filter((x) => x !== id); c.render(); },
  lall: (t, c) => { S.leaseSel = me().fleet.filter((p) => p.lease && !(p.del > S.g.m)).map((p) => p.id); c.render(); },
  lnone: (t, c) => { S.leaseSel = []; c.render(); },
  lbuy: (t, c) => { const n = S.leaseSel.length, res = buyoutMany(S.g, me(), S.leaseSel, t.dataset.pay); if (res) { c.toast(fail[res] || 'Det gick inte'); return; } S.leaseSel = []; c.persist(); c.render(); c.toast(n === 1 ? 'Planet är ert nu' : n + ' plan är era nu'); },
  flease: (t, c) => { S.leaseSel = []; S.fleetSort = 'lease'; c.render(); window.scrollTo(0, 0); },
  fall: (t, c) => { S.fleetSort = 'type'; c.render(); window.scrollTo(0, 0); },
  swapq: (t, c) => { S.sheet = { kind: 'swapq' }; c.render(); },
  swapok: (t, c) => { const res = doSwaps(S.g, me()); S.sheet = null; c.persist(); c.render(); c.toast(`${res.n} plan inbytta · ${money(res.cash, { sign: true })} till kassan`); },
  seg_fsort: (t, c) => { S.fleetSort = t.dataset.v; c.render(); },
  ftype: (t, c) => { const o = S.fleetOpen || (S.fleetOpen = []), i = o.indexOf(t.dataset.id); if (i < 0) o.push(t.dataset.id); else o.splice(i, 1); c.render(); },
  seg_rpay: (t, c) => { S.sheet.rpay = t.dataset.v; c.render(); },
  replok: (t, c) => {
    const sell = (S.sheet.rsell || 'sell') === 'sell', res = orderReplacement(S.g, me(), S.sheet.id, S.sheet.rpay || 'loan', sell);
    if (typeof res === 'string') { c.toast(fail[res] || 'Det gick inte'); return; }
    if (sell) S.sheet = null;   // det gamla planet är sålt
    c.persist(); c.render(); c.toast(sell ? 'Ersättaren har tagit över, det gamla är sålt' : 'Ersättaren har tagit över');
  },
  refit: (t, c) => { const res = refitPlane(S.g, me(), t.dataset.id); if (res === true) { c.persist(); c.render(); c.toast('Planet renoveras och flyger igen nästa månad'); } else c.toast(res === 'cash' ? 'Kassan räcker inte' : 'Det går inte längre'); },
  buyout: (t, c) => { const res = buyoutLease(S.g, me(), t.dataset.id, t.dataset.pay); if (res) { c.toast(fail[res] || 'Det gick inte'); return; } c.persist(); c.render(); c.toast('Planet är ert nu'); },
  buynew: (t, c) => { S.sheet = { kind: 'buy' }; c.render(); },
  buyfor: (t, c) => { S.sheet = { kind: 'buy', r: t.dataset.r, t: t.dataset.t || null }; c.render(); },
  buyused: (t, c) => { S.sheet = { kind: 'used' }; c.render(); },
  plane: (t, c) => { S.sheet = { kind: 'plane', id: t.dataset.id }; c.render(); },
  frepl: (t, c) => {   // ersätt plan av typen: förmarkera bara de gamla och slitna (användaren 2026-12-22)
    const g = S.g, all = replaceablePlanes(g, me()).filter((p) => p.t === t.dataset.id), old = all.filter((p) => oldOrWorn(g, p));
    S.sheet = { kind: 'mrep', ids: old.map((p) => p.id), open: [t.dataset.id] }; c.render();   // typen utfälld, så att man ser vilka som är markerade
  },
  mrep: (t, c) => { S.sheet = { kind: 'mrep', ids: [] }; c.render(); },
  mtsel: (t, c) => { const sh = S.sheet, ids = replaceablePlanes(S.g, me()).filter((p) => p.t === t.dataset.t).map((p) => p.id), all = ids.every((id) => sh.ids.includes(id));
    sh.ids = all ? sh.ids.filter((id) => !ids.includes(id)) : [...new Set([...sh.ids, ...ids])]; sh.t = null; c.render(); },
  mdist: (t, c) => {   // med markerade: behåll bara de på linjer av den längden; utan: markera alla på sådana linjer
    const sh = S.sheet, P = me(), k = t.dataset.k, ps = replaceablePlanes(S.g, P), inB = (p) => bandOf(kmOf(P, p)) === k;
    sh.ids = sh.ids.length ? sh.ids.filter((id) => { const p = ps.find((x) => x.id === id); return p && inB(p); }) : ps.filter(inB).map((p) => p.id);
    sh.t = null; c.render();
  },
  mtopen: (t, c) => { const o = S.sheet.open || (S.sheet.open = []), i = o.indexOf(t.dataset.t); if (i < 0) o.push(t.dataset.t); else o.splice(i, 1); c.render(); },
  msel: (t, c) => { const sh = S.sheet, id = t.dataset.id, i = sh.ids.indexOf(id); if (i < 0) sh.ids.push(id); else sh.ids.splice(i, 1); sh.t = null; c.render(); },
  mall: (t, c) => {   // snabbval: alla av en storlek, alla gamla och slitna, eller ingen
    const sh = S.sheet, g = S.g, k = t.dataset.k, ps = replaceablePlanes(g, me());
    const add = k === 'none' ? [] : ps.filter((p) => (k === 'old' ? oldOrWorn(g, p) : W.types[p.t].size === k)).map((p) => p.id);
    sh.ids = k === 'none' ? [] : [...new Set([...sh.ids, ...add])]; sh.t = null; c.render();
  },
  mtype: (t, c) => { S.sheet.t = t.dataset.id; c.render(); },
  seg_rsell: (t, c) => { S.sheet.rsell = t.dataset.v; c.render(); },
  seg_mrs: (t, c) => { S.sheet.rs = t.dataset.v; c.render(); },
  seg_mpay: (t, c) => { S.sheet.pay = t.dataset.v; c.render(); },
  mrepok: (t, c) => {
    const sh = S.sheet, ty = W.types[sh.t], res = replaceMany(S.g, me(), sh.ids, ty, sh.pay || 'loan', (sh.rs || 'sell') === 'sell');
    if (!Array.isArray(res)) { c.toast(fail[res] || 'Det gick inte'); return; }
    S.sheet = null; c.persist(); c.render();
    c.toast(`${res.length} nya plan har tagit över linjerna` + ((sh.rs || 'sell') === 'sell' ? ', de gamla är sålda' : ''));
  },
  pickt: (t, c) => { S.sheet.t = t.dataset.id || null; S.sheet.n = 1; S.sheet.rep = null; S.sheet.from = null; c.render(); document.querySelector('#sheet .sheet-body')?.scrollTo(0, 0); },
  seg_bn: (t, c) => { S.sheet.n = +t.dataset.v; c.render(); },
  seg_brep: (t, c) => { S.sheet.rep = t.dataset.v; if (t.dataset.v === 'no') S.sheet.n = 1; c.render(); },
  seg_bpay: (t, c) => { S.sheet.pay = t.dataset.v; c.render(); },
  seg_upay: (t, c) => { S.sheet.pay = t.dataset.v; c.render(); },
  buyok: (t, c) => {
    const sh = S.sheet, repl = sh.rep && sh.rep !== 'no';
    const fr = sh.r && me().routes.find((x) => x.id === sh.r);
    const res = fr ? orderFor(S.g, me(), fr, W.types[sh.t], sh.n, sh.preset, sh.pay) : repl ? orderReplacements(S.g, me(), W.types[sh.t], sh.n, sh.pay, sh.rep === 'sell', sh.from) : buyNew(S.g, me(), W.types[sh.t], sh.n, sh.preset, sh.pay);
    if (!Array.isArray(res)) { c.toast(fail[res] || 'Det gick inte'); return; }
    S.sheet = null; c.persist(); c.render();
    if (fr) { c.toast(res.length > 1 ? `${res.length} nya plan flyger redan på linjen` : 'Det nya planet flyger redan på linjen'); return; }
    c.toast(repl ? `${res.length} nya plan har tagit över linjerna` + (sh.rep === 'sell' ? ', de gamla är sålda' : '') : res.length > 1 ? `${res.length} nya plan står lediga under Flotta` : 'Det nya planet står ledigt under Flotta');
  },
  buyu: (t, c) => {
    const res = buyUsed(S.g, me(), t.dataset.id, S.sheet.pay);
    if (typeof res === 'string') { c.toast(fail[res] || 'Det gick inte'); return; }
    S.sheet = { kind: 'plane', id: res.id }; c.persist(); c.render(); c.toast('Planet är ditt');
  },
  sellallq: (t, c) => { const o = { kind: 'sellallq' }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  sellallok: (t, c) => { let v = 0, n = 0; for (const p of idleList(S.g, me())) { v += sellPlane(S.g, me(), p.id); n++; } S.sheet2 = null; S.sheet = null; c.persist(); c.render(); c.toast('Sålda eller tillbakalämnade: ' + n + ' plan · ' + money(v, { sign: true })); },
  sellq: (t, c) => { S.sheet2 = { kind: 'sellq', id: S.sheet.id }; c.render(); },
  sellok: (t, c) => { const v = sellPlane(S.g, me(), t.dataset.id); S.sheet2 = null; S.sheet = null; c.persist(); c.render(); c.toast(v < 0 ? 'Planet är tillbakalämnat (' + money(-v) + ')' : v === 0 ? 'Planet är tillbakalämnat' : 'Sålt för ' + money(v)); },
};
// Lediga plan som går att sälja nu: levererade, utan linje, inte utlånade och inte på väg att ersättas.
function idleList(g, P) { const repl = new Set(P.fleet.filter((p) => p.rep).map((p) => p.rep)); return P.fleet.filter((p) => !p.r && !(p.del > g.m) && !(p.lent > g.m) && !repl.has(p.id)); }
// Linjens längd för ett plan, och distansbanden i Ersätt plan.
function kmOf(P, p) { const r = p.r && P.routes.find((x) => x.id === p.r); return r ? distKm(W.airports[r.a], W.airports[r.b]) : 0; }
const DIST = [['s', 'Korta, under 1 500 km'], ['m', 'Medel, 1 500–4 000 km'], ['l', 'Långa, över 4 000 km']];
const bandOf = (km) => (km < 1500 ? 's' : km <= 4000 ? 'm' : 'l');
