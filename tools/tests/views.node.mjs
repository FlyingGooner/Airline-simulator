// Node-tester (node:test): rapporten, råden, nyheterna och chefsbladen ritas utan fel för alla slag av råd och händelser.
// En minimal låtsas-DOM räcker eftersom vyerna bara använder el()/svg() (0.2.54: ett råd utan rubrik fick rapporten att krascha).
import { test } from 'node:test';
import assert from 'node:assert/strict';

class Node0 {
  constructor(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this.className = ''; this._t = ''; this.style = {}; this.dataset = {}; }
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k] ?? null; }
  append(...c) { this.children.push(...c); } appendChild(c) { this.children.push(c); return c; } replaceChildren(...c) { this.children = c; }
  set textContent(v) { this._t = String(v); this.children = []; }
  get textContent() { return this._t + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  querySelector() { return null; } querySelectorAll() { return []; } addEventListener() {} remove() {}
  get classList() { return { add() {}, remove() {}, toggle() {}, contains: () => false }; }
}
globalThis.self = globalThis;
globalThis.document = { createElement: (t) => new Node0(t), createElementNS: (ns, t) => new Node0(t), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: new Node0('body'), documentElement: new Node0('html') };
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

await import('../../data/world.js');
await import('../../data/names.js');
await import('../../data/fleet.js');
const Sim = await import('../../sim.js');
Sim.init(self.AB_WORLD, self.AB_FLEET);
const { W } = Sim;
const { S } = await import('../../ui.js');
const company = await import('../../views/company.js');
const report = await import('../../views/report.js');
const staff = await import('../../views/staff.js');
const ST = await import('../../store.js');

function setup() {
  const y = 1983, home = Sim.mainAirport('lon', y);
  const g = Sim.newGame({ year: y, seed: 11, cur: 'EUR', diff: 'normal', cash: 5e9, me: { name: 'Test', code: 'ZZ', color: '#123456', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home } });
  const P = g.al.P;
  for (const c of ['par', 'ber', 'ams', 'nyc', 'rom', 'mad']) {
    const B = Sim.mainAirport(c, y); if (!B) continue;
    const t = W.typeList.find((x) => Sim.typeAvail(x, y) && Sim.flyOk(x, W.airports[home], W.airports[B], y)); if (!t) continue;
    const pl = Sim.buyNew(g, P, t, 2, 'std', 'cash'); if (!Array.isArray(pl)) continue;
    for (const p of pl) p.del = g.m;
    const r = Sim.addRoute(g, P, home, B, pl.map((p) => p.id), 4, Sim.suggestPrices(home, B, y));
    const c2 = Sim.bestCandidate(g, P, 'line', r.id); if (c2) Sim.hireStaff(g, P, c2, 'bal');
  }
  const hc = Sim.bestCandidate(g, P, 'hub', home); if (hc) Sim.hireStaff(g, P, hc);
  S.g = g;
  return g;
}
const draw = (fn, what) => { try { return fn(); } catch (e) { assert.fail(what + ': ' + e.stack); } };

test('36 månader: rapporten, råden och chefsbladen ritas varje månad', () => {
  const g = setup(), P = g.al.P;
  for (let i = 0; i < 36; i++) {
    const from = g.m, rep = Sim.stepMonth(g), events = g.events.map((e) => ({ ...e, m: g.m - 1 }));
    g.pending = [];
    S.report = { from, to: g.m, reps: [rep], events };
    draw(() => report.render(), 'rapporten ' + Sim.yearOf(g.m) + '-' + (Sim.monthOf(g.m) + 1) + ' råd ' + (g.advice || []).map((a) => a.kind));
    draw(() => company.adviceList(g), 'råden');
    for (const p of P.staff || []) draw(() => staff.SHEETS.staff({ kind: 'staff', id: p.id }), 'chefsbladet ' + p.role);
    for (const n of g.news || []) draw(() => company.newsText(n), 'nyheten ' + n.kind);
  }
  S.report = null;
});

test('ett råd av varje slag (som sparfilen tillåter) ritas och klarar validate()', () => {
  const g = setup(), P = g.al.P;
  for (let i = 0; i < 2; i++) { Sim.stepMonth(g); g.pending = []; }
  const r = P.routes[0], rv = Object.values(g.al).find((a) => a.ai && !a.dead), sp = P.staff[0], pl = P.fleet[0];
  const base = { r: r.id, al: rv.id, s: sp.id, pl: pl.id, ap: P.home, b: r.b, to: P.routes[1].id, t: pl.t, role: 'line', v: 'agg', st: 'weak', n: 3, p: 100, amt: 1000, f: 4, pr: 5000, rec: 'comp', c: 'promo', cc: W.airports[r.b].cc, by: sp.id, w: 2 };
  const kinds = ['match', 'raise', 'cut', 'season', 'hedge', 'ffp', 'low', 'hire', 'replace', 'pay', 'close', 'alloc', 'more', 'shift', 'strat', 'use', 'camp', 'sell', 'hub', 'rival', 'save', 'calm'];
  for (const kind of kinds) {
    const a = { id: 'x' + kind, kind, m: g.m, ...base, ...(kind === 'low' ? { c: 'price' } : {}) };
    g.advice = [a];
    draw(() => company.adviceList(g), 'rådet ' + kind);
  }
  g.advice = [{ id: 'xinv', kind: 'inv', m: g.m, k: 'service', d: 1, v: 50 }];
  draw(() => company.adviceList(g), 'rådet inv');
  g.advice = kinds.map((kind) => ({ id: 'y' + kind, kind, m: g.m, ...base }));
  const v = draw(() => ST.validate(JSON.parse(JSON.stringify(g))), 'validate');
  assert.ok(v, 'validate godtar spelet');
});

test('varje händelse som sim.js kan skapa ritas i rapporten', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../../sim.js', import.meta.url), 'utf8');
  const kinds = [...new Set([...src.matchAll(/(?:ev|events)\.push\(\{ kind: '([a-z]+)'/g)].map((m) => m[1]))];
  assert.ok(kinds.length > 10, 'händelser hittade: ' + kinds.length);
  const g = setup(), P = g.al.P;
  for (let i = 0; i < 2; i++) { Sim.stepMonth(g); g.pending = []; }
  const r = P.routes[0], pl = P.fleet[0], rv = Object.values(g.al).find((a) => a.ai && !a.dead);
  const base = { a: r.a, b: r.b, ap: r.a, r: r.id, t: pl.t, o: pl.t, pl: pl.id, n: 'Anna Berg', name: rv.name, al: rv.id, cost: 1000, amt: 1000, v: 5, k: 'jet', role: 'line', cc: W.airports[r.b].cc, list: [], m: g.m - 1 };
  for (const kind of kinds) {
    S.report = { from: g.m - 1, to: g.m, reps: [P.last], events: [{ ...base, kind }] };
    draw(() => report.render(), 'händelsen ' + kind);
  }
  S.report = null;
});
