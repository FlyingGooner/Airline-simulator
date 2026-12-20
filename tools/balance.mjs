// tools/balance.mjs – balanstest: en automatisk spelare ("klok") spelar hela spel i Node och skriver en sammanfattning per spel.
// Samma regler och funktioner som appen (sim.js, packs.js). Ingen DOM, inget nät.
// Kör: node tools/balance.mjs [--diff normal] [--year 1960] [--pack region] [--seed 1] [--to 2040] [--style klok|snal|passiv] [--quiet]
globalThis.self = globalThis;
await import('../data/world.js');
await import('../data/names.js');
await import('../data/fleet.js');
const S = await import('../sim.js');
const { startGame, suggestHome } = await import('../packs.js');
S.init(self.AB_WORLD, self.AB_FLEET);
const { W } = S;

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const diff = arg('diff', 'normal'), year = +arg('year', 1960), pack = arg('pack', 'region'), seed = +arg('seed', 1), to = +arg('to', 2040), style = arg('style', 'klok');
const quiet = process.argv.includes('--quiet'), dbg = +arg('debug', 0);
const cur = arg('cur', 'SEK');

const g = startGame({ year, cur, diff, pack, seed, me: { name: 'Testbolaget', code: 'TB', color: '#1d4e89', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home: arg('home', suggestHome(cur, pack, year)) } });
g.m0 = g.m;
g.opt.auto = 'ask';
const P = g.al.P;
const flying = (p) => !(p.del > g.m);
// buffert: två månaders kostnader och amorteringar (som en försiktig människa)
const reserve = () => 1.5e6 + (P.last ? Math.max(0, P.last.rev - P.last.ebitda) * 2 + P.last.amort * 2 : 0);
const stats = { decisions: {}, accidents: 0, hubs: [], peak: 0, rows: [] };

// Full kostnad för en linje (som en klok spelare räknar, inte bara linjens bidrag): försäljning, reklam och bonusprogram
// som andel av intäkten, administration per plan och kapitalet (leasing, eller planets värde × avskrivning + ränta).
const MKT = [0, 0.006, 0.015, 0.028, 0.045], FFP = [0, 0.012, 0.022];
const OH = (y) => S.salesShare(y) + MKT[P.inv.marketing ?? 2] + FFP[P.ffp || 0];
const ownCap = (v, y) => v * (0.006 + Math.max(0.02, S.baseRate(y) / 100 - 0.02) / 12);
const capOf = (p, y) => (p.lease ? p.lease.fee : ownCap(S.planeValue(p, W.types[p.t], g.m), y));
const capNew = (t, y) => Math.min(S.leaseFee(t, 1, y), ownCap(S.newPlanePrice(t, 1), y));
const admOf = (t) => 60000 * Math.pow(t.seats / 150, 0.8);
function routeNet(r, y) {
  let c = 0;
  for (const p of P.fleet) if (p.r === r.id && flying(p)) c += capOf(p, y) + admOf(W.types[p.t]);
  return r.st.profit - r.st.rev * OH(y) - c;
}
const netHist = new Map(), priceK = new Map();
const avgNet = (r) => { const h = netHist.get(r.id) || []; return h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0; };
function priceAndFreq(y) {
  for (const r of P.routes.slice()) {
    if (!r.st) continue;
    const A = W.airports[r.a], B = W.airports[r.b], d = S.distKm(A, B), ref = S.refFare(d, y);
    // pris: konkurrenternas snitt (Balans) eller referenspriset, justerat efter beläggningen
    const rv = S.marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== P.id && x.r.st);
    const base = rv.length ? rv.reduce((t, x) => t + x.r.p.E, 0) / rv.length : ref;
    let k = priceK.get(r.id) ?? 1;
    if (r.st.load > 0.92) k = Math.min(1.25, k + 0.03); else if (r.st.load < 0.62) k = Math.max(style === 'lag' ? 0.75 : 0.85, k - 0.03); else k += (1 - k) * 0.05;
    priceK.set(r.id, k);
    const want = Math.max(0.6 * ref, Math.min(1.6 * ref, base * k));
    r.p.E = Math.round(r.p.E + (want - r.p.E) * 0.5);
    r.p.B = Math.round(r.p.E * S.classMult('B', d)); r.p.F = Math.round(r.p.E * S.CLASS_MULT.F); if (r.p.W) r.p.W = Math.round(r.p.E * S.CLASS_MULT.W);
    const maxF = S.routeMaxFreq(g, P, r), pending = P.fleet.some((p) => p.r === r.id && p.del > g.m);
    // för många plan på linjen (mer än en halv plan i överskott): flytta ett till en ny linje
    const ps = P.fleet.filter((p) => p.r === r.id && flying(p));
    if (ps.length > 1 && maxF - r.freq > S.maxTrips(S.distKm(A, B), W.types[ps[0].t], y) * 1.5) { const q = ps[ps.length - 1]; q.r = null; r.planes = r.planes.filter((x) => x !== q.id); }
    if (pending) continue;
    // turtäthet: som spelaren med Administrationens analys (bestFreq), högst två steg i månaden
    const bf = S.bestFreq(g, P, r);
    if (bf > r.freq) r.freq = Math.min(bf, r.freq + 2); else if (bf < r.freq) r.freq = Math.max(bf, r.freq - 2);
    if (r.freq > maxF) r.freq = Math.max(1, maxF);
    // full kostnad, snitt över sex månader (säsongen jämnas ut)
    const h = netHist.get(r.id) || []; h.push(routeNet(r, y) / Math.max(1, r.st.rev)); if (h.length > 6) h.shift(); netHist.set(r.id, h);
    const net = avgNet(r), age = g.m - (r.since ?? g.m);
    if (r.st.load > 0.86 && r.freq >= maxF && net > 0.06 && h.length >= 3) growRoute(r, y);
    // olönsam efter full kostnad: ta bort ett plan (det dyraste) eller lägg ned linjen
    else if (h.length >= 6 && age >= 9 && net < -0.02) {
      const live = P.fleet.filter((p) => p.r === r.id && flying(p));
      if (live.length > 1) { const q = live.sort((a, b) => capOf(b, y) - capOf(a, y))[0]; S.sellPlane(g, P, q.id); netHist.set(r.id, h.slice(-2)); }
      else if (net < -0.08 && P.routes.length > 1) { S.closeRoute(g, P, r.id); netHist.delete(r.id); }
    }
  }
}
const price0 = (t) => S.newPlanePrice(t, 1);
function buy(t, y, renewal = false) {
  // håll nere skulden: köp inte när skulden är över 70 % av årsintäkten (förnyelse tillåts upp till 90 %)
  const debt = P.loans.reduce((s2, l) => s2 + l.bal, 0), yrRev = P.hist.slice(-12).reduce((s2, h) => s2 + h.rev, 0);
  // hög skuld eller tunn kassa: leasa i stället för att låna (ingen kontantinsats, ingen skuld)
  const leased = P.fleet.filter((p) => p.lease).length;
  const leaseNow = P.fleet.reduce((s2, p) => s2 + (p.lease ? p.lease.fee : 0), 0) + S.leaseFee(t, 1, y);
  const leaseOk = leaseNow * 12 < yrRev * 0.25 && !['CCC'].includes(S.rating(g, P)) && P.cash > reserve() && leased < P.fleet.length * 0.5 && (P.hist.slice(-12).reduce((s2, h) => s2 + h.profit, 0) > 0);
  if (yrRev > 0 && debt > yrRev * (renewal ? 0.9 : 0.7)) return leaseOk ? S.buyNew(g, P, t, 1, 'std', 'lease') : null;
  // för stort plan för bolaget (mer än halva årsintäkten): avstå
  if (yrRev > 0 && S.newPlanePrice(t, 1) > yrRev * (renewal ? 3 : 1.5)) return null;
  const okCredit = !['CCC', 'B'].includes(S.rating(g, P));
  const price = S.newPlanePrice(t, 1);
  // förnyelse: låna handpenningen i banken om kreditbetyget är bra (som en människa skulle göra)
  if (renewal && okCredit && !['BB'].includes(S.rating(g, P)) && P.cash < price * 0.2 + reserve() * 0.6) { const lim = S.bankLimit(g, P); if (lim > price * 0.25) S.takeLoan(g, P, price * 0.25, 'bank', 8); }
  if (okCredit && P.cash > price * 0.2 + reserve() * 0.6) return S.buyNew(g, P, t, 1, 'std', 'loan');
  if (P.cash > price + reserve()) return S.buyNew(g, P, t, 1, 'std', 'cash');
  return null;
}
function growRoute(r, y) {
  const A = W.airports[r.a], B = W.airports[r.b];
  const cur0 = P.fleet.find((p) => p.r === r.id);
  const t = S.bestType(S.distKm(A, B), A, B, y, cur0 ? W.types[cur0.t].seats : 150);
  if (!t) return;
  const res = buy(t, y);
  if (Array.isArray(res)) { res[0].r = r.id; r.planes.push(res[0].id); }
}
// Bästa nya linje från något av naven för ett visst plan (eller alla): som en klok spelare räknar boten på
// uppskattad vinst (routeEstimate, samma som Ny linje i appen) och öppnar bara linjer som väntas gå med vinst.
function bestCandidate(plane, need = 0.08) {
  let best = null;
  const y = S.yearOf(g.m);
  for (const h of S.hubsOf(P)) {
    for (const c of S.routeCandidates(g, P, h, 10)) {
      const A = W.airports[h], B = W.airports[c.ap], d = S.distKm(A, B);
      if (plane && !S.flyOk(W.types[plane.t], A, B, y)) continue;
      // nytt plan: prova flera storlekar (som hubbchefen jämför typer), inte bara en
      const types = plane ? [W.types[plane.t]] : [...new Set([Math.min(300, c.gap / 30), 40, 80, 130, 200].map((z) => S.bestType(d, A, B, y, z)).filter(Boolean))];
      for (const t of types) {
      const pr = S.suggestPrices(h, c.ap, y);
      let e = null;
      for (let f = 1; f <= Math.min(S.maxTrips(d, t, y), 21); f++) { const x = S.routeEstimate(g, P, h, c.ap, t.id, 'std', f, pr); if (x && (!e || x.profit > e.profit)) e = { ...x, freq: f }; }
      if (!e) continue;
      const net = e.profit - e.rev * OH(y) - (plane ? capOf(plane, y) : capNew(t, y)) - admOf(t);
      if (need != null && net <= e.rev * need) continue;
      if (!best || net > best.net) best = { h, c, e, t, net };
      }
    }
  }
  return best;
}
const yearProfit = () => P.hist.slice(-12).reduce((s2, h) => s2 + (h.profit || 0), 0);
function openFor(p, y) {
  // få linjer (start, efter en kris): bästa linjen ändå, ett bolag måste flyga något
  const b = bestCandidate(p, P.routes.length < 3 || g.m - g.m0 < 24 ? null : -0.03);   // planet finns redan: bästa linjen om den ungefär bär sin fulla kostnad, annars säljs planet
  if (!b) return false;
  const A = W.airports[b.h], B = W.airports[b.c.ap], d = S.distKm(A, B), t = W.types[p.t];
  const freq = b.e.freq;
  S.addRoute(g, P, b.h, b.c.ap, [p.id], freq, S.suggestPrices(b.h, b.c.ap, y));
  return true;
}
function expand(y) {
  if (P.hist.length >= 12 && yearProfit() <= 0) return;   // bygg inte ut när förra året gick med förlust
  // försiktig: buffert på tre gånger reserven och skuld under halva årsintäkten innan nya plan köps
  const debt0 = P.loans.reduce((s2, l) => s2 + l.bal, 0), rev0 = P.hist.slice(-12).reduce((s2, h) => s2 + h.rev, 0);
  if (P.cash < reserve() * 3 || (rev0 > 0 && debt0 > rev0 * 0.5)) return;
  const n = 1 + Math.floor(P.fleet.length / 12);
  for (let i = 0; i < n; i++) {
    // kravet på marginal efter full kostnad: 6 %, 3 % när kassan är mycket stor (pengarna gör ingen nytta på banken)
    const b = bestCandidate(null, P.cash > reserve() * 15 ? 0.03 : 0.06);
    if (!b) return;
    const res = buy(b.t, y);
    if (!Array.isArray(res)) return;
    // öppna linjen direkt med det nya planet (annars väljs samma linje igen och planet hamnar på en sämre linje)
    if (flying(res[0])) S.addRoute(g, P, b.h, b.c.ap, [res[0].id], b.e.freq, S.suggestPrices(b.h, b.c.ap, y));
    else return;
  }
}
function renew(y) {
  for (const p of P.fleet.filter((x) => flying(x) && (g.m - x.built) / 12 > 16)) {
    const r = p.r && P.routes.find((x) => x.id === p.r);
    if (!r) { S.sellPlane(g, P, p.id); continue; }
    const A = W.airports[r.a], B = W.airports[r.b], t = S.bestType(S.distKm(A, B), A, B, y, W.types[p.t].seats);
    if (!t) continue;
    const res = buy(t, y, true);
    if (Array.isArray(res)) { res[0].r = r.id; r.planes.push(res[0].id); S.sellPlane(g, P, p.id); }
  }
}
function hubs(y) {
  // som administrationens förslag (newHubAdvice): först fyll navet med linjer, sedan spelets egen kalkyl (hubIdea)
  if (S.hubsOf(P).length >= 4 || P.routes.length / S.hubsOf(P).length < 8 || (P.hist.length >= 12 && yearProfit() <= 0)) return;
  const x = S.hubIdea(g, P, y);
  if (!x || x.pr <= 0 || P.cash < x.amt + reserve() * 2) return;
  if (!S.openHub(g, P, x.ap)) stats.hubs.push(y + ' ' + x.ap);
}
function finance() {
  // kassakris: sälj lediga plan och plan på linjer med förlust
  if (P.cash < reserve() * 0.5) { const lim = S.bankLimit(g, P); if (lim > 1e6) S.takeLoan(g, P, Math.min(lim, reserve() - P.cash), 'bank', 8); }
  if (P.cash < 0) for (const p of P.fleet.filter((x) => flying(x) && (!x.r || (P.routes.find((r) => r.id === x.r)?.st?.profit ?? 0) < 0)).slice(0, 4)) S.sellPlane(g, P, p.id);
  if (P.cash < 0) { const lim = S.bankLimit(g, P); if (lim > 0) S.takeLoan(g, P, Math.min(lim, -P.cash * 1.3 + 1e6), 'bank', 8); }
  if (P.cash > reserve() * 6) { const l = P.loans.find((x) => x.kind === 'bank'); if (l && P.cash - l.bal > reserve() * 3) S.repayLoan(g, P, l.id); }
}
function decide() {
  while (g.pending && g.pending.length) {
    const d = g.pending[0];
    const k = d.kind === 'accident' ? 'A' : style === 'snal' ? 'C' : 'B';
    stats.decisions[d.kind] = (stats.decisions[d.kind] || 0) + 1;
    if (d.kind === 'accident') stats.accidents++;
    S.resolve(g, k);
  }
}
if (style === 'snal') { P.inv.maint = 0; P.inv.staff = 0; P.inv.service = 1; }
const dumpY = +arg('dump', 0);
function dump() {
  for (const r of P.routes) {
    const ps = P.fleet.filter((p) => p.r === r.id), d = Math.round(S.distKm(W.airports[r.a], W.airports[r.b]));
    console.log('  ', r.a, r.b, d, 'km', ps.map((p) => p.t).join(','), 'freq', r.freq, 'max', S.routeMaxFreq(g, P, r), r.st ? `last ${r.st.load.toFixed(2)} pax ${r.st.pax} rev ${(r.st.rev / 1e6).toFixed(2)} prof ${(r.st.profit / 1e6).toFixed(2)}` : '');
  }
  console.log('   lediga', P.fleet.filter((p) => !p.r).map((p) => p.t).join(','));
}
const t0 = Date.now();
while (!g.over && S.yearOf(g.m) <= to) {
  const y = S.yearOf(g.m);
  decide();
  if (style !== 'passiv') {
    finance();
    priceAndFreq(y);
    for (const p of P.fleet.filter((x) => flying(x) && !x.r)) { if (!openFor(p, y)) { p.idleB = (p.idleB || 0) + 1; if (p.idleB > 4) S.sellPlane(g, P, p.id); } }
    if (g.m % 6 === 0) renew(y);
    if (g.m % 3 === 0) expand(y);
    if (g.m % 12 === 6) hubs(y);
  }
  S.stepMonth(g);
  if (dumpY && S.yearOf(g.m) === dumpY && S.monthOf(g.m) === 6) dump();
  if (dbg && S.yearOf(g.m) >= dbg && g.m % 6 === 0 && P.last) {
    const L = P.last, rs = P.routes.filter((r) => r.st);
    const load = rs.reduce((s2, r) => s2 + r.st.pax, 0) / Math.max(1, rs.reduce((s2, r) => s2 + r.st.seats, 0));
    const ratio = rs.reduce((s2, r) => s2 + r.p.E / S.refFare(S.distKm(W.airports[r.a], W.airports[r.b]), S.yearOf(g.m)), 0) / Math.max(1, rs.length);
    const age = P.fleet.reduce((s2, p) => s2 + (g.m - p.built) / 12, 0) / Math.max(1, P.fleet.length);
    const k = (v) => Math.round(v / 1e5) / 10;
    console.log(S.yearOf(g.m), S.monthOf(g.m), 'kassa', k(P.cash), 'int', k(L.rev), 'res', k(L.profit), 'bränsle', k(L.fuel), 'bes', k(L.crew), 'uh', k(L.maint), 'avg', k(L.fees), 'serv', k(L.service), 'sälj', k(L.sales), 'adm', k(L.admin), 'ränta', k(L.interest), 'amort', k(L.amort), 'störn', k(L.disr), 'ins', k(L.ins), 'leas', k(L.lease), 'nav', k(L.hub), 'avskr', k(L.dep),
      'last', load.toFixed(2), 'pris', ratio.toFixed(2), 'ålder', age.toFixed(1), 'rykte', Math.round(P.rep), 'plan', P.fleet.length, 'lediga', P.fleet.filter((p) => !p.r).length);
  }
  if (S.monthOf(g.m) === 0 && P.last) {
    const live = Object.values(g.al).filter((a) => !a.dead && a.last);
    const rank = 1 + live.filter((a) => a.id !== 'P' && a.last.pax > P.last.pax).length;
    let rev = 0, prof = 0; for (const a of live) if (a.id !== 'P') { rev += a.last.rev; prof += a.last.profit; }
    const yr = P.hist.slice(-12), yrRev = yr.reduce((s, h) => s + h.rev, 0), yrProf = yr.reduce((s, h) => s + h.profit, 0);
    const debt = P.loans.reduce((s, l) => s + l.bal, 0), value = P.cash + S.fleetValue(g, P) - debt;
    stats.peak = Math.max(stats.peak, value);
    const row = { y: S.yearOf(g.m) - 1, fleet: P.fleet.length, routes: P.routes.length, paxM: +(yr.reduce((s, h) => s + h.pax, 0) / 1e6).toFixed(2), rank, margin: yrRev ? +(100 * yrProf / yrRev).toFixed(1) : 0,
      cashM: Math.round(P.cash / 1e6), debtM: Math.round(debt / 1e6), valueM: Math.round(value / 1e6), rep: Math.round(P.rep), ai: live.length - 1, aiMargin: rev ? +(100 * prof / rev).toFixed(1) : 0 };
    stats.rows.push(row);
    if (!quiet && (row.y % 5 === 0 || process.argv.includes("--every"))) console.log(JSON.stringify(row));
  }
}
const last = stats.rows[stats.rows.length - 1] || {};
console.log('RESULT ' + JSON.stringify({ diff, year, pack, seed, style, over: g.over ? g.over.why : null, endYear: last.y, valueM: last.valueM, peakM: Math.round(stats.peak / 1e6), fleet: last.fleet, rank: last.rank,
  paxM: last.paxM, accidents: stats.accidents, decisions: stats.decisions, hubs: stats.hubs, sec: Math.round((Date.now() - t0) / 1000) }));
