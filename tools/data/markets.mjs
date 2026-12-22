// Kalibrering av efterfrågan (2026-12-22): jämför spelets marknader 2019 med verkliga (avrundade, miljoner resenärer per år,
// alla flygplatser och bolag), söker DEM-värden i sim.js och skriver världens totala efterfrågan per årtionde. Kör: node tools/data/markets.mjs
const root = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
globalThis.self = globalThis; globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
await import(root + '/data/world.js'); await import(root + '/data/names.js'); await import(root + '/data/fleet.js');
const S = await import(root + '/sim.js'); S.init(self.AB_WORLD, self.AB_FLEET);
const real = [['lon','nyc',4.0],['lon','par',2.3],['lon','dub',1.9],['nyc','lax',3.4],['tyo','fuk',8.5],['tyo','spk',9.0],['mel','syd',9.1],['sao','rio',4.5],['bcn','mad',2.5],['hkg','tpe',6.5],['sin','kul',4.5],['jed','ruh',5.0],['del','bom',7.0],['bkk','hkg',3.0],['chi','nyc',4.2],['lon','ams',1.8],['bjs','sha',6.4],['jkt','sin',3.4],['sin','bkk',2.5],['lon','dxb',3.4],['nyc','par',2.3],['del','blr',3.5],['bom','blr',3.0],['jnb','cpt',4.6],['syd','bne',4.5],['mex','cun',3.2],['hkg','sha',3.3],['tyo','sel',4.0],['lax','sfo',3.3],['nyc','mia',4.0],['nyc','atl',3.0],['dps','jkt',2.9],['mnl','sgn',0.4],['sgn','han',6.8],['can','sha',2.7],['ctu','bjs',3.5],['szx','bjs',3.0],['lax','las',2.4],['lis','opo',1.1],['mad','pmi',2.0],['sto','lla',0.7],['osl','bgo',1.9],['ams','bcn',1.3],['mow','led',4.4],['ist','ayt',2.5],['bog','lim',0.9],['scl','lim',1.4],['bue','scl',1.2],['cai','jed',1.8],['akl','syd',1.6],['per','mel',1.9]];
const ok = real.filter(([a, b]) => S.W.cities[a] && S.W.cities[b]);
const err = () => { S.clearDemand(); let e = 0, l = []; for (const [a, b, r] of ok) { const v = S.demandYear(a, b, 2019) / 1e6; l.push(Math.log(v / r)); } const m = l.reduce((t, x) => t + x, 0) / l.length; e = l.reduce((t, x) => t + (x - m) ** 2, 0) / l.length; return { e, m }; };
const b0 = err(); console.log('nu', b0.e.toFixed(3), 'medelkvot', Math.exp(b0.m).toFixed(2), 'par', ok.length);
let best = { e: 1e9 };
for (const K of [0.7, 1, 1.5, 2, 3]) for (const a of [0.3, 0.4, 0.5, 0.6]) for (const dom of [3, 4, 5]) for (const rug of [7, 9, 12]) {
  Object.assign(S.DEM, { K, a, dom, rug, cal: 1 }); const r = err(); if (r.e < best.e) best = { ...r, K, a, dom, rug };
}
console.log('bäst', JSON.stringify(best), 'medelkvot', Math.exp(best.m).toFixed(2));
Object.assign(S.DEM, { K: best.K, a: best.a, dom: best.dom, rug: best.rug, cal: 1 / Math.exp(best.m) }); S.clearDemand();
for (const [a, b, r] of ok) { const v = S.demandYear(a, b, 2019) / 1e6; if (Math.abs(Math.log(v / r)) > 0.7) console.log('  avviker', a, b, v.toFixed(1), 'mot', r); }
const cs = S.W.cityList.map((c) => c.id);
for (const y of [1960, 1970, 1980, 1990, 2000, 2010, 2019]) { let tot = 0; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) tot += S.demandYear(cs[i], cs[j], y); console.log(y, (tot / 1e6).toFixed(0), 'mn'); }
