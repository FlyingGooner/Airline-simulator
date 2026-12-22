// views/company.js – fliken Bolaget: resultat, lån, satsningar, rykte, reklam och konkurrenterna (profil).
import { buyStake, sellStake, stakePrice, STAKE_STEP, STAKE_MAX, companyValue, replaceChoices, leaseFee, connPolicy, lineChief, routeHub, invCost, sparesOf, W, yearOf, hubsOf, hubCost, closeHub, rating, loanRate, bankLimit, takeLoan, repayLoan, repayAll, repayAllCost, totalShare, fleetValue, campaignCost, campaign, takeover, bidAnswer, bidFunding, placeBid, BID_WAIT, INSULT, relOf, fuelNow, fuelPrice, hedgeFuel, HEDGE_PREM, setFfp, FFP_YEAR, FFP_COST, FFP_START, MILESTONES, applyAdvice, moreGain, dismissAdvice, approveProps, dropProps, marketPay, staffState, rivalChief, ageOf, mergeSub, regionShare, regionOf, ownedBy, subCandidates, hireSubCeo, setSubMode, subSkill, rampMonths, retireAge, CAMP_PCT } from '../sim.js';
import { CAUSE } from './routes.js';
import { STATE, ROLE, stars } from './staff.js';
import { slider, fold, S, el, btn, card, money, fare, int, pct, me, kv, seg, logo, spark, cityName, typeName, monthName, country } from '../ui.js';

export const LEVEL = ['Minimal', 'Låg', 'Normal', 'Hög', 'Högsta'];
// Kostnad per nivå under knapparna: kronor per månad och skillnad mot nuvarande nivå.
export function invCosts(P, k) {
  const lv = P.inv[k] ?? 2, now = invCost(P, k, lv);
  if (now == null || !(P.last.rev > 0)) return el('p', { class: 'muted inv-cost', text: 'Kostnaden visas efter första spelade månaden.' });
  const up = lv < LEVEL.length - 1 ? invCost(P, k, lv + 1) - now : null, dn = lv > 0 ? now - invCost(P, k, lv - 1) : null;   // en rad i stället för en tabell (förenkling 2026-12-19)
  return el('p', { class: 'muted inv-cost', text: 'Nu ' + money(now) + '/mån' + (up != null ? ' · ett steg upp ' + money(up, { sign: true }) : '') + (dn != null ? ' · ett steg ned ' + money(-dn, { sign: true }) : '') });
}
export const INV = [
  ['service', 'Service', 'Mat, bemötande, komfort. Höjer rykte och lojalitet, kostar per resenär.'],
  ['marketing', 'Marknadsföring', 'Kännedom i länderna du flyger till. Andel av intäkten.'],
  ['maint', 'Underhåll', 'Färre inställda turer, planen åldras långsammare.'],
  ['staff', 'Personal', 'Löner och utbildning. Bättre service och färre fel, högre kostnad.'],
  ['admin', 'Huvudkontor', 'Vd:ns stab: planering och analys. Högre nivå: fler och tätare råd och bättre analys av linjerna.'],
];
export const MS_NAME = { jet: 'Första jetplanet', long: 'Första långlinjen (minst 5 000 km)', routes10: '10 linjer', pax1m: '1 miljon resenärer på ett år', home: 'Störst i hemlandet', region: 'Störst i världsdelen', world: 'Störst i världen' };
// Råd från vd:n (sim.js advise()): fast text per slag, data som rader.
const ADV = {
  match: ['Konkurrenten tar mer betalt men har fler resenärer', 'Ska vi matcha deras pris och service?'],
  raise: ['Linjen är full', 'Höja priserna med 8 %?'],
  cut: ['Linjen är halvtom och går med förlust', 'Minska turerna med 30 %?'],
  season: ['Linjen förlorar pengar på vintern', 'Göra den till en sommarlinje (maj–september)?'],
  hedge: ['Bränslet är billigt just nu', 'Säkra priset i 12 månader?'],
  ffp: ['De flesta stora bolag har bonusprogram', 'Starta ett bonusprogram med poäng?'],
  low: ['Låg beläggning', ''],
  inv: ['', ''],
  alloc: ['Linjen är full och ett plan står ledigt', 'Får vi sätta in planet på linjen?'],
  more: ['Linjen är full och behöver ett plan till', 'Beställa planet som ger mest, räknat på kostnad och resenärerna som inte får plats? Du väljer betalning i nästa steg. Planet sätts in på linjen direkt.'],
  pay: ['En bra chef har lägre lön än marknaden', 'Höja lönen så att hen stannar?'],
  hire: ['', ''], replace: ['', ''],
  shift: ['', ''], strat: ['', ''], use: ['', ''], camp: ['', ''], sell: ['', ''], hub: ['', ''], rival: ['', ''], save: ['', ''], calm: ['', ''], idea: ['', ''],
  close: ['Linjen har gått med förlust länge', 'Lägga ned linjen? Planen blir lediga och står i reserv tills du använder dem.'],
};
const CAB = { eco: 'Bara ekonomi', std: 'Standard', prem: 'Premium' };
// Råd om satsningar: [rubrik, fråga, vad värdet är] per slag och riktning.
const INV_ADV = {
  'service+': ['Ryktet sjunker', 'Höja servicen ett steg?', 'Rykte'], 'service-': ['Ryktet är högt men bolaget går med förlust', 'Sänka servicen ett steg?', 'Rykte'],
  'marketing+': ['Få känner till bolaget', 'Höja marknadsföringen ett steg?', 'Kännedom i snitt'], 'marketing-': ['Kännedomen är redan hög överallt', 'Sänka marknadsföringen ett steg?', 'Lägsta kännedom'],
  'maint+': ['Planen är i dåligt skick', 'Höja underhållet ett steg?', 'Skick i snitt'], 'maint-': ['Flottan är ny och i gott skick', 'Sänka underhållet ett steg?', 'Skick i snitt'],
};
// Vad assistenterna eller den linjeansvarige vill ändra (sim.js doAct).
export function whatText(x) {
  if (x.what === 'free') return x.n === 1 ? 'Lämna ifrån sig ett plan (blir ledigt)' : 'Lämna ifrån sig ' + x.n + ' plan (blir lediga)';
  if (x.what === 'cabin') return 'Ändra inredningen till ' + (CAB[x.cab] || '').toLowerCase();
  if (x.freq != null) { const n = x.freq; return x.what === 'freq-' ? 'Minska till ' + n + ' turer/v' : 'Öka till ' + n + ' turer/v'; }
  const n = Math.round(Math.abs((x.f || 1) - 1) * 100);
  return x.what === 'match' ? (x.p ? (x.f > 1 ? 'Höja priset mot konkurrenterna' : 'Sänka priset mot konkurrenterna') : 'Sänka priset under konkurrenten') : x.f > 1 ? 'Höja priset ' + n + ' %' : 'Sänka priset ' + n + ' %';
}
// Förslag som väntar på ditt ja (Frågar först): rad per förslag och knappar för alla.
export function propsList(g) {
  const P = me(), list = (g.props || []).filter((x) => P.routes.some((r) => r.id === x.r));
  if (!list.length) return null;
  return el('div', {}, el('ul', { class: 'rows' }, list.map((x) => {
    const r = P.routes.find((z) => z.id === x.r), bp = x.by && (P.staff || []).find((p) => p.id === x.by), who = x.mgr ? 'Linjechef' : 'Hubbchef';
    const sub = r.st ? int(r.freq) + ' turer/v · ' + pct(r.st.load) : '';
    return el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) }),
        el('small', { text: whatText(x) }), el('small', { class: 'muted' }, el('span', { text: who }), bp ? el('span', { 'data-no-tr': '', text: ' ' + bp.n }) : null), sub ? el('small', { class: 'muted', text: sub }) : null, x.why && CAUSE[x.why] ? el('small', { class: 'muted', text: CAUSE[x.why][0] }) : null),
      el('span', { class: 'btn-pair' }, btn('Ja', 'propok', { class: 'btn small primary', 'data-id': x.id }), btn('Nej', 'propno', { class: 'btn small', 'data-id': x.id }))));
  })), el('div', { class: 'btn-row' }, btn('Godkänn alla', 'propall', { class: 'btn primary' }), btn('Avfärda alla', 'propnone', { class: 'btn' })));
}
// Vad en linjechef gör bättre, efter linjens främsta problem.
const GAIN = {
  freq: 'Med en linjechef väljs turerna varje månad för mest vinst efter kostnader, med minst chefens mål i beläggning (65, 75 eller 85 % efter nivå).', price: 'Med en linjechef följs priset mot konkurrenterna varje månad.',
  cap: 'Med en linjechef blir det färre turer när sträckan har för många platser.', plane: 'Med en linjechef anpassas turerna till planets storlek.',
  season: 'Med en linjechef följer turerna säsongen.', aware: 'En linjechef sköter turer och pris; kännedomen kräver reklam under Bolaget.',
  rep: 'En linjechef sköter turer och pris; ryktet kräver bättre service under Bolaget.', service: 'En linjechef sköter turer och pris; servicen ställer du in under Bolaget.',
  new: 'Med en linjechef anpassas turer och pris medan linjen växer.',
};
const LOW_Q = { price: 'Sänka priserna med 8 %?', freq: 'Flyga två turer till per vecka?', aware: 'Reklamkampanj i landet i tre månader?', rep: 'Höja servicen ett steg?', service: 'Höja servicen ett steg?',
  season: 'Göra den till en sommarlinje, eller anpassa turerna?', cap: 'Anpassa turerna till efterfrågan?', plane: 'Anpassa turerna till efterfrågan?' };
const STRAT_N = { bal: 'Balans', agg: 'Aggressiv', prof: 'Vinst' };
const STRAT_T = { bal: 'Linjechefen vill gå över till Balans', agg: 'Linjechefen vill gå över till Aggressiv', prof: 'Linjechefen vill gå över till Vinst' };
const STRAT_WHY = { price: 'Konkurrenterna är billigare och planen är halvtomma.', peak: 'Planen är fulla.', cap: 'Planen är halvtomma.' };
const STRAT_Q = { bal: 'Samma pris som konkurrenterna i alla klasser?', agg: 'Gå 10 % under konkurrenternas pris i alla klasser?', prof: 'Gå 10 % över konkurrenternas pris i alla klasser?' };
export function adviceList(g) {
  const P = me(), list = g.advice || [];
  if (!list.length) return null;
  return el('ul', { class: 'advice' }, list.map((a) => {
    const r = a.r && P.routes.find((x) => x.id === a.r), rv = a.al && g.al[a.al], [title, q] = ADV[a.kind] || ['', ''];
    const rows = [];
    if (a.kind === 'match' && r && rv) rows.push(kv('Deras pris', fare(a.p)), kv('Vårt pris', fare(r.p.E)), kv('Deras resenärer', int((rv.routes.find((z) => z.st && ((z.a === r.a && z.b === r.b) || (z.a === r.b && z.b === r.a))) || { st: { pax: 0 } }).st.pax)),
      kv('Våra resenärer', int(r.st ? r.st.pax : 0)), kv('Deras service', LEVEL[a.n]), kv('Vår service', LEVEL[P.inv.service]));
    if (a.kind === 'low' && r && r.st) rows.push(kv('Beläggning', pct(r.st.load)), kv('Främsta orsaken', CAUSE[a.c][0]));
    let iq = null, gain = null, picks = null, moreT = null;
    if (a.kind === 'raise' && r && lineChief(P, r.id)) {   // linjechefen: full i flera månader, planen räcker inte till fler turer
      iq = ['Linjen har varit full i flera månader', 'Höja priserna 10 % över strategin? Linjechefen sänker igen när planen inte längre är fulla.'];
      // varför inte ett plan till (användaren 2026-12-20: fler plan före högre pris)
      gain = a.c === 'no' ? 'Ett plan till föreslås inte: du sa nej till fler plan på linjen.' : 'Ett plan till lönar sig inte enligt linjechefen: för få resenärer blir kvar för att bära hyran. Vill du ändå ha ett, välj Plan till linjen.';
      if (r.pu) rows.push(kv('Över strategin nu', '+' + r.pu + ' %'));
    }
    if (a.kind === 'save') {   // administrationen: bolaget går med förlust, cheferna ska spara (användaren 2026-12-20)
      iq = ['Bolaget går med förlust: cheferna ska spara', a.v === 'prof'
        ? 'Avsluta priskampanjerna och byta alla linjer och hubbchefer till vinst, utan priser under konkurrenterna? Priserna ändras direkt.'
        : 'Avsluta priskampanjerna och byta från aggressiv till balans på alla linjer och hos hubbcheferna, utan priser under konkurrenterna? Priserna ändras direkt.'];
      rows.push(kv('Snittresultat per månad', money(a.pr, { sign: true }), 'neg'), a.p ? kv('Priskampanjer som avslutas', int(a.p)) : null,
        kv('Linjer som byter', int(a.n || 0)), kv('Ny strategi', STRAT_N[a.v] || ''),
        a.f ? kv('Linjechefer som sägs upp', int(a.f)) : null, a.f ? kv('Sparar i lön', money(a.amt) + '/mån', 'pos') : null, a.f ? kv('Avgångsvederlag en gång', money(a.amt * 3), 'neg') : null);
      if (a.f) gain = 'Kvar blir så många linjechefer att alla hinner sina linjer varje månad. De svagaste går, och deras linjer tar kollegorna.';
    }
    if (a.kind === 'calm') {   // administrationen: läget är lugnt igen
      iq = ['Läget är lugnt igen', 'Låta hubbcheferna välja strategi per linje igen? Linjecheferna kan föreslå kampanjer igen.'];
      rows.push(kv('Snittresultat per månad', money(a.pr, { sign: true }), 'pos'), kv('Kassan räcker', int(a.p) + ' mån', 'pos'));
    }
    if (a.kind === 'strat' && r) {   // linjechefen vill byta strategi (användaren 2026-12-20)
      iq = [STRAT_T[a.v] || '', STRAT_Q[a.v] || '']; gain = STRAT_WHY[a.c] || null;
      rows.push(kv('Strategi nu', STRAT_N[r.mgr || 'bal']), kv('Beläggning', pct(a.n / 100)), r.st ? kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg') : null);
    }
    if (a.kind === 'inv') {
      const key = a.k + (a.d > 0 ? '+' : '-'), lv = P.inv[a.k], nx = Math.max(0, Math.min(4, lv + a.d)), d = (invCost(P, a.k, nx) || 0) - (invCost(P, a.k, lv) || 0);
      iq = INV_ADV[key];
      rows.push(kv(iq[2], a.k === 'service' ? int(a.v) : pct(a.v / 100)), kv('Nivå nu', LEVEL[lv]), kv('Ny nivå', LEVEL[nx]), kv('Kostnad per månad', money(d, { sign: true }), d > 0 ? 'neg' : 'pos'));
    }
    const y = yearOf(g.m), sp = a.s && (P.staff || []).find((p) => p.id === a.s);
    let choice = null;   // egna knappar: ersättare (2026-12-22), konkurrera, stanna eller skifta (2026-12-19)
    if (a.kind === 'hire' && a.role === 'hub') { iq = ['Navet saknar hubbchef', 'Anställa en hubbchef? Vd:n väljer bland fem kandidater.']; rows.push(kv('Nav', W.airports[a.ap].name), kv('Linjer från navet', int(a.n || 0)), kv('Lön ungefär', money(marketPay('hub', 3, W.airports[a.ap].cc, y)) + '/mån')); }
    if (a.kind === 'hire' && a.role === 'line' && r && r.st) {
      iq = ['Linjen behöver en linjechef', 'Anställa en linjechef? Hubbchefen väljer bland fem kandidater.'];
      rows.push(kv('Beläggning', pct(r.st.load)), kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg'), CAUSE[a.c] ? kv('Främsta orsaken', CAUSE[a.c][0]) : null,
        a.f ? kv('Bästa turtäthet', a.f + ' turer/v (nu ' + r.freq + ')') : null, kv('Lön ungefär', money(marketPay('line', 3, W.airports[r.a].cc, y)) + '/mån'));
      gain = GAIN[a.c] || GAIN.freq;
    }
    if (a.kind === 'replace' && sp) {
      iq = [sp.role === 'hub' ? 'Hubbchefen presterar svagt' : 'Linjechefen presterar svagt', 'Byta ut? Avgångsvederlag tre månadslöner. Välj en av tre ersättare.'];
      const rr = sp.role === 'line' && P.routes.find((x) => x.id === sp.at);
      rows.push(kv('Läge', STATE[a.st] || ''), sp.wk ? kv('Svag i', sp.wk + ' mån') : null, kv('Anställd sedan', monthName(sp.hm)), kv('Ålder', (y - sp.by) + ' år'), kv('Kompetens', stars(sp.sk)), kv('Lön per månad', money(sp.sal)),
        (rr || r) && (rr || r).st ? kv('Resultat förra månaden', money((rr || r).st.profit, { sign: true }), (rr || r).st.profit >= 0 ? 'pos' : 'neg') : null);
      // tre val (användaren 2026-12-22): lite, mellan och mycket erfarenhet, med ålder och lön
      const ch = replaceChoices(S.g, P, sp), lab = ['Lite erfarenhet', 'Mellan', 'Mycket erfarenhet'];
      choice = el('div', {}, el('ul', { class: 'rows' }, ch.map((x, i) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'advok', 'data-id': a.id, 'data-t': ['lo', 'mid', 'hi'][i] },
        el('span', { class: 'row-main' }, el('b', {}, el('span', { text: lab[i] }), el('span', { 'data-no-tr': '', text: ' · ' + x.n })),
          el('small', { 'data-no-tr': '', text: (y - x.by) + (EN_() ? ' yrs · ' : ' år · ') + stars(x.sk) + ' · ' + money(x.sal) + (EN_() ? '/mo' : '/mån') })),
        el('span', { class: 'chev', 'aria-hidden': 'true', text: '›' }))))),
        el('div', { class: 'btn-row' }, btn('Välj själv', 'hire', { class: 'btn', 'data-role': sp.role, 'data-at': sp.at }), btn('Nej tack', 'advno', { class: 'btn', 'data-id': a.id })));
    }
    if (a.kind === 'pay' && sp) rows.push(kv(ROLE[sp.role], STATE[staffState(g, P, sp)]), kv('Lön nu', money(sp.sal)), kv('Ny lön', money(a.amt)), kv('Kostnad per månad', money(a.amt - sp.sal, { sign: true }), 'neg'));
    if (a.kind === 'more' && r && r.st) {
      rows.push(kv('Beläggning', pct(r.st.load)), kv('Turer nu', r.freq + ' turer/v'), kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg'));
      const best = a.t ? { t: a.t, pax: a.p, gain: a.pr } : moreGain(g, P, r)[0];   // planet chefen räknade på (sparat i rådet)
      if (best) rows.push(kv('Plan', typeName(best.t)), kv('Platser', int(W.types[best.t].seats)), kv('Leasing', money(leaseFee(W.types[best.t], 1, yearOf(g.m))) + '/mån'), best.pax ? kv('Fler resenärer', '+' + int(best.pax) + '/mån') : null, best.gain != null ? kv('Väntas ge', money(best.gain, { sign: true }) + '/mån', 'pos') : null);
      moreT = best ? best.t : null;
    }
    if (a.kind === 'alloc' && r && r.st) {
      const pl = P.fleet.find((p) => p.id === a.pl);
      if (pl) rows.push(kv('Plan', typeName(pl.t)), kv('Ålder', int(Math.max(0, Math.round((g.m - pl.built) / 12))) + ' år'), kv('Skick', pct(pl.cond)));
      rows.push(kv('Beläggning', pct(r.st.load)), kv('Turer nu', r.freq + ' turer/v'), kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg'));
    }
    if (a.kind === 'close' && r && r.st) rows.push(kv('Förlust i följd', int(a.n) + ' mån', 'neg'), kv('Beläggning', pct(r.st.load)), kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg'));
    if ((a.kind === 'raise' || a.kind === 'cut') && r && r.st) rows.push(kv('Beläggning', pct(r.st.load)), kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg'));
    if (a.kind === 'use') {   // hubbchefen: ett ledigt plan på en ny linje (optimering 2026-12-20)
      const pl = P.fleet.find((p) => p.id === a.pl);
      iq = ['Ett plan står ledigt: öppna en ny linje med det', 'Hubbchefen öppnar linjen med planet direkt. Ingen kostnad för planet.'];
      rows.push(kv('Ny linje', cityName(W.airports[a.ap].city) + ' – ' + cityName(W.airports[a.b].city)), pl ? kv('Plan', typeName(pl.t)) : null,
        kv('Turer', a.f + ' turer/v'), a.n ? kv('Väntad beläggning', pct(a.n / 100)) : null, kv('Hubbchefens kalkyl', money(a.pr, { sign: true }) + '/mån', a.pr >= 0 ? 'pos' : 'neg'));
    }
    if (a.kind === 'idea' && W.airports[a.ap] && W.airports[a.b]) {   // hubbchefen: en hel ny linje (2026-12-22)
      iq = ['Hubbchefen föreslår en ny linje', 'Öppna linjen? Planen leasas (eller lediga plan används) och en linjechef anställs i samma beslut.'];
      rows.push(kv('Ny linje', cityName(W.airports[a.ap].city) + ' – ' + cityName(W.airports[a.b].city)), W.types[a.t] ? kv('Plan', (a.n || 1) + ' × ' + typeName(a.t)) : null,
        kv('Turer', (a.f || 1) + ' turer/v'), a.p ? kv('Väntad beläggning', pct(a.p / 100)) : null, a.amt ? kv('Leasing', money(a.amt) + '/mån', 'neg') : null,
        kv('Hubbchefens kalkyl', money(a.pr, { sign: true }) + '/mån', a.pr >= 0 ? 'pos' : 'neg'));
      if (a.c === 'doubt') rows.push(kv('Huvudkontoret', 'tror att vinsten blir lägre', 'neg'));
      gain = 'Efter ett halvår rapporterar hubbchefen utfallet mot kalkylen. Går det som hen sa blir hen bättre.';
    }
    if (a.kind === 'hub' && W.airports[a.ap]) {   // administrationen: nytt nav (användaren 2026-12-20)
      const A = W.airports[a.ap], hc = hubCost(a.ap, yearOf(g.m));
      iq = ['Vd:n föreslår ett nytt nav', 'Öppna ett nav här? Hubbchefen kan sedan föreslå linjer därifrån, och resenärer kan byta plan mellan navets linjer.'];
      rows.push(kv('Nav', cityName(A.city) + ' · ' + A.name), kv('Resenärer utan plats per månad', int(a.p || 0)), kv('Möjliga nya linjer', int(a.n || 0)),
        kv('Kostnad att öppna', money(a.amt || hc.one), 'neg'), kv('Kostnad per månad', money(hc.month), 'neg'), kv('Kassa nu', money(P.cash)),
        kv('Vd:ns kalkyl', money(a.pr, { sign: true }) + '/mån', a.pr >= 0 ? 'pos' : 'neg'));
      gain = 'Kalkylen: de tre bästa nya linjerna därifrån med leasade plan, minus navets kostnad per månad.';
    }
    if (a.kind === 'sell') {   // hubbchefen: planet står still och ingen ny linje lönar sig (användaren 2026-12-20)
      const pl = P.fleet.find((p) => p.id === a.pl);
      iq = a.r ? ['Linjen har för många platser och planet lönar sig inte någon annanstans', 'Sälja planet? Varken en annan linje eller en ny linje går med vinst med det. Resten av planen stannar på linjen.']
        : ['Ett plan står still och lönar sig inte', 'Sälja planet? Varken en annan linje eller en ny linje går med vinst med det, bränsle och service per resenär kostar för mycket.'];
      if (pl) rows.push(kv('Plan', typeName(pl.t)), kv('Ålder', int(Math.max(0, Math.round((g.m - pl.built) / 12))) + ' år'), a.r ? kv('Beläggning nu', pct((a.n || 0) / 100)) : kv('Stått still', int(pl.idle || 0) + ' mån'));
      rows.push(kv(pl && pl.lease ? 'Lämna tillbaka, kostnad' : 'Ger i kassan', money(Math.abs(a.pr || 0)), (a.pr || 0) >= 0 ? 'pos' : 'neg'));
    }
    if (a.kind === 'camp' && r) {   // linjechefen: kampanj som passar linjen (användaren 2026-12-20)
      if (a.c === 'aware') {
        iq = ['Få känner till oss: reklamkampanj', 'Köra reklam i landet i tre månader? Fler får veta att vi flyger dit.'];
        rows.push(kv('Land', country(a.cc)), kv('Kännedom där', pct(a.n / 100)), r.st ? kv('Beläggning', pct(r.st.load)) : null, kv('Kostnad', money(a.p), 'neg'));
      } else {
        iq = ['Linjen fylls inte: priskampanj', 'Sänka priset 20 % i tre månader? Fler provar oss, och nöjda resenärer blir lojala.'];
        rows.push(kv('Beläggning', pct(a.n / 100)), r.st ? kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg') : null);
      }
    }
    if (a.kind === 'rival' && r) {   // linjechefen: motdrag mot ett större nätverksbolag (användaren 2026-12-20)
      const ra = g.al[a.al], nm = ra ? ra.name : '';
      const T = { promo: ['Priskampanj', 'Sänka priset ' + CAMP_PCT + ' % i tre månader? Fler väljer vår direktlinje i stället för att byta, och nöjda resenärer blir lojala.'],
        price: ['Prisjustering', 'Sänka priset på linjen ' + int(a.f || 8) + ' %, och ligga kvar där? Bytet blir mindre lockande när direktlinjen kostar mindre.'],
        service: ['Högre service', 'Höja servicen ett steg i hela bolaget? Resenärerna väljer bort bytet hellre när servicen ombord är bättre.'],
        conn: ['Egen bytesservice', 'Erbjuda ' + (P.cb === 1 ? 'att vänta på anslutande resenärer' : 'gratis ombokning vid försening') + ' i hela bolaget? Våra egna byten blir tryggare, och fler väljer oss.'] }[a.c];
      iq = [nm + ' tar resenärer med sina byten: ' + T[0].toLowerCase(), T[1]];
      rows.push(el('div', { class: 'kv' }, el('span', { text: 'Bolaget' }), el('b', { 'data-no-tr': '', text: nm })), kv('Resenärer de tar per månad', int(a.n || 0), 'neg'), r.st ? kv('Beläggning', pct(r.st.load)) : null,
        kv('Motdrag', T[0]), a.p > 0 ? kv('Väntas ge', '+' + int(a.p) + ' resenärer/mån', 'pos') : null, a.amt ? kv('Kostnad per månad', money(a.amt), 'neg') : null,
        kv('Linjechefens kalkyl', money(a.pr, { sign: true }) + '/mån' + (a.c === 'promo' ? ' i tre månader' : ''), a.pr >= 0 ? 'pos' : 'neg'));
    }
    if (a.kind === 'shift' && r) {
      const to = a.to && P.routes.find((x) => x.id === a.to), pl = a.pl && P.fleet.find((p) => p.id === a.pl), lc = lineChief(P, r.id), hub = routeHub(P, r);
      const line = (x) => cityName(W.airports[x.a].city) + ' – ' + cityName(W.airports[x.b].city);
      iq = to ? [a.c === 'peak' ? 'Säsong igen: flytta tillbaka ett plan' : a.c === 'season' ? 'Lågsäsong: flytta ett plan till en full linje' : 'Flytta ett plan till en full linje', ''] : a.c === 'open' ? ['Låg beläggning: öppna en ny linje med ett av planen', ''] : ['Lägga ned linjen och öppna en ny i stället', ''];
      if (!to && a.c === 'open') rows.push(kv('Ny linje', cityName(W.airports[hub].city) + ' – ' + cityName(W.airports[a.b].city)), pl ? kv('Plan', typeName(pl.t)) : null, kv('Beläggning nu', pct(a.n / 100)),
        kv('Turer på nya linjen', a.f + ' turer/v'), kv('Hubbchefens kalkyl', money(a.pr, { sign: true }) + '/mån', a.pr >= 0 ? 'pos' : 'neg'));
      else if (to) rows.push(kv('Till', line(to)), kv('Beläggning här', pct(a.n / 100)), kv('Beläggning där', pct(a.f / 100)), pl ? kv('Plan', typeName(pl.t)) : null);
      else rows.push(kv('Ny linje', cityName(W.airports[hub].city) + ' – ' + cityName(W.airports[a.b].city)), kv('Beläggning nu', pct(a.n / 100)),
        r.st ? kv('Resultat nu', money(r.st.profit, { sign: true }) + '/mån', r.st.profit >= 0 ? 'pos' : 'neg') : null, kv('Hubbchefens kalkyl', money(a.pr, { sign: true }) + '/mån', a.pr >= 0 ? 'pos' : 'neg'));
      const said = a.c === 'open' ? 'linjen har för många platser. Ett plan gör mer nytta på en ny linje, resten stannar kvar.' : a.c === 'peak' ? 'linjen har säsong och är full. Planet tas från linjen med lägst beläggning.' : a.c === 'season' ? 'planet gör mer nytta på en full linje under lågsäsongen.' : to ? 'det finns mer att tjäna på den fulla linjen.' : 'samma plan tjänar mer på en annan linje. Linjechefen följer med.';
      const adm = a.by && (P.staff || []).some((p) => p.id === a.by && p.role === 'adm');
      iq[1] = adm ? 'Vd:n: planet gör mer nytta på en full linje i ett annat nav.' : (lc ? 'Efter samtal med linjechefen: ' : 'Hubbchefen: ') + said;
      // Gör det: chefen flyttar planet, öppnar eller lägger om linjen direkt (användaren 2026-12-20). Konkurrera bara när chefen tror på det.
      choice = el('div', { class: 'btn-row' }, btn('Gör det', 'advok', { class: 'btn primary', 'data-id': a.id, 'data-t': 'shift' }),
        a.rec === 'comp' ? btn('Konkurrera i stället', 'advok', { class: 'btn', 'data-id': a.id, 'data-t': 'comp' }) : null, btn('Nej tack', 'advno', { class: 'btn', 'data-id': a.id }));
    }
    const by = a.by && (P.staff || []).find((p) => p.id === a.by), self = a.kind === 'hire' || a.kind === 'replace';
    const from = by ? el('small', { class: 'muted' }, el('span', { text: by.role === 'line' ? 'Från linjechefen' : by.role === 'adm' ? 'Från vd:n' : 'Från hubbchefen' }), el('span', { 'data-no-tr': '', text: ' ' + by.n })) : el('small', { class: 'muted', text: 'Från vd:n' });
    return el('li', {}, from, el('b', { text: iq ? iq[0] : title }),
      r ? el('small', { 'data-no-tr': '', text: cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) + (rv ? ' · ' + rv.name : '') }) : null,
      sp ? el('small', { 'data-no-tr': '', text: sp.n }) : null,
      rows.length ? el('div', { class: 'est' }, rows.filter(Boolean)) : null, gain ? el('p', { class: 'muted', text: gain }) : null, el('p', { text: iq ? iq[1] : a.kind === 'low' ? LOW_Q[a.c] : q }),
      picks ? el('p', { class: 'muted', text: 'Linjen har flera typer. Välj vilken:' }) : null,
      choice || el('div', { class: 'btn-row' }, a.kind === 'more' ? (moreT ? btn('Leasa', 'advok', { class: 'btn primary', 'data-id': a.id, 'data-t': moreT }) : null) : picks ? picks.map((tid) => btn(typeName(tid), 'advok', { class: 'btn primary', 'data-id': a.id, 'data-t': tid, 'data-no-tr': '' })) : btn('Gör det', 'advok', { class: 'btn primary', 'data-id': a.id }),
        a.kind === 'more' && a.r ? btn('Annat plan eller köp', 'buyfor', { class: 'btn', 'data-r': a.r }) : null,
        a.kind === 'raise' && a.r ? btn('Plan till linjen', 'buyfor', { class: 'btn', 'data-r': a.r }) : null,
        self ? btn('Välj själv', 'hire', { class: 'btn', 'data-role': a.role || (sp && sp.role), 'data-at': a.kind === 'hire' ? (a.role === 'hub' ? a.ap : a.r) : sp && sp.at }) : null,
        btn('Nej tack', 'advno', { class: 'btn', 'data-id': a.id })));
  }).concat(list.length > 1 ? [el('li', { class: 'adv-all' }, el('div', { class: 'btn-row' }, btn('Gör alla', 'advall', { class: 'btn primary' }), btn('Avfärda alla', 'advnone', { class: 'btn' })))] : []));
}
// Utveckling över tid: per kvartal (5 år) eller per år (allt).
const GK = [['pax', 'Pax'], ['rev', 'Intäkter'], ['profit', 'Resultat'], ['cash', 'Kassa'], ['sh', 'Andel']];
function graphCard(P) {
  const k = S.gk || 'pax', all = S.gp === 'all', h = all ? P.hist : P.hist.slice(-60), step = all ? 12 : 3;
  const groups = [];
  for (const x of h) { const key = Math.floor(x.m / step); if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, xs: [] }); groups[groups.length - 1].xs.push(x); }
  if (groups.length > 1 && groups[groups.length - 1].xs.length < step && k !== 'cash') groups.pop();   // ofullständig period räknas inte
  const val = (xs) => (k === 'cash' ? xs[xs.length - 1].cash : k === 'sh' ? xs.reduce((s, x) => s + (x.sh || 0), 0) / xs.length : xs.reduce((s, x) => s + x[k], 0));
  const vals = groups.map((gr) => val(gr.xs)), lab = (gr) => (all ? String(gr.key) : 'K' + ((gr.key % 4) + 1) + ' ' + Math.floor(gr.key / 4));
  const fmt = (v) => (k === 'pax' ? int(v) : k === 'sh' ? pct(v, 2) : money(v));
  const c = card('', el('h2', { text: 'Utveckling' }), seg('gk', GK, k), seg('gp', [['5', '5 år, per kvartal'], ['all', 'Allt, per år']], all ? 'all' : '5'));
  if (vals.length < 2) c.append(el('p', { class: 'muted', text: 'Grafen fylls på när du har spelat några månader.' }));
  else c.append(spark(vals), el('div', { class: 'graph-x' }, el('small', { 'data-no-tr': '', text: lab(groups[0]) }), el('small', { 'data-no-tr': '', text: lab(groups[groups.length - 1]) })),
    el('div', { class: 'est' }, kv('Senast', fmt(vals[vals.length - 1])), kv('Högst', fmt(Math.max(...vals))), kv('Lägst', fmt(Math.min(...vals)))));
  return c;
}
function msCard(g) {
  const ms = g.ms || {};
  return card('', el('h2', { text: 'Milstolpar' }), el('ul', { class: 'rows' }, MILESTONES.map((m) => el('li', {}, el('div', { class: 'row static' },
    el('span', { class: 'row-main' }, el('b', { class: ms[m] != null ? '' : 'muted', text: MS_NAME[m] })), el('span', { class: 'amt ' + (ms[m] != null ? 'pos' : 'muted'), text: ms[m] != null ? monthName(ms[m]) : '–' }))))));
}
const PERSONA = { c: 'försiktigt', a: 'aggressivt', p: 'premium', l: 'lågpris' };
export const relWord = (v) => (v <= -50 ? 'Fiender' : v <= -15 ? 'Kylig' : v < 15 ? 'Neutral' : v < 50 ? 'God' : 'Nära partner');

export function render() {
  const g = S.g, P = me(), L = P.last, y = yearOf(g.m);
  const debt = P.loans.reduce((s, l) => s + l.bal, 0);
  const homeCC = W.airports[P.home].cc;
  const out = [el('h1', { class: 'title', text: 'Bolaget' }),
    card('id-card', el('div', { class: 'id-preview' }, logo(P, 48), el('div', {}, el('b', { 'data-no-tr': '', text: P.name }), el('small', { 'data-no-tr': '', text: P.code + ' · ' + W.airports[P.home].name }))),
      el('div', { class: 'stats3' },
        el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: int(P.rep) }), el('span', { text: 'rykte (0–100)' })),
        el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: pct(P.aware[homeCC] || 0) }), el('span', { text: 'kännedom hemma' })),
        el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: pct(totalShare(g, 'P'), 2) }), el('span', { text: 'av världens resenärer' }))))];
  const adv = adviceList(g);
  if (adv) out.push(card('', el('h2', { text: 'Råd från cheferna' }), adv));
  const props = propsList(g);
  if (props) out.push(card('', el('h2', { text: 'Förslag som väntar' }), el('p', { class: 'muted', text: 'Assistenterna och de linjeansvariga frågar först. Förslag som inte besvaras försvinner efter två månader.' }), props));
  // Resultat
  const res = card('', el('h2', { text: L ? 'Förra månaden' : 'Resultat' }));
  if (L) {
    const costs = L.rev + (L.other || 0) - L.profit;
    res.append(el('div', { class: 'est keep' }, kv('Intäkter', money(L.rev + (L.other || 0))), kv('Kostnader', money(-costs)), kv('Resultat', money(L.profit, { sign: true }), L.profit >= 0 ? 'pos' : 'neg')),
      el('p', { class: 'muted', text: 'Alla poster' }));
    res.append(el('div', { class: 'est' }, kv('Intäkter', money(L.rev)), kv('Bränsle', money(-L.fuel)), kv('Besättning', money(-L.crew)), kv('Underhåll', money(-L.maint)), kv('Avgifter', money(-L.fees)),
      kv('Service', money(-L.service)), kv('Försäljning', money(-(L.sales || 0))), kv('Marknadsföring', money(-L.marketing)), kv('Huvudkontor', money(-L.admin)), kv('Räntor', money(-L.interest)),
      L.ffp ? kv('Bonusprogram', money(-L.ffp)) : null, L.other ? kv('Övriga intäkter', money(L.other)) : null, L.hub ? kv('Nav', money(-L.hub)) : null, L.lease ? kv('Leasing', money(-L.lease)) : null, L.ins ? kv('Försäkring', money(-L.ins)) : null, L.disr ? kv('Störningar och tillbud', money(-L.disr)) : null,
      L.sale ? kv('Förlust vid försäljning av plan', money(L.sale)) : null, kv('Avskrivningar', money(-L.dep)), kv('Resultat', money(L.profit, { sign: true }), L.profit >= 0 ? 'pos' : 'neg')),
      el('p', { class: 'muted keep', text: 'Resultat per månad, senaste två åren' }), el('div', { class: 'keep' }, spark(P.hist.slice(-24).map((h) => h.profit))));
  } else res.append(el('p', { class: 'muted', text: 'Spela en månad så kommer första rapporten.' }));
  out.push(L ? fold('res', res) : res);
  // Ekonomi och lån
  out.push(fold('cash', card('', el('h2', { text: 'Kassa och lån' }),
    el('div', { class: 'est' }, kv('Kassa', money(P.cash), P.cash < 0 ? 'neg' : ''), kv('Lån', money(debt)), kv('Flottans värde', money(fleetValue(g, P))), kv('Kreditbetyg', rating(g, P)),
      kv('Ränta för nya lån', pct(loanRate(g, P, 'bank') / 100, 1)), kv('Banken lånar ut', money(bankLimit(g, P)))),
    P.loans.length ? el('ul', { class: 'rows' }, P.loans.map((l) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { text: (l.kind === 'plane' ? 'Flygplanslån ' : 'Banklån ') + money(l.bal) }), el('small', { text: pct(l.rate / 100, 1) + ' · ' + Math.ceil(l.left / 12) + ' år kvar' })),
      btn('Lös', 'repay', { class: 'link', 'data-id': l.id }))))) : null,
    el('div', { class: 'btn-row' }, btn('Ta banklån', 'loan', { class: 'btn' }),
      P.loans.length > 1 && !S.repAllQ ? btn('Lös alla lån', 'repallq', { class: 'btn', disabled: P.cash < repayAllCost(P) ? true : null }) : null),
    P.loans.length > 1 && S.repAllQ ? el('div', { class: 'est' }, kv('Lån', int(P.loans.length) + ' st'), kv('Att betala, med 1 % avgift', money(repayAllCost(P)), 'neg'), kv('Kassa efteråt', money(P.cash - repayAllCost(P)), P.cash - repayAllCost(P) < 0 ? 'neg' : ''),
      el('div', { class: 'btn-row' }, btn('Lös alla', 'repall', { class: 'btn primary' }), btn('Avbryt', 'repallno', { class: 'btn' }))) : null,
    P.loans.length > 1 && P.cash < repayAllCost(P) ? el('p', { class: 'muted', text: 'Kassan räcker inte för att lösa alla lån.' }) : null,
    el('p', { class: 'muted', text: 'Räntan följer årets ränteläge och ditt kreditbetyg. Inflationen gör gamla lån billigare med tiden. Kassan negativ i sex månader = konkurs.' })), ['Lån', money(debt)]));
  // Satsningar
  out.push(fold('inv', card('', el('h2', { text: 'Satsningar' }), el('p', { class: 'muted', text: P.invAdm ? 'Vd:n styr satsningarna (Personal → Styrelsen).' : 'Du styr satsningarna. Cheferna ändrar dem aldrig själva.' }), ...INV.filter(([k]) => k !== 'admin').map(([k, name, text]) => el('div', { class: 'inv' }, el('b', { text: name }), el('p', { class: 'muted', text }),
    seg('inv_' + k, LEVEL.map((l, i) => [String(i), l]), String(P.inv[k])), invCosts(P, k))),
    el('p', { class: 'muted', text: 'Lågt underhåll och låg personalnivå sparar pengar men ger fler inställda turer och sämre rykte.' })), ['Service', LEVEL[P.inv.service]]));
  out.push(fold('fuel', fuelCard(g, P, y)), fold('ffp', ffpCard(g, P, y)), fold('graph', graphCard(P)), fold('ms', msCard(g), ['', Object.keys(g.ms || {}).length + ' av ' + MILESTONES.length]));
  // Reklam
  const ccs = [...new Set(P.routes.flatMap((r) => [W.airports[r.a].cc, W.airports[r.b].cc]).concat(homeCC))];
  out.push(fold('ad', card('', el('h2', { text: 'Reklamkampanj' }), el('p', { class: 'muted', text: 'Tre månader i ett land höjer kännedomen snabbt. Okända bolag väljs mer sällan även med bra pris. Introduktionspris på en linje ställer du in under Linjer, eller när linjen öppnas.' }),
    el('ul', { class: 'rows' }, ccs.map((cc) => {
      const on = P.camp && P.camp[cc] > g.m;
      return el('li', {}, el('div', { class: 'row static' }, el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: country(cc) }), el('small', { text: 'kännedom ' + pct(P.aware[cc] || 0) + (on ? ' · kampanj pågår' : '') })),
        on ? null : btn(money(campaignCost(g, cc, 3)), 'ad', { class: 'link', 'data-cc': cc })));
    })))));
  // Nav och säkerhet
  out.push(fold('hubs', hubCard(g, P, y), ['', String(hubsOf(P).length)]), fold('safety', safetyCard(g, P)));
  // Ägarandelar (användaren 2026-12-22: "Vart kan jag se bolagen jag har ägarandel i?"): dotterbolag och poster samlade, största värdet först
  const owned = Object.values(g.al).filter((a) => a.id !== 'P' && !a.dead && (a.owner === 'P' || a.stake > 0))
    .map((a) => ({ a, share: a.owner === 'P' ? 1 : a.stake, v: companyValue(g, a) * (a.owner === 'P' ? 1 : a.stake) })).sort((x, z) => z.v - x.v);
  if (owned.length) {
    const tot = owned.reduce((t, x) => t + x.v, 0);
    out.push(fold('stakes', card('', el('h2', { text: 'Ägarandelar' }), el('div', { class: 'est' }, kv('Värd nu', money(tot))),
      el('ul', { class: 'rows' }, owned.map(({ a, share, v }) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'rival', 'data-id': a.id },
        logo(a, 26), el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: a.name }), el('small', { text: a.owner === 'P' ? 'Dotterbolag' : `${pct(share)} ägarandel` })),
        el('span', { class: 'amt', text: money(v) }))))),
      el('p', { class: 'muted', text: 'Tryck på ett bolag för att köpa eller sälja poster. Bolagen delar ut en del av vinsten efter er andel.' })), ['', money(tot)]));
  }
  // Konkurrenterna
  const rivals = Object.values(g.al).filter((a) => a.id !== 'P' && !a.dead && a.last).sort((a, b) => b.last.pax - a.last.pax).slice(0, 25);
  const regSh = regionShare(g, ['P', ...ownedBy(g, 'P')], regionOf(homeCC));
  out.push(fold('rivals', card('', el('h2', { text: 'Största bolagen' }), el('div', { class: 'est' }, kv('Er andel i världsdelen', pct(regSh, 1), regSh > 0.35 ? 'neg' : '')),
    el('p', { class: 'muted', text: 'Konkurrensmyndigheten stoppar köp som ger över 40 % av resenärerna i världsdelen, och bötfäller den som säljer under kostnad för att slå ut andra.' }),
    el('p', { class: 'muted', text: 'Resenärer förra månaden' }), el('ul', { class: 'rows' }, rivals.map((a) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'rival', 'data-id': a.id },
    logo(a, 26), el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: a.name }), el('small', {}, el('span', { 'data-no-tr': '', text: cityName(W.airports[a.home].city) }), el('span', { text: ' · ' + a.fleet.length + ' plan · ' + a.routes.length + ' linjer' }),
      a.owner === 'P' ? el('span', { class: 'pos', text: ' · dotterbolag' }) : Math.abs(relOf(g, a.id)) >= 15 ? el('span', { class: relOf(g, a.id) > 0 ? 'pos' : 'neg', text: ' · ' + relWord(relOf(g, a.id)).toLowerCase() }) : null)),
    el('span', { class: 'amt', text: int(a.last.pax) })))))), ['Er andel', pct(regSh, 1)]));
  // Nyheter
  const news = (g.news || []).slice(-10).reverse();
  if (news.length) out.push(fold('news', card('', el('h2', { text: 'Nyheter' }), el('ul', { class: 'news' }, news.map((n) => el('li', {}, el('small', { text: monthName(n.m) }), el('span', { text: newsText(n) }))))), ['', String(news.length)]));
  return out;
}
const LOGK = { bidme: 'Bud på ert bolag', cancel: 'Inställt flyg', delay: 'Lång försening', overbook: 'Överbokning', strike: 'Strejk', typefault: 'Fel på en plantyp', accident: 'Allvarlig olycka', strand: 'Strandade resenärer', lend: 'Låna ut plan', recruit: 'Värva personal', share: 'Hyra plats på nav', salary: 'Lönerevision', poach: 'En konkurrent ville anställa er chef', complaint: 'Klagomål på en linjechef', chiefq: 'En chef bad om ett beslut', relief: 'En chef bad om avlastning' };
// Bränslesäkring (SPEC: Bränslerisk): dagspriset varierar runt trenden; säkringen låser det mot en premie.
function fuelCard(g, P, y) {
  const now = fuelNow(g), dev = now / fuelPrice(y + (g.m % 12) / 12) - 1, h = P.hedge && P.hedge.until > g.m ? P.hedge : null;
  const c = card('', el('h2', { text: 'Bränsle' }),
    el('div', { class: 'est' }, kv('Dagspriset mot trenden', (dev >= 0 ? '+' : '−') + pct(Math.abs(dev)), dev > 0.05 ? 'neg' : dev < -0.05 ? 'pos' : ''),
      P.last ? kv('Bränsle förra månaden', money(P.last.fuel)) : null,
      h ? kv('Säkrat till', monthName(h.until)) : null, h ? kv('Låst pris mot dagens', (h.p >= now ? '+' : '−') + pct(Math.abs(h.p / now - 1)), h.p > now ? 'neg' : 'pos') : null));
  if (h) c.append(el('p', { class: 'muted', text: 'Säkringen gäller allt bränsle tills den löper ut. Stiger priset sparar ni, faller det betalar ni mer än konkurrenterna.' }));
  else c.append(el('p', { class: 'muted', text: 'Bränslesäkring låser dagens pris plus en premie. Skyddar mot oljekriser, men kostar om priset faller.' }),
    el('div', { class: 'btn-row' }, ...Object.keys(HEDGE_PREM).map((n) => btn('Säkra ' + n + ' mån (+' + Math.round(HEDGE_PREM[n] * 100) + ' %)', 'hedge', { class: 'btn', 'data-n': n }))));
  return c;
}
// Bonusprogram (från 1981): poäng, sedan nivåer (silver och guld) från 1990.
function ffpCard(g, P, y) {
  if (y < FFP_YEAR) return null;
  const big = Object.values(g.al).filter((a) => a.ai && !a.dead && a.last).sort((a, b) => b.last.pax - a.last.pax).slice(0, 10), with_ = big.filter((a) => a.ffp).length;
  const opts = [['0', 'Inget'], ['1', 'Poäng']]; if (y >= 1990) opts.push(['2', 'Silver och guld']);
  return card('', el('h2', { text: 'Bonusprogram' }),
    el('p', { class: 'muted', text: 'Resenärerna samlar poäng och väljer er oftare, särskilt affärsresenärer. Starkare ju fler linjer ni har (fullt från 25).' }),
    seg('ffp', opts, String(P.ffp || 0)),
    el('div', { class: 'est' }, kv('Kostnad', P.ffp ? pct(FFP_COST[P.ffp], 1) + ' av intäkterna' : '–'), P.last && P.ffp ? kv('Förra månaden', money(P.last.ffp || 0)) : null,
      kv('Bland de 10 största bolagen', with_ + ' har program')),
    el('div', { class: 'est' }, kv('Start, poäng', money(FFP_START[1]) + ' + ' + pct(FFP_COST[1], 1) + ' av intäkterna'), y >= 1990 ? kv('Start, silver och guld', money(FFP_START[2]) + ' + ' + pct(FFP_COST[2], 1) + ' av intäkterna') : null));
}
function hubCard(g, P, y) {
  const L = P.last, pol = connPolicy(P, y), xc = L && L.xfer ? Math.round(L.xfer / 2) : 0;
  return card('', el('h2', { text: 'Nav' }), el('p', { class: 'muted', text: 'Linjer kan bara gå från ett nav. Resenärer byter mellan dina linjer där du flyger båda sträckorna, smidigast på ett nav. Omvägen får vara högst 60 %; bolag som erbjuder samma resa delar på resenärerna efter hur bra anslutningen är.' }),
    el('ul', { class: 'rows' }, hubsOf(P).map((h) => {
      const A = W.airports[h], n = P.routes.filter((r) => r.a === h || r.b === h).length, home = h === P.home;
      return el('li', {}, el('div', { class: 'row static' }, el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: A.name }),
        el('small', { text: (home ? 'hemmabas · ' : money(hubCost(h, y).month) + '/mån · ') + n + ' linjer · ' + int((P.hubStat || {})[h] || 0) + ' byten/mån' })),
        home ? null : btn('Lägg ned', 'hubcloseq', { class: 'link', 'data-id': h })));
    })),
    el('h3', { text: 'Anslutningar' }),
    el('div', { class: 'est' }, kv('Bytesresenärer förra månaden', int(xc))),
    el('b', { text: 'Vänta på anslutande resenärer' }), el('p', { class: 'muted', text: 'Nästa flyg väntar en stund om det första är sent. Fler väljer att byta hos er; kostar bränsle och personaltid per bytesresenär.' }),
    seg('cw', [['0', 'Nej'], ['1', 'Ja']], pol.w ? '1' : '0'),
    el('b', { text: 'Omboka gratis vid försening' }), el('p', { class: 'muted', text: 'Missar resenären bytet får hen plats på nästa flyg utan kostnad. Tryggare resa; kostar per bytesresenär.' }),
    seg('cb', [['0', 'Nej'], ['1', 'Ja']], pol.b ? '1' : '0'),
    el('div', { class: 'est' }, kv('Kostnad per bytesresenär', money(pol.cost)), L && xc ? kv('Förra månaden ungefär', money(pol.cost * xc)) : null),
    el('div', { class: 'btn-row' }, btn('Bygg nytt nav', 'hubpick', { class: 'btn' })),
    el('p', { class: 'muted', text: 'Du kan också trycka på en flygplats på kartan och välja Bygg nav här.' }));
}
function safetyCard(g, P) {
  const acc = (P.accY || []).length, ground = Object.keys(P.ground || {}).filter((t) => P.ground[t] > g.m);
  const out = card('', el('h2', { text: 'Säkerhet och störningar' }),
    el('div', { class: 'est' }, kv('Allvarliga olyckor (3 år)', String(acc), acc ? 'neg' : ''), kv('Tillbud (6 mån)', String((P.incT || []).filter((z) => g.m - z.m < 6).length)),
      P.strike > 0 ? kv('Strejk', 'pågår', 'neg') : null, P.wageM > 0 ? kv('Löneavtal', '+10 % i ' + P.wageM + ' mån') : null),
    ground.length ? el('p', { class: 'neg' }, el('span', { text: 'Flygförbud: ' }), el('span', { 'data-no-tr': '', text: ground.map(typeName).join(', ') })) : null,
    el('p', { class: 'muted', text: 'Risken för tillbud och olyckor beror på underhåll, personal, planens skick och epok. Små störningar hanteras som du valt under Inställningar.' }));
  const log = (g.log || []).slice(-6).reverse();
  if (log.length) out.append(el('ul', { class: 'news' }, log.map((l) => el('li', {}, el('small', { text: monthName(l.m) }), el('span', { text: (LOGK[l.kind] || l.kind) + (l.auto ? ' (automatiskt)' : '') + (l.cost ? ' · ' + money(l.cost) : '') })))));
  return out;
}
function hubCloseQ(sh) {
  const A = W.airports[sh.id];
  return [el('h2', { text: 'Lägga ned navet?' }), el('p', { 'data-no-tr': '', text: A.name }),
    el('p', { text: 'Linjer som inte rör något annat nav läggs ned, och planen blir lediga. Byggkostnaden får du inte tillbaka.' }),
    el('div', { class: 'dlg-actions' }, btn('Lägg ned', 'hubcloseok', { class: 'btn danger', 'data-id': sh.id }), btn('Avbryt', 'close', { class: 'btn' }))];
}
const CRISIS_TEXT = { oil: 'Oljekrisen: bränslet blir mycket dyrare och färre reser', oil2: 'Den andra oljekrisen: dyrt bränsle och lågkonjunktur', gulf: 'Gulfkriget: färre reser och bränslet blir dyrare', sept: 'Terrorattackerna i USA: resandet faller kraftigt i två år', fin: 'Finanskrisen: affärsresorna minskar' };
export function newsText(n) {
  return { accident: n.name + ': allvarlig olycka', bankrupt: n.name + ' har gått i konkurs', new: 'Nytt flygbolag: ' + n.name, closed: n.name + ' har lagt ned', stateaid: 'Staten räddar ' + n.name, acquired: n.by ? n.by + ' köper ' + n.name : n.name + ' har köpts upp', subsidiary: n.name + ' blir ert dotterbolag', subceo: n.name + ': vd:n går i pension – tillsätt en ny', crisis: CRISIS_TEXT[n.name] || '', crisisaid: 'Krisen: staterna garanterar lån till flygbolagen 2020–2021 (banken lånar ut mot 85 % av flottans värde)' }[n.kind] || n.name;
}
function rivalSheet(sh) {
  const g = S.g, a = g.al[sh.id];
  if (!a) return [el('p', { text: 'Bolaget finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const byType = {};
  for (const p of a.fleet) byType[p.t] = (byType[p.t] || 0) + 1;
  const shared = a.routes.filter((r) => me().routes.some((m) => (m.a === r.a && m.b === r.b) || (m.a === r.b && m.b === r.a)));
  return [el('div', { class: 'id-preview' }, logo(a, 48), el('div', {}, el('h2', { class: 'sheet-title', 'data-no-tr': '', text: a.name }), el('small', { 'data-no-tr': '', text: W.airports[a.home].name }))),
    el('div', { class: 'est' }, kv('Grundat', String(a.founded)), kv('Spelar', PERSONA[a.persona]), kv('Rykte', int(a.rep)), kv('Kreditbetyg', rating(g, a)), kv('Kassa', money(a.cash)),
      kv('Resenärer/mån', a.last ? int(a.last.pax) : '–'), kv('Resultat/mån', a.last ? money(a.last.profit, { sign: true }) : '–', a.last && a.last.profit < 0 ? 'neg' : 'pos'),
      a.owner === 'P' ? kv('Ägare', 'Ert dotterbolag', 'pos') : null,
      kv('Service', LEVEL[a.inv.service]), kv('Relation', relWord(relOf(g, a.id)) + ' (' + Math.round(relOf(g, a.id)) + ')', relOf(g, a.id) >= 15 ? 'pos' : relOf(g, a.id) <= -15 ? 'neg' : '')),
    a.owner === 'P' ? subBox(g, a) : null,
    a.owner !== 'P' && !a.dead ? el('div', { class: 'est' }, kv('Er ägarandel', a.stake ? pct(a.stake) : 'ingen'), a.stake ? kv('Värd nu', money(companyValue(g, a) * a.stake)) : null,
      (a.stake || 0) < STAKE_MAX - 0.001 ? kv('Nästa post (10 %)', money(stakePrice(g, a, Math.min(STAKE_STEP, STAKE_MAX - (a.stake || 0)))), 'neg') : null) : null,
    a.owner !== 'P' && !a.dead ? el('p', { class: 'muted', text: 'En minoritetspost (högst 49 %) ger er del av utdelningen, och vid ett bud på hela bolaget köper ni bara resten.' }) : null,
    a.owner !== 'P' && !a.dead ? el('div', { class: 'btn-row' }, (a.stake || 0) < STAKE_MAX - 0.001 ? btn('Köp 10 %', 'stakebuy', { class: 'btn', 'data-id': a.id }) : null, a.stake ? btn('Sälj posten', 'stakesell', { class: 'btn', 'data-id': a.id }) : null) : null,
    el('p', { class: 'muted', text: 'Relationen byggs av hur ni behandlar varandra: hjälp när de ber om det höjer den, priskrig och att värva deras personal sänker den. Den påverkar uppköp, priskrig och om de hjälper er.' }),
    el('h3', { class: 'sub-h', text: 'Flotta' }), el('ul', { class: 'rows' }, Object.entries(byType).map(([t, n]) => el('li', {}, el('div', { class: 'row static' }, el('span', { class: 'row-main', 'data-no-tr': '', text: typeName(t) }), el('b', { text: n + ' st' }))))),
    el('h3', { class: 'sub-h', text: 'Linjer' }), el('p', { class: 'muted', 'data-no-tr': '', text: a.routes.slice(0, 30).map((r) => cityName(W.airports[r.b].city)).join(', ') || '–' }),
    shared.length ? el('p', { text: 'Ni möts på ' + shared.length + ' linjer.' }) : null,
    el('p', { class: 'muted', text: 'Resultat per månad' }), spark(a.hist.map((h) => h.profit)),
    el('div', { class: 'dlg-actions' }, a.owner === 'P' ? btn('Slå ihop med ert bolag', 'submerge', { class: 'btn primary', 'data-id': a.id }) : btn('Lägg bud på bolaget', 'bid', { class: 'btn primary', 'data-id': a.id }), btn('Stäng', 'close', { class: 'btn' }))];
}
// Dotterbolaget (användaren 2026-12-19): vd och hur det drivs. Kan slås ihop med ert bolag när som helst.
const SUB_TEXT = { grow: 'Växa: behåller det mesta av vinsten och bygger ut med nya linjer och plan. Lite utdelning nu, ett större bolag sen.',
  bal: 'Balans: delar ut hälften av överskottet och växer när kassan räcker.',
  cash: 'Ta ut vinst: delar ut nästan allt, bygger inte ut och lägger ned förlustlinjer snabbare.' };
function subBox(g, a) {
  const c = a.ceo, y = yearOf(g.m), left = c ? rampMonths(c) - (g.m - c.hm) : 0;
  return el('div', {}, el('h3', { class: 'sub-h', text: 'Hur dotterbolaget drivs' }),
    seg('smode', [['grow', 'Växa'], ['bal', 'Balans'], ['cash', 'Ta ut vinst']], a.sm || 'bal'),
    el('p', { class: 'muted', text: SUB_TEXT[a.sm || 'bal'] }),
    el('h3', { class: 'sub-h', text: 'Vd' }),
    c ? el('div', { class: 'est' }, kv('Namn', c.n), kv('Kompetens', stars(c.sk)), kv('Lön per månad', money(c.sal)), kv('Ålder', (y - c.by) + ' år'), kv('Hur bra just nu', pct(subSkill(g, a)))) 
      : el('p', { class: 'neg', text: 'Ingen vd: automatiken sköter bolaget sämre. Tillsätt en vd.' }),
    c && left > 0 ? el('p', { class: 'muted', text: `Kommer in i rollen: ungefär ${left} mån kvar.` }) : null,
    el('div', { class: 'btn-row' }, btn(c ? 'Byt vd' : 'Tillsätt vd', 'subceo', { class: 'btn' + (c ? '' : ' primary'), 'data-id': a.id })),
    el('p', { class: 'muted', text: 'Vd:n betalas av dotterbolaget. En bättre vd sköter priser, turer och utbyggnad bättre.' }));
}
function subCeoSheet(sh) {
  const a = S.g.al[sh.id], y = yearOf(S.g.m);
  if (!a || a.owner !== 'P') return [el('p', { text: 'Bolaget finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  return [el('h2', { text: 'Vd för ' + a.name }), el('p', { class: 'muted', text: 'Erfarna är dyrare men kommer in i rollen snabbare.' }),
    el('ul', { class: 'rows' }, subCandidates(S.g, a).map((x) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: x.n }), el('small', { text: (y - x.by) + ' år · ' + stars(x.sk) + ' · ' + money(x.sal) + '/mån' })),
      btn('Anställ', 'subceook', { class: 'link', 'data-id': a.id, 'data-c': x.id }))))),
    el('div', { class: 'dlg-actions' }, btn('Avbryt', 'close', { class: 'btn' }))];
}
// Uppköp: värde, säljvilja med skäl, tre budnivåer, svar och motbud.
const WILL = (w) => (w < 20 ? 'Inte till salu' : w < 40 ? 'Avvaktande' : w < 65 ? 'Öppna för bud' : 'Söker köpare');
const BLOCK = { enemy: 'Ni är fiender. De säljer inte till er utom i kris.', style: 'De säljer inte till ett lågprisbolag. Höj er service eller vänta tills de hamnar i kris.', rep: 'Ert rykte är för svagt för dem. Bygg upp ryktet först.', state: 'Staten säljer inte före avregleringen, utom om bolaget är nära konkurs.', authority: 'Konkurrensmyndigheten stoppar köpet: ni skulle få över 40 % av resenärerna i världsdelen.', own: 'Bolaget är redan ert dotterbolag.' };
const bidAmt = (tk, pct) => Math.max(tk.min, Math.min(tk.max, Math.round(tk.value * pct / 100 / 1e5) * 1e5));
const bidText = (tk, pct) => money(bidAmt(tk, pct)) + ' · ' + Math.round(bidAmt(tk, pct) / tk.value * 100) + ' % av värdet';
const guessOf = (tk, amt) => { const r = amt / tk.ask; return tk.block ? ['Nej', 'neg'] : r >= 1.05 ? ['Troligt ja', 'pos'] : r >= 0.88 ? ['Osäkert, kanske motbud', ''] : r >= INSULT ? ['Troligt nej', 'neg'] : ['Så lågt att de kan bli kränkta', 'neg']; };
function bidSheet(sh) {
  const g = S.g, a = g.al[sh.id], P = me();
  if (!a || a.dead) return [el('p', { text: 'Bolaget finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const tk = takeover(g, P, a);
  const head = [el('div', { class: 'id-preview' }, logo(a, 48), el('div', {}, el('h2', { class: 'sheet-title', text: 'Bud på bolaget' }), el('small', { 'data-no-tr': '', text: a.name })))];
  if (sh.res) {
    const r = sh.res;
    if (r.ans === 'counter') return [...head, el('p', { class: 'bid-ans', text: 'De svarar med ett motbud: ' + money(r.amount) + '.' }),
      el('p', { class: 'muted', text: 'Lånen på ' + money(tk.debt) + ' följer med bolaget.' }),
      a.bidLast ? el('p', { class: 'muted', text: `Eller föreslå att ni möts halvvägs: ${money(Math.round((a.bidLast + r.amount) / 2))}. Säger de nej avbryts förhandlingen.` }) : null,
      el('div', { class: 'dlg-actions' }, btn('Acceptera ' + money(r.amount), 'bidaccept', { class: 'btn primary' }), a.bidLast ? btn('Mötas halvvägs', 'bidmid', { class: 'btn' }) : null, btn('Dra er ur', 'close', { class: 'btn' }))];
    const neg = tk.why.filter((w) => w[1] < 0).slice(0, 3);
    return [...head, el('p', { class: 'bid-ans', text: r.ans === 'cash' ? 'Kassan och lånen räcker inte till budet.' : r.ans === 'insult' ? 'De känner sig kränkta av budet och tar inte emot bud på ett år.' : 'De säger nej.' }),
      r.ans === 'no' && neg.length ? el('ul', { class: 'bid-why' }, neg.map((w) => el('li', { class: 'neg', text: w[0] }))) : null,
      r.ans === 'no' ? el('p', { class: 'muted', text: 'Ni kan lägga ett nytt bud om ' + BID_WAIT + ' månader. Inom ett år möts det med större misstro.' }) : null,
      el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
  }
  const lo = Math.ceil(tk.min / tk.value * 100), hi = Math.floor(tk.max / tk.value * 100);
  const pct = Math.max(lo, Math.min(hi, sh.pct || 100)), amt = bidAmt(tk, pct);
  const f = bidFunding(g, P, a, amt), [guess, gc] = guessOf(tk, amt);
  const blockText = tk.block === 'insult' ? 'De kände sig kränkta av ert förra bud och tar inte emot bud förrän ' + monthName(a.bidAt + 12) + '.'
    : tk.block === 'wait' ? 'De sade nej nyss. Ni kan lägga ett nytt bud i ' + monthName(a.bidAt + BID_WAIT) + '.' : BLOCK[tk.block];
  return [...head,
    el('div', { class: 'est' }, kv('Bolagsvärde', money(tk.value)), kv('Lån som följer med', money(tk.debt)), kv('Säljvilja', WILL(tk.will) + ' (' + tk.will + ')')),
    tk.crisis ? el('p', { class: 'bid-crisis', text: 'Bolaget är i kris och kan köpas billigt.' }) : null,
    el('p', { class: 'muted', text: 'Priset är inte allt: rykte, service, storlek och hur det går för dem spelar in.' }),
    el('ul', { class: 'bid-why' }, tk.why.filter((w) => w[0]).map((w) => el('li', { class: w[1] > 0 ? 'pos' : w[1] < 0 ? 'neg' : '' }, el('span', { text: w[0] }), el('b', { text: w[1] ? (w[1] > 0 ? '+' : '−') + Math.abs(w[1]) : '' })))),
    tk.block ? el('p', { class: 'bid-block', text: blockText }) : null,
    tk.block ? null : slider({ label: 'Ert bud', act: 'bidamt', value: pct, min: lo, max: hi, step: 1, text: bidText(tk, pct), marks: [[100, 'Värde']] }),
    tk.block ? null : el('div', { class: 'est' }, kv('Chans', guess, gc),
      kv(f.ok ? 'Ur kassan' : 'Ur kassan (räcker inte)', money(f.cash), f.ok ? '' : 'neg'), f.loan ? kv('Förvärvslån (10 år)', money(f.loan)) : null),
    tk.block ? null : el('h3', { class: 'sub-h', text: 'Efter köpet' }),
    tk.block ? null : seg('bkeep', [['merge', 'Slå ihop'], ['keep', 'Dotterbolag']], sh.keep ? 'keep' : 'merge'),
    tk.block ? null : el('p', { class: 'muted', text: sh.keep ? 'Dotterbolag: namnet och identiteten finns kvar. Ni tillsätter en vd och väljer om det ska växa, gå i balans eller ge vinst. Överskottet går till er, och ni kan slå ihop bolagen senare.'
      : 'Slå ihop: plan, linjer, lån och kunder blir era, och deras hemmabas blir ett nav.' }),
    el('div', { class: 'dlg-actions' }, tk.block ? null : btn('Lägg bud', 'bidgo', { class: 'btn primary', 'data-amt': String(amt), disabled: !f.ok ? true : null }), btn(tk.block ? 'Stäng' : 'Avbryt', 'close', { class: 'btn' }))];
}
function loanSheet(sh) {
  const g = S.g, P = me(), lim = bankLimit(g, P);
  sh.share = sh.share || 0.5; sh.years = sh.years || 8;
  const amt = Math.round(lim * sh.share);
  return [el('h2', { class: 'sheet-title', text: 'Ta banklån' }),
    el('p', { class: 'muted', text: 'Banken lånar ut ' + money(lim) + ' efter resultat och flottans värde.' }),
    seg('lshare', [['0.25', '25 %'], ['0.5', '50 %'], ['1', 'Allt']], String(sh.share)),
    seg('lyears', [['3', '3 år'], ['8', '8 år'], ['15', '15 år']], String(sh.years)),
    el('div', { class: 'est' }, kv('Belopp', money(amt)), kv('Ränta', pct(loanRate(g, P, 'bank') / 100, 1)), kv('Amortering per månad', money(amt / (sh.years * 12)))),
    el('div', { class: 'dlg-actions' }, btn('Låna', 'loanok', { class: 'btn primary', disabled: amt < 1000 ? true : null }), btn('Avbryt', 'close', { class: 'btn' }))];
}
const subMergeQ = (sh) => [el('h2', { text: 'Slå ihop med ert bolag?' }), el('p', { 'data-no-tr': '', text: S.g.al[sh.id] ? S.g.al[sh.id].name : '' }),
  el('p', { text: 'Plan, linjer, lån och kunder blir era, och deras hemmabas blir ett nav. Namnet försvinner.' }),
  el('div', { class: 'dlg-actions' }, btn('Slå ihop', 'submergeok', { class: 'btn primary', 'data-id': sh.id }), btn('Avbryt', 'close', { class: 'btn' }))];
export const SHEETS = { subceo: subCeoSheet, rival: rivalSheet, bid: bidSheet, loan: loanSheet, hubcloseq: hubCloseQ, submergeq: subMergeQ };
function bidDone(r, c) {
  if (r.ans === 'yes') { const id = S.sheet.id, n = S.g.al[id].name, keep = S.sheet.keep; S.sheet = keep ? { kind: 'rival', id } : null;   // dotterbolag: kortet öppnas direkt för vd och drift
    c.persist(); c.render(); c.toast(keep ? n + ' är ert dotterbolag' : n + ' är ert nu'); return; }
  S.sheet.res = r; c.persist(); c.render();
}
export const ACTS = {
  hubcloseq: (t, c) => { S.sheet2 = { kind: 'hubcloseq', id: t.dataset.id }; c.render(); },
  hubcloseok: (t, c) => { closeHub(S.g, me(), t.dataset.id); if (S.hub === t.dataset.id) S.hub = me().home; S.sheet2 = null; c.persist(); c.render(); c.toast('Navet är nedlagt'); },
  rival: (t, c) => { S.sheet = { kind: 'rival', id: t.dataset.id }; c.render(); },
  bid: (t, c) => { S.sheet = { kind: 'bid', id: t.dataset.id }; c.render(); },
  bidamt: (t, c) => { const tk = takeover(S.g, me(), S.g.al[S.sheet.id]); S.sheet.pct = Math.max(Math.ceil(tk.min / tk.value * 100), Math.min(Math.floor(tk.max / tk.value * 100), (S.sheet.pct || 100) + 2 * +t.dataset.d)); c.render(); },
  bidamt_set: (v) => { S.sheet.pct = v; const a = S.g.al[S.sheet.id], tk = takeover(S.g, me(), a); return bidText(tk, v); },
  bidgo: (t, c) => bidDone(placeBid(S.g, me(), S.sheet.id, +t.dataset.amt, !!S.sheet.keep), c),
  bidaccept: (t, c) => bidDone(placeBid(S.g, me(), S.sheet.id, S.sheet.res.amount, !!S.sheet.keep), c),
  bidmid: (t, c) => { const a = S.g.al[S.sheet.id]; if (!a || !a.bidLast) return; bidDone(placeBid(S.g, me(), S.sheet.id, Math.round((a.bidLast + S.sheet.res.amount) / 2), !!S.sheet.keep, true), c); },
  stakebuy: (t, c) => { const r = buyStake(S.g, me(), t.dataset.id); c.persist(); c.render(); c.toast(r === null ? 'Ni har köpt en post i bolaget' : r === 'cash' ? 'Kassan räcker inte' : r === 'max' ? 'Ni äger redan så mycket ni kan utan att lägga bud' : 'De säljer inte till er just nu'); },
  stakesell: (t, c) => { if (sellStake(S.g, me(), t.dataset.id)) { c.persist(); c.render(); c.toast('Posten är såld'); } },
  seg_bkeep: (t, c) => { S.sheet.keep = t.dataset.v === 'keep'; c.render(); },
  seg_smode: (t, c) => { if (setSubMode(S.g, S.sheet.id, t.dataset.v)) { c.persist(); c.render(); } },
  subceo: (t, c) => { S.sheet2 = { kind: 'subceo', id: t.dataset.id }; c.render(); },
  subceook: (t, c) => { if (hireSubCeo(S.g, t.dataset.id, t.dataset.c)) { const n = S.g.al[t.dataset.id].ceo.n; S.sheet2 = null; c.persist(); c.render(); c.toast(n + ' är ny vd'); } },
  submerge: (t, c) => { S.sheet2 = { kind: 'submergeq', id: t.dataset.id }; c.render(); },
  submergeok: (t, c) => { const n = S.g.al[t.dataset.id].name; if (mergeSub(S.g, t.dataset.id)) { S.sheet2 = null; S.sheet = null; c.persist(); c.render(); c.toast(n + ' är sammanslaget med ert bolag'); } },
  loan: (t, c) => { S.sheet = { kind: 'loan' }; c.render(); },
  seg_lshare: (t, c) => { S.sheet.share = +t.dataset.v; c.render(); },
  seg_lyears: (t, c) => { S.sheet.years = +t.dataset.v; c.render(); },
  loanok: (t, c) => { const P = me(), amt = Math.round(bankLimit(S.g, P) * S.sheet.share); if (takeLoan(S.g, P, amt, 'bank', S.sheet.years)) { S.sheet = null; c.persist(); c.render(); c.toast('Lånet är utbetalt'); } },
  repallq: (t, c) => { S.repAllQ = true; c.render(); },
  repallno: (t, c) => { S.repAllQ = false; c.render(); },
  repall: (t, c) => { S.repAllQ = false; if (repayAll(S.g, me())) { c.persist(); c.render(); c.toast('Alla lån är lösta'); } else { c.render(); c.toast('Kassan räcker inte'); } },
  repay: (t, c) => { if (repayLoan(S.g, me(), t.dataset.id)) { c.persist(); c.render(); c.toast('Lånet är löst'); } else c.toast('Kassan räcker inte'); },
  ad: (t, c) => { if (campaign(S.g, me(), 'ad', t.dataset.cc, 0, 3)) { c.persist(); c.render(); c.toast('Kampanjen startar'); } else c.toast('Kassan räcker inte'); },
  advok: (t, c) => {
    const a = (S.g.advice || []).find((x) => x.id === t.dataset.id);
    if (a && a.kind === 'more') { if (applyAdvice(S.g, a.id, t.dataset.t)) { c.persist(); c.render(); c.toast('Planet är leasat och flyger redan på linjen'); } else c.toast('Det gick inte att leasa planet'); return; }
    if (a && a.kind === 'shift') { const how = t.dataset.t; if (applyAdvice(S.g, a.id, how)) { c.persist(); c.render(); c.toast(how === 'comp' ? 'Priset sänkt 8 % på linjen' : a.to ? 'Planet flyttat' : a.pl ? 'Den nya linjen är öppnad med planet' : 'Linjen är omlagd, med samma plan och linjechef'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'replace' && t.dataset.t) { const sp = (me().staff || []).find((x) => x.id === a.s), role = sp && sp.role; if (applyAdvice(S.g, a.id, t.dataset.t)) { c.persist(); c.render(); c.toast(role === 'hub' ? 'Ny hubbchef anställd' : 'Ny linjechef anställd'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'use') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Den nya linjen är öppnad med planet'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'idea') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Den nya linjen är öppnad'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'hub') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Navet är öppnat'); } else c.toast('Kassan räcker inte'); return; }
    if (a && a.kind === 'sell') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Planet är sålt'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'save') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Cheferna sparar: kampanjerna är avslutade och priserna följer den nya strategin'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'calm') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Hubbcheferna väljer strategi per linje igen'); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'camp') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Kampanjen startar'); } else c.toast('Kassan räcker inte'); return; }
    if (a && a.kind === 'rival') { const t0 = { promo: 'Kampanjen startar', price: 'Priset är sänkt på linjen', service: 'Servicen är höjd ett steg', conn: 'Bytesservicen är på' }[a.c]; if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast(t0); } else c.toast('Det går inte längre'); return; }
    if (a && a.kind === 'alloc') { if (applyAdvice(S.g, a.id)) { c.persist(); c.render(); c.toast('Planet flyger på linjen från nästa månad'); } else c.toast('Planet kan inte sättas in längre'); return; }
    if (applyAdvice(S.g, t.dataset.id)) { c.persist(); c.render(); c.toast('Klart'); }
  },
  advall: (t, c) => { let n = 0; for (const a of (S.g.advice || []).slice()) if (!['close', 'more', 'shift', 'use', 'sell', 'hub', 'idea'].includes(a.kind) && applyAdvice(S.g, a.id)) n++; c.persist(); c.render(); if (n) c.toast('Klart'); },
  advnone: (t, c) => { S.g.advice = []; c.persist(); c.render(); },
  propok: (t, c) => { approveProps(S.g, [t.dataset.id]); c.persist(); c.render(); },
  propno: (t, c) => { dropProps(S.g, [t.dataset.id]); c.persist(); c.render(); },
  propall: (t, c) => { const n = approveProps(S.g); c.persist(); c.render(); if (n) c.toast('Klart'); },
  propnone: (t, c) => { dropProps(S.g); c.persist(); c.render(); },
  advno: (t, c) => { dismissAdvice(S.g, t.dataset.id); c.persist(); c.render(); },
  seg_gk: (t, c) => { S.gk = t.dataset.v; c.render(); },
  seg_gp: (t, c) => { S.gp = t.dataset.v; c.render(); },
  hedge: (t, c) => { if (hedgeFuel(S.g, me(), +t.dataset.n)) { c.persist(); c.render(); c.toast('Bränslet är säkrat'); } },
  seg_cw: (t, c) => { me().cw = +t.dataset.v; c.persist(); c.render(); },
  seg_cb: (t, c) => { me().cb = +t.dataset.v; c.persist(); c.render(); },
  seg_ffp: (t, c) => { if (setFfp(S.g, me(), +t.dataset.v)) { c.persist(); c.render(); } },
  ...Object.fromEntries(INV.map(([k]) => ['seg_inv_' + k, (t, c) => { me().inv[k] = +t.dataset.v; c.persist(); c.render(); }])),
};
const EN_ = () => !!(self.I18N && self.I18N.lang && self.I18N.lang() === 'en');
