// Varje rådstyp i rapporten ritas utan fel (2026-12-22). Node med en liten fejkad DOM: el() behöver bara createElement,
// attribut, text och barn. Ett spel med linjer, chefer och lediga plan; råd som inte uppstår av sig själva skapas med rimliga fält.
import { test } from 'node:test';
import assert from 'node:assert/strict';
class N {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this._t = ''; this.className = ''; this.value = ''; this.dataset = {}; this.style = {}; }
  set textContent(v) { this._t = String(v); this.children = []; }
  get textContent() { return this._t + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  setAttribute(k, v) { this.attrs[k] = v; if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  append(...c) { this.children.push(...c); }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener() {}
  get classList() { const n = this; return { add: (c) => { n.className += ' ' + c; }, remove() {}, toggle() {}, contains: (c) => n.className.split(' ').includes(c) }; }
  all() { return [this, ...this.children.filter((c) => typeof c !== 'string').flatMap((c) => c.all())]; }
}
globalThis.self = globalThis;
globalThis.document = { createElement: (t) => new N(t), createElementNS: (_, t) => new N(t), documentElement: new N('html'), body: new N('body'), querySelector: () => null, getElementById: () => null };
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
await import('../../data/world.js'); await import('../../data/names.js'); await import('../../data/fleet.js');
const Sim = await import('../../sim.js'); Sim.init(self.AB_WORLD, self.AB_FLEET);
const { S } = await import('../../ui.js');
const { adviceList } = await import('../../views/company.js');

test('varje rådstyp ritas med text och knappar', () => {
  const y = 2005, g = Sim.newGame({ year: y, seed: 4, cur: 'SEK', diff: 'normal', cash: 2e9, me: { name: 'T', code: 'ZZ', color: '#123456', accent: '#ffffff', logo: { sym: 'star', shape: 'circle' }, home: Sim.mainAirport('sto', y) } });
  const P = g.al.P; Sim.stepMonth(g);
  const t = Object.values(Sim.W.types).find((x) => x.size === 'jet' && x.from <= y && x.to >= y);
  const rs = ['par', 'lon', 'ber'].map((c) => { const B = Sim.mainAirport(c, y); return Sim.addRoute(g, P, P.home, B, [Sim.newPlane(g, P, t, g.m, 'std').id], 4, Sim.suggestPrices(P.home, B, y)); });
  const idle = Sim.newPlane(g, P, t, g.m, 'std');
  Sim.hireStaff(g, P, Sim.candidates(g, P, 'adm', P.home)[0], 'bal');
  const h = Sim.hireStaff(g, P, Sim.bestCandidate(g, P, 'hub', P.home));
  const lc = Sim.hireStaff(g, P, Sim.bestCandidate(g, P, 'line', rs[0].id), 'bal');
  for (let i = 0; i < 3; i++) { Sim.stepMonth(g); g.pending = []; }
  const r = rs.find((x) => P.routes.includes(x) && x.st) || P.routes[0], ai = Object.values(g.al).find((a) => a.ai && !a.dead);
  const B = Sim.mainAirport('ams', y), m = g.m;
  const kinds = {
    match: { r: r.id, al: ai.id, p: 200, n: 3 }, raise: { r: r.id, c: 'few', n: 97 }, cut: { r: r.id }, season: { r: r.id }, hedge: {}, ffp: {}, low: { r: r.id, c: 'price' },
    inv: { k: 'service', d: 1, v: 3 }, hire: { role: 'line', r: r.id, c: 'freq', f: 5 }, replace: { s: lc.id }, pay: { s: lc.id, r: r.id, amt: 9000 }, close: { r: r.id, n: 7 },
    alloc: { r: r.id, pl: idle.id, n: 97 }, more: { r: r.id, t: t.id, n: 98, pr: 20000, p: 400 }, shift: { r: r.id, pl: P.fleet[0].id, to: rs[1].id, rec: 'shift', pr: 1000, n: 55, f: 97 }, strat: { r: r.id, v: 'agg', n: 64 },
    use: { pl: idle.id, ap: P.home, b: B, f: 3, n: 80, pr: 5000 }, camp: { r: r.id, c: 'promo', n: 58, p: 15 }, sell: { pl: idle.id, pr: 100000 }, hub: { ap: Sim.mainAirport('fra', y), p: 500, n: 4, amt: 1e7, pr: 20000 },
    rival: { r: r.id, al: ai.id, c: 'price', n: 50, p: 5, pr: 3000 }, save: { v: 'bal', n: 2, p: 1, f: 1, amt: 5000, pr: -40000 }, calm: { p: 8, pr: 30000 },
    idea: { ap: P.home, b: B, t: t.id, n: 1, f: 5, p: 82, pr: 40000, amt: 300000, c: 'doubt' },
  };
  g.advice = Object.entries(kinds).map(([kind, f], i) => ({ id: 'a' + i, kind, m, by: h.id, ...f }));
  S.g = g;
  const out = adviceList(g);
  const nodes = [].concat(out).filter(Boolean).flatMap((n) => (n.all ? n.all() : []));
  const text = nodes.map((n) => n._t).join(' ');
  assert.ok(text.length > 500, 'text ritas');
  for (const [i, kind] of Object.keys(kinds).entries()) {
    const own = nodes.filter((n) => n.dataset && n.dataset.id === 'a' + i);
    assert.ok(own.length > 0, 'knappar för ' + kind);
  }
  assert.ok(!/undefined|NaN/.test(text), 'ingen undefined/NaN: ' + (text.match(/.{40}(undefined|NaN).{20}/) || [''])[0]);
});
