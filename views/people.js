// views/people.js – fliken Personal: administrationen, hubbcheferna och linjecheferna med inställningar och statistik.
// Kort och lager för en enskild chef (staff, hire, lure) finns i views/staff.js.
import { CHIEF_LIM, W, hubsOf, hubChief, lineChief, routeHub, staffCost, staffState, marketPay, yearOf, routeRel, hubOrder, hubOrderHire, lineOrder, staffQ, admChief, routeIdeas, ideaTypes, ideaAs, launchIdea, launchIdeas, distKm, rating, reserveCash, stdTypeNow, typeAvail } from '../sim.js';
import { S, el, btn, card, fold, money, pct, me, kv, seg, cityName, typeName } from '../ui.js';
import { AUTO, teamRows, staffRow, stars, orders, STATE } from './staff.js';
import { LEVEL, INV, invCosts, adviceList } from './company.js';

const routeName = (r) => cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city);
const stat = (n, text) => el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: n }), el('span', { text }));
const avg = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);

// Navets linjer förra månaden: resultat och beläggning, med och utan linjechef.
function hubStats(P, rs) {
  const st = rs.filter((r) => r.st && r.st.seats);
  const seats = st.reduce((s, r) => s + r.st.seats, 0), pax = st.reduce((s, r) => s + r.st.pax, 0);
  return { profit: st.reduce((s, r) => s + r.st.profit, 0), load: seats ? pax / seats : null };
}

function hubCard(g, P, ap) {
  const h = hubChief(P, ap), y = yearOf(g.m);
  const rs = P.routes.filter((r) => routeHub(P, r) === ap);
  const lines = rs.map((r) => lineChief(P, r.id)).filter(Boolean);
  const free = rs.filter((r) => !lineChief(P, r.id));
  const s = hubStats(P, rs), withL = hubStats(P, rs.filter((r) => lineChief(P, r.id))), without = hubStats(P, free);
  const out = [el('h2', { 'data-no-tr': '', text: W.airports[ap].name })];
  if (h) out.push(el('ul', { class: 'rows keep' }, staffRow(g, P, h)), orders(g, P, h));
  else out.push(el('p', { class: 'muted', text: 'Ingen hubbchef. Utan hubbchef bevakas inga linjer och du kan inte anställa linjechefer här.' }),
    el('div', { class: 'est' }, kv('En hubbchef kostar ungefär', money(marketPay('hub', 3, W.airports[ap].cc, y)) + '/mån')),
    el('div', { class: 'btn-row keep' }, btn('Anställ hubbchef', 'hire', { class: 'btn primary', 'data-role': 'hub', 'data-at': ap })));
  out.push(el('div', { class: 'est' },
    kv('Linjer med linjechef', lines.length + ' av ' + rs.length),
    s.load != null ? kv('Beläggning förra månaden', pct(s.load)) : null,
    rs.some((r) => r.st) ? kv('Resultat förra månaden', money(s.profit, { sign: true }), s.profit >= 0 ? 'pos' : 'neg') : null,
    lines.length && withL.load != null ? kv('Beläggning med linjechef', pct(withL.load)) : null,
    lines.length && free.length && without.load != null ? kv('Beläggning utan linjechef', pct(without.load)) : null,
    rs.length ? kv('Inställda turer', 'ca ' + Math.round(rs.reduce((t, r) => t + 1 - routeRel(g, P, r), 0) / rs.length * 100) + ' %') : null,
    kv('Löner per månad', money((h ? h.sal : 0) + lines.reduce((t, p) => t + p.sal, 0)))));
  if (lines.length) out.push(el('h3', { class: 'sub-h', text: 'Linjechefer' }), el('ul', { class: 'rows' }, lines.map((p) => staffRow(g, P, p))));
  if (h && free.length) {
    out.push(el('h3', { class: 'sub-h', text: 'Linjer utan linjechef' }), el('ul', { class: 'rows' }, free.slice(0, 10).map((r) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: r.st ? pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) : r.freq + ' turer/v' })),
      btn('Anställ', 'hire', { class: 'link', 'data-role': 'line', 'data-at': r.id }))))));
    if (free.length > 10) out.push(el('p', { class: 'muted', text: 'och ' + (free.length - 10) + ' till under Linjer' }));
  }
  return fold('hub-' + ap, card('', ...out), ['Linjechefer', lines.length + ' av ' + rs.length]);
}

// linjecheferna har ingen egen vy (användaren 2026-12-22): hubbchefens kort visar hur många, lön och läge
const SUBS = [['admin', 'Styrelsen'], ['hub', 'Hubbchefer']];
export function render() {
  const g = S.g, P = me(), staff = P.staff || [], hubs = hubsOf(P), sub = S.psub || 'admin';
  const hubsFree = hubs.filter((ap) => !hubChief(P, ap)).length, routesFree = P.routes.filter((r) => !lineChief(P, r.id)).length;
  const bad = staff.filter((p) => ['weak', 'unhappy'].includes(staffState(g, P, p))).length;
  const mood = avg(staff.map((p) => p.mor));
  const out = [el('h1', { class: 'title', text: 'Personal' }),
    card('', el('div', { class: 'stats3' },
      stat(String(staff.length), 'chefer'),
      stat(money(staffCost(P)), 'löner per månad'),
      stat(mood == null ? '–' : pct(mood / 100), 'humör i snitt')),
      el('div', { class: 'est' },
        kv('Nav utan hubbchef', hubsFree + ' av ' + hubs.length, hubsFree ? 'neg' : ''),
        kv('Linjer utan linjechef', routesFree + ' av ' + P.routes.length),
        bad ? kv('Behöver ses över', String(bad), 'neg') : null)),
    seg('psub', SUBS, sub)];
  if (sub === 'hub') return [...out, ...hubView(g, P, hubs)];
  if (sub === 'line') return [...out, ...hubView(g, P, hubs)];
  return [...out, ...adminView(g, P)];
}
// Styrelsen (användaren 2026-12-22): du är styrelsen. Du tillsätter en vd, sätter strategin och bestämmer vad vd:n och
// hubbcheferna sköter själva. Besluten är grupperade och hopfällda; texten under ett val visas bara när vd:n sköter det.
const BAND = [['s', 'Kort, under 1 500 km', 0], ['m', 'Medel, 1 500–4 000 km', 1500], ['l', 'Lång, över 4 000 km', 4000]];
const pick = (title, node, text) => [el('h3', { class: 'sub-h', text: title }), node, text ? el('p', { class: 'muted', text }) : null];
const autoSeg = (P, k) => { const a = AUTO.find((x) => x[0] === k); return pick(a[1], seg('auto', a[2].map(([v, l]) => [k + ':' + v, l]), k + ':' + (P[k] || 0)), P[k] ? a[3] : null); };
const group = (id, title, on, all, kids) => fold('b-' + id, card('', el('h2', { text: title }), ...kids), ['Cheferna', all ? `${on} av ${all}` : '']);
function stdSelect(g, P, [k, label, min]) {
  const y = yearOf(g.m), cur = stdTypeNow(g, P, k, y), set = P.fp && P.fp.std && P.fp.std[k];
  const types = W.typeList.filter((t) => typeAvail(t, y) && t.range >= Math.max(min, 800)).sort((a, b) => a.seats - b.seats);
  return el('label', { class: 'field' }, el('span', { text: label }),
    el('select', { 'data-on': 'fpstd', 'data-k': k, 'aria-label': label },
      el('option', { value: '', text: 'Inget (storleken ovan gäller)' }),
      types.map((t) => el('option', { value: t.id, 'data-no-tr': '', text: typeName(t.id) + ' · ' + t.seats + ' platser', selected: cur && cur.id === t.id ? true : null }))),
    set && cur && cur.id !== set ? el('small', { class: 'muted' }, el('span', { text: 'Efterföljare till' }), el('span', { 'data-no-tr': '', text: ' ' + typeName(set) })) : null);
}
function adminView(g, P) {
  const admin = INV.find(([k]) => k === 'admin'), ac = admChief(P), y = yearOf(g.m);
  const out = [card('', el('h2', { text: 'Vd' }),
    ac ? el('ul', { class: 'rows' }, staffRow(g, P, ac)) : el('p', { class: 'muted', text: `Ingen vd: färre råd och lite dyrare drift. En vd kostar ungefär ${money(marketPay('adm', 3, W.airports[P.home].cc, y))}/mån.` }),
    ac ? null : el('div', { class: 'btn-row' }, btn('Tillsätt vd', 'hire', { class: 'btn primary', 'data-role': 'adm', 'data-at': P.home })),
    el('h3', { class: 'sub-h', text: 'Huvudkontor' }), el('p', { class: 'muted', text: admin[2] }),
    seg('inv_admin', LEVEL.map((l, i) => [String(i), l]), String(P.inv.admin ?? 2)), invCosts(P, 'admin'))];
  out.push(card('', el('h2', { text: 'Styrelsen' }),
    el('p', { class: 'muted', text: 'Du är styrelsen: du sätter strategin och bestämmer vad vd:n och hubbcheferna sköter själva.' }),
    el('h3', { class: 'sub-h', text: 'Bolagets strategi' }),
    seg('cstrat', [['auto', 'Cheferna väljer'], ['bal', 'Balans'], ['agg', 'Aggressiv'], ['prof', 'Vinst']], P.cs || 'auto'),
    P.cs ? el('p', { class: 'muted', text: 'Gäller alla linjer, också nya. Varken hubb- eller linjechefer byter strategi.' }) : null,
    // ett val som visar läget (användaren 2026-12-22: knapparna gav bara en text, och "Jag sköter allt" lämnade turer och pris åt cheferna)
    (() => { const n = boardOn(P), mode = n === BOARD_N ? 'on' : n === 0 ? 'off' : '';
      return [seg('boardall', [['on', 'Cheferna sköter allt'], ['off', 'Jag sköter allt']], mode), mode ? null : el('p', { class: 'muted', text: `Blandat: cheferna sköter ${n} av ${BOARD_N} saker. Välj ovan eller ändra var för sig nedan.` })]; })(),
    el('p', { class: 'muted', text: `Satsningarna (service, marknadsföring med mera) ändras inte av valet. Reserven är tre månaders kostnader: ${money(reserveCash(P))}.` })));
  const fp = P.fp || {};
  out.push(group('fleet', 'Flottan', [P.aIdle, P.autoRenew, P.autoRefit, P.aBuy].filter(Boolean).length, 4, [
    ...pick('Planstorlek på linjerna', seg('fpsize', [['', 'Cheferna väljer'], ['s', 'Liten'], ['m', 'Medel'], ['l', 'Stor']], fp.size || ''),
      fp.size ? 'Liten: turboprop och regionaljet. Medel: smalkropp. Stor: bredkropp och jumbo. Klarar storleken inte linjen tas närmaste. Gäller nya linjer, fler plan och ersättare.' : null),
    el('h3', { class: 'sub-h', text: 'Standardplan' }),
    el('p', { class: 'muted', text: 'Går före storleken. Slutar typen tillverkas tas efterföljaren; klarar den inte linjen tas den som ligger närmast i platser.' }),
    ...BAND.map((b) => stdSelect(g, P, b)),
    ...autoSeg(P, 'aIdle'),
    ...pick('Slitna plan', seg('autorenew', [['0', 'Jag'], ['1', 'Hubbcheferna ersätter']], P.autoRenew ? '1' : '0'), P.autoRenew ? 'Ett plan som är nere på 20 % skick renoveras om det är under 20 år och inte redan renoverats (billigare). Annars ersätts det med ett leasat, efter styrelsens planval, och det gamla säljs eller lämnas tillbaka.' : null),
    ...pick('Renovering', seg('autorefit', [['0', 'Jag'], ['8', '8 år'], ['10', '10 år'], ['12', '12 år'], ['15', '15 år']], String(P.autoRefit === 1 ? 12 : P.autoRefit || 0)), P.autoRefit ? 'Plan yngre än 22 år får en ny kabin när den gamla nått den åldern, högst fyra per nav och månad, när kassan räcker.' : null),
    ...autoSeg(P, 'aBuy')]));
  out.push(group('lines', 'Linjer', [P.aOpen, P.aClose, !P.ask].filter(Boolean).length, 3, [
    ...autoSeg(P, 'aOpen'), ...autoSeg(P, 'aClose'),
    ...pick('Turer och pris', seg('askmode', [['ask', 'Fråga mig'], ['do', 'Cheferna sköter']], P.ask ? 'ask' : 'do'), P.ask ? 'Chefernas ändringar av turer och pris blir förslag som du godkänner.' : null),
    ...pick('Linjechefer', seg('lcpct', [['0', 'Fritt'], ['100', '1 per 1'], ['50', '1 per 2'], ['33', '1 per 3'], ['17', '1 per 6']], String(P.lcPct || 0)), P.lcPct ? 'Varje hubbchef håller antalet linjechefer vid andelen. Blir de minst 10 % för många sägs de svagaste upp (avgångsvederlag).' : null)]));
  out.push(group('money', 'Ekonomi', [P.aRepay, P.aHedge, P.invAdm].filter(Boolean).length, 3, [
    ...autoSeg(P, 'aRepay'), ...autoSeg(P, 'aHedge'),
    ...pick('Satsningar', seg('invadm', [['0', 'Jag'], ['1', 'Vd:n']], P.invAdm ? '1' : '0'), P.invAdm ? 'Vd:n höjer och sänker service, marknadsföring, underhåll och personal själv när den har mandat.' : null)]));
  out.push(group('staff', 'Chefer och rapport', [P.autoHub, P.autoRep].filter(Boolean).length, 2, [
    ...pick('Hubbchefer', seg('admauto', [['off', 'Jag'], ['on', 'Vd:n anställer']], P.autoHub ? 'on' : 'off'), P.autoHub ? 'Vd:n anställer hubbchefer där de saknas, också när någon går i pension, och höjer lönen för bra chefer under marknadslön.' : null),
    ...pick('Svaga chefer', seg('autorep', [['0', 'Jag'], ['6', '6 mån'], ['12', '1 år'], ['24', '2 år']], String(P.autoRep || 0)), P.autoRep ? 'Vd:n byter ut hubb- och linjechefer som varit svaga så länge, mot en med mellanerfarenhet. Avgångsvederlag tre månadslöner.' : null),
    ...autoSeg(P, 'repShort')]));
  out.push(mandateCard(g, P));
  const adv = adviceList(g);
  if (adv) out.push(card('', el('h2', { text: 'Råd' }), adv));
  return out;
}
// Hur många av styrelsens beslut som cheferna sköter (samma som grupperna räknar, utom satsningarna som knapparna inte ändrar)
const BOARD_N = 10;
const boardOn = (P) => [P.aIdle, P.autoRenew, P.autoRefit, P.aBuy, P.aOpen, P.aClose, !P.ask, P.aRepay, P.aHedge, P.autoHub && P.autoRep].filter(Boolean).length;
// Mandat (användaren 2026-12-20): vilka chefer som genomför sina förslag själva, och bolagets gräns per månad.
const LIM_LABEL = (i) => (i === 0 ? 'Inget' : i === 4 ? 'Ingen gräns' : money(CHIEF_LIM[i]));
function mandateCard(g, P) {
  const ac = admChief(P), hs = (P.staff || []).filter((p) => p.role === 'hub');
  if (!ac && !hs.length) return null;
  const opt = (p) => [['ask:' + p.id, 'Fråga mig'], ['do:' + p.id, 'Gör själv']];
  const row = (label, p, at) => el('div', { class: 'md-row' }, el('small', { class: 'muted' }, el('span', { text: label }), el('span', { 'data-no-tr': '', text: ' ' + (at ? at + ' · ' : '') + p.n })), seg('md', opt(p), (p.md ? 'do:' : 'ask:') + p.id));
  const all = [ac, ...hs].filter(Boolean), n = all.filter((p) => p.md).length;
  return fold('mandate', card('', el('h2', { text: 'Chefernas mandat' }),
    el('p', { class: 'muted', text: 'Gör själv: chefen genomför sina förslag direkt, inom gränsen, och berättar i månadsrapporten. Linjechefernas förslag går via hubbchefen. Fråga mig: förslagen väntar på ditt ja. Anställa och byta ut chefer, bonusprogram och bränslesäkring frågar alltid.' }),
    seg('mdall', [['ask', 'Alla frågar'], ['do', 'Alla gör själva']], n === all.length ? 'do' : n === 0 ? 'ask' : ''),
    ac ? row('Vd', ac) : null,
    ...hs.map((h) => row('Hubbchef', h, cityName(W.airports[h.at].city))),
    el('h3', { class: 'sub-h', text: 'Gräns per månad' }),
    seg('mdlim', [0, 1, 2, 3, 4].map((i) => [String(i), LIM_LABEL(i)]), String(P.lim ?? 1)),
    el('p', { class: 'muted', text: 'Det cheferna får kosta tillsammans en månad: kampanjer, nya plan och lönehöjningar. Det som kostar mer blir ett förslag. Nivån styr hur mycket var och en själv får använda: junior 25 %, erfaren 60 %, senior hela gränsen.' })),
    ['', n === all.length ? 'Alla gör själva' : n === 0 ? 'Alla frågar' : n + ' av ' + all.length + ' gör själva']);
}
// Hubbcheferna: ett kort per nav med chefen, order och statistik.
function hubView(g, P, hubs) {
  if (!hubs.length) return [card('g-empty', el('p', { text: 'Du har inga nav ännu.' }))];
  const hs = (P.staff || []).filter((p) => p.role === 'hub');
  return [hs.length ? card('', el('div', { class: 'est' }, kv('Hubbchefer', `${hs.length} för ${hubs.length} nav`), kv('Löner', money(hs.reduce((t, p) => t + p.sal, 0)) + '/mån'), ...teamRows(g, P, hs))) : null,
    ...hubs.map((ap) => hubCard(g, P, ap))];
}
// Linjecheferna: alla linjechefer (de som behöver ses över först) och linjer utan linjechef.
const ORDER = { unhappy: 0, weak: 1, comfy: 2, new: 3, good: 4, top: 5 };
function lineView(g, P) {
  const ls = (P.staff || []).filter((p) => p.role === 'line').sort((a, b) => ORDER[staffState(g, P, a)] - ORDER[staffState(g, P, b)]);
  const free = P.routes.filter((r) => !lineChief(P, r.id));
  const out = [card('', el('h2', { text: 'Linjechefer' }),
    ls.length ? el('ul', { class: 'rows' }, ls.map((p) => staffRow(g, P, p))) : el('p', { class: 'muted', text: 'Inga linjechefer ännu. En linjechef driver en linje efter en strategi: turer, pris, beläggning och inredning.' }),
    ls.length ? el('p', { class: 'muted', text: 'Tryck på en chef för att se belastningen, byta strategi, fördela linjer eller byta ut.' }) : null)];
  if (free.length) out.push(fold('free', card('', el('h2', { text: 'Linjer utan linjechef' }),
    el('ul', { class: 'rows' }, free.slice(0, 30).map((r) => {
      const h = hubChief(P, routeHub(P, r));
      return el('li', {}, el('div', { class: 'row static' },
        el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: r.st ? pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) : r.freq + ' turer/v' })),
        h ? btn('Anställ', 'hire', { class: 'link', 'data-role': 'line', 'data-at': r.id }) : el('small', { class: 'muted', text: 'Navet saknar hubbchef' })));
    }))), ['', free.length + ' av ' + P.routes.length]));
  return out;
}

// Bekräfta: hubbchefen anställer linjechefer till linjerna som bär en lön.
function hireOrderSheet(sh) {
  const g = S.g, P = me(), h = (P.staff || []).find((p) => p.id === sh.id), y = yearOf(g.m);
  if (!h) return [el('p', { text: 'Personen arbetar inte här längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const rs = hubOrderHire(g, P, h), cost = rs.reduce((t, r) => t + marketPay('line', 3, W.airports[r.a].cc, y), 0);
  return [el('h2', { class: 'sheet-title', text: 'Anställ linjechefer' }),
    el('p', {}, el('b', { 'data-no-tr': '', text: h.n }), el('span', { text: ' anställer till de här linjerna:' })),
    el('ul', { class: 'rows' }, rs.map((r) => el('li', {}, el('div', { class: 'row static' }, el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) })))))),
    el('div', { class: 'est' }, kv('Löner ungefär', money(cost) + '/mån'), kv('Hubbchefens kompetens', stars(h.sk))),
    el('p', { class: 'muted', text: staffQ(g, P, h) < 0.5 ? 'Hubbchefen är ny eller osäker och kan välja fel person. Du kan också välja själv bland fem kandidater på varje linje.' : 'Hubbchefen väljer bland fem kandidater på varje linje. Rekryteringen kostar en månadslön per chef.' }),
    el('div', { class: 'dlg-actions' }, btn('Anställ', 'hordok', { class: 'btn primary', 'data-id': h.id }), btn('Avbryt', 'close', { class: 'btn' }))];
}
// Hubbchefen föreslår tre nya linjer: plan, turer, kalkyl och en linjechef. Du väljer hur planen betalas; hubbchefen sätter upp linjen.
const EN = () => !!(self.I18N && self.I18N.lang && self.I18N.lang() === 'en');
const PAY = [['lease', 'Leasa'], ['loan', 'Låna'], ['cash', 'Kontant']];
function ideasSheet(sh) {
  const g = S.g, P = me(), h = (P.staff || []).find((p) => p.id === sh.id), y = yearOf(g.m);
  if (!h || !hubsOf(P).includes(h.at)) return [el('p', { text: 'Personen arbetar inte här längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  sh.k = sh.k || 3; sh.list = sh.list || routeIdeas(g, P, h, sh.k); sh.orig = sh.orig || sh.list.slice(); sh.pay = sh.pay || 'lease'; sh.hire = sh.hire || 'on';
  const A = W.airports[h.at], q = staffQ(g, P, h);
  const payNote = { lease: 'Leasing: ingen kontantinsats och ingen skuld, en månadshyra i 8 år.', loan: 'Lån: 20 % kontant, resten som flygplanslån.', cash: 'Kontant: hela priset nu, ingen hyra eller ränta.' }[sh.pay];
  const items = sh.list.map((x) => {
    const B = W.airports[x.b], d = Math.round(distKm(A, B)), lc = x.lc, after = x.profit - (sh.pay === 'lease' && !x.use ? x.lease : 0) - (sh.hire === 'on' && lc ? lc.sal : 0);
    const down = x.use ? 0 : sh.pay === 'cash' ? x.price : sh.pay === 'loan' ? Math.round(x.price * 0.2) : 0;
    const why = x.use ? '' : down > P.cash ? 'Kassan räcker inte. Välj ett annat sätt att betala.' : sh.pay !== 'cash' && rating(g, P) === 'CCC' ? 'Kreditbetyget (CCC) räcker inte för lån eller leasing. Betala kontant eller förbättra resultatet först.' : '';
    return el('li', { class: 'cand' },
      el('div', { class: 'cand-head' }, el('b', { 'data-no-tr': '', text: cityName(A.city) + ' – ' + cityName(B.city) }), el('span', { class: 'muted', text: d + ' km' })),
      el('label', { class: 'field' }, el('span', { text: 'Plantyp' }), el('select', { 'data-on': 'itype', 'data-i': String(x.i) },
        ideaTypes(g, P, h, x).map((o) => { const v = (o.own ? 'o:' : 'n:') + o.t, org = sh.orig[x.i], tag = org && org.t === o.t && !!org.use === o.own;
          return el('option', { value: v, selected: v === (x.use ? 'o:' : 'n:') + x.t ? true : null, 'data-no-tr': '', text: typeName(o.t) + ' · ' + W.types[o.t].seats + (EN() ? ' seats' : ' platser') + (o.own ? (EN() ? ' · idle' : ' · ledigt') : '') + (tag ? (EN() ? " · hub manager's pick" : ' · hubbchefens val') : '') }); }))),
      el('small', {}, el('span', { 'data-no-tr': '', text: x.n + ' × ' + typeName(x.t) }), el('span', { text: x.use ? ' · ' + x.freq + ' turer/vecka · lediga plan, flyger direkt' : ' · ' + x.freq + ' turer/vecka' })),
      el('div', { class: 'est' }, kv('Beläggning ungefär', x.load + ' %'), kv('Resultat per månad', money(x.profit, { sign: true }), x.profit < 0 ? 'neg' : 'pos'),
        x.use ? kv('Plan', 'Era lediga') : kv(x.n > 1 ? 'Planen kostar' : 'Planet kostar', money(x.price)),
        x.use ? null : kv('Från kassan nu', money(down), down > P.cash ? 'neg' : ''),
        x.use || sh.pay !== 'lease' ? null : kv('Leasing per månad', money(x.lease)),
        x.use ? null : kv('Kassa efteråt', money(P.cash - down), P.cash - down < 0 ? 'neg' : ''),
        lc && sh.hire === 'on' ? kv('Linjechef', lc.n + ' · ' + stars(lc.sk) + ' · ' + money(lc.sal) + '/mån') : null,
        kv('Kvar efter plan och chef', money(after, { sign: true }), after < 0 ? 'neg' : 'pos')),
      el('div', { class: 'btn-row' }, btn('Öppna linjen', 'ideaok', { class: 'btn primary', 'data-i': String(x.i), ...(why ? { disabled: '' } : {}) })),
      why ? el('p', { class: 'neg', text: why }) : null);
  });
  return [el('h2', { class: 'sheet-title', text: 'Nya linjer' }), el('p', { class: 'muted' }, el('span', { 'data-no-tr': '', text: h.n }), el('span', { text: ' · ' + cityName(A.city) })),
    el('p', { class: 'muted', text: q < 0.5 ? 'Hubbchefen är ny eller osäker: kalkylen kan slå fel åt båda hållen.' : 'Hubbchefens kalkyl. Ett halvår efter att planen kommit rapporterar hen hur det gick.' }),
    el('div', { class: 'est' }, kv('Kassa nu', money(P.cash))),
    el('h3', { class: 'sub-h', text: 'Betalning' }), seg('ipay', PAY, sh.pay), el('p', { class: 'muted', text: payNote }),
    el('h3', { class: 'sub-h', text: 'Linjechef' }), seg('ihire', [['on', 'Anställ hubbchefens förslag'], ['off', 'Ingen än']], sh.hire),
    el('h3', { class: 'sub-h', text: 'Antal förslag' }), seg('icount', [['3', '3'], ['5', '5'], ['10', '10'], ['15', '15']], String(sh.k)),
    sh.k > 3 ? el('p', { class: 'muted', text: 'Bara linjer som väntas gå med vinst efter plan och linjechef.' }) : null,
    sh.list.length > 1 ? allBox(g, P, sh) : null,
    sh.list.length ? el('ul', { class: 'cands' }, items) : el('p', { text: 'Hubbchefen hittar inga lönsamma nya linjer från navet just nu.' }),
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
}
// Alla förslag på en gång (användaren 2026-12-22): summan av kostnad och resultat, och en knapp.
function allBox(g, P, sh) {
  const L = sh.list, down = L.reduce((t, x) => t + (x.use ? 0 : sh.pay === 'cash' ? x.price : sh.pay === 'loan' ? Math.round(x.price * 0.2) : 0), 0);
  const lease = sh.pay === 'lease' ? L.reduce((t, x) => t + (x.use ? 0 : x.lease), 0) : 0, chiefs = sh.hire === 'on' ? L.reduce((t, x) => t + (x.lc ? x.lc.sal : 0), 0) : 0;
  const prof = L.reduce((t, x) => t + x.profit, 0) - lease - chiefs, planes = L.reduce((t, x) => t + x.n, 0);
  const why = down > P.cash ? 'Kassan räcker inte. Välj ett annat sätt att betala eller färre förslag.' : sh.pay !== 'cash' && rating(g, P) === 'CCC' ? 'Kreditbetyget (CCC) räcker inte för lån eller leasing.' : '';
  return el('div', { class: 'keep' },
    el('div', { class: 'est' }, kv('Linjer', String(L.length)), kv('Plan', String(planes)), kv('Från kassan nu', money(down), down > P.cash ? 'neg' : ''),
      lease ? kv('Leasing per månad', money(lease)) : null, chiefs ? kv('Linjechefer per månad', money(chiefs)) : null,
      kv('Kvar efter plan och chefer', money(prof, { sign: true }), prof < 0 ? 'neg' : 'pos')),
    el('div', { class: 'btn-row' }, btn(`Öppna alla ${L.length} linjer`, 'ideaall', { class: 'btn primary', ...(why ? { disabled: '' } : {}) })),
    why ? el('p', { class: 'neg', text: why }) : null);
}
export const SHEETS = { hordhire: hireOrderSheet, ideas: ideasSheet };
export const ACTS = {
  seg_md: (t, c) => { const [m, id] = t.dataset.v.split(':'), p = (me().staff || []).find((x) => x.id === id); if (!p) return; if (m === 'do') p.md = 1; else delete p.md; c.persist(); c.render(); },
  seg_mdall: (t, c) => { for (const p of me().staff || []) if (p.role !== 'line') { if (t.dataset.v === 'do') p.md = 1; else delete p.md; } c.persist(); c.render(); },
  seg_mdlim: (t, c) => { me().lim = +t.dataset.v; c.persist(); c.render(); },
  hord: (t, c) => { const n = hubOrder(S.g, me(), t.dataset.id, t.dataset.w); c.persist(); c.render(); c.toast(t.dataset.w === 'spread' ? 'Linjer fördelade: ' + n : n ? n + ' nya råd från hubbchefen' : 'Inget nytt att föreslå just nu'); },
  hordhire: (t, c) => { const o = { kind: 'hordhire', id: t.dataset.id }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  hordok: (t, c) => { const n = hubOrder(S.g, me(), t.dataset.id, 'hire'); if (S.sheet2) S.sheet2 = null; else S.sheet = null; c.persist(); c.render(); c.toast('Linjechefer anställda: ' + n); },
  hideas: (t, c) => { const o = { kind: 'ideas', id: t.dataset.id }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  seg_icount: (t, c) => { const sh = S.sheet2 || S.sheet; sh.k = +t.dataset.v; sh.list = null; sh.orig = null; c.render(); },
  ideaall: (t, c) => {
    const sh = S.sheet2 || S.sheet, P = me(), h = (P.staff || []).find((p) => p.id === sh.id);
    if (!h || !sh.list || !sh.list.length) return;
    const r = launchIdeas(S.g, P, h, sh.list, sh.pay, sh.hire === 'on');
    if (S.sheet2) S.sheet2 = null; else S.sheet = null;
    c.persist(); c.render(); c.toast(r.fail ? `Linjer öppnade: ${r.n} · gick inte: ${r.fail}` : `Linjer öppnade: ${r.n}`);
  },
  seg_ipay: (t, c) => { const sh = S.sheet2 || S.sheet; sh.pay = t.dataset.v; c.render(); },
  seg_ihire: (t, c) => { const sh = S.sheet2 || S.sheet; sh.hire = t.dataset.v; c.render(); },
  itype: (t, c) => {   // du väljer plantyp själv: hubbchefen räknar om förslaget (tillbaka till hans val ger originalet)
    const sh = S.sheet2 || S.sheet, P = me(), h = (P.staff || []).find((p) => p.id === sh.id), i = +t.dataset.i, x = sh.list && sh.list[i], org = sh.orig && sh.orig[i];
    if (!h || !x) return;
    const own = t.value.startsWith('o:'), tid = t.value.slice(2);
    const nx = org && org.t === tid && !!org.use === own ? org : ideaAs(S.g, P, h, x, tid, own);
    if (nx) sh.list[i] = nx;
    c.render();
  },
  ideaok: (t, c) => {
    const sh = S.sheet2 || S.sheet, P = me(), h = (P.staff || []).find((p) => p.id === sh.id), x = sh.list && sh.list[+t.dataset.i];
    if (!h || !x) return;
    const r = launchIdea(S.g, P, h, x, sh.pay, sh.hire === 'on');
    if (typeof r === 'string') { c.toast(r === 'cash' ? 'Kassan räcker inte' : r === 'credit' ? 'Kreditbetyget räcker inte' : r === 'busy' ? 'Planet används redan' : 'Det gick inte'); return; }
    if (S.sheet2) S.sheet2 = null; else S.sheet = null;
    c.persist(); c.render(); c.toast(x.use ? 'Linjen är öppnad med era lediga plan' : 'Linjen är öppnad med nya plan');
  },
  // Styrelsen: alla automatiseringar på eller av på en gång (satsningarna och strategin ändras inte)
  seg_boardall: (t, c) => {
    const P = me(), on = t.dataset.v === 'on', set = { autoHub: true, autoRenew: 1, autoRefit: 12, autoRep: 12, aIdle: 2, aClose: 12, aOpen: 1, aBuy: 1, aRepay: 1, aHedge: 1 };
    for (const [k, v] of Object.entries(set)) { if (on) P[k] = v; else delete P[k]; }
    for (const p of P.staff || []) if (p.role !== 'line') { if (on) p.md = 1; else delete p.md; }
    if (on) { delete P.ask; S.g.props = []; for (const p of P.staff || []) delete p.ask; } else P.ask = 1;   // jag sköter allt: chefernas ändringar av turer och pris blir förslag
    c.persist(); c.render(); c.toast(on ? 'Cheferna sköter flottan, linjerna, lånen och cheferna' : 'Du sköter allt själv');
  },
  seg_fpsize: (t, c) => { const P = me(), v = t.dataset.v; P.fp = { ...(P.fp || {}) }; if (v) P.fp.size = v; else delete P.fp.size; if (!P.fp.size && !P.fp.std) delete P.fp; c.persist(); c.render(); },
  fpstd: (t, c) => { const P = me(), k = t.dataset.k; if (!['s', 'm', 'l'].includes(k)) return; P.fp = { ...(P.fp || {}) }; const std = { ...(P.fp.std || {}) }; if (t.value && W.types[t.value]) std[k] = t.value; else delete std[k];
    if (Object.keys(std).length) P.fp.std = std; else delete P.fp.std; if (!P.fp.size && !P.fp.std) delete P.fp; c.persist(); c.render(); },
  seg_psub: (t, c) => { S.psub = t.dataset.v; c.render(); window.scrollTo(0, 0); },
  lord: (t, c) => { const o = lineOrder(S.g, me(), t.dataset.id); c.persist(); c.render(); c.toast(!o.n ? 'Linjechefen ser inget att ändra just nu' : o.ask ? 'Förslag att godkänna: ' + o.n : 'Ändringar gjorda: ' + o.n); },
  seg_hstrat_all: (t, c) => { const w = t.closest('[data-hub]'); if (!w) return; hubOrder(S.g, me(), w.dataset.hub, 'strat', t.dataset.v); c.persist(); c.render(); },
};
