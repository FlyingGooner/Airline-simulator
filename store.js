// store.js – sparning i Airline buddy: tre sparplatser (ab.slot1–3), inställningar (ab.settings) och backup-filen.
// Backup-filen är okrypterad JSON (undantag U7 i STANDARD.md, bara den här appen): kuvertet {app, format, exported, data}.
// Allt som läses in (sparplats eller fil) går igenom validate(): okända fält tas bort, tal och listor kontrolleras.
// Ingen DOM; testas i Node (tools/tests/unit.test.js).

import { W } from './sim.js';

export const APP = 'airline-buddy', FORMAT = 1;
export const SLOTS = [1, 2, 3];
export const MAX_CHARS = 8e6;   // största backup-fil som läses
const KEY = (n) => 'ab.slot' + n;

/* ---------- Kontroll av data ---------- */
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, d = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const int = (v, lo, hi, d = lo) => Math.round(num(v, lo, hi, d));
const str = (v, max, d = '') => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : d);
const ID = /^[A-Za-z0-9_-]{1,24}$/;
// Prototyp-namn godtas aldrig som id eller nyckel (säkerhetsgranskning 2026-12-18).
const BAD = new Set(['__proto__', 'constructor', 'prototype']);
const id = (v) => (typeof v === 'string' && ID.test(v) && !BAD.has(v) ? v : null);
// Flygplatser och plantyper måste finnas i spelvärlden, annars kraschar simuleringen.
// Flygplatser som tagits bort (för kort bana, 0.2) flyttas till stadens huvudflygplats i gamla sparningar.
const MOVED = { BMA: 'ARN', LCY: 'LHR' };
const apId = (v) => { let x = id(v); if (x && Object.hasOwn(MOVED, x)) x = MOVED[x]; return x && Object.hasOwn(W.airports, x) ? x : null; };
const typeId = (v) => { const x = id(v); return x && Object.hasOwn(W.types, x) ? x : null; };
const COLOR = /^#[0-9a-fA-F]{3,8}$/;
const color = (v, d) => (typeof v === 'string' && COLOR.test(v) ? v : d);
const PRESETS = ['max', 'eco', 'std', 'prem'];
const BIG = 1e13;

function vPlane(p) {
  p = planeObj(p);
  if (!isObj(p) || !id(p.id) || !typeId(p.t)) return null;
  const cab = isObj(p.cab) ? p.cab : {};
  const o = { id: p.id, t: p.t, built: int(p.built, 0, 30000), cond: num(p.cond, 0.1, 1, 1), cab: { E: int(cab.E, 0, 900), W: int(cab.W, 0, 300), B: int(cab.B, 0, 200), F: int(cab.F, 0, 100) },
    preset: PRESETS.includes(p.preset) ? p.preset : 'std', r: id(p.r) };
  if (p.del != null) o.del = int(p.del, 0, 30000);
  if (p.idle) o.idle = int(p.idle, 0, 999);
  if (isObj(p.lease)) o.lease = { fee: num(p.lease.fee, 0, 1e8, 0), until: int(p.lease.until, 0, 30000) };
  if (p.name) o.name = str(p.name, 30);
  if (p.lent) o.lent = int(p.lent, 0, 30000);
  if (p.fix) o.fix = int(p.fix, 0, 30000);
  if (p.rf) o.rf = int(p.rf, 0, 30000);   // renoverat (månad)
  if (id(p.for)) o.for = id(p.for);
  if (id(p.rep)) o.rep = id(p.rep);
  if (p.rs === 1 && o.rep) o.rs = 1;
  return o;
}
function vRoute(r) {
  r = routeObj(r);
  if (!isObj(r) || !id(r.id) || !apId(r.a) || !apId(r.b) || apId(r.a) === apId(r.b) || !Array.isArray(r.planes)) return null;
  r = { ...r, a: apId(r.a), b: apId(r.b) };
  const p = isObj(r.p) ? r.p : {};
  const o = { id: r.id, a: r.a, b: r.b, planes: r.planes.map(id).filter(Boolean).slice(0, 200), freq: int(r.freq, 0, 200), p: { E: int(p.E, 0, 1e6), W: int(p.W, 0, 1e6), B: int(p.B, 0, 1e6), F: int(p.F, 0, 1e6) },
    promo: null, st: null, loss: int(r.loss, 0, 9999), since: int(r.since, 0, 30000) };
  if (isObj(r.promo)) o.promo = { pct: int(r.promo.pct, 0, 90), until: int(r.promo.until, 0, 30000) };
  if (r.under) o.under = int(r.under, 0, 99);
  if (r.manual) o.manual = 1;
  if (['bal', 'agg', 'prof'].includes(r.mgr)) o.mgr = r.mgr;
  if (typeof r.cr === 'number' && [-15, -5, 0, 5, 15].includes(r.cr)) o.cr = r.cr;
  if (r.nm) o.nm = int(r.nm, 0, 30000);
  if (r.ms) o.ms = 1;
  if (r.pu) o.pu = int(r.pu, 0, 40);   // linjechefens höjning över strategin (%) när linjen är full   // du har själv valt linjechefens strategi: hubbchefen ändrar den inte
  if (isObj(r.fc)) { o.fc = { p: int(r.fc.p, -1e9, 1e9), at: int(r.fc.at, 0, 30000) }; if (id(r.fc.by)) o.fc.by = id(r.fc.by); }
  if (isObj(r.floor)) o.floor = { p: int(r.floor.p, 0, 1e6), until: int(r.floor.until, 0, 30000) };
  if (Array.isArray(r.sea) && r.sea.length === 2) o.sea = [int(r.sea[0], 0, 11), int(r.sea[1], 0, 11)];
  if (isObj(r.st)) {
    const s = r.st, pc = isObj(s.paxC) ? s.paxC : {};
    o.st = { pax: int(s.pax, 0, 1e9), paxC: { E: int(pc.E, 0, 1e9), W: int(pc.W, 0, 1e9), B: int(pc.B, 0, 1e9), F: int(pc.F, 0, 1e9) }, seats: int(s.seats, 0, 1e9), load: num(s.load, 0, 1.5),
      rev: num(s.rev, -BIG, BIG, 0), cost: num(s.cost, -BIG, BIG, 0), profit: num(s.profit, -BIG, BIG, 0), share: num(s.share, 0, 1), m: int(s.m, 0, 30000) };
    if (s.f != null) o.st.f = num(s.f, 0, 1000);
  }
  return o;
}
const vMap = (m, f, max = 400) => { const o = {}; if (isObj(m)) for (const [k, v] of Object.entries(m).slice(0, max)) { const x = f(v); if (id(k) && x != null) o[k] = x; } return o; };
const STAKE_MAX_V = 0.49;
function vAirline(a) {
  if (!isObj(a) || !id(a.id) || !apId(a.home)) return null;
  a = { ...a, home: apId(a.home) };
  const inv = isObj(a.inv) ? a.inv : {};
  const logo = isObj(a.logo) ? a.logo : {};
  const o = { id: a.id, name: str(a.name, 40, '?') || '?', code: str(a.code, 3, '??'), color: color(a.color, '#336699'), accent: color(a.accent, '#ffffff'),
    logo: { sym: ['star', 'wave', 'bird', 'arrow', 'sun', 'leaf', 'crown'].includes(logo.sym) ? logo.sym : 'star', shape: logo.shape === 'square' ? 'square' : 'circle' },
    home: a.home, persona: ['c', 'a', 'p', 'l'].includes(a.persona) ? a.persona : 'c', ai: a.ai !== false, cash: num(a.cash, -BIG, BIG, 0),
    loans: (Array.isArray(a.loans) ? a.loans : []).filter(isObj).slice(0, 100).map((l) => ({ id: id(l.id) || 'l0', kind: l.kind === 'plane' ? 'plane' : 'bank', bal: num(l.bal, 0, BIG, 0), amt: num(l.amt, 0, BIG, 0), rate: num(l.rate, 0, 40, 5), left: int(l.left, 0, 600), fixed: true, ...(Array.isArray(l.pl) ? { pl: l.pl.map(id).filter(Boolean).slice(0, 200) } : {}) })),
    rep: num(a.rep, 0, 100, 50), aware: vMap(a.aware, (v) => num(v, 0, 1, null)),
    loyal: vMap(a.loyal, (v) => (Array.isArray(v) && v.length === 2 ? [num(v[0], 0, 100, 0), num(v[1], 0, 100, 0)] : null), 1000),
    inv: { service: int(inv.service, 0, 4, 2), marketing: int(inv.marketing, 0, 4, 2), maint: int(inv.maint, 0, 4, 2), staff: int(inv.staff, 0, 4, 2), admin: int(inv.admin, 0, 4, 2) },
    fleet: (Array.isArray(a.fleet) ? a.fleet : []).slice(0, 3000).map(vPlane).filter(Boolean),
    routes: (Array.isArray(a.routes) ? a.routes : []).slice(0, 1500).map(vRoute).filter(Boolean),
    neg: int(a.neg, 0, 999), dead: int(a.dead, 0, 30000), founded: int(a.founded, 0, 3000), last: null, promoCost: 0,
    hist: (Array.isArray(a.hist) ? a.hist : []).filter(isObj).slice(-960).map((h) => ({ m: int(h.m, 0, 30000), rev: num(h.rev, -BIG, BIG, 0), profit: num(h.profit, -BIG, BIG, 0), ebitda: num(h.ebitda, -BIG, BIG, 0), pax: num(h.pax, 0, BIG, 0), cash: num(h.cash, -BIG, BIG, 0), ...(h.sh != null ? { sh: num(h.sh, 0, 1, 0) } : {}), ...(h.rep != null ? { rep: num(h.rep, 0, 100, 50) } : {}) })) };
  // Plan och linjer måste peka på varandra; det som pekar fel släpps.
  const pl = new Set(o.fleet.map((x) => x.id)), rt = new Set(o.routes.map((x) => x.id));
  for (const r of o.routes) r.planes = r.planes.filter((x) => pl.has(x));
  for (const x of o.fleet) if (x.r && !rt.has(x.r)) x.r = null;
  { const byR = new Map(o.routes.map((r) => [r.id, r])); for (const x of o.fleet) if (x.r) { const r = byR.get(x.r); if (!r.planes.includes(x.id)) r.planes.push(x.id); } }   // planet finns i linjens lista (prestanda: sim.js planesOn)
  // Nav, störningar och säkerhet (0.2)
  if (Array.isArray(a.hubs)) o.hubs = a.hubs.filter((h) => isObj(h) && apId(h.ap) && apId(h.ap) !== o.home).map((h) => ({ ap: apId(h.ap), since: int(h.since, 0, 30000) })).filter((h, i, all) => all.findIndex((x) => x.ap === h.ap) === i).slice(0, 12);
  if (isObj(a.hubStat)) o.hubStat = vMap(a.hubStat, (v) => int(v, 0, 1e9, null), 10);
  if (isObj(a.ground)) { o.ground = {}; for (const [k, v] of Object.entries(a.ground).slice(0, 40)) if (typeId(k)) o.ground[k] = int(v, 0, 99999); }
  if (isObj(a.risk) && typeId(a.risk.t)) o.risk = { t: a.risk.t, until: int(a.risk.until, 0, 30000) };
  if (a.strike) o.strike = int(a.strike, 0, 6);
  if (a.wageM) { o.wageM = int(a.wageM, 0, 36); o.wageF = num(a.wageF, 1, 1.3, 1); }
  if (Array.isArray(a.accY)) o.accY = a.accY.slice(-10).map((m) => int(m, 0, 30000));
  if (Array.isArray(a.incT)) o.incT = a.incT.filter((z) => isObj(z) && typeId(z.t)).slice(-20).map((z) => ({ m: int(z.m, 0, 30000), t: z.t }));
  if (a.xcost) o.xcost = num(a.xcost, 0, BIG, 0);
  if (a.xsale) o.xsale = num(a.xsale, -BIG, 0, 0);   // förlust vid försäljning av plan, bokförs vid månadens slut
  if (a.tfM) o.tfM = int(a.tfM, 0, 30000);
  if (a.flag) o.flag = 1;
  if (a.bidAt) o.bidAt = int(a.bidAt, 0, 30000);
  if (a.bidBan) o.bidBan = int(a.bidBan, 0, 30000);
  if (a.idleM) o.idleM = int(a.idleM, 0, 999);
  // Relationer (0.3): relation per bolag, övriga intäkter, värvad personal
  if (isObj(a.rel)) o.rel = vMap(a.rel, (v) => num(v, -100, 100, null), 300);
  if (Array.isArray(a.extra)) o.extra = a.extra.filter(isObj).slice(0, 20).map((e) => ({ amt: num(e.amt, 0, 1e9, 0), left: int(e.left, 1, 24) }));
  if (a.recruitM) { o.recruitM = int(a.recruitM, 0, 12); o.recruitF = num(a.recruitF, 0.9, 1, 1); }
  if ([1, 2].includes(a.ffp)) o.ffp = a.ffp;
  if (a.owner === 'P' && a.id !== 'P') o.owner = 'P';
  if (a.stake > 0 && a.id !== 'P' && a.owner !== 'P' && !a.dead) o.stake = num(a.stake, 0, STAKE_MAX_V, 0);
  if (a.bidLast > 0 && a.id !== 'P' && a.owner !== 'P' && !a.dead) o.bidLast = num(a.bidLast, 0, 1e11, 0);
  if (o.owner && ['grow', 'bal', 'cash'].includes(a.sm)) o.sm = a.sm;
  if (o.owner && isObj(a.ceo)) { const c = a.ceo; o.ceo = { id: str(c.id, 40) || 'v', n: str(c.n, 40) || '?', f: c.f ? 1 : 0, cc: typeof c.cc === 'string' && /^[A-Z]{2}$/.test(c.cc) ? c.cc : 'GB', by: int(c.by, 1880, 2040, 1960), sk: num(c.sk, 1, 5, 2), sal: num(c.sal, 0, 1e8, 0), hm: int(c.hm, 0, 30000) }; }
  if (Array.isArray(a.staff)) o.staff = a.staff.filter(isObj).slice(0, 400).map((p) => {
    const role = ['adm', 'hub', 'line'].includes(p.role) ? p.role : null, at = role === 'hub' || role === 'adm' ? apId(p.at) : id(p.at);   // flottchefen (0.2.23–0.2.24) togs bort 0.2.25
    if (!role || !at || !id(p.id)) return null;
    const sk = num(p.sk, 1, 5, 2);
    const x = { id: p.id, n: str(p.n, 40) || '?', f: p.f ? 1 : 0, cc: typeof p.cc === 'string' && /^[A-Z]{2}$/.test(p.cc) ? p.cc : 'GB', by: int(p.by, 1880, 2040, 1960), sk, pot: num(p.pot, sk, 5, sk),
      sal: num(p.sal, 0, 1e8, 0), dr: num(p.dr, 0.5, 1.5, 1), role, at, hm: int(p.hm, 0, 30000), cz: int(p.cz ?? p.hm, 0, 30000), mor: num(p.mor, 0, 100, 60), rv: int(p.rv ?? p.hm, 0, 30000) };
    if (p.pr != null) x.pr = int(p.pr, 0, 30000);
    x.cf = num(p.cf, 0, 100, 50);
    if (p.ask === true) x.ask = true;
    if (p.ah === true && role === 'hub') x.ah = true;
    if (p.md === 1 && (role === 'hub' || role === 'adm')) x.md = 1;   // mandat: gör själv
    if (p.lead === true && role === 'hub') x.lead = true;
    if (role === 'hub' && ['bal', 'agg', 'prof'].includes(p.hs)) x.hs = p.hs;
    if (role === 'hub' && p.sv === 1) x.sv = 1;   // sparordern från administrationen gäller
    if (role === 'line' && Array.isArray(p.xr)) { const xr = [...new Set(p.xr.filter((v) => id(v) && v !== at))].slice(0, 5); if (xr.length) x.xr = xr; }
    if (p.sick != null) x.sick = int(p.sick, 0, 30000);
    if (p.wk) x.wk = int(p.wk, 0, 600);   // månader i rad som svag
    if (p.w) x.w = int(p.w, 0, 9);
    if (p.lw != null) x.lw = int(p.lw, 0, 30000);
    if (role === 'hub' && ['m', 'n', 'h'].includes(p.hd)) x.hd = p.hd;
    if (role === 'hub' && [4, 5, 6].includes(p.sp)) x.sp = p.sp;
    if (role === 'hub' && Number.isInteger(p.lc) && p.lc >= 1 && p.lc <= 500) x.lc = p.lc;   // mål för antal linjechefer
    return x;
  }).filter(Boolean);
  if (a.ask === true) o.ask = true;
  if (a.autoHub === true) o.autoHub = true;
  if (['bal', 'agg', 'prof'].includes(a.cs)) o.cs = a.cs;
  if ([6, 12, 24].includes(a.autoRep)) o.autoRep = a.autoRep;
  if (a.autoRenew === 1) o.autoRenew = 1;
  if (a.fp && typeof a.fp === 'object') {   // styrelsens planval
    const fp = {}; if (['s', 'm', 'l'].includes(a.fp.size)) fp.size = a.fp.size;
    const sd = a.fp.std && typeof a.fp.std === 'object' ? a.fp.std : {}, std = {};
    for (const k of ['s', 'm', 'l']) { const id = typeId(sd[k]); if (id) std[k] = id; }
    if (Object.keys(std).length) fp.std = std;
    if (fp.size || fp.std) o.fp = fp;
  }
  if ([1, 8, 10, 12, 15].includes(a.autoRefit)) o.autoRefit = a.autoRefit === 1 ? 12 : a.autoRefit;   // renovera vart n:te år
  if (a.invAdm === 1) o.invAdm = 1;
  if ([1, 2].includes(a.aIdle)) o.aIdle = a.aIdle;   // administrationen: lediga plan (1 sätt in, 2 sätt in eller sälj)
  if ([6, 12].includes(a.aClose)) o.aClose = a.aClose;   // lägg ned förlustlinjer efter så många månader
  if ([1, 3, 5].includes(a.aOpen)) o.aOpen = a.aOpen;   // nya linjer per nav och kvartal
  if (a.aBuy === 1) o.aBuy = 1; if (a.aRepay === 1) o.aRepay = 1; if (a.aHedge === 1) o.aHedge = 1; if (a.repShort === 1) o.repShort = 1;
  if ([100, 50, 33, 25, 17].includes(a.lcPct)) o.lcPct = a.lcPct;   // linjechefer per linje, procent   // administrationen får ändra satsningarna   // hubbcheferna renoverar kabiner   // hubbcheferna ersätter slitna plan med leasade   // administrationen byter ut svaga chefer efter så många månader   // bolagets strategi från administrationen
  if (isObj(a.hset)) {   // hubbarnas och administrationens inställningar (följer platsen, inte chefen)
    o.hset = {};
    for (const [k, c] of Object.entries(a.hset).slice(0, 20)) {
      if (!isObj(c) || !id(c.id) || (k !== 'adm' && !apId(k))) continue;
      const x = { id: c.id };
      if (c.md === 1) x.md = 1;
      if (k !== 'adm') {
        if (c.ah === true) x.ah = true;
        if (c.lead === true) x.lead = true;
        if (['bal', 'agg', 'prof'].includes(c.hs)) x.hs = c.hs;
        if (c.sv === 1) x.sv = 1;
        if (['m', 'n', 'h'].includes(c.hd)) x.hd = c.hd;
        if ([4, 5, 6].includes(c.sp)) x.sp = c.sp;
        if (Number.isInteger(c.lc) && c.lc >= 1 && c.lc <= 500) x.lc = c.lc;
      }
      o.hset[k] = x;
    }
  }
  if (Number.isInteger(a.lim) && a.lim >= 0 && a.lim <= 4) o.lim = a.lim;
  if (a.cw === 1) o.cw = 1;   // bytesservice: vänta på anslutande resenärer
  if (a.cb === 1) o.cb = 1;   // bytesservice: gratis ombokning vid försening   // chefernas gräns per månad (CHIEF_LIM)
  if (a.admLead === true) o.autoHub = true;   // äldre sparning: administrationen skötte hubbcheferna
  if (['m', 'n', 'h'].includes(a.admHd)) o.admHd = a.admHd;
  if (isObj(a.hedge)) o.hedge = { p: num(a.hedge.p, 0.05, 5, 1), until: int(a.hedge.until, 0, 30000), from: int(a.hedge.from, 0, 30000) };
  if (isObj(a.camp)) o.camp = vMap(a.camp, (v) => int(v, 0, 30000, null));
  if (isObj(a.last)) { o.last = {}; for (const [k, v] of Object.entries(a.last).slice(0, 30)) if (/^[a-z]{1,12}$/.test(k)) o.last[k] = num(v, -BIG, BIG, 0); }
  return o;
}
export const CURS = ['SEK', 'EUR', 'USD', 'GBP', 'NOK', 'DKK', 'JPY', 'AUD', 'CAD', 'CHF'];
// Kontrollerar ett helt spel. Returnerar null om det inte går att använda.
export function validate(g) {
  if (!isObj(g) || g.v !== 1 || !isObj(g.al) || !isObj(g.al.P)) return null;
  const al = {};
  for (const [k, v] of Object.entries(g.al).slice(0, 200)) { const a = vAirline(v); if (a && a.id === k) al[k] = a; }
  if (!al.P) return null;
  al.P.ai = false;
  for (const a of Object.values(al)) if (a.id !== 'P') a.ai = true;
  const stop = isObj(g.stop) ? g.stop : {};
  const out = { v: 1, seed: int(g.seed, 0, 4294967295), rs: int(g.rs, -2147483648, 2147483647), m: int(g.m, 1960 * 12, 2041 * 12), start: int(g.start, 1960 * 12, 2041 * 12),
    cur: CURS.includes(g.cur) ? g.cur : 'SEK', diff: ['easy', 'normal', 'hard', 'expert'].includes(g.diff) ? g.diff : 'normal', nid: int(g.nid, 0, 1e9), me: 'P', al, over: null, events: [],
    stop: { events: stop.events !== false, delivery: stop.delivery !== false, cashLow: stop.cashLow !== false, loss: stop.loss !== false },
    news: (Array.isArray(g.news) ? g.news : []).filter(isObj).slice(-60).map((n) => ({ m: int(n.m, 0, 30000), kind: ['bankrupt', 'new', 'closed', 'stateaid', 'accident', 'acquired', 'subsidiary', 'subceo', 'crisisaid', 'crisis'].includes(n.kind) ? n.kind : 'new', id: id(n.id) || 'x', name: str(n.name, 40), ...(n.by ? { by: str(n.by, 40) } : {}) })),
    usedPool: [] };
  const opt = isObj(g.opt) ? g.opt : {};
  out.opt = { auto: ['ask', 'A', 'B', 'C'].includes(opt.auto) ? opt.auto : 'ask', acc: opt.acc !== false };
  out.fx = num(g.fx, 0.75, 1.35, 1);
  if (g.cal != null) out.cal = int(g.cal, 0, 99, 0);
  out.advice = (Array.isArray(g.advice) ? g.advice : []).filter((a) => isObj(a) && ['match', 'raise', 'cut', 'season', 'hedge', 'ffp', 'low', 'inv', 'hire', 'replace', 'pay', 'close', 'alloc', 'more', 'shift', 'strat', 'use', 'camp', 'sell', 'hub', 'rival', 'save', 'calm', 'idea'].includes(a.kind)).slice(-24).map((a) => {
    if (a.kind === 'inv') return ['service', 'marketing', 'maint'].includes(a.k) && [1, -1].includes(a.d) ? { id: str(a.id, 20) || 'a', kind: 'inv', m: int(a.m, 0, 30000), k: a.k, d: a.d, v: int(a.v, 0, 100) } : null;
    const x = { id: str(a.id, 20) || 'a', kind: a.kind, m: int(a.m, 0, 30000) };
    if (['season', 'peak', 'cap', 'price', 'freq', 'aware', 'rep', 'service', 'plane', 'open', 'promo', 'conn', 'few', 'no', 'doubt'].includes(a.c)) x.c = a.c;
    if (typeof a.cc === 'string' && /^[A-Z]{2}$/.test(a.cc)) x.cc = a.cc;
    if (id(a.r)) x.r = a.r; if (id(a.al) && al[a.al]) x.al = a.al;
    if (a.p != null) x.p = int(a.p, 0, 1e6); if (a.n != null) x.n = int(a.n, 0, a.kind === 'match' ? 4 : 9999);
    if (id(a.by)) x.by = a.by; if (id(a.s)) x.s = a.s; if (apId(a.ap)) x.ap = apId(a.ap); if (id(a.pl)) x.pl = a.pl; if (typeId(a.t)) x.t = a.t;
    if (['hub', 'line'].includes(a.role)) x.role = a.role;
    if (['bal', 'agg', 'prof'].includes(a.v)) x.v = a.v;
    if (['new', 'top', 'good', 'weak', 'comfy', 'unhappy'].includes(a.st)) x.st = a.st;
    if (a.amt != null) x.amt = num(a.amt, 0, 1e8, 0); if (a.f != null) x.f = int(a.f, 1, 200);
    if (id(a.to)) x.to = a.to; if (apId(a.b)) x.b = apId(a.b); if (['comp', 'shift'].includes(a.rec)) x.rec = a.rec; if (a.pr != null) x.pr = num(a.pr, -1e9, 1e9, 0);
    return x;
  }).filter((a) => a && (a.kind !== 'match' || (a.al && a.r && a.p)) && (a.kind !== 'low' || (a.r && a.c)) && (a.kind !== 'hire' || (a.role === 'hub' ? a.ap : a.r))
    && (!['replace', 'pay'].includes(a.kind) || a.s) && (a.kind !== 'pay' || a.amt) && (a.kind !== 'close' || a.r) && (a.kind !== 'alloc' || (a.r && a.pl)) && (a.kind !== 'more' || a.r) && (a.kind !== 'strat' || (a.r && a.v)) && (a.kind !== 'use' || (a.pl && a.ap && a.b)) && (a.kind !== 'idea' || (a.ap && a.b && a.t)) && (a.kind !== 'sell' || a.pl) && (a.kind !== 'hub' || a.ap) && (a.kind !== 'camp' || (a.r && (a.c === 'promo' || (a.c === 'aware' && a.cc)))) && (a.kind !== 'shift' || (a.r && a.rec && (a.to ? a.pl : a.b))) && (a.kind !== 'save' || ['bal', 'prof'].includes(a.v)) && (a.kind !== 'rival' || (a.r && a.al && ['promo', 'price', 'service', 'conn'].includes(a.c))));
  const WHATS = ['freq+', 'freq-', 'price+', 'price-', 'match', 'cabin'];
  out.props = (Array.isArray(g.props) ? g.props : []).filter((x) => isObj(x) && id(x.r) && WHATS.includes(x.what)).slice(-60).map((x) => {
    const o = { id: str(x.id, 20) || 'x', r: x.r, what: x.what, m: int(x.m, 0, 30000) };
    const a = apId(x.a), b = apId(x.b); if (a && b) { o.a = a; o.b = b; }
    if (x.freq != null) o.freq = int(x.freq, 1, 200);
    if (x.f != null) { o.f = num(x.f, 0.3, 3, 1); o.lo = int(x.lo, 0, 1e6); o.hi = int(x.hi, 0, 1e6, 1e6); }
    if (isObj(x.p)) { o.p = {}; for (const c of ['E', 'W', 'B', 'F']) if (x.p[c] != null) o.p[c] = int(x.p[c], 0, 1e6); }
    if (['bal', 'agg', 'prof'].includes(x.mgr)) o.mgr = x.mgr;
    if (x.what === 'cabin' && id(x.pl) && ['eco', 'std', 'prem'].includes(x.cab)) { o.pl = x.pl; o.cab = x.cab; }
    if (typeof x.why === 'string' && /^[a-z]{2,8}$/.test(x.why)) o.why = x.why;
    return o;
  }).filter((o) => o.a && (o.freq != null || o.f != null || o.cab));
  if (isObj(g.ms)) { out.ms = {}; for (const k of ['jet', 'long', 'routes10', 'pax1m', 'home', 'region', 'world']) if (g.ms[k] != null) out.ms[k] = int(g.ms[k], 0, 30000); }
  const KINDS = ['cancel', 'delay', 'overbook', 'strike', 'typefault', 'accident', 'strand', 'lend', 'recruit', 'share', 'bidme', 'salary', 'poach', 'complaint', 'chiefq', 'relief'], CAUSES = ['tech', 'staff', 'weather', 'maint', 'other'];
  out.pending = (Array.isArray(g.pending) ? g.pending : []).filter((d) => isObj(d) && KINDS.includes(d.kind)).slice(0, 10).map((d) => {
    const x = { kind: d.kind, id: str(d.id, 20) || 'd', m: int(d.m, 0, 30000) };
    if (CAUSES.includes(d.cause)) x.cause = d.cause;
    if (id(d.r)) x.r = d.r;
    if (typeId(d.t)) x.t = d.t;
    for (const k of ['pax', 'fare', 'n']) if (d[k] != null) x[k] = int(d[k], 0, 1e7);
    const a = apId(d.a), b = apId(d.b);
    if (a && b) { x.a = a; x.b = b; }
    for (const k of ['al', 'p', 'friend', 'foe']) if (id(d[k])) x[k] = d[k];
    if (['minor', 'hull', 'fatal'].includes(d.sev)) x.sev = d.sev;
    for (const k of ['dmg', 'onboard']) if (d[k] != null) x[k] = num(d[k], 0, 1e11, 0);
    if (apId(d.ap)) x.ap = apId(d.ap);
    if (d.amt != null) x.amt = num(d.amt, 0, BIG, 0);
    if (id(d.s)) x.s = d.s;
    const act = (o) => (isObj(o) && ['freq+', 'freq-', 'price+', 'price-', 'match'].includes(o.what) ? (o.freq != null ? { what: o.what, freq: int(o.freq, 1, 200) } : { what: o.what, f: num(o.f, 0.8, 1.2, 1) }) : null);
    if (d.kind === 'chiefq') { x.qa = act(d.qa); x.qc = act(d.qc); if (['full', 'low', 'dear', 'cheap'].includes(d.why)) x.why = d.why; }
    if (Array.isArray(d.list)) x.list = d.list.filter((v) => Array.isArray(v) && id(v[0])).slice(0, 40).map((v) => [v[0], num(v[1], 0, 1e8, 0)]);
    return x;
  }).filter((d) => (d.kind !== 'relief' || d.s) && (d.kind !== 'salary' || (d.list && d.list.length)) && (d.kind !== 'poach' || (d.s && d.al && al[d.al] && d.amt)) && (d.kind !== 'complaint' || (d.s && d.r)) && (d.kind !== 'chiefq' || (d.s && d.r && d.qa && d.qc)) && (d.kind !== 'typefault' || (d.t && d.n >= 1)) && (d.kind !== 'accident' || (d.t && d.a && d.b)) && (!['strand', 'lend', 'recruit', 'share', 'bidme'].includes(d.kind) || (d.al && al[d.al] && (d.kind !== 'lend' || d.p) && (d.kind !== 'share' || d.ap) && (d.kind !== 'strand' || d.r)))).slice(0, 3);
  out.log = (Array.isArray(g.log) ? g.log : []).filter((l) => isObj(l) && KINDS.includes(l.kind)).slice(-40).map((l) => ({ m: int(l.m, 0, 30000), kind: l.kind, cause: CAUSES.includes(l.cause) ? l.cause : undefined, k: ['A', 'B', 'C'].includes(l.k) ? l.k : 'B', auto: !!l.auto, cost: num(l.cost, 0, BIG, 0) }));
  // Begagnatutbudet: bara plantyper som finns, och inga datum efter spelets månad (säkerhetsgranskning 2026-12-19).
  out.usedPool = (Array.isArray(g.usedPool) ? g.usedPool : []).filter((u) => isObj(u) && typeId(u.t)).slice(-200)
    .map((u) => ({ id: str(u.id, 30), t: u.t, built: int(u.built, 0, out.m), cond: num(u.cond, 0.1, 1, 0.7), since: int(u.since, 0, out.m) }));
  if (g.askM) out.askM = int(g.askM, 0, 30000);
  if (isObj(g.over)) out.over = { m: int(g.over.m, 0, 30000), why: ['end', 'sold'].includes(g.over.why) ? g.over.why : 'bankrupt', ...(g.over.why === 'sold' ? { value: num(g.over.value, 0, BIG, 0), by: str(g.over.by, 40) } : {}) };
  if (g.bidMeAt) out.bidMeAt = int(g.bidMeAt, 0, 30000);
  if (isObj(g.meta)) out.meta = { name: str(g.meta.name, 40), saved: str(g.meta.saved, 30) };
  return out;
}

/* ---------- Sparplatser ---------- */
const ls = () => globalThis.localStorage;
// Spelet utan sådant som räknas fram igen (cachar, tillfälliga fält).
// Plan och linjer sparas som rader (listor) i stället för objekt: en sparplats blir ungefär hälften så stor.
const planeRow = (p) => (Array.isArray(p) ? p : [p.id, p.t, p.built, Math.round(p.cond * 1000), PRESETS.indexOf(p.preset), p.r || 0, p.cab.E, p.cab.B, p.cab.F, p.del || 0, p.idle || 0, p.name || 0, p.lease ? [p.lease.fee, p.lease.until] : 0, p.lent || 0, p.fix || 0, p.cab.W || 0, p.rs ? 1 : 0, p.for || 0, p.rep || 0, p.rf || 0]);   // [16] = sälj det gamla när ersättaren kommer (förut lås, borttaget 0.2.25)
const routeRow = (r) => (Array.isArray(r) ? r : [r.id, r.a, r.b, r.planes.join(' '), r.freq, r.p.E, r.p.B, r.p.F, r.loss, r.since, r.promo ? [r.promo.pct, r.promo.until] : 0,
  r.st ? [r.st.pax, r.st.paxC.E, r.st.paxC.B, r.st.paxC.F, r.st.seats, Math.round(r.st.load * 1000), Math.round(r.st.rev), Math.round(r.st.cost), Math.round(r.st.share * 1000), r.st.m, r.st.paxC.W || 0, r.st.f || 0] : 0, r.p.W || 0, r.sea || 0, r.under || 0, r.floor ? [r.floor.p, r.floor.until] : 0, r.manual ? 1 : 0, r.mgr || 0, r.cr ?? null, r.fc ? [r.fc.p, r.fc.at, r.fc.by || 0] : 0, r.nm || 0, r.ms ? 1 : 0, r.pu || 0]);
function planeObj(a) {
  if (!Array.isArray(a)) return a;
  const o = { id: a[0], t: a[1], built: a[2], cond: a[3] / 1000, preset: PRESETS[a[4]], r: a[5] || null, cab: { E: a[6], W: a[15] || 0, B: a[7], F: a[8] } };
  if (a[9]) o.del = a[9]; if (a[10]) o.idle = a[10]; if (a[11]) o.name = a[11]; if (Array.isArray(a[12])) o.lease = { fee: a[12][0], until: a[12][1] }; if (a[13]) o.lent = a[13]; if (a[14]) o.fix = a[14]; if (a[16] === 1) o.rs = 1; if (a[17]) o.for = a[17]; if (a[18]) o.rep = a[18]; if (a[19]) o.rf = a[19];
  return o;
}
function routeObj(a) {
  if (!Array.isArray(a)) return a;
  const st = Array.isArray(a[11]) ? a[11] : null;
  return { id: a[0], a: a[1], b: a[2], planes: typeof a[3] === 'string' && a[3] ? a[3].split(' ') : [], freq: a[4], p: { E: a[5], W: a[12] || 0, B: a[6], F: a[7] }, sea: Array.isArray(a[13]) ? a[13] : null, under: a[14] || 0, floor: Array.isArray(a[15]) ? { p: a[15][0], until: a[15][1] } : null, manual: a[16] || 0, mgr: a[17] || null, cr: a[18] ?? null, fc: Array.isArray(a[19]) ? { p: a[19][0], at: a[19][1], by: a[19][2] || null } : null, ...(a[20] ? { nm: a[20] } : {}), ...(a[21] ? { ms: 1 } : {}), ...(a[22] ? { pu: a[22] } : {}), loss: a[8], since: a[9],
    promo: Array.isArray(a[10]) ? { pct: a[10][0], until: a[10][1] } : null,
    st: st ? { pax: st[0], paxC: { E: st[1], W: st[10] || 0, B: st[2], F: st[3] }, seats: st[4], load: st[5] / 1000, rev: st[6], cost: st[7], profit: st[6] - st[7], share: st[8] / 1000, m: st[9], ...(st[11] ? { f: st[11] } : {}) } : null };
}
// Decimaltal avrundas (andelar till tre decimaler, belopp till hela dollar) så att en sparplats blir mindre.
const SKIP = new Set(['used', '_sup', '_o', 'events']);
export function pack(g) {
  return JSON.stringify(g, (k, v) => {
    if (SKIP.has(k)) return undefined;
    if (k === 'fleet' && Array.isArray(v)) return v.map(planeRow);
    if (k === 'routes' && Array.isArray(v)) return v.map(routeRow);
    if (typeof v === 'number' && !Number.isInteger(v)) return Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 1000) / 1000;
    if (v === null && (k === 'promo' || k === 'r' || k === 'st')) return undefined;
    return v;
  });
}
export function saveSlot(n, g) {
  g.meta = { name: g.al.P.name, saved: new Date().toISOString() };
  try { ls().setItem(KEY(n), pack(g)); return true; } catch { return false; }
}
export function loadSlot(n) {
  try { const s = ls().getItem(KEY(n)); return s ? validate(JSON.parse(s)) : null; } catch { return null; }
}
export function deleteSlot(n) { try { ls().removeItem(KEY(n)); } catch { /* blockerad lagring */ } }
// Kort sammanfattning för startskärmen utan att hela spelet kontrolleras.
export function slotInfo(n) {
  try {
    const s = ls().getItem(KEY(n));
    if (!s) return null;
    const g = JSON.parse(s), P = g && g.al && g.al.P;
    if (!P) return null;
    return { name: str(P.name, 40), m: int(g.m, 0, 30000), cash: num(P.cash, -BIG, BIG, 0), cur: CURS.includes(g.cur) ? g.cur : 'SEK', color: color(P.color, '#336699'), over: !!g.over, kb: Math.round(s.length / 1024) };
  } catch { return null; }
}

/* ---------- Inställningar ---------- */
export function loadSettings() {
  let s = {};
  try { s = JSON.parse(ls().getItem('ab.settings') || '{}') || {}; } catch { s = {}; }
  return { slot: SLOTS.includes(s.slot) ? s.slot : 0, ff: s.ff >= 3 ? 3 : [1, 2].includes(s.ff) ? s.ff : 1, view: s.view === 'list' ? 'list' : 'map', zoom: s.zoom === 'world' ? 'world' : 'near', bk: str(s.bk, 30) };
}
export function saveSettings(s) { try { ls().setItem('ab.settings', JSON.stringify(s)); } catch { /* blockerad lagring */ } }

/* ---------- Backup (U7: okrypterad) ---------- */
export function exportText(slots) {
  return JSON.stringify({ app: APP, format: FORMAT, exported: new Date().toISOString(), data: { slots } });
}
// Returnerar { slots: {1: spel|null, …} } eller kastar ett fel med en kort svensk text.
export function importText(text) {
  if (typeof text !== 'string' || text.length > MAX_CHARS) throw new Error('Filen är för stor');
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('Det här är ingen backup från Airline buddy'); }
  if (!isObj(env) || env.app !== APP || !isObj(env.data) || !isObj(env.data.slots)) throw new Error('Det här är ingen backup från Airline buddy');
  if (env.format !== FORMAT) throw new Error('Backupen är från en nyare version av appen');
  const slots = {};
  let n = 0;
  for (const k of SLOTS) { const g = env.data.slots[k] ? validate(env.data.slots[k]) : null; slots[k] = g; if (g) n++; }
  if (!n) throw new Error('Backupen innehåller inga spel');
  return { slots };
}
export function allSlots() {
  const o = {};
  for (const k of SLOTS) { try { const s = ls().getItem(KEY(k)); o[k] = s ? JSON.parse(s) : null; } catch { o[k] = null; } }
  return o;
}
export function restoreSlots(slots) {
  const before = {};
  for (const k of SLOTS) { try { before[k] = ls().getItem(KEY(k)); } catch { before[k] = null; } }
  try {
    for (const k of SLOTS) { if (slots[k]) ls().setItem(KEY(k), pack(slots[k])); else ls().removeItem(KEY(k)); }
  } catch { undoRestore(before); return null; }
  return before;
}
export function undoRestore(before) {
  for (const k of SLOTS) { try { if (before[k]) ls().setItem(KEY(k), before[k]); else ls().removeItem(KEY(k)); } catch { /* blockerad lagring */ } }
}
