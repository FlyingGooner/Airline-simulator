// views/routes.js – fliken Linjer: dina linjer med resultat, och linjens lager (priser, turer, plan, konkurrenter, kampanj, lägg ned).
import { hubChief, W, yearOf, distKm, marketInfo, routeMaxFreq, closeRoute, refFare, classMult, flyOk, campaign, seatsOf, hubsOf, offSeason, SEASONS, monthOf, diagnose, bestFreq, lineChief, targetOf, moreGain, allocPlane, allocOk, bestType, typeAvail, leaseFee, orderFor, autoCabin } from '../sim.js';
import { S, el, btn, card, money, fare, int, pct, me, cityName, typeName, kv, seg, slider, country, sfold } from '../ui.js';
import { rivalTable, priceText } from './hub.js';
import { routeStaff } from './staff.js';

export function render() {
  const P = me(), hs = hubsOf(P), cur = hs.includes(S.hub) ? S.hub : P.home, all = S.rhub === 'all' && hs.length > 1;
  // med flera nav: välj vilket nav du arbetar i (filtrerar linjerna och byter bakgrund), eller alla
  const rs = P.routes.filter((r) => all || hs.length < 2 || r.a === cur || r.b === cur).sort((a, b) => (b.st ? b.st.load : -1) - (a.st ? a.st.load : -1) || (b.st ? b.st.profit : 0) - (a.st ? a.st.profit : 0));   // beläggning, fullast först (användaren 2026-12-20); nya och vilande sist
  const tot = rs.reduce((s, r) => s + (r.st ? r.st.profit : 0), 0), pax = rs.reduce((s, r) => s + (r.st ? r.st.pax : 0), 0);
  const out = [el('h1', { class: 'title', text: 'Linjer' })];
  // många nav (användaren 2026-12-22): en rullista i stället för knappar som inte får plats
  if (hs.length > 3) out.push(el('label', { class: 'field' }, el('span', { text: 'Nav' }), el('select', { 'data-on': 'rhubsel', 'aria-label': 'Nav' },
    [...hs.map((h) => [h, cityName(W.airports[h].city) + ' · ' + W.airports[h].name]), ['all', 'Alla nav']].map(([v, l]) => el('option', { value: v, 'data-no-tr': v === 'all' ? null : '', selected: v === (all ? 'all' : cur) ? true : null, text: l })))));
  else if (hs.length > 1) out.push(seg('rhub', [...hs.map((h) => [h, W.airports[h].name]), ['all', 'Alla']], all ? 'all' : cur));
  // nya linjer från navet direkt härifrån (användaren 2026-12-22): hubbchefens förslag, upp till 15 på en gång
  const hc = !all && hubChief(P, cur);
  out.push(el('div', { class: 'btn-row' }, hc ? btn('Nya linjer från navet', 'hideas', { class: 'btn primary', 'data-id': hc.id }) : null, btn('Bygg nytt nav', 'hubpick', { class: 'btn' })));
  if (!all && !hc) out.push(el('p', { class: 'muted', text: 'Navet har ingen hubbchef: anställ en under Personal för att få förslag.' }));
  if (!rs.length && P.routes.length) return [...out, card('g-empty', el('p', { text: 'Inga linjer från det här navet än.' }), btn('Till Karta', 'gomap', { class: 'btn primary' }))];
  if (!rs.length) return [...out, card('g-empty', el('p', { text: 'Du har inga linjer än.' }), el('p', { class: 'muted', text: 'Välj ett mål under Karta och öppna en linje med ett ledigt plan.' }), btn('Till Karta', 'gomap', { class: 'btn primary' }))];
  out.push(card('', el('div', { class: 'stats3' },
    el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: String(rs.length) }), el('span', { text: 'linjer' })),
    el('div', { class: 'stat' }, el('b', { class: 'stat-n', text: int(pax) }), el('span', { text: 'resenärer/mån' })),
    el('div', { class: 'stat' }, el('b', { class: 'stat-n ' + (tot >= 0 ? 'pos' : 'neg'), text: money(tot) }), el('span', { text: 'linjernas resultat' })))));
  // markera flera linjer och lägg ned dem på en gång (användaren 2026-12-22)
  const sel = S.rsel ? S.rsel.filter((id) => rs.some((r) => r.id === id)) : null;
  if (S.rsel) S.rsel = sel;
  if (sel) {
    const loss = rs.filter((r) => r.st && r.st.profit < 0), res = rs.filter((r) => sel.includes(r.id)).reduce((t, r) => t + (r.st ? r.st.profit : 0), 0);
    out.push(card('sel-sum', el('div', { class: 'sel-head' }, el('h2', { text: sel.length === 1 ? '1 linje markerad' : `${sel.length} linjer markerade` }),
      el('span', { class: 'sel-tools' }, btn('Klar', 'rselx', { class: 'btn small' }))),
      sel.length ? el('div', { class: 'est' }, kv('Deras resultat förra månaden', money(res, { sign: true }), res >= 0 ? 'pos' : 'neg')) : null,
      el('div', { class: 'btn-row' }, btn(sel.length === rs.length ? 'Avmarkera alla' : 'Markera alla', sel.length === rs.length ? 'rselnone' : 'rselall', { class: 'btn small' }),
        loss.length ? btn(`Förlustlinjer (${loss.length})`, 'rselloss', { class: 'btn small' }) : null),
      sel.length ? el('div', { class: 'btn-row' }, btn(sel.length === 1 ? 'Lägg ned 1 linje' : `Lägg ned ${sel.length} linjer`, 'rmcloseq', { class: 'btn danger' })) : null));
  } else if (rs.length > 1) out.push(el('div', { class: 'btn-row' }, btn('Markera flera', 'rselon', { class: 'btn small' })));
  out.push(card('', el('ul', { class: 'rows' }, rs.map((r) => {
    const st = r.st, promo = r.promo && r.promo.until > S.g.m;
    const pick = sel ? el('label', { class: 'sel-box' }, el('input', { type: 'checkbox', 'data-on': 'rsel', 'data-id': r.id, 'aria-label': 'Markera', checked: sel.includes(r.id) ? true : null })) : null;
    return el('li', { class: pick ? 'sel-row' : null }, pick, el('button', { type: 'button', class: 'row', 'data-act': sel ? 'rseltap' : 'route', 'data-id': r.id },
      el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: cityName(W.airports[r.a].city) + ' – ' + cityName(W.airports[r.b].city) }),
        el('small', { text: (st ? int(st.pax) + ' resenärer · ' : '') + r.freq + ' turer/v · ' + fare(r.p.E) + (promo ? ' · kampanj' : '') })),
      st ? el('span', { class: 'row-end' }, el('span', { class: 'load ' + loadCls(st.load), text: pct(st.load) }), el('span', { class: 'amt ' + (st.profit >= 0 ? 'pos' : 'neg'), text: money(st.profit, { sign: true }) }))
        : el('span', { class: 'muted', text: offSeason(r, monthOf(S.g.m)) ? 'vilar' : 'ny' })));
  }))));
  return out;
}

// Beläggningens färg i listan: röd under 50 %, orange under 70 %, grön upp till 95 %, blå när planen är fulla (höj pris eller turer).
export const loadCls = (L) => L < 0.5 ? 'low' : L < 0.7 ? 'mid' : L < 0.95 ? 'good' : 'full';
// Orsaker till låg beläggning (sim.js diagnose): rubrik, värde och vad man kan göra.
const LEVELS = ['minimal', 'låg', 'normal', 'hög', 'högsta'];
export const CAUSE = {
  new: ['Linjen är ny', (c) => c.v + ' mån', 'Resenärerna hittar den efter hand. Ett introduktionspris går snabbare.'],
  season: ['Lågsäsong', (c) => '−' + pct(-c.v), 'Efterfrågan är lägre den här tiden på året. En säsongslinje flyger bara när den är hög.'],
  cap: ['För många platser på sträckan', (c) => pct(c.v) + ' fyllt', 'Alla bolag tillsammans har mycket fler platser än resenärer. Färre turer eller ett mindre plan.'],
  price: ['Dyrare än konkurrenterna', (c) => '+' + pct(c.v), 'Sänk priset eller ge mer för pengarna med bättre service.'],
  freq: ['Konkurrenterna flyger oftare', (c) => c.v + ' turer/v', 'Affärsresenärer väljer täta avgångar. Fler turer kräver fler plan.'],
  aware: ['Låg kännedom', (c) => country(c.cc) + ' ' + pct(c.v), 'Få känner till bolaget där. En reklamkampanj under Bolaget höjer kännedomen.'],
  rep: ['Sämre rykte än konkurrenterna', (c) => '−' + c.v, 'Service, personal och underhåll höjer ryktet med tiden.'],
  service: ['Lägre service än konkurrenterna', (c) => LEVELS[c.v], 'Affärsresenärer väljer bättre service.'],
  plane: ['Planet är för stort för linjen', (c) => c.v + ' platser per tur', 'Ett mindre plan ger högre beläggning och lägre kostnad.'],
};
CAUSE.price.refText = 'Dyrt mot referenspriset';
function analysis(g, P, r) {
  // med linjechef sköter chefen turerna själv mot sitt mål (användaren 2026-12-20): ingen turanalys, bara målet och orsaker vid låg beläggning
  const lc = lineChief(P, r.id);
  const out = [el('h3', { class: 'sub-h', text: lc ? 'Linjechefens analys' : 'Vd:ns analys' })];
  if (lc) out.push(el('div', { class: 'est' }, kv('Lägsta beläggning (målet)', pct(targetOf(lc)))), el('p', { class: 'muted', text: 'Linjechefen väljer själv turerna och priset som ger mest vinst efter kostnader, med minst målet i beläggning.' }));
  if (lc && (!r.st || r.st.load >= 0.7)) return out;
  if (!lc && (P.inv.admin ?? 2) < 2) return [...out, el('p', { class: 'muted', text: 'Med huvudkontor Normal eller högre (under Personal) analyseras linjen: varför beläggningen är låg och hur många turer som passar.' })];
  if (!r.st) return [...out, el('p', { class: 'muted', text: 'Analysen kommer efter första månaden.' })];
  const bf = lc ? r.freq : bestFreq(g, P, r);
  if (!lc) out.push(el('div', { class: 'est' }, kv('Bästa turtäthet för 80 % beläggning', bf + ' turer/v'), bf !== r.freq ? null : kv('Nu', 'rätt antal turer', 'pos')));
  if (bf !== r.freq) out.push(el('div', { class: 'btn-row' }, btn('Använd ' + bf + ' turer/v', 'rbest', { class: 'btn', 'data-n': String(bf) })));
  if (r.st.load < 0.7) {
    const cs = diagnose(g, P, r).slice(0, (P.inv.admin ?? 2) >= 3 ? 3 : 2);
    out.push(el('p', { text: cs.length ? 'Därför är beläggningen låg:' : 'Ingen tydlig orsak till den låga beläggningen.' }));
    if (cs.length) out.push(el('ul', { class: 'causes' }, cs.map((c) => el('li', {}, el('div', { class: 'est' }, kv(c.ref ? CAUSE.price.refText : CAUSE[c.k][0], CAUSE[c.k][1](c))), el('small', { class: 'muted', text: CAUSE[c.k][2] })))));
  }
  return out;
}
// Konkurrenternas pris i en klass på sträckan (inte dina dotterbolag): snitt och lägsta.
function rivalPrices(g, P, r, c) {
  const xs = marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== P.id && x.al.owner !== P.id && x.r.p[c] > 0).map((x) => x.r.p[c]);
  if (!xs.length) return null;
  return { avg: xs.reduce((t, v) => t + v, 0) / xs.length, min: Math.min(...xs), n: xs.length };
}
function routeSheet(sh) {
  const g = S.g, P = me(), r = P.routes.find((x) => x.id === sh.id);
  if (!r) return [el('p', { text: 'Linjen finns inte längre.' }), btn('Stäng', 'close', { class: 'btn' })];
  const A = W.airports[r.a], B = W.airports[r.b], d = distKm(A, B), y = yearOf(g.m), ref = refFare(d, y), st = r.st;
  const planes = P.fleet.filter((p) => p.r === r.id), mx = routeMaxFreq(g, P, r);
  const cls = { E: planes.some((p) => p.cab.E), W: planes.some((p) => p.cab.W), B: planes.some((p) => p.cab.B), F: planes.some((p) => p.cab.F) };
  if (cls.W && !r.p.W) r.p.W = Math.round(r.p.E * classMult('W', d));
  const info = marketInfo(g, r.a, r.b);
  const idle = P.fleet.filter((p) => !p.r && !(p.del > g.m) && flyOk(W.types[p.t], A, B, y));
  const promo = r.promo && r.promo.until > g.m ? r.promo : null;
  const out = [
    el('h2', { class: 'sheet-title', 'data-no-tr': '', text: A.name + ' – ' + B.name }),
    el('p', { class: 'muted', text: int(d) + ' km · ' + (g.m > r.since ? 'öppnad för ' + (g.m - r.since) + ' mån sedan' : 'ny linje') }),
  ];
  if (st) out.push(el('div', { class: 'est' }, kv('Resenärer förra månaden', int(st.pax) + (st.paxC.B || st.paxC.F || st.paxC.W ? ' (' + int(st.paxC.B + st.paxC.F + (st.paxC.W || 0)) + ' i premium)' : '')), st.xfer ? kv('Varav bytesresenärer', int(st.xfer)) : null, kv('Beläggning', pct(st.load)),
    kv('Andel av sträckan', pct(st.share)), kv('Intäkter', money(st.rev)), kv('Kostnader', money(st.cost)), kv('Resultat', money(st.profit, { sign: true }), st.profit >= 0 ? 'pos' : 'neg')));
  else if (offSeason(r, monthOf(g.m))) out.push(el('p', { class: 'muted', text: 'Linjen vilar utanför säsongen. Planen hyrs ut som charter till andra under tiden.' }));
  else out.push(el('p', { class: 'muted', text: 'Resultatet kommer efter första månaden.' }));
  // Konkurrensmyndigheten: varning och lägsta pris
  if (r.floor && r.floor.until > g.m) out.push(el('div', { class: 'est' }, kv('Lägsta pris i ekonomi (konkurrensmyndigheten)', fare(r.floor.p), 'neg'), kv('Gäller till', monthLabel(r.floor.until))));
  else if (r.under >= 4) { const warn = 'Varning: ni säljer under kostnad med över 60 % av marknaden (' + r.under + ' mån). Efter 12 månader blir det böter.'; out.push(el('p', { class: 'neg', text: warn })); }
  const pr = [], stf = [], sea = [], pl = [], riv = [];
  // Priser
  pr.push(el('h3', { class: 'sub-h', text: 'Priser (enkel resa)' }));
  // ekonomi syns alltid; övriga klasser fälls ut (förenkling 2026-12-19)
  const more = ['W', 'B', 'F'].filter((c) => cls[c]);
  for (const c of ['E', 'W', 'B', 'F']) {
    if (!cls[c]) continue;
    if (c !== 'E' && !sh.cls) continue;
    const refC = ref * classMult(c, d), name = { E: 'Ekonomi', W: 'Premium ekonomi', B: 'Business', F: 'Första klass' }[c];
    pr.push(slider({ label: name + ' · referens ' + fare(refC), act: 'rprice', value: Math.round(r.p[c] / refC * 100), min: 40, max: 200, text: priceText(r.p[c], refC),
      marks: [[70, 'Lågt'], [100, 'Referens'], [130, 'Högt']], data: { c } }));
    const rp = rivalPrices(g, P, r, c);
    if (rp) { const dv = Math.round((r.p[c] / rp.avg - 1) * 100), line = 'Konkurrenterna i snitt ' + fare(rp.avg) + ' · du ' + (dv === 0 ? '±0' : (dv > 0 ? '+' : '−') + Math.abs(dv)) + ' %';
      pr.push(el('p', { class: 'rival-price ' + (dv > 10 ? 'neg' : dv < -10 ? 'pos' : 'muted'), text: line })); }
  }
  if (more.length) pr.push(el('div', { class: 'btn-row' }, btn(sh.cls ? 'Dölj övriga klasser' : `Övriga klasser (${more.length})`, 'rcls', { class: 'btn' })));
  pr.push(slider({ label: 'Turer per vecka (högst ' + mx + ' med planen)', act: 'rfreq', value: r.freq, min: 1, max: Math.max(1, mx), text: String(r.freq) }));
  stf.push(...routeStaff(g, P, r));
  if (lineChief(P, r.id)) pr.push(el('h3', { class: 'sub-h', text: 'Pris mot konkurrenterna' }),
    seg('scomp', [['off', 'Fritt'], ['-15', '−15 %'], ['-5', '−5 %'], ['0', 'Lika'], ['5', '+5 %'], ['15', '+15 %']], r.cr == null ? 'off' : String(r.cr)),
    el('p', { class: 'muted', text: rivalPrices(g, P, r, 'E') ? 'Linjechefen håller ekonomipriset så här mot konkurrenternas snittpris. Fritt: strategin bestämmer.' : 'Inga konkurrenter på sträckan just nu. Linjechefen följer strategin.' }));
  pr.push(...analysis(g, P, r));
  // Säsong (SPEC: Säsongslinjer): linjen går bara vissa månader, planen hyrs ut som charter resten av året
  const seaK = !r.sea ? 'all' : r.sea[0] === SEASONS.summer[0] && r.sea[1] === SEASONS.summer[1] ? 'summer' : 'winter';
  sea.push(el('h3', { class: 'sub-h', text: 'Säsong' }), seg('rsea', [['all', 'Hela året'], ['summer', 'Sommar'], ['winter', 'Vinter']], seaK),
    el('p', { class: 'muted', text: 'Sommar = maj–september, vinter = november–mars. Resten av året hyrs planen ut som charter.' }));
  // Plan
  pl.push(el('h3', { class: 'sub-h', text: 'Plan på linjen' }), el('ul', { class: 'rows' }, planes.map((p) => el('li', {}, el('div', { class: 'row static' },
    el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: typeName(p.t) }), el('small', { text: seatsOf(p.cab) + ' platser · ' + Math.round((g.m - p.built) / 12) + ' år' })),
    planes.length > 1 ? btn('Ta bort', 'rdetach', { class: 'link', 'data-id': p.id }) : null)))));
  // Leasa ett plan till direkt från linjen (användaren 2026-12-20): planet som ger mest vinst, eller samma typ som linjen har; Välj plan och betalning för annat
  const mg = moreGain(g, P, r)[0], same = planes.map((p) => W.types[p.t]).find((t) => typeAvail(t, y) && flyOk(t, A, B, y));
  const lt = mg ? W.types[mg.t] : same || bestType(d, A, B, y, planes.length ? seatsOf(planes[0].cab) : 150);
  pl.push(el('h3', { class: 'sub-h', text: 'Ett plan till' }));
  // lediga plan som klarar sträckan: sätts in direkt med fler turer (användaren 2026-12-20)
  if (idle.length) pl.push(el('p', { class: 'muted', text: 'Dina lediga plan som klarar sträckan:' }), el('ul', { class: 'rows' }, idle.slice(0, 8).map((p) => el('li', {}, el('div', { class: 'row static' },
    el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: typeName(p.t) }), el('small', { text: seatsOf(p.cab) + ' platser · ' + Math.round((g.m - p.built) / 12) + ' år' + (p.lease ? ' · leasat' : '') })),
    btn('Sätt in', 'rput', { class: 'btn small primary', 'data-id': p.id }))))), el('p', { class: 'muted', text: 'Eller leasa ett nytt:' }));
  if (lt) pl.push(el('div', { class: 'est' }, kv('Förslag', typeName(lt.id)), kv('Platser', int(lt.seats)), kv('Leasing', money(leaseFee(lt, 1, y)) + '/mån'),
    mg ? kv('Fler resenärer', '+' + int(mg.pax) + '/mån') : null, mg ? kv('Väntas ge', money(mg.gain, { sign: true }) + '/mån', 'pos') : null));
  pl.push(el('p', { class: 'muted', text: 'Planet sätts in på linjen direkt och turerna ökas.' }),
    el('div', { class: 'btn-row' }, lt ? btn('Leasa', 'rlease', { class: 'btn primary', 'data-r': r.id, 'data-t': lt.id }) : null, btn('Välj plan och betalning', 'buyfor', { class: 'btn', 'data-r': r.id })));
  // Konkurrenter
  riv.push(rivalTable(info.rivals, d));
  // Kampanj
  sea.push(el('h3', { class: 'sub-h', text: 'Introduktionspris' }));
  if (promo) sea.push(el('p', { text: '−' + promo.pct + ' % till ' + monthLabel(promo.until) }), btn('Avsluta kampanjen', 'rpromostop', { class: 'btn' }));
  else {
    sh.pct = sh.pct || 50; sh.mo = sh.mo || 12;
    sea.push(el('p', { class: 'muted', text: 'Rabatt på alla klasser. Fler provar dig och lojaliteten växer, men intäkten per resenär sjunker under tiden.' }),
      seg('ppct', [[20, '−20 %'], [35, '−35 %'], [50, '−50 %']].map(([v, l]) => [String(v), l]), String(sh.pct)),
      seg('pmo', [[3, '3 mån'], [6, '6 mån'], [12, '1 år']].map(([v, l]) => [String(v), l]), String(sh.mo)),
      btn('Starta kampanjen', 'rpromo', { class: 'btn' }));
  }
  // ordning (förenkling 2026-12-22): planen och vem som sköter linjen först; pris och turer fällda när en linjechef sköter dem
  const lcNow = lineChief(P, r.id), nRiv = info.rivals.filter((x) => x.al.id !== P.id).length;
  out.push(...pl, ...stf);
  if (lcNow) out.push(sfold('r-price', 'Pris och turer', pr, ['', fare(r.p.E) + ' · ' + r.freq + ' turer/v']));
  else out.push(...pr);
  out.push(sfold('r-sea', 'Säsong och kampanj', sea, ['', promo ? '−' + promo.pct + ' %' : { all: 'Hela året', summer: 'Sommar', winter: 'Vinter' }[seaK]]),
    sfold('r-riv', 'Bolag på sträckan', riv, ['', nRiv ? `${nRiv} konkurrenter` : 'Inga konkurrenter']));
  out.push(el('div', { class: 'dlg-actions' }, btn('Lägg ned linjen', 'rclose', { class: 'btn danger' }), btn('Stäng', 'close', { class: 'btn' })));
  return out;
}
const monthLabel = (m) => ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][m % 12] + ' ' + Math.floor(m / 12);
const cur = () => me().routes.find((x) => x.id === S.sheet.id);

export const SHEETS = {
  route: routeSheet,
  rmcloseq: () => {
    const P = me(), rs = P.routes.filter((r) => (S.rsel || []).includes(r.id)), pl = P.fleet.filter((p) => rs.some((r) => r.id === p.r)).length;
    const res = rs.reduce((t, r) => t + (r.st ? r.st.profit : 0), 0);
    return [el('h2', { text: rs.length === 1 ? 'Lägga ned 1 linje?' : `Lägga ned ${rs.length} linjer?` }),
      el('div', { class: 'est' }, kv('Plan som blir lediga', int(pl)), kv('Linjernas resultat förra månaden', money(res, { sign: true }), res >= 0 ? 'pos' : 'neg')),
      el('p', { text: 'Planen blir lediga och resenärerna går till konkurrenterna. Lojaliteten sjunker med tiden.' }),
      el('div', { class: 'dlg-actions' }, btn('Lägg ned', 'rmcloseok', { class: 'btn danger' }), btn('Avbryt', 'close', { class: 'btn' }))];
  },
  rcloseq: (sh) => [el('h2', { text: 'Lägga ned linjen?' }), el('p', { text: 'Planen blir lediga och resenärerna går till konkurrenterna. Lojaliteten sjunker med tiden.' }),
    el('div', { class: 'dlg-actions' }, btn('Lägg ned', 'rcloseok', { class: 'btn danger', 'data-id': sh.id }), btn('Avbryt', 'close', { class: 'btn' }))],
};
export const ACTS = {
  rlease: (t, c) => { const r = me().routes.find((x) => x.id === t.dataset.r), ty = W.types[t.dataset.t]; const res = r && ty ? orderFor(S.g, me(), r, ty, 1, autoCabin(ty), 'lease') : 'gone';
    if (!Array.isArray(res)) { c.toast(res === 'credit' ? 'Ingen leasar ut till er med kreditbetyg CCC' : res === 'range' ? 'Planet klarar inte sträckan' : 'Det gick inte att leasa planet'); return; } c.persist(); c.render(); c.toast('Planet är leasat och flyger redan på linjen'); },
  rcls: (t, c) => { S.sheet.cls = !S.sheet.cls; c.render(); },
  gomap: (t, c) => c.go('map'),
  rhubsel: (t, c) => { const v = t.value; if (v === 'all') S.rhub = 'all'; else { S.rhub = null; S.hub = v; } c.render(); },
  seg_rhub: (t, c) => { const v = t.dataset.v; if (v === 'all') S.rhub = 'all'; else { S.rhub = null; S.hub = v; } c.render(); },
  route: (t, c) => { S.sheet = { kind: 'route', id: t.dataset.id }; S.sheet2 = null; c.render(); },
  rprice_set: (v, t) => { const r = cur(), k = t.dataset.c, d = distKm(W.airports[r.a], W.airports[r.b]), refC = refFare(d, yearOf(S.g.m)) * classMult(k, d); r.p[k] = Math.max(5, k === 'E' && r.floor && r.floor.until > S.g.m ? r.floor.p : 0, Math.round(refC * v / 100)); return priceText(r.p[k], refC); },
  rfreq_set: (v) => { const r = cur(); r.freq = Math.max(1, Math.min(routeMaxFreq(S.g, me(), r), Math.round(v))); return String(r.freq); },
  rprice: (t, c) => { const r = cur(), k = t.dataset.c; r.p[k] = Math.max(5, Math.round(r.p[k] * (+t.dataset.d > 0 ? 1.05 : 1 / 1.05))); c.render(); },
  rfreq: (t, c) => { const r = cur(); r.freq = Math.max(1, Math.min(routeMaxFreq(S.g, me(), r), r.freq + +t.dataset.d)); c.render(); },
  rdetach: (t, c) => { const r = cur(), p = me().fleet.find((x) => x.id === t.dataset.id); if (!p || r.planes.length < 2) return; p.r = null; r.planes = r.planes.filter((x) => x !== p.id); r.freq = Math.min(r.freq, routeMaxFreq(S.g, me(), r)); c.render(); },
  rput: (t, c) => { const r = cur(), p = me().fleet.find((x) => x.id === t.dataset.id); if (!r || !allocOk(S.g, me(), p, r)) { c.toast('Det går inte längre'); return; } allocPlane(S.g, me(), p, r); c.persist(); c.render(); c.toast('Planet flyger nu på linjen, med fler turer'); },
  rattach: (t, c) => { const r = cur(), p = me().fleet.find((x) => x.id === t.value); if (!p) return; p.r = r.id; r.planes.push(p.id); c.render(); },
  rbest: (t, c) => { const r = cur(); r.freq = Math.max(1, Math.min(routeMaxFreq(S.g, me(), r), +t.dataset.n)); c.persist(); c.render(); },
  seg_scomp: (t, c) => { const sh = S.sheet2 || S.sheet, P = me(), sp = sh.kind === 'staff' && (P.staff || []).find((x) => x.id === sh.id), r = sp ? P.routes.find((x) => x.id === sp.at) : cur(); if (!r) return; if (t.dataset.v === 'off') delete r.cr; else r.cr = +t.dataset.v; c.persist(); c.render(); },
  seg_rsea: (t, c) => { const r = cur(), v = SEASONS[t.dataset.v]; if (v) r.sea = v.slice(); else delete r.sea; c.persist(); c.render(); },
  seg_ppct: (t, c) => { S.sheet.pct = +t.dataset.v; c.render(); },
  seg_pmo: (t, c) => { S.sheet.mo = +t.dataset.v; c.render(); },
  rpromo: (t, c) => { campaign(S.g, me(), 'promo', S.sheet.id, S.sheet.pct, S.sheet.mo); c.render(); },
  rpromostop: (t, c) => { cur().promo = null; c.render(); },
  rselon: (t, c) => { S.rsel = []; c.render(); },
  rselx: (t, c) => { S.rsel = null; c.render(); },
  rselnone: (t, c) => { S.rsel = []; c.render(); },
  rselall: (t, c) => { S.rsel = [...document.querySelectorAll('#app [data-on=rsel]')].map((x) => x.dataset.id); c.render(); },
  rselloss: (t, c) => { const P = me(), vis = new Set([...document.querySelectorAll('#app [data-on=rsel]')].map((x) => x.dataset.id)); S.rsel = P.routes.filter((r) => vis.has(r.id) && r.st && r.st.profit < 0).map((r) => r.id); c.render(); },
  rsel: (t, c) => { const id = t.dataset.id; S.rsel = t.checked ? [...new Set([...(S.rsel || []), id])] : (S.rsel || []).filter((x) => x !== id); c.render(); },
  rseltap: (t, c) => { const id = t.dataset.id, s0 = S.rsel || []; S.rsel = s0.includes(id) ? s0.filter((x) => x !== id) : [...s0, id]; c.render(); },
  rmcloseq: (t, c) => { S.sheet = { kind: 'rmcloseq' }; c.render(); },
  rmcloseok: (t, c) => { const P = me(), ids = (S.rsel || []).filter((id) => P.routes.some((r) => r.id === id)); for (const id of ids) closeRoute(S.g, P, id); S.rsel = null; S.sheet = null; c.persist(); c.render(); c.toast(ids.length === 1 ? '1 linje nedlagd' : `${ids.length} linjer nedlagda`); },
  rclose: (t, c) => { S.sheet2 = { kind: 'rcloseq', id: S.sheet.id }; c.render(); },
  rcloseok: (t, c) => { closeRoute(S.g, me(), t.dataset.id); S.sheet2 = null; S.sheet = null; c.persist(); c.render(); },
};
