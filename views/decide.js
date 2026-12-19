// views/decide.js – beslut vid störningar och olyckor: tre val med kostnad och effekt på ryktet (docs/SPEC.md, Beslut vid störningar).
import { W, choices, resolve } from '../sim.js';
import { S, el, btn, money, int, me, cityName, typeName } from '../ui.js';

const TITLE = {
  cancel: { tech: 'Inställt flyg: tekniskt fel', staff: 'Inställt flyg: personalen räcker inte', weather: 'Inställt flyg: storm och snö' },
  delay: 'Lång försening', overbook: 'Överbokning', strike: 'Strejk', typefault: 'Fel på en plantyp', accident: 'Allvarlig olycka',
};
const LABEL = {
  cancel: ['Köp platser hos en konkurrent samma dag', 'Hotell, mat och ombokning nästa dag', 'Bara ombokning'],
  delay: ['Sätt in ett reservplan', 'Mat och värdecheck', 'Ingenting'],
  overbook: ['Erbjud frivilliga en stor värdecheck', 'Placera några i högre klass', 'Neka ombordstigning med minsta ersättning'],
  strike: ['Ge personalen det de kräver', 'Hyr in plan med besättning', 'Ställ in och vänta ut'],
  typefault: ['Flygförbud för typen tills den är kontrollerad', 'Kontrollera planen i tur och ordning', 'Flyg vidare'],
  accident: ['Öppen information, stöd till anhöriga och egen utredning', 'Samarbete med haverikommissionen', 'Så lite som möjligt'],
};
const NOTE = {
  strike: ['Lönerna höjs 10 % i två år. Strejken slutar direkt.', 'Kostar nu, ryktet påverkas inte.', 'Strejken pågår i två månader med färre turer.'],
  typefault: ['Planen av typen står stilla nästa månad.', '', 'Högre risk för typen i ett år, och det kan komma ut.'],
};
const routeTxt = (d) => { const r = d.r && me().routes.find((x) => x.id === d.r); return r ? cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) : ''; };
export const repText = (v) => (v > 0 ? 'rykte +' + v : v < 0 ? 'rykte −' + Math.abs(v) : 'ryktet påverkas inte');

function body(d) {
  const out = [];
  const rt = routeTxt(d);
  if (d.kind === 'cancel' || d.kind === 'delay') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: rt }), el('span', { text: ' · ' + int(d.pax) + ' resenärer' })));
  if (d.kind === 'cancel') out.push(el('p', { class: 'muted', text: d.cause === 'weather' ? 'Resenärerna förlåter väder lättare än fel som bolaget själv orsakat.' : 'Felet är bolagets eget. Resenärerna väntar sig att bli väl omhändertagna.' }));
  if (d.kind === 'overbook') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: rt }), el('span', { text: ' · 15 resenärer för mycket' })));
  if (d.kind === 'strike') out.push(el('p', { class: 'muted', text: 'Personalen kräver högre löner och bättre villkor. Låg personalnivå gör strejker vanligare.' }));
  if (d.kind === 'typefault') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: typeName(d.t) }), el('span', { text: ' · ' + d.n + ' plan' })),
    el('p', { class: 'muted', text: 'Flera tillbud på kort tid med samma plantyp. Något kan vara fel på typen.' }));
  if (d.kind === 'accident') {
    out.push(el('p', {}, el('span', { 'data-no-tr': '', text: typeName(d.t) + ' · ' + cityName(W.airports[d.a].city) + ' – ' + cityName(W.airports[d.b].city) })),
      el('p', { class: 'muted', text: 'Planet gick förlorat. Försäkringen täcker en del av värdet. Efterfrågan på bolaget sjunker en tid.' }),
      el('p', { class: 'muted', text: d.cause === 'maint' ? 'Haverikommissionen: underhållet var för lågt. Böter, och flygförbud för typen tills underhållet höjts till normal.'
        : d.cause === 'staff' ? 'Haverikommissionen: personalens utbildning räckte inte. Bolaget får böter.' : 'Haverikommissionen hittade inget fel hos bolaget.' }));
  }
  return out;
}
function decide() {
  const g = S.g, P = me(), d = (g.pending || [])[0];
  if (!d) return [el('p', { text: 'Inget beslut väntar.' }), btn('Stäng', 'close', { class: 'btn' })];
  const c = choices(g, P, d), t = TITLE[d.kind], title = typeof t === 'string' ? t : t[d.cause] || t.tech;
  return [el('h2', { class: 'sheet-title', text: title }), ...body(d),
    el('div', { class: 'choices' }, ['A', 'B', 'C'].map((k, i) => el('button', { type: 'button', class: 'choice', 'data-act': 'decide', 'data-k': k },
      el('b', { text: LABEL[d.kind][i] }),
      el('small', { text: (c[k].cost > 0 ? money(c[k].cost) : 'Ingen kostnad') + ' · ' + repText(c[k].rep) }),
      NOTE[d.kind] && NOTE[d.kind][i] ? el('small', { class: 'muted', text: NOTE[d.kind][i] }) : null))),
    el('p', { class: 'muted', text: 'Kostnaden dras nästa månad. Välj för att spela vidare.' })];
}
export const SHEETS = { decide };
export const ACTS = {
  decide: (t, c) => { if (!resolve(S.g, t.dataset.k)) return; S.sheet2 = S.g.pending.length ? { kind: 'decide' } : null; c.persist(); c.render(); },
};
