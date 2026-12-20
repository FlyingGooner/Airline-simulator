// views/decide.js – beslut vid störningar och olyckor: tre val med kostnad och effekt på ryktet (docs/SPEC.md, Beslut vid störningar).
import { W, choices, resolve, relOf, yearOf, ageOf, marketPay } from '../sim.js';
import { S, el, btn, money, int, pct, fare, me, kv, cityName, typeName } from '../ui.js';
import { whatText } from './company.js';
import { ROLE, placeOf, stars } from './staff.js';

const TITLE = {
  cancel: { tech: 'Inställt flyg: tekniskt fel', staff: 'Inställt flyg: personalen räcker inte', weather: 'Inställt flyg: storm och snö' },
  delay: 'Lång försening', overbook: 'Överbokning', strike: 'Strejk', typefault: 'Fel på en plantyp', accident: 'Allvarlig olycka',
  strand: 'De ber om hjälp med strandade resenärer', lend: 'De vill låna ett plan', recruit: 'Ett bolag i kris', share: 'De vill hyra plats på ert nav', bidme: 'Bud på ert bolag',
  salary: 'Lönerevision', poach: 'En konkurrent vill anställa er chef', complaint: 'Klagomål på en linjechef', chiefq: 'Er chef ber om ett beslut', relief: 'En chef ber om avlastning eller högre lön',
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
  salary: ['Ge alla det de begär', 'Ge halva höjningen', 'Ingen höjning i år'],
  poach: ['Matcha deras bud', 'Låt hen gå', 'Möt hen halvvägs'],
  complaint: ['Stå bakom chefen', 'Varna chefen', 'Utred vad som hänt'],
  chiefq: ['', 'Låt det vara som det är', ''],
  relief: ['Ge avlastning', 'Neka', 'Höj lönen 15 %'],
};
const NOTE = {
  strike: ['Lönerna höjs 10 % i två år. Strejken slutar direkt.', 'Kostar nu, ryktet påverkas inte.', 'Strejken pågår i två månader med färre turer.'],
  typefault: ['Planen av typen står stilla nästa månad.', '', 'Högre risk för typen i ett år, och det kan komma ut.'],
  strand: ['Platser du kunnat sälja. De minns det.', 'Intäkt nu, men de väntade sig mer.', 'Deras resenärer blir dina kunder, deras rykte sjunker. De glömmer det inte.'],
  lend: ['Hyra i tre månader. Planet flyger för dem under tiden.', 'Mer pengar, men de tycker att ni utnyttjar läget.', ''],
  recruit: ['Besättningen blir 6 % billigare i ett år. Deras service blir sämre.', 'Besättningen blir 3 % billigare i ett år.', 'De uppskattar det.'],
  share: ['Hyra varje månad i ett år.', 'Halva hyran, men en bättre relation.', ''],
  bidme: ['Spelet slutar och budet blir er poäng.', 'Ni spelar vidare.', 'Ungefär varannan gång går de med på det, annars drar de sig ur.'],
  salary: ['Alla blir nöjdare.', 'Lite missnöje. Yngre som är missnöjda kan sluta.', 'Missnöje. De som ville ha mycket kan sluta.'],
  poach: ['Lönen höjs till deras bud.', 'Hen börjar hos dem. Platsen står tom tills du anställer.', 'Ungefär varannan gång stannar hen.'],
  relief: ['Humöret stiger. Linjerna blir lediga, eller hen flyttas ner till ett lättare jobb.', 'Humöret sjunker. Den som redan är missnöjd kan säga upp sig.', 'Hen stannar på samma jobb med högre lön, men belastningen är kvar.'],
  complaint: ['Chefen blir nöjdare, personalen mindre. Ryktet sjunker lite.', 'Humöret sjunker, men chefen skärper sig.', 'Kostar två månadslöner. Ungefär varannan gång är det chefens fel och hen får en varning.'],
  chiefq: ['Att gå på chefens förslag bygger självförtroende. Nya chefer har inte alltid rätt.', 'Chefen får lite mindre självförtroende.', ''],
};
const SEV_TXT = {
  minor: 'Ingen omkom. Planet är skadat och står på verkstad i två månader. Linjen får klara sig utan det under tiden.',
  hull: 'Ingen omkom, men några skadades och planet gick förlorat. Försäkringen betalar 70 % av planets värde. Linjen behöver ett nytt plan.',
  fatal: 'Människor omkom och planet gick förlorat. Skadestånden blir mycket stora, ryktet rasar och efterfrågan på bolaget sjunker länge. Linjen behöver ett nytt plan.',
};
const routeTxt = (d) => { const r = d.r && me().routes.find((x) => x.id === d.r); return r ? cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) : ''; };
const relTxt = (v) => (v > 0 ? 'relation +' + v : 'relation −' + Math.abs(v));
const CHIEFQ = { full: 'Planen är nästan fulla.', low: 'Beläggningen är låg.', dear: 'Vi är klart dyrare än konkurrenterna.', cheap: 'Vi är klart billigare än konkurrenterna och planen är ganska fulla.' };
export const repText = (v) => (v > 0 ? 'rykte +' + v : v < 0 ? 'rykte −' + Math.abs(v) : 'ryktet påverkas inte');

const them = (d) => (['strand', 'lend', 'recruit', 'share', 'bidme', 'poach'].includes(d.kind) ? S.g.al[d.al] : null);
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
  const sp = d.s && (me().staff || []).find((p) => p.id === d.s), y = yearOf(S.g.m);
  const who = (p) => el('p', {}, el('b', { 'data-no-tr': '', text: p.n }), el('span', { text: ' · ' + ROLE[p.role] }), el('span', { 'data-no-tr': '', text: ' · ' + placeOf(me(), p) }));
  if (d.kind === 'salary') {
    const rows = (d.list || []).map(([sid, ask]) => { const p = (me().staff || []).find((x) => x.id === sid); return p ? { p, ask } : null; }).filter(Boolean);
    const inc = rows.reduce((t, x) => t + x.ask - x.p.sal, 0);
    out.push(el('p', { class: 'muted', text: 'Nytt år: cheferna vill ha högre lön. Yngre och de som utvecklats begär mer.' }),
      el('div', { class: 'est' }, rows.slice(0, 12).map((x) => kv(x.p.n, money(x.p.sal) + ' → ' + money(x.ask))), kv('Alla höjningar per månad', money(inc, { sign: true }), 'neg')));
  }
  if (d.kind === 'poach' && sp) out.push(who(sp), el('div', { class: 'est' }, kv('Lön nu', money(sp.sal)), kv('Deras bud', money(d.amt)), kv('Marknadslön', money(marketPay(sp.role, sp.sk, sp.cc, y)))),
    el('p', { class: 'muted', text: 'Bra chefer med låg lön lockas oftare.' }));
  if (d.kind === 'relief' && sp) out.push(who(sp), el('div', { class: 'est' }, kv('Humör', pct(sp.mor / 100), sp.mor < 35 ? 'neg' : ''), kv('Lön per månad', money(sp.sal)), sp.role !== 'adm' ? kv(sp.role === 'line' ? 'Linjer' : 'Linjechefer under hen', String(d.n || 0)) : null),
    el('p', { class: 'muted', text: sp.role === 'line' ? 'Hen har för många linjer och hinner inte med. Avlastning: hen behåller två linjer, de andra blir lediga.' : sp.role === 'hub' ? 'Navet har för många linjer utan linjechef och hubbchefen orkar inte. Avlastning: hen blir linjechef och navet står utan hubbchef tills du anställer.' : 'Den administrativa chefen är sliten och vill ha ett annat jobb. Avlastning: hen blir hubbchef på ett ledigt nav.' }));
  if (d.kind === 'complaint' && sp) out.push(who(sp), el('p', { class: 'muted', text: 'Personalen på linjen har gått till hubbchefen, som tar det vidare till dig: chefen sägs inte bry sig längre och skyller på andra.' }));
  if (d.kind === 'chiefq' && sp) {
    const r = me().routes.find((x) => x.id === d.r);
    out.push(who(sp), r ? el('p', { 'data-no-tr': '', text: cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) }) : null,
      r && r.st ? el('div', { class: 'est' }, kv('Beläggning', pct(r.st.load)), kv('Resultat förra månaden', money(r.st.profit, { sign: true }), r.st.profit >= 0 ? 'pos' : 'neg'), kv('Turer per vecka', String(r.freq)), kv('Pris ekonomi', fare(r.p.E))) : null,
      el('p', { class: 'muted', text: CHIEFQ[d.why] || '' }), el('div', { class: 'est' }, kv('Kompetens', stars(sp.sk)), kv('Självförtroende', pct((sp.cf ?? 50) / 100))));
  }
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
  // sälja hela bolaget (eller begära mer, som kan bli en försäljning) bekräftas först (användaren 2026-12-20: såldes av misstag)
  const sh = S.sheet2 || {};
  if (d.kind === 'bidme' && sh.conf) return [el('h2', { class: 'sheet-title', text: sh.conf === 'A' ? 'Sälja hela bolaget?' : 'Begära 20 % mer?' }),
    el('p', { text: sh.conf === 'A' ? 'Spelet tar slut och budet blir er poäng. Det går bara att ångra samma månad.' : 'Går de med på det säljs bolaget direkt och spelet tar slut. Annars drar de sig ur.' }),
    el('div', { class: 'dlg-actions' }, btn(sh.conf === 'A' ? 'Ja, sälj bolaget' : 'Ja, begär mer', 'decide', { class: 'btn danger', 'data-k': sh.conf, 'data-ok': '1' }), btn('Avbryt', 'decnoconf', { class: 'btn' }))];
  const c = choices(g, P, d), t = d.kind === 'accident' ? ACC_TITLE[d.sev || 'hull'] : TITLE[d.kind], title = typeof t === 'string' ? t : t[d.cause] || t.tech;
  return [el('h2', { class: 'sheet-title', text: title }), ...body(d),
    el('div', { class: 'choices' }, ['A', 'B', 'C'].map((k, i) => el('button', { type: 'button', class: 'choice', 'data-act': 'decide', 'data-k': k },
      d.kind === 'chiefq' && k !== 'B' ? el('b', {}, el('span', { text: k === 'A' ? 'Chefens förslag: ' : 'Hellre: ' }), el('span', { text: whatText(k === 'A' ? d.qa : d.qc) })) : el('b', { text: LABEL[d.kind][i] }),
      ['bidme', 'salary', 'poach', 'chiefq'].includes(d.kind) ? null : el('small', { text: (c[k].cost > 0 ? money(c[k].cost) : c[k].cost < 0 ? 'Intäkt ' + money(-c[k].cost) : 'Ingen kostnad') + ' · ' + repText(c[k].rep) + (c[k].rel ? ' · ' + relTxt(c[k].rel) : '') }),
      NOTE[d.kind] && NOTE[d.kind][i] ? el('small', { class: 'muted', text: NOTE[d.kind][i] }) : null))),
    ['bidme', 'salary', 'poach', 'chiefq', 'complaint'].includes(d.kind) ? null : el('p', { class: 'muted', text: them(d) ? 'Relationen påverkar om de säljer till er, hjälper er och undviker priskrig.' : 'Kostnaden dras nästa månad. Välj för att spela vidare.' })];
}
export const SHEETS = { decide };
export const ACTS = {
  decnoconf: (t, c) => { S.sheet2 = { kind: 'decide' }; c.render(); },
  decide: (t, c) => {
    const d = (S.g.pending || [])[0];
    if (d && d.kind === 'bidme' && (t.dataset.k === 'A' || t.dataset.k === 'C') && !t.dataset.ok) { S.sheet2 = { kind: 'decide', conf: t.dataset.k }; c.render(); return; }
    if (!resolve(S.g, t.dataset.k)) return;
    S.sheet2 = S.g.pending.length && !S.g.over ? { kind: 'decide' } : null; c.persist(); c.render();
    if (d && d.kind === 'salary' && d.res) c.toast(d.res === 1 ? 'En chef sa upp sig' : d.res + ' chefer sa upp sig');
    if (d && d.kind === 'poach') c.toast(d.res === 'stay' ? 'Chefen stannar' : 'Chefen går till konkurrenten');
    if (d && d.kind === 'relief' && d.res) c.toast(d.res === 'quit' ? 'Chefen sa upp sig' : 'Chefen har flyttats ner');
    if (d && d.kind === 'complaint' && d.res) c.toast(d.res === 'fault' ? 'Utredningen: chefens fel, hen får en varning' : 'Utredningen: inget fel hos chefen');
    if (d && d.kind === 'bidme') c.toast(d.res === 'sold' ? 'Bolaget är sålt' : d.res === 'withdrew' ? 'De drar tillbaka budet' : 'Ni tackade nej');
  },
};
