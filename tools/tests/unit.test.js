// Enhetstester för sim.js och store.js (ES-moduler) i Node: node tools/node-unit.mjs tools/tests/unit.test.js. Samma T-API som övriga appar.
globalThis.self = globalThis;
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
await import('../../data/world.js');
await import('../../data/fleet.js');
const S = await import('../../sim.js');
const ST = await import('../../store.js');
S.init(self.AB_WORLD, self.AB_FLEET);
const { W } = S;

const game = (year = 1990, seed = 7) => S.newGame({ year, seed, cur: 'SEK', diff: 'normal', cash: 2e7, me: { name: 'Test', code: 'ZZ', color: '#123456', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home: S.mainAirport('sto', year) } });

T.test('världen: unika id och koder, alla flygplatser har en stad', () => {
  const codes = W.apList.map((a) => a.id);
  T.eq(new Set(codes).size, codes.length, 'flygplatskoder');
  T.ok(W.apList.every((a) => W.cities[a.city]), 'stad');
  const al = W.airlines; T.eq(new Set(al.map((a) => a.id)).size, al.length, 'bolags-id'); T.eq(new Set(al.map((a) => a.code)).size, al.length, 'bolagskoder');
  T.ok(W.airports.BER && W.cities[W.airports.BER.city].name === 'Berlin', 'BER = Berlin');
});
T.test('efterfrågan: London–Paris är mycket större än Oslo–Västerås och växer över tid', () => {
  const lp = S.demandYear('lon', 'par', 2000), ov = S.demandYear('osl', 'vst', 2000);
  T.ok(lp > 20 * ov, `London–Paris ${Math.round(lp)} mot Oslo–Västerås ${Math.round(ov)}`);
  T.ok(S.demandYear('lon', 'par', 2020) > S.demandYear('lon', 'par', 1970), 'växer');
  T.eq(S.demandYear('lon', 'par', 2000), S.demandYear('par', 'lon', 2000), 'symmetrisk');
});
T.test('nytt spel: etablerade bolag finns, spelaren har kassa och hemmabas', () => {
  const g = game(1990);
  const ai = Object.values(g.al).filter((a) => a.ai);
  T.ok(ai.length >= 30, 'bolag ' + ai.length);
  T.ok(ai.some((a) => a.routes.length > 0 && a.fleet.length > 0), 'bolagen flyger');
  T.eq(g.al.P.cash, 2e7); T.eq(W.airports[g.al.P.home].city, 'sto');
  T.ok(Object.values(game(1960).al).filter((a) => a.ai && a.fleet.length).length >= 10, '1960 har bolag med plan');
});
T.test('simuleringen är deterministisk med samma frö', () => {
  const a = game(1995, 3), b = game(1995, 3);
  for (let i = 0; i < 6; i++) { S.stepMonth(a); S.stepMonth(b); }
  T.eq(ST.pack(a), ST.pack(b));
  T.eq(a.m, 1995 * 12 + 6);
});
T.test('bolag kommer och går, spelet slutar december 2040', () => {
  const g = game(2030, 11);
  const ids0 = new Set(Object.keys(g.al));
  while (!g.over) S.stepMonth(g);
  T.eq(g.over.why, 'end');
  T.eq(S.yearOf(g.m), 2041);
  const live = Object.values(g.al).filter((a) => a.ai && !a.dead);
  T.ok(live.length >= 20 && live.length <= 90, 'levande bolag ' + live.length);
  T.ok(Object.keys(g.al).some((k) => !ids0.has(k)) || (g.news || []).some((n) => n.kind === 'new'), 'nya bolag');
});
T.test('lån: ränta efter år, banken lånar inte mer än gränsen, lösen drar avgift', () => {
  const g = game(1981);
  const P = g.al.P;
  T.ok(S.loanRate(g, P, 'bank') > S.loanRate(game(2015), game(2015).al.P, 'bank'), '1981 dyrare än 2015');
  const lim = S.bankLimit(g, P);
  T.eq(S.takeLoan(g, P, lim + 1e6), null, 'över gränsen');
  const cash = P.cash, l = S.takeLoan(g, P, 1e6, 'bank', 8, true);
  T.eq(P.cash, cash + 1e6);
  T.ok(S.repayLoan(g, P, l.id) && P.loans.length === 0 && P.cash < cash, 'löst med avgift');
});
T.test('köp, linje och försäljning', () => {
  const g = game(1990), P = g.al.P, y = 1990;
  const t = W.typeList.find((x) => S.typeAvail(x, y) && x.size === 'jet');
  T.ok(t, 'jet finns 1990');
  const cash = P.cash + 1e9; P.cash = cash;
  const n0 = P.fleet.length, out = S.buyNew(g, P, t, 1, 'std', 'cash');
  T.ok(Array.isArray(out) && P.fleet.length === n0 + 1, 'beställt');
  T.ok(P.cash < cash && out[0].del > g.m && out[0].del - g.m <= 12, 'betalt, levereras inom ett år');
  T.ok(S.routeCandidates(g, P, P.home, 5).length > 0, 'kandidater');
  T.eq(S.sellPlane(g, P, out[0].id), 0, 'ej levererat plan kan inte säljas');
  g.m = out[0].del;
  T.ok(S.sellPlane(g, P, out[0].id) > 0 && P.fleet.length === n0, 'sålt');
});
T.test('sparformat: pack + validate behåller spelet och tål skräp', () => {
  const g = game(2000, 5);
  for (let i = 0; i < 3; i++) S.stepMonth(g);
  const back = ST.validate(JSON.parse(ST.pack(g)));
  T.ok(back, 'giltigt');
  T.eq(back.m, g.m); T.eq(back.al.P.name, 'Test'); T.eq(Object.keys(back.al).length, Object.keys(g.al).length);
  T.eq(ST.pack(back).length > 1000, true);
  T.eq(ST.validate({ v: 2, al: {} }), null);
  const bad = JSON.parse(ST.pack(g)); bad.al.P.name = '<img src=x onerror=alert(1)>'.repeat(10); bad.al.P.color = 'red;}'; bad.m = 1e12;
  const v = ST.validate(bad);
  T.ok(v.al.P.name.length <= 40 && /^#[0-9a-f]{6}$/i.test(v.al.P.color) && v.m <= 2041 * 12, 'städat');
});
T.test('backup (U7, okrypterad): export och import, tydliga fel', () => {
  const g = game(1985);
  const text = ST.exportText({ 1: JSON.parse(ST.pack(g)), 2: null, 3: null });
  const env = JSON.parse(text);
  T.eq([env.app, env.format], ['airline-buddy', 1]);
  const r = ST.importText(text);
  T.eq(r.slots[1].al.P.name, 'Test'); T.eq(r.slots[2], null);
  const err = (t) => { try { ST.importText(t); return ''; } catch (e) { return e.message; } };
  T.eq(err('x'.repeat(ST.MAX_CHARS + 1)), 'Filen är för stor');
  T.eq(err('inte json'), 'Det här är ingen backup från Airline buddy');
  T.eq(err(JSON.stringify({ app: 'annan', data: { slots: {} } })), 'Det här är ingen backup från Airline buddy');
  T.eq(err(JSON.stringify({ app: 'airline-buddy', format: 2, data: { slots: {} } })), 'Backupen är från en nyare version av appen');
  T.eq(err(JSON.stringify({ app: 'airline-buddy', format: 1, data: { slots: { 1: null } } })), 'Backupen innehåller inga spel');
});
T.test('sparplatser: spara, läsa, ta bort, återställ med Ångra', () => {
  const g = game(1975);
  T.ok(ST.saveSlot(1, g));
  T.eq(ST.slotInfo(1).name, 'Test');
  T.eq(ST.loadSlot(1).m, g.m);
  const before = ST.restoreSlots({ 1: null, 2: g, 3: null });
  T.eq([ST.slotInfo(1), ST.slotInfo(2).name], [null, 'Test']);
  ST.undoRestore(before);
  T.eq([ST.slotInfo(1).name, ST.slotInfo(2)], ['Test', null]);
  ST.deleteSlot(1); T.eq(ST.slotInfo(1), null);
});
T.test('validate: okända flygplatser, plantyper och prototyp-nycklar tas bort, spelet går att spela', () => {
  const g = game(1990, 9);
  for (let i = 0; i < 2; i++) S.stepMonth(g);
  const raw = JSON.parse(ST.pack(g));
  const P = raw.al.P;
  raw.al.__proto__x = 1;
  Object.defineProperty(raw.al, '__proto__', { value: { ...P, id: '__proto__', name: 'EVIL' }, enumerable: true });
  raw.al.X1 = { ...P, id: 'X1', home: 'constructor' };
  raw.al.P.aware = JSON.parse('{"__proto__": 1, "SE": 0.5}');
  const ai = Object.values(raw.al).find((a) => a && a.id !== 'P' && Array.isArray(a.fleet) && a.fleet.length && a.routes && a.routes.length);
  ai.fleet[0] = { ...(Array.isArray(ai.fleet[0]) ? {} : ai.fleet[0]), id: 'bad', t: 'toString' };
  const v = ST.validate(raw);
  T.ok(v && !Object.hasOwn(v.al, '__proto__') && !v.al.X1 && v.al.name === undefined, 'bolag med fel nycklar borta');
  T.eq(Object.getPrototypeOf(v.al.P.aware), Object.prototype);
  T.eq(v.al.P.aware.SE, 0.5);
  for (const a of Object.values(v.al)) for (const p of a.fleet) T.ok(Object.hasOwn(W.types, p.t), 'typ ' + p.t);
  for (let i = 0; i < 3; i++) S.stepMonth(v);
  T.ok(v.m === g.m + 3, 'spelbart');
});
T.test('validate: begagnatutbudet släpper okända typer och datum i framtiden', () => {
  const g = game(1990, 2);
  const raw = JSON.parse(ST.pack(g));
  raw.usedPool = [{ id: 'x', t: 'zzz', built: 1, since: 30000 }, { id: 'y', t: 'toString', since: 1 }, { id: 'z', t: W.typeList[0].id, built: 99999, since: 30000, cond: 0.8 }];
  const v = ST.validate(raw);
  T.eq(v.usedPool.map((u) => u.id), ['z']);
  T.ok(v.usedPool[0].since <= v.m && v.usedPool[0].built <= v.m, 'datum');
});
T.test('validate: beslut och nav från redigerade filer låser eller förstör inte spelet', () => {
  const g = game(1990, 2);
  const raw = JSON.parse(ST.pack(g)), t = W.typeList[0].id;
  raw.pending = [{ kind: 'accident', id: 'a', m: 1, t, a: 'BMA', b: 'LHR' }, { kind: 'accident', id: 'b', m: 1, t }, { kind: 'typefault', id: 'c', m: 1, t }, { kind: 'strike', id: 'd', m: 1 }];
  raw.al.P.hubs = [{ ap: 'CDG', since: 1 }, { ap: 'CDG', since: 2 }];
  raw.al.P.last = { rev: 1 };
  const v = ST.validate(raw);
  T.eq(v.pending.map((d) => d.id), ['a', 'd']);
  T.eq(v.pending[0].a, 'ARN');
  T.eq(v.al.P.hubs.length, 1);
  const c = S.choices(v, v.al.P, v.pending[1]);
  T.ok(Number.isFinite(c.A.cost) && Number.isFinite(c.B.cost), 'strejk utan crew ger tal');
  T.ok(Number.isFinite(S.choices(v, v.al.P, { kind: 'typefault', t }).A.cost), 'typfel utan n ger tal');
});
T.test('leasing: ingen skuld, hyra varje månad, tillbakalämning i förtid kostar tre månader', () => {
  const g = game(1990, 2), P = g.al.P, t = W.typeList.find((x) => S.typeAvail(x, 1990) && x.size === 'jet');
  const cash0 = P.cash, debt0 = P.loans.length;
  const out = S.buyNew(g, P, t, 1, 'std', 'lease');
  T.ok(Array.isArray(out) && out[0].lease && out[0].lease.fee > 0, 'leasat');
  T.eq(P.cash, cash0); T.eq(P.loans.length, debt0);
  while (out[0].del > g.m) S.stepMonth(g);
  S.stepMonth(g);
  T.ok(P.last.lease === out[0].lease.fee, 'hyran dras');
  const vl = S.fleetValue(g, P), L = out[0].lease; delete out[0].lease; const vo = S.fleetValue(g, P); out[0].lease = L;
  T.ok(vo > vl, 'räknas inte i flottans värde');
  const raw = JSON.parse(ST.pack(g)), v = ST.validate(raw);
  T.ok(v.al.P.fleet.find((p) => p.id === out[0].id).lease.fee === out[0].lease.fee, 'sparas');
  const c1 = P.cash, back = S.sellPlane(g, P, out[0].id);
  T.eq(back, -out[0].lease.fee * 3); T.eq(P.cash, c1 - out[0].lease.fee * 3);
});
T.test('leasing: köpa loss kostar marknadsvärdet plus 8 % under avtalet', () => {
  const g = game(1990, 2), P = g.al.P, t = W.typeList.find((x) => S.typeAvail(x, 1990) && x.size === 'jet');
  const [p] = S.buyNew(g, P, t, 1, 'std', 'lease');
  while (p.del > g.m) S.stepMonth(g);
  const price = S.buyoutPrice(g, p), v = S.planeValue(p, t, g.m);
  T.ok(Math.abs(price - v * 1.08) < 2, 'pris');
  P.cash = price + 1;
  T.eq(S.buyoutLease(g, P, p.id, 'cash'), null);
  T.ok(!p.lease && P.cash < 2, 'ägt och betalt');
  T.eq(S.buyoutLease(g, P, p.id, 'cash'), 'gone');
});
T.test('uppköp: skäl, spärrar och sammanslagning', () => {
  const g = game(1995, 2), P = g.al.P;
  for (let i = 0; i < 3; i++) S.stepMonth(g);
  const ais = Object.values(g.al).filter((a) => a.ai && !a.dead && a.fleet.length);
  const prem = ais.find((a) => a.persona === 'p');
  P.inv.service = 0;   // lågpris köper inte premium (utan kris)
  const tk = S.takeover(g, P, prem);
  T.ok(tk.value > 0 && tk.why.length > 0, 'värde och skäl');
  if (!tk.crisis) T.eq(tk.block, 'style');
  T.eq(S.placeBid(g, P, prem.id, tk.value * 3).ans, 'no');
  P.inv.service = 3; P.rep = 90;
  const tgt = ais.filter((a) => a !== prem && !a.flag).sort((x, z) => x.fleet.length - z.fleet.length)[0] || ais.find((a) => a !== prem);
  const t2 = S.takeover(g, P, tgt);
  T.eq(S.bidAnswer(t2, t2.ask * 0.5).ans, t2.block ? "no" : "insult");
  T.ok(t2.min < t2.value && t2.max > t2.value, "reglagets gränser");
  const planes = tgt.fleet.length, mine = P.fleet.length; P.cash = t2.ask * 3;
  const res = S.placeBid(g, P, tgt.id, Math.ceil(t2.ask) + 1);
  if (t2.block) T.eq(res.ans, 'no');
  else {
    T.eq(res.ans, 'yes'); T.ok(tgt.dead === g.m && P.fleet.length === mine + planes, 'planen flyttade');
    T.ok(S.hubsOf(P).includes(tgt.home), 'hemmabasen blir nav');
    const v = ST.validate(JSON.parse(ST.pack(g)));
    T.ok(v.al.P.fleet.length === P.fleet.length && v.news.some((n) => n.kind === 'acquired'), 'sparas');
    S.stepMonth(g); T.ok(Number.isFinite(P.cash), 'nästa månad går');
  }
});
T.test('uppköp: kränkande bud stänger ett år, nej ger väntetid', () => {
  const g = game(1995, 3), P = g.al.P; for (let i = 0; i < 2; i++) S.stepMonth(g);
  P.inv.service = 3; P.rep = 90;
  const a = Object.values(g.al).find((x) => x.ai && !x.dead && x.fleet.length && !S.takeover(g, P, x).block);
  const tk = S.takeover(g, P, a);
  T.eq(S.placeBid(g, P, a.id, tk.ask * 0.5).ans, 'insult');
  T.eq(S.takeover(g, P, a).block, 'insult');
  for (let i = 0; i < 12; i++) S.stepMonth(g);
  T.ok(S.takeover(g, P, a).block !== 'insult', 'efter ett år');
  // kris: billigare och ingen stolthet
  const b = Object.values(g.al).find((x) => x.ai && !x.dead && x.fleet.length && x !== a);
  const t0 = S.takeover(g, P, b);
  b.hist = b.hist.map((h) => ({ ...h, profit: -Math.abs(h.rev) * 0.2 })); b.cash = -1e6;
  const t1 = S.takeover(g, P, b);
  T.ok(t1.crisis && t1.ask / t1.value < t0.ask / t0.value, 'billigare i kris');
});

T.test('0.3: premium ekonomi från 1992, säsongslinje, bränslesäkring och bonusprogram', () => {
  const t = Object.values(W.types).find((x) => x.wide && x.from <= 1995 && x.to >= 1995);
  T.eq(S.cabinSeats(t, 'std', 1990).W, 0, 'ingen premium ekonomi 1990');
  T.ok(S.cabinSeats(t, 'std', 1995).W > 0, 'premium ekonomi 1995');
  T.ok(S.offSeason({ sea: [4, 8] }, 1) && !S.offSeason({ sea: [4, 8] }, 6), 'sommarlinje vilar i februari, flyger i juli');
  T.ok(!S.offSeason({ sea: [10, 2] }, 0) && S.offSeason({ sea: [10, 2] }, 6), 'vinterlinje över nyår');
  const g = game(1995); const P = g.al.P;
  T.ok(S.hedgeFuel(g, P, 12), 'säkring');
  T.ok(!S.hedgeFuel(g, P, 6), 'inte två säkringar samtidigt');
  T.ok(Math.abs(P.hedge.p / S.fuelNow(g) - 1.06) < 1e-9, 'premie 6 %');
  const cash = P.cash; T.ok(S.setFfp(g, P, 2) && P.cash < cash && P.ffp === 2, 'bonusprogram');
  const back = ST.validate(JSON.parse(ST.pack(g)));
  T.eq(back.al.P.ffp, 2, 'ffp sparas'); T.ok(back.al.P.hedge && back.al.P.hedge.until === g.m + 12, 'säkringen sparas');
  const g2 = game(1970); T.ok(!S.setFfp(g2, g2.al.P, 1), 'inget bonusprogram före 1981');
});

T.test('0.3: administration ger råd som kan genomföras, milstolpar sparas', () => {
  const g = game(1995, 3), P = g.al.P;
  P.inv.admin = 4;
  for (let i = 0; i < 4; i++) S.stepMonth(g);
  g.advice = [{ id: 'aX', kind: 'hedge', m: g.m }];
  T.ok(S.applyAdvice(g, 'aX') && P.hedge && !g.advice.length, 'rådet genomförs');
  g.ms = { jet: g.m };
  const back = ST.validate(JSON.parse(ST.pack(g)));
  T.eq(back.ms.jet, g.m, 'milstolpe sparas'); T.eq(back.al.P.inv.admin, 4, 'administrationsnivå sparas');
  const cost = (lvl) => { const h = ST.validate(JSON.parse(ST.pack(g))); h.al.P.inv.admin = lvl; S.stepMonth(h); return h.al.P.last.admin; };
  T.ok(cost(4) > cost(0), 'högre nivå kostar mer');
});

T.test('0.3: bud på ditt bolag, dotterbolag och konkurrensmyndigheten', () => {
  const g = game(1995, 5), P = g.al.P;
  for (let i = 0; i < 2; i++) S.stepMonth(g);
  const ai = Object.values(g.al).find((a) => a.ai && !a.dead && a.last);
  // sälj till budet: spelet slutar med budet som poäng
  g.pending = [{ kind: 'bidme', id: 'q1', m: g.m, al: ai.id, amt: 5e7 }];
  const back = ST.validate(JSON.parse(ST.pack(g)));
  T.eq(back.pending[0].kind, 'bidme', 'beslutet sparas'); T.eq(back.pending[0].amt, 5e7, 'beloppet sparas');
  T.ok(S.resolve(g, 'A') && g.over && g.over.why === 'sold' && g.over.value === 5e7, 'sålt');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).over.why, 'sold', 'slutet sparas');
  // dotterbolag: köp och behåll, och ingen kan lägga bud på det
  const g2 = game(1995, 5), P2 = g2.al.P;
  for (let i = 0; i < 2; i++) S.stepMonth(g2);
  const t = Object.values(g2.al).filter((a) => a.ai && !a.dead && a.last).sort((a, b) => a.last.pax - b.last.pax)[0];
  P2.cash = 1e11; P2.rep = 90;
  const r = S.placeBid(g2, P2, t.id, S.companyValue(g2, t) * 2, true);
  T.eq(r.ans, 'yes', 'budet antas');
  T.eq(t.owner, 'P', 'dotterbolag'); T.ok(!t.dead, 'lever vidare');
  T.eq(S.takeover(g2, P2, t).block, 'own', 'redan ert');
  T.eq(ST.validate(JSON.parse(ST.pack(g2))).al[t.id].owner, 'P', 'ägaren sparas');
  T.ok(S.mergeSub(g2, t.id) && t.dead, 'slå ihop senare');
  // konkurrensmyndigheten: köp som ger över 40 % i världsdelen stoppas
  const g3 = game(1995, 5);
  for (let i = 0; i < 2; i++) S.stepMonth(g3);
  const big = Object.values(g3.al).filter((a) => a.ai && !a.dead && a.last).sort((a, b) => b.last.pax - a.last.pax);
  const reg = S.regionOf(W.airports[big[0].home].cc), same = big.filter((a) => S.regionOf(W.airports[a.home].cc) === reg);
  g3.al.P.last = { pax: 1e9 };   // spelaren är redan störst i världsdelen
  g3.al.P.home = same[0].home;
  T.ok(S.regionShare(g3, ['P', same[1].id], reg) > 0.4, 'andel över 40 %');
  T.eq(S.takeover(g3, g3.al.P, same[1]).block, 'authority', 'stoppas');
});
T.test('0.3: assistenterna gör små ändringar och rör inte linjer du tagit själv', () => {
  const g = game(1995, 9), P = g.al.P;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const p1 = S.newPlane(g, P, t, g.m, 'std'), p2 = S.newPlane(g, P, t, g.m, 'std');
  const B = S.mainAirport('lon', 1995), C = S.mainAirport('par', 1995);
  const r1 = S.addRoute(g, P, P.home, B, [p1.id], 1, S.suggestPrices(P.home, B, 1995));
  const r2 = S.addRoute(g, P, P.home, C, [p2.id], 1, S.suggestPrices(P.home, C, 1995));
  r1.p.E = Math.round(r1.p.E * 0.5); r2.p.E = Math.round(r2.p.E * 0.5); r2.manual = 1;   // billigt: fulla plan
  P.inv.admin = 4;
  const e0 = r1.p.E, f0 = r1.freq, m0 = r2.p.E;
  for (let i = 0; i < 6; i++) S.stepMonth(g);
  T.ok(r1.freq > f0 || r1.p.E > e0, 'assistenterna ändrade den fulla linjen');
  T.ok(r1.p.E <= Math.round(e0 * Math.pow(1.03, 6)) + 1, 'små steg');
  T.eq(r2.p.E, m0, 'linjen du tagit själv rörs inte');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.routes.find((x) => x.id === r2.id).manual, 1, 'sparas');
});
T.test('0.3: underprissättning ger varning efter 8 månader och böter efter 12', () => {
  const g = game(1995, 11), P = g.al.P;
  S.stepMonth(g);
  const ai = Object.values(g.al).find((a) => a.ai && !a.dead && a.routes.some((r) => r.st));
  const z = ai.routes.find((r) => r.st);
  const r = { id: 'rX', a: z.a, b: z.b, planes: [], freq: 7, p: { E: 10, B: 0, F: 0 }, promo: null, loss: 0, since: 0 };
  P.routes.push(r);
  const y = S.yearOf(g.m);
  const ev = [];
  for (let i = 0; i < 12; i++) { r.st = { pax: 1000, rev: 1e5, cost: 3e5, profit: -2e5, share: 0.7, load: 0.9, m: g.m }; ev.push(...S.authority(g, P, y)); }
  T.ok(ev.some((e) => e.kind === 'predwarn'), 'varning');
  T.ok(ev.some((e) => e.kind === 'predfine') && P.xcost > 0 && r.floor && r.p.E >= r.floor.p, 'böter och lägsta pris');
});
T.test('inget kryphål: köpa plan på lån och sälja direkt löser lånet', () => {
  const g = game(1995, 13), P = g.al.P;
  P.cash = 2e8;
  const u = S.usedMarket(g)[0], debt0 = P.loans.reduce((s, l) => s + l.bal, 0), cash0 = P.cash;
  const p = S.buyUsed(g, P, u.id, 'loan');
  T.ok(p && p.id, 'köpt'); T.ok(P.loans.reduce((s, l) => s + l.bal, 0) > debt0, 'lån tagits');
  S.sellPlane(g, P, p.id);
  T.ok(Math.abs(P.loans.reduce((s, l) => s + l.bal, 0) - debt0) < 2, 'lånet är löst');
  T.ok(P.cash < cash0, 'ingen vinst på att köpa och sälja');
  // nytt plan på lån (två plan i samma lån): efter leverans löses halva lånet per sålt plan
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const ps = S.buyNew(g, P, t, 2, 'std', 'loan');
  const l = P.loans.find((x) => x.pl && x.pl.includes(ps[0].id)), bal = l.bal;
  T.eq(S.sellPlane(g, P, ps[0].id), 0, 'kan inte säljas före leverans');
  g.m = ps[0].del;
  const c1 = P.cash; S.sellPlane(g, P, ps[0].id);
  T.ok(Math.abs(l.bal - bal / 2) < 2 && l.pl.length === 1, 'halva lånet löst');
  T.ok(P.cash - c1 < S.planeValue(ps[1], t, g.m) * 0.95 - bal / 2 + 2, 'pengarna gick till lånet');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.loans.some((x) => x.pl && x.pl[0] === ps[1].id), 'kopplingen sparas');
});
T.test('0.3: linjeansvarig (Högsta) driver linjen efter strategi och kostar per linje', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  T.ok(z, 'konkurrent från hemmabasen');
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const pl = [S.newPlane(g, P, t, g.m, 'std'), S.newPlane(g, P, t, g.m, 'std')];
  const other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, pl.map((p) => p.id), 2, S.suggestPrices(P.home, other, 1995));
  r.p.E = Math.round(z.p.E * 1.3);
  P.inv.admin = 4; r.mgr = 'agg';
  for (let i = 0; i < 6; i++) S.stepMonth(g);
  const minP = Math.min(...Object.values(g.al).filter((a) => a.id !== 'P' && !a.dead).flatMap((a) => a.routes).filter((x) => x.st && ((x.a === r.a && x.b === r.b) || (x.a === r.b && x.b === r.a))).map((x) => x.p.E));
  T.ok(r.p.E <= minP * 1.02, `aggressiv: ${r.p.E} mot konkurrentens ${minP}`);
  T.ok(S.mgrCost(r, 1995) > 0, 'kostar');
  P.inv.admin = 3; T.ok(!S.mgrOn(P, r), 'bara på Högsta');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.routes.find((x) => x.id === r.id).mgr, 'agg', 'strategin sparas');
});
T.test('0.3: Frågar först – assistenternas ändringar blir förslag som du godkänner', () => {
  const g = game(1995, 7), P = g.al.P;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const p1 = S.newPlane(g, P, t, g.m, 'std'), B = S.mainAirport('lon', 1995);
  const r = S.addRoute(g, P, P.home, B, [p1.id], 1, S.suggestPrices(P.home, B, 1995));
  r.p.E = Math.round(r.p.E * 0.5);
  P.inv.admin = 4; P.ask = true;
  const e0 = r.p.E, f0 = r.freq;
  for (let i = 0; i < 6 && !(g.props || []).length; i++) { S.stepMonth(g); g.pending = []; }
  T.ok((g.props || []).length > 0, 'förslag finns');
  T.eq(r.p.E === e0 && r.freq === f0, true, 'inget ändrat utan ja');
  const back = ST.validate(JSON.parse(ST.pack(g)));
  T.eq(back.props.length, g.props.length, 'förslagen sparas'); T.eq(back.al.P.ask, true, 'inställningen sparas');
  T.ok(S.approveProps(g) > 0 && (r.p.E !== e0 || r.freq !== f0), 'godkänt = utfört');
  T.eq(g.props.length, 0, 'listan tom');
  T.ok(S.asstCost(P, 1995) > 0, 'assistenterna kostar per linje');
  P.asst = false; T.eq(S.asstCost(P, 1995), 0, 'avstängda kostar inget');
});
T.test('0.3: råd om satsningar – höj service när ryktet sjunker, sänk marknadsföring när kännedomen är hög', () => {
  const g = game(1995, 9), P = g.al.P;
  S.stepMonth(g);
  P.inv.admin = 4; P.inv.service = 2; P.rep = 30;
  P.inv.marketing = 4; for (const cc of Object.keys(P.aware)) P.aware[cc] = 0.95;
  const B = S.mainAirport('lon', 1995), t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 1, S.suggestPrices(P.home, B, 1995));
  P.aware[W.airports[B].cc] = 0.95; P.aware[W.airports[P.home].cc] = 0.95;
  g.advice = []; S.advise(g, P, 1995);
  const sv = g.advice.find((a) => a.kind === 'inv' && a.k === 'service');
  T.ok(sv && sv.d === 1, 'höj service');
  T.ok(S.applyAdvice(g, sv.id) && P.inv.service === 3, 'utfört');
  g.advice = []; for (let i = 0; i < 5 && !g.advice.some((a) => a.k === 'marketing'); i++) S.advise(g, P, 1995);
  const mk = g.advice.find((a) => a.kind === 'inv' && a.k === 'marketing');
  T.ok(mk && mk.d === -1, 'sänk marknadsföring');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((a) => a.kind === 'inv' && a.k === 'marketing'), 'sparas');
});
