// views/decide.js – beslut vid störningar och olyckor: tre val med kostnad och effekt på ryktet (docs/SPEC.md, Beslut vid störningar).
import { W, choices, resolve, relOf } from '../sim.js';
import { S, el, btn, money, int, me, cityName, typeName } from '../ui.js';

const TITLE = {
  cancel: { tech: 'Inställt flyg: tekniskt fel', staff: 'Inställt flyg: personalen räcker inte', weather: 'Inställt flyg: storm och snö' },
  delay: 'Lång försening', overbook: 'Överbokning', strike: 'Strejk', typefault: 'Fel på en plantyp', accident: 'Allvarlig olycka',
  strand: 'De ber om hjälp med strandade resenärer', lend: 'De vill låna ett plan', recruit: 'Ett bolag i kris', share: 'De vill hyra plats på ert nav', bidme: 'Bud på ert bolag',
};
const ACC_TITLE = { minor: 'Olycka: planet skadat', hull: 'Allvarlig olycka: planet förstört', fatal: 'Katastrof: dödsolycka' };
const LABEL = {
  cancel: ['Köp platser hos en konkurrent samma dag', 'Hotell, mat och ombokning nästa dag', 'Bara ombokning'],
  delay: ['Sätt in ett reservplan', 'Mat och värdecheck', 'Ingenting'],
  overbook: ['Erbjud frivilliga en stor värdecheck', 'Placera några i högre klass', 'Neka ombordstigning med minsta ersättning'],
  strike: ['Ge personalen det de kräver', 'Hyr in plan med besättning', 'Ställ in och vänta ut'],
  typefault: ['Flygförbud för typen tills den är kontrollerad', 'Kontrollera planen i tur och ordning', 'Flyg vidare'],
  accident: ['Öppen information, stöd till anhöriga och egen utredning', 'Samarbete med haverikommissionen', 'Så lite som möjligt'],
  strand: ['Ta hand om dem gratis', 'Ta dem mot fullt pris', 'Vinn dem: rabatt och reklam'],
  lend: ['Låna ut planet mot vanlig hyra', 'Låna ut mot hög hyra', 'Neka'],
  recruit: ['Värva många av deras piloter och kabinpersonal', 'Värva några', 'Låt bli'],
  share: ['Hyr ut mot fullt pris', 'Hyr ut till vänpris', 'Neka'],
  bidme: ['Sälj bolaget', 'Tacka nej', 'Begär 20 % mer'],
};
const NOTE = {
  strike: ['Lönerna höjs 10 % i två år. Strejken slutar direkt.', 'Kostar nu, ryktet påverkas inte.', 'Strejken pågår i två månader med färre turer.'],
  typefault: ['Planen av typen står stilla nästa månad.', '', 'Högre risk för typen i ett år, och det kan komma ut.'],
  strand: ['Platser du kunnat sälja. De minns det.', 'Intäkt nu, men de väntade sig mer.', 'Deras resenärer blir dina kunder, deras rykte sjunker. De glömmer det inte.'],
  lend: ['Hyra i tre månader. Planet flyger för dem under tiden.', 'Mer pengar, men de tycker att ni utnyttjar läget.', ''],
  recruit: ['Besättningen blir 6 % billigare i ett år. Deras service blir sämre.', 'Besättningen blir 3 % billigare i ett år.', 'De uppskattar det.'],
  share: ['Hyra varje månad i ett år.', 'Halva hyran, men en bättre relation.', ''],
  bidme: ['Spelet slutar och budet blir er poäng.', 'Ni spelar vidare.', 'Ungefär varannan gång går de med på det, annars drar de sig ur.'],
};
const SEV_TXT = {
  minor: 'Ingen omkom. Planet är skadat och står på verkstad i två månader. Linjen får klara sig utan det under tiden.',
  hull: 'Ingen omkom, men några skadades och planet gick förlorat. Försäkringen betalar 70 % av planets värde. Linjen behöver ett nytt plan.',
  fatal: 'Människor omkom och planet gick förlorat. Skadestånden blir mycket stora, ryktet rasar och efterfrågan på bolaget sjunker länge. Linjen behöver ett nytt plan.',
};
const routeTxt = (d) => { const r = d.r && me().routes.find((x) => x.id === d.r); return r ? cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) : ''; };
const relTxt = (v) => (v > 0 ? 'relation +' + v : 'relation −' + Math.abs(v));
export const repText = (v) => (v > 0 ? 'rykte +' + v : v < 0 ? 'rykte −' + Math.abs(v) : 'ryktet påverkas inte');

const them = (d) => (['strand', 'lend', 'recruit', 'share', 'bidme'].includes(d.kind) ? S.g.al[d.al] : null);
const themName = (d) => el('span', { 'data-no-tr': '', text: them(d) ? them(d).name : '' });
function body(d) {
  const out = [];
  if (them(d)) out.push(el('p', {}, el('b', {}, themName(d)), el('span', { text: ' · relation ' + Math.round(relOf(S.g, d.al)) })));
  if (d.kind === 'strand') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: routeTxt(d) }), el('span', { text: ' · ' + int(d.pax) + ' resenärer' })),
    el('p', { class: 'muted', text: 'Deras flyg är inställt och ni flyger samma linje. De frågar om ni kan ta deras resenärer.' }));
  if (d.kind === 'lend') out.push(el('p', {}, el('span', { text: 'Ledigt plan: ' }), el('span', { 'data-no-tr': '', text: typeName(d.t || (me().fleet.find((p) => p.id === d.p) || {}).t) })),
    el('p', { class: 'muted', text: 'De saknar kapacitet och har sett att ni har ett plan som står still. De blir starkare med det.' }));
  if (d.kind === 'bidme') out.push(el('p', {}, el('span', { text: 'Bud: ' }), el('b', { text: money(d.amt) })),
    el('p', { class: 'muted', text: 'Bolaget har gått med förlust länge. En större konkurrent vill köpa det. Säljer ni slutar spelet, och budet räknas som bolagets värde.' }));
  if (d.kind === 'recruit') out.push(el('p', { class: 'muted', text: 'Bolaget har slut på pengar och personalen är orolig. Ni kan erbjuda dem jobb.' }));
  if (d.kind === 'share') out.push(el('p', {}, el('span', { text: 'Nav: ' }), el('span', { 'data-no-tr': '', text: W.airports[d.ap].name })),
    el('p', { class: 'muted', text: 'De vill hyra incheckning, gater och marktjänst på ert nav i ett år.' }));
  if (d.friend && S.g.al[d.friend]) out.push(el('p', { class: 'pos' }, el('span', { 'data-no-tr': '', text: S.g.al[d.friend].name }), el('span', { text: ' är ett vänbolag och tar era resenärer till självkostnad.' })));
  if (d.foe && S.g.al[d.foe]) out.push(el('p', { class: 'neg' }, el('span', { 'data-no-tr': '', text: S.g.al[d.foe].name }), el('span', { text: ' flyger samma linje och passar på att vinna era resenärer.' })));
  const rt = routeTxt(d);
  if (d.kind === 'cancel' || d.kind === 'delay') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: rt }), el('span', { text: ' · ' + int(d.pax) + ' resenärer' })));
  if (d.kind === 'cancel') out.push(el('p', { class: 'muted', text: d.cause === 'weather' ? 'Resenärerna förlåter väder lättare än fel som bolaget själv orsakat.' : 'Felet är bolagets eget. Resenärerna väntar sig att bli väl omhändertagna.' }));
  if (d.kind === 'overbook') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: rt }), el('span', { text: ' · 15 resenärer för mycket' })));
  if (d.kind === 'strike') out.push(el('p', { class: 'muted', text: 'Personalen kräver högre löner och bättre villkor. Låg personalnivå gör strejker vanligare.' }));
  if (d.kind === 'typefault') out.push(el('p', {}, el('span', { 'data-no-tr': '', text: typeName(d.t) }), el('span', { text: ' · ' + d.n + ' plan' })),
    el('p', { class: 'muted', text: 'Flera tillbud på kort tid med samma plantyp. Något kan vara fel på typen.' }));
  if (d.kind === 'accident') {
    out.push(el('p', {}, el('span', { 'data-no-tr': '', text: typeName(d.t) + ' · ' + cityName(W.airports[d.a].city) + ' – ' + cityName(W.airports[d.b].city) })),
      el('p', { class: 'muted', text: SEV_TXT[d.sev || 'hull'] }),
      d.dmg ? el('p', {}, el('span', { text: (d.sev === 'minor' ? 'Reparation: ' : 'Skadestånd efter försäkringen: ') + money(d.dmg) + ' (ingår i valen nedan)' })) : null,
      d.sev === 'minor' ? null : el('p', { class: 'muted', text: d.cause === 'maint' ? 'Haverikommissionen: underhållet var för lågt. Böter, och flygförbud för typen tills underhållet höjts till normal.'
        : d.cause === 'staff' ? 'Haverikommissionen: personalens utbildning räckte inte. Bolaget får böter.' : 'Haverikommissionen hittade inget fel hos bolaget.' }));
  }
  return out;
}
function decide() {
  const g = S.g, P = me(), d = (g.pending || [])[0];
  if (!d) return [el('p', { text: 'Inget beslut väntar.' }), btn('Stäng', 'close', { class: 'btn' })];
  const c = choices(g, P, d), t = d.kind === 'accident' ? ACC_TITLE[d.sev || 'hull'] : TITLE[d.kind], title = typeof t === 'string' ? t : t[d.cause] || t.tech;
  return [el('h2', { class: 'sheet-title', text: title }), ...body(d),
    el('div', { class: 'choices' }, ['A', 'B', 'C'].map((k, i) => el('button', { type: 'button', class: 'choice', 'data-act': 'decide', 'data-k': k },
      el('b', { text: LABEL[d.kind][i] }),
      d.kind === 'bidme' ? null : el('small', { text: (c[k].cost > 0 ? money(c[k].cost) : c[k].cost < 0 ? 'Intäkt ' + money(-c[k].cost) : 'Ingen kostnad') + ' · ' + repText(c[k].rep) + (c[k].rel ? ' · ' + relTxt(c[k].rel) : '') }),
      NOTE[d.kind] && NOTE[d.kind][i] ? el('small', { class: 'muted', text: NOTE[d.kind][i] }) : null))),
    d.kind === 'bidme' ? null : el('p', { class: 'muted', text: them(d) ? 'Relationen påverkar om de säljer till er, hjälper er och undviker priskrig.' : 'Kostnaden dras nästa månad. Välj för att spela vidare.' })];
}
export const SHEETS = { decide };
export const ACTS = {
  decide: (t, c) => {
    const d = (S.g.pending || [])[0];
    if (!resolve(S.g, t.dataset.k)) return;
    S.sheet2 = S.g.pending.length && !S.g.over ? { kind: 'decide' } : null; c.persist(); c.render();
    if (d && d.kind === 'bidme') c.toast(d.res === 'sold' ? 'Bolaget är sålt' : d.res === 'withdrew' ? 'De drar tillbaka budet' : 'Ni tackade nej');
  },
};
