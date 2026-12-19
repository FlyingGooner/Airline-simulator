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
