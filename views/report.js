// views/report.js – rapporten efter en spelad period (en månad eller framspolning) och knappraden Spela.
import { W } from '../sim.js';
import { S, el, btn, money, int, pct, me, cityName, typeName, kv, monthName, spark } from '../ui.js';
import { newsText, adviceList, propsList, whatText, MS_NAME } from './company.js';
import { CAUSE } from './routes.js';
import { STATE, ROLE, placeOf } from './staff.js';
import { fleetValue, predecessor, fuelPerSeat, companyValue } from '../sim.js';
// Dotterbolagens värde räknas in i slutbokslutet.
const subsValue = (g) => Object.values(g.al).filter((a) => !a.dead && a.owner === g.me).reduce((s, a) => s + companyValue(g, a), 0);

// Knappraden ovanför menyn: datum, kassa och Nästa månad. En månad i taget (användaren 2026-12-19: planen kommer direkt).
export function playbar() {
  const g = S.g, P = me();
  if (g.over) return [el('span', { class: 'play-date', text: g.over.why === 'end' ? 'Spelet är slut' : g.over.why === 'sold' ? 'Bolaget är sålt' : 'Konkurs' }),
    g.over.why === 'sold' && g.over.m === g.m && g.over.value ? btn('Ångra', 'unsell', { class: 'btn play' }) : null, btn('Till start', 'quitbar', { class: 'btn primary play' })];
  return [el('div', { class: 'play-info' }, el('span', { class: 'play-date', text: monthName(g.m) }), el('b', { class: 'play-cash ' + (P.cash < 0 ? 'neg' : ''), text: money(P.cash) })),
    btn('Nästa månad', 'play', { class: 'btn primary play' })];
}
export function render() {
  const r = S.report, g = S.g, P = me(), reps = r.reps.filter(Boolean);
  const n = reps.length, sum = (k) => reps.reduce((s, x) => s + (x[k] || 0), 0);
  const title = n === 1 ? 'Rapport ' + monthName(r.from) : 'Rapport ' + monthName(r.from) + ' – ' + monthName(r.to - 1);
  const out = [el('h2', { class: 'sheet-title', text: title })];
  if (g.over) out.push(el('p', { class: 'over', text: g.over.why === 'end' ? 'Spelet är slut: december 2040. Bolagets värde: ' + money(P.cash + fleetValue(g, P) - P.loans.reduce((s, l) => s + l.bal, 0) + subsValue(g)) + '.' : g.over.why === 'sold' ? 'Bolaget är sålt för ' + money(g.over.value || 0) + '. Det är er poäng.' : 'Kassan har varit negativ i sex månader. Bolaget har gått i konkurs.' }));
  if (!n) return [...out, btn('Stäng', 'close', { class: 'btn' })];
  const last = reps[n - 1];
  out.push(el('div', { class: 'stats3' },
    el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: int(sum('pax')) }), el('span', { text: 'resenärer' })),
    el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: money(sum('rev')) }), el('span', { text: 'intäkter' })),
    el('div', { class: 'stat' }, el('b', { class: 'stat-n ' + (sum('profit') >= 0 ? 'pos' : 'neg'), text: money(sum('profit'), { sign: true }) }), el('span', { text: 'resultat' }))));
  if (n > 1) out.push(spark(reps.map((x) => x.profit)));
  // kostnaderna fälls ut (förenkling 2026-12-19): först bara summan och kassan
  if (S.repCost) out.push(el('div', { class: 'est' }, kv('Bränsle', money(-sum('fuel'))), kv('Besättning', money(-sum('crew'))), kv('Underhåll', money(-sum('maint'))), kv('Avgifter', money(-sum('fees'))),
    kv('Service och försäljning', money(-(sum('service') + sum('sales')))), kv('Marknadsföring', money(-sum('marketing'))), kv('Huvudkontor', money(-sum('admin'))), sum('sale') ? kv('Förlust vid försäljning av plan', money(sum('sale'))) : null, sum('xfer') ? kv('Bytesresenärer (räknat per sträcka)', int(sum('xfer'))) : null, sum('hub') ? kv('Nav', money(-sum('hub'))) : null, sum('lease') ? kv('Leasing', money(-sum('lease'))) : null, sum('ins') ? kv('Försäkring', money(-sum('ins'))) : null, sum('disr') ? kv('Störningar och tillbud', money(-sum('disr'))) : null, kv('Räntor', money(-sum('interest'))), kv('Avskrivningar (planens värdeminskning)', money(-sum('dep'))),
    kv('Kassa nu', money(last.cash), last.cash < 0 ? 'neg' : '')));
  else out.push(el('div', { class: 'est' }, kv('Kostnader', money(-(sum('rev') - sum('profit')))), kv('Kassa nu', money(last.cash), last.cash < 0 ? 'neg' : '')));
  out.push(el('div', { class: 'btn-row' }, btn(S.repCost ? 'Dölj kostnaderna' : 'Visa kostnaderna', 'repcost', { class: 'btn' })));
  // besluten först (användaren 2026-12-22): råd och förslag direkt under resultatet, linjerna fällda under
  const adv = adviceList(S.g);
  if (adv) out.push(el('h3', { class: 'sub-h', text: 'Råd från cheferna' }), adv);
  const props = propsList(S.g);
  if (props) out.push(el('h3', { class: 'sub-h', text: 'Förslag som väntar' }), props);
  // Linjerna förra månaden: med vinst och med förlust, ihopfällda
  const rs = P.routes.filter((x) => x.st).sort((a, b) => b.st.profit - a.st.profit);
  const rrow = (x) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'route', 'data-id': x.id },
    el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(W.airports[x.a].city) + ' – ' + cityName(W.airports[x.b].city) }), el('small', { text: int(x.st.pax) + ' resenärer · ' + pct(x.st.load) })),
    el('span', { class: 'amt ' + (x.st.profit >= 0 ? 'pos' : 'neg'), text: money(x.st.profit, { sign: true }) })));
  const pos = rs.filter((x) => x.st.profit >= 0), neg = rs.filter((x) => x.st.profit < 0).reverse();   // störst förlust först
  const tot = (l) => l.reduce((t, x) => t + x.st.profit, 0);
  const short = !!me().repShort;   // kort rapport (användaren 2026-12-22): bara det som avviker
  for (const [l, label, cls] of [[pos, 'Linjer med vinst', 'pos'], [neg, 'Linjer med förlust', 'neg']]) {
    if (!l.length || (short && cls === 'pos')) continue;
    out.push(fold(el('span', {}, el('span', { text: label }), el('span', { 'data-no-tr': '', text: ' (' + int(l.length) + ') · ' }), el('span', { class: cls, text: money(tot(l), { sign: true }) })),
      el('ul', { class: 'rows' }, l.map(rrow))));
  }
  // Nya plantyper: jämförelse med föregångaren, så att fördelarna syns
  for (const e of r.events.filter((x) => x.kind === 'launch' && W.types[x.t])) out.push(launchCard(W.types[e.t], true));
  // Händelser
  // Assistenterna: vad de ändrade
  const as = r.events.filter((e) => e.kind === 'asst').flatMap((e) => e.list);
  // hubbchefernas kvartalsrapport om linjecheferna
  for (const e of r.events.filter((x) => x.kind === 'perf' && !short)) {
    const P = me(), h = (P.staff || []).find((p) => p.id === e.s);
    if (!h) continue;
    out.push(el('h3', { class: 'sub-h', text: 'Hubbchefen rapporterar' }), el('p', { class: 'muted', 'data-no-tr': '', text: h.n + ' · ' + placeOf(P, h) }),
      el('ul', { class: 'news' }, e.list.map((x) => { const p = (P.staff || []).find((z) => z.id === x.s); return p ? el('li', {}, el('span', { 'data-no-tr': '', text: p.n + ' (' + placeOf(P, p) + '): ' }), el('span', { class: x.st === 'top' || x.st === 'good' ? 'pos' : x.st === 'weak' || x.st === 'unhappy' ? 'neg' : '', text: STATE[x.st] })) : null; })));
  }
  if (as.length && !short) out.push(fold(el('span', {}, el('span', { text: 'Chefernas ändringar' }), el('span', { 'data-no-tr': '', text: ' (' + int(as.length) + ')' })), el('ul', { class: 'news' }, as.slice(-12).map((x) => el('li', {},
    el('span', { 'data-no-tr': '', text: cityName(W.airports[x.a].city) + ' – ' + cityName(W.airports[x.b].city) + ': ' }), el('span', { text: whatText(x) }), x.why ? el('span', { class: 'muted', 'data-no-tr': '', text: ' · ' }) : null, x.why ? el('small', { class: 'muted', text: CAUSE[x.why][0] }) : null))),
    as.length > 12 ? el('p', { class: 'muted', text: 'och ' + (as.length - 12) + ' ändringar till' }) : null));
  const ev = r.events.filter((e) => e.kind !== 'asst' && e.kind !== 'perf' && e.kind !== 'launch' && (e.kind !== 'cashLow' || e === r.events.filter((x) => x.kind === 'cashLow').pop()));
  // det cheferna och vd:n gjort själva samlas i en hopfälld del (2026-12-22: med många nav blev händelserna långa)
  const self = ev.filter((e) => SELF_EV.has(e.kind)), news = ev.filter((e) => !SELF_EV.has(e.kind));
  const li = (e) => el('li', {}, el('small', { text: monthName(e.m) }), el('span', { text: eventText(e) }));
  if (news.length) out.push(el('h3', { class: 'sub-h', text: 'Händelser' }), el('ul', { class: 'news' }, news.slice(-20).map(li)));
  if (self.length) out.push(fold(el('span', {}, el('span', { text: 'Cheferna har skött' }), el('span', { 'data-no-tr': '', text: ' (' + int(self.length) + ')' })), el('ul', { class: 'news' }, self.slice(-30).map(li))));
  out.push(el('div', { class: 'dlg-actions' }, btn('Fortsätt', 'close', { class: 'btn primary' })));
  return out;
}
// Kort för ett nytt plan: platser, räckvidd, fart, bränsle per plats, bana och pris mot föregångaren.
export function launchCard(t, heading = false) {
  const o = predecessor(t), f = fuelPerSeat(t);
  const diff = (a, b, more) => { if (!b) return ''; const d = Math.round((a / b - 1) * 100); return d === 0 ? ' (samma)' : ' (' + (d > 0 ? '+' : '−') + Math.abs(d) + ' %' + (more == null ? '' : (d > 0) === more ? ', bättre' : ', sämre') + ')'; };
  const row = (label, val, cls) => kv(label, val, cls);
  const better = o && f < fuelPerSeat(o) * 0.97;
  return el('div', { class: 'launch' },
    heading ? el('h3', { class: 'sub-h', text: 'Nytt plan på marknaden' }) : null,
    heading ? el('b', { class: 'launch-name', 'data-no-tr': '', text: typeName(t.id) }) : null,
    el('p', { class: 'muted', text: o ? 'Jämfört med ' + typeName(o.id) + ', den senaste typen i samma storlek.' : 'En helt ny storleksklass.' }),
    el('div', { class: 'est' },
      row('Platser', int(t.seats) + diff(t.seats, o && o.seats, null)),
      row('Räckvidd', int(t.range) + ' km' + diff(t.range, o && o.range, true)),
      row('Fart', int(t.speed) + ' km/h' + diff(t.speed, o && o.speed, true)),
      row('Bränsle per plats och 1 000 km', f.toFixed(1).replace('.', ',') + ' kg' + diff(f, o && fuelPerSeat(o), false), better ? 'pos' : ''),
      row('Banlängd', int(t.runway) + ' m' + diff(t.runway, o && o.runway, false)),
      row('Pris nytt', money(t.price) + diff(t.price, o && o.price, false))),
    heading ? el('p', { class: 'muted', text: 'Kan köpas under Flotta → Köp nytt plan.' }) : null);
}
const DID = { use: 'nya linjer med lediga plan', sell: 'sålda plan', camp: 'kampanjer', strat: 'strategibyten', raise: 'prishöjningar', more: 'beställda plan', alloc: 'insatta plan', shift: 'flyttade plan och linjer', close: 'nedlagda linjer', low: 'åtgärder vid låg beläggning', match: 'prisjusteringar', inv: 'satsningar', pay: 'lönehöjningar', season: 'säsongslinjer', cut: 'färre turer', hub: 'nya nav', idea: 'nya linjer' };
function eventText(e) {
  if (e.kind === 'predwarn') return 'Konkurrensmyndigheten varnar: ni har sålt under kostnad i 8 månader på ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) + ' med över 60 % av marknaden';
  if (e.kind === 'predfine') return 'Konkurrensmyndigheten: böter ' + money(e.cost) + ' för underprissättning på ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) + '. Lägsta pris i ett år.';
  if (e.kind === 'milestone') return 'Milstolpe: ' + MS_NAME[e.k];
  if (e.kind === 'admhire') return 'Vd:n anställde ' + e.n + ' som hubbchef i ' + cityName(W.airports[e.ap].city);
  if (e.kind === 'hubshift') {
    const ln = (a, b) => cityName(W.airports[a].city) + ' – ' + cityName(W.airports[b].city);
    return e.how === 'comp' ? `Hubbchefen ${e.h} sänkte priset på ${ln(e.fa, e.fb)} för att ta marknadsandelar`
      : e.nw ? `Hubbchefen ${e.h} lade om ${ln(e.fa, e.fb)} till ${ln(e.ta, e.tb)} med samma plan` : `Hubbchefen ${e.h} flyttade ett plan från ${ln(e.fa, e.fb)} till ${ln(e.ta, e.tb)}`;
  }
  if (e.kind === 'did') {   // mandat: vad cheferna gjorde själva (användaren 2026-12-20)
    const parts = Object.entries(e.k || {}).map(([k, n]) => (DID[k] || k) + ' ' + n);
    return 'Cheferna genomförde ' + e.n + ' förslag själva' + (e.cost ? ' för ' + money(e.cost) : '') + (parts.length ? ': ' + parts.join(', ') : '');
  }
  if (e.kind === 'hubhire') return 'Hubbchefen ' + e.h + ' anställde ' + e.n + ' som linjechef för ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city);
  if (e.kind === 'sick') return 'Linjechefen ' + e.n + ' är sjukskriven (' + e.k + ' linjer blev för mycket)';
  if (e.kind === 'idearep') return 'Hubbchefen ' + e.n + ' om ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) + ': kalkyl ' + money(e.fc, { sign: true }) + ', utfall ' + money(e.act, { sign: true }) + ' per månad' + (e.act >= e.fc * 0.8 ? ' – som väntat' : ' – sämre än väntat');
  if (e.kind === 'added') return 'Nya ' + typeName(e.t) + ' har kommit och flyger på ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) + ' med fler turer';
  if (e.kind === 'apmove' && W.airports[e.o] && W.airports[e.n]) return `${W.airports[e.o].name} har stängt. Trafiken har flyttat till ${W.airports[e.n].name}.`;
  if (e.kind === 'replaced' && e.sold != null) return 'Nya ' + typeName(e.t) + ' har ersatt ' + typeName(e.o) + (e.a ? ' på ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) : '') + '. Det gamla planet är sålt (' + money(e.sold) + ').';
  if (e.kind === 'replaced') return e.a ? 'Nya ' + typeName(e.t) + ' har ersatt ' + typeName(e.o) + ' på ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) + '. Det gamla planet står ledigt under Flotta: sälj det eller sätt in det på en ny linje.'
    : 'Ersättaren ' + typeName(e.t) + ' har levererats och står ledig under Flotta, liksom planet den skulle ersätta';
  if (e.kind === 'admwarn') return 'Vd:n varnade hubbchefen ' + e.n + ' (' + e.w + ' varningar)';
  if (e.kind === 'hubwarn') return 'Hubbchefen ' + e.h + ' varnade linjechefen ' + e.n + ' (' + e.w + ' varningar)';
  if (e.kind === 'admswap') return 'Vd:n bytte ut hubbchefen ' + e.n;
  if (e.kind === 'hubswap') return 'Hubbchefen bytte ut linjechefen ' + e.n;
  if (e.kind === 'quit') return (e.role === 'adm' ? 'Vd:n ' : e.role === 'hub' ? 'Hubbchefen ' : 'Linjechefen ') + e.n + ' har sagt upp sig';
  if (e.kind === 'retire') return (e.role === 'adm' ? 'Vd:n ' : e.role === 'hub' ? 'Hubbchefen ' : 'Linjechefen ') + e.n + ' går i pension';
  if (e.kind === 'autoadm') return 'Vd:n: ' + [e.placed && `${e.placed} lediga plan insatta`, e.sold && `${e.sold} lediga plan sålda`, e.closed && `${e.closed} förlustlinjer nedlagda`, e.opened && `${e.opened} nya linjer`, e.bought && `${e.bought} leasade plan köpta loss`, e.repaid && `${e.repaid} lån lösta`, e.hedged && 'bränslet säkrat i 12 månader'].filter(Boolean).join(', ');
  if (e.kind === 'refit' && e.worn) return `Hubbcheferna renoverade ${e.k} slitna plan i stället för att ersätta dem, för ${money(e.c)}.`;
  if (e.kind === 'refit') return 'Hubbcheferna renoverade ' + e.k + ' plan för ' + money(e.c);
  if (e.kind === 'renew') return 'Hubbcheferna ersatte ' + e.k + ' slitna plan med leasade';
  if (e.kind === 'autorep') return e.n + ' ersätter ' + e.o + (e.role === 'hub' ? ' som hubbchef' : ' som linjechef') + ' (svag i ' + e.k + ' månader)';
  if (e.kind === 'succ') return e.n + ' efterträder ' + e.o + (e.role === 'hub' ? ' som hubbchef' : ' som linjechef');
  if (e.kind === 'chiefup') return (e.role === 'adm' ? 'Vd:n ' : e.role === 'hub' ? 'Hubbchefen ' : 'Linjechefen ') + e.n + ' är nu ' + ['junior', 'erfaren', 'senior'][e.t] + ': högre lön och högre mål';
  if (e.kind === 'poached') return (e.role === 'adm' ? 'Vd:n ' : e.role === 'hub' ? 'Hubbchefen ' : 'Linjechefen ') + e.n + ' gick till en konkurrent (lönen låg under marknaden)';
  if (e.kind === 'staffgone') return (e.role === 'hub' ? 'Hubbchefen ' : 'Linjechefen ') + e.n + ' slutar när platsen läggs ned (en månadslön)';
  if (e.kind === 'cashLow') return 'Kassan är negativ. Ta ett lån, sälj plan eller lägg ned linjer – sex månader i rad är konkurs.';
  if (e.kind === 'loss') return 'Linjen ' + cityName(W.airports[e.a].city) + ' – ' + cityName(W.airports[e.b].city) + ' har gått med förlust i tre månader';
  if (e.kind === 'auto') return { cancel: 'Inställt flyg', delay: 'Lång försening', overbook: 'Överbokning' }[e.d] + ' · ' + { A: 'generöst', B: 'efter reglerna', C: 'billigast' }[e.k] + ' · ' + money(e.cost);
  return newsText(e);
}
export const ACTS = {
  repcost: (t, c) => { S.repCost = !S.repCost; c.render(); },
  play: (t, c) => c.play(1),
  quitbar: (t, c) => c.quit(),
  // ångra försäljningen av bolaget samma månad (användaren 2026-12-20): budet tas tillbaka ur kassan och spelet fortsätter
  unsell: (t, c) => { const g = S.g, o = g.over; if (!o || o.why !== 'sold' || o.m !== g.m) return; me().cash -= o.value; delete g.over; c.persist(); c.render(); c.toast('Försäljningen är ångrad'); },
};
// En ihopfälld rubrik (användaren 2026-12-22: långa listor i rapporten skymde besluten).
const SELF_EV = new Set(['autoadm', 'autorep', 'renew', 'refit', 'succ', 'chiefup', 'did', 'replaced', 'hubhire', 'idearep']);
function fold(head, ...body) { return el('details', { class: 'rep-fold' }, el('summary', { class: 'fold-h' }, head), ...body); }
