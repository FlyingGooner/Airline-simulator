// views/staff.js – chefer: hubbchef per nav och linjechef per linje. Kort om en person, anställning (fem kandidater) och att locka en konkurrents hubbchef.
import { reserveCash, setCompanyStrat, chiefKpi, W, yearOf, hubsOf, hubChief, lineChief, routeHub, candidates, hireStaff, fireStaff, praiseStaff, warnStaff, staffQ, staffState, rampMonths, retireAge, retireMonth, marketPay, ageOf, rivalChief, lureChance, lureStaff, staffCost, MGR, hubOrder, admChief, routesOf, lineWork, lineReach, routeWork, sickNow, assignRoute, unassignRoute, promoteTargets, promote, demoteTargets, demote, lineChiefPlan, setLineChiefs, stratNow, tierOf, targetOf, chiefResult, TIER_NAME } from '../sim.js';
import { S, el, btn, card, money, pct, me, kv, seg, cityName, monthName, country } from '../ui.js';

export const STATE = { new: 'Ny i jobbet', top: 'Mycket bra', good: 'Bra', weak: 'Svag', unhappy: 'Missnöjd' };
const STATE_CLS = { new: 'mid', top: 'good', good: 'good', weak: 'low', comfy: 'mid', unhappy: 'low' };
export const ROLE = { adm: 'Administrativ chef', hub: 'Hubbchef', line: 'Linjechef' };
export const STRAT = { bal: 'Balans: samma pris som konkurrenterna i alla klasser. Turerna ger mest vinst med minst linjechefens mål i beläggning.', agg: 'Aggressiv: 10 % under konkurrenternas pris i alla klasser. Vinner resenärer, kostar marginal.', prof: 'Vinst: 10 % över konkurrenternas pris i alla klasser.' };
const STRAT_SEG = [['bal', 'Balans'], ['agg', 'Aggressiv'], ['prof', 'Vinst']];
export const stars = (v) => '★'.repeat(Math.round(v)) + '☆'.repeat(5 - Math.round(v));
const routeName = (r) => cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city);
export function placeOf(P, p) {
  if (p.role === 'hub' || p.role === 'adm') return cityName(W.airports[p.at].city);
  const r = P.routes.find((x) => x.id === p.at), n = routesOf(p).length; return r ? routeName(r) + (n > 1 ? ' +' + (n - 1) : '') : '';
}
export const stateChip = (g, P, p) => { if (sickNow(g, p)) return el('span', { class: 'load low', text: 'Sjukskriven' }); const st = staffState(g, P, p); return el('span', { class: 'load ' + STATE_CLS[st], text: STATE[st] }); };
const sevText = (p) => { const t = '(avgångsvederlag ' + money(p.sal * 3) + ')'; return t; };
const growText = (c) => (c.pot - c.sk >= 1 ? 'Kan utvecklas mycket' : c.pot - c.sk >= 0.5 ? 'Kan utvecklas' : null);
// En rad för en chef: namn, roll och plats, ålder och land; läget till höger.
export function staffRow(g, P, p) {
  const y = yearOf(g.m);
  return el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'staff', 'data-id': p.id },
    el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: p.n }),
      el('small', {}, el('span', { text: ROLE[p.role] }), el('span', { 'data-no-tr': '', text: ' · ' + placeOf(P, p) })),
      el('small', { text: ageOf(p, y) + ' år · ' + money(p.sal) + '/mån' })),
    el('span', { class: 'row-end' }, stateChip(g, P, p))));
}
// Order till hubbchefen (råden kommer varje månad av sig själva): nya linjer, anställa linjechefer, strategi för navets linjechefer.
// Order till den administrativa chefen (råden kommer varje månad av sig själva): anställa, byta ut och hålla kvar.
// Vems strategi gäller på linjen när hubbchefen styr linjecheferna (användaren 2026-12-20: chefen gjorde inte det jag valt).
// Utför strategin nu (användaren 2026-12-20): pris och turer direkt, utan att vänta till nästa månad.
const nowBtn = (r) => (r.st ? el('div', { class: 'btn-row' }, btn('Utför strategin nu', 'snow', { class: 'btn small', 'data-r': r.id })) : null);
// Nivå och mål (användaren 2026-12-20): lönen följer nivån, och varje nivå har ett resultatmål.
const HIRE_TGT = { line: 'Målet efter nivå: beläggning 65 % (junior), 75 % (erfaren) eller 85 % (senior).', hub: 'Målet efter nivå: 60 % (junior), 75 % (erfaren) eller 90 % (senior) av navets linjer med vinst.', adm: 'Målet efter nivå: bolagets marginal 2 % (junior), 5 % (erfaren) eller 8 % (senior).' };
const TGT_K = { line: 'Beläggning', hub: 'Navets linjer med vinst', adm: 'Bolagets marginal' };
export const tierText = (p) => TIER_NAME[tierOf(p)] + ' · mål ' + TGT_K[p.role || 'line'].toLowerCase() + ' ' + pct(targetOf(p));
function tierRows(g, P, p) {
  const res = chiefResult(g, P, p), tg = targetOf(p);
  return el('div', { class: 'est' }, kv('Nivå', TIER_NAME[tierOf(p)]), kv('Mål: ' + TGT_K[p.role].toLowerCase(), pct(tg)),
    res != null ? kv('Utfall', pct(res), res >= tg ? 'pos' : 'neg') : null);
}
function stratNote(P, r) {
  if (P.cs && !r.ms) return el('p', { class: 'muted', text: 'Bolagets strategi från administrationen gäller. Väljer du här gäller ditt val för den här linjen.' });
  const h = hubChief(P, routeHub(P, r));
  if (!h || !h.lead) return null;
  if (r.ms) return el('div', { class: 'keep' }, el('p', { class: 'muted', text: 'Ditt val. Hubbchefen ändrar inte strategin på den här linjen.' }), el('div', { class: 'btn-row' }, btn('Låt hubbchefen välja', 'sauto', { class: 'btn small', 'data-r': r.id })));
  return el('p', { class: 'muted', text: h.hs ? 'Följer din riktning för navet. Väljer du här gäller ditt val för den här linjen.' : 'Hubbchefen väljer strategi varje kvartal efter beläggningen. Väljer du här gäller ditt val för den här linjen.' });
}
export function admOrders(g, P) {
  const ac = admChief(P);
  return el('div', { class: 'keep orders' },
    el('h3', { class: 'sub-h', text: ac ? 'Order till den administrativa chefen' : 'Order till administrationen' }),
    el('h3', { class: 'sub-h', text: 'Bolagets strategi' }),
    seg('cstrat', [['auto', 'Cheferna väljer'], ['bal', 'Balans'], ['agg', 'Aggressiv'], ['prof', 'Vinst']], P.cs || 'auto'),
    el('p', { class: 'muted', text: P.cs ? 'Gäller alla linjer, också nya. Varken hubb- eller linjechefer byter strategi.' : 'Hubb- och linjecheferna väljer strategi. Väljer du här gäller det hela bolaget.' }),
    el('h3', { class: 'sub-h', text: 'Hubbcheferna' }),
    seg('admauto', [['on', 'Administrationen sköter dem'], ['off', 'Jag sköter dem']], P.autoHub ? 'on' : 'off'),
    el('p', { class: 'muted', text: P.autoHub ? 'Administrationen anställer hubbchefer där de saknas, också när någon går i pension, och höjer lönen för bra chefer under marknadslön.' : 'Du sköter hubbcheferna. Administrationen ger råd om vem som bör anställas eller få högre lön.' }),
    el('p', { class: 'muted', text: 'Inställningarna hör till hubben: en ny hubbchef tar över dem.' }),
    el('h3', { class: 'sub-h', text: 'Slitna plan' }),
    seg('autorenew', [['1', 'Hubbcheferna ersätter dem'], ['0', 'Jag sköter det']], P.autoRenew ? '1' : '0'),
    el('p', { class: 'muted', text: P.autoRenew ? 'Ett plan som är nere på 20 % skick ersätts med ett leasat av samma typ eller nästa lämpliga uppgradering. Det gamla säljs eller lämnas tillbaka.' : 'Du ersätter slitna plan själv under Flotta. Administrationen ger råd.' }),
    el('h3', { class: 'sub-h', text: 'Linjechefer' }),
    el('p', { class: 'muted', text: 'Hubbcheferna sköter alltid linjecheferna. Hur många får bolaget ha?' }),
    seg('lcpct', [['0', 'Fritt'], ['100', '1 per 1'], ['50', '1 per 2'], ['33', '1 per 3'], ['17', '1 per 6']], String(P.lcPct || 0)),
    el('p', { class: 'muted', text: P.lcPct ? 'Varje hubbchef håller antalet linjechefer vid andelen och fördelar linjerna mellan dem. Blir de minst 10 % för många sägs de svagaste upp (avgångsvederlag).' : 'Varje hubbchef bestämmer själv hur många linjechefer navet ska ha.' }),
    el('h3', { class: 'sub-h', text: 'Satsningar' }),
    seg('invadm', [['0', 'Jag styr dem'], ['1', 'Administrationen styr']], P.invAdm ? '1' : '0'),
    el('p', { class: 'muted', text: P.invAdm ? 'Administrationen höjer och sänker service, marknadsföring, underhåll och personal själv när den har mandat.' : 'Service, marknadsföring, underhåll och personal ändras bara av dig (under Bolaget). Cheferna föreslår, men gör det aldrig själva.' }),
    el('h3', { class: 'sub-h', text: 'Renovering' }),
    el('p', { class: 'muted', text: 'Hubbcheferna renoverar kabinen vart' }),
    seg('autorefit', [['0', 'Aldrig'], ['8', '8 år'], ['10', '10 år'], ['12', '12 år'], ['15', '15 år']], String(P.autoRefit === 1 ? 12 : P.autoRefit || 0)),
    el('p', { class: 'muted', text: P.autoRefit ? 'Plan yngre än 22 år får en ny kabin när den gamla nått den åldern, högst fyra per nav och månad, när kassan räcker.' : 'Du renoverar plan själv: tryck på ett plan under Flotta.' }),
    el('h3', { class: 'sub-h', text: 'Svaga chefer' }),
    el('p', { class: 'muted', text: 'Administrationen byter ut svaga chefer efter' }), seg('autorep', [['0', 'Aldrig'], ['6', '6 mån'], ['12', '1 år'], ['24', '2 år']], String(P.autoRep || 0)),
    el('p', { class: 'muted', text: P.autoRep ? 'Administrationen byter ut hubb- och linjechefer som varit svaga så länge, mot en med mellanerfarenhet. Avgångsvederlag tre månadslöner.' : 'Du får förslag att byta ut svaga chefer, med tre ersättare att välja mellan.' }));
}
export function orders(g, P, h) {
  const nLines = P.routes.some((r) => routeHub(P, r) === h.at && !r.manual);   // riktningen gäller också linjechefer som anställs senare
  return el('div', { class: 'keep orders', 'data-hub': h.id },
    el('h3', { class: 'sub-h', text: 'Order till hubbchefen' }),
    el('div', { class: 'btn-row' }, btn('Föreslå nya linjer', 'hideas', { class: 'btn', 'data-id': h.id })),
    el('p', { class: 'muted', text: 'Nya linjer: tre förslag med plan, kalkyl och linjechef; du väljer hur planen betalas.' }),
    el('h3', { class: 'sub-h', text: 'Linjecheferna' }),
    lcSummary(g, P, h),
    el('p', { class: 'muted', text: h.ah ? 'Hubbchefen anställer linjechefer där de saknas, också när någon går i pension, fördelar linjer efter belastning, väljer strategi och höjer lönen för bra chefer under marknadslön.' : 'Du sköter linjecheferna. Hubbchefen ger råd.' }),
    nLines && !P.lcPct ? lcBox(g, P, h) : null,
    nLines && P.lcPct ? el('p', { class: 'muted', text: `Antalet linjechefer följer administrationens andel: ${P.lcPct} % av linjerna.` }) : null,
    nLines ? el('h3', { class: 'sub-h', text: 'Riktning för linjecheferna' }) : null,
    nLines && P.cs ? el('p', { class: 'muted', text: 'Bolagets strategi från administrationen gäller. Ändra den under Administrationen.' }) : null,
    nLines && !P.cs ? seg('hstrat_all', [...(h.ah ? [['auto', 'Hubbchefen väljer']] : []), ['bal', 'Balans'], ['agg', 'Aggressiv'], ['prof', 'Vinst']], h.hs || (h.ah ? 'auto' : '')) : null,
    nLines && !P.cs ? el('p', { class: 'muted', text: h.hs ? STRAT[h.hs] : h.ah ? 'Hubbchefen väljer strategi för varje linje efter beläggningen: aggressiv när planen är tomma, vinst när de är fulla.' : 'Välj en riktning för alla navets linjer, eller ändra en linje i taget.' }) : null,
    nLines && h.hs ? el('p', { class: 'muted', text: 'Gäller alla navets linjer, också nya.' }) : null,
    !h.lc && h.sp > 3 ? el('p', { class: 'muted', text: `Efter nedskärningen fördelar hubbchefen upp till ${h.sp} i belastning per linjechef.` }) : null);
}
// Antal linjechefer (användaren 2026-12-19): reglaget visar vad ett annat antal ger; Verkställ säger upp de svagaste eller anställer nya.
// Administrationen sköter (användaren 2026-12-22): det som annars tar tid varje månad.
const AUTO = [
  ['aIdle', 'Lediga plan', [['0', 'Jag'], ['1', 'Sätt in'], ['2', 'Sätt in eller sälj']], 'Sätts in på den fullaste lönsamma linjen de klarar. Med Sälj: säljs efter tre månader utan linje.'],
  ['aClose', 'Förlustlinjer', [['0', 'Jag'], ['6', 'Efter 6 mån'], ['12', 'Efter 12 mån']], 'Läggs ned efter så många månader med förlust i rad (inte under säsongsvila). Planen blir lediga.'],
  ['aOpen', 'Nya linjer', [['0', 'Jag'], ['1', '1 per nav'], ['3', '3 per nav'], ['5', '5 per nav']], 'Varje kvartal öppnar hubbcheferna så många lönsamma linjer, med leasade plan, när kassan är över reserven.'],
  ['aBuy', 'Köpa loss leasade plan', [['0', 'Jag'], ['1', 'När det lönar sig']], 'Kontant, när det sparar varje månad och kassan stannar över reserven.'],
  ['aRepay', 'Lösa lån', [['0', 'Jag'], ['1', 'När kassan räcker']], 'Dyraste lånet först, när kassan stannar över reserven.'],
  ['aHedge', 'Bränslesäkring', [['0', 'Jag'], ['1', 'När priset är lågt']], 'Säkrar 12 månader när bränslet är minst 6 % billigare än normalt.'],
  ['repShort', 'Månadsrapporten', [['0', 'Hela'], ['1', 'Bara avvikelser']], 'Kort: linjer med vinst, chefernas ändringar och hubbchefernas rapporter visas inte.'],
];
export function autoCard(P) {
  return card('', el('h2', { text: 'Administrationen sköter' }),
    el('p', { class: 'muted', text: `Reserven är tre månaders kostnader: ${money(reserveCash(P))}.` }),
    ...AUTO.flatMap(([k, name, opts, text]) => [el('h3', { class: 'sub-h', text: name }), seg('auto', opts.map(([v, l]) => [k + ':' + v, l]), k + ':' + (P[k] || 0)), P[k] ? el('p', { class: 'muted', text }) : null]));
}
// Samlad kvalitet för en grupp chefer (användaren 2026-12-22): snittkompetens och hur många som är bra, svaga eller nya.
export function teamRows(g, P, ls) {
  if (!ls.length) return [];
  const sk = ls.reduce((t, p) => t + p.sk, 0) / ls.length, st = ls.map((p) => staffState(g, P, p)), n = (k) => st.filter((x) => x === k).length;
  const q = Math.round(ls.reduce((t, p) => t + staffQ(g, P, p), 0) / ls.length * 100);
  return [kv('Snittkompetens', stars(sk)), kv('Samlad kvalitet', q + ' %', q >= 55 ? 'pos' : q < 45 ? 'neg' : ''),
    n('top') + n('good') ? kv('Bra', String(n('top') + n('good')), 'pos') : null, n('weak') ? kv('Svaga', String(n('weak')), 'neg') : null,
    n('new') ? kv('Nya i jobbet', String(n('new'))) : null, n('unhappy') ? kv('Missnöjda', String(n('unhappy')), 'neg') : null];
}
// Linjecheferna i navet i korthet: hur många, löner, läge, linjer utan chef.
function lcSummary(g, P, h) {
  const rs = P.routes.filter((r) => routeHub(P, r) === h.at && !r.manual), ls = (P.staff || []).filter((p) => p.role === 'line' && rs.some((r) => r.id === p.at));
  if (!rs.length) return null;
  const sal = ls.reduce((t, p) => t + p.sal, 0), weak = ls.filter((p) => staffState(g, P, p) === 'weak').length, none = rs.filter((r) => !lineChief(P, r.id)).length;
  return el('div', { class: 'est' }, kv('Linjechefer', `${ls.length} för ${rs.length} linjer`), kv('Löner', money(sal) + '/mån'), ...teamRows(g, P, ls), none ? kv('Linjer utan egen chef', String(none)) : null);
}
function lcBox(g, P, h) {
  const cur = lineChiefPlan(g, P, h, 1).cur, max = P.routes.filter((r) => routeHub(P, r) === h.at && !r.manual).length;
  const want = Math.max(1, Math.min(max, (S.lcWant && S.lcWant[h.id]) || cur || 1)), pl = lineChiefPlan(g, P, h, want), pc = (v) => Math.round(v * 100) + ' %';
  return el('div', { class: 'lc-box' },
    el('label', { class: 'field' }, el('span', { text: `Antal linjechefer: ${want} för ${max} linjer` }),
      el('input', { type: 'range', min: 1, max, step: 1, value: want, 'data-on': 'lcwant', 'data-id': h.id, 'aria-label': 'Antal linjechefer' })),
    el('div', { class: 'est' }, kv('Belastning per chef', pl.work.toFixed(1).replace('.', ',')), kv('Hinner med', pc(pl.reach) + ' av linjerna varje månad', pl.reach < 1 ? 'neg' : ''),
      pl.cover < max ? kv('Utan linjechef', String(max - pl.cover), 'neg') : null,
      pl.fire ? kv('Sägs upp', `${pl.fire} · vederlag ${money(pl.sev)}`, 'neg') : null, pl.fire ? kv('Sparar i lön', money(pl.save) + '/mån', 'pos') : null,
      pl.hire ? kv('Anställs', `${pl.hire} · ca ${money(pl.pay)}/mån`, 'neg') : null),
    want !== cur ? el('div', { class: 'btn-row' }, btn(want < cur ? `Säg upp ${cur - want}` : `Anställ ${want - cur}`, 'lcset', { class: 'btn' + (want < cur ? ' danger' : ' primary'), 'data-id': h.id, 'data-n': want })) : null,
    el('p', { class: 'muted', text: 'Färre chefer sparar lön men var och en får fler linjer. Över 2 i belastning hinner de inte alla linjer varje månad. Hubbchefen säger upp de svagaste och fördelar om alla linjer.' }));
}
// Linjechefens linjer och belastning (arbete: linjer med konkurrens väger tungt, utan konkurrens lätt): lägga till och ta bort linjer.
function lineLoad(g, P, p) {
  const mine = routesOf(p).map((id) => P.routes.find((r) => r.id === id)).filter(Boolean), n = mine.length, w = lineWork(g, P, p), reach = lineReach(w);
  const tag = (r) => routeWork(g, P, r) < 0.5 ? ' · ingen konkurrens' : '';
  const hub = routeHub(P, mine[0]), free = P.routes.filter((r) => routeHub(P, r) === hub && !lineChief(P, r.id) && !r.manual).slice(0, 6);
  return el('div', {}, el('h3', { class: 'sub-h', text: 'Linjer' }),
    el('div', { class: 'est' }, kv('Linjer', String(n)), kv('Belastning', w.toFixed(1).replace('.', ','), w > 2 ? 'neg' : ''), kv('Hinner med', pct(reach) + ' av linjerna varje månad', reach < 1 ? 'neg' : ''), sickNow(g, p) ? kv('Sjukskriven till', monthName(p.sick), 'neg') : null),
    el('ul', { class: 'rows' }, mine.map((r, i) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: (r.st ? pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) : r.freq + ' turer/v') + tag(r) })),
      i ? btn('Ta bort', 'sxdel', { class: 'link', 'data-id': p.id, 'data-r': r.id }) : null)))),
    free.length && n < 6 ? el('p', { class: 'muted', text: 'Ge hen fler linjer från navet:' }) : null,
    free.length && n < 6 ? el('ul', { class: 'rows' }, free.map((r) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: (r.st ? pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) : r.freq + ' turer/v') + tag(r) })),
      btn('Lägg till', 'sxadd', { class: 'link', 'data-id': p.id, 'data-r': r.id }))))) : null,
    el('p', { class: 'muted', text: 'En linje med konkurrenter räknas som 1–1,5 i belastning (priser och turer måste bevakas), en linje utan konkurrens bara 0,3. Över 2 hinner hen inte gå igenom alla linjer varje månad, humöret sjunker och risken för sjukskrivning ökar. Fler linjechefer kostar mer men följer marknaden bättre.' }));
}
const payText = (v) => { const t = 'ny lön ' + money(v) + '/mån'; return t; };
const PROMO = { line: 'Till linjen', hub: 'Hubbchef i', adm: 'Administrativ chef' };
// Linjer: vem som sköter linjen.
export function routeStaff(g, P, r) {
  const lc = lineChief(P, r.id), h = hubChief(P, routeHub(P, r)), y = yearOf(g.m);
  const out = [el('h3', { class: 'sub-h', text: 'Vem sköter linjen' })];
  if (lc) {
    out.push(el('ul', { class: 'rows' }, staffRow(g, P, lc)), seg('sstrat', STRAT_SEG, r.mgr || 'bal'), el('p', { class: 'muted', text: STRAT[r.mgr || 'bal'] }), stratNote(P, r), nowBtn(r));
    return out;
  }
  out.push(el('p', { class: 'muted', text: h ? 'Ingen linjechef: du sköter turer och pris själv. Hubbchefen ger råd men styr inte linjen.' : 'Ingen linjechef: du sköter turer och pris själv.' }),
    h ? seg('rself', [['team', 'Hubbchefen får tillsätta en linjechef'], ['me', 'Jag behåller linjen']], r.manual ? 'me' : 'team') : null,
    el('div', { class: 'est' }, kv('En linjechef kostar ungefär', money(marketPay('line', 3, W.airports[r.a].cc, y)) + '/mån')),
    el('div', { class: 'btn-row' }, btn('Anställ linjechef', 'hire', { class: 'btn', 'data-role': 'line', 'data-at': r.id })));
  return out;
}
// Pensionen: året hen går (i december).
const retireAt = (g, p) => { let m = (p.by + retireAge(p)) * 12 + retireMonth(p); while (m < g.m) m += 12; return m; };   // samma regel som i sim.js
const kv0 = (g, p) => { const m = retireAt(g, p); return el('div', { class: 'est' }, kv('Ålder', ageOf(p, yearOf(g.m)) + ' år'), kv('Går i pension', monthName(m), m - g.m <= 12 ? 'neg' : '')); };
// Mätvärden förra månaden för linjerna chefen ansvarar för (användaren 2026-12-20).
function kpiRows(g, P, p) {
  const line = p.role === 'line', k = chiefKpi(g, P, p, line ? targetOf(p) : 0.75);
  if (!k.n) return null;
  return [el('h3', { class: 'sub-h', text: 'Mätvärden förra månaden' }), el('div', { class: 'est' }, kv('Linjer', String(k.n)), kv('Beläggning i snitt', pct(k.load)),
    kv(line ? 'Linjer som når målet' : 'Linjer med minst 75 %', pct(k.ge75), k.ge75 >= 0.75 ? 'pos' : k.ge75 < 0.5 ? 'neg' : ''), kv('Resultat', money(k.profit, { sign: true }), k.profit >= 0 ? 'pos' : 'neg'))];
}
// Kortet om en chef: läge, kompetens, lön, pension; byt ut eller sparka.
function staffSheet(sh) {
  const g = S.g, P = me(), p = (P.staff || []).find((x) => x.id === sh.id), y = yearOf(g.m);
  if (!p) return [el('p', { text: 'Personen arbetar inte här längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const mkt = marketPay(p.role, p.sk, p.cc, y), r = p.role === 'line' && P.routes.find((x) => x.id === p.at);
  const sub = el('p', { class: 'muted' }, el('span', { text: ROLE[p.role] }), el('span', { 'data-no-tr': '', text: ' · ' + placeOf(P, p) }));
  return [el('h2', { class: 'sheet-title', 'data-no-tr': '', text: p.n }), sub,
    el('div', { class: 'est' }, kv('Läge', STATE[staffState(g, P, p)]), kv('Kompetens', stars(p.sk)), kv('Hur bra just nu', pct(staffQ(g, P, p))),
      kv('Lön per månad', money(p.sal)), kv('Marknadslön', money(mkt), p.sal < mkt * 0.9 ? 'neg' : '')),
    p.sal < mkt * 0.9 ? el('p', { class: 'muted', text: 'Under marknadslön: en bra chef kan lockas bort.' }) : null,
    kv0(g, p),
    tierRows(g, P, p),
    tierOf(p) < 2 ? el('p', { class: 'muted', text: 'Chefen växer med åren. Vid nästa nivå höjs lönen till 92 % av marknadslönen och målet blir högre. Det blir billigare än att anställa en senior direkt.' }) : null,
    kpiRows(g, P, p),
    g.m - p.hm < rampMonths(p) ? el('p', { class: 'muted', text: `Kommer in i rollen: ungefär ${rampMonths(p) - (g.m - p.hm)} mån kvar. Mindre erfarna behöver längre tid.` }) : null,
    p.role === 'hub' ? orders(g, P, p) : null,
    p.role === 'adm' ? admOrders(g, P) : null,
    r ? el('h3', { class: 'sub-h', text: 'Strategi' }) : null, r ? seg('sstrat', STRAT_SEG, r.mgr || 'bal') : null, r ? el('p', { class: 'muted', text: STRAT[r.mgr || 'bal'] }) : null, r ? stratNote(P, r) : null, r ? nowBtn(r) : null,
    p.role === 'line' ? lineLoad(g, P, p) : null,
    el('div', { class: 'btn-row' }, btn('Byt ut', 'hire', { class: 'btn', 'data-role': p.role, 'data-at': p.at }), btn('Sparka', 'sfire', { class: 'btn danger', 'data-id': p.id })),
    el('p', { class: 'muted', text: 'Att sparka kostar tre månadslöner.' }),
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
}
// Anställa: fem kandidater med olika ålder, kompetens och lön.
function hireSheet(sh) {
  const g = S.g, P = me(), y = yearOf(g.m);
  const okAt = sh.role === 'adm' ? sh.at === P.home : sh.role === 'hub' ? hubsOf(P).includes(sh.at) : P.routes.some((r) => r.id === sh.at);
  if (!okAt) return [el('p', { text: 'Platsen finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const cs = candidates(g, P, sh.role, sh.at), old = sh.role === 'adm' ? admChief(P) : sh.role === 'hub' ? hubChief(P, sh.at) : lineChief(P, sh.at);
  const place = sh.role === 'adm' ? P.name + ' · ' + W.airports[sh.at].name : sh.role === 'hub' ? W.airports[sh.at].name : routeName(P.routes.find((r) => r.id === sh.at));
  const hr = sh.role === 'line' && P.routes.find((r) => r.id === sh.at);
  sh.strat = sh.strat || (hr && hr.mgr) || 'bal';   // linjens strategi: den nya chefen tar över den
  return [el('h2', { class: 'sheet-title', text: sh.role === 'adm' ? 'Anställ administrativ chef' : sh.role === 'hub' ? 'Anställ hubbchef' : 'Anställ linjechef' }), el('p', { class: 'muted', 'data-no-tr': '', text: place }),
    el('p', { class: 'muted', text: HIRE_TGT[sh.role] }), el('p', { class: 'muted', text: 'Yngre är billigare och växer till nästa nivå med åren, med en löneökning på vägen. Äldre når målet direkt men kostar mer. Rekryteringen kostar en månadslön.' }),
    old ? el('p', { class: 'neg' }, el('span', { text: 'Ersätter ' }), el('b', { 'data-no-tr': '', text: old.n }), el('span', { text: sevText(old) })) : null,
    sh.role === 'line' ? el('h3', { class: 'sub-h', text: 'Strategi' }) : null, sh.role === 'line' && !P.cs ? seg('hstrat', STRAT_SEG, sh.strat) : null,
    sh.role === 'line' && P.cs ? el('p', { class: 'muted', text: 'Bolagets strategi från administrationen gäller. Ändra den under Administrationen.' }) : null,
    el('ul', { class: 'cands' }, cs.map((c, i) => {
      const d = Math.round((c.sal / marketPay(sh.role, c.sk, c.cc, y) - 1) * 100), gr = growText(c);
      return el('li', { class: 'cand' }, el('div', { class: 'cand-head' }, el('b', { 'data-no-tr': '', text: c.n }), el('span', { class: 'stars', 'data-no-tr': '', 'aria-label': 'Kompetens ' + Math.round(c.sk) + ' av 5', text: stars(c.sk) })),
        el('small', { text: ageOf(c, y) + ' år · ' + (c.f ? 'kvinna' : 'man') + ' · ' + country(c.cc) }),
        el('small', { text: tierText(c) }),
        gr ? el('small', { class: 'pos', text: gr }) : null,
        el('div', { class: 'cand-foot' }, el('span', {}, el('b', { text: money(c.sal) + '/mån' }), el('small', { class: 'muted', text: d === 0 ? ' marknadslön' : ' ' + (d > 0 ? '+' : '−') + Math.abs(d) + ' % mot marknaden' })),
          btn('Anställ', 'hireok', { class: 'btn small primary', 'data-i': String(i) })));
    })),
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
}
function fireQ(sh) {
  const P = me(), p = (P.staff || []).find((x) => x.id === sh.id);
  if (!p) return [el('p', { text: 'Personen arbetar inte här längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  return [el('h2', { class: 'sheet-title', text: 'Sparka?' }), el('p', {}, el('b', { 'data-no-tr': '', text: p.n }), el('span', { text: ' · avgångsvederlag ' + money(p.sal * 3) })),
    el('p', { class: 'muted', text: p.role === 'adm' ? 'Utan administrativ chef ger administrationen färre råd och kostar lite mer.' : p.role === 'hub' ? 'Navets linjechefer blir lite sämre utan en hubbchef.' : 'Linjen sköts av hubbchefen eller dig tills du anställer en ny linjechef.' }),
    el('div', { class: 'dlg-actions' }, btn('Sparka', 'sfireok', { class: 'btn danger', 'data-id': p.id }), btn('Avbryt', 'close', { class: 'btn' }))];
}
export const SHEETS = { staff: staffSheet, hire: hireSheet, firestaffq: fireQ };
// Lagret där handlingen sker: sheet2 om det är öppet, annars sheet.
const top = () => S.sheet2 || S.sheet;
const routeOfSheet = () => { const sh = top(), P = me(); if (!sh) return null; if (sh.kind === 'route') return P.routes.find((r) => r.id === sh.id); if (sh.kind === 'staff') { const p = (P.staff || []).find((x) => x.id === sh.id); return p && p.role === 'line' ? P.routes.find((r) => r.id === p.at) : null; } return null; };
export const ACTS = {
  lcwant: (t, c) => { (S.lcWant = S.lcWant || {})[t.dataset.id] = +t.value; c.render(); },
  lcset: (t, c) => {
    const P = me(), h = (P.staff || []).find((p) => p.id === t.dataset.id); if (!h) return;
    const out = setLineChiefs(S.g, P, h, +t.dataset.n); delete S.lcWant[h.id]; c.persist(); c.render();
    c.toast(out.fired.length ? `${out.fired.length} linjechefer uppsagda, linjerna omfördelade` : `${out.hired.length} linjechefer anställda, linjerna omfördelade`);
  },
  seg_hauto: (t, c) => { const w = t.closest('[data-hub]'), p = w && (me().staff || []).find((x) => x.id === w.dataset.hub); if (!p) return; if (t.dataset.v === 'on') { p.ah = true; p.lead = true; } else { delete p.ah; delete p.lead; } c.persist(); c.render(); },
  seg_autorenew: (t, c) => { const P = me(); if (t.dataset.v === '1') P.autoRenew = 1; else delete P.autoRenew; c.persist(); c.render(); },
  seg_auto: (t, c) => { const P = me(), [k, v] = t.dataset.v.split(':'), n = +v; if (!AUTO.some((x) => x[0] === k)) return; if (n) P[k] = n; else delete P[k]; c.persist(); c.render(); },
  seg_lcpct: (t, c) => { const P = me(), v = +t.dataset.v; if (v) P.lcPct = v; else delete P.lcPct; c.persist(); c.render(); },
  seg_invadm: (t, c) => { const P = me(); if (t.dataset.v === '1') P.invAdm = 1; else delete P.invAdm; c.persist(); c.render(); },
  seg_autorefit: (t, c) => { const P = me(), v = +t.dataset.v; if (v) P.autoRefit = v; else delete P.autoRefit; c.persist(); c.render(); },
  seg_autorep: (t, c) => { const P = me(), v = +t.dataset.v; if (v) P.autoRep = v; else delete P.autoRep; c.persist(); c.render(); },
  seg_cstrat: (t, c) => { const n = setCompanyStrat(S.g, me(), t.dataset.v); c.persist(); c.render(); if (n) c.toast('Bolagets strategi gäller ' + n + ' linjer'); },
  seg_admauto: (t, c) => { const P = me(); if (t.dataset.v === 'on') P.autoHub = true; else delete P.autoHub; c.persist(); c.render(); },
  sxadd: (t, c) => { if (assignRoute(S.g, me(), t.dataset.id, +t.dataset.r || t.dataset.r)) { c.persist(); c.render(); } },
  sxdel: (t, c) => { if (unassignRoute(S.g, me(), t.dataset.id, +t.dataset.r || t.dataset.r)) { c.persist(); c.render(); } },
  staff: (t, c) => { const o = { kind: 'staff', id: t.dataset.id }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  hire: (t, c) => { const o = { kind: 'hire', role: t.dataset.role, at: t.dataset.at }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  seg_hstrat: (t, c) => { top().strat = t.dataset.v; top().own = true; c.render(); },
  hireok: (t, c) => {
    const sh = top(), cand = candidates(S.g, me(), sh.role, sh.at)[+t.dataset.i];
    const p = cand && hireStaff(S.g, me(), cand, sh.strat, !!sh.own);
    if (!p) return;
    if (S.sheet2 === sh) S.sheet2 = null; else S.sheet = null;
    if (S.sheet && S.sheet.kind === 'staff' && !(me().staff || []).some((x) => x.id === S.sheet.id)) S.sheet = { kind: 'staff', id: p.id };
    c.persist(); c.render(); c.toast(p.role === 'adm' ? 'Ny administrativ chef anställd' : p.role === 'hub' ? 'Ny hubbchef anställd' : 'Ny linjechef anställd');
  },
  seg_rself: (t, c) => { const r = routeOfSheet(); if (!r) return; if (t.dataset.v === 'me') r.manual = 1; else delete r.manual; c.persist(); c.render(); },
  sauto: (t, c) => { const r = me().routes.find((x) => x.id === t.dataset.r); if (r) { delete r.ms; const h = hubChief(me(), routeHub(me(), r)); if (h && h.hs) r.mgr = h.hs; c.persist(); c.render(); } },
  // byter du strategi sätter linjechefen det nya priset direkt (användaren 2026-12-20)
  seg_sstrat: (t, c) => { const r = routeOfSheet(); if (r && MGR.includes(t.dataset.v)) { r.mgr = t.dataset.v; r.ms = 1; const n = stratNow(S.g, me(), r); c.persist(); c.render(); if (n) c.toast('Priset följer den nya strategin'); } },
  snow: (t, c) => { const r = me().routes.find((x) => x.id === t.dataset.r); if (!r) return; const n = stratNow(S.g, me(), r); c.persist(); c.render(); c.toast(n ? 'Linjechefen har satt pris och turer efter strategin' : 'Pris och turer följer redan strategin'); },
  sfire: (t, c) => { S.sheet2 = { kind: 'firestaffq', id: t.dataset.id }; c.render(); },
  sfireok: (t, c) => { fireStaff(S.g, me(), t.dataset.id); S.sheet2 = null; if (S.sheet && S.sheet.kind === 'staff') S.sheet = null; c.persist(); c.render(); c.toast('Sparkad'); },
  seg_askmode: (t, c) => { const P = me(), ask = t.dataset.v === 'ask'; if (ask) P.ask = true; else { delete P.ask; S.g.props = []; } for (const p of P.staff || []) { if (ask) p.ask = true; else delete p.ask; } c.persist(); c.render(); },
};
