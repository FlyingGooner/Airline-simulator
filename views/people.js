// views/people.js – fliken Personal: administrationen, hubbcheferna och linjecheferna med inställningar och statistik.
// Kort och lager för en enskild chef (staff, hire, lure) finns i views/staff.js.
import { W, hubsOf, hubChief, lineChief, routeHub, staffCost, staffState, marketPay, yearOf, sparesOf, routeRel, hubOrder, hubOrderHire, lineOrder, staffQ, admChief } from '../sim.js';
import { S, el, btn, card, fold, money, pct, me, kv, seg, cityName } from '../ui.js';
import { staffRow, stars, orders, STATE } from './staff.js';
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
  if (h) out.push(el('ul', { class: 'rows keep' }, staffRow(g, P, h)), orders(g, P, h, lines.length));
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

const SUBS = [['admin', 'Administration'], ['hub', 'Hubbchefer'], ['line', 'Linjechefer']];
export function render() {
  const g = S.g, P = me(), staff = P.staff || [], hubs = hubsOf(P), sub = S.psub || 'admin';
  const hubsFree = hubs.filter((ap) => !hubChief(P, ap)).length, routesFree = P.routes.filter((r) => !lineChief(P, r.id)).length;
  const bad = staff.filter((p) => ['weak', 'unhappy', 'comfy'].includes(staffState(g, P, p))).length;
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
  if (sub === 'line') return [...out, ...lineView(g, P)];
  return [...out, ...adminView(g, P)];
}
// Administrationen: nivå och kostnad, råd, hur cheferna gör ändringar, flottan.
function adminView(g, P) {
  const admin = INV.find(([k]) => k === 'admin'), live = P.fleet.filter((p) => !(p.del > g.m));
  const old = live.filter((p) => (g.m - p.built) / 12 >= 22).length, ordered = P.fleet.filter((p) => p.del > g.m).length;
  const ac = admChief(P);
  const out = [card('', el('h2', { text: 'Administrativ chef' }),
    ac ? el('ul', { class: 'rows' }, staffRow(g, P, ac)) : el('p', { class: 'muted', text: 'Ingen administrativ chef. Utan chef ger administrationen färre råd och kostar lite mer.' }),
    ac ? null : el('div', { class: 'est' }, kv('En administrativ chef kostar ungefär', money(marketPay('adm', 3, W.airports[P.home].cc, yearOf(g.m))) + '/mån')),
    ac ? null : el('div', { class: 'btn-row' }, btn('Anställ administrativ chef', 'hire', { class: 'btn primary', 'data-role': 'adm', 'data-at': P.home })),
    el('p', { class: 'muted', text: 'Den administrativa chefen leder administrationen. En bra chef ser mer (fler och bättre råd) och driver den billigare. Tryck på chefen för att berömma, varna, byta ut eller sparka.' })),
    card('', el('h2', { text: 'Administrationen' }), el('p', { class: 'muted', text: admin[2] }),
    seg('inv_admin', LEVEL.map((l, i) => [String(i), l]), String(P.inv.admin ?? 2)), invCosts(P, 'admin'),
    el('h3', { class: 'sub-h', text: 'Anställ hubbchefer automatiskt' }),
    seg('admauto', [['on', 'Alltid'], ['off', 'Bara när jag ber om det']], P.autoHub ? 'on' : 'off'),
    el('p', { class: 'muted', text: P.autoHub ? 'Administrationen anställer en hubbchef i månaden till nav som saknar. Den administrativa chefen väljer, och en svag chef väljer ibland fel.' : 'Administrationen föreslår men anställer bara när du ber om det.' }))];
  const adv = adviceList(g);
  out.push(card('', el('h2', { text: 'Råd' }), adv || el('p', { class: 'muted', text: 'Inga råd just nu. Administrationen och hubbcheferna återkommer när de ser något.' })));
  out.push(fold('fleetadm', card('', el('h2', { text: 'Flottan' }),
    el('div', { class: 'est' }, kv('Plan i trafik', String(live.length - sparesOf(g, P))), kv('Plan i reserv', String(sparesOf(g, P))), kv('Beställda', String(ordered)), kv('Äldre än 22 år', String(old), old ? 'neg' : '')),
    el('p', { class: 'muted', text: 'Plan utan linje står i reserv och flyger när ett annat plan står still. Ungefär ett reservplan per tolv plan i trafik tar bort de flesta inställda turerna.' })), ['I reserv', String(sparesOf(g, P))]));
  out.push(fold('ask', card('', el('h2', { text: 'Ändringar på linjerna' }),
    seg('askmode', [['do', 'Alla sköter själva'], ['ask', 'Alla frågar först']], P.ask ? 'ask' : 'do'),
    el('p', { class: 'muted', text: 'Frågar först: chefens ändringar av turer och pris blir förslag som du godkänner. Du kan också välja för varje chef på hens kort.' })), ['', P.ask ? 'Alla frågar först' : 'Alla sköter själva']));
  out.push(fold('how', card('', el('h2', { text: 'Så fungerar det' }),
    el('p', { class: 'muted', text: 'Administrationen är chef över hubbcheferna och har koll på flottan: när nya plan behöver beställas och vad ett nytt plan sparar mot ett gammalt, samt rykte, marknadsföring och bränsle.' }),
    el('p', { class: 'muted', text: 'Hubbchefen är chef över linjecheferna, bevakar linjer utan linjechef, ser över vilka linjer som borde läggas ned och om det behövs plan i reserv.' }),
    el('p', { class: 'muted', text: 'Linjechefen sköter turer, pris och beläggning på sin linje efter en strategi och ändrar inredningen, till exempel från bara ekonomi till mer premium, när resenärerna vill det.' }),
    el('p', { class: 'muted', text: 'Alla behöver ett halvår för att komma in i jobbet, och efter några år kan de bli bekväma.' }))));
  return out;
}
// Hubbcheferna: ett kort per nav med chefen, order och statistik.
function hubView(g, P, hubs) {
  if (!hubs.length) return [card('g-empty', el('p', { text: 'Du har inga nav ännu.' }))];
  return hubs.map((ap) => hubCard(g, P, ap));
}
// Linjecheferna: alla linjechefer (de som behöver ses över först) och linjer utan linjechef.
const ORDER = { unhappy: 0, weak: 1, comfy: 2, new: 3, good: 4, top: 5 };
function lineView(g, P) {
  const ls = (P.staff || []).filter((p) => p.role === 'line').sort((a, b) => ORDER[staffState(g, P, a)] - ORDER[staffState(g, P, b)]);
  const free = P.routes.filter((r) => !lineChief(P, r.id));
  const out = [card('', el('h2', { text: 'Linjechefer' }),
    ls.length ? el('ul', { class: 'rows' }, ls.map((p) => staffRow(g, P, p))) : el('p', { class: 'muted', text: 'Inga linjechefer ännu. En linjechef driver en linje efter en strategi: turer, pris, beläggning och inredning.' }),
    ls.length ? el('p', { class: 'muted', text: 'Tryck på en chef för att ge order, byta strategi, berömma, varna eller byta ut.' }) : null)];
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
export const SHEETS = { hordhire: hireOrderSheet };
export const ACTS = {
  hord: (t, c) => { const n = hubOrder(S.g, me(), t.dataset.id, t.dataset.w); c.persist(); c.render(); c.toast(t.dataset.w === 'spread' ? 'Linjer fördelade: ' + n : n ? n + ' nya råd från hubbchefen' : 'Inget nytt att föreslå just nu'); },
  hordhire: (t, c) => { const o = { kind: 'hordhire', id: t.dataset.id }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  hordok: (t, c) => { const n = hubOrder(S.g, me(), t.dataset.id, 'hire'); if (S.sheet2) S.sheet2 = null; else S.sheet = null; c.persist(); c.render(); c.toast('Linjechefer anställda: ' + n); },
  seg_psub: (t, c) => { S.psub = t.dataset.v; c.render(); window.scrollTo(0, 0); },
  lord: (t, c) => { const o = lineOrder(S.g, me(), t.dataset.id); c.persist(); c.render(); c.toast(!o.n ? 'Linjechefen ser inget att ändra just nu' : o.ask ? 'Förslag att godkänna: ' + o.n : 'Ändringar gjorda: ' + o.n); },
  seg_hstrat_all: (t, c) => { const w = t.closest('[data-hub]'); if (!w) return; hubOrder(S.g, me(), w.dataset.hub, 'strat', t.dataset.v); c.persist(); c.render(); },
};
