// views/people.js – fliken Personal: administrationen, hubbcheferna och linjecheferna med inställningar och statistik.
// Kort och lager för en enskild chef (staff, hire, lure) finns i views/staff.js.
import { W, hubsOf, hubChief, lineChief, routeHub, staffCost, staffState, marketPay, yearOf, sparesOf, routeRel } from '../sim.js';
import { S, el, btn, card, fold, money, pct, me, kv, seg, cityName } from '../ui.js';
import { staffRow } from './staff.js';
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
  if (h) out.push(el('ul', { class: 'rows keep' }, staffRow(g, P, h)), el('p', { class: 'muted', text: h.lead ? 'Hubbchefen styr linjecheferna.' : 'Du styr linjecheferna. Hubbchefen ger råd.' }));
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

export function render() {
  const g = S.g, P = me(), staff = P.staff || [], hubs = hubsOf(P);
  const hubsFree = hubs.filter((ap) => !hubChief(P, ap)).length, routesFree = P.routes.filter((r) => !lineChief(P, r.id)).length;
  const bad = staff.filter((p) => ['weak', 'unhappy', 'comfy'].includes(staffState(g, P, p))).length;
  const mood = avg(staff.map((p) => p.mor));
  const admin = INV.find(([k]) => k === 'admin');
  const out = [el('h1', { class: 'title', text: 'Personal' }),
    card('', el('div', { class: 'stats3' },
      stat(String(staff.length), 'chefer'),
      stat(money(staffCost(P)), 'löner per månad'),
      stat(mood == null ? '–' : pct(mood / 100), 'humör i snitt')),
      el('div', { class: 'est' },
        kv('Nav utan hubbchef', hubsFree + ' av ' + hubs.length, hubsFree ? 'neg' : ''),
        kv('Linjer utan linjechef', routesFree + ' av ' + P.routes.length),
        bad ? kv('Behöver ses över', String(bad), 'neg') : null)),
    // Administrationen
    fold('admin', card('', el('h2', { text: 'Administrationen' }), el('p', { class: 'muted', text: admin[2] }),
      seg('inv_admin', LEVEL.map((l, i) => [String(i), l]), String(P.inv.admin ?? 2)), invCosts(P, 'admin'),
      el('div', { class: 'est' }, kv('Råd som väntar', String((g.advice || []).length)), kv('Plan i reserv', String(sparesOf(g, P)))),
      el('p', { class: 'muted', text: 'Plan utan linje står i reserv och flyger när ett annat plan står still. Ungefär ett reservplan per tolv plan i trafik tar bort de flesta inställda turerna.' })), ['Nivå', LEVEL[P.inv.admin ?? 2]])];
  const adv = adviceList(g);
  if (adv) out.push(card('', el('h2', { text: 'Råd från administrationen' }), adv));
  out.push(fold('ask', card('', el('h2', { text: 'Ändringar på linjerna' }),
    seg('askmode', [['do', 'Alla sköter själva'], ['ask', 'Alla frågar först']], P.ask ? 'ask' : 'do'),
    el('p', { class: 'muted', text: 'Frågar först: chefens ändringar av turer och pris blir förslag som du godkänner. Du kan också välja för varje chef på hens kort.' })), ['', P.ask ? 'Alla frågar först' : 'Alla sköter själva']));
  if (!hubs.length) out.push(card('g-empty', el('p', { text: 'Du har inga nav ännu.' })));
  for (const ap of hubs) out.push(hubCard(g, P, ap));
  out.push(fold('how', card('', el('h2', { text: 'Så fungerar det' }), 
    el('p', { class: 'muted', text: 'Administrationen är chef över hubbcheferna och har koll på flottan: när nya plan behöver beställas och vad ett nytt plan sparar mot ett gammalt, samt rykte, marknadsföring och bränsle.' }),
    el('p', { class: 'muted', text: 'Hubbchefen är chef över linjecheferna, bevakar linjer utan linjechef, ser över vilka linjer som borde läggas ned och om det behövs plan i reserv.' }),
    el('p', { class: 'muted', text: 'Linjechefen sköter turer, pris och beläggning på sin linje efter en strategi och ändrar inredningen, till exempel från bara ekonomi till mer premium, när resenärerna vill det.' }),
    el('p', { class: 'muted', text: 'Alla behöver ett halvår för att komma in i jobbet, och efter några år kan de bli bekväma.' }))));
  return out;
}
