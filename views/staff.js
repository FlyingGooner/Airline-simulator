// views/staff.js – chefer: hubbchef per nav och linjechef per linje. Kort om en person, anställning (fem kandidater) och att locka en konkurrents hubbchef.
import { W, yearOf, hubsOf, hubChief, lineChief, routeHub, candidates, hireStaff, fireStaff, praiseStaff, warnStaff, staffQ, staffState, marketPay, ageOf, rivalChief, lureChance, lureStaff, staffCost, MGR, hubOrderHire, hubOrder, admOrder, admChief, fleetChief, flSet, routesOf, sickNow, assignRoute, unassignRoute, promoteTargets, promote, demoteTargets, demote } from '../sim.js';
import { S, el, btn, money, pct, me, kv, seg, cityName, monthName, country } from '../ui.js';

export const STATE = { new: 'Ny i jobbet', top: 'Mycket bra', good: 'Bra', weak: 'Svag', comfy: 'Har blivit bekväm', unhappy: 'Missnöjd' };
const STATE_CLS = { new: 'mid', top: 'good', good: 'good', weak: 'low', comfy: 'mid', unhappy: 'low' };
export const ROLE = { adm: 'Administrativ chef', hub: 'Hubbchef', line: 'Linjechef', fleet: 'Flottchef' };
export const STRAT = { bal: 'Balans: turer och pris mot ungefär 80 % beläggning.', agg: 'Aggressiv: under konkurrenternas pris och minst lika täta turer. Vinner resenärer, kostar marginal.', prof: 'Vinst: högre pris när planen är fulla och färre, fullare turer.' };
const STRAT_SEG = [['bal', 'Balans'], ['agg', 'Aggressiv'], ['prof', 'Vinst']];
export const stars = (v) => '★'.repeat(Math.round(v)) + '☆'.repeat(5 - Math.round(v));
const routeName = (r) => cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city);
export function placeOf(P, p) {
  if (p.role === 'hub' || p.role === 'adm' || p.role === 'fleet') return cityName(W.airports[p.at].city);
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
// Order till hubbchefen: se över linjerna nu, anställa linjechefer, strategi för navets linjechefer.
// Order till den administrativa chefen: koll på hubbcheferna (och flottan), anställa, byta ut och hålla kvar.
export function admOrders(g, P) {
  const hubs = hubsOf(P), ac = admChief(P);
  const rows = hubs.map((ap) => { const h = hubChief(P, ap); return h ? staffRow(g, P, h) : el('li', { class: 'row' }, el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(W.airports[ap].city) }), el('small', { class: 'neg', text: 'Ingen hubbchef' }))); });
  return el('div', { class: 'keep orders' },
    el('h3', { class: 'sub-h', text: ac ? 'Order till den administrativa chefen' : 'Order till administrationen' }),
    el('div', { class: 'btn-row' }, btn('Se över hubbcheferna och flottan nu', 'aord', { class: 'btn' })),
    el('h3', { class: 'sub-h', text: 'Hubbcheferna' }),
    el('ul', { class: 'rows' }, rows),
    seg('admlead', [['me', 'Jag sköter dem'], ['adm', 'Administrationen sköter dem']], P.admLead ? 'adm' : 'me'),
    el('p', { class: 'muted', text: P.admLead ? 'Administrationen byter ut hubbchefer som blivit svaga, bekväma eller missnöjda och höjer lönen för bra hubbchefer innan de lockas bort. Ju bättre administrativ chef, desto oftare och bättre.' : 'Du sköter hubbcheferna själv. Administrationen ger råd om vem som bör bytas ut eller få högre lön.' }),
    el('h3', { class: 'sub-h', text: 'Anställ hubbchefer automatiskt' }),
    seg('admauto', [['on', 'Alltid'], ['off', 'Bara när jag ber om det']], P.autoHub ? 'on' : 'off'),
    el('p', { class: 'muted', text: P.autoHub ? 'Administrationen anställer en hubbchef i månaden till nav som saknar. Den administrativa chefen väljer, och en svag chef väljer ibland fel.' : 'Administrationen föreslår men anställer bara när du ber om det.' }));
}
// Flottchefen: sköter beställningar, rotation, försäljning, leasing och lån helt; inställningarna här.
export function fleetOrders(g, P) {
  const f = flSet(P), coming = P.fleet.filter((p) => p.del > g.m).length, rep = P.fleet.filter((p) => p.rep).length;
  return el('div', { class: 'keep orders' },
    el('h3', { class: 'sub-h', text: 'Order till flottchefen' }),
    seg('flask', [['auto', 'Sköter flottan'], ['ask', 'Frågar först']], f.ask ? 'ask' : 'auto'),
    el('p', { class: 'muted', text: f.ask ? 'Flottchefen föreslår vilka plan som ska ersättas och beställas. Säger du ja beställs planet, byts in när det kommer och det gamla säljs.' : 'Flottchefen beställer ersättare för gamla plan och fler plan till fulla linjer, sätter in dem när de kommer, säljer de gamla (lånet löses), lämnar tillbaka eller köper ut leasade plan och håller reservplan. Lås ett plan under Flotta om hen inte får röra det.' }),
    el('p', { class: 'muted', text: 'Betala nya plan med' }), seg('flpay', [['lease', 'Leasing'], ['loan', 'Lån'], ['cash', 'Kontant']], f.pay),
    el('p', { class: 'muted', text: 'Ersätt plan som är' }), seg('flage', [['18', '18 år'], ['22', '22 år'], ['26', '26 år']], String(f.age)),
    el('p', { class: 'muted', text: 'Kassareserv som alltid ska finnas kvar' }), seg('flres', [['0', 'Ingen'], ['1', '1 mån'], ['3', '3 mån'], ['6', '6 mån'], ['12', '12 mån']], String(f.res)),
    el('div', { class: 'est' }, kv('Beställda plan', String(coming)), kv('Varav ersättare', String(rep))));
}
export function orders(g, P, h, nLines) {
  const toHire = hubOrderHire(g, P, h);
  return el('div', { class: 'keep orders', 'data-hub': h.id },
    el('h3', { class: 'sub-h', text: 'Order till hubbchefen' }),
    el('p', { class: 'muted', text: 'Anställ linjechefer automatiskt' }),
    seg('hauto', [['on', 'Alltid'], ['off', 'Bara när jag ber om det']], h.ah ? 'on' : 'off'),
    el('p', { class: 'muted', text: h.ah ? 'Hubbchefen anställer en linjechef i månaden till navets linjer som saknar, utom linjer du sköter själv. Lönerna kostar.' : 'Hubbchefen föreslår men anställer bara när du ber om det.' }),
    el('div', { class: 'btn-row' }, btn('Se över linjerna nu', 'hord', { class: 'btn', 'data-id': h.id, 'data-w': 'review' }),
      toHire.length ? btn('Anställ linjechefer', 'hordhire', { class: 'btn', 'data-id': h.id }) : null),
    el('div', { class: 'btn-row' }, btn('Föreslå nya linjer', 'hideas', { class: 'btn', 'data-id': h.id })),
    el('p', { class: 'muted', text: 'Hubbchefen föreslår tre nya linjer med plan, kalkyl och linjechef. Du väljer leasing, lån eller kontant, och hubbchefen sätter upp linjen.' }),
    nLines && P.routes.some((r) => routeHub(P, r) === h.at && !lineChief(P, r.id) && !r.manual) ? el('div', { class: 'btn-row' }, btn('Fördela linjer utan linjechef', 'hord', { class: 'btn', 'data-id': h.id, 'data-w': 'spread' })) : null,
    el('p', { class: 'muted', text: 'Ersätt svaga linjechefer efter' }),
    seg('hwl', [['0', 'Aldrig'], ['1', '1 varning'], ['2', '2 varningar'], ['3', '3 varningar']], String(h.wl || 0)),
    el('p', { class: 'muted', text: h.wl ? 'Hubbchefen håller koll på linjecheferna: den som är svag, bekväm eller missnöjd får en varning (högst varje halvår) och ersätts efter valt antal.' : 'Hubbchefen varnar och ersätter inte linjechefer själv.' }),
    el('p', { class: 'muted', text: 'Fördela linjer utan linjechef automatiskt' }),
    seg('hsp', [['0', 'Nej'], ['2', 'Högst 2 per chef'], ['3', 'Högst 3'], ['4', 'Högst 4']], String(h.sp || 0)),
    nLines ? el('p', { class: 'muted', text: 'Strategi för navets linjechefer' }) : null,
    nLines ? seg('hstrat_all', [['bal', 'Balans'], ['agg', 'Aggressiv'], ['prof', 'Vinst']], h.hs || '') : null,
    el('p', { class: 'muted', text: h.lead ? 'Hubbchefen styr linjecheferna.' : 'Du styr linjecheferna. Hubbchefen ger råd.' }));
}
// Linjechefens linjer och belastning: lägga till och ta bort linjer. Fler än två linjer sliter (humör, sjukskrivning, uppsägning).
function lineLoad(g, P, p) {
  const mine = routesOf(p).map((id) => P.routes.find((r) => r.id === id)).filter(Boolean), n = mine.length;
  const hub = routeHub(P, mine[0]), free = P.routes.filter((r) => routeHub(P, r) === hub && !lineChief(P, r.id) && !r.manual).slice(0, 6);
  return el('div', {}, el('h3', { class: 'sub-h', text: 'Linjer' }),
    el('div', { class: 'est' }, kv('Belastning', n === 1 ? '1 linje' : n + ' linjer', n > 3 ? 'neg' : ''), sickNow(g, p) ? kv('Sjukskriven till', monthName(p.sick), 'neg') : null),
    el('ul', { class: 'rows' }, mine.map((r, i) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: r.st ? pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) : r.freq + ' turer/v' })),
      i ? btn('Ta bort', 'sxdel', { class: 'link', 'data-id': p.id, 'data-r': r.id }) : null)))),
    free.length && n < 6 ? el('p', { class: 'muted', text: 'Ge hen fler linjer från navet:' }) : null,
    free.length && n < 6 ? el('ul', { class: 'rows' }, free.map((r) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: routeName(r) }), el('small', { text: r.st ? pct(r.st.load) + ' fullt · ' + money(r.st.profit, { sign: true }) : r.freq + ' turer/v' })),
      btn('Lägg till', 'sxadd', { class: 'link', 'data-id': p.id, 'data-r': r.id }))))) : null,
    el('p', { class: 'muted', text: 'Fler linjer sparar löner men hen hinner mindre på varje linje. Med fler än två linjer sjunker humöret, risken för sjukskrivning ökar och till slut kan hen säga upp sig.' }));
}
const payText = (v) => { const t = 'ny lön ' + money(v) + '/mån'; return t; };
const PROMO = { line: 'Till linjen', hub: 'Hubbchef i', adm: 'Administrativ chef' };
// Befordra till en större linje, till hubbchef, till ett större nav eller till administrativ chef (lediga platser).
function promoBox(g, P, p) {
  const ts = promoteTargets(g, P, p);
  if (!ts.length) return null;
  const name = (t) => el('b', {}, el('span', { text: t.role === 'adm' ? PROMO.adm : PROMO[t.role] }), t.role === 'adm' ? null : el('span', { 'data-no-tr': '', text: ' ' }), t.role === 'adm' ? null : el('span', { 'data-no-tr': '', text: t.role === 'hub' ? cityName(W.airports[t.at].city) : routeName(P.routes.find((r) => r.id === t.at)) }));
  return el('div', {}, el('h3', { class: 'sub-h', text: 'Befordra' }),
    el('ul', { class: 'rows' }, ts.map((t) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, name(t), el('small', { text: payText(t.sal) })),
      btn('Befordra', 'spromo', { class: 'link', 'data-id': p.id, 'data-role': t.role, 'data-at': String(t.at) }))))),
    el('p', { class: 'muted', text: 'En befordran höjer humöret och självförtroendet, och hen kommer snabbare in i jobbet än en nyanställd. Den gamla platsen blir ledig.' }));
}
// Flytta ner den som missköter sig eller inte orkar: administrativ chef till hubbchef, hubbchef till linjechef.
const DEMO = { hub: 'Hubbchef i', line: 'Linjechef för' };
function demoteBox(g, P, p) {
  const ts = demoteTargets(g, P, p);
  if (!ts.length) return null;
  const place = (t) => (t.role === 'hub' ? cityName(W.airports[t.at].city) : routeName(P.routes.find((r) => r.id === t.at)));
  return el('div', {}, el('h3', { class: 'sub-h', text: 'Flytta ner' }),
    el('ul', { class: 'rows' }, ts.map((t) => el('li', {}, el('div', { class: 'row static' },
      el('span', { class: 'row-main' }, el('b', {}, el('span', { text: DEMO[t.role] }), el('span', { 'data-no-tr': '', text: ' ' + place(t) })), el('small', { text: payText(t.sal) })),
      btn('Flytta ner', 'sdemote', { class: 'link', 'data-id': p.id, 'data-role': t.role, 'data-at': String(t.at) }))))),
    el('p', { class: 'muted', text: 'Lönen sänks till marknadslönen för det nya jobbet. Humöret och självförtroendet sjunker, och den som redan är missnöjd kan säga upp sig. Den gamla platsen blir ledig.' }));
}
// Linjer: vem som sköter linjen.
export function routeStaff(g, P, r) {
  const lc = lineChief(P, r.id), h = hubChief(P, routeHub(P, r)), y = yearOf(g.m);
  const out = [el('h3', { class: 'sub-h', text: 'Vem sköter linjen' })];
  if (lc) {
    out.push(el('ul', { class: 'rows' }, staffRow(g, P, lc)), seg('sstrat', STRAT_SEG, r.mgr || 'bal'), el('p', { class: 'muted', text: STRAT[r.mgr || 'bal'] }));
    return out;
  }
  if (!h) return [...out, el('p', { class: 'muted', text: 'Du sköter linjen själv. Navet har ingen hubbchef; anställ en under Personal, så kan hen bevaka linjerna och du kan anställa linjechefer.' })];
  out.push(seg('rself', [['me', 'Jag själv'], ['team', 'Hubbchefen bevakar']], r.manual ? 'me' : 'team'),
    el('p', {}, el('span', { text: r.manual ? 'Du sköter linjen. Hubbchefen rör den inte.' : 'Hubbchefen bevakar linjen och gör små ändringar när hen hinner: ' }), r.manual ? null : el('b', { 'data-no-tr': '', text: h.n })),
    el('div', { class: 'est' }, kv('En linjechef kostar ungefär', money(marketPay('line', 3, W.airports[r.a].cc, y)) + '/mån')),
    el('div', { class: 'btn-row' }, btn('Anställ linjechef', 'hire', { class: 'btn', 'data-role': 'line', 'data-at': r.id })));
  return out;
}
// Kortet om en chef: läge, kompetens, humör, lön; beröm, varna, byt ut eller sparka.
function staffSheet(sh) {
  const g = S.g, P = me(), p = (P.staff || []).find((x) => x.id === sh.id), y = yearOf(g.m);
  if (!p) return [el('p', { text: 'Personen arbetar inte här längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const mkt = marketPay(p.role, p.sk, p.cc, y), r = p.role === 'line' && P.routes.find((x) => x.id === p.at), praised = p.pr != null && g.m - p.pr < 6;
  const sub = el('p', { class: 'muted' }, el('span', { text: ROLE[p.role] }), el('span', { 'data-no-tr': '', text: ' · ' + placeOf(P, p) }));
  return [el('h2', { class: 'sheet-title', 'data-no-tr': '', text: p.n }), sub,
    el('div', { class: 'est' }, kv('Läge', STATE[staffState(g, P, p)]), kv('Ålder', ageOf(p, y) + ' år'), kv('Från', country(p.cc)),
      kv('Kompetens', stars(p.sk)), growText(p) ? kv('Utveckling', growText(p)) : null, kv('Hur bra just nu', pct(staffQ(g, P, p))),
      kv('Humör', pct(p.mor / 100)), kv('Självförtroende', pct((p.cf ?? 50) / 100)), kv('Anställd sedan', monthName(p.hm)), p.w ? kv('Varningar', String(p.w), 'neg') : null,
      kv('Lön per månad', money(p.sal)), kv('Marknadslön', money(mkt), p.sal < mkt * 0.95 ? 'neg' : '')),
    p.sal < mkt * 0.95 ? el('p', { class: 'muted', text: 'Under marknadslön: konkurrenter kan försöka locka hen.' }) : null,
    p.role === 'hub' ? orders(g, P, p, (P.staff || []).filter((x) => x.role === 'line' && (() => { const z = P.routes.find((q) => q.id === x.at); return z && routeHub(P, z) === p.at; })()).length) : null,
    r ? el('h3', { class: 'sub-h', text: 'Order till linjechefen' }) : null,
    r ? el('div', { class: 'btn-row' }, btn('Se över linjen nu', 'lord', { class: 'btn', 'data-id': p.id })) : null,
    r ? el('p', { class: 'muted', text: 'Pris mot konkurrenterna' }) : null,
    r ? seg('scomp', [['off', 'Fritt'], ['-15', '−15 %'], ['-5', '−5 %'], ['0', 'Lika'], ['5', '+5 %'], ['15', '+15 %']], r.cr == null ? 'off' : String(r.cr)) : null,
    p.role === 'line' ? lineLoad(g, P, p) : null,
    p.role === 'adm' ? admOrders(g, P) : null,
    p.role === 'fleet' ? fleetOrders(g, P) : null,
    promoBox(g, P, p),
    demoteBox(g, P, p),
    p.role === 'adm' || p.role === 'fleet' ? null : el('h3', { class: 'sub-h', text: 'Ändringar på linjerna' }), p.role === 'adm' || p.role === 'fleet' ? null : seg('sauto', [['auto', 'Sköter själv'], ['ask', 'Frågar först']], p.ask ? 'ask' : 'auto'),
    p.role === 'adm' || p.role === 'fleet' ? null : el('p', { class: 'muted', text: 'En erfaren chef kan du lita på. En ny chef gör ibland misstag; låt hen fråga först, eller låt hen lära sig. När du går på chefens förslag växer självförtroendet, och då blir hen bättre.' }),
    p.role === 'hub' ? el('h3', { class: 'sub-h', text: 'Linjecheferna' }) : null,
    p.role === 'hub' ? seg('slead', [['me', 'Jag styr dem'], ['hub', 'Hubbchefen styr dem']], p.lead ? 'hub' : 'me') : null,
    p.role === 'hub' ? el('p', { class: 'muted', text: p.lead ? 'Hubbchefen väljer strategi för navets linjer varje kvartal, anställer linjechefer där linjen bär lönen, låter linjecheferna göra sina ändringar, tar deras frågor och byter ut eller höjer lönen för dem. Ju bättre hubbchef, desto bättre beslut.' : 'Du väljer strategi, godkänner och sköter linjecheferna själv. Hubbchefen ger råd.' }) : null,
    r ? el('h3', { class: 'sub-h', text: 'Strategi' }) : null, r ? seg('sstrat', STRAT_SEG, r.mgr || 'bal') : null, r ? el('p', { class: 'muted', text: STRAT[r.mgr || 'bal'] }) : null,
    el('p', { class: 'muted', text: 'Beröm höjer humöret (högst var sjätte månad). En varning sänker humöret men bryter bekvämligheten; tre varningar och dåligt humör och hen säger upp sig. Att sparka kostar tre månadslöner.' }),
    el('div', { class: 'btn-row' }, btn('Beröm', 'spraise', { class: 'btn', 'data-id': p.id, ...(praised ? { disabled: '' } : {}) }), btn('Varna', 'swarn', { class: 'btn', 'data-id': p.id })),
    el('div', { class: 'btn-row' }, btn('Byt ut', 'hire', { class: 'btn', 'data-role': p.role, 'data-at': p.at }), btn('Sparka', 'sfire', { class: 'btn danger', 'data-id': p.id })),
    el('div', { class: 'dlg-actions' }, btn('Stäng', 'close', { class: 'btn' }))];
}
// Anställa: fem kandidater med olika ålder, kompetens och lön.
function hireSheet(sh) {
  const g = S.g, P = me(), y = yearOf(g.m);
  const okAt = sh.role === 'adm' || sh.role === 'fleet' ? sh.at === P.home : sh.role === 'hub' ? hubsOf(P).includes(sh.at) : P.routes.some((r) => r.id === sh.at);
  if (!okAt) return [el('p', { text: 'Platsen finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const cs = candidates(g, P, sh.role, sh.at), old = sh.role === 'adm' ? admChief(P) : sh.role === 'fleet' ? fleetChief(P) : sh.role === 'hub' ? hubChief(P, sh.at) : lineChief(P, sh.at);
  const place = sh.role === 'adm' || sh.role === 'fleet' ? P.name + ' · ' + W.airports[sh.at].name : sh.role === 'hub' ? W.airports[sh.at].name : routeName(P.routes.find((r) => r.id === sh.at));
  sh.strat = sh.strat || 'bal';
  return [el('h2', { class: 'sheet-title', text: sh.role === 'adm' ? 'Anställ administrativ chef' : sh.role === 'fleet' ? 'Anställ flottchef' : sh.role === 'hub' ? 'Anställ hubbchef' : 'Anställ linjechef' }), el('p', { class: 'muted', 'data-no-tr': '', text: place }),
    el('p', { class: 'muted', text: 'Yngre är billigare och utvecklas längre, men ger sämre resultat i början och vill ha mer i lön oftare. Äldre kan mer direkt men kostar mer. Rekryteringen kostar en månadslön.' }),
    old ? el('p', { class: 'neg' }, el('span', { text: 'Ersätter ' }), el('b', { 'data-no-tr': '', text: old.n }), el('span', { text: sevText(old) })) : null,
    sh.role === 'line' ? el('h3', { class: 'sub-h', text: 'Strategi' }) : null, sh.role === 'line' ? seg('hstrat', STRAT_SEG, sh.strat) : null,
    el('ul', { class: 'cands' }, cs.map((c, i) => {
      const d = Math.round((c.sal / marketPay(sh.role, c.sk, c.cc, y) - 1) * 100), gr = growText(c);
      return el('li', { class: 'cand' }, el('div', { class: 'cand-head' }, el('b', { 'data-no-tr': '', text: c.n }), el('span', { class: 'stars', 'data-no-tr': '', 'aria-label': 'Kompetens ' + Math.round(c.sk) + ' av 5', text: stars(c.sk) })),
        el('small', { text: ageOf(c, y) + ' år · ' + (c.f ? 'kvinna' : 'man') + ' · ' + country(c.cc) }),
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
    el('p', { class: 'muted', text: p.role === 'adm' ? 'Utan administrativ chef ger administrationen färre råd och kostar lite mer.' : p.role === 'fleet' ? 'Utan flottchef sköter du flottan själv.' : p.role === 'hub' ? 'Navets linjechefer blir lite sämre utan en hubbchef, och ingen bevakar linjerna utan linjechef.' : 'Linjen sköts av hubbchefen eller dig tills du anställer en ny linjechef.' }),
    el('div', { class: 'dlg-actions' }, btn('Sparka', 'sfireok', { class: 'btn danger', 'data-id': p.id }), btn('Avbryt', 'close', { class: 'btn' }))];
}
// Locka en konkurrents hubbchef: bud (påslag på lönen) och vilket nav hen ska leda.
const PLUS = [['0.1', '+10 %'], ['0.25', '+25 %'], ['0.5', '+50 %']];
function lureSheet(sh) {
  const g = S.g, P = me(), a = g.al[sh.id], y = yearOf(g.m);
  if (!a || a.dead) return [el('p', { text: 'Bolaget finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const p = rivalChief(g, a), hs = hubsOf(P);
  sh.plus = sh.plus || '0.25'; sh.ap = hs.includes(sh.ap) ? sh.ap : hs.find((h) => !hubChief(P, h)) || hs[0];
  const plus = +sh.plus, old = hubChief(P, sh.ap);
  return [el('h2', { class: 'sheet-title', text: 'Locka över deras hubbchef' }), el('p', { class: 'muted', 'data-no-tr': '', text: a.name }),
    el('div', { class: 'est' }, kv('Namn', p.n), kv('Ålder', ageOf(p, y) + ' år'), kv('Kompetens', stars(p.sk)), kv('Lön hos dem', money(p.sal)), kv('Ny lön hos er', money(p.sal * (1 + plus)))),
    el('h3', { class: 'sub-h', text: 'Bud' }), seg('lplus', PLUS, sh.plus),
    hs.length > 1 ? el('h3', { class: 'sub-h', text: 'Leder navet' }) : null, hs.length > 1 ? seg('lap', hs.map((h) => [h, W.airports[h].name]), sh.ap) : null,
    old ? el('p', { class: 'neg' }, el('span', { text: 'Ersätter ' }), el('b', { 'data-no-tr': '', text: old.n }), el('span', { text: sevText(old) })) : null,
    el('div', { class: 'est' }, kv('Chans att hen kommer', pct(lureChance(g, P, a, p, plus)))),
    el('p', { class: 'muted', text: 'Relationen till bolaget blir sämre vare sig hen kommer eller inte. Ett högre bud ökar chansen.' }),
    el('div', { class: 'dlg-actions' }, btn('Lägg budet', 'lureok', { class: 'btn primary', 'data-id': a.id }), btn('Stäng', 'close', { class: 'btn' }))];
}
export const SHEETS = { staff: staffSheet, hire: hireSheet, firestaffq: fireQ, lure: lureSheet };
// Lagret där handlingen sker: sheet2 om det är öppet, annars sheet.
const top = () => S.sheet2 || S.sheet;
const routeOfSheet = () => { const sh = top(), P = me(); if (!sh) return null; if (sh.kind === 'route') return P.routes.find((r) => r.id === sh.id); if (sh.kind === 'staff') { const p = (P.staff || []).find((x) => x.id === sh.id); return p && p.role === 'line' ? P.routes.find((r) => r.id === p.at) : null; } return null; };
export const ACTS = {
  seg_hauto: (t, c) => { const w = t.closest('[data-hub]'), p = w && (me().staff || []).find((x) => x.id === w.dataset.hub); if (!p) return; if (t.dataset.v === 'on') p.ah = true; else delete p.ah; c.persist(); c.render(); },
  aord: (t, c) => { const n = admOrder(S.g, me(), 'review'); c.persist(); c.render(); c.toast(n ? n + ' nya råd från administrationen' : 'Inget nytt att föreslå just nu'); },
  seg_flask: (t, c) => { const P = me(); P.fl = { ...(P.fl || {}) }; if (t.dataset.v === 'ask') P.fl.ask = true; else delete P.fl.ask; c.persist(); c.render(); },
  seg_flpay: (t, c) => { const P = me(); P.fl = { ...(P.fl || {}), pay: t.dataset.v }; c.persist(); c.render(); },
  seg_flage: (t, c) => { const P = me(); P.fl = { ...(P.fl || {}), age: +t.dataset.v }; c.persist(); c.render(); },
  seg_flres: (t, c) => { const P = me(); P.fl = { ...(P.fl || {}), res: +t.dataset.v }; c.persist(); c.render(); },
  seg_hwl: (t, c) => { const w = t.closest('[data-hub]'), h = w && (me().staff || []).find((p) => p.id === w.dataset.hub); if (!h) return; if (+t.dataset.v) h.wl = +t.dataset.v; else delete h.wl; c.persist(); c.render(); },
  seg_hsp: (t, c) => { const w = t.closest('[data-hub]'), h = w && (me().staff || []).find((p) => p.id === w.dataset.hub); if (!h) return; if (+t.dataset.v) { h.sp = +t.dataset.v; hubOrder(S.g, me(), h.id, 'spread', h.sp); } else delete h.sp; c.persist(); c.render(); },
  seg_admlead: (t, c) => { const P = me(); if (t.dataset.v === 'adm') P.admLead = true; else delete P.admLead; c.persist(); c.render(); },
  seg_admauto: (t, c) => { const P = me(); if (t.dataset.v === 'on') P.autoHub = true; else delete P.autoHub; c.persist(); c.render(); },
  sdemote: (t, c) => { const r = demote(S.g, me(), t.dataset.id, t.dataset.role, t.dataset.at); if (!r) return; if (r === 'quit') { S.sheet2 = null; S.sheet = null; } c.persist(); c.render(); c.toast(r === 'quit' ? 'Chefen sa upp sig' : 'Flyttad ner'); },
  sxadd: (t, c) => { if (assignRoute(S.g, me(), t.dataset.id, +t.dataset.r || t.dataset.r)) { c.persist(); c.render(); } },
  sxdel: (t, c) => { if (unassignRoute(S.g, me(), t.dataset.id, +t.dataset.r || t.dataset.r)) { c.persist(); c.render(); } },
  spromo: (t, c) => { const at = t.dataset.role === 'line' ? (+t.dataset.at || t.dataset.at) : t.dataset.at; if (promote(S.g, me(), t.dataset.id, t.dataset.role, at)) { c.persist(); c.render(); c.toast('Befordrad'); } },
  staff: (t, c) => { const o = { kind: 'staff', id: t.dataset.id }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  hire: (t, c) => { const o = { kind: 'hire', role: t.dataset.role, at: t.dataset.at }; if (S.sheet) S.sheet2 = o; else S.sheet = o; c.render(); },
  seg_hstrat: (t, c) => { top().strat = t.dataset.v; c.render(); },
  hireok: (t, c) => {
    const sh = top(), cand = candidates(S.g, me(), sh.role, sh.at)[+t.dataset.i];
    const p = cand && hireStaff(S.g, me(), cand, sh.strat);
    if (!p) return;
    if (S.sheet2 === sh) S.sheet2 = null; else S.sheet = null;
    if (S.sheet && S.sheet.kind === 'staff' && !(me().staff || []).some((x) => x.id === S.sheet.id)) S.sheet = { kind: 'staff', id: p.id };
    c.persist(); c.render(); c.toast(p.role === 'adm' ? 'Ny administrativ chef anställd' : p.role === 'fleet' ? 'Ny flottchef anställd' : p.role === 'hub' ? 'Ny hubbchef anställd' : 'Ny linjechef anställd');
  },
  seg_sstrat: (t, c) => { const r = routeOfSheet(); if (r && MGR.includes(t.dataset.v)) { r.mgr = t.dataset.v; c.persist(); c.render(); } },
  seg_rself: (t, c) => { const r = routeOfSheet(); if (!r) return; if (t.dataset.v === 'me') r.manual = 1; else delete r.manual; c.persist(); c.render(); },
  spraise: (t, c) => { if (praiseStaff(S.g, me(), t.dataset.id)) { c.persist(); c.render(); c.toast('Berömd'); } },
  swarn: (t, c) => { if (warnStaff(S.g, me(), t.dataset.id)) { c.persist(); c.render(); c.toast('Varnad'); } },
  sfire: (t, c) => { S.sheet2 = { kind: 'firestaffq', id: t.dataset.id }; c.render(); },
  sfireok: (t, c) => { fireStaff(S.g, me(), t.dataset.id); S.sheet2 = null; if (S.sheet && S.sheet.kind === 'staff') S.sheet = null; c.persist(); c.render(); c.toast('Sparkad'); },
  seg_askmode: (t, c) => { const P = me(), ask = t.dataset.v === 'ask'; if (ask) P.ask = true; else { delete P.ask; S.g.props = []; } for (const p of P.staff || []) { if (ask) p.ask = true; else delete p.ask; } c.persist(); c.render(); },
  seg_slead: (t, c) => { const p = (me().staff || []).find((x) => x.id === top().id); if (!p) return; if (t.dataset.v === 'hub') p.lead = true; else delete p.lead; c.persist(); c.render(); },
  seg_sauto: (t, c) => { const sh = top(), p = (me().staff || []).find((x) => x.id === sh.id); if (!p) return; if (t.dataset.v === 'ask') p.ask = true; else { delete p.ask; S.g.props = (S.g.props || []).filter((x) => x.by !== p.id); } c.persist(); c.render(); },
  lure: (t, c) => { S.sheet2 = { kind: 'lure', id: t.dataset.id }; c.render(); },
  seg_lplus: (t, c) => { top().plus = t.dataset.v; c.render(); },
  seg_lap: (t, c) => { top().ap = t.dataset.v; c.render(); },
  lureok: (t, c) => {
    const sh = top(), res = lureStaff(S.g, me(), t.dataset.id, +sh.plus, sh.ap);
    if (!res) return;
    S.sheet2 = null; c.persist(); c.render(); c.toast(res === 'yes' ? 'Hen tackar ja och börjar hos er' : 'Hen tackar nej och stannar');
  },
};
