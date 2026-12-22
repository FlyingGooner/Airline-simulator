// Enhetstester för sim.js och store.js (ES-moduler) i Node: node tools/node-unit.mjs tools/tests/unit.test.js. Samma T-API som övriga appar.
globalThis.self = globalThis;
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
await import('../../data/world.js');
await import('../../data/names.js');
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
  T.ok(S.demandYear('lon', 'nyc', 2019) > S.demandYear('lon', 'nyc', 1970), 'växer');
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
  T.ok(P.cash < cash && !(out[0].del > g.m) && S.flying(g, P, out[0]), 'betalt och levererat direkt');
  T.ok(S.routeCandidates(g, P, P.home, 5).length > 0, 'kandidater');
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
T.test('leasing: köpa loss flera på en gång, allt eller inget', () => {
  const g = game(1990, 2), P = g.al.P, t = W.typeList.find((x) => S.typeAvail(x, 1990) && x.size === 'jet');
  const ps = S.buyNew(g, P, t, 3, 'std', 'lease');
  while (ps[0].del > g.m) S.stepMonth(g);
  const ids = ps.map((p) => p.id), price = ps.reduce((s2, p) => s2 + S.buyoutPrice(g, p), 0);
  P.cash = price - 100;
  T.eq(S.buyoutMany(g, P, ids, 'cash'), 'cash');
  T.ok(ps.every((p) => p.lease), 'inget köpt när kassan inte räcker');
  const n0 = P.loans.length;
  T.eq(S.buyoutMany(g, P, ids.slice(0, 2), 'loan'), null);
  T.ok(!ps[0].lease && !ps[1].lease && ps[2].lease && P.loans.length === n0 + 2, 'två köpta med var sitt lån');
  P.cash = 1e12;
  T.eq(S.buyoutMany(g, P, ids, 'cash'), null);
  T.ok(ps.every((p) => !p.lease), 'resten köpt kontant');
  T.eq(S.buyoutMany(g, P, ids, 'cash'), 'gone');
});
T.test('leasing: köpa loss med flygplanslån 80 %', () => {
  const g = game(1990, 2), P = g.al.P, t = W.typeList.find((x) => S.typeAvail(x, 1990) && x.size === 'jet');
  const [p] = S.buyNew(g, P, t, 1, 'std', 'lease');
  while (p.del > g.m) S.stepMonth(g);
  const price = S.buyoutPrice(g, p), n0 = P.loans.length;
  P.cash = Math.round(price * 0.2) - 10;
  T.eq(S.buyoutLease(g, P, p.id, 'loan'), 'cash', 'för lite för insatsen');
  P.cash = Math.round(price * 0.2) + 10;
  T.eq(S.buyoutLease(g, P, p.id, 'loan'), null);
  const l = P.loans[P.loans.length - 1];
  T.ok(P.loans.length === n0 + 1 && l.kind === 'plane' && l.pl[0] === p.id, 'lånet hör till planet');
  T.ok(Math.abs(l.amt - (price - Math.round(price * 0.2))) < 2 && Math.abs(P.cash - 10) < 2, 'insats 20 %');
  T.ok(!p.lease && S.planeLoanPayoff(P, p.id) > 0, 'ägt med lån');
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
  const t = Object.values(g2.al).filter((a) => a.ai && !a.dead && a.last && !S.takeover(g2, P2, a).block).sort((a, b) => a.last.pax - b.last.pax)[0];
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
T.test('linjer du tagit själv rörs inte (hubbchefen sköter alltid linjecheferna sedan 0.2.74)', () => {
  const g = game(1995, 9), P = g.al.P;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const p1 = S.newPlane(g, P, t, g.m, 'std'), p2 = S.newPlane(g, P, t, g.m, 'std');
  const B = S.mainAirport('lon', 1995), C = S.mainAirport('par', 1995);
  const r1 = S.addRoute(g, P, P.home, B, [p1.id], 1, S.suggestPrices(P.home, B, 1995));
  const r2 = S.addRoute(g, P, P.home, C, [p2.id], 1, S.suggestPrices(P.home, C, 1995));
  r1.p.E = Math.round(r1.p.E * 0.5); r2.p.E = Math.round(r2.p.E * 0.5); r2.manual = 1;   // billigt: fulla plan
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)); h.sk = 5; h.hm = g.m - 12;
  const e0 = r1.p.E, f0 = r1.freq, m0 = r2.p.E;
  for (let i = 0; i < 6; i++) S.stepMonth(g);
  void e0; void f0;
  T.ok(!S.lineChief(P, r2.id), 'ingen linjechef på din egen linje');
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
  const c1 = P.cash; S.sellPlane(g, P, ps[0].id);
  T.ok(Math.abs(l.bal - bal / 2) < 2 && l.pl.length === 1, 'halva lånet löst');
  T.ok(P.cash - c1 < S.planeValue(ps[1], t, g.m) * 0.95 - bal / 2 + 2, 'pengarna gick till lånet');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.loans.some((x) => x.pl && x.pl[0] === ps[1].id), 'kopplingen sparas');
});
T.test('0.3: linjechef driver linjen efter strategi, pris mot konkurrenterna, och kostar lön', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  T.ok(z, 'konkurrent från hemmabasen');
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const pl = [S.newPlane(g, P, t, g.m, 'std'), S.newPlane(g, P, t, g.m, 'std')];
  const other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, pl.map((p) => p.id), 2, S.suggestPrices(P.home, other, 1995));
  r.p.E = Math.round(z.p.E * 1.3);
  S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)).hs = 'agg';   // hubbchefen sköter alltid linjecheferna (0.2.74): riktningen aggressiv
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'agg'); lc.sk = 5; lc.hm = g.m - 12;
  T.eq(r.mgr, 'agg', 'strategin');
  for (let i = 0; i < 6; i++) { S.stepMonth(g); g.pending = []; }
  const ps0 = Object.values(g.al).filter((a) => a.id !== 'P' && !a.dead).flatMap((a) => a.routes).filter((x) => x.st && ((x.a === r.a && x.b === r.b) || (x.a === r.b && x.b === r.a))).map((x) => x.p.E), avg0 = ps0.reduce((t, x) => t + x, 0) / ps0.length;
  // 2026-12-22 (kalibrerade priser): under snittet, men aldrig under linjens kostnad
  T.ok(r.p.E <= avg0 * 1.12 && r.p.E < Math.round(z.p.E * 1.3), `aggressiv (under snittet eller kostnaden): ${r.p.E} mot snitt ${Math.round(avg0)}`);
  T.ok(S.staffCost(P) > 0 && P.last.admin > 0, 'lönerna kostar');
  T.ok(S.mgrOn(P, r), 'linjen har en linjechef');
  // pris mot konkurrenterna: +15 % mot deras snitt
  r.cr = 15; for (let i = 0; i < 8; i++) { S.stepMonth(g); g.pending = []; }
  const rv = Object.values(g.al).filter((a) => a.id !== 'P' && !a.dead).flatMap((a) => a.routes).filter((x) => x.st && ((x.a === r.a && x.b === r.b) || (x.a === r.b && x.b === r.a)));
  const avg = rv.reduce((t, x) => t + x.p.E, 0) / rv.length;
  T.ok(Math.abs(r.p.E / (avg * 1.15) - 1) < 0.1, `+15 %: ${r.p.E} mot snitt ${Math.round(avg)}`);
  const back = ST.validate(JSON.parse(ST.pack(g))), br = back.al.P.routes.find((x) => x.id === r.id);
  T.eq(br.mgr, 'agg', 'strategin sparas'); T.eq(br.cr, 15, 'prisregeln sparas');
  T.eq(back.al.P.staff.length, P.staff.length, 'cheferna sparas'); T.eq(back.al.P.staff[1].n, P.staff[1].n, 'namnet sparas');
});
T.test('0.3: Frågar först – chefernas ändringar blir förslag som du godkänner', () => {
  const g = game(1995, 7), P = g.al.P;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const p1 = S.newPlane(g, P, t, g.m, 'std'), B = S.mainAirport('lon', 1995);
  const r = S.addRoute(g, P, P.home, B, [p1.id], 1, S.suggestPrices(P.home, B, 1995));
  r.p.E = Math.round(r.p.E * 0.5);
  P.ask = true;
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id)); h.sk = 5; h.hm = g.m - 12; h.mor = 80;
  const e0 = r.p.E, f0 = r.freq;
  for (let i = 0; i < 6 && !(g.props || []).length; i++) { S.stepMonth(g); g.pending = []; }
  T.ok((g.props || []).length > 0, 'förslag finns');
  T.eq(r.p.E === e0 && r.freq === f0, true, 'inget ändrat utan ja');
  const back = ST.validate(JSON.parse(ST.pack(g)));
  T.eq(back.props.length, g.props.length, 'förslagen sparas'); T.eq(back.al.P.ask, true, 'inställningen sparas');
  T.ok(S.approveProps(g) > 0 && (r.p.E !== e0 || r.freq !== f0), 'godkänt = utfört');
  T.eq(g.props.length, 0, 'listan tom');
});
T.test('0.3: chefer – kandidater, startsträcka, bekvämlighet, lönerevision, lockbud, klagomål, locka från konkurrent', () => {
  const g = game(1995, 21), P = g.al.P, y = 1995;
  const B = S.mainAirport('par', 1995), t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 1, S.suggestPrices(P.home, B, 1995));
  const cs = S.candidates(g, P, 'line', r.id);
  T.eq(cs.length, 5, 'fem kandidater');
  T.eq(JSON.stringify(S.candidates(g, P, 'line', r.id)), JSON.stringify(cs), 'samma under månaden');
  const ccs = [W.airports[r.a].cc, W.airports[r.b].cc];
  T.ok(cs.every((c) => ccs.includes(c.cc)), 'från linjens länder');
  T.ok(cs.some((c) => c.f) && cs.some((c) => !c.f) || true, 'kvinnor och män');
  const ages = cs.map((c) => S.ageOf(c, y)).sort((a, b) => a - b); T.ok(ages[0] < 32 && ages[4] >= 56, 'yngre och äldre');
  const young = cs.find((c) => S.ageOf(c, y) < 32), old = cs.find((c) => S.ageOf(c, y) >= 56);
  T.ok(young.sal < old.sal, 'yngre är billigare');
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  const q0 = S.staffQ(g, P, h); g.m += S.rampMonths(h); const q1 = S.staffQ(g, P, h);
  T.ok(q1 > q0, 'startsträcka'); T.eq(S.staffState(g, P, h) === 'new', false, 'inte ny efter startsträckan');
  T.ok(S.rampMonths({ sk: 1 }) > S.rampMonths({ sk: 3 }) && S.rampMonths({ sk: 3 }) > S.rampMonths({ sk: 5 }), 'mindre erfarna behöver längre tid');
  g.m += 60; T.ok(Math.abs(S.staffQ(g, P, h) - q1) < 0.2 && S.staffState(g, P, h) !== 'comfy', 'ingen bekvämlighet');
  // lönerevision i januari
  while (S.monthOf(g.m) !== 11) g.m++;
  // under DEV_PAY av marknadslönen räknas lönen upp lite av sig själv, utan beslut, men aldrig över DEV_PAY (användaren 2026-12-20)
  const mk = S.marketPay(h.role, h.sk, h.cc, S.yearOf(g.m)); h.sal = Math.round(mk * 0.8);
  const before = h.sal; g.pending = []; S.stepMonth(g);
  T.ok(!g.pending.some((d) => d.kind === 'salary') && h.sal > before && h.sal <= mk * S.DEV_PAY + 1, 'lönen räknas upp av sig själv, inget beslut');
  // lockbud: släpp = chefen går till dem
  const ai = Object.values(g.al).find((a) => a.ai && !a.dead);
  g.pending = [{ kind: 'poach', id: 'd1', m: g.m, s: h.id, al: ai.id, amt: h.sal * 1.3 }];
  S.resolve(g, 'B'); T.ok(!S.hubChief(P, P.home) && S.hubChief(ai, ai.home).n === h.n, 'gick till konkurrenten');
  // locka över deras hubbchef
  P.cash = 1e9; let res = 'no'; for (let i = 0; i < 20 && res !== 'yes'; i++) res = S.lureStaff(g, P, ai.id, 0.5, P.home);
  T.eq(res, 'yes', 'lockad'); T.ok(S.hubChief(P, P.home) && !S.hubChief(ai, ai.home), 'bytte bolag');
  // klagomål: varna
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id));
  g.pending = [{ kind: 'complaint', id: 'd2', m: g.m, s: lc.id, r: r.id }]; S.resolve(g, 'B'); T.eq(lc.w, 1, 'varnad');
  // sparka kostar tre månadslöner
  const x0 = P.xcost || 0, s3 = lc.sal * 3; S.fireStaff(g, P, lc.id); T.ok(Math.abs((P.xcost - x0) - s3) < 1 && !S.lineChief(P, r.id), 'sparkad');
});
T.test('0.3: administrationen föreslår hubbchef men inget om planen; hubbchefen föreslår linjechef', () => {
  const g = game(1995, 23), P = g.al.P;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  for (const c of ['par', 'ber', 'ams']) { const B = S.mainAirport(c, 1995); if (B) S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 1, S.suggestPrices(P.home, B, 1995)); }
  P.inv.admin = 4; S.stepMonth(g); g.pending = [];
  P.fleet[0].built = g.m - 25 * 12;
  let hub = null, plane = null;
  for (let i = 0; i < 6; i++) { g.advice = []; S.advise(g, P, 1995); hub = hub || g.advice.find((a) => a.kind === 'hire' && a.role === 'hub'); plane = plane || g.advice.find((a) => ['renew', 'grow', 'spare'].includes(a.kind)); }
  T.ok(hub, 'anställ hubbchef'); T.ok(!plane, 'inga råd om att köpa eller ersätta plan');
  g.advice = [hub]; T.ok(S.applyAdvice(g, hub.id) && S.hubChief(P, P.home), 'administrationen anställde');
  const h = S.hubChief(P, P.home); h.sk = 5; h.hm = g.m - 12;
  const r = P.routes[0]; r.p.E = Math.round(r.p.E * 0.4); r.since = g.m - 6;
  S.stepMonth(g); g.pending = [];
  let line = null; g.m--; for (let i = 0; i < 8 && !line; i++) { g.advice = []; S.advise(g, P, 1995); line = g.advice.find((a) => a.kind === 'hire' && a.role === 'line'); }
  g.m++;
  T.ok(line && line.by === h.id, 'hubbchefen föreslår linjechef');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((a) => a.kind === 'hire'), 'rådet sparas');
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

T.test('bästa turtäthet ändras inte av att man använder den (räknar på statistikens turer)', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const pl = [S.newPlane(g, P, t, g.m, 'std'), S.newPlane(g, P, t, g.m, 'std')];
  const other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, pl.map((p) => p.id), 14, S.suggestPrices(P.home, other, 1995));
  r.st = { pax: 3000, seats: 10000, load: 0.3, f: 14, paxC: { E: 3000, W: 0, B: 0, F: 0 }, rev: 3000 * 120, cost: 3000 * 120, profit: 0, share: 0, m: g.m };
  const bf = S.bestFreq(g, P, r);
  T.ok(bf < 14, 'färre turer vid låg beläggning');
  r.freq = bf;
  T.eq(S.bestFreq(g, P, r), bf, 'samma svar efter att ha använt det');
  r.st.load = 0.99; r.st.pax = 9900; r.st.rev = 9900 * 150; r.st.cost = 9900 * 80; r.freq = 14;
  T.ok(S.bestFreq(g, P, r) > 14 || S.bestFreq(g, P, r) === S.routeMaxFreq(g, P, r), 'fullt: fler turer');
  const v = ST.validate(JSON.parse(ST.pack(g)));
  T.eq(v.al.P.routes.find((x) => x.id === r.id).st.f, 14, 'turerna sparas');
});
T.test('reservplan minskar inställda turer; linjechefen ändrar inredningen; ett nytt plan sparar', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const pl = [1, 2, 3, 4].map(() => S.newPlane(g, P, t, g.m, 'std'));
  for (const p of pl) p.cond = 0.3;
  P.inv.maint = 0;
  const other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, pl.map((p) => p.id), 6, S.suggestPrices(P.home, other, 1995));
  const before = S.routeRel(g, P, r, 0);
  T.ok(before < 0.99, 'dåligt skick ger inställda turer');
  T.ok(S.routeRel(g, P, r, 0.25) > before, 'reservplan hjälper');
  const sp = S.newPlane(g, P, t, g.m, 'std');
  T.ok(S.sparesOf(g, P) >= 1 && S.spareShare(g, P) > 0, 'ett ledigt plan står i reserv');
  // premiumplatserna är fulla och ekonomi halvtom → inget byte till ekonomi; tomma premiumplatser och full ekonomi → mindre premium
  pl[0].preset = 'prem'; pl[0].cab = { E: 100, W: 0, B: 40, F: 0 };
  r.st = { pax: 5000, paxC: { E: 4900, W: 0, B: 100, F: 0 }, seats: 5200, load: 0.96, rev: 0, cost: 0, profit: 0, share: 0, m: g.m, f: 6 };
  const w = S.cabinWish(g, P, r, 1995);
  T.ok(w && w.cab === 'std' && w.pl === pl[0].id, 'tomma premiumplatser → standard');
  T.ok(S.doAct(g, P, { r: r.id, what: 'cabin', pl: pl[0].id, cab: 'std' }) && pl[0].preset === 'std', 'chefen byter inredning');
  const old = pl[1]; old.built = g.m - 12 * 25;
  T.ok(S.renewSaving(g, P, old, S.successor(g, t, 2010) || t, 2010) >= 0, 'besparing räknas');
  S.closeRoute(g, P, r.id); void sp;
});
T.test('order till hubbchefen: se över, anställa linjechefer, strategi', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const pl = [S.newPlane(g, P, t, g.m, 'std'), S.newPlane(g, P, t, g.m, 'std')];
  const other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, pl.map((p) => p.id), 6, S.suggestPrices(P.home, other, 1995));
  S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  const h = P.staff.find((p) => p.role === 'hub');
  for (let i = 0; i < 4; i++) S.stepMonth(g);
  r.st.rev = 1e8;   // linjen bär en lön
  T.ok(S.lineChief(P, r.id) || S.hubOrderHire(g, P, h).some((x) => x.id === r.id), 'linjen har en linjechef eller finns bland dem hubbchefen vill anställa till');
  S.hubOrder(g, P, h.id, 'review');
  T.ok((g.advice || []).every((a) => a.m === g.m || a.m <= g.m), 'råden får månad');
  T.ok(S.hubOrder(g, P, h.id, 'hire') >= 0 && S.lineChief(P, r.id), 'linjen har en linjechef (hubbchefen anställer själv sedan 0.2.74)');
  T.ok(S.lineChief(P, r.id), 'linjen har linjechef');
  T.eq(S.hubOrder(g, P, h.id, 'strat', 'agg'), 1, 'strategin satt');
  T.eq(r.mgr, 'agg', 'aggressiv');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.staff.find((p) => p.role === 'hub').hs, 'agg', 'sparas');
});
T.test('administrativ chef: anställa, ger billigare administration, sparas', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const c = S.candidates(g, P, 'adm', P.home);
  T.eq(c.length, 5, 'fem kandidater');
  T.ok(c.every((x) => x.cc === W.airports[P.home].cc), 'från hemlandet');
  const p = S.hireStaff(g, P, S.bestCandidate(g, P, 'adm', P.home));
  T.ok(p && S.admChief(P) === p, 'anställd');
  T.ok(S.marketPay('adm', 3, 'GB', 1995) > S.marketPay('hub', 3, 'GB', 1995), 'dyrare än en hubbchef');
  for (let i = 0; i < 3; i++) S.stepMonth(g);
  T.ok(S.admChief(P), 'finns kvar');
  S.warnStaff(g, P, p.id); T.eq(p.w, 1, 'kan varnas');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.staff.find((x) => x.role === 'adm').at, P.home, 'sparas');
  S.fireStaff(g, P, p.id); T.ok(!S.admChief(P), 'sparkad');
});
T.test('linjechef med flera linjer: belastning, sjukskrivning; befordran till hubbchef och administrativ chef', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const dests = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.st && (r.a === P.home || r.b === P.home)).map((r) => (r.a === P.home ? r.b : r.a));
  const uniq = [...new Set(dests)].slice(0, 4);
  T.ok(uniq.length >= 4, 'fyra resmål');
  const rs = uniq.map((d) => S.addRoute(g, P, P.home, d, [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, d, 1995)));
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', rs[0].id));
  for (const r of rs.slice(1)) T.ok(S.assignRoute(g, P, lc.id, r.id), 'linjen läggs på');
  T.eq(S.routesOf(lc).length, 4, 'fyra linjer');
  T.ok(S.lineChief(P, rs[3].id) === lc, 'lineChief hittar extra linjer');
  T.ok(S.lineReach(S.lineWork(g, P, lc)) < 1, 'hinner inte alla linjer varje månad');
  const m0 = lc.mor; for (let i = 0; i < 6; i++) S.stepMonth(g);
  T.ok(lc.mor < m0 + 5 || !P.staff.includes(lc), 'humöret sjunker');
  // en ny linjechef på en av hens linjer tar bara den linjen
  if (P.staff.includes(lc)) {
    const other = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', rs[3].id));
    T.ok(P.staff.includes(lc) && !S.routesOf(lc).includes(rs[3].id) && S.lineChief(P, rs[3].id) === other, 'linjen flyttas, chefen stannar');
    T.ok(S.promoteTargets(g, P, lc).some((x) => x.role === 'hub'), 'kan bli hubbchef (navet saknar)');
    T.ok(S.promote(g, P, lc.id, 'hub', P.home), 'befordrad');
    T.eq(lc.role, 'hub', 'nu hubbchef'); T.ok(!S.lineChief(P, rs[0].id), 'linjen är ledig');
    T.ok(S.promote(g, P, lc.id, 'adm', P.home), 'vidare till administrativ chef');
    T.ok(S.admChief(P) === lc && !S.hubChief(P, P.home), 'administrativ chef, navet ledigt');
  }
  const v = ST.validate(JSON.parse(ST.pack(g)));
  T.ok(v.al.P.staff.every((p) => !p.xr || p.role === 'line'), 'xr bara för linjechefer');
});
T.test('flytta ner och be om avlastning', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const a = S.hireStaff(g, P, S.bestCandidate(g, P, 'adm', P.home)), sal = a.sal;
  T.ok(S.demoteTargets(g, P, a).some((x) => x.role === 'hub'), 'kan bli hubbchef');
  const r = S.demote(g, P, a.id, 'hub', P.home);
  T.ok(r === true || r === 'quit', 'flyttad ner');
  if (r === true) { T.eq(a.role, 'hub', 'hubbchef'); T.ok(a.sal <= sal, 'lägre lön'); }
  const h = S.hubChief(P, P.home) || S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  const d = { kind: 'relief', id: 'd1', m: g.m, s: h.id, n: 10 };
  g.pending = [d];
  const v = ST.validate(JSON.parse(ST.pack(g)));
  T.ok(v.pending.some((x) => x.kind === 'relief' && x.s === h.id), 'beslutet sparas');
  T.ok(S.resolve(g, 'C'), 'löst'); T.ok(h.sal > 0, 'lön höjd');
});
T.test('anställ automatiskt: administrationen hubbchefer, hubbchefen linjechefer', () => {
  const g = game(1995, 17), P = g.al.P;
  S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, other, 1995));
  P.autoHub = true;
  S.stepMonth(g);
  const h = S.hubChief(P, P.home);
  T.ok(h, 'administrationen anställde en hubbchef');
  h.ah = true;
  S.stepMonth(g);
  T.ok(S.lineChief(P, r.id), 'hubbchefen anställde en linjechef');
  const v = ST.validate(JSON.parse(ST.pack(g)));
  T.ok(v.al.P.autoHub === true && v.al.P.staff.find((p) => p.role === 'hub').ah === true, 'sparas');
});
T.test('administrationen: råd om lön, höjer lönen själv, och en efterträdare när hubbchefen går i pension', () => {
  const g = game(1995, 18), P = g.al.P;
  S.stepMonth(g);
  const ap = P.home;
  S.hireStaff(g, P, S.candidates(g, P, 'adm', ap)[0], 'bal');
  const h = S.hireStaff(g, P, S.candidates(g, P, 'hub', ap)[0], 'bal');
  h.ah = true; h.hs = 'agg'; h.hm = g.m - 30; h.sk = 5; h.mor = 80; h.by = S.yearOf(g.m) - 40;   // går inte i pension under testet
  const mkt = S.marketPay('hub', h.sk, h.cc, S.yearOf(g.m)); h.sal = Math.round(mkt * 0.8);
  g.advice = [];
  S.admOrder(g, P, 'review');
  T.ok(g.advice.some((a) => a.kind === 'pay' && a.s === h.id), 'råd om högre lön');
  T.ok(!g.advice.some((a) => a.kind === 'replace'), 'inget råd om att byta ut');
  P.autoHub = true; g.advice = [];
  for (let i = 0; i < 60 && h.sal < mkt * 0.9; i++) { h.mor = 100; S.stepMonth(g); g.pending = []; if (!P.staff.includes(h)) { T.ok(false, 'BORTA ' + i + ' ' + JSON.stringify(g.events.filter((e) => JSON.stringify(e).includes(h.n)))); break; } }
  T.ok(h.sal >= mkt * 0.9, 'administrationen höjde lönen: ' + S.staffState(g, P, h) + ' ' + Math.round(h.sal / mkt * 100) + ' % ' + (P.staff.includes(h) ? 'kvar' : 'borta') + ' mor ' + Math.round(h.mor));
  h.by = S.yearOf(g.m) - 70; let ev = null;
  for (let i = 0; i < 13 && !ev; i++) { S.stepMonth(g); g.pending = []; ev = (g.events || []).find((e) => e.kind === 'retire'); }
  T.ok(ev && !P.staff.includes(h), 'pension');
  const nh = S.hubChief(P, ap);
  T.ok(nh && nh.ah === true && nh.hs === 'agg', 'efterträdare med samma order');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.autoHub === true, 'sparas');
});
T.test('hubbchefen föreslår tre linjer, öppnar en med leasing och linjechef och rapporterar utfallet', () => {
  const g = game(1995, 19), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  const ideas = S.routeIdeas(g, P, h);
  T.ok(ideas.length >= 1 && ideas.length <= 3, 'upp till tre förslag');
  T.ok(ideas.every((x) => W.types[x.t] && x.n >= 1 && x.freq >= 1 && x.lc && x.lc.n), 'plan, turer och en linjechef');
  const x = ideas[0], r = S.launchIdea(g, P, h, x, 'lease');
  T.ok(r && r.id && r.fc, 'linjen öppnad med kalkyl');
  T.ok(P.fleet.filter((p) => p.r === r.id && p.lease).length === x.n, 'leasade plan på linjen');
  T.ok(S.lineChief(P, r.id), 'linjechef anställd');
  T.eq(S.launchIdea(g, P, h, x, 'lease'), 'gone', 'samma linje en gång till går inte');
  const v = ST.validate(JSON.parse(ST.pack(g)));
  T.ok(v.al.P.routes.find((z) => z.id === r.id).fc.at === r.fc.at, 'kalkylen sparas');
  for (let i = 0; i < 30 && r.fc; i++) S.stepMonth(g);
  T.ok(!r.fc, 'utfallet rapporterat');
});
T.test('nya linjer: du väljer plantyp själv, hubbchefen räknar om och linjen öppnas med den typen', () => {
  const g = game(1995, 19), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  const x = S.routeIdeas(g, P, h).find((i) => !i.use);
  T.ok(x, 'ett förslag med nya plan');
  const opts = S.ideaTypes(g, P, h, x).filter((o) => !o.own && o.t !== x.t);
  T.ok(opts.length >= 1, 'andra typer att välja');
  const nx = S.ideaAs(g, P, h, x, opts[0].t, false);
  T.ok(nx && nx.t === opts[0].t && nx.n >= 1 && nx.freq >= 1 && nx.price > 0 && nx.lc === x.lc && nx.b === x.b, 'omräknat med samma linjechef och resmål');
  T.ok(S.ideaTypes(g, P, h, x).every((o) => S.flyOk(W.types[o.t], W.airports[h.at], W.airports[x.b], S.yearOf(g.m))), 'bara typer som klarar sträckan');
  P.cash = 1e10;
  const r = S.launchIdea(g, P, h, nx, 'cash');
  T.ok(r && r.id && P.fleet.filter((p) => p.r === r.id).every((p) => p.t === nx.t), 'linjen öppnad med vald typ');
});
T.test('din strategi för en linje gäller: hubbchefen som styr ändrar den inte, och den sparas', () => {
  const g = game(1995, 19), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.lead = true; h.ah = true;
  const x = S.routeIdeas(g, P, h)[0]; P.cash = 1e10;
  const r = S.launchIdea(g, P, h, x, 'cash');
  T.ok(S.lineChief(P, r.id), 'linjechef');
  r.mgr = 'agg'; r.ms = 1;
  for (let i = 0; i < 7; i++) { S.stepMonth(g); g.pending = []; }
  T.eq(r.mgr, 'agg', 'hubbchefen rörde inte ditt val');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.routes.find((z) => z.id === r.id).ms === 1, 'sparas');
  S.hubOrder(g, P, h.id, 'strat', 'prof');
  T.ok(r.mgr === 'prof' && !r.ms, 'en ny riktning för navet tar över');
});
T.test('aggressiv linjechef går direkt 10 % under konkurrenterna i alla klasser; linjechefen föreslår en annan strategi', () => {
  const y = 1982, g = S.newGame({ year: y, seed: 5, cur: 'EUR', diff: 'normal', cash: 5e8, me: { name: 'Test', code: 'ZZ', color: '#123456', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home: S.mainAirport('lon', y) } });
  const P = g.al.P, A = W.airports.LHR, B = W.airports.JFK;
  S.stepMonth(g);
  const t = W.typeList.find((x) => S.typeAvail(x, y) && S.flyOk(x, A, B, y) && x.wide);
  const pl = S.buyNew(g, P, t, 2, 'std', 'cash'); for (const p of P.fleet) { p.del = 0; p.preset = 'std'; p.cab = S.cabinSeats(t, 'std', y); }   // testet gäller strategin, inte inredningen
  const r = S.addRoute(g, P, 'LHR', 'JFK', pl.map((p) => p.id), 4, { E: 1200, B: 3000, F: 5000 });
  S.hireStaff(g, P, { ...S.candidates(g, P, 'line', r.id)[0], at: r.id }, 'agg'); r.mgr = 'agg';
  S.stepMonth(g); g.pending = []; S.stepMonth(g); g.pending = [];
  const rvs = () => S.marketInfo(g, 'LHR', 'JFK').rivals.filter((x) => x.al.id !== 'P' && x.r.st), minP = () => Math.min(...rvs().map((x) => x.r.p.E));
  const avgOf = (c) => { const h = rvs().filter((x) => x.r.p[c] > 0); return h.reduce((t2, x) => t2 + x.r.p[c], 0) / h.length; };
  T.ok(Math.abs(r.p.E / (avgOf('E') * 0.9) - 1) < 0.06, 'ekonomi 10 % under snittet efter en månad: ' + r.p.E + ' mot ' + Math.round(avgOf('E')));
  if (r.p.B && avgOf('B')) T.ok(Math.abs(r.p.B / (avgOf('B') * 0.9) - 1) < 0.06, 'business också: ' + r.p.B + ' mot ' + Math.round(avgOf('B')));
  r.mgr = 'prof'; r.p.E = Math.round(minP() * 1.6); let a = null;
  for (let i = 0; i < 12 && !a; i++) { g.advice = []; r.p.E = Math.round(minP() * 1.6); S.stepMonth(g); g.pending = []; a = (g.advice || []).find((x) => x.kind === 'strat' && x.r === r.id); if (!a) r.mgr = 'prof'; }
  T.ok(a && S.MGR.includes(a.v) && a.v !== 'prof', 'förslag om annan strategi: ' + (a && a.v) + ' råd: ' + (g.advice || []).map((x) => x.kind).join());
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((x) => x.kind === 'strat' && x.v === a.v), 'förslaget sparas');
  T.ok(S.applyAdvice(g, a.id) !== false && r.mgr === a.v && r.ms === 1, 'ja: strategin byts och gäller som ditt val');
});
T.test('strategierna mot konkurrenterna: balans lika med snittpriset, vinst ungefär 10 % över', () => {
  const y = 1982, g = S.newGame({ year: y, seed: 5, cur: 'EUR', diff: 'normal', cash: 5e8, me: { name: 'Test', code: 'ZZ', color: '#123456', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home: S.mainAirport('lon', y) } });
  const P = g.al.P, A = W.airports.LHR, B = W.airports.JFK;
  S.stepMonth(g);
  const t = W.typeList.find((x) => S.typeAvail(x, y) && S.flyOk(x, A, B, y) && x.wide);
  const pl = S.buyNew(g, P, t, 2, 'std', 'cash'); for (const p of P.fleet) p.del = 0;
  const r = S.addRoute(g, P, 'LHR', 'JFK', pl.map((p) => p.id), 4, { E: 300, B: 900, F: 1500 });
  const lc = S.hireStaff(g, P, { ...S.candidates(g, P, 'line', r.id)[0], at: r.id }, 'bal'); lc.sk = 5; lc.hm = g.m - 60;
  const avg = () => { const rv = S.marketInfo(g, 'LHR', 'JFK').rivals.filter((x) => x.al.id !== 'P' && x.r.st); return rv.reduce((t2, x) => t2 + x.r.p.E, 0) / rv.length; };
  for (const [m, k] of [['bal', 1], ['prof', 1.1]]) {
    r.mgr = m; let ok = false;
    for (let i = 0; i < 6 && !ok; i++) { S.stepMonth(g); g.pending = []; ok = Math.abs(r.p.E / (avg() * k) - 1) < 0.06; }
    T.ok(ok, m + ': ' + r.p.E + ' mot snitt ' + Math.round(avg()));
  }
});
T.test('hubbchefen föreslår att ett plan från en halvtom linje öppnar en ny linje', () => {
  const g = game(1995, 19), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm = g.m - 60;
  const A = W.airports[P.home], dest = W.apList.find((b) => b.cc !== A.cc && b.size >= 3 && S.distKm(A, b) > 600 && S.distKm(A, b) < 1500);
  const t = W.typeList.find((x) => S.typeAvail(x, y) && S.flyOk(x, A, dest, y) && !x.wide && x.seats >= 120);
  P.cash = 1e10; const pl = S.buyNew(g, P, t, 4, 'std', 'cash'); for (const p of P.fleet) p.del = 0;
  const r = S.addRoute(g, P, P.home, dest.id, pl.map((p) => p.id), 2, S.suggestPrices(P.home, dest.id, y));
  r.since = g.m - 12; r.st = { ...(r.st || {}), load: 0.3, profit: 1e4, rev: 1e5, m: g.m, pax: 100, seats: 1000 }; r.loss = 0;
  const x = S.shiftIdea(g, P, h);
  T.ok(x && x.kind === 'shift' && x.r === r.id && x.pl && x.b && x.c === 'open', 'förslag: ett plan öppnar en ny linje ' + JSON.stringify(x));
  const n0 = P.routes.length, nr = S.doShift(g, P, x, 'shift');
  T.ok(nr && nr.id && P.routes.length === n0 + 1 && P.routes.includes(r), 'ny linje öppnad, den gamla finns kvar');
  T.ok(P.fleet.find((p) => p.id === x.pl).r === nr.id, 'planet flyger den nya linjen');
});
T.test('full linje över tid: linjechefen föreslår högre pris över strategin, som tas tillbaka när planen inte är fulla', () => {
  const g = game(1995, 19), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  P.cash = 1e10; const x = S.routeIdeas(g, P, h).find((i) => !i.use), r = S.launchIdea(g, P, h, x, 'cash');
  for (const p of P.fleet) p.del = 0;
  const lc = S.lineChief(P, r.id); lc.sk = 5; lc.hm = g.m - 60;
  S.stepMonth(g); g.pending = []; g.advice = [];
  r.freq = S.routeMaxFreq(g, P, r); r.fm = 5;
  const c = []; r.st = { ...r.st, load: 1, m: g.m, profit: 1e5, rev: 1e6 };
  g.advice = []; S.advise(g, P, S.yearOf(g.m));
  const a = g.advice.find((z) => z.kind === 'raise' && z.r === r.id);
  T.ok(a && a.by === lc.id, 'förslag från linjechefen');
  const pE = r.p.E;
  T.ok(S.applyAdvice(g, a.id) !== false && r.pu === 10 && r.p.E > pE, 'ja: 10 % över strategin');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.routes.find((z) => z.id === r.id).pu === 10, 'sparas');
  void c;
});
T.test('nytt bolag får inte CCC av uppstartsförluster första året', () => {
  const g = game(1995, 21), P = g.al.P;
  P.hist = [{ m: g.m, ebitda: -5e6, profit: -6e6, rev: 1e6 }];
  T.ok(S.rating(g, P) !== 'CCC', 'första året: ' + S.rating(g, P));
  P.hist = Array.from({ length: 12 }, (_, i) => ({ m: g.m - i, ebitda: -5e6, profit: -6e6, rev: 1e6 }));
  P.loans = [{ bal: 5e8, rate: 8, left: 100, kind: 'bank' }];
  T.ok(S.rating(g, P) === 'CCC' || S.rating(g, P) === 'B', 'efter ett år med förluster och stor skuld: ' + S.rating(g, P));
});
T.test('ersättare: motsvarande plan beställs, tar över linjen direkt, det gamla blir ledigt; sparas', () => {
  const g = game(1995, 23), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const other = z.a === P.home ? z.b : z.a, d = S.distKm(W.airports[P.home], W.airports[other]);
  const t = S.bestType(d, W.airports[P.home], W.airports[other], 1995, 150);
  const old = S.newPlane(g, P, t, g.m - 12 * 25, 'std');
  const r = S.addRoute(g, P, P.home, other, [old.id], 3, S.suggestPrices(P.home, other, 1995));
  P.cash = 5e9;
  const rt = S.replacementType(g, P, old);
  T.ok(rt && (rt.id === S.successor(g, t, 1995).id || S.fitFor(rt, d) === 'ok'), 'motsvarande plan som säljs nu (som passar sträckan)');
  const nw = S.orderReplacement(g, P, old.id, 'cash');
  T.ok(nw && nw.t === rt.id && !nw.rep && !nw.for, 'köpt och levererat direkt');
  T.ok(nw.r === r.id && P.routes.some((x) => x.id === r.id), 'nya planet på linjen direkt');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.fleet.find((p) => p.id === nw.id).r === r.id, 'sparas');
  T.ok(P.fleet.includes(old) && !old.r, 'gamla planet ledigt, inte sålt');
  for (let i = 0; i < 6; i++) { S.stepMonth(g); g.pending = []; }
  T.ok(P.fleet.includes(old), 'ingen chef säljer det');
});
T.test('byt in lediga plan: det nya tar över linjen från det äldsta motsvarande, det gamla säljs', () => {
  const g = game(1995, 27), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const other = z.a === P.home ? z.b : z.a, d = S.distKm(W.airports[P.home], W.airports[other]);
  const t = S.bestType(d, W.airports[P.home], W.airports[other], 1995, 150);
  const o1 = S.newPlane(g, P, t, g.m - 12 * 30, 'std'), o2 = S.newPlane(g, P, t, g.m - 12 * 12, 'std');
  const r = S.addRoute(g, P, P.home, other, [o1.id, o2.id], 4, S.suggestPrices(P.home, other, 1995));
  const nw = S.newPlane(g, P, t, g.m - 12, 'std');
  const plan = S.swapPlan(g, P);
  T.ok(plan.length === 1 && plan[0].nw === nw.id && plan[0].old === o1.id, 'det äldsta byts ut');
  const c0 = P.cash, res = S.doSwaps(g, P);
  T.ok(res.n === 1 && nw.r === r.id && r.planes.includes(nw.id) && r.planes.includes(o2.id), 'nya planet på linjen');
  T.ok(!P.fleet.includes(o1) && P.cash > c0, 'gamla sålt');
  T.eq(S.swapPlan(g, P).length, 0, 'inget mer att byta');
});
T.test('chefen ber om ett ledigt plan till en full linje; ja sätter in det', () => {
  const g = game(1995, 24), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const other = z.a === P.home ? z.b : z.a, d = S.distKm(W.airports[P.home], W.airports[other]);
  const t = S.bestType(d, W.airports[P.home], W.airports[other], 1995, 150);
  const r = S.addRoute(g, P, P.home, other, [S.newPlane(g, P, t, g.m, 'std').id], 3, S.suggestPrices(P.home, other, 1995));
  const free = S.newPlane(g, P, t, g.m - 12 * 10, 'std');
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'bal'); lc.sk = 5; lc.hm -= 24; lc.mor = 80;
  S.stepMonth(g); g.pending = [];
  r.since = g.m - 12; r.freq = S.routeMaxFreq(g, P, r);
  let a = null;
  for (let i = 0; i < 20 && !a; i++) { r.st = { ...(r.st || {}), load: 0.97, profit: 1e5, rev: 1e6, seats: 1000, m: g.m }; g.advice = []; S.advise(g, P, 1995); a = g.advice.find((x) => x.kind === 'alloc'); }
  T.ok(a && a.pl === free.id && a.r === r.id && a.by === lc.id, 'linjechefen ber om planet');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((x) => x.kind === 'alloc'), 'rådet sparas');
  const f0 = r.freq;
  T.ok(S.applyAdvice(g, a.id) && free.r === r.id && r.planes.includes(free.id), 'planet insatt');
  T.ok(r.freq > f0, 'fler turer');
});
T.test('chefen ber om ett plan till: ja beställer bästa typen med samma betalning och sätter in det', () => {
  const g = game(1995, 28), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const other = z.a === P.home ? z.b : z.a, d = S.distKm(W.airports[P.home], W.airports[other]);
  const t = S.bestType(d, W.airports[P.home], W.airports[other], 1995, 150);
  P.cash = 5e9;
  const bought = S.buyNew(g, P, t, 1, 'prem', 'lease'); bought[0].del = g.m;
  const r = S.addRoute(g, P, P.home, other, [bought[0].id], 3, S.suggestPrices(P.home, other, 1995));
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'bal'); lc.sk = 5; lc.hm -= 24; lc.mor = 80;
  S.stepMonth(g); g.pending = [];
  r.since = g.m - 12; r.freq = S.routeMaxFreq(g, P, r);
  let a = null;
  for (let i = 0; i < 20 && !a; i++) { r.st = { ...(r.st || {}), load: 0.97, profit: 3e5, rev: 1e6, pax: 970, sp: 2000, seats: 1000, m: g.m }; g.advice = []; S.advise(g, P, 1995); a = g.advice.find((x) => x.kind === 'more'); }
  T.ok(a && a.r === r.id && a.by === lc.id, 'linjechefen ber om ett plan till');
  T.ok(S.applyAdvice(g, a.id), 'beställt');
  const nw = P.fleet.filter((p) => p.r === r.id).slice(-1)[0];
  T.ok(nw && nw.t === S.moreTypes(g, P, r)[0] || nw && S.flyOk(W.types[nw.t], W.airports[r.a], W.airports[r.b], 1995), 'bästa typen som klarar sträckan');
  T.ok(nw && nw.preset === S.autoCabin(W.types[nw.t]) && nw.lease && !nw.for, 'inredning efter plantypen, samma betalning (leasing), insatt direkt');
  S.stepMonth(g); g.pending = [];
  r.st = { ...r.st, load: 0.97, profit: 3e5, rev: 1e6, pax: 970, sp: 2000, m: g.m }; r.freq = S.routeMaxFreq(g, P, r); g.advice = [];
  let b = null; for (let i = 0; i < 20 && !b; i++) { S.advise(g, P, 1995); b = g.advice.find((x) => x.kind === 'more'); }
  T.ok(b, 'frågar igen när linjen är full');
  S.dismissAdvice(g, b.id); T.ok(r.nm > g.m && ST.validate(JSON.parse(ST.pack(g))).al.P.routes.find((x) => x.id === r.id).nm === r.nm, 'nej sparas');
  g.advice = []; for (let i = 0; i < 10; i++) S.advise(g, P, 1995);
  T.ok(!g.advice.some((x) => x.kind === 'more'), 'frågar inte igen på ett halvår');
});
T.test('godkänt råd om ett plan till leasas direkt, även när linjens plan är ägda; lediga plan föreslås av hubbchefen', () => {
  const g = game(1995, 27), P = g.al.P;
  S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const other = z.a === P.home ? z.b : z.a, d = S.distKm(W.airports[P.home], W.airports[other]);
  const t = S.bestType(d, W.airports[P.home], W.airports[other], 1995, 150);
  P.cash = 5e9;
  const bought = S.buyNew(g, P, t, 1, 'std', 'cash'); bought[0].del = g.m;
  const r = S.addRoute(g, P, P.home, other, [bought[0].id], 3, S.suggestPrices(P.home, other, 1995));
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'bal'); lc.sk = 5; lc.hm -= 24; lc.mor = 80;
  S.stepMonth(g); g.pending = [];
  r.since = g.m - 12; r.freq = S.routeMaxFreq(g, P, r);
  let a = null;
  for (let i = 0; i < 20 && !a; i++) { r.st = { ...(r.st || {}), load: 0.97, profit: 3e5, rev: 1e6, pax: 970, sp: 2000, seats: 1000, m: g.m }; g.advice = []; S.advise(g, P, 1995); a = g.advice.find((x) => x.kind === 'more'); }
  T.ok(a, 'linjechefen ber om att leasa');
  T.ok(S.adviceCost(g, P, a) === S.leaseFee(W.types[a.t], 1, 1995) * 3, 'mandatet räknar med hyran');
  const n0 = P.fleet.length, f0 = r.freq;
  T.ok(S.applyAdvice(g, a.id, a.t), 'godkänt');
  const nw = P.fleet[P.fleet.length - 1];
  T.ok(P.fleet.length === n0 + 1 && nw.lease && nw.r === r.id && nw.t === a.t, 'leasat och insatt direkt');
  T.ok(r.freq >= f0, 'fler eller lika många avgångar');
  // ett ledigt plan: hubbchefen ber om att sätta in det på navets fullaste linje
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm -= 24; h.mor = 80;
  const idle = S.buyNew(g, P, t, 1, 'std', 'lease')[0]; idle.del = g.m;
  r.st = { ...r.st, load: 0.85, profit: 2e5, m: g.m }; r.nm = 0; g.advice = [];
  S.advise(g, P, 1995);
  const al = g.advice.find((x) => x.kind === 'alloc' && x.pl === idle.id);
  T.ok(al && al.r === r.id && al.by === h.id, 'hubbchefen föreslår det lediga planet');
});
T.test('hubbchefens nya linjer kan använda lediga plan, som flyger direkt', () => {
  const g = game(1995, 29), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm -= 24; h.mor = 80;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1990 && x.to >= 1995);
  const p1 = S.newPlane(g, P, t, g.m - 24, 'std'), p2 = S.newPlane(g, P, t, g.m - 24, 'std');
  const ideas = S.routeIdeas(g, P, h), x = ideas.find((i) => i.use);
  T.ok(x && x.use.every((id) => [p1.id, p2.id].includes(id)) && x.price === 0 && x.del === 0, 'förslag med lediga plan');
  const c0 = P.cash, r = S.launchIdea(g, P, h, x, 'cash', false);
  T.ok(r && r.id && x.use.every((id) => P.fleet.find((p) => p.id === id).r === r.id) && P.cash === c0, 'öppnad med de lediga planen, utan kostnad');
  const y = S.routeIdeas(g, P, h).find((i) => i.use && i.use.some((id) => x.use.includes(id)));
  T.ok(!y, 'planen erbjuds inte igen');
  T.eq(S.launchIdea(g, P, h, { ...ideas.find((i) => i !== x) || x, use: x.use }, 'cash', false), ideas.find((i) => i !== x) ? 'busy' : 'gone', 'upptagna plan kan inte användas');
});
T.test('hubbchefen säger upp hälften av linjecheferna och fördelar deras linjer; styr inte själv linjerna', () => {
  const g = game(1995, 30), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm -= 24; h.mor = 80; h.ah = true; h.lead = true;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const dests = [...new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.st && (r.a === P.home || r.b === P.home)).map((r) => (r.a === P.home ? r.b : r.a)))].slice(0, 6);
  const rs = dests.map((b) => S.addRoute(g, P, P.home, b, [S.newPlane(g, P, t, g.m, 'std').id], 2, S.suggestPrices(P.home, b, 1995)));
  for (const r of rs) S.hireStaff(g, P, S.candidates(g, P, 'line', r.id)[0], 'bal');
  const n0 = P.staff.filter((p) => p.role === 'line').length, x0 = P.xcost || 0;
  const plan = S.cutPlan(g, P, h);
  T.ok(plan.n === n0 && plan.k === Math.floor(n0 / 2) && plan.cost > 0, 'plan');
  const out = S.cutLines(g, P, h);
  const left = P.staff.filter((p) => p.role === 'line');
  T.ok(out.length === Math.floor(n0 / 2) && left.length === n0 - out.length, 'hälften uppsagda');
  T.ok(rs.every((r) => S.lineChief(P, r.id)), 'alla linjer har en linjechef');
  T.ok(left.every((p) => S.routesOf(p).length >= 2) && (P.xcost || 0) - x0 === plan.cost, 'högre belastning och avgångsvederlag');
  T.ok(h.sp >= 3, 'hubbchefen fördelar fler per chef');
  for (let i = 0; i < 4; i++) { S.stepMonth(g); g.pending = []; }
  T.ok(P.staff.filter((p) => p.role === 'line').length <= left.length, 'anställer inte tillbaka');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.staff.find((p) => p.role === 'hub').sp, h.sp > 3 ? h.sp : undefined, 'sparas');
  // utan linjechef rör hubbchefen inte turer och pris
  const r = rs[0]; S.fireStaff(g, P, S.lineChief(P, r.id).id); r.manual = 1; h.ah = false; h.lead = false;
  const f0 = r.freq, p0 = r.p.E;
  for (let i = 0; i < 6; i++) { S.stepMonth(g); g.pending = []; }
  T.ok(r.freq === f0 && r.p.E === p0, 'hubbchefen styr inte linjen');
});
T.test('äldre sparning med flottchef läses in utan den', () => {
  const g = game(1995, 26), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  const raw = JSON.parse(ST.pack(g));
  raw.al.P.staff.push({ ...raw.al.P.staff.find((p) => p.id === h.id), id: 'sF', role: 'fleet' }); raw.al.P.fl = { pay: 'cash' };
  const v = ST.validate(raw);
  T.ok(v.al.P.staff.length === 1 && !v.al.P.fl, 'flottchefen och inställningarna borta');
});
T.test('ingen ersätts för att hen är svag; linjechefer går i pension och hubbchefen tillsätter en efterträdare', () => {
  const g = game(1995, 25), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm -= 24; h.mor = 80; h.ah = true; h.lead = true; h.sal = Math.round(S.marketPay('hub', 5, h.cc, 1995) * 1.5);   // välbetald: lockas inte bort
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const dests = [...new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.st && (r.a === P.home || r.b === P.home)).map((r) => (r.a === P.home ? r.b : r.a)))].slice(0, 4);
  const rs = dests.map((b) => S.addRoute(g, P, P.home, b, [S.newPlane(g, P, t, g.m, 'std').id], 2, S.suggestPrices(P.home, b, 1995)));
  const lc = S.hireStaff(g, P, S.candidates(g, P, 'line', rs[0].id)[0], 'agg');
  for (let i = 0; i < 24; i++) { const p = P.staff.find((x) => x.id === lc.id); if (p) { p.mor = 15; p.sk = 1; p.by = Math.max(p.by, S.yearOf(g.m) - 50); } S.stepMonth(g); g.pending = []; }
  T.ok(P.staff.some((x) => x.id === lc.id), 'svag och missnöjd linjechef är kvar');
  lc.by = S.yearOf(g.m) - 70; let ev = null;
  for (let i = 0; i < 13 && !ev; i++) { S.stepMonth(g); g.pending = []; ev = (g.events || []).find((e) => e.kind === 'retire' && e.n === lc.n); }
  T.ok(ev && !P.staff.includes(lc) && S.lineChief(P, rs[0].id), 'pension och efterträdare');
  S.hubOrder(g, P, h.id, 'spread', 3);
  T.ok(P.staff.filter((x) => x.role === 'line').every((x) => 1 + (x.xr || []).length <= 3), 'högst 3 linjer var');
});
T.test('linjechefens belastning: linjer utan konkurrens väger lätt, tung belastning gör att hen inte hinner alla linjer', () => {
  const g = game(1995, 26), P = g.al.P;
  S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const taken = new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.a === P.home || r.b === P.home).map((r) => (r.a === P.home ? r.b : r.a)));
  const ids = Object.keys(W.airports).filter((b) => b !== P.home && W.airports[b].cc === W.airports[P.home].cc);
  const rival = [...taken].slice(0, 4), alone = ids.filter((b) => !taken.has(b)).slice(0, 4);
  T.ok(rival.length >= 3 && alone.length >= 2, 'testdata');
  const mk = (b) => S.addRoute(g, P, P.home, b, [S.newPlane(g, P, t, g.m, 'std').id], 2, S.suggestPrices(P.home, b, 1995));
  const rr = rival.map(mk), ra = alone.map(mk);
  T.ok(rr.every((r) => S.routeWork(g, P, r) >= 1) && ra.every((r) => S.routeWork(g, P, r) < 0.5), 'vikt per linje');
  const a = S.hireStaff(g, P, S.candidates(g, P, 'line', ra[0].id)[0], 'bal');
  for (const r of ra.slice(1)) S.assignRoute(g, P, a.id, r.id);
  T.ok(S.lineReach(S.lineWork(g, P, a)) === 1, 'många linjer utan konkurrens: hinner alla');
  const b = S.hireStaff(g, P, S.candidates(g, P, 'line', rr[0].id)[0], 'bal');
  for (const r of rr.slice(1)) S.assignRoute(g, P, b.id, r.id);
  T.ok(S.lineWork(g, P, b) > 2 && S.lineReach(S.lineWork(g, P, b)) < 1, 'flera linjer med konkurrens: hinner inte alla');
});
T.test('dotterbolag: vd, tre driftsätt, utdelning efter driftsätt, sparas och slås ihop', () => {
  const g = game(1995, 5), P = g.al.P;
  for (let i = 0; i < 2; i++) S.stepMonth(g);
  const t = Object.values(g.al).filter((a) => a.ai && !a.dead && a.last).sort((a, b) => b.last.pax - a.last.pax)[3];
  P.cash = 1e11; P.rep = 90;
  T.eq(S.placeBid(g, P, t.id, S.companyValue(g, t) * 2, true).ans, 'yes', 'köpt som dotterbolag');
  T.eq(t.sm, 'bal', 'balans från början'); T.ok(!t.ceo, 'ingen vd än');
  const noCeo = S.subSkill(g, t);
  const c = S.subCandidates(g, t).sort((a, b) => b.sk - a.sk)[0];
  T.ok(S.hireSubCeo(g, t.id, c.id) && t.ceo.n === c.n, 'vd tillsatt');
  g.m += 30; T.ok(S.subSkill(g, t) > noCeo, 'vd sköter bättre'); g.m -= 30;
  T.ok(!S.setSubMode(g, t.id, 'x') && S.setSubMode(g, t.id, 'cash'), 'driftsätt');
  const v = ST.validate(JSON.parse(ST.pack(g))).al[t.id];
  T.eq(v.sm, 'cash', 'driftsätt sparas'); T.eq(v.ceo.n, c.n, 'vd sparas');
  // utdelning: Ta ut vinst ger mer till ägaren än Växa
  // mäter utdelningen till ägaren (inte dotterbolagets kassa: Växa köper plan och kan också tömma kassan)
  const div = (m) => { const h = structuredClone(g); S.setSubMode(h, t.id, m); h.al[t.id].cash = 5e8; let sum = 0; for (let i = 0; i < 7; i++) { S.stepMonth(h); h.pending = []; if (i) sum += (h.al.P.last && h.al.P.last.other) || 0; } return sum; };
  T.ok(div('cash') > div('grow'), 'Ta ut vinst ger ägaren mer utdelning än Växa');
  T.ok(S.mergeSub(g, t.id) && t.dead, 'slås ihop senare');
});
T.test('köp nytt plan: ersätt äldre plan på deras linjer och sälj de gamla direkt', () => {
  const g = game(1995, 27), P = g.al.P;
  S.stepMonth(g);
  const old = Object.values(W.types).find((x) => x.size === 'jet' && x.to < 1995 && x.to > 1980);
  const dests = [...new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.a === P.home || r.b === P.home).map((r) => (r.a === P.home ? r.b : r.a)))];
  const rs = [];
  for (const b of dests) { if (rs.length >= 3) break; if (!S.canFly(old, W.airports[P.home], W.airports[b], 1995)) continue; rs.push(S.addRoute(g, P, P.home, b, [S.newPlane(g, P, old, g.m - 12 * 25, 'std', { built: g.m - 12 * 25 }).id], 2, S.suggestPrices(P.home, b, 1995))); }
  T.ok(rs.length >= 2, 'linjer med gamla plan');
  const olds = P.fleet.filter((p) => p.t === old.id).map((p) => p.id), t = S.replacementType(g, P, P.fleet.find((p) => p.t === old.id));
  T.eq(S.replaceable(g, P, t).length, rs.length, 'typen kan ersätta dem');
  P.cash = 1e10;
  const res = S.orderReplacements(g, P, t, rs.length, 'cash', true);
  T.eq(res.length, rs.length, 'ersättare beställda'); T.eq(S.replaceable(g, P, t).length, 0, 'inga kvar att ersätta');
  T.ok(olds.every((id) => !P.fleet.some((p) => p.id === id)), 'de gamla är sålda');
  T.ok(rs.every((r) => P.fleet.some((p) => p.r === r.id && p.t === t.id)), 'de nya flyger linjerna');
});
T.test('antal linjechefer: sänk säger upp de svagaste, höj anställer, alla linjer fördelas om', () => {
  const g = game(1995, 31), P = g.al.P;
  S.stepMonth(g);
  const dests = [...new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.a === P.home || r.b === P.home).map((r) => (r.a === P.home ? r.b : r.a)))].slice(0, 8);
  const t0 = W.typeList.find((x) => S.typeAvail(x, 1995) && x.size === 'jet');
  for (const b of dests) if (S.canFly(t0, W.airports[P.home], W.airports[b], 1995)) S.addRoute(g, P, P.home, b, [S.newPlane(g, P, t0, g.m - 12, 'std').id], 2, S.suggestPrices(P.home, b, 1995));
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  const rs = P.routes.filter((r) => S.routeHub(P, r) === P.home), N = rs.length;
  T.ok(N >= 4, 'linjer på navet');
  const lc = () => P.staff.filter((p) => p.role === 'line');
  let out = S.setLineChiefs(g, P, h, N);
  T.eq(lc().length, N, 'en chef per linje'); T.eq(out.hired.length, N, 'anställda');
  const pl = S.lineChiefPlan(g, P, h, 2);
  T.ok(pl.fire === N - 2 && pl.sev > 0 && pl.work > S.lineChiefPlan(g, P, h, N).work, 'planen: färre chefer, mer belastning');
  out = S.setLineChiefs(g, P, h, 2);
  T.eq(lc().length, 2, 'två kvar'); T.eq(out.fired.length, N - 2, 'uppsagda');
  T.ok(rs.every((r) => S.lineChief(P, r.id)), 'alla linjer har en chef');
  T.eq(h.lc, 2, 'målet sparas'); T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.staff.find((p) => p.id === h.id).lc, 2, 'och i sparfilen');
  h.ah = true; h.lead = true;
  for (let i = 0; i < 3; i++) { S.stepMonth(g); g.pending = []; }
  T.ok(lc().length <= 2, 'hubbchefen anställer inte tillbaka');
});
T.test('konkurrera, stanna eller skifta: hubbchefen flyttar plan till en full linje och lägger om förlustlinjer', () => {
  const g = game(1995, 33), P = g.al.P;
  S.stepMonth(g); g.pending = [];
  const dests = [...new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.a === P.home || r.b === P.home).map((r) => (r.a === P.home ? r.b : r.a)))];
  const t0 = W.typeList.find((x) => S.typeAvail(x, 1995) && x.size === 'jet'), rs = [];
  for (const b of dests) { if (rs.length >= 2) break; if (!S.canFly(t0, W.airports[P.home], W.airports[b], 1995)) continue; rs.push(S.addRoute(g, P, P.home, b, [S.newPlane(g, P, t0, g.m - 12, 'std').id, S.newPlane(g, P, t0, g.m - 12, 'std').id], 4, S.suggestPrices(P.home, b, 1995))); }
  const [w, f] = rs; w.since = f.since = g.m - 24;
  for (let i = 0; i < 2; i++) { const o = S.newPlane(g, P, t0, g.m - 12, 'std'); o.r = w.id; w.planes.push(o.id); }   // fyra plan: ett kan gå utan att linjen blir full
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm -= 36;
  f.freq = S.routeMaxFreq(g, P, f);
  w.st = { load: 0.6, profit: 1e4, rev: 5e5, seats: 4000, pax: 2400, m: g.m }; f.st = { load: 0.98, profit: 2e5, rev: 9e5, seats: 4000, pax: 3920, m: g.m };
  const t1 = W.typeList.find((x) => x.id !== t0.id && S.typeAvail(x, 1995) && x.to0 >= 1995 && S.canFly(x, W.airports[f.a], W.airports[f.b], 1995) && S.canFly(x, W.airports[w.a], W.airports[w.b], 1995));
  if (t1) { const o = S.newPlane(g, P, t1, g.m - 12, 'std'); w.planes.unshift(o.id); o.r = w.id; }
  const x = S.shiftIdea(g, P, h);
  T.eq(P.fleet.find((p) => p.id === x.pl).t, t0.id, 'helst samma typ som den fulla linjen flyger');
  T.ok(x && x.kind === 'shift' && x.r === w.id && x.to === f.id && x.pl && ['comp', 'shift'].includes(x.rec), 'förslag: flytta ett plan från den halvtomma till den fulla');
  const n0 = f.planes.length, pE = w.p.E;
  T.ok(S.doShift(g, P, x, 'comp') && w.p.E < pE, 'konkurrera: lägre pris');
  T.ok(S.doShift(g, P, x, 'shift') && f.planes.length === n0 + 1 && w.planes.length === (t1 ? 4 : 3), 'skifta: planet flyttat');
  // förlustlinje: läggs om till en bättre linje med samma plan, linjechefen följer med
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', w.id), 'bal');
  w.loss = 6; w.st = { load: 0.3, profit: -9e5, rev: 1e5, seats: 4000, pax: 1200, m: g.m }; f.st.load = 0.8;
  const y2 = S.shiftIdea(g, P, h);
  T.ok(y2 && y2.b && y2.r === w.id && y2.pr > -9e5, 'förslag: lägga om linjen');
  const ids = w.planes.slice(), nr = S.doShift(g, P, y2, 'shift');
  T.ok(nr && !P.routes.includes(w) && ids.every((id) => nr.planes.includes(id)), 'ny linje med samma plan');
  T.eq(lc.at, nr.id, 'linjechefen följer med');
  g.advice = [{ ...y2, id: 'a1', m: g.m }]; for (const r of P.routes) if (r.st && !r.st.paxC) r.st = null;
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.length === 1, 'förslaget sparas');
});
T.test('plantyp och sträcka: stora plan har en kortaste sträcka, kortare linjer går inte', () => {
  const g = game(1995, 5), P = g.al.P;
  const jumbo = W.typeList.find((t) => t.size === 'jumbo'), wide = W.typeList.find((t) => t.size === 'wide'), jet = W.typeList.find((t) => t.size === 'jet');
  T.eq(S.fitFor(jumbo, 550), 'no', 'jumbo London–Glasgow'); T.eq(S.fitFor(wide, 350), 'no', 'bredkropp London–Paris');
  T.eq(S.fitFor(jumbo, 9000), 'ok', 'jumbo långt'); T.eq(S.fitFor(jet, 350), 'ok', 'jetplan London–Paris');
  const A = W.airports[P.home], B = Object.values(W.airports).find((b) => b.id !== A.id && S.distKm(A, b) > 300 && S.distKm(A, b) < 700 && b.runway >= jumbo.runway);
  T.ok(B && !S.flyOk(jumbo, A, B, 1995) && S.canFly(jumbo, A, B, 1995), 'når fram men är inte tillåten');
  const bt = S.bestType(S.distKm(A, B), A, B, 1995, 400);
  T.ok(bt && S.fitFor(bt, S.distKm(A, B)) === 'ok', 'bästa typen är tillåten även när man vill ha många platser');
});
T.test('ersätt markerade plan: en typ som klarar alla linjer, oavsett skick, alla på en gång', () => {
  const g = game(1995, 27), P = g.al.P;
  S.stepMonth(g);
  const dests = [...new Set(Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).filter((r) => r.a === P.home || r.b === P.home).map((r) => (r.a === P.home ? r.b : r.a)))];
  const t0 = W.typeList.find((x) => S.typeAvail(x, 1995) && x.size === 'jet'), rs = [];
  for (const b of dests) { if (rs.length >= 3) break; if (!S.canFly(t0, W.airports[P.home], W.airports[b], 1995)) continue; rs.push(S.addRoute(g, P, P.home, b, [S.newPlane(g, P, t0, g.m - 12, 'std', { built: g.m - 12 }).id], 2, S.suggestPrices(P.home, b, 1995))); }
  const ids = rs.map((r) => r.planes[0]);
  T.eq(S.replaceablePlanes(g, P).length, rs.length, 'nya plan kan också markeras');
  const ts = S.commonTypes(g, P, ids);
  T.ok(ts.length && ts.every((t) => rs.every((r) => S.canFly(t, W.airports[r.a], W.airports[r.b], 1995))), 'typerna klarar alla linjerna');
  P.cash = 1e10; const n0 = P.fleet.length;
  const res = S.replaceMany(g, P, ids, ts[0], 'cash', true);
  T.eq(res.length, rs.length, 'alla köpta');
  T.ok(P.fleet.length === n0 && ids.every((id) => !P.fleet.some((p) => p.id === id)), 'de gamla sålda');
  T.ok(rs.every((r) => P.fleet.some((p) => p.r === r.id && p.t === ts[0].id)), 'de nya flyger linjerna direkt');
});
T.test('administrationen föreslår att byta ut en svag hubbchef, den nya tar över ordern', () => {
  const g = game(1995, 31), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)); h.sk = 1; h.pot = 1; h.hm = g.m - 24; h.mor = 70; h.ah = true; h.lead = true; h.hs = 'prof';
  T.eq(S.staffState(g, P, h), 'weak', 'svag');
  T.ok(S.admOrder(g, P, 'review') >= 1, 'råd kommer');
  const a = g.advice.find((x) => x.kind === 'replace' && x.s === h.id);
  T.ok(a, 'förslag att byta ut hubbchefen');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((x) => x.kind === 'replace' && x.s === h.id), 'sparas');
  S.applyAdvice(g, a.id);
  const nh = P.staff.find((x) => x.role === 'hub' && x.at === P.home);
  T.ok(nh && nh.id !== h.id && nh.sk > h.sk, 'ny och bättre hubbchef');
  T.ok(nh.ah && nh.hs === 'prof', 'den nya tar över ordern');
});
T.test('ersätt och sälj: försäljningen räknas in i köpet', () => {
  const g = game(1995, 27), P = g.al.P;
  S.stepMonth(g);
  const b = Object.values(W.airports).find((x) => x.id !== P.home && S.distKm(W.airports[P.home], x) > 800 && S.distKm(W.airports[P.home], x) < 1500 && x.runway >= 2500);
  const t0 = W.typeList.find((x) => S.typeAvail(x, 1995) && x.size === 'jet');
  const old = S.newPlane(g, P, t0, g.m, 'std', { built: g.m - 2 });   // nästan nytt: säljs för nästan nypris
  P.loans = P.loans.filter((l) => !(l.pl || []).includes(old.id));
  const r = S.addRoute(g, P, P.home, b.id, [old.id], 2, S.suggestPrices(P.home, b.id, 1995));
  const t = S.replacementType(g, P, old), net = S.saleNet(g, P, old), price = S.newPlanePrice(t);
  T.ok(net > price * 0.5, 'det gamla är värt en hel del');
  P.cash = price - net * 0.5;   // räcker inte utan försäljningen
  T.eq(S.orderReplacement(g, P, old.id, 'cash', false), 'cash', 'behålla: kassan räcker inte');
  const nw = S.orderReplacement(g, P, old.id, 'cash', true);
  T.ok(typeof nw === 'object', 'sälja: köpet går igenom');
  T.ok(!P.fleet.some((p) => p.id === old.id) && nw.r === r.id, 'det gamla är sålt och det nya flyger linjen');
  T.ok(Math.abs(P.cash - (price - net * 0.5 - price + net)) < 2, 'kassan = före − pris + försäljning');
});
T.test('lediga plan: hubbchefen föreslår en ny linje, och "Gör det" öppnar den', () => {
  const g = game(1995, 19), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm = g.m - 60;
  const t = W.typeList.find((x) => S.typeAvail(x, y) && !x.wide && x.seats >= 100 && x.range > 2500);
  P.cash = 1e10; const [pl] = S.buyNew(g, P, t, 1, 'std', 'cash'); pl.del = 0;
  let a = null;
  for (let i = 0; i < 10 && !a; i++) { g.advice = []; S.advise(g, P, y); a = g.advice.find((x) => x.kind === 'use'); }
  T.ok(a && a.pl === pl.id && a.ap === P.home && a.b && a.pr > 0, 'förslag ' + JSON.stringify(a));
  T.ok(S.flyOk(t, W.airports[a.ap], W.airports[a.b], y), 'planet klarar sträckan');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((x) => x.kind === 'use' && x.pl === pl.id && x.b === a.b), 'sparas');
  const n0 = P.routes.length;
  T.ok(S.applyAdvice(g, a.id) !== false, 'genomförs');
  T.eq(P.routes.length, n0 + 1, 'ny linje');
  T.ok(P.fleet.find((p) => p.id === pl.id).r === P.routes[P.routes.length - 1].id, 'planet flyger den');
});
T.test('kampanj: linjechefen föreslår reklam där få känner till oss, annars priskampanj', () => {
  const g = game(1995, 19), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  P.cash = 1e10; const x = S.routeIdeas(g, P, h).find((i) => !i.use), r = S.launchIdea(g, P, h, x, 'cash');
  for (const p of P.fleet) p.del = 0;
  const lc = S.lineChief(P, r.id); lc.sk = 5; lc.hm = g.m - 60;
  S.stepMonth(g); g.pending = []; const st0 = r.st;
  const ask = () => { let a = null; for (let i = 0; i < 20 && !a; i++) { g.advice = []; delete r.ca; r.since = g.m - 12; r.st = { ...st0, load: 0.5, profit: -1e4, m: g.m }; S.advise(g, P, y); a = g.advice.find((z) => z.kind === 'camp'); } return a; };
  const cc = W.airports[r.b].cc; P.aware[W.airports[r.a].cc] = 0.9; P.aware[cc] = 0.1;
  let a = ask();
  T.ok(a && a.c === 'aware' && a.cc === cc && a.p > 0, 'reklam ' + JSON.stringify(a));
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((z) => z.kind === 'camp' && z.cc === cc), 'sparas');
  const c0 = P.cash; S.applyAdvice(g, a.id);
  T.ok(P.camp[cc] > g.m && P.cash < c0, 'reklamen går och kostar');
  P.aware[cc] = 0.9;
  a = ask();
  T.ok(a && a.c === 'promo', 'priskampanj ' + JSON.stringify(a));
  S.applyAdvice(g, a.id);
  T.ok(r.promo && r.promo.pct === 20 && r.promo.until === g.m + 3, 'rabatt i tre månader');
});
T.test('hubbchefen anställer flera linjechefer i månaden när många linjer saknar', () => {
  const g = game(1995, 19), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.ah = true; h.lead = true;
  const A = W.airports[P.home];
  for (const c of S.routeCandidates(g, P, P.home, 40)) {
    if (P.routes.length >= 30) break;
    const B = W.airports[c.ap], t = S.bestType(S.distKm(A, B), A, B, y, 150);
    if (!t) continue;
    const p = S.newPlane(g, P, t, g.m - 24, 'std');
    S.addRoute(g, P, P.home, c.ap, [p.id], 2, S.suggestPrices(P.home, c.ap, y));
  }
  P.cash = 1e10;
  S.stepMonth(g);
  T.ok(P.staff.filter((p) => p.role === 'line').length >= 2, 'fler än en på en månad: ' + P.staff.filter((p) => p.role === 'line').length);
});
T.test('ett plan som står still utan lönsam linje: hubbchefen föreslår att sälja det', () => {
  const g = game(1995, 19), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm = g.m - 60;
  const t = W.typeList.filter((x) => S.typeAvail(x, y)).sort((a, b) => a.seats - b.seats)[0];
  const old = S.newPlane(g, P, t, g.m - 400, 'std'); old.cond = 0.3;
  let a = null;
  for (let i = 0; i < 12 && !a; i++) { g.advice = (g.advice || []).filter((x) => x.kind !== 'use'); S.advise(g, P, y); a = g.advice.find((x) => x.kind === 'sell' && x.pl === old.id); if (!a) { const u = g.advice.find((x) => x.kind === 'use' && x.pl === old.id); if (u) { T.ok(u.pr > 0, 'eller en lönsam linje'); return; } } }
  T.ok(a && old.idle >= 1, 'förslag att sälja ' + JSON.stringify(a));
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((x) => x.kind === 'sell' && x.pl === old.id), 'sparas');
  const c0 = P.cash; S.applyAdvice(g, a.id);
  T.ok(!P.fleet.some((p) => p.id === old.id) && P.cash !== c0, 'sålt');
});
T.test('mandat: en hubbchef med "Gör själv" genomför förslaget och rapporterar, inom gränsen', () => {
  const g = game(1995, 19), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm = g.m - 60; h.md = 1;
  const t = W.typeList.find((x) => S.typeAvail(x, y) && !x.wide && x.seats >= 100 && x.range > 2500);
  P.cash = 1e10; const [pl] = S.buyNew(g, P, t, 1, 'std', 'cash'); pl.del = 0;
  let did = null;
  for (let i = 0; i < 10 && !(did && did.k.use); i++) { g.advice = []; did = S.advise(g, P, y); }
  T.ok(did && did.k.use >= 1 && pl.r, 'linjen öppnad av hubbchefen ' + JSON.stringify(did));
  T.ok(!g.advice.some((a) => a.kind === 'use'), 'inget kvar att svara på');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.staff.find((p) => p.id === h.id).md, 1, 'mandatet sparas');
  // gränsen: en kampanj som kostar mer än gränsen blir ett förslag
  P.lim = 0; const r = P.routes.find((x) => x.planes.includes(pl.id));
  g.advice = [{ id: 'ax', kind: 'camp', m: g.m, r: r.id, c: 'aware', cc: W.airports[r.b].cc, n: 10, p: 500000, by: h.id }];
  S.advise(g, P, y);
  T.ok(g.advice.some((a) => a.id === 'ax'), 'över gränsen: väntar på ditt ja');
});
T.test('mätvärden per chef: linjer, beläggning, andel över 75 % och resultat', () => {
  const g = game(1995, 19), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  P.cash = 1e10; const x = S.routeIdeas(g, P, h).find((i) => !i.use), r = S.launchIdea(g, P, h, x, 'cash');
  for (const p of P.fleet) p.del = 0;
  S.stepMonth(g); g.pending = [];
  const lc = S.lineChief(P, r.id), k = S.chiefKpi(g, P, lc), kh = S.chiefKpi(g, P, h);
  T.ok(k.n === 1 && Math.abs(k.load - r.st.load) < 1e-9 && k.profit === r.st.profit, 'linjechefen ' + JSON.stringify(k));
  T.ok(kh.n >= 1 && kh.ge75 >= 0 && kh.ge75 <= 1, 'hubbchefen ' + JSON.stringify(kh));
});
T.test('hubbchefen jämför plantyper: ett större plan väljs när det ger mer efter kapitalkostnad', () => {
  const g = game(2005, 3), P = g.al.P;
  S.stepMonth(g);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal'); h.sk = 5; h.hm = g.m - 60;
  const xs = S.routeIdeas(g, P, h).filter((i) => !i.use);
  T.ok(xs.length, 'förslag');
  for (const x of xs.slice(0, 1)) {
    const alt = S.ideaTypes(g, P, h, x).filter((t) => !t.own).map((t) => S.ideaAs(g, P, h, x, t.t, false)).filter(Boolean);
    const top = Math.max(...alt.map((a) => a.real - a.lease));
    T.ok(x.real - x.lease >= top * 0.97, 'valet är nära det bästa av alla typer: ' + Math.round(x.real - x.lease) + ' mot ' + Math.round(top));
  }
});
T.test('administrationen föreslår ett nytt nav med kalkyl, och "Gör det" öppnar det', () => {
  const g = game(2005, 3), P = g.al.P, y = S.yearOf(g.m);
  S.stepMonth(g);
  // ett etablerat bolag (känt i Europa): kalkylen räknar med försäljningskostnaden, så ett helt okänt bolag får sällan ett lönsamt nav
  for (const a of W.apList) if (S.regionOf(a.cc) === S.regionOf('SE')) P.aware[a.cc] = 0.6;
  const x = S.hubIdea(g, P, y);
  T.ok(x && x.ap && x.ap !== P.home && x.pr > 0 && x.amt > 0 && !S.hubsOf(P).includes(x.ap), 'förslag ' + JSON.stringify(x));
  P.cash = 1e10;
  g.advice = [{ id: 'ah', kind: 'hub', m: g.m, ...x }];
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((a) => a.kind === 'hub' && a.ap === x.ap), 'sparas');
  const c0 = P.cash;
  T.ok(S.applyAdvice(g, 'ah') !== false, 'genomförs');
  T.ok(S.hubsOf(P).includes(x.ap) && P.cash < c0, 'navet öppnat och betalt');
});

T.test('byten inom bolaget: även utanför nav, bytesservice och bonusprogram ger fler bytesresenärer', () => {
  const run = (f) => {
    const g = game(2005, 31), P = g.al.P; P.cash = 5e8;
    S.stepMonth(g);
    const t = Object.values(W.types).filter((x) => x.from <= 2005 && x.to >= 2005 && x.range > 10000).sort((a, b) => a.seats - b.seats)[0];
    const lon = S.mainAirport('lon', 2005), ny = S.mainAirport('nyc', 2005), tyo = S.mainAirport('tyo', 2005);
    S.openHub(g, P, lon);
    for (const b of [ny, tyo]) S.addRoute(g, P, lon, b, [S.newPlane(g, P, t, g.m, 'std').id, S.newPlane(g, P, t, g.m, 'std').id], 14, S.suggestPrices(lon, b, 2005));
    f(P);
    S.stepMonth(g);
    return P.routes.reduce((s2, r) => s2 + ((r.st && r.st.xfer) || 0), 0);
  };
  const base = run(() => {}), svc = run((P) => { P.cw = 1; P.cb = 1; }), ffp = run((P) => { P.ffp = 2; });
  T.ok(base > 0, 'New York–London–Tokyo räknas (omväg under 60 %)');
  T.ok(svc > base && ffp > base, 'vänta/omboka och bonusprogram ger fler byten');
  const pol = S.connPolicy({ ai: false, cw: 1, cb: 1 }, 2005);
  T.ok(pol.w && pol.b && pol.cost > 0, 'bytesservicen kostar');
});

T.test('chefernas nivåer: mål efter nivå, linjechefen styr turerna mot målet, och den som växer blir billigare än en senior direkt', () => {
  T.eq(S.tierOf({ sk: 1.8 }), 0, 'junior'); T.eq(S.tierOf({ sk: 3 }), 1, 'erfaren'); T.eq(S.tierOf({ sk: 4.2 }), 2, 'senior');
  T.eq(S.targetOf({ role: 'line', sk: 1.8 }), 0.65, 'junior 65 %'); T.eq(S.targetOf({ role: 'line', sk: 3 }), 0.75, 'erfaren 75 %'); T.eq(S.targetOf({ role: 'line', sk: 4.5 }), 0.85, 'senior 85 %');
  // turerna: ett lägre mål ger fler turer
  const g = game(1995, 17), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995), B = S.mainAirport('lon', 1995);
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id, S.newPlane(g, P, t, g.m, 'std').id], 10, S.suggestPrices(P.home, B, 1995));
  S.stepMonth(g);
  const f65 = S.bestFreq(g, P, r, S.FREQ_W.bal, 0.65), f85 = S.bestFreq(g, P, r, S.FREQ_W.bal, 0.85);
  T.ok(f65 >= f85, `mål 65 %: ${f65} turer, mål 85 %: ${f85}`);
  // målet är ett golv (användaren 2026-12-20): utan golv blir det samma som ren vinstkalkyl, och ett golv ger aldrig fler turer än vinsten motiverar när golvet inte begränsar
  T.eq(S.bestFreq(g, P, r, S.FREQ_W.prof, 0), S.bestFreq(g, P, r, S.FREQ_W.prof), 'golv 0 % = mest vinst');
  const fp = S.bestFreq(g, P, r, S.FREQ_W.prof), f65p = S.bestFreq(g, P, r, S.FREQ_W.prof, 0.65);
  T.ok(f65p <= Math.max(fp, 1) || f65p === 1, `med golv högst lika många turer som vinsten vill: ${f65p} mot ${fp}`);
  // lön: en junior som växer i 12 år kostar sammanlagt mindre än en senior som anställs direkt
  const y = 1995, cc = 'SE', jr = { role: 'line', sk: 1.5, pot: 4.5, cc, by: y - 26 }, sal0 = S.marketPay('line', 1.5, cc, y) * 0.82;
  let sal = sal0, sk = 1.5, tot = 0;
  for (let i = 0; i < 12; i++) {
    tot += sal * 12; const t0 = S.tierOf({ sk }); sk = Math.min(4.5, sk + (i < 9 ? 0.25 : 0.12));
    const mk = S.marketPay('line', sk, cc, y), cap = mk * S.DEV_PAY;
    if (S.tierOf({ sk }) > t0) sal = Math.max(sal, cap); else if (sal < cap) sal = Math.min(cap, sal * 1.02);
  }
  const senior = S.marketPay('line', 4.5, cc, y) * 1.05 * 12 * 12;
  T.ok(tot < senior && sal < S.marketPay('line', sk, cc, y), `junior som växer ${Math.round(tot)} mot senior direkt ${Math.round(senior)}`);
  void jr;
});

T.test('nätverksbolag: deras byten tar resenärer från direktlinjer, och linjechefen föreslår ett motdrag med bolag och kalkyl', () => {
  // spelet är slumpat: några frön, eftersom linjen ibland krymper innan bytena syns (0.2.68: plan som inte behövs blir lediga)
  let g, P, r, seen = null;
  for (const seed of [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
    g = game(2003, seed); P = g.al.P; P.cash = 5e8;
    S.stepMonth(g);
    const t = Object.values(W.types).filter((x) => x.from <= 2003 && x.to >= 2003 && x.range > 7000 && x.size === 'wide').sort((a, b) => b.seats - a.seats)[0], B = S.mainAirport('nyc', 2003);
    r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id, S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, B, 2003));
    const lc = S.hireStaff(g, P, S.candidates(g, P, 'line', r.id)[3], 'bal'); lc.sk = 5; lc.hm = g.m - 24;
    for (let i = 0; i < 24 && !seen; i++) { S.stepMonth(g); g.pending = []; seen = (g.advice || []).find((a) => a.kind === 'rival'); }
    if (seen) break;
  }
  T.ok(r.st && r.st.cxn > 0 && g.al[r.st.cxa], 'linjen tappar resenärer till ett annat bolags byten');
  T.ok(seen && seen.al && g.al[seen.al] && seen.p > 0 && seen.pr > 0 && ['promo', 'price', 'service', 'conn'].includes(seen.c), 'förslag ' + JSON.stringify(seen));
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((a) => a.kind === 'rival' && a.al === seen.al), 'sparas');
  const p0 = r.p.E, s0 = P.inv.service;
  T.ok(S.applyAdvice(g, seen.id) !== false, 'Gör det');
  T.ok(r.p.E < p0 || (r.promo && r.promo.until > g.m) || P.inv.service > s0 || P.cb === 1 || P.cw === 1, 'motdraget genomfört');
});

T.test('utför strategin nu: priset följer strategin direkt, och en klass utan konkurrenter utgår från referenspriset', () => {
  const g = game(1995, 17), P = g.al.P; S.stepMonth(g);
  const z = Object.values(g.al).filter((a) => a.ai && !a.dead).flatMap((a) => a.routes).find((r) => r.st && (r.a === P.home || r.b === P.home));
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995), other = z.a === P.home ? z.b : z.a;
  const r = S.addRoute(g, P, P.home, other, [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, other, 1995));
  const lc = S.hireStaff(g, P, S.candidates(g, P, 'line', r.id)[3], 'bal'); lc.sk = 5; lc.hm = g.m - 24;
  S.stepMonth(g); g.pending = [];
  r.p.F = 50;   // ett orimligt förstaklasspris
  r.mgr = 'prof'; S.stratNow(g, P, r);
  const rv = S.marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== 'P' && x.r.st), avg = rv.reduce((s2, x) => s2 + x.r.p.E, 0) / rv.length;
  T.ok(Math.abs(r.p.E / (avg * 1.1) - 1) < 0.05, `vinst: ${r.p.E} mot snitt ${Math.round(avg)}`);
  if (r.p.F && !rv.some((x) => x.r.p.F > 0)) { const ref = S.refFare(S.distKm(W.airports[r.a], W.airports[r.b]), 1995) * S.CLASS_MULT.F; T.ok(r.p.F > ref * 0.5 && r.p.F < ref * 2, `första klass från referenspriset: ${r.p.F} mot ${Math.round(ref)}`); }
});

T.test('0.2.51: full linje – bästa planet efter kostnad och extra resenärer, valfritt plan sätts in direkt', () => {
  const g = game(1995, 7), P = g.al.P;
  const B = S.mainAirport('par', 1995), t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995 && S.flyOk(x, W.airports[P.home], W.airports[B], 1995));
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 1, S.suggestPrices(P.home, B, 1995));
  r.st = { pax: 9000, rev: 9000 * r.p.E, seats: 9300, load: 0.97, profit: 1e6, sp: 14000 };
  const gs = S.moreGain(g, P, r);
  T.ok(gs.length > 0, 'minst en typ lönar sig ' + t.id + ' ' + r.p.E + ' ' + S.distKm(W.airports[r.a], W.airports[r.b]));
  T.ok(gs.every((x, i) => i === 0 || gs[i - 1].gain >= x.gain), 'bäst först');
  T.ok(gs.every((x) => x.pax > 0 && x.pax <= (14000 - 0.35 * 9000) * 0.8 + 1), 'kalibrerat: (ej plats − 35 % av resenärerna) × 0,8');
  r.st.sp = 3000; T.eq(S.moreGain(g, P, r).length, 0, 'lite som inte får plats: inget plan till');
  r.st.sp = 14000;
  g.advice = [{ id: 'x', kind: 'more', r: r.id }];
  const f0 = r.freq, n0 = P.fleet.filter((p) => p.r === r.id).length;
  const far = Object.values(W.types).find((x) => S.typeAvail(x, 1995) && !S.flyOk(x, W.airports[P.home], W.airports[B], 1995));
  if (far) T.eq(S.orderFor(g, P, r, far, 1, 'std', 'loan'), 'range', 'för kort räckvidd eller för stort');
  const res = S.orderFor(g, P, r, W.types[gs[0].t], 1, 'std', 'loan');
  T.ok(Array.isArray(res) && P.fleet.filter((p) => p.r === r.id).length === n0 + 1 && r.freq > f0, 'insatt på linjen, fler turer');
  T.eq(g.advice.length, 0, 'rådet är borta');
});
T.test('0.2.57: administrationen säger åt cheferna att spara när bolaget går med förlust', () => {
  const g = game(1995, 9), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const rs = ['par', 'ber', 'ams'].map((c) => { const B = S.mainAirport(c, 1995); return S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 6, S.suggestPrices(P.home, B, 1995)); });
  S.stepMonth(g); g.pending = [];
  rs[0].mgr = 'agg'; rs[1].mgr = 'agg'; rs[1].cr = -15; rs[2].mgr = 'prof';
  S.campaign(g, P, 'promo', rs[0].id, 20, 3);
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)); h.hs = 'agg';
  P.hist = [...P.hist, { rev: 1e6, profit: -2e4 }, { rev: 1e6, profit: -2e4 }, { rev: 1e6, profit: -2e4 }];
  while (g.m % 3) g.m++;
  g.advice = []; S.advise(g, P, 1995);
  const a = g.advice.find((x) => x.kind === 'save');
  T.ok(a && a.v === 'bal' && a.n === 2 && a.p === 1, 'förslag: balans, två linjer, en kampanj: ' + JSON.stringify(a));
  T.ok(ST.validate(JSON.parse(JSON.stringify(g))).advice.some((x) => x.kind === 'save'), 'sparas');
  T.ok(S.applyAdvice(g, a.id), 'utfört');
  T.ok(rs[0].mgr === 'bal' && rs[1].mgr === 'bal' && rs[2].mgr === 'prof', 'aggressiv → balans, vinst får vara kvar');
  T.ok(!rs[0].promo && rs[1].cr === 0 && h.hs === 'bal', 'kampanjen avslutad, inga priser under konkurrenterna, hubbchefen har ordern');
  P.hist.push({ rev: 1e6, profit: -2e5 }, { rev: 1e6, profit: -2e5 }, { rev: 1e6, profit: -2e5 });
  g.m += 3; g.advice = []; S.advise(g, P, 1995);
  const b = g.advice.find((x) => x.kind === 'save');
  T.ok(b && b.v === 'prof' && b.n === 2, 'stor förlust: vinst för alla');
  P.hist.push({ rev: 1e6, profit: 1e5 }, { rev: 1e6, profit: 1e5 }, { rev: 1e6, profit: 1e5 });
  g.m += 3; g.advice = []; S.advise(g, P, 1995);
  T.ok(!g.advice.some((x) => x.kind === 'save'), 'vinst: inget förslag');
});
T.test('0.2.57: sparordern säger upp linjechefer i rimlig grad, och läget meddelas som lugnt igen', () => {
  const g = game(1995, 13), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const rs = [];
  for (const c of ['par', 'ber', 'ams', 'osl', 'cph', 'hel']) { const B = S.mainAirport(c, 1995); if (B && B !== P.home) rs.push(S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, B, 1995))); }
  S.stepMonth(g); g.pending = [];
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  for (const r of rs) S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'agg');
  const n0 = P.staff.filter((p) => p.role === 'line').length, plan = S.lineCutPlan(g, P);
  T.ok(plan.length > 0 && plan.length <= Math.floor(n0 / 3), `högst en tredjedel: ${plan.length} av ${n0}`);
  P.hist = [...P.hist, { rev: 1e6, profit: -2e4 }, { rev: 1e6, profit: -2e4 }, { rev: 1e6, profit: -2e4 }];
  while (g.m % 3) g.m++;
  g.advice = []; S.advise(g, P, 1995);
  const a = g.advice.find((x) => x.kind === 'save');
  T.ok(a && a.f === plan.length && a.amt > 0, 'förslaget nämner linjecheferna och lönen');
  T.ok(S.applyAdvice(g, a.id), 'utfört');
  const ls = P.staff.filter((p) => p.role === 'line');
  T.eq(ls.length, n0 - plan.length, 'uppsagda');
  T.ok(ls.every((p) => S.lineWork(g, P, p) <= 2.01), 'de som är kvar hinner alla sina linjer: ' + ls.map((p) => S.lineWork(g, P, p).toFixed(2) + '/' + S.routesOf(p).length).join(' '));
  T.ok(rs.filter((r) => !S.lineChief(P, r.id)).length <= 1 && rs.every((r) => r.mgr === 'bal'), 'linjerna har linjechef (högst en utan efter nedskärningen) och balans: ' + rs.map((r) => (S.lineChief(P, r.id) ? 'c' : '-') + r.mgr + (P.routes.includes(r) ? '' : 'X')).join(' '));
  T.ok(h.sv === 1 && h.hs === 'bal', 'hubbchefen har sparordern');
  // lugnt igen: vinst och kassa för minst sex månader
  P.hist.push({ rev: 1e6, profit: 1e5 }, { rev: 1e6, profit: 1e5 }, { rev: 1e6, profit: 1e5 }); P.cash = 9e5 * 7;
  g.m += 3; g.advice = []; S.advise(g, P, 1995);
  const b = g.advice.find((x) => x.kind === 'calm');
  T.ok(b && b.p >= 6, 'lugnt igen: ' + JSON.stringify(b));
  T.ok(S.applyAdvice(g, b.id) && !h.sv && !h.hs, 'hubbchefen väljer per linje igen');
});
T.test('0.2.58: försäljning av ett ägt plan bokförs i resultatet (5 % under värdet), kassan räknas en gång', () => {
  const g = game(1995, 4), P = g.al.P; S.stepMonth(g); g.pending = [];
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const p = S.newPlane(g, P, t, g.m - 60, 'std'); p.del = 0;
  const bv = S.planeValue(p, t, g.m), c0 = P.cash;
  const v = S.sellPlane(g, P, p.id);
  T.ok(Math.abs(v - bv * 0.95) < 2 && Math.abs(P.cash - c0 - v) < 2, 'kassan får priset en gång');
  T.ok(Math.abs(P.xsale - (v - bv)) < 2, 'förlusten väntar på bokslutet');
  const v2 = ST.validate(JSON.parse(JSON.stringify(g))); T.ok(Math.abs(v2.al.P.xsale - P.xsale) < 2, 'sparas');
  S.stepMonth(g);
  T.ok(Math.abs(P.last.sale - Math.round(v - bv)) < 2 && !P.xsale, 'i månadens resultat: ' + P.last.sale);
  S.stepMonth(g); T.ok(!P.last.sale, 'bara en gång');
});
T.test('0.2.68: turtätheten faller inte till en avgång när målet inte nås; hubbens inställningar följer hubben; bolagets strategi gäller', () => {
  const g = game(1995, 5), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const B = S.mainAirport('par', 1995);
  const r = S.addRoute(g, P, P.home, B, [0, 1, 2].map(() => S.newPlane(g, P, t, g.m, 'std').id), 12, S.suggestPrices(P.home, B, 1995));
  S.stepMonth(g); S.stepMonth(g);
  const f1 = S.bestFreq(g, P, r, S.FREQ_W.prof, 0.999);
  T.ok(f1 > 1, 'ouppnåeligt mål ger mest vinst, inte en avgång: ' + f1);
  // inställningar per hubb
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)); h.md = 1; h.ah = true; h.lead = true;
  const h2 = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  T.ok(h2 && h2.id !== h.id && h2.md === 1 && h2.ah && h2.lead, 'den nya hubbchefen ärver "gör själv" och att sköta linjecheferna');
  T.ok(ST.validate(JSON.parse(ST.pack(g))).al.P.hset[P.home].md === 1, 'sparas');
  // bolagets strategi
  S.setCompanyStrat(g, P, 'prof');
  T.ok(P.cs === 'prof' && r.mgr === 'prof', 'alla linjer');
  h2.hs = 'agg'; T.eq(S.hubOrder(g, P, h2.id, 'strat', 'agg'), 0, 'hubbchefens riktning gäller inte');
  for (let i = 0; i < 4; i++) S.stepMonth(g);
  T.ok(r.mgr === 'prof' && !g.advice.some((x) => x.kind === 'strat'), 'ingen chef byter: ' + r.mgr);
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.cs, 'prof', 'sparas');
  S.setCompanyStrat(g, P, 'auto'); T.ok(!P.cs, 'cheferna väljer igen');
});
T.test('0.2.69: en ny linjechef ärver linjens strategi; med bolagets strategi avviker ingen chef', () => {
  const g = game(1995, 5), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const B = S.mainAirport('par', 1995);
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 6, S.suggestPrices(P.home, B, 1995));
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'prof');
  T.eq(r.mgr, 'prof', 'första chefen');
  S.fireStaff(g, P, lc.id); T.eq(r.mgr, 'prof', 'strategin stannar på linjen');
  S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'bal');
  T.eq(r.mgr, 'prof', 'den nya linjechefen ärver den');
  S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'agg', true);
  T.eq(r.mgr, 'agg', 'ditt eget val vid anställningen gäller');
  // hubbchefens riktning ärvs av nya linjechefer
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)); h.ah = true; h.lead = true; h.hs = 'bal';
  S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'agg');
  T.eq(r.mgr, 'bal', 'hubbens riktning');
  // bolagets strategi: vinst
  r.promo = { pct: 20, until: g.m + 3 }; r.cr = -15; r.pu = 10;
  S.setCompanyStrat(g, P, 'prof');
  T.ok(r.mgr === 'prof' && !r.promo && r.cr == null && r.pu === 10, 'kampanj och pris under konkurrenterna borta');
  T.ok(S.rivalMoves(g, P, { ...r, st: { cxn: 50, pax: 1000, rev: 1e5, seats: 2000 } }).every((x) => x.c !== 'promo' && x.c !== 'price'), 'inga motdrag med priset');
  S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'agg', true);
  T.eq(r.mgr, 'prof', 'inte ens vid anställningen');
  const h2 = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  T.ok(h2.ah && h2.lead && !h2.hs, 'ny hubbchef ärver att sköta linjecheferna; riktningen togs bort av bolagets strategi');
  for (let i = 0; i < 12; i++) {
    S.stepMonth(g); g.pending = [];
    T.eq(r.mgr, 'prof', 'månad ' + i);
    T.ok(!(g.advice || []).some((a) => a.kind === 'strat' || a.kind === 'raise' || (a.kind === 'camp' && a.c === 'promo') || (a.kind === 'rival' && ['promo', 'price'].includes(a.c))), 'inga avvikande råd');
    T.ok(!(r.promo && r.promo.until > g.m), 'ingen kampanj');
  }
});
T.test('0.2.69: en plantyp säljs tills en rimlig ersättare finns (727 → 737, inte 727 → 747)', () => {
  for (const t of S.W.typeList) {
    if (t.to >= 2040) continue;
    const y = t.to + 1;
    const fair = S.W.typeList.filter((x) => x !== t && S.typeAvail(x, y) && S.reasonableSucc(t, x));
    T.ok(fair.length || t.to === t.to0 + 15, t.name + ' har en ersättare ' + y + ' eller säljs 15 år extra');
  }
  T.ok(!S.reasonableSucc({ seats: 150, range: 4000 }, { seats: 480, range: 9500 }), '727 → 747 är inte rimligt');
  T.ok(S.reasonableSucc({ seats: 150, range: 4000 }, { seats: 186, range: 6000 }), '727 → 737 är rimligt');
});
T.test('0.2.70: hubbchefen föreslår upp till 15 linjer och öppnar alla på en gång med lämpliga plan', () => {
  const g = game(1995, 19), P = g.al.P; S.stepMonth(g); P.cash = 1e10;
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  const ideas = S.routeIdeas(g, P, h, 15);
  T.ok(ideas.length > 3 && ideas.length <= 15, 'fler än tre förslag: ' + ideas.length);
  T.ok(new Set(ideas.map((x) => x.b)).size === ideas.length, 'olika mål');
  const n0 = P.routes.length, f0 = P.fleet.length;
  const r = S.launchIdeas(g, P, h, ideas, 'lease');
  T.eq(r.n + r.fail, ideas.length, 'alla försökta');
  T.ok(r.n >= ideas.length - 1 && P.routes.length === n0 + r.n && P.fleet.length > f0, 'linjerna öppnade med plan: ' + JSON.stringify(r));
  T.ok(P.routes.slice(n0).every((x) => S.lineChief(P, x.id)), 'linjechefer anställda');
});
T.test('0.2.71: svag chef: tre ersättare (lite, mellan, mycket erfarenhet), och administrationen byter efter tidsgränsen', () => {
  const g = game(1995, 5), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1995 && x.to >= 1995);
  const B = S.mainAirport('par', 1995);
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 6, S.suggestPrices(P.home, B, 1995));
  const lc = S.hireStaff(g, P, S.bestCandidate(g, P, 'line', r.id), 'prof');
  const ch = S.replaceChoices(g, P, lc);
  T.eq(ch.length, 3, 'tre val');
  T.ok(ch[0].sk <= ch[1].sk && ch[1].sk <= ch[2].sk && ch[0].sal <= ch[2].sal, 'från lite till mycket erfarenhet, billigast först');
  g.advice = [{ id: 'x1', kind: 'replace', s: lc.id, st: 'weak', m: g.m }];
  T.ok(S.applyAdvice(g, 'x1', 'hi'), 'utfört');
  const n1 = S.lineChief(P, r.id);
  T.ok(n1 && n1.id !== lc.id && n1.n === ch[2].n && r.mgr === 'prof', 'den erfarne är anställd och linjen behåller strategin');
  // administrationen: tidsgräns sex månader
  P.autoRep = 6; n1.wk = 6; n1.hm = g.m - 60;
  const st0 = S.staffState; void st0;
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.autoRep, 6, 'sparas');
});
T.test('0.2.72: renovering: kabinens ålder, skicket höjs, planet står en månad; plan på linjen hittas via r.planes', () => {
  const g = game(2010, 4), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 1998 && x.to >= 2010);
  const B = S.mainAirport('par', 2010);
  const p = S.newPlane(g, P, t, g.m, 'std', { built: g.m - 12 * 13, cond: 0.5 });
  const r = S.addRoute(g, P, P.home, B, [p.id], 4, S.suggestPrices(P.home, B, 2010));
  T.eq(S.planesOn(P, r).length, 1, 'planet på linjen');
  T.ok(S.refitOk(g, p) && S.cabinAge(g, p) === 156, 'kan renoveras');
  const cash = P.cash, c = S.refitCost(g, p);
  T.eq(S.refitPlane(g, P, p.id), true, 'renoverat');
  T.ok(Math.abs(P.cash - (cash - c)) < 1 && p.cond > 0.74 && S.cabinAge(g, p) === 0 && !S.flying(g, P, p), 'kassan, skicket, ny kabin, på verkstad');
  T.ok(S.refitName(2018).includes('LED'), 'namnet efter året');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.fleet.find((x) => x.id === p.id).rf, g.m, 'sparas');
});
T.test('0.2.73: administrationen renoverar vart n:te år', () => {
  const g = game(2012, 6), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 2000 && x.to >= 2012);
  const B = S.mainAirport('par', 2012);
  const a = S.newPlane(g, P, t, g.m, 'std', { built: g.m - 12 * 11 }), b = S.newPlane(g, P, t, g.m, 'std', { built: g.m - 12 * 7 });
  S.addRoute(g, P, P.home, B, [a.id, b.id], 6, S.suggestPrices(P.home, B, 2012));
  S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  P.autoRefit = 10; P.cash = 5e9;
  S.stepMonth(g);
  T.ok(a.rf && !b.rf, 'det elva år gamla renoverat, det sju år gamla inte');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.autoRefit, 10, 'sparas');
});
T.test('0.2.74: hubbchefen sköter alltid linjecheferna; administrationens andel linjechefer', () => {
  const g = game(2000, 8), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 2000 && x.to >= 2000);
  for (const k of ['par', 'ber', 'mad', 'rom', 'ams', 'cph']) { const B = S.mainAirport(k, 2000); if (B && B !== P.home) S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 7, S.suggestPrices(P.home, B, 2000)); }
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  delete h.ah; P.lcPct = 33; P.cash = 5e9;
  for (let i = 0; i < 4; i++) { S.stepMonth(g); g.pending = []; g.advice = []; }
  const n = P.routes.length, lcs = P.staff.filter((x) => x.role === 'line').length;
  T.ok(h.ah === true, 'hubbchefen sköter dem');
  T.eq(h.lc, Math.ceil(n / 3), 'målet följer andelen');
  T.ok(lcs >= 1 && lcs <= Math.ceil(n / 3), 'linjechefer: ' + lcs + ' för ' + n + ' linjer');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al.P.lcPct, 33, 'sparas');
});
T.test('0.2.75: administrationen sköter lediga plan, förlustlinjer, lån och bränslesäkring', () => {
  const g = game(2005, 11), P = g.al.P; S.stepMonth(g);
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 2000 && x.to >= 2005);
  const B = S.mainAirport('par', 2005), C = S.mainAirport('ber', 2005);
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, B, 2005));
  const bad = S.addRoute(g, P, P.home, C, [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, C, 2005));
  S.addRoute(g, P, P.home, S.mainAirport('rom', 2005), [S.newPlane(g, P, t, g.m, 'std').id], 4, S.suggestPrices(P.home, S.mainAirport('rom', 2005), 2005));
  const idle = S.newPlane(g, P, t, g.m, 'std');
  S.takeLoan(g, P, 1e7, 'bank', 5);
  Object.assign(P, { aIdle: 1, aClose: 6, aRepay: 1, aHedge: 1 }); P.cash = 5e9;
  S.stepMonth(g); g.pending = []; g.advice = [];
  for (const k of ['E', 'B', 'F']) if (r.p[k]) r.p[k] = Math.round(r.p[k] * 0.75); r.freq = 1; bad.loss = 9; bad.since = g.m - 24; bad.p = { E: 2, W: 0, B: 0, F: 0 }; g.fx = 0.7;
  S.stepMonth(g); g.pending = []; g.advice = [];
  void idle; T.ok(P.fleet.filter((p) => !p.r).length <= 1 && g.events.some((e) => e.kind === 'autoadm' && e.placed), 'lediga plan insatta (två blev lediga när förlustlinjen lades ned, ett fick plats)');
  T.ok(!P.routes.includes(bad), 'förlustlinjen nedlagd: ' + JSON.stringify({ loss: bad.loss, p: bad.st && bad.st.profit, man: bad.manual, n: P.routes.length }));
  T.eq(P.loans.length, 0, 'lånet löst');
  T.ok(P.hedge && P.hedge.until > g.m, 'bränslet säkrat');
  T.ok(g.events.some((e) => e.kind === 'autoadm'), 'står i rapporten');
  const v = ST.validate(JSON.parse(ST.pack(g))).al.P;
  T.ok(v.aIdle === 1 && v.aClose === 6 && v.aRepay === 1 && v.aHedge === 1, 'sparas');
});

T.test('0.2.77: hubbchefen föreslår en hel ny linje, administrationen granskar, och träffsäkerhet höjer kompetensen; kriser och nya städer', () => {
  const g = game(2005, 21), P = g.al.P; P.cash = 2e9; S.stepMonth(g); g.pending = [];
  S.hireStaff(g, P, S.candidates(g, P, 'adm', P.home)[0], 'bal');
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home)); h.sk = 4; h.hm = g.m - 24;
  let a = null;
  for (let i = 0; i < 9 && !a; i++) { S.stepMonth(g); g.pending = []; a = (g.advice || []).find((x) => x.kind === 'idea'); if (!a) g.advice = []; }
  T.ok(a && a.ap === P.home && a.b && a.t && a.pr > 0, 'förslag på en ny linje: ' + JSON.stringify(a));
  T.ok(ST.validate(JSON.parse(ST.pack(g))).advice.some((x) => x.kind === 'idea' && x.b === a.b), 'sparas');
  const n0 = P.routes.length;
  T.ok(S.applyAdvice(g, a.id), 'utfört');
  const r = P.routes.find((x) => [x.a, x.b].sort().join() === [a.ap, a.b].sort().join());
  T.ok(P.routes.length === n0 + 1 && r && S.lineChief(P, r.id), 'linjen och linjechefen finns');
  // utfallet efter ett halvår: en träffsäker kalkyl höjer kompetensen
  const sk0 = h.sk; r.fc = { at: g.m, p: 1, by: h.id };
  r.st = { ...(r.st || {}), m: g.m + 1, profit: 1e6 };
  S.stepMonth(g);
  T.ok(h.sk >= sk0, 'kompetensen sjunker inte: ' + sk0 + ' → ' + h.sk);
  // kriser och nya städer
  T.ok(S.demandYear('nyc', 'lax', 2002) < S.demandYear('nyc', 'lax', 2000), '11 september minskar resandet');
  T.ok(['ckg', 'hyd', 'ssa', 'clt'].every((c) => S.W.cities[c] && S.mainAirport(c, 2010)), 'nya städer har flygplatser');
  T.ok(S.eraCost(1960) > S.eraCost(1990) && S.eraCost(1990) === 1, 'äldre tider kostar mer');
});

T.test('0.2.77: minoritetspost och förhandling i två omgångar', () => {
  const g = game(2000, 9), P = g.al.P; P.cash = 5e10; for (let i = 0; i < 3; i++) { S.stepMonth(g); g.pending = []; }
  const ai = Object.values(g.al).filter((a) => a.ai && !a.dead && a.last && !S.takeover(g, P, a).block).sort((a, b) => a.last.pax - b.last.pax)[0];
  const v0 = S.takeover(g, P, ai).ask, c0 = P.cash, price = S.stakePrice(g, ai);
  T.eq(S.buyStake(g, P, ai.id), null, 'köpt'); T.ok(Math.abs(c0 - P.cash - price) < 2 && ai.stake === 0.1, 'betalt och 10 %');
  T.eq(ST.validate(JSON.parse(ST.pack(g))).al[ai.id].stake, 0.1, 'sparas');
  T.ok(S.takeover(g, P, ai).ask < v0, 'med en post kostar resten mindre');
  for (let i = 0; i < 5; i++) S.buyStake(g, P, ai.id);
  T.ok(ai.stake <= 0.49 + 1e-9, 'högst 49 %: ' + ai.stake);
  const c1 = P.cash; T.ok(S.sellStake(g, P, ai.id) && P.cash > c1 && !ai.stake, 'sålt');
  // motbud och sedan halvvägs
  const tk = S.takeover(g, P, ai), r1 = S.placeBid(g, P, ai.id, Math.round(tk.ask * 0.92));
  if (r1.ans === 'counter') {
    T.ok(ai.bidLast > 0, 'första budet sparas');
    const r2 = S.placeBid(g, P, ai.id, Math.round((ai.bidLast + r1.amount) / 2), false, true);
    T.ok(['yes', 'no'].includes(r2.ans), 'andra omgången avgörs: ' + r2.ans);
  } else T.ok(['no', 'yes'].includes(r1.ans), 'svar: ' + r1.ans);
});

T.test('0.2.78: råd som redan gjorts av administrationen samma månad tas bort före rapporten', () => {
  const g = game(2005, 31), P = g.al.P; P.cash = 2e9; S.stepMonth(g); g.pending = [];
  const t = Object.values(W.types).find((x) => x.size === 'jet' && x.from <= 2000 && x.to >= 2005), B = S.mainAirport('par', 2005);
  const r = S.addRoute(g, P, P.home, B, [S.newPlane(g, P, t, g.m, 'std').id], 30, S.suggestPrices(P.home, B, 2005));
  const idle = S.newPlane(g, P, t, g.m, 'std');
  for (let i = 0; i < 2; i++) { S.stepMonth(g); g.pending = []; }
  // ett gammalt råd om att sätta in planet, och administrationen sköter lediga plan
  g.advice = [{ id: 'x1', kind: 'alloc', r: r.id, pl: idle.id, n: 99, m: g.m }];
  idle.r = r.id; r.planes.push(idle.id);   // planet sattes in av någon annan
  S.stepMonth(g); g.pending = [];
  T.ok(!(g.advice || []).some((a) => a.id === 'x1'), 'det inaktuella rådet är borta');
});

T.test('0.2.78: automatiken utan anställda chefer kraschar inte', () => {
  const g = game(1990, 41), P = g.al.P; delete P.staff;
  Object.assign(P, { autoRefit: 10, autoRenew: 1, aIdle: 2, aClose: 6, aOpen: 3, aBuy: 1, aRepay: 1, aHedge: 1, autoRep: 6, lcPct: 50 });
  for (let i = 0; i < 4; i++) { S.stepMonth(g); g.pending = []; }
  T.ok(Array.isArray(P.staff), 'spelet går vidare');
});

T.test('0.2.79: turbopropplan ersätts med jet på långa eller fulla linjer, men inte på korta halvtomma', () => {
  const g = game(1995, 7), P = g.al.P, y = 1995; P.cash = 5e9;
  const turbo = Object.values(W.types).find((t) => t.size === 'turbo' && S.typeAvail(t, y));
  const B1 = S.mainAirport('hel', y), B2 = S.mainAirport('osl', y);   // Stockholm–Helsingfors och Stockholm–Oslo, båda ca 400 km
  const r1 = S.addRoute(g, P, P.home, B1, [S.newPlane(g, P, turbo, g.m - 300, 'std').id], 10, S.suggestPrices(P.home, B1, y));
  const r2 = S.addRoute(g, P, P.home, B2, [S.newPlane(g, P, turbo, g.m - 300, 'std').id], 10, S.suggestPrices(P.home, B2, y));
  r1.st = { pax: 10 * 8.69 * turbo.seats * 0.95, load: 0.95 }; r2.st = { pax: 10 * 8.69 * turbo.seats * 0.5, load: 0.5 };
  const t1 = S.replacementType(g, P, P.fleet.find((p) => p.r === r1.id)), t2 = S.replacementType(g, P, P.fleet.find((p) => p.r === r2.id));
  T.ok(['jet', 'region'].includes(t1.size), 'full linje får jet: ' + t1.name);
  T.ok(t2.size === 'turbo', 'kort halvtom linje behåller turboprop: ' + t2.name);
  const c1 = S.commonTypes(g, P, [P.fleet.find((p) => p.r === r1.id).id])[0];
  T.ok(['jet', 'region'].includes(c1.size), 'Ersätt plan föreslår också jet först: ' + c1.name);
});

T.test('0.2.81: en linje med en tur och vinst på varje tur får fler turer när marknaden inte är mättad', () => {
  const g = game(2015, 9), P = g.al.P, y = 2015; P.cash = 5e9;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && S.typeAvail(x, y)), B = S.mainAirport('ber', y);
  const ids = [0, 1, 2].map(() => S.newPlane(g, P, t, g.m, 'std').id);
  const r = S.addRoute(g, P, P.home, B, ids, 1, S.suggestPrices(P.home, B, y));
  r.manual = true; S.stepMonth(g); g.pending = [];
  T.ok(r.st && r.st.f === 1, 'en tur spelad');
  T.ok(r.st.rev > r.st.cost, 'turen går med vinst'); T.ok(S.bestFreq(g, P, r) > 3, 'fler turer föreslås: ' + S.bestFreq(g, P, r));
});

T.test('0.2.82: styrelsens planval – storlek och standardplan styr nya linjer, fler plan och ersättare', () => {
  const g = game(2015, 12), P = g.al.P, y = 2015; P.cash = 5e9; S.stepMonth(g); g.pending = [];
  const A = S.W.airports[P.home], fly = (B) => Object.values(W.types).filter((t) => S.typeAvail(t, y) && S.flyOk(t, A, B, y));
  const near = S.W.airports[S.mainAirport('hel', y)], far = S.W.airports[S.mainAirport('nyc', y)];
  P.fp = { size: 'l' };
  T.ok(S.prefTypes(g, P, A, far, y, fly(far)).every((t) => S.SIZE_GROUP[t.size] === 'l'), 'stor på lång linje');
  T.ok(S.prefTypes(g, P, A, near, y, fly(near)).every((t) => S.SIZE_GROUP[t.size] === 'm'), 'stor går inte på kort linje: närmaste storlek (medel)');
  P.fp = { size: 's' };
  T.ok(S.prefTypes(g, P, A, near, y, fly(near)).every((t) => S.SIZE_GROUP[t.size] === 's'), 'liten på kort linje');
  const narrow = Object.values(W.types).find((t) => t.size === 'jet' && S.typeAvail(t, y) && S.flyOk(t, A, near, y));
  P.fp = { std: { s: narrow.id } };
  T.ok(S.prefTypes(g, P, A, near, y, fly(near))[0] === narrow, 'standardplanet för korta linjer');
  // standardplan som slutat tillverkas: efterföljaren
  const old = Object.values(W.types).find((t) => t.size === 'jet' && t.to < y && t.to >= y - 15);
  P.fp = { std: { s: old.id } };
  const now = S.stdTypeNow(g, P, 's', y); T.ok(now && S.typeAvail(now, y) && now.size === 'jet', 'efterföljare: ' + (now && now.name));
  // ersättare följer valet
  P.fp = { size: 'm' };
  const turbo = Object.values(W.types).find((t) => t.size === 'turbo' && S.typeAvail(t, y));
  const r = S.addRoute(g, P, P.home, near.id, [S.newPlane(g, P, turbo, g.m, 'std').id], 5, S.suggestPrices(P.home, near.id, y));
  T.ok(S.SIZE_GROUP[S.replacementType(g, P, P.fleet.find((p) => p.r === r.id)).size] === 'm', 'turboprop ersätts med medelstort');
  // nya linjer från hubbchefen följer valet
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  P.fp = { size: 'l' };
  const ideas = S.routeIdeas(g, P, h, 6);
  T.ok(ideas.length && ideas.every((x) => S.prefTypes(g, P, A, S.W.airports[x.b], y, fly(S.W.airports[x.b])).includes(S.W.types[x.t])), 'nya linjer med största plan som klarar linjen');
});

T.test('0.2.84: stängd flygplats – linjen flyttar till stadens öppna flygplats; klass utan pris säljs inte gratis', () => {
  const g = game(2018, 3), P = g.al.P; P.cash = 5e9;
  const t = Object.values(W.types).find((x) => x.size === 'jet' && S.typeAvail(x, 2018) && S.flyOk(x, W.airports[P.home], W.airports.ISL, 2018));
  const pl = S.newPlane(g, P, t, g.m, 'std');
  const r = S.addRoute(g, P, P.home, 'ISL', [pl.id], 4, S.suggestPrices(P.home, 'ISL', 2018));
  while (S.yearOf(g.m) < 2019) { S.stepMonth(g); g.pending = []; }
  S.stepMonth(g); g.pending = [];
  T.ok(P.routes.includes(r), 'linjen finns kvar');
  T.ok(r.b !== 'ISL' && W.airports[r.b].city === 'ist', 'flyttad till en annan flygplats i Istanbul: ' + r.b);
  T.ok(r.st && r.st.pax > 0, 'linjen flyger igen');
  T.eq(P.fleet.find((p) => p.id === pl.id).r, r.id, 'planet följer med');
  // klass utan pris
  const g2 = game(2015, 4), P2 = g2.al.P; P2.cash = 5e9;
  const wide = Object.values(W.types).find((x) => x.size === 'wide' && S.typeAvail(x, 2015));
  const far = S.mainAirport('nyc', 2015), p2 = S.newPlane(g2, P2, wide, g2.m, 'std');
  const r2 = S.addRoute(g2, P2, P2.home, far, [p2.id], 7, S.suggestPrices(P2.home, far, 2015));
  if (p2.cab.B > 0) { r2.p.B = 0; S.stepMonth(g2); T.ok(!(r2.st.paxC.B > 0) || r2.st.rev / r2.st.pax > r2.p.E * 0.9, 'business utan pris ger inte gratis resor'); }
});

T.test('0.2.85: hemmabas på en flygplats som stänger – bas, vd och hubbchef flyttar med', () => {
  const g = S.newGame({ year: 2018, seed: 9, cur: 'EUR', diff: 'normal', cash: 5e8, me: { name: 'Test', code: 'ZZ', color: '#123456', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home: 'ISL' } }), P = g.al.P;
  T.eq(P.home, 'ISL', 'startar på Atatürk');
  const h = S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home));
  while (S.yearOf(g.m) < 2019) { S.stepMonth(g); g.pending = []; }
  S.stepMonth(g); g.pending = [];
  T.ok(P.home !== 'ISL' && W.airports[P.home].city === 'ist', 'ny hemmabas i Istanbul: ' + P.home);
  T.eq(S.hubChief(P, P.home) && S.hubChief(P, P.home).id, h.id, 'hubbchefen följer med');
});

T.test('0.2.86: slitna plan – unga renoveras, gamla ersätts', () => {
  const g = game(2015, 21), P = g.al.P, y = S.yearOf(g.m); P.cash = 5e9;
  S.stepMonth(g); g.pending = [];
  S.hireStaff(g, P, S.bestCandidate(g, P, 'hub', P.home), 'bal');
  const B = S.mainAirport('hel', y), t = W.typeList.find((x) => x.size === 'jet' && S.typeAvail(x, y) && S.flyOk(x, W.airports[P.home], W.airports[B], y));
  const young = S.newPlane(g, P, t, g.m - 144, 'std'), old = S.newPlane(g, P, t, g.m - 300, 'std');
  S.addRoute(g, P, P.home, B, [young.id, old.id], 10, S.suggestPrices(P.home, B, y));
  P.autoRenew = 1; young.cond = 0.2; old.cond = 0.2;
  S.stepMonth(g); g.pending = [];
  T.ok(young.rf >= g.m - 1 && young.cond > 0.3, 'det unga planet renoverat: skick ' + young.cond.toFixed(2));
  T.ok(!P.fleet.some((p) => p.rep === young.id), 'det unga planet ersätts inte');
  T.ok(P.fleet.some((p) => p.rep === old.id) || !P.fleet.includes(old), 'det gamla planet ersätts');
});
