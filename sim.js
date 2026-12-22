// sim.js – simuleringen i Airline buddy. Ren logik utan DOM och utan lagring, deterministisk med frö (testas i Node:
// tools/tests/unit.test.js). Allt i fast penningvärde: USD i 2020 års värde. Modellerna beskrivs i docs/SPEC.md
// (Efterfrågan och realism, Marknadsandelar, Ekonomi, Lån och räntor, Konkurrenterna, Balans).
// Speldata kommer från data/world.js och data/fleet.js (self.AB_WORLD, self.AB_FLEET) och skickas in med init().

/* ---------- Tidsserier (egna avrundade uppskattningar av den ungefärliga historiska utvecklingen) ---------- */
// värdena per serie och år sparas (prestanda 2026-12-22: anropades miljontals gånger per månad)
const LMEMO = new WeakMap();
const lerpSeries = (s, y) => {
  let m = LMEMO.get(s); if (!m) LMEMO.set(s, (m = new Map()));
  let v = m.get(y); if (v === undefined) { v = lerp0(s, y); if (m.size < 4000) m.set(y, v); }
  return v;
};
const lerp0 = (s, y) => {
  if (y <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) if (y <= s[i][0]) { const [y0, v0] = s[i - 1], [y1, v1] = s[i]; return v0 + (v1 - v0) * (y - y0) / (y1 - y0); }
  return s[s.length - 1][1];
};
// Hur vanligt det är att flyga (1 = 2010).
// resebenägenhet (kalibrerad 2026-12-22): spelets 168 städer får ungefär 60 % av världens resenärer (106 mn 1960, 1,0 mdr 1990, 4,5 mdr 2019)
const PROPENSITY = [[1960, 0.121], [1970, 0.356], [1980, 0.54], [1990, 0.54], [2000, 0.69], [2010, 0.83], [2019, 1.14], [2020, 0.475], [2021, 0.665], [2023, 1.09], [2030, 1.28], [2040, 1.47]];
// Biljettpris jämfört med 2010 (flyget var mycket dyrare förr).
// biljettpriser i 2020 års penningvärde (kalibrerat 2026-12-22 mot branschens marginal: 1970-talet några procent, inte 35 %)
const YIELD = [[1960, 1.55], [1970, 1.22], [1980, 1.33], [1990, 1.27], [2000, 1.17], [2010, 1.0], [2020, 0.86], [2030, 0.81], [2040, 0.77]];
// Bränsle USD per kg.
const FUEL = [[1960, 0.32], [1972, 0.25], [1974, 0.6], [1979, 0.7], [1981, 0.95], [1986, 0.42], [1999, 0.3], [2005, 0.6], [2008, 1.0], [2009, 0.6], [2012, 0.95], [2015, 0.5], [2020, 0.35], [2022, 0.9], [2024, 0.7], [2030, 0.7], [2040, 0.75]];
// Basränta (nominell, %) och inflation (%).
const RATE = [[1960, 5], [1968, 6.5], [1974, 10], [1977, 7], [1980, 15], [1982, 14], [1985, 10], [1990, 9], [1993, 6], [2000, 8], [2003, 4], [2007, 7], [2009, 3.3], [2016, 3.5], [2020, 3.3], [2023, 8], [2030, 5], [2040, 4.5]];
const INFL = [[1960, 2], [1969, 5], [1974, 10], [1977, 7], [1980, 13], [1983, 4], [1990, 5], [1993, 3], [2008, 3], [2015, 1], [2020, 1.5], [2022, 8], [2024, 3], [2030, 2], [2040, 2]];
// Timmar per dygn ett plan kan flyga.
// Timmar per dygn ett plan kan användas, inklusive vändtid (0,75 h per sträcka). Kalibrerat 2026-12-22 mot verkliga blocktimmar:
// ungefär 6–7 h på 1960-talet, 10–11 h för kortdistans och 13–15 h för långdistans i dag (förut 8,6 h i snitt 2005).
const UTIL = [[1960, 9], [1980, 12], [2000, 14.5], [2020, 15.5], [2040, 16]];
// Avreglering per världsdel (före: prisband och trafikrätter).
export const DEREG = { NA: 1978, EU: 1993, LA: 1991, OC: 1990, AS: 1996, ME: 2000, AF: 2002 };
// Höghastighetståg: [stad, stad, år, kvar av flyget]
const RAIL = [['tyo', 'osa', 1964, 0.35], ['par', 'lys', 1981, 0.35], ['mad', 'svq', 1992, 0.5], ['lon', 'par', 1994, 0.4], ['lon', 'bru', 1994, 0.4],
  ['par', 'bru', 1997, 0.3], ['par', 'ams', 1997, 0.6], ['sto', 'got', 1990, 0.75], ['mad', 'bcn', 2008, 0.55], ['bjs', 'sha', 2011, 0.55], ['sel', 'pus', 2004, 0.5],
  ['rom', 'mil', 2009, 0.5], ['fra', 'cgn', 2002, 0.3], ['mun', 'ber', 2017, 0.6], ['par', 'mrs', 2001, 0.55]];
// Länder där bil och tåg är långsamma (fjäll, fjordar, öar): mer inrikesflyg.
const RUGGED = new Set(['NO', 'JP', 'ID', 'PH', 'GR', 'CL', 'IS', 'NZ', 'CO', 'PE']);
const ISLANDS = new Set(['GB', 'IE', 'IS', 'JP', 'TW', 'PH', 'ID', 'NZ', 'AU', 'LK', 'SG', 'CU', 'DO', 'JM']);
export const BUSINESS_YEAR = 1979, PREMECO_YEAR = 1992, FFP_YEAR = 1981;
export const CLS = ['E', 'W', 'B', 'F'];   // ekonomi, premium ekonomi (från 1992), business (från 1979), första klass
export const FIRST_YEAR = 1960, LAST_YEAR = 2040;   // spelet slutar i december 2040

export const fuelPrice = (y) => lerpSeries(FUEL, y);
export const baseRate = (y) => lerpSeries(RATE, y);
export const inflation = (y) => lerpSeries(INFL, y);
export const yieldIdx = (y) => lerpSeries(YIELD, y);
// Kriser som minskar resandet (2026-12-22): oljekriserna, Gulfkriget, 11 september och finanskrisen. 2020 ligger i PROPENSITY.
export const SHOCK = { 1974: 0.94, 1975: 0.95, 1980: 0.97, 1981: 0.95, 1982: 0.96, 1991: 0.91, 1992: 0.96, 2001: 0.95, 2002: 0.89, 2003: 0.93, 2009: 0.93, 2010: 0.97 };
export const CRISES = { 1974: 'oil', 1980: 'oil2', 1991: 'gulf', 2001: 'sept', 2009: 'fin' };
export const propensity = (y) => lerpSeries(PROPENSITY, y) * (SHOCK[Math.floor(y)] || 1);
export const utilHours = (y) => lerpSeries(UTIL, y);

/* ---------- Slump med frö ---------- */
export function rng(g) {   // mulberry32, tillståndet i g.rs
  let t = (g.rs = (g.rs + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ---------- Världen ---------- */
export const W = { countries: {}, cities: {}, cityList: [], airports: {}, apList: [], types: {}, typeList: [], airlines: [] };
const R = Math.PI / 180;
export function distKm(a, b) {
  const dLat = (b.lat - a.lat) * R, dLon = (b.lon - a.lon) * R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const ACCESS_KM = 150;   // flygplatser inom 150 km från stadens centrum betjänar staden
export function init(world, fleet) {
  W.countries = {}; W.cities = {}; W.airports = {}; W.types = {};
  for (const [cc, r] of Object.entries(world.C)) W.countries[cc] = { cc, sv: r[0], en: r[1], reg: r[2], g60: r[3], g20: r[4], grp: r[5] };
  W.cityList = world.CITIES.map((r) => {
    const f = r[7];
    return { id: r[0], name: r[1], cc: r[2], lat: r[3], lon: r[4], p60: r[5], p20: r[6], cap: f.includes('c'), fin: f.includes('f'),
      tour: f.includes('T') ? 2 : f.includes('t') ? 1 : 0, summer: f.includes('m'), winterSun: f.includes('w'), ski: f.includes('s') };
  });
  for (const c of W.cityList) W.cities[c.id] = c;
  const explicit = new Set(world.AIRPORTS.map((a) => a[2]));
  // Alla flygplatser klarar minst ett plan i 737-klassen (2 100 m); kortare flygplatser finns inte med i spelet.
  W.apList = world.AIRPORTS.map((a) => ({ id: a[0], name: a[1], city: a[2], lat: a[3], lon: a[4], size: a[5], runway: Math.max(MIN_RUNWAY, a[6]), open: a[7], close: a[8] || 9999 }));
  for (const c of W.cityList) if (!explicit.has(c.id)) {
    const size = c.p20 > 8 ? 4 : c.p20 > 2.5 ? 3 : c.p20 > 0.6 ? 2 : 1;
    let code = c.id.slice(0, 3).toUpperCase(); while (W.apList.some((a) => a.id === code)) code = code.slice(0, 2) + String.fromCharCode(65 + (code.charCodeAt(2) - 64) % 26);
    W.apList.push({ id: code, name: c.name, city: c.id, lat: c.lat, lon: c.lon, size, runway: [0, 2300, 2800, 3300, 3800][size], open: 1900, close: 9999 });
  }
  for (const a of W.apList) { a.cc = W.cities[a.city].cc; W.airports[a.id] = a; }
  // Vilka flygplatser når varje stad (inom ACCESS_KM), med avstånd.
  for (const c of W.cityList) c.aps = W.apList.map((a) => ({ id: a.id, km: distKm(c, a) })).filter((x) => x.km <= ACCESS_KM).sort((x, y) => x.km - y.km);
  for (const a of W.apList) a.cities = W.cityList.map((c) => ({ id: c.id, km: distKm(c, a) })).filter((x) => x.km <= ACCESS_KM);
  W.typeList = fleet.TYPES; for (const t of W.typeList) W.types[t.id] = t;
  // Ingen typ slutar säljas förrän en rimlig ersättare finns (användaren 2026-12-22: 727 → 737 är rimligt, 727 → 747 inte):
  // 0,7–1,6 gånger platserna och räckvidd för de flesta av typens linjer. Högst 15 år längre än tillverkarens sista år.
  for (const t of W.typeList) { if (t.to0 == null) t.to0 = t.to; }
  for (const t of W.typeList) {
    if (t.to0 >= 2040) { t.to = t.to0; continue; }   // spelet slutar 2040
    const nx = W.typeList.filter((x) => x !== t && x.to0 > t.to0 && reasonableSucc(t, x)).map((x) => x.from);
    t.to = Math.max(t.to0, Math.min(t.to0 + 15, nx.length ? Math.min(...nx) : 9999));   // ingen ersättare alls: 15 år till
  }
  W.airlines = fleet.AIRLINES;
  routeMarkets.clear(); d0memo.clear();
}
export const yearOf = (m) => Math.floor(m / 12);
export const monthOf = (m) => ((m % 12) + 12) % 12;
const interp = (v60, v20, y) => { const t = (y - 1960) / 60; return v60 * Math.pow(v20 / v60, Math.max(-0.2, Math.min(1.45, t))); };
export const cityPop = (c, y) => interp(c.p60, c.p20, y);
export const countryWealth = (cc, y) => { const k = W.countries[cc]; return interp(k.g60, k.g20, y); };
export const apOpen = (a, y) => y >= a.open && y < a.close;
export const regionOf = (cc) => W.countries[cc].reg;
export const deregulated = (cc, y) => y >= DEREG[regionOf(cc)];

/* ---------- Efterfrågan (gravitationsmodell) ---------- */
const CAL = 1.8;   // kalibrering mot riktmärkena (tools/tests/unit.test.js)
const weight = (c) => 1 + (c.cap ? 0.3 : 0) + (c.fin ? 0.4 : 0) + c.tour * 0.3;
// DEM: kalibrering mot verkliga marknader 2019 (tools/data/markets.mjs, användaren 2026-12-22); ändras bara via kalibreringen
export const DEM = { K: 2, a: 0.5, dom: 4, rug: 9, cal: 1.5 };   // 51 verkliga par 2019: log-fel 1,2 → 0,47
const afford = (g) => { const x = Math.pow(g, DEM.a); return x / (x + DEM.K); };
function distFactor(d) {
  const ground = 1 / (1 + Math.pow(320 / Math.max(d, 50), 3));   // bil och tåg tar korta resor
  const far = Math.pow(1200 / Math.max(d, 1200), 1.05);
  return ground * far;
}
function pairFactor(a, b, y) {
  const ka = W.countries[a.cc], kb = W.countries[b.cc];
  let f = a.cc === b.cc ? (RUGGED.has(a.cc) ? DEM.rug : DEM.dom) : ka.grp === kb.grp ? 2.2 : 1;
  const east = (k) => k.grp === 'ru';
  if (y < 1990 && east(ka) !== east(kb)) f *= 0.12;
  if (y < 1979 && (a.cc === 'CN') !== (b.cc === 'CN')) f *= 0.08;
  if (y < 1979 && a.cc === 'CN' && b.cc === 'CN') f *= 0.3;
  const isl = ISLANDS.has(a.cc) || ISLANDS.has(b.cc);
  if (isl && a.cc !== b.cc) f *= 1.5;
  for (const [x, z, yr, keep] of RAIL) if (y >= yr && ((a.id === x && b.id === z) || (a.id === z && b.id === x))) f *= keep;
  return f;
}
const d0memo = new Map();
// Resor per år mellan två städer (alla bolag, båda riktningarna) ett visst år, oberoende av utbud.
export const clearDemand = () => d0memo.clear();
export function demandYear(ca, cb, y) {
  if (ca === cb) return 0;
  const k = (ca < cb ? ca + cb : cb + ca) + y, hit = d0memo.get(k);
  if (hit !== undefined) return hit;
  const a = W.cities[ca], b = W.cities[cb], d = distKm(a, b);
  const v = CAL * (DEM.cal || 1) * 1e6 * propensity(y) * Math.pow(cityPop(a, y) * cityPop(b, y), 0.5) * afford(countryWealth(a.cc, y)) * afford(countryWealth(b.cc, y))
    * weight(a) * weight(b) * distFactor(d) * pairFactor(a, b, y) / 20;
  if (d0memo.size > 200000) d0memo.clear();
  d0memo.set(k, v);
  return v;
}
// Andel affärsresenärer.
export function bizShare(a, b) {
  const s = 0.22 + 0.12 * ((a.fin ? 1 : 0) + (b.fin ? 1 : 0)) + 0.05 * ((a.cap ? 1 : 0) + (b.cap ? 1 : 0)) - 0.08 * (a.tour + b.tour) - 0.1 * ((a.summer || a.winterSun ? 1 : 0) + (b.summer || b.winterSun ? 1 : 0));
  return Math.max(0.04, Math.min(0.55, s));
}
// Säsong: faktor per månad (0 = januari) för en stad, sett från stadens halvklot.
export function seasonCity(c, mo) {
  const south = c.lat < -10, x = ((mo + (south ? 6 : 0)) % 12);
  const summer = Math.cos(((x - 6.5) / 12) * 2 * Math.PI);   // +1 i juli (norr)
  let f = 1;
  if (c.summer) f += 0.45 * summer;
  if (c.winterSun) f -= 0.35 * summer;
  if (c.ski) f -= 0.25 * summer;
  if (c.tour && !c.summer && !c.winterSun) f += 0.15 * summer;
  return f;
}
const bizSeason = (mo) => (mo === 6 ? 0.82 : mo === 7 ? 0.9 : mo === 11 ? 0.85 : 1.03);
// Referenspris för ekonomiklass (enkel resa) och faktorer för business och första klass.
// Dyrt bränsle slår igenom på biljettpriserna (bränsletillägg), billigt bränsle sänker dem lite.
export function refFare(d, y) { return yieldIdx(y) * (0.85 + 0.3 * fuelPrice(y)) / 1 * (30 + 0.085 * Math.min(d, 2000) + 0.045 * Math.max(0, d - 2000)); }
export const CLASS_MULT = { E: 1, W: 1.45, B: 3, F: 5.5 };
export const classMult = (c, d) => (c === 'B' && d < 1500 ? 2.1 : CLASS_MULT[c]);

/* ---------- Plan och kabin ---------- */
export const typeAvail = (t, y) => y >= t.from && y <= t.to;
// En rimlig ersättare: ungefär lika många platser (0,7–1,6 gånger) och räckvidd nog (60 %, högst 4 000 km krävs).
export const reasonableSucc = (o, x) => x.seats >= o.seats * 0.7 && x.seats <= o.seats * 1.6 && x.range >= Math.min(o.range * 0.6, 4000);
export const typeExists = (t, y) => y >= t.from;
export function areaOf(c, t, y) {
  if (c === 'E') return 1;
  if (c === 'W') return 1.35;
  if (c === 'B') return t.wide ? (y >= 2000 ? 3 : 2.2) : 1.5;
  return y >= 2000 ? 5 : 3.5;
}
// Färdiga kabinupplägg (SPEC: Klasser och kabin). Före 1979 heter premiumklassen första klass.
export const CABINS = ['max', 'eco', 'std', 'prem'];
export function cabinSeats(t, preset, y) {
  const prem = y >= BUSINESS_YEAR ? 'B' : 'F', small = t.size === 'prop' || t.size === 'turbo' || t.size === 'region';
  if (preset === 'max') return { E: Math.round(t.seats * 1.12), W: 0, B: 0, F: 0 };
  if (preset === 'eco' || (small && y < BUSINESS_YEAR)) return { E: t.seats, W: 0, B: 0, F: 0 };
  const share = preset === 'prem' ? 0.3 : 0.14;
  const out = { E: 0, W: 0, B: 0, F: 0 };
  let area = t.seats * share;
  // premium ekonomi (från 1992) på jetplan: en egen yta mellan ekonomi och business
  const wArea = y >= PREMECO_YEAR && !small ? t.seats * (preset === 'prem' ? 0.12 : t.wide ? 0.08 : 0) : 0;
  if (wArea) out.W = Math.round(wArea / areaOf('W', t, y));
  if (preset === 'prem' && (t.wide) && y >= BUSINESS_YEAR) { const fa = t.seats * 0.06; out.F = Math.round(fa / areaOf('F', t, y)); area -= fa; }
  out[prem] += Math.round(area / areaOf(prem, t, y));
  out.E = Math.round(t.seats * (1 - share) - wArea);
  if (small && preset === 'std') { out.E = t.seats - 4; out[prem] = Math.round(4 / areaOf(prem, t, y)); }
  return out;
}
// Inredning väljs automatiskt efter plantyp (användaren 2026-12-20: "Ta bort kabinvalet"): små plan bara ekonomi,
// smalkroppsjet ekonomi och några business, bredkropp även premium ekonomi och några första klass.
export const autoCabin = (t) => (t.size === 'prop' || t.size === 'turbo' || t.size === 'region' ? 'eco' : t.wide ? 'prem' : 'std');
export const seatsOf = (cab) => cab.E + (cab.W || 0) + cab.B + cab.F;
export function blockHours(d, t) { return d / t.speed + 0.45; }
export function maxTrips(d, t, y) {   // tur och retur per vecka för ett plan
  const rt = 2 * (blockHours(d, t) + 0.75);
  return Math.max(0, Math.floor((utilHours(y) * 7) / rt));
}
export function planeValue(p, t, m) {
  // renovering (användaren 2026-12-22): en ny kabin gör planet värt mer, ungefär vad renoveringen kostade
  const age = Math.max(0, (m - p.built) / 12 - (p.rf ? Math.min((p.rf - p.built) / 12, 20) * 0.12 : 0));
  return t.price * Math.pow(0.93, age) * (0.6 + 0.4 * p.cond);
}
export const MIN_RUNWAY = 2100;
export const canFly = (t, a, b, y) => distKm(a, b) <= t.range && a.runway >= t.runway && b.runway >= t.runway;
// Räckviddsklass och kortaste sträcka (användaren 2026-12-19): en bredkropp eller jumbo får inte flyga korta linjer,
// t.ex. ingen jumbo London–Glasgow eller bredkropp London–Paris. Ingen varning: kortare än minDist går helt enkelt inte.
// Cheferna och dator-bolagen följer samma regel (flyOk används i stället för canFly överallt utom för att visa räckvidd).
export const HAUL = { prop: 'short', turbo: 'short', region: 'short', jet: 'mid', wide: 'long', jumbo: 'long' };
const MIN_DIST = { wide: 1500, jumbo: 3000 };
export const minDist = (t) => MIN_DIST[t.size] || 0;
export const fitFor = (t, d) => (d < minDist(t) ? 'no' : 'ok');
export const flyOk = (t, a, b, y) => canFly(t, a, b, y) && distKm(a, b) >= minDist(t);

/* ---------- Kostnader ---------- */
const FEE_DEP = [0, 350, 800, 1500, 2600];
const FEE_PAX = [0, 4, 8, 13, 24];
const feeEra = (y) => Math.min(1, 0.55 + (y - 1960) / 90);
export const LEVELS = [0, 1, 2, 3, 4];   // minimal, låg, normal, hög, högsta
const MAINT_MULT = [0.72, 0.86, 1, 1.12, 1.28], STAFF_MULT = [0.78, 0.9, 1, 1.1, 1.25], SERVICE_PAX = [0, 3, 7, 12, 19];
const MARKETING_SHARE = [0, 0.006, 0.015, 0.028, 0.045];
// Kostnadsnivå för personal, underhåll och administration: etablerade bolag har tyngre avtal och organisation än ett nytt bolag;
// spelarens nivå följer svårighetsgraden. Sätts från spelet i stepMonth (COST.diff).
// 2026-12-22: spelaren hade 28 % marginal mot konkurrenternas 13–25 % – skillnaden i kostnadsnivå minskad (normal 0,97 → 1,04)
const AI_COST = 1.12, DIFF_COST = { easy: 0.9, normal: 1.04, hard: 1.1, expert: 1.16 };
export const COST = { diff: 'normal' };
export const costLevel = (al) => (al && al.ai ? AI_COST : DIFF_COST[COST.diff] || 1);
// Äldre tider (2026-12-22): fler i cockpit (flygingenjör, navigatör), mer underhåll per timme. +30 % 1960, inget från 1985.
export const eraCost = (y) => 1 + 0.3 * Math.max(0, Math.min(1, (1985 - y) / 25));
// Kostnad per månad för en satsning på en viss nivå, räknat från förra månaden (null om ingen månad är spelad än).
export function invCost(al, k, level) {
  const L = al.last; if (!L) return null;
  const cur = al.inv[k];
  if (k === 'marketing') return L.rev * MARKETING_SHARE[level];
  if (k === 'service') return cur > 0 ? L.service / SERVICE_PAX[cur] * SERVICE_PAX[level] : L.pax * SERVICE_PAX[level] * 0.9;
  if (k === 'maint') return L.maint / MAINT_MULT[cur] * MAINT_MULT[level];
  if (k === 'staff') return L.crew / STAFF_MULT[cur] * STAFF_MULT[level];
  if (k === 'admin') return Math.max(0, L.admin - (al.ai ? 0 : staffCost(al))) / ADMIN_MULT[cur ?? 2] * ADMIN_MULT[level ?? 2];   // utan chefernas löner
  return null;
}
export function costPerTrip(t, d, a, b, y, al, age) {   // en tur och retur, utan avgifter per resenär
  const bh = 2 * blockHours(d, t);
  const fuel = t.burn * bh * fuelPrice(y) * (1 + Math.min(0.2, Math.max(0, age - 8) * 0.008));   // slitna motorer drar mer: 0,8 % per år efter åtta år, högst 20 % (2026-12-22)
  const crew = costLevel(al) * eraCost(y) * (120 + t.seats * 8.5) * bh * STAFF_MULT[al.inv.staff] * (al.wageF || 1) * (al.recruitM > 0 ? al.recruitF || 1 : 1) * (0.6 + 0.4 * Math.min(1.6, countryWealth(W.airports[al.home].cc, y) / 40));
  const ageF = 1 + Math.max(0, age - 10) * 0.05 + 0.012 * Math.max(0, age - 25) ** 2;   // efter 25 år blir underhållet snabbt dyrt (balans 2026-12-19: 60 år gamla plan flög med vinst)
  const maint = costLevel(al) * eraCost(y) * (200 + t.price / 1e6 * 13) * bh * ageF * MAINT_MULT[al.inv.maint];
  const dep = (FEE_DEP[a.size] + FEE_DEP[b.size]) * Math.pow(t.seats / 150, 0.7) * feeEra(y);
  return { fuel, crew, maint, fees: dep };
}
export const paxFee = (a, y) => FEE_PAX[a.size] * feeEra(y);

/* ---------- Spelet ---------- */
export const CURRENCIES = { SEK: 9.2, EUR: 0.88, USD: 1, GBP: 0.78, NOK: 9.4, DKK: 6.5, JPY: 107, AUD: 1.45, CAD: 1.34, CHF: 0.94 };
export const DIFFS = ['easy', 'normal', 'hard', 'expert'];
const blank = (o) => ({ id: o.id, name: o.name, code: o.code, color: o.color, accent: o.accent, logo: o.logo || { sym: 'star', shape: 'circle' }, home: o.home,
  persona: o.persona || 'c', ai: o.ai !== false, cash: 0, loans: [], rep: 55, aware: {}, loyal: {}, inv: { service: 2, marketing: 2, maint: 2, staff: 2 },
  fleet: [], routes: [], neg: 0, dead: 0, founded: o.founded || 0, last: null, promoCost: 0, hist: [] });

export function homeAirport(spec, y) {
  if (W.airports[spec] && apOpen(W.airports[spec], y)) return spec;
  const city = W.airports[spec] ? W.airports[spec].city : spec;
  const c = W.cities[city];
  if (!c) return null;
  const own = W.apList.filter((a) => a.city === city && apOpen(a, y)).sort((x, z) => z.size - x.size);
  return own.length ? own[0].id : null;
}
// Bästa nya plantyp för en sträcka det året (minst kostnad per plats, räckvidd och bana räcker).
export function bestType(d, a, b, y, sizeWanted) {
  let best = null, bestC = Infinity;
  for (const t of W.typeList) {
    if (!typeAvail(t, y) || !flyOk(t, a, b, y)) continue;
    const c = (t.burn * fuelPrice(y) + t.price / 1e6 * 9) / t.seats + Math.abs(t.seats - sizeWanted) / 400;
    if (c < bestC) { bestC = c; best = t; }
  }
  return best;
}
let uidN = 0;
const nid = (g, p) => p + (g.nid = (g.nid || 0) + 1).toString(36);

export function newPlane(g, al, t, m, preset, opt = {}) {
  const p = { id: nid(g, 'p'), t: t.id, built: opt.built ?? m, cond: opt.cond ?? 1, cab: cabinSeats(t, preset, yearOf(m)), preset, r: null };
  if (opt.del) p.del = opt.del;
  al.fleet.push(p);
  return p;
}
export function addRoute(g, al, a, b, planeIds, freq, prices) {
  // linjer går bara från ett av bolagets nav (hemmabasen räknas som nav)
  const hs = hubsOf(al);
  if (!hs.includes(a) && !hs.includes(b)) return null;
  const r = { id: nid(g, 'r'), a, b, planes: planeIds.slice(), freq, p: prices, promo: null, st: null, loss: 0, since: g.m };
  al.routes.push(r); routesChanged(g, al, r, 1);
  for (const id of planeIds) { const p = al.fleet.find((x) => x.id === id); if (p) p.r = r.id; }
  return r;
}
export function suggestPrices(a, b, y) {
  const d = distKm(W.airports[a], W.airports[b]), e = refFare(d, y);
  return { E: Math.round(e), W: Math.round(e * CLASS_MULT.W), B: Math.round(e * classMult('B', d)), F: Math.round(e * CLASS_MULT.F) };
}
export function routeMaxFreq(g, al, r) {
  const a = W.airports[r.a], b = W.airports[r.b], d = distKm(a, b), y = yearOf(g.m);
  return planesOn(al, r).filter((p) => flying(g, al, p)).reduce((s, p) => s + maxTrips(d, W.types[p.t], y), 0);
}
// Planen på en linje via r.planes och ett id-index i stället för att gå igenom hela flottan (prestanda 2026-12-22:
// 450 linjer × 1 500 plan). Indexet byggs om när ett id saknas eller flottan bytts ut; p.r avgör.
const FIDX = new WeakMap();
export function planeById(al, id) {
  let ix = FIDX.get(al);
  if (!ix || ix.f !== al.fleet || ix.n !== al.fleet.length) { ix = { f: al.fleet, n: al.fleet.length, m: new Map(al.fleet.map((p) => [p.id, p])) }; FIDX.set(al, ix); }
  let p = ix.m.get(id);
  if (!p) { ix.m = new Map(al.fleet.map((x) => [x.id, x])); p = ix.m.get(id); }
  return p;
}
export function planesOn(al, r) {
  const out = [];
  for (const id of r.planes) { const p = planeById(al, id); if (p && p.r === r.id && !out.includes(p)) out.push(p); }
  return out;
}
// Plan som håller på att ersättas (har en beställd ersättare), per månad och flottans storlek.
const RIDX = new WeakMap();
export function replacedSet(g, me) {
  let x = RIDX.get(me);
  if (!x || x.m !== g.m || x.n !== me.fleet.length) { x = { m: g.m, n: me.fleet.length, s: new Set(me.fleet.filter((p) => p.rep).map((p) => p.rep)) }; RIDX.set(me, x); }
  return x.s;
}

// Ett nytt spel. opts: { year, cur, diff, seed, me: {name, code, color, accent, logo, home}, pack, cash }
export function newGame(opts) {
  const y = opts.year, m = y * 12;
  const g = { v: 1, cal: CAL_VER, seed: opts.seed >>> 0, rs: opts.seed >>> 0, m, start: m, cur: opts.cur || 'SEK', diff: opts.diff || 'normal', nid: 0,
    me: 'P', al: {}, over: null, events: [], stop: { events: true, delivery: true, cashLow: true, loss: true },
    opt: { auto: opts.auto || 'ask', acc: opts.acc !== false }, pending: [], log: [] };
  for (const s of W.airlines) {
    if (s.founded > y) continue;
    const home = homeAirport(s.home, y);
    if (!home) continue;
    const al = blank({ ...s, ai: true });
    al.home = home; al.rep = 60 + s.size * 3; al.flag = 1;
    g.al[al.id] = al;
    seedAirline(g, al, s.size, y);
    if (y >= FFP_YEAR && al.persona !== 'l' && al.fleet.length >= 8) al.ffp = y >= 1990 && al.fleet.length >= 20 ? 2 : 1;
  }
  // Spelaren
  const P = blank({ id: 'P', name: opts.me.name, code: opts.me.code, color: opts.me.color, accent: opts.me.accent, logo: opts.me.logo, home: opts.me.home, ai: false, persona: 'p', founded: y });
  P.rep = 50; P.cash = opts.cash;
  const hc = W.airports[P.home].cc;
  P.aware[hc] = opts.aware ?? 0.2;
  P.inv = { ...P.inv, ...(opts.inv || {}) };
  g.al.P = P;
  for (const pl of opts.planes || []) {
    const t = W.types[pl.t];
    newPlane(g, P, t, m, pl.preset || 'std', { built: m - Math.round((pl.age || 0) * 12), cond: pl.cond ?? 1 });
  }
  for (const ln of opts.loans || []) takeLoan(g, P, ln.amount, ln.kind, ln.years, true);
  return g;
}
// Etablerat bolag vid start: flotta och linjer från hemmabasen efter storlek och underlag.
function seedAirline(g, al, size, y) {
  const home = W.airports[al.home], hc = home.cc, m = g.m;
  al.aware[hc] = 0.9;
  const planesWanted = Math.round(size * (2 + (y - 1960) / 6) * (0.6 + Math.min(1.5, countryWealth(hc, y) / 30)));
  al.cash = planesWanted * 6e6 * (1 + size / 5);
  // kandidater: städer som hemmabasen kan nå, sorterade på underlag
  const homeCity = home.city, cand = [];
  for (const c of W.cityList) {
    if (c.id === homeCity) continue;
    const dest = mainAirport(c.id, y); if (!dest) continue;
    const dd = demandYear(homeCity, c.id, y);
    if (dd < 400) continue;
    cand.push({ city: c.id, ap: dest, dd });
  }
  cand.sort((x, z) => z.dd - x.dd);
  let left = planesWanted;
  for (const c of cand) {
    if (left <= 0) break;
    const b = W.airports[c.ap], d = distKm(home, b);
    const comp = Math.max(1, competitorsAt(g, home.city, b.city));
    const monthly = c.dd / 12 / comp * 0.9;
    const seatsWeek = (monthly / 4.345) / 0.75 / 2;   // en riktning
    const t = bestType(d, home, b, y, seatsWeek / 7);
    if (!t) continue;
    const cab = cabinSeats(t, 'std', y);
    let freq = Math.max(1, Math.min(28, Math.round(seatsWeek / seatsOf(cab))));
    const per = Math.max(1, maxTrips(d, t, y));
    let n = Math.ceil(freq / per);
    if (n > left) { n = left; freq = Math.min(freq, n * per); }
    const ids = [];
    for (let i = 0; i < n; i++) ids.push(newPlane(g, al, t, m, 'std', { built: m - Math.floor(rng(g) * 12 * Math.min(12, y - t.from + 1)), cond: 0.75 + rng(g) * 0.25 }).id);
    addRoute(g, al, al.home, c.ap, ids, freq, suggestPrices(al.home, c.ap, y));
    al.loyal[home.city] = [55, 45];
    left -= n;
  }
}
export function mainAirport(city, y) {
  const own = W.apList.filter((a) => a.city === city && apOpen(a, y)).sort((x, z) => z.size - x.size);
  return own.length ? own[0].id : null;
}
function competitorsAt(g, ca, cb) {
  let n = 0;
  for (const al of Object.values(g.al)) if (al.routes.some((r) => { const a = W.airports[r.a].city, b = W.airports[r.b].city; return (a === ca && b === cb) || (a === cb && b === ca); })) n++;
  return n;
}

/* ---------- Marknader som en linje betjänar ---------- */
const routeMarkets = new Map();
// En linje a–b betjänar alla stadspar där ena staden når a och den andra når b (inom ACCESS_KM). Med avstånd till flygplatserna.
export function marketsOf(a, b) {
  const k = a + '|' + b, hit = routeMarkets.get(k);
  if (hit) return hit;
  const A = W.airports[a], B = W.airports[b], out = [];
  for (const ca of A.cities) for (const cb of B.cities) if (ca.id !== cb.id) out.push({ key: ca.id < cb.id ? ca.id + '|' + cb.id : cb.id + '|' + ca.id, ca: ca.id, cb: cb.id, acc: ca.km + cb.km });
  routeMarkets.set(k, out);
  return out;
}

/* ---------- Kredit och lån ---------- */
const SPREAD = { AAA: 0.8, AA: 1.3, A: 2, BBB: 3, BB: 4.5, B: 6.5, CCC: 10 };
export function rating(g, al) {
  const debt = al.loans.reduce((s, l) => s + l.bal, 0);
  const ebitda = annualEbitda(al);
  const fleet = fleetValue(g, al);
  const lev = ebitda > 0 ? debt / ebitda : debt > 0 ? 99 : 0;
  let s = lev < 1 ? 6 : lev < 2 ? 5 : lev < 3 ? 4 : lev < 4.5 ? 3 : lev < 6 ? 2 : lev < 9 ? 1 : 0;
  if (al.cash < 0) s -= 2;
  if (debt < fleet * 0.4 && ebitda >= 0) s = Math.max(s, 3);
  if (fleet + al.cash < debt * 0.8) s -= 1;
  if (!al.ai && al.cash >= debt && al.cash > 0) s = Math.max(s, debt > 0 ? 4 : 5);   // mer pengar i kassan än skulder: ingen kreditrisk
  // nytt bolag (första året): uppstartsförluster räknas inte; bedöms på kassa och tillgångar mot skulden
  if (!al.ai && al.hist.length < 12 && al.cash > 0 && debt < (fleet + al.cash) * 0.9) s = Math.max(s, debt < (fleet + al.cash) * 0.5 ? 3 : 2);
  s = Math.max(0, Math.min(6, s));
  return ['CCC', 'B', 'BB', 'BBB', 'A', 'AA', 'AAA'][s];
}
export function annualEbitda(al) {
  const h = al.hist.slice(-12);
  if (!h.length) return 0;
  return h.reduce((s, x) => s + x.ebitda, 0) * (12 / h.length);
}
export function fleetValue(g, al) { return al.fleet.filter((p) => !(p.del > g.m) && !p.lease).reduce((s, p) => s + planeValue(p, W.types[p.t], g.m), 0); }
const DIFF_SPREAD = { easy: -0.5, normal: 0, hard: 0.7, expert: 1 };
export function loanRate(g, al, kind) {
  return Math.max(1, baseRate(yearOf(g.m)) + SPREAD[rating(g, al)] * (kind === 'plane' ? 0.6 : 1) + (al.ai ? 0 : DIFF_SPREAD[g.diff] || 0));
}
// Hur mycket banken lånar ut (banklån). Flygplanslån räknas mot planets värde.
// Krisen 2020 (efterfrågan föll med mer än hälften): staterna garanterade lån till flygbolagen 2020–2021, så banken
// lånar då ut mot 85 % av flottans värde i stället för 50 % (balans 2026-12-20: bolag med tillgångar gick i konkurs av ren kassabrist).
export const crisisAid = (y) => y === 2020 || y === 2021;
export function bankLimit(g, al) {
  const debt = al.loans.reduce((s, l) => s + l.bal, 0), eb = annualEbitda(al);
  const byEarnings = Math.max(0, eb) * 4, byAssets = fleetValue(g, al) * (crisisAid(yearOf(g.m)) ? 0.85 : 0.5);
  return Math.max(0, Math.max(byEarnings, byAssets) - debt);
}
export function takeLoan(g, al, amount, kind = 'bank', years = 8, force = false) {
  amount = Math.round(amount);
  if (amount <= 0) return null;
  if (!force && kind === 'bank' && amount > bankLimit(g, al) + 1) return null;
  const rate = loanRate(g, al, kind);
  const l = { id: nid(g, 'l'), kind, bal: amount, amt: amount, rate, left: years * 12, fixed: true };
  al.loans.push(l); al.cash += amount;
  return l;
}
// Lös alla lån (användaren 2026-12-22): saldot plus 1 % avgift för varje lån; bara om kassan räcker för alla.
export const repayAllCost = (al) => al.loans.reduce((t, l) => t + l.bal + Math.round(l.bal * 0.01), 0);
export function repayAll(g, al) {
  const c = repayAllCost(al);
  if (!al.loans.length || al.cash < c) return false;
  al.cash -= c; al.loans = [];
  return true;
}
export function repayLoan(g, al, id) {
  const l = al.loans.find((x) => x.id === id);
  if (!l) return false;
  const fee = Math.round(l.bal * 0.01);
  if (al.cash < l.bal + fee) return false;
  al.cash -= l.bal + fee; al.loans = al.loans.filter((x) => x !== l);
  return true;
}

/* ---------- Köpa och sälja plan ---------- */
export function newPlanePrice(t, n = 1) { return Math.round(t.price * (n >= 5 ? 0.92 : n >= 3 ? 0.96 : 1)); }
// Nya plan (köpta och leasade) levereras direkt (användaren 2026-12-19: väntetiden tillförde inget).
// Gamla sparfiler kan ha plan med del > g.m; de levereras som förut.
export function deliveryMonths() { return 0; }
// Köp nytt: pay 'cash' eller 'loan' (80 % flygplanslån). Returnerar planen eller en felkod.
export const LEASE_MONTHS = 96;
// Månadshyra för ett leasat nytt plan, låst när avtalet skrivs: värdeminskning (6,5 %), årets ränta och leasingbolagets marginal.
// Lite dyrare per år än att köpa på lån, men utan kontantinsats, skuld eller risk för värdet; man äger inget efteråt.
export const leaseFee = (t, n = 1, y = 2000) => Math.round(newPlanePrice(t, n) * (0.065 + baseRate(y) / 100 * 0.9 + 0.015) / 12);
export function buyNew(g, al, t, n, preset, pay, credit = 0) {
  const y = yearOf(g.m);
  if (!al.ai) preset = autoCabin(t);   // spelaren väljer inte kabin
  if (!typeAvail(t, y)) return 'notavail';
  const price = newPlanePrice(t, n) * n;
  if (pay === 'lease') {
    // leasing: ingen kontantinsats och ingen skuld, en månadshyra per plan i 8 år (kan lämnas tillbaka tidigare mot tre månaders hyra)
    if (rating(g, al) === 'CCC') return 'credit';
    const del = g.m + deliveryMonths(g, t), fee = leaseFee(t, n, y), out = [];
    for (let i = 0; i < n; i++) { const p = newPlane(g, al, t, g.m, preset, { del, built: del }); p.lease = { fee, until: del + LEASE_MONTHS }; out.push(p); }
    return out;
  }
  const down = pay === 'loan' ? Math.round(price * 0.2) : price;
  if (al.cash + credit < down) return 'cash';   // credit: det gamla planet säljs i samma köp (Ersätt och sälj)
  if (pay === 'loan' && rating(g, al) === 'CCC') return 'credit';
  const loan = pay === 'loan' ? takeLoan(g, al, price - down, 'plane', 15, true) : null;
  al.cash -= price;
  const del = g.m + deliveryMonths(g, t);
  const out = [];
  for (let i = 0; i < n; i++) out.push(newPlane(g, al, t, g.m, preset, { del, built: del }));
  if (loan) loan.pl = out.map((p) => p.id);   // lånet är knutet till planen (se sellPlane)
  return out;
}
// Begagnatmarknaden: plan som andra sålt plus några äldre, begränsat utbud. Byggs om varje kvartal.
export function usedMarket(g) {
  const y = yearOf(g.m), q = Math.floor(g.m / 3);
  if (g.used && g.used.q === q) return g.used.list;
  const list = (g.usedPool || []).filter((u) => g.m - u.since < 24);
  const s = { rs: (g.seed ^ (q * 2654435761)) | 0 };
  for (const t of W.typeList) {
    if (!typeExists(t, y) || y - t.from < 3 || y > t.to + 25) continue;
    const n = Math.floor(rng(s) * 3);
    for (let i = 0; i < n; i++) {
      const age = Math.min(y - t.from, 3 + Math.floor(rng(s) * Math.min(22, y - t.from)));   // aldrig äldre än typen
      list.push({ id: 'u' + q + t.id + i, t: t.id, built: g.m - age * 12, cond: 0.55 + rng(s) * 0.35, since: g.m });
    }
  }
  g.used = { q, list };
  return list;
}
export function usedPrice(g, u) { return Math.round(planeValue(u, W.types[u.t], g.m) * 1.05); }
export function buyUsed(g, al, uid, pay) {
  const list = usedMarket(g), u = list.find((x) => x.id === uid);
  if (!u) return 'gone';
  const price = usedPrice(g, u), down = pay === 'loan' ? Math.round(price * 0.25) : price;
  if (al.cash < down) return 'cash';
  if (pay === 'loan' && rating(g, al) === 'CCC') return 'credit';
  const loan = pay === 'loan' ? takeLoan(g, al, price - down, 'plane', 8, true) : null;
  al.cash -= price;
  list.splice(list.indexOf(u), 1);
  if (g.usedPool) g.usedPool = g.usedPool.filter((x) => x.id !== uid);
  const p = newPlane(g, al, W.types[u.t], g.m, 'std', { built: u.built, cond: u.cond });
  if (loan) loan.pl = [p.id];
  return p;
}
// Köpa loss ett leasat plan: marknadsvärdet, plus 8 % till leasingbolaget om avtalet inte har gått ut. Kontant eller flygplanslån (80 %).
export function buyoutPrice(g, p) { return p && p.lease ? Math.round(planeValue(p, W.types[p.t], g.m) * (p.lease.until > g.m ? 1.08 : 1)) : 0; }
export function buyoutLease(g, al, pid, pay) {
  const p = al.fleet.find((x) => x.id === pid);
  if (!p || !p.lease || p.del > g.m) return 'gone';
  const price = buyoutPrice(g, p), down = pay === 'loan' ? Math.round(price * 0.2) : price;
  if (al.cash < down) return 'cash';
  if (pay === 'loan' && rating(g, al) === 'CCC') return 'credit';
  const loan = pay === 'loan' ? takeLoan(g, al, price - down, 'plane', 15, true) : null;
  if (loan) loan.pl = [p.id];
  al.cash -= price;
  delete p.lease;
  return null;
}
// Köpa loss flera leasade plan på en gång (användaren 2026-12-20): allt eller inget. Kontant: hela priset; lån: 20 % nu, ett flygplanslån per plan.
export function buyoutMany(g, al, ids, pay) {
  const list = ids.map((id) => al.fleet.find((x) => x.id === id)).filter((p) => p && p.lease && !(p.del > g.m));
  if (!list.length) return 'gone';
  const need = list.reduce((t, p) => { const pr = buyoutPrice(g, p); return t + (pay === 'loan' ? Math.round(pr * 0.2) : pr); }, 0);
  if (al.cash < need) return 'cash';
  if (pay === 'loan' && rating(g, al) === 'CCC') return 'credit';
  for (const p of list) { const r = buyoutLease(g, al, p.id, pay); if (r) return r; }
  return null;
}
// Vad en försäljning ger i kassan: värdet (leasat: avgiften för att lämna tillbaka) minus planets del av lånet.
export function saleNet(g, al, p) {
  if (!p || p.del > g.m) return 0;
  const v = p.lease ? -(p.lease.until > g.m ? p.lease.fee * 3 : 0) : Math.round(planeValue(p, W.types[p.t], g.m) * 0.95);
  return v - planeLoanPayoff(al, p.id);
}
export function sellPlane(g, al, pid) {
  const p = al.fleet.find((x) => x.id === pid);
  if (!p || p.del > g.m) return 0;
  // leasat plan lämnas tillbaka: tre månaders hyra om avtalet inte har gått ut
  const bv = p.lease ? 0 : planeValue(p, W.types[p.t], g.m), v = p.lease ? -(p.lease.until > g.m ? p.lease.fee * 3 : 0) : Math.round(bv * 0.95);
  if (!p.lease) al.xsale = (al.xsale || 0) + (v - bv);   // försäljningen mot bokfört värde (5 % under): bokförs i resultatet, kassan har redan fått priset
  detachPlane(g, al, p);
  al.fleet = al.fleet.filter((x) => x !== p);
  al.cash += v - planeLoanPayoff(al, p.id, true);
  (g.usedPool = g.usedPool || []).push({ id: 'x' + p.id, t: p.t, built: p.built, cond: p.cond, since: g.m });
  return v;
}
// Flygplanslån är knutna till planen: säljs det löses planets del av lånet med pengarna (inget kryphål att låna
// till ett plan och sälja det direkt). Returnerar beloppet som löses; remove = ta bort planet ur lånet.
export function planeLoanPayoff(al, pid, remove = false) {
  let sum = 0;
  for (const l of al.loans) {
    if (!Array.isArray(l.pl) || !l.pl.includes(pid)) continue;
    const part = l.bal / l.pl.length;
    sum += part;
    if (remove) { l.bal -= part; l.pl = l.pl.filter((x) => x !== pid); }
  }
  if (remove) al.loans = al.loans.filter((l) => l.bal > 1 && !(Array.isArray(l.pl) && !l.pl.length));
  return Math.round(sum);
}
function detachPlane(g, al, p) {
  if (!p.r) return;
  const r = al.routes.find((x) => x.id === p.r);
  p.r = null;
  if (!r) return;
  r.planes = r.planes.filter((x) => x !== p.id);
  if (!r.planes.length) { al.routes = al.routes.filter((x) => x !== r); routesChanged(g, al, r, -1); return; }
  // kvarvarande plan som inte är levererade än räknas inte: behåll turtätheten tills de flyger (annars fastnar linjen på 0)
  const mx = routeMaxFreq(g, al, r);
  if (mx > 0) r.freq = Math.min(r.freq, mx);
}
export function setCabin(g, al, pid, preset) {
  const p = al.fleet.find((x) => x.id === pid);
  if (!p || p.preset === preset) return false;
  const t = W.types[p.t];
  al.cash -= Math.round(t.price * 0.01);
  p.preset = preset; p.cab = cabinSeats(t, preset, yearOf(g.m));
  return true;
}
export function closeRoute(g, al, rid) {
  const r = al.routes.find((x) => x.id === rid);
  if (!r) return;
  for (const p of al.fleet) if (p.r === rid) p.r = null;
  al.routes = al.routes.filter((x) => x !== r); routesChanged(g, al, r, -1);
}

/* ---------- Månaden ---------- */
// Sparfiler från före kalibreringen 2026-12-22 (0.2.75–0.2.77): efterfrågan steg, men konkurrenternas flottor var byggda
// för den gamla nivån. En gång: varje dator-bolag får fler plan på sina fulla, lönsamma linjer (högst tre per linje, på lån).
export const CAL_VER = 2;
export function catchUp(g) {
  g.cal = CAL_VER;
  const y = yearOf(g.m);
  for (const al of Object.values(g.al)) {
    if (!al.ai || al.dead) continue;
    for (const r of al.routes) {
      if (!r.st || r.st.load < 0.88 || r.st.profit <= 0) continue;
      const A = W.airports[r.a], B = W.airports[r.b], d = distKm(A, B), cur = planesOn(al, r)[0];
      const t = bestType(d, A, B, y, cur ? W.types[cur.t].seats : 150);
      if (!t) continue;
      const n = Math.min(3, Math.ceil((r.st.load - 0.8) * 10));
      const res = buyNew(g, al, t, n, 'std', 'loan', t.price * n);
      if (!Array.isArray(res)) continue;
      for (const p of res) { p.r = r.id; r.planes.push(p.id); }
      r.freq = Math.min(70, routeMaxFreq(g, al, r));
    }
  }
}

// Räknar fram en månad för alla bolag. Returnerar rapporten för spelaren.
export function stepMonth(g) {
  COST.diff = g.diff;
  if ((g.cal || 0) < CAL_VER) catchUp(g);
  const y = yearOf(g.m), mo = monthOf(g.m);
  if (y === 2020 && mo === 2) (g.news = g.news || []).push({ m: g.m, kind: 'crisisaid', id: g.me, name: '' });
  if (CRISES[y] && mo === 0) (g.news = g.news || []).push({ m: g.m, kind: 'crisis', id: g.me, name: CRISES[y] });
  const live = Object.values(g.al).filter((al) => !al.dead);
  for (const al of live) movedAirports(g, al, yearOf(g.m), al.id === g.me ? g.events : null);
  // bränslepriset varierar från månad till månad runt trenden (bränslesäkring låser det)
  g.fx = Math.max(0.75, Math.min(1.35, (g.fx || 1) + (1 - (g.fx || 1)) * 0.08 + (rng(g) - 0.5) * 0.07));
  const fNow = fuelNow(g);
  const acc = {};
  for (const al of live) acc[al.id] = { rev: 0, fuel: 0, crew: 0, maint: 0, fees: 0, service: 0, pax: 0, routes: {} };
  // 1. Erbjudanden per marknad
  const offers = new Map(), spr = {};
  for (const al of live) spr[al.id] = spareShare(g, al);
  for (const al of live) for (const r of al.routes) {
    const A = W.airports[r.a], B = W.airports[r.b];
    if (!apOpen(A, y) || !apOpen(B, y) || offSeason(r, mo)) continue;
    const planes = planesOn(al, r).filter((p) => flying(g, al, p));
    if (!planes.length) continue;
    const d = distKm(A, B), maxF = planes.reduce((s, p) => s + maxTrips(d, W.types[p.t], y), 0);
    const freq = Math.min(r.freq, maxF);
    if (freq <= 0) continue;
    // platser per klass och vecka (en riktning): planen delar på turerna i proportion
    const cab = { E: 0, W: 0, B: 0, F: 0 }, totTrips = planes.reduce((s, p) => s + maxTrips(d, W.types[p.t], y), 0) || 1;
    let comfort = 0, speed = 0, ageSum = 0;
    for (const p of planes) {
      const share = maxTrips(d, W.types[p.t], y) / totTrips, t = W.types[p.t];
      for (const c of CLS) cab[c] += (p.cab[c] || 0) * share;
      comfort += (p.preset === 'max' ? -0.4 : 0) * share + (t.wide ? 0.15 : 0) * share;
      speed += t.speed * share; ageSum += (cabinAge(g, p) / 12) * share;   // det resenärerna ser: kabinens ålder (renovering 2026-12-22)
    }
    const reliab = reliability(al, ageSum, planes, spr[al.id]);
    const promo = r.promo && r.promo.until > g.m ? r.promo.pct / 100 : 0;
    // en klass utan pris (t.ex. ett plan med business på en linje som bara haft ekonomi) säljs från ekonomipriset × klassens faktor, aldrig gratis
    const price = {}; for (const c of CLS) price[c] = (r.p[c] || (c === 'W' ? r.p.E * CLASS_MULT.W : c !== 'E' ? r.p.E * classMult(c, d) : 0)) * (1 - promo);
    if (r.floor && r.floor.until > g.m) price.E = Math.max(price.E, r.floor.p);
    const o = { al, r, d, freq: freq * reliab, cab, price, comfort, time: d / speed + 0.45, age: ageSum, A, B, seats: { E: 0, W: 0, B: 0, F: 0 }, pax: { E: 0, W: 0, B: 0, F: 0 }, rev: 0, promo };
    for (const c of CLS) o.seats[c] = cab[c] * freq * reliab * 4.345 * 2;   // båda riktningarna per månad
    for (const mk of marketsOf(r.a, r.b)) {
      if (!offers.has(mk.key)) offers.set(mk.key, { mk, list: [] });
      offers.get(mk.key).list.push({ o, acc: mk.acc });
    }
    r._o = o;
  }
  // 2. Fördela resenärer per marknad (logit), två segment: affär och fritid
  for (const { mk, list } of offers.values()) allocate(g, mk, list, y, mo);
  // 2b. Bytesresor via naven: fyller platser som annars stått tomma
  transfers(g, live, y, offers);
  relMonth(g, offers);
  // 3. Intäkter och kostnader per linje
  for (const al of live) {
    const a = acc[al.id];
    for (const r of al.routes) {
      const o = r._o; delete r._o;
      if (!o) { r.st = null; continue; }
      const planes = planesOn(al, r).filter((p) => flying(g, al, p));
      const ff = (al.hedge && al.hedge.until > g.m ? al.hedge.p : fNow) / fuelPrice(y);
      let fuel = 0, crew = 0, maint = 0, fees = 0;
      const totT = Math.max(1, planes.reduce((s, q) => s + maxTrips(o.d, W.types[q.t], y), 0));   // en gång per linje (prestanda 2026-12-22: förut per plan)
      for (const p of planes) {
        const t = W.types[p.t], mt = maxTrips(o.d, t, y), tripsP = Math.min(mt, o.freq * mt / totT);   // exakt andel: förut räknades varje plan för minst en tur (6 plan och 1 avgång kostade 6 turer)
        const c = costPerTrip(t, o.d, o.A, o.B, y, al, (g.m - p.built) / 12);
        const k = tripsP * 4.345;
        fuel += c.fuel * k * ff; crew += c.crew * k; maint += c.maint * k; fees += c.fees * k;
      }
      const pax = o.pax.E + o.pax.W + o.pax.B + o.pax.F;
      fees += pax / 2 * (paxFee(o.A, y) + paxFee(o.B, y)) + (o.xferFee || 0);
      const service = ((o.pax.E + o.pax.W * 1.8) * SERVICE_PAX[al.inv.service] + (o.pax.B * 4 + o.pax.F * 8) * SERVICE_PAX[al.inv.service]) * (0.4 + 0.6 * Math.min(1, o.d / 2000));
      const seats = o.seats.E + o.seats.W + o.seats.B + o.seats.F;
      const cost = fuel + crew + maint + fees + service;
      r.st = { pax: Math.round(pax), paxC: { E: Math.round(o.pax.E), W: Math.round(o.pax.W), B: Math.round(o.pax.B), F: Math.round(o.pax.F) }, seats: Math.round(seats), load: seats ? pax / seats : 0,
        rev: Math.round(o.rev), cost: Math.round(cost), profit: Math.round(o.rev - cost), share: o.share || 0, m: g.m, f: Math.round(o.freq * 10) / 10 };
      if (o.xfer) r.st.xfer = Math.round(o.xfer);
      if (o.sp >= 1 && !al.ai) r.st.sp = Math.round(o.sp);
      if (o.cx && !al.ai) { const top = Object.entries(o.cx).sort((x, z) => z[1] - x[1])[0]; if (top && top[1] >= 1) { r.st.cxa = top[0]; r.st.cxn = Math.round(top[1]); } }   // bolaget som tar flest resenärer med sina byten
      r._trips = o.freq * 4.345 * 2;   // flygningar den här månaden (för risken)
      r.loss = r.st.profit < 0 ? r.loss + 1 : 0;
      a.rev += o.rev; a.xfer = (a.xfer || 0) + (o.xfer || 0); a.fuel += fuel; a.crew += crew; a.maint += maint; a.fees += fees; a.service += service; a.pax += pax;
    }
  }
  // 3b. Säkerhet: tillbud och olyckor; spelarens störningar blir beslut
  for (const al of live) safety(g, al, y, mo);
  rivalAsk(g, y);
  if (!g.al[g.me].dead) bidOnMe(g, g.al[g.me], y);
  // 4. Bolagets månad: fasta kostnader, lån, rykte, kännedom, lojalitet, plan
  for (const al of live) closeMonth(g, al, acc[al.id], y);
  // 5. Konkurrenterna fattar beslut, nya bolag startar, svaga går under
  for (const al of live) if (al.ai && !al.dead) aiMonth(g, al, y);
  for (const al of live) if (al.owner && !al.dead) subDividend(g, al);
  aiMerge(g, y);
  entrants(g, y);
  // nedlagda bolag glöms efter två år (nyheten finns kvar)
  for (const al of Object.values(g.al)) if (al.dead && g.m - al.dead > 24 && al.id !== g.me) delete g.al[al.id];
  // 6. Händelser och nästa månad
  const me = g.al[g.me];
  const report = me.last;
  if (me.last && me.hist.length) { const tot = live.reduce((s, a) => s + (a.last && !a.dead ? a.last.pax : 0), 0); me.hist[me.hist.length - 1].sh = tot ? me.last.pax / tot : 0; }
  g.events = monthEvents(g, me);
  if (!me.dead) for (const k of milestones(g, me)) g.events.push({ kind: 'milestone', k, m: g.m });
  if (!me.dead) {
    const did = advise(g, me, y); if (did) g.events.push(did); g.events.push(...authority(g, me, y));
    const sm = staffMonth(g, me, y);
    fleetDeliver(g, me, y, sm.ev);
    if (sm.acts.length) g.events.push({ kind: 'asst', list: sm.acts, m: g.m });
    g.events.push(...sm.ev);
    // råd som redan blivit gjorda eller inte går längre (användaren 2026-12-22: administrationen satte in planet samma månad,
    // men rådet låg kvar) tas bort innan rapporten visas
    if (g.advice && g.advice.length) g.advice = g.advice.filter((a) => adviceValid(g, me, a));
  }
  g.m++;
  if (me.dead) g.over = { m: g.m, why: 'bankrupt' };
  else if (yearOf(g.m) > LAST_YEAR) g.over = { m: g.m, why: 'end' };
  return report;
}
// Andel turer som går. Plan i reserv (lediga, levererade plan utan linje) tar över när ett plan står still:
// ungefär ett reservplan per åtta plan i trafik tar bort det mesta av de inställda turerna.
function reliability(al, age, planes, sp = 0) {
  const cond = planes.reduce((s, p) => s + p.cond, 0) / planes.length;
  const base = Math.max(0.85, 1 - 0.01 * (4 - al.inv.maint) - 0.008 * (4 - al.inv.staff) - Math.max(0, 0.7 - cond) * 0.15 - Math.max(0, age - 20) * 0.002);
  return (al.strike > 0 ? 0.6 : 1) * (1 - (1 - base) * (1 - Math.min(0.7, sp * 6)));
}
export function spareShare(g, al) {
  let spare = 0, used = 0;
  for (const p of al.fleet) { if (p.del > g.m) continue; if (p.r == null) spare++; else used++; }
  return used ? spare / used : 0;
}
export const sparesOf = (g, al) => al.fleet.filter((p) => p.r == null && !(p.del > g.m)).length;
// Hur stor del av turerna som går på en linje (för analysen och hubbchefens råd).
export function routeRel(g, al, r, sp = spareShare(g, al)) {
  const planes = planesOn(al, r).filter((p) => !(p.del > g.m));
  if (!planes.length) return 1;
  const age = planes.reduce((s, p) => s + (g.m - p.built) / 12, 0) / planes.length;
  return reliability(al, age, planes, sp);
}
const SEG = {
  b: { price: 1.6, freq: 0.9, acc: 0.55, time: 0.35, comfort: 0.9, rep: 2.2, loyal: 1.6, elast: 0.5 },
  l: { price: 3.4, freq: 0.35, acc: 0.25, time: 0.12, comfort: 0.4, rep: 1.2, loyal: 0.6, elast: 1.25 },
};
function allocate(g, mk, list, y, mo) {
  const ca = W.cities[mk.ca], cb = W.cities[mk.cb];
  const yearly = demandYear(mk.ca, mk.cb, y);
  if (yearly < 1) return;
  const season = (seasonCity(ca, mo) + seasonCity(cb, mo)) / 2;
  const bs = bizShare(ca, cb), d = distKm(ca, cb), ref = refFare(d, y);
  const segs = { b: yearly / 12 * bs * bizSeason(mo), l: yearly / 12 * (1 - bs) * season };
  const deregA = deregulated(ca.cc, y);
  for (const s of ['b', 'l']) {
    const k = SEG[s];
    const opts = [];
    // konkurrenternas priser och service per klass, för lojalitetens prisband
    const byCls = {};
    for (const { o } of list) for (const cls of clsFor(o, s, y, d)) if (o.cab[cls] > 0) (byCls[cls] = byCls[cls] || []).push({ al: o.al, p: o.price[cls], sv: o.al.inv.service });
    for (const { o, acc } of list) for (const cls of clsFor(o, s, y, d)) {
      // klass: affärsresenärer tar bästa premiumklass som finns, annars premium ekonomi eller ekonomi;
      // fritidsresenärer väljer mellan ekonomi och premium ekonomi
      if (o.cab[cls] <= 0) continue;
      const p = o.price[cls], refC = ref * classMult(cls, d);
      const al = o.al, cc = ca.cc;
      const aw = Math.max(al.aware[ca.cc] || 0, al.aware[cb.cc] || 0, 0.02);
      const loyal = ((al.loyal[mk.ca] || [0, 0])[s === 'b' ? 0 : 1] + (al.loyal[mk.cb] || [0, 0])[s === 'b' ? 0 : 1]) / 200;
      const svc = (al.inv.service - 2) * 0.25 + (cls === 'W' ? 0.15 : cls !== 'E' ? 0.3 : 0) + o.comfort - Math.max(0, o.age - 12) * 0.02;
      const ffp = al.ffp ? al.ffp * Math.min(1, al.routes.length / 25) : 0;   // bonusprogram: starkare ju fler resmål
      // lojalitetens prisband (användaren 2026-12-20): lojala kunder stannar så länge priset ligger inom bandet mot konkurrenterna
      // med samma service: affärsresenärer ±15 %, fritidsresenärer ±5 %. Bonusprogram breddar bandet, sämre service än
      // konkurrenterna krymper det. Inom bandet ser de lojala vårt pris som konkurrenternas; utanför går de gradvis (10 procentenheter).
      const oth = (byCls[cls] || []).filter((x) => x.al !== al);
      let pe = p, keep = 1;
      if (oth.length && loyal > 0) {
        const avgO = oth.reduce((t, x) => t + x.p, 0) / oth.length, svO = Math.max(...oth.map((x) => x.sv));
        const band = Math.max(0, (s === 'b' ? 0.15 : 0.05) + 0.025 * (al.ffp || 0) - 0.05 * Math.max(0, svO - al.inv.service));
        const over = p / avgO - 1;
        keep = over <= band ? 1 : Math.max(0, 1 - (over - band) / 0.1);
        const L = Math.min(1, loyal) * keep;
        pe = p > avgO ? p * (1 - L) + avgO * L : p;
      }
      const U = -k.price * (pe / refC) + k.freq * Math.log(1 + o.freq) - k.acc * (acc / 100) - k.time * o.time + k.comfort * svc
        + k.rep * ((al.rep - 50) / 100) + k.loyal * loyal * (0.5 + 0.5 * keep) * (1 + (s === 'b' ? 0.25 : 0.1) * (al.ffp || 0)) + (s === 'b' ? 0.14 : 0.04) * ffp
        + Math.log(0.15 + aw) + (s === 'b' ? (cls === 'E' ? -0.8 : cls === 'W' ? -0.35 : 0) : (cls === 'W' ? -0.9 : 0));
      opts.push({ o, cls, p, U, refC, first: cls === clsFor(o, s, y, d)[0] });
      void cc;
    }
    if (!opts.length) continue;
    const mx = Math.max(...opts.map((x) => x.U));
    let sum = 0; for (const x of opts) { x.e = Math.exp(x.U - mx); sum += x.e; }
    let avgRatio = 0, totF = 0;
    for (const x of opts) { x.sh = x.e / sum; avgRatio += x.sh * (x.p / x.refC); if (x.first) totF += x.o.freq; }
    // marknadens storlek: billigare och tätare trafik lockar fler att flyga alls
    const priceF = Math.min(2.6, Math.pow(Math.max(0.25, avgRatio), -k.elast));
    const freqF = 1 - Math.exp(-totF / (s === 'b' ? 5 : 2.5));
    let total = segs[s] * priceF * freqF;
    if (!deregA && list.length === 1) total *= 1;
    // fördela med platsbegränsning, en extra runda för de som inte fick plats
    let spill = 0;
    for (const x of opts) {
      const want = total * x.sh, room = x.o.seats[x.cls] - x.o.pax[x.cls];
      const got = Math.max(0, Math.min(want, room));
      x.o.pax[x.cls] += got; x.o.rev += got * x.p; spill += want - got;
      if (want > got) x.o.sp = (x.o.sp || 0) + (want - got);   // resenärer som inte fick plats (rådet om fler plan)
    }
    if (spill > 1) {
      const free = opts.filter((x) => x.o.seats[x.cls] - x.o.pax[x.cls] > 1);
      const fs = free.reduce((s2, x) => s2 + x.sh, 0);
      // buggrättning 2026-12-22: har alla med lediga platser andelen 0 blev det 0/0 och kassan NaN
      if (fs > 0) for (const x of free) {
        const got = Math.min(spill * 0.5 * x.sh / fs, x.o.seats[x.cls] - x.o.pax[x.cls]);
        x.o.pax[x.cls] += got; x.o.rev += got * x.p;
        if (x.o.sp) x.o.sp = Math.max(0, x.o.sp - got);
      }
    }
    for (const x of opts) x.o.share = (x.o.share || 0) * 0 + x.sh;
  }
}
// Klasserna ett segment kan välja på ett erbjudande (den första räknas för turtätheten).
function clsFor(o, s, y, d) {
  if (s === 'b') { const best = o.cab.F > 0 && (y < BUSINESS_YEAR || d > 4000) ? 'F' : o.cab.B > 0 ? 'B' : o.cab.F > 0 ? 'F' : o.cab.W > 0 ? 'W' : 'E'; return [best]; }
  return o.cab.W > 0 && o.cab.E > 0 ? ['E', 'W'] : o.cab.E > 0 ? ['E'] : ['W'];
}
// Säsongslinje: r.sea = [första, sista månaden] (0 = januari), kan gå över nyår.
export const offSeason = (r, mo) => !!r.sea && !(r.sea[0] <= r.sea[1] ? mo >= r.sea[0] && mo <= r.sea[1] : mo >= r.sea[0] || mo <= r.sea[1]);
export const SEASONS = { all: null, summer: [4, 8], winter: [10, 2] };
export const fuelNow = (g) => lerpSeries(FUEL, yearOf(g.m) + monthOf(g.m) / 12) * (g.fx || 1);
// Bränslesäkring: låser dagens pris plus en premie i 6 eller 12 månader.
export const HEDGE_PREM = { 6: 0.03, 12: 0.06 };
export function hedgeFuel(g, al, months) {
  if (!HEDGE_PREM[months] || (al.hedge && al.hedge.until > g.m)) return false;
  al.hedge = { p: fuelNow(g) * (1 + HEDGE_PREM[months]), until: g.m + months, from: g.m };
  return true;
}
// Bonusprogram (från 1981): 0 inget, 1 poäng, 2 poäng med nivåer (silver/guld). Kostar en andel av intäkterna.
export const FFP_COST = [0, 0.012, 0.022], FFP_START = [0, 2e6, 4e6];
export function setFfp(g, al, level) {
  if (yearOf(g.m) < FFP_YEAR || ![0, 1, 2].includes(level) || (al.ffp || 0) === level) return false;
  if (level > (al.ffp || 0)) al.cash -= FFP_START[level] - FFP_START[al.ffp || 0];
  if (level) al.ffp = level; else delete al.ffp;
  return true;
}
const ADMIN_BASE = 60000;
// Administration som satsning: högre nivå kostar mer men ger råd (se advise()).
export const ADMIN_MULT = [0.8, 0.9, 1, 1.2, 1.45];
// Försäljning och biljetter (byråer, bokningssystem) som andel av intäkten; nätet sänker den från slutet av 1990-talet.
export const salesShare = (y) => (y < 1997 ? 0.11 : y < 2006 ? 0.11 - (y - 1997) * 0.006 : 0.055);
export const ohShare = (al, y) => salesShare(y) + MARKETING_SHARE[al.inv.marketing ?? 2] + FFP_COST[al.ffp || 0];
function closeMonth(g, al, a, y) {
  // administration efter flottans storlek i platser (ett plan med 150 platser = 1), så att små plan inte bär lika mycket som stora
  const fleetN = al.fleet.filter((p) => !(p.del > g.m)).reduce((s, p) => s + Math.pow(W.types[p.t].seats / 150, 0.8), 0);
  const ac = !al.ai && admChief(al), acF = ac ? 1.06 - 0.16 * staffQ(g, al, ac) : 1;   // en bra administrativ chef driver administrationen billigare
  const admin = acF * ADMIN_MULT[al.inv.admin ?? 2] * costLevel(al) * ADMIN_BASE * (1 + fleetN * 0.9) * (0.5 + 0.5 * Math.min(1.5, countryWealth(W.airports[al.home].cc, y) / 40))
    + (al.ai ? 0 : staffCost(al));
  const marketing = a.rev * MARKETING_SHARE[al.inv.marketing] + (al.promoCost || 0);
  const ffpCost = a.rev * FFP_COST[al.ffp || 0];
  const sales = a.rev * salesShare(y);
  al.promoCost = 0;
  let interest = 0, amort = 0;
  const realRate = (l) => Math.max(-3, l.rate - inflation(y)) / 100 / 12;
  for (const l of al.loans) {
    const i = l.bal * realRate(l), pr = l.bal / Math.max(1, l.left);
    interest += i; amort += pr; l.bal = Math.max(0, l.bal - pr); l.left--;
  }
  al.loans = al.loans.filter((l) => l.bal > 1 && l.left > 0);
  const hub = hubMonthly(al, y), ins = insurance(g, al, y), disr = al.xcost || 0;
  const lease = al.fleet.reduce((s, p) => s + (p.lease && !(p.del > g.m) ? p.lease.fee : 0), 0);
  al.xcost = 0;
  const opex = a.fuel + a.crew + a.maint + a.fees + a.service + marketing + ffpCost + sales + admin + hub + ins + disr + lease;
  // övriga intäkter: hyra för utlånade plan och terminalplats (se Relationer)
  let other = 0;
  if (al.extra) { for (const e of al.extra) { other += e.amt; e.left--; } al.extra = al.extra.filter((e) => e.left > 0); if (!al.extra.length) delete al.extra; }
  // säsongslinjer som vilar: planen hyrs ut som charter till andra (en mindre intäkt)
  const mo0 = monthOf(g.m);
  for (const r of al.routes) if (offSeason(r, mo0)) for (const p of al.fleet) if (p.r === r.id && flying(g, al, p)) other += planeValue(p, W.types[p.t], g.m) * 0.007;
  const ebitda = a.rev + other - opex;
  // avskrivning: planens värde minskar ca 7 % om året (samma kurva som planeValue)
  const dep = al.fleet.filter((p) => !(p.del > g.m) && !p.lease).reduce((s, p) => s + planeValue(p, W.types[p.t], g.m) * 0.006, 0);
  const sale = al.xsale || 0; al.xsale = 0;   // resultat vid försäljning av plan (ingen kassaeffekt här)
  const profit = ebitda - interest - dep + sale;
  al.cash += a.rev + other - opex - interest - amort;
  al.last = { m: g.m, rev: Math.round(a.rev), fuel: Math.round(a.fuel), crew: Math.round(a.crew), maint: Math.round(a.maint), fees: Math.round(a.fees), service: Math.round(a.service),
    marketing: Math.round(marketing), ffp: Math.round(ffpCost), sales: Math.round(sales), admin: Math.round(admin), interest: Math.round(interest), dep: Math.round(dep), ...(sale ? { sale: Math.round(sale) } : {}), hub: Math.round(hub), lease: Math.round(lease), other: Math.round(other), ins: Math.round(ins), disr: Math.round(disr), xfer: Math.round(a.xfer || 0), amort: Math.round(amort), ebitda: Math.round(ebitda), profit: Math.round(profit),
    pax: Math.round(a.pax), cash: Math.round(al.cash) };
  al.hist.push({ m: g.m, rev: al.last.rev, profit: al.last.profit, ebitda: al.last.ebitda, pax: al.last.pax, cash: al.last.cash, rep: Math.round(al.rep * 10) / 10 });
  if (al.hist.length > (al.ai ? 12 : 960)) al.hist.shift();
  // plan åldras; levererade plan
  for (const p of al.fleet) if (!(p.del > g.m)) p.cond = Math.max(0.2, p.cond - (0.0025 + Math.max(0, (g.m - p.built) / 12 - 15) * 0.0002) * MAINT_MULT_DECAY[al.inv.maint]);
  // rykte mot ett mål
  const ages = al.fleet.filter((p) => !(p.del > g.m)).map((p) => (g.m - p.built) / 12);
  const avgAge = ages.length ? ages.reduce((s, x) => s + x, 0) / ages.length : 5;
  let valueGap = 0, nR = 0;
  for (const r of al.routes) { if (!r.st) continue; const d = distKm(W.airports[r.a], W.airports[r.b]); valueGap += (r.p.E / refFare(d, y)) - 1; nR++; }
  valueGap = nR ? valueGap / nR : 0;
  const target = 52 + 7 * (al.inv.service - 2) + 5 * (al.inv.staff - 2) + 4 * (al.inv.maint - 2) - Math.max(0, avgAge - 12) * 0.8 - Math.max(0, valueGap - 0.05 * (al.inv.service - 2)) * 25 + Math.max(0, -valueGap) * 8;
  al.rep += (Math.max(5, Math.min(95, target)) - al.rep) * 0.04;
  // kännedom per land
  const present = new Set(); for (const r of al.routes) { present.add(W.airports[r.a].cc); present.add(W.airports[r.b].cc); }
  for (const cc of new Set([...Object.keys(al.aware), ...present])) {
    const v = al.aware[cc] || 0;
    const up = (present.has(cc) ? 0.012 : 0) + 0.01 * al.inv.marketing * (present.has(cc) ? 1 : 0.15) + (al.camp && al.camp[cc] > g.m ? 0.05 : 0);
    al.aware[cc] = Math.min(1, v * 0.992 + up * (1 - v));
    if (al.aware[cc] < 0.005) delete al.aware[cc];
  }
  // lojalitet per stad: rör sig mot bolagets andel av resenärerna och hur nöjda de är
  const sat = 0.6 + 0.1 * (al.inv.service - 2) + (al.rep - 50) / 200;
  const touched = {};
  for (const r of al.routes) if (r.st) for (const cid of [W.airports[r.a].city, W.airports[r.b].city]) touched[cid] = Math.max(touched[cid] || 0, r.st.share);
  for (const cid of new Set([...Object.keys(al.loyal), ...Object.keys(touched)])) {
    const cur = al.loyal[cid] || [0, 0], sh = touched[cid] || 0;
    const fb = 1 + 0.15 * (al.ffp || 0);
    const tb = Math.min(90, sh * 100 * sat * 1.1 * fb), tl = Math.min(80, sh * 80 * sat * (1 + 0.05 * (al.ffp || 0)));
    al.loyal[cid] = [cur[0] + (tb - cur[0]) * 0.05, cur[1] + (tl - cur[1]) * 0.05];
    if (al.loyal[cid][0] < 0.5 && al.loyal[cid][1] < 0.5) delete al.loyal[cid];
  }
  // strejk, löneavtal och flygförbud löper ut
  if (al.strike > 0) al.strike--;
  if (al.wageM > 0 && --al.wageM === 0) al.wageF = 1;
  if (al.recruitM > 0 && --al.recruitM === 0) delete al.recruitF;
  if (al.ground) { for (const t of Object.keys(al.ground)) if (al.ground[t] <= g.m + 1 || (al.ground[t] === 99999 && al.inv.maint >= 2)) delete al.ground[t]; }
  if (al.risk && al.risk.until <= g.m) delete al.risk;
  if (al.hedge && al.hedge.until <= g.m + 1) delete al.hedge;
  if (al.accY) al.accY = al.accY.filter((m) => g.m - m < 36);
  // konkurs: negativ kassa i sex månader och inga fler lån
  if (al.cash < 0) {
    if (al.ai) { const can = bankLimit(g, al); if (can > -al.cash) takeLoan(g, al, -al.cash * 1.2, 'bank', 6); }
    al.neg = al.cash < 0 ? al.neg + 1 : 0;
  } else al.neg = 0;
  // statligt stöd: nationella bolag räddas av staten före avregleringen (efteråt får de klara sig själva)
  if (al.neg >= 3 && al.ai && al.flag && !deregulated(W.airports[al.home].cc, y)) {
    al.cash = reserveOf(al); al.neg = 0;
    (g.news = g.news || []).push({ m: g.m, kind: 'stateaid', id: al.id, name: al.name });
  }
  if (al.neg >= 6) bankrupt(g, al);
}
const MAINT_MULT_DECAY = [1.8, 1.35, 1, 0.85, 0.72];
function bankrupt(g, al) {
  al.dead = g.m;
  for (const p of al.fleet) if (!(p.del > g.m)) (g.usedPool = g.usedPool || []).push({ id: 'x' + p.id, t: p.t, built: p.built, cond: p.cond, since: g.m });
  al.fleet = []; al.routes = []; al.loyal = {}; al.aware = {}; al.hist = []; al.loans = []; al.last = null; routesChanged(g);
  (g.news = g.news || []).push({ m: g.m, kind: 'bankrupt', id: al.id, name: al.name });
}

/* ---------- Nav och bytesresor (docs/SPEC.md, Nav och byten) ---------- */
// Ett plan flyger om det är levererat och dess typ inte har flygförbud.
export const flying = (g, al, p) => !(p.del > g.m) && !(al.ground && al.ground[p.t] > g.m) && !(p.lent > g.m) && !(p.fix > g.m);
// Bolagets nav: hemmabasen först, sedan de nav som byggts.
const HMEMO = new WeakMap();   // naven per bolag, byggs om när al.hubs eller hemmabasen ändras (prestanda 2026-12-22)
export const hubsOf = (al) => {
  const c = HMEMO.get(al), hs = al.hubs || null, n = hs ? hs.length : 0;
  if (c && c.hs === hs && c.n === n && c.home === al.home && (!n || c.last === hs[n - 1].ap)) return c.v.slice();
  const v = [al.home, ...(hs || []).map((h) => h.ap).filter((x) => x !== al.home)];
  HMEMO.set(al, { hs, n, home: al.home, last: n ? hs[n - 1].ap : null, v });
  return v.slice();
};
const HUB_ONE = [0, 1.5e6, 5e6, 16e6, 40e6], HUB_MONTH = [0, 70e3, 200e3, 520e3, 1.25e6], XFER_FEE = [0, 4, 7, 10, 14];
export const hubCost = (ap, y) => { const A = W.airports[ap]; return { one: HUB_ONE[A.size] * feeEra(y), month: HUB_MONTH[A.size] * feeEra(y) }; };
// Varför ett nav inte får byggas här (eller null). Före avregleringen bara i hemlandet, efter i hela världsdelen.
export function hubBlock(g, al, ap) {
  const y = yearOf(g.m), A = W.airports[ap], H = W.airports[al.home];
  if (!A || !apOpen(A, y)) return 'closed';
  if (hubsOf(al).includes(ap)) return 'already';
  if ((al.hubs || []).length >= 6) return 'max';
  if (A.cc !== H.cc && !deregulated(H.cc, y)) return 'country';
  if (regionOf(A.cc) !== regionOf(H.cc)) return 'region';
  return null;
}
export function openHub(g, al, ap) {
  const why = hubBlock(g, al, ap);
  if (why) return why;
  const c = hubCost(ap, yearOf(g.m));
  if (al.cash < c.one) return 'cash';
  al.cash -= c.one;
  (al.hubs = al.hubs || []).push({ ap, since: g.m });
  return null;
}
// Ett nav läggs ned: linjer som inte längre rör något nav läggs också ned.
export function closeHub(g, al, ap) {
  if (ap === al.home) return false;
  al.hubs = (al.hubs || []).filter((h) => h.ap !== ap);
  const hs = hubsOf(al);
  for (const r of al.routes.slice()) if (!hs.includes(r.a) && !hs.includes(r.b)) closeRoute(g, al, r.id);
  return true;
}
const hubMonthly = (al, y) => (al.hubs || []).reduce((s, h) => s + (h.ap === al.home ? 0 : hubCost(h.ap, y).month), 0);
// Försäkring: andel av flottans värde, högre efter olyckor.
const insurance = (g, al, y) => fleetValue(g, al) * 0.00035 * (1 + 0.5 * (al.accY ? al.accY.length : 0));
// Bytesresor (docs/SPEC.md, Byten): resan X–Y med ett byte på en flygplats där bolaget flyger båda sträckorna
// (på ett nav går bytet smidigast). Omvägen högst 60 %, och ju längre omväg desto färre väljer den. Bolag som
// erbjuder samma resa delar på resenärerna efter hur bra anslutningen är (turer, omväg, nav, pris, kännedom och
// bytesservice), så en bra anslutning inom samma bolag vinner mot konkurrenterna. Bara lediga ekonomiplatser används.
export const XFER_DETOUR = 1.6;
// Bytesservice: vänta på anslutande resenärer och gratis ombokning vid försening gör bytet tryggare (fler väljer
// bolaget) men kostar per bytesresenär. Datorbolagen: stora bolag ombokar, klassiska nätverksbolag väntar också.
export function connPolicy(al, y) {
  const w = al.ai ? al.persona === 'c' && al.fleet.length >= 30 : al.cw === 1;
  const b = al.ai ? al.fleet.length >= 20 && y >= 1985 : al.cb === 1;
  return { w, b, mult: (w ? 1.15 : 1) * (b ? 1.1 : 1), cost: ((w ? 3 : 0) + (b ? 2 : 0)) * yieldIdx(y) };
}
function transfers(g, live, y, offers) {
  const pool = new Map();
  for (const al of live) {
    if (al.persona === 'l') continue;   // lågprisbolag flyger direkt
    const hubs = new Set(hubsOf(al)), at = new Map(), pol = connPolicy(al, y);
    // bonusprogram (användaren 2026-12-20): två flyg i samma resa ger poäng för båda, så medlemmar byter hellre inom bolaget
    const fb = 1 + (al.ffp ? 0.25 * al.ffp * Math.min(1, al.routes.length / 25) : 0);
    for (const r of al.routes) if (r._o) for (const ap of [r.a, r.b]) { let l = at.get(ap); if (!l) at.set(ap, (l = [])); l.push(r); }
    if (!al.ai) al.hubStat = {};
    for (const [h, rs] of at) {
      if (rs.length < 2) continue;
      const H = W.airports[h], hub = hubs.has(h);
      const fh = [0, 0.55, 0.75, 0.9, 1][H.size] * (hub ? 1 : 0.6), fee = XFER_FEE[H.size] * feeEra(y);
      const legs = rs.map((r) => ({ o: r._o, x: W.airports[r.a === h ? r.b : r.a] }));
      for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
        const L1 = legs[i], L2 = legs[j];
        if (L1.x.city === L2.x.city || L1.x.city === H.city || L2.x.city === H.city) continue;
        const dXY = distKm(L1.x, L2.x), dVia = L1.o.d + L2.o.d;
        if (dXY < 300 || dVia > dXY * XFER_DETOUR) continue;
        if (L1.o.seats.E - L1.o.pax.E < 2 || L2.o.seats.E - L2.o.pax.E < 2) continue;
        const k = L1.x.city < L2.x.city ? L1.x.city + '|' + L2.x.city : L2.x.city + '|' + L1.x.city;
        let P = pool.get(k);
        if (!P) {
          const D = demandYear(L1.x.city, L2.x.city, y) / 12;
          const direct = offers.has(k) ? offers.get(k).list.reduce((s2, z) => s2 + z.o.seats.E + z.o.seats.B + z.o.seats.F, 0) : 0;
          pool.set(k, (P = { D, direct, list: [] }));
        }
        if (P.D < 20) continue;
        const fw = Math.min(1, Math.min(L1.o.freq, L2.o.freq) / 14), fd = Math.max(0, 1 - (dVia / dXY - 1) * 1.4);
        const aw = Math.max(0.1, al.aware[L1.x.cc] || 0, al.aware[L2.x.cc] || 0);
        const ratio = ((L1.o.price.E / refFare(L1.o.d, y)) + (L2.o.price.E / refFare(L2.o.d, y))) / 2;
        const att = fw * fd * fh * Math.sqrt(aw) * Math.min(1.6, Math.pow(Math.max(0.4, ratio * 0.92), -1.2)) * pol.mult * fb;
        if (att > 0.005) P.list.push({ al, h: hub ? h : null, L1, L2, att, dVia, dXY, ratio, fee: fee + pol.cost * 2 });
      }
    }
  }
  const lose = (o, id, n) => { if (n > 0.5) (o.cx = o.cx || {})[id] = (o.cx[id] || 0) + n; };
  for (const [k, { D, direct, list }] of pool) {
    if (!list.length) continue;
    const S = list.reduce((s2, c) => s2 + c.att, 0);
    const damp = (1 + 1.5 * Math.min(4, direct / Math.max(1, D))), tot = 0.2 * Math.min(S, 1.6) / damp;
    const byAl = new Map(); for (const c of list) byAl.set(c.al, (byAl.get(c.al) || 0) + c.att);
    const dl = offers.has(k) ? offers.get(k).list : null;
    for (const c of list) {
      const { L1, L2 } = c;
      const got = Math.min(D * tot * c.att / S, L1.o.seats.E - L1.o.pax.E, L2.o.seats.E - L2.o.pax.E);
      if (got < 1) continue;
      const fareXY = refFare(c.dXY, y) * c.ratio * 0.7;   // bytesresor säljs billigare än direktflyg
      for (const L of [L1, L2]) { L.o.pax.E += got; L.o.rev += got * fareXY * (L.o.d / c.dVia); L.o.xfer = (L.o.xfer || 0) + got; L.o.xferFee = (L.o.xferFee || 0) + got * c.fee / 2; }
      if (c.h && !c.al.ai) c.al.hubStat[c.h] = (c.al.hubStat[c.h] || 0) + Math.round(got);
      // direktlinjer på samma resa (andra bolag) tappar en del resenärer till bytesresan (användaren 2026-12-20):
      // mest de dyra och de med sämre service
      if (dl) {
        const ws = dl.filter((z) => z.o.al !== c.al && z.o.pax.E > 1).map((z) => ({ o: z.o, w: z.o.pax.E / (1 + (z.acc || 0) / 100) * Math.pow(Math.max(0.5, z.o.price.E / refFare(z.o.d, y)), 1.5) / (1 + 0.15 * ((z.o.al.inv.service ?? 2) - 2)) }));
        const W0 = ws.reduce((t, z) => t + z.w, 0), take = got * XFER_STEAL;
        if (W0 > 0) for (const z of ws) { if (z.o.e0 == null) z.o.e0 = z.o.pax.E; const n = Math.max(0, Math.min(take * z.w / W0, z.o.pax.E * 0.15, z.o.e0 * 0.25 - (z.o.cxT || 0))); z.o.cxT = (z.o.cxT || 0) + n; z.o.pax.E -= n; z.o.rev -= n * z.o.price.E; lose(z.o, c.al.id, n); }
      }
    }
    // bytesresor i konkurrens: vad spelaren hade fått utan varje annat bolag i samma resa
    const meAl = [...byAl.keys()].find((a) => !a.ai);
    if (meAl && byAl.size > 1) {
      const mine = list.filter((c) => c.al === meAl), aMe = byAl.get(meAl);
      for (const [al2, a2] of byAl) {
        if (al2 === meAl) continue;
        const S2 = S - a2, extra = D * 0.2 * (Math.min(S2, 1.6) / S2 - Math.min(S, 1.6) / S) * aMe / damp;
        for (const c of mine) for (const L of [c.L1, c.L2]) lose(L.o, al2.id, Math.max(0, extra * c.att / aMe));
      }
    }
  }
}
// Andel av bytesresenärerna som annars hade flugit direkt med ett annat bolag på samma resa.
export const XFER_STEAL = 0.3;

/* ---------- Säkerhet, tillbud och olyckor (docs/SPEC.md, Säkerhet och olyckor) ---------- */
const SAFE_MAINT = [3.2, 1.7, 1, 0.8, 0.65], SAFE_STAFF = [2.4, 1.45, 1, 0.85, 0.75];
// Risk per flygning: sjunker med epoken; underhåll, personal, planets skick, tidiga jetplan och vinter höjer den.
export function riskFactor(g, al, p, y, mo) {
  const t = W.types[p.t];
  return SAFE_MAINT[al.inv.maint] * SAFE_STAFF[al.inv.staff] * (1 + Math.max(0, 0.7 - p.cond) * 6) * (t.from < 1966 && t.size !== 'prop' && t.size !== 'turbo' ? 1.5 : 1)
    * ([11, 0, 1].includes(mo) ? 1.2 : 1) * (al.risk && al.risk.t === p.t ? 2 : 1);
}
export const accidentRate = (y) => 5e-7 * Math.pow(0.96, y - 1960);
export const incidentRate = (y) => 1.1e-4 * Math.pow(0.98, y - 1960);
function safety(g, al, y, mo) {
  const me = al.id === g.me, opt = g.opt || {};
  let incidents = [];
  for (const r of al.routes) {
    const n = r._trips || 0; delete r._trips;
    if (!n || !r.st) continue;
    const ps = planesOn(al, r).filter((p) => flying(g, al, p));
    for (const p of ps) {
      const f = riskFactor(g, al, p, y, mo), flights = n / ps.length;
      if (opt.acc !== false && rng(g) < 1 - Math.exp(-flights * accidentRate(y) * f)) { accident(g, al, r, p, y); return; }
      if (rng(g) < 1 - Math.exp(-flights * incidentRate(y) * f)) incidents.push({ r, p });
    }
  }
  // tillbud: reparation, ersättning och lite rykte; spelaren får ett beslut om det största
  for (const x of incidents) { al.xcost = (al.xcost || 0) + 25000 * yieldIdx(y) + W.types[x.p.t].price * 0.0015; x.p.cond = Math.max(0.2, x.p.cond - 0.03); al.rep -= 0.3; }
  if (!me) return;
  const pend = (g.pending = g.pending || []);
  if (pend.length) return;   // ett beslut i taget
  let d = null;
  const loaded = al.routes.filter((r) => r.st && r.st.pax > 0);
  const pick = (list) => list[Math.floor(rng(g) * list.length)];
  if (incidents.length) {
    const x = pick(incidents);
    const same = (al.incT = (al.incT || []).filter((z) => g.m - z.m < 6)).filter((z) => z.t === x.p.t).length;
    al.incT.push({ m: g.m, t: x.p.t });
    const nT = al.fleet.filter((p) => p.t === x.p.t && !(p.del > g.m)).length;
    // flera tillbud med samma typ på kort tid, i förhållande till hur många plan av typen som finns; högst vartannat år
    if (same >= 2 + Math.floor(nT / 6) && !al.risk && !(al.tfM > g.m - 24)) { d = { kind: 'typefault', t: x.p.t, n: nT }; al.tfM = g.m; }
    else d = { kind: rng(g) < 0.6 ? 'cancel' : 'delay', cause: rng(g) < 0.7 ? 'tech' : 'staff', r: x.r.id };
  } else if (loaded.length && rng(g) < 0.006 * [4, 2, 1, 0.5, 0.25][al.inv.staff] && !(al.strike > 0) && !(al.wageM > 0)) d = { kind: 'strike' };
  else if (loaded.length && rng(g) < Math.min(0.25, 0.02 * Math.sqrt(loaded.length)) * ([11, 0, 1].includes(mo) ? 2.5 : 0.6)) d = { kind: 'cancel', cause: 'weather', r: pick(loaded).id };
  else { const full = loaded.filter((r) => r.st.load > 0.9); if (full.length && rng(g) < 0.12) d = { kind: 'overbook', r: pick(full).id }; }
  if (!d) return;
  const r = d.r && al.routes.find((z) => z.id === d.r);
  if (r) { d.pax = Math.max(20, Math.round(r.st.pax / Math.max(1, r.freq * 8.69))); d.fare = r.p.E; }
  // vänner på samma linje tar dina resenärer till självkostnad; fiender passar på att vinna dem
  if (r && d.kind === 'cancel') { const k = mkKey(r.a, r.b), on = Object.values(g.al).filter((x) => x.ai && !x.dead && x.routes.some((z) => mkKey(z.a, z.b) === k));
    const fr = on.find((x) => relOf(g, x.id) >= 30), fo = on.find((x) => relOf(g, x.id) <= -30);
    if (fr) d.friend = fr.id; else if (fo) d.foe = fo.id; }
  d.id = 'd' + g.m; d.m = g.m;
  if (['cancel', 'delay', 'overbook'].includes(d.kind) && ['A', 'B', 'C'].includes(opt.auto)) { applyChoice(g, al, d, opt.auto, true); return; }
  pend.push(d);
}
// Olyckor i tre grader: skadat plan (repareras, står still två månader), förstört plan (försäkringen betalar 70 %)
// och dödsolycka (planet förstört, stora skadestånd som ansvarsförsäkringen bara delvis täcker, ryktet rasar).
export const SEVS = ['minor', 'hull', 'fatal'];
function accident(g, al, r, p, y) {
  const t = W.types[p.t], v = planeValue(p, t, g.m), x = rng(g), sev = x < 0.55 ? 'minor' : x < 0.85 ? 'hull' : 'fatal';
  const onboard = Math.round(seatsOf(p.cab) * 0.75), yi = yieldIdx(y);
  const cause = al.inv.maint <= 1 ? 'maint' : al.inv.staff <= 1 ? 'staff' : 'other';
  const ev = { kind: 'accident', id: 'a' + g.m, m: g.m, t: p.t, a: r.a, b: r.b, cause, al: al.id, name: al.name, sev, onboard };
  if (sev === 'minor') {
    p.cond = Math.max(0.2, p.cond - 0.25); p.fix = g.m + 3;
    detachPlaneById(g, al, p);
    ev.dmg = Math.round(v * 0.15);   // reparationen (självrisk och det försäkringen inte täcker)
  } else {
    detachPlaneById(g, al, p);
    al.fleet = al.fleet.filter((z) => z !== p);
    if (!p.lease) al.cash += v * 0.7;   // försäkringen (ett leasat plan ägs av leasingbolaget)
    (al.accY = al.accY || []).push(g.m);
    // skadestånd: per resenär ombord; ansvarsförsäkringen täcker 60 % vid dödsolycka
    ev.dmg = Math.round(sev === 'fatal' ? onboard * 900000 * yi * 0.4 : onboard * 6000 * yi);
    if (cause === 'maint') (al.ground = al.ground || {})[p.t] = 99999;   // flygförbud tills underhållet höjts
  }
  if (sev !== 'minor') (g.news = g.news || []).push({ m: g.m, kind: 'accident', id: al.id, name: al.name });
  if (al.id === g.me) { g.pending = [ev]; return; }
  al.rep -= sev === 'minor' ? 2 : sev === 'hull' ? 8 : 20;
  al.xcost = (al.xcost || 0) + ev.dmg + (sev === 'fatal' ? 1.5e6 * yi : 0);
}
function detachPlaneById(g, al, p) {
  if (!p.r) return;
  const r = al.routes.find((x) => x.id === p.r);
  if (r) r.planes = r.planes.filter((x) => x !== p.id);
  p.r = null;
}
// De tre valen för ett beslut: kostnad (USD) och ungefärlig effekt på ryktet. Orsaken spelar roll.
export function choices(g, al, d) {
  const y = yearOf(g.m), pax = d.pax || 100, fare = d.fare || refFare(800, y), yi = yieldIdx(y), own = d.cause !== 'weather', strict = y >= 2005;
  const crewM = (al.last && al.last.crew) || 1e5, rev = (al.last && al.last.rev) || 1e6;
  switch (d.kind) {
    case 'cancel': return {
      A: { cost: pax * fare * (own ? 1.4 : 1.2) * (d.friend ? 0.55 : 1), rep: own ? 2 : 1.5 },
      B: { cost: pax * 110 * yi + (own && strict ? pax * 250 * yi : 0), rep: own ? 1 : 1 },
      C: { cost: pax * 15 * yi + (own && strict ? pax * 400 * yi : 0), rep: (own ? -3 : -1) - (d.foe ? 1 : 0) } };
    case 'delay': return { A: { cost: fare * 60, rep: 1 }, B: { cost: pax * 25 * yi, rep: 0 }, C: { cost: 0, rep: own ? -2 : -1 } };
    case 'overbook': return { A: { cost: 15 * 300 * yi, rep: 0 }, B: { cost: 15 * 20 * yi, rep: 1 }, C: { cost: 15 * 150 * yi, rep: -2 } };
    case 'strike': return { A: { cost: crewM * 0.1 * 24, rep: 1 }, B: { cost: crewM * 0.7, rep: 0 }, C: { cost: 0, rep: -5 } };
    case 'typefault': { const n = Math.min(d.n || 1, 30); return { A: { cost: n * 50000 * yi, rep: 2 }, B: { cost: n * 20000 * yi, rep: 0 }, C: { cost: 0, rep: -2 } }; }
    case 'accident': {
      // gamla sparade olyckor saknar grad: räknas som förstört plan
      const sev = d.sev || 'hull', dmg = d.dmg || 0, fine = d.cause === 'other' || sev === 'minor' ? 0 : rev * 12 * (sev === 'fatal' ? 0.04 : 0.02);
      if (sev === 'minor') return { A: { cost: dmg + 0.3e6 * yi, rep: 0 }, B: { cost: dmg + 0.1e6 * yi, rep: -1 }, C: { cost: dmg, rep: -4 } };
      if (sev === 'fatal') return { A: { cost: dmg + 5e6 * yi + fine, rep: -16 }, B: { cost: dmg + 2e6 * yi + fine, rep: -24 }, C: { cost: dmg * 0.8 + 0.5e6 * yi + fine, rep: -34 } };
      return { A: { cost: dmg + 3e6 * yi + fine, rep: -6 }, B: { cost: dmg + 1.2e6 * yi + fine, rep: -10 }, C: { cost: dmg + 0.3e6 * yi + fine, rep: -16 } }; }
    case 'strand': return { A: { cost: pax * fare * 0.35, rep: 1, rel: 12 }, B: { cost: -pax * fare * 0.8, rep: 0, rel: 2, months: 1 }, C: { cost: pax * fare * 0.5 + 15000 * yi, rep: 1, rel: -15 } };
    case 'lend': { const p = al.fleet.find((x) => x.id === d.p), rent = p ? planeValue(p, W.types[p.t], g.m) * 0.011 : 0;
      return { A: { cost: -rent * 3, rep: 0, rel: 8, months: 3 }, B: { cost: -rent * 3 * 1.6, rep: 0, rel: 2, months: 3 }, C: { cost: 0, rep: 0, rel: -5 } }; }
    case 'recruit': return { A: { cost: crewM * 0.3, rep: 0, rel: -20 }, B: { cost: crewM * 0.12, rep: 0, rel: -8 }, C: { cost: 0, rep: 0, rel: 3 } };
    case 'share': { const m = hubCost(d.ap, y).month * 0.3; return { A: { cost: -m * 12, rep: 0, rel: 5, months: 12 }, B: { cost: -m * 6, rep: 0, rel: 10, months: 12 }, C: { cost: 0, rep: 0, rel: -3 } }; }
    case 'bidme': return { A: { cost: 0, rep: 0 }, B: { cost: 0, rep: 0, rel: -3 }, C: { cost: 0, rep: 0 } };
    case 'salary': case 'poach': case 'chiefq': case 'relief': return { A: { cost: 0, rep: 0 }, B: { cost: 0, rep: 0 }, C: { cost: 0, rep: 0 } };
    case 'complaint': { const p = (al.staff || []).find((x) => x.id === d.s); return { A: { cost: 0, rep: -1 }, B: { cost: 0, rep: 0 }, C: { cost: (p ? p.sal : 0) * 2, rep: 1 } }; }
    default: return { A: { cost: 0, rep: 0 }, B: { cost: 0, rep: 0 }, C: { cost: 0, rep: 0 } };
  }
}
function applyChoice(g, al, d, k, auto) {
  const c = choices(g, al, d)[k];
  if (c.cost < 0) (al.extra = al.extra || []).push({ amt: Math.round(-c.cost / (c.months || 1)), left: c.months || 1 });
  else al.xcost = (al.xcost || 0) + c.cost;
  const them = d.al && g.al[d.al];
  if (c.rel && them) addRel(g, them.id, c.rel);
  if (them && !them.dead) {
    if (d.kind === 'strand' && k === 'C') { them.rep = Math.max(0, them.rep - 2); for (const ap of [d.a, d.b]) if (ap) { const cid = W.airports[ap].city, v = al.loyal[cid] || [0, 0]; al.loyal[cid] = [v[0] + 3, v[1] + 4]; } }
    if (d.kind === 'lend' && k !== 'C') { const p = al.fleet.find((x) => x.id === d.p); if (p) { detachPlane(g, al, p); p.lent = g.m + 4; } them.cash += c.cost; }
    if (d.kind === 'recruit' && k !== 'C') { al.recruitF = k === 'A' ? 0.94 : 0.97; al.recruitM = 12; them.rep = Math.max(0, them.rep - (k === 'A' ? 4 : 2)); }
    if (d.kind === 'share' && k !== 'C') them.cash += c.cost;
  }
  al.rep = Math.max(0, Math.min(100, al.rep + c.rep));
  if (d.kind === 'strike') {
    if (k === 'A') { al.wageF = 1.1; al.wageM = 24; } else if (k === 'C') al.strike = 2;
  }
  if (d.kind === 'bidme') {
    // A: sälj, C: begär 20 % mer (ungefär varannan gång går de med på det, annars drar de sig ur)
    const amt = k === 'A' ? d.amt : k === 'C' && rng(g) < 0.45 ? Math.round(d.amt * 1.2) : 0;
    if (amt) { g.over = { m: g.m, why: 'sold', value: amt, by: them ? them.name : '' }; al.cash += amt; }
    else if (k === 'C' && them) addRel(g, them.id, -8);
    d.res = amt ? 'sold' : k === 'C' ? 'withdrew' : 'no';
  }
  if (d.kind === 'salary') {
    // A: alla får det de begär, B: halva höjningen, C: ingen höjning. Missnöjda kan sluta.
    let quit = 0;
    for (const [sid, ask] of d.list || []) {
      const p = (al.staff || []).find((x) => x.id === sid);
      if (!p) continue;
      const up = ask / p.sal - 1, young = ageOf(p, yearOf(g.m)) < 35;
      if (k === 'A') { p.sal = ask; p.mor = Math.min(100, p.mor + 6); }
      else if (k === 'B') { p.sal = Math.round((p.sal + ask) / 2); p.mor = Math.max(0, p.mor - 4); if (young && p.mor < 40 && rng(g) < 0.15) { staffLeave(g, al, p); quit++; } }
      else { p.mor = Math.max(0, p.mor - 12); if (up > 0.05 && p.mor < 50 && rng(g) < (young ? 0.25 : 0.12)) { staffLeave(g, al, p); quit++; } }
      p.rv = g.m;
    }
    d.res = quit;
  }
  if (d.kind === 'poach') {
    // A: matcha budet, B: släpp (chefen går till dem), C: möt halvvägs (ungefär varannan stannar)
    const p = (al.staff || []).find((x) => x.id === d.s);
    if (p) {
      if (k === 'A') { p.sal = d.amt; p.mor = Math.min(100, p.mor + 5); d.res = 'stay'; }
      else if (k === 'C' && rng(g) < 0.5) { p.sal = Math.round((p.sal + d.amt) / 2); p.mor = Math.max(0, p.mor - 5); d.res = 'stay'; }
      else {
        staffLeave(g, al, p); d.res = 'left';
        if (them && !them.dead) { them.staff = (them.staff || []).filter((x) => !(x.role === 'hub' && x.at === them.home)); them.staff.push({ ...p, role: 'hub', at: them.home, sal: d.amt, hm: g.m, cz: g.m, mor: 70 }); }
      }
    }
  }
  if (d.kind === 'chiefq') {
    // A: chefens förslag (självförtroendet växer), B: låta det vara, C: alternativet
    const p = (al.staff || []).find((x) => x.id === d.s), x = k === 'A' ? d.qa : k === 'C' ? d.qc : null;
    if (x) doAct(g, al, { r: d.r, ...x, lo: 0, hi: 1e9 });
    if (p) { p.cf = clampN((p.cf ?? 50) + (k === 'A' ? 6 : k === 'B' ? -2 : -1), 0, 100); if (k === 'A') p.mor = Math.min(100, p.mor + 3); }
  }
  if (d.kind === 'relief') {
    // en chef ber om avlastning: A ge avlastning (linjer tas bort, eller flyttas ner), B neka, C höj lönen 15 % och behåll allt
    const p = (al.staff || []).find((x) => x.id === d.s);
    if (p) {
      if (k === 'A') {
        if (p.role === 'line') { for (const rid of (p.xr || []).slice(1)) unassignRoute(g, al, p.id, rid); }
        else { const t = demoteTargets(g, al, p)[0]; if (t) { move(al, p, t, g); p.hm = g.m - 4; d.res = 'down'; } }
        p.mor = Math.min(100, p.mor + 12); p.sick = undefined; delete p.sick;
      } else if (k === 'B') { p.mor = Math.max(0, p.mor - 10); if (p.mor < 30 && rng(g) < 0.35) { staffLeave(g, al, p); d.res = 'quit'; } }
      else { p.sal = Math.round(p.sal * 1.15); p.mor = Math.min(100, p.mor + 5); }
    }
  }
  if (d.kind === 'complaint') {
    // A: stå bakom chefen (personalen missnöjd), B: varna chefen, C: utreda (kostar; ungefär varannan gång är det chefens fel)
    const p = (al.staff || []).find((x) => x.id === d.s);
    if (p) {
      if (k === 'A') p.mor = Math.min(100, p.mor + 8);
      else if (k === 'B') warnStaff(g, al, p.id);
      else if (rng(g) < 0.5) { warnStaff(g, al, p.id); d.res = 'fault'; } else { p.mor = Math.min(100, p.mor + 5); d.res = 'ok'; }
    }
  }
  if (d.kind === 'typefault') {
    if (k === 'A') (al.ground = al.ground || {})[d.t] = g.m + 1;
    if (k === 'C') { al.risk = { t: d.t, until: g.m + 12 }; if (rng(g) < 0.3) al.rep -= 6; }
  }
  (g.log = g.log || []).push({ m: d.m, kind: d.kind, cause: d.cause, k, auto: !!auto, cost: Math.round(c.cost) });
  if (g.log.length > 40) g.log.shift();
}
/* ---------- Relationer med andra bolag (docs/SPEC.md, Relationer med andra bolag) ---------- */
// Spelarens relation till varje bolag, −100 (fiender) till +100 (nära partner).
export const relOf = (g, id) => (((g.al[g.me] || {}).rel || {})[id] || 0);
export function addRel(g, id, v) {
  const P = g.al[g.me]; P.rel = P.rel || {};
  P.rel[id] = Math.max(-100, Math.min(100, (P.rel[id] || 0) + v));
}
const mkKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
// Varje månad: relationen sjunker sakta mot noll (svek glöms långsammare, aggressiva bolag glömmer senast);
// priskrig på gemensamma linjer (du säljer klart billigare eller kör kampanj) sänker den.
function relMonth(g, offers) {
  const P = g.al[g.me];
  if (!P || P.dead) return;
  const rel = P.rel || {};
  for (const id of Object.keys(rel)) {
    const a = g.al[id];
    if (!a || a.dead) { delete rel[id]; continue; }
    if (a.owner === g.me) { rel[id] = 100; continue; }
    rel[id] *= rel[id] > 0 ? 0.97 : a.persona === 'a' ? 0.994 : 0.987;
    if (Math.abs(rel[id]) < 0.5) delete rel[id];
  }
  const hit = new Set();
  for (const { list } of offers.values()) {
    const mine = list.find((x) => x.o.al === P);
    if (!mine) continue;
    for (const x of list) if (x.o.al !== P && x.o.al.ai && !hit.has(x.o.al.id) && (mine.o.promo > 0 || mine.o.price.E < x.o.price.E * 0.85)) hit.add(x.o.al.id);
  }
  for (const id of hit) addRel(g, id, -0.8);
  if (Object.keys(rel).length || P.rel) P.rel = rel;
}
// Ibland ber ett annat bolag om hjälp eller erbjuder ett utbyte: strandade resenärer på en gemensam linje,
// låna ett ledigt plan, hyra plats på ditt nav, eller (när de är i kris) möjligheten att värva deras personal.
function rivalAsk(g, y) {
  const P = g.al[g.me];
  if (!P || P.dead || (g.pending && g.pending.length) || g.m - (g.askM || 0) < 8 || rng(g) > 0.16) return;
  const live = Object.values(g.al).filter((a) => a.ai && !a.dead && !a.owner && a.last && a.routes.length);
  const reg = regionOf(W.airports[P.home].cc), near = live.filter((a) => regionOf(W.airports[a.home].cc) === reg);
  const opts = [];
  const mine = new Map(P.routes.filter((r) => r.st && r.st.pax > 0).map((r) => [mkKey(r.a, r.b), r]));
  for (const a of live) for (const z of a.routes) { const r = mine.get(mkKey(z.a, z.b)); if (r && z.st && z.st.pax > 0) { opts.push({ kind: 'strand', al: a.id, r: r.id, a: r.a, b: r.b, pax: Math.max(20, Math.round(z.st.pax / Math.max(1, z.freq * 8.69))), fare: r.p.E }); break; } }
  const idle = P.fleet.find((p) => !p.r && !(p.del > g.m) && !(p.lent > g.m));
  if (idle && near.length) opts.push({ kind: 'lend', al: near[Math.floor(rng(g) * near.length)].id, p: idle.id, t: idle.t });
  const crisis = near.filter((a) => a.cash < 0 && a.last.crew > 0);
  if (crisis.length) opts.push({ kind: 'recruit', al: crisis[Math.floor(rng(g) * crisis.length)].id });
  for (const h of hubsOf(P)) { if (W.airports[h].size < 2) continue; const a = live.find((x) => x.home !== h && x.routes.some((z) => z.a === h || z.b === h)); if (a) { opts.push({ kind: 'share', al: a.id, ap: h }); break; } }
  if (!opts.length) return;
  const kinds = [...new Set(opts.map((o) => o.kind))], kind = kinds[Math.floor(rng(g) * kinds.length)], some = opts.filter((o) => o.kind === kind);
  const d = some[Math.floor(rng(g) * some.length)];
  d.id = 'q' + g.m; d.m = g.m;
  g.askM = g.m;
  (g.pending = g.pending || []).push(d);
}
// Fiender riktar in sig på dina linjer från sin hemmabas; vänner startar inga priskrig mot dig.
function aiTarget(g, al, y) {
  if (relOf(g, al.id) > -40 || rng(g) > 0.3) return;
  const P = g.al[g.me];
  const r = P.routes.find((z) => (z.a === al.home || z.b === al.home) && z.st && z.st.profit > 0 && !al.routes.some((m) => mkKey(m.a, m.b) === mkKey(z.a, z.b)));
  if (!r) return;
  const other = r.a === al.home ? r.b : r.a, A = W.airports[al.home], B = W.airports[other], d = distKm(A, B);
  const t = bestType(d, A, B, y, 150);
  if (!t || al.cash < t.price * 0.3 + reserveOf(al) * 0.5) return;
  const res = buyNew(g, al, t, 1, 'std', al.cash > t.price * 1.3 ? 'cash' : 'loan');
  if (!Array.isArray(res)) return;
  const pr = suggestPrices(al.home, other, y);
  for (const c of ['E', 'B', 'F']) if (pr[c]) pr[c] = Math.round(pr[c] * 0.9);
  addRoute(g, al, al.home, other, [res[0].id], Math.max(1, Math.min(maxTrips(d, t, y), r.freq)), pr);
}
// Konkurrenterna utnyttjar spelarens passivitet: linjer där spelaren är full (resenärer får inte plats) eller tjänar
// mycket lockar andra bolag från sina nav. Lågpris- och aggressiva bolag går in oftast, lågprisbolagen under ditt pris.
function aiCompete(g, al, y, PP, skill) {
  const chance = ({ a: 0.45, l: 0.4, c: 0.15, p: 0.2 }[al.persona] || 0.2) * skill;
  if (rng(g) > chance || al.cash < reserveOf(al) * PP.risk + 1e6 || relOf(g, al.id) >= 40) return;
  const hs = new Set(hubsOf(al)), own = new Set(al.routes.map((r) => mkKey(r.a, r.b)));
  const best = g.al[g.me].routes.filter((r) => r.st && (hs.has(r.a) || hs.has(r.b)) && !own.has(mkKey(r.a, r.b)) && (r.st.load > 0.9 || r.st.profit > r.st.rev * 0.15))
    .sort((x, z) => z.st.pax - x.st.pax)[0];
  if (!best) return;
  const from = hs.has(best.a) ? best.a : best.b, other = from === best.a ? best.b : best.a, A = W.airports[from], B = W.airports[other], d = distKm(A, B);
  const idle = al.fleet.find((p) => !p.r && !(p.del > g.m) && flyOk(W.types[p.t], A, B, y));
  let p = idle;
  if (!p) {
    const t = bestType(d, A, B, y, 150);
    if (!t || al.cash < t.price * 0.3 + reserveOf(al) * 0.5) return;
    const res = buyNew(g, al, t, 1, 'std', al.cash > t.price * 1.3 ? 'cash' : 'loan');
    if (!Array.isArray(res)) return;
    p = res[0];
  }
  const pr = suggestPrices(from, other, y);
  if (al.persona === 'l' || al.persona === 'a') for (const c of ['E', 'B', 'F']) if (pr[c]) pr[c] = Math.round(Math.min(pr[c], (best.p[c] || pr[c]) * (al.persona === 'l' ? 0.88 : 0.97)));
  addRoute(g, al, from, other, [p.id], Math.max(1, Math.min(maxTrips(d, W.types[p.t], y), Math.ceil(best.freq / 2))), pr);
}
// Stora bolag bygger fler nav efter avregleringen, där underlaget är störst i världsdelen. Lågprisbolag öppnar baser
// (kalibrering 2026-12-22: de flög bara från hemmabasen; verkliga lågprisbolag har många baser).
function aiHub(g, al, y, skill) {
  const nh = (al.hubs || []).length, lcc = al.persona === 'l';
  if (al.fleet.length < (lcc ? 12 : 18) * (nh + 1) || nh >= (lcc ? 4 : 3) || !deregulated(W.airports[al.home].cc, y) || rng(g) > 0.06 * skill) return;
  const reg = regionOf(W.airports[al.home].cc);
  const list = W.apList.filter((a) => a.size >= 3 && a.id !== al.home && regionOf(a.cc) === reg && !hubBlock(g, al, a.id));
  let best = null, bestV = 0;
  for (let i = 0; i < Math.min(6, list.length); i++) {
    const a = list[Math.floor(rng(g) * list.length)], v = routeCandidates(g, al, a.id, 6).reduce((s2, c) => s2 + Math.max(0, c.gap), 0);
    if (v > bestV) { bestV = v; best = a; }
  }
  if (!best) return;
  const c = hubCost(best.id, y);
  if (al.cash < c.one * 2 + reserveOf(al)) return;
  openHub(g, al, best.id);
}
// En gång om året: bolag som tappar resenärer till spelaren på gemensamma linjer satsar mer på service och
// marknadsföring (lågprisbolag på marknadsföring); bolag med förlust skär ned.
function aiAdapt(g, al) {
  const P = g.al[g.me], keys = new Set(P.routes.filter((r) => r.st).map((r) => mkKey(r.a, r.b))), tgt = (PERSONA[al.persona] || PERSONA.c).target;
  const losing = al.routes.filter((r) => r.st && keys.has(mkKey(r.a, r.b)) && r.st.load < tgt - 0.08).length;
  const prof = yearProfit(al), y = yearOf(g.m), n = al.fleet.length;
  // bonusprogram: stora bolag startar program från 1981, nivåer från 1990, lågprisbolag senare
  if (y >= FFP_YEAR && !al.ffp && n >= (al.persona === 'l' ? 30 : 8) && (al.persona !== 'l' || y >= 2008) && rng(g) < 0.35) al.ffp = 1;
  else if (y >= 1990 && al.ffp === 1 && al.persona !== 'l' && n >= 20 && rng(g) < 0.3) al.ffp = 2;
  if (prof < 0 && al.cash < reserveOf(al)) { al.inv.service = Math.max(1, al.inv.service - 1); al.inv.marketing = Math.max(1, al.inv.marketing - 1); return; }
  if (losing >= 2 && prof > 0) {
    if (al.persona !== 'l') al.inv.service = Math.min(al.persona === 'p' ? 4 : 3, al.inv.service + 1);
    al.inv.marketing = Math.min(4, al.inv.marketing + 1);
  } else if (!losing && al.inv.marketing > 2 && rng(g) < 0.5) al.inv.marketing--;
}
// Spelaren väljer A, B eller C för det första beslutet.
export function resolve(g, k) {
  const al = g.al[g.me], d = (g.pending || [])[0];
  if (!d || !['A', 'B', 'C'].includes(k)) return false;
  applyChoice(g, al, d, k, false);
  g.pending.shift();
  return true;
}

/* ---------- Konkurrenternas beslut (samma regler som spelaren) ---------- */
const PERSONA = { c: { target: 0.76, cut: 0.97, raise: 1.03, risk: 0.6 }, a: { target: 0.82, cut: 0.95, raise: 1.03, risk: 1 }, p: { target: 0.72, cut: 0.98, raise: 1.04, risk: 0.7 }, l: { target: 0.88, cut: 0.95, raise: 1.02, risk: 1.1 } };
const DIFF_SKILL = { easy: 0.4, normal: 0.75, hard: 0.95, expert: 1.05 };
function aiMonth(g, al, y) {
  const P = PERSONA[al.persona] || PERSONA.c, skill = al.owner === g.me ? subSkill(g, al) : DIFF_SKILL[g.diff] || 0.8, mode = al.owner === g.me ? al.sm || 'bal' : null;
  // bolag utan linjer i ett år läggs ned (pengarna går till ägarna)
  if (!al.routes.length) { al.idleM = (al.idleM || 0) + 1; if (al.idleM >= 12) { bankrupt(g, al); g.news[g.news.length - 1].kind = 'closed'; return; } } else al.idleM = 0;
  const friend = relOf(g, al.id) >= 40, pk = friend ? new Set(g.al[g.me].routes.map((r) => mkKey(r.a, r.b))) : null;
  const band = (cc, d) => deregulated(cc, y) ? [al.persona === 'l' ? 0.45 : 0.6, 1.4] : [0.85, 1.25];
  // var tredje månad (förskjutet per bolag): växa, förnya flottan
  const tick = (g.m + hash(al.id)) % 3 === 0, pidx = pairIndex(g);   // linjerna per stadspar en gång per bolag (prestanda)
  // priser och turtäthet
  for (const r of al.routes.slice()) {
    if (!r.st) continue;
    const A = W.airports[r.a], B = W.airports[r.b], d = distKm(A, B), ref = refFare(d, y), [lo0, hi] = band(A.cc, d);
    const lo = friend && pk.has(mkKey(r.a, r.b)) ? Math.max(lo0, 0.85) : lo0;
    if (rng(g) > skill) continue;   // lägre svårighet: reagerar inte varje månad
    let f = 1;
    if (r.st.load > 0.93) f = P.raise; else if (r.st.load < P.target - 0.12) f = P.cut;
    // priskrig (2026-12-22): ju fler bolag på samma linje, desto lägre pris de dras mot (−4 % per konkurrent, högst −12 %), och snabbare
    const nc = deregulated(A.cc, y) ? Math.min(3, Math.max(0, (pidx.get(pairKey(r)) || []).length - 1)) : 0;
    const base = (al.persona === 'l' ? 0.7 : al.persona === 'p' ? 1.12 : 1) * (1 - 0.04 * nc);
    r.p.E = Math.round(Math.max(lo * ref, Math.min(hi * ref, r.p.E * f + (base * ref - r.p.E) * (nc >= 2 ? 0.04 : 0.02))));
    r.p.B = Math.round(r.p.E * classMult('B', d) * (al.persona === 'p' ? 1.05 : 1));
    r.p.F = Math.round(r.p.E * CLASS_MULT.F);
    r.p.W = Math.round(r.p.E * CLASS_MULT.W);
    const maxF = routeMaxFreq(g, al, r);
    // tillväxt (kalibrering 2026-12-22): lediga plan först, och två plan på en gång när linjen är mycket full och lönsam
    if (r.st.load > 0.9 && r.freq < Math.min(maxF, 70)) r.freq++;
    else if (r.st.load > 0.86 && r.freq >= maxF && r.freq < 70 && r.st.profit > 0 && rng(g) < 0.5 * skill) growRoute(g, al, r, y);
    else if (r.st.load < 0.45 && r.freq > 1) r.freq--;
    // ett plan för mycket på linjen (turerna klaras utan det): det blir ledigt och används till nya linjer (kalibrering 2026-12-22)
    if (tick && r.planes.length > 1 && r.st.load > 0.6) {   // bara friska linjer: i en kris (2020) ska flottan finnas kvar
      const ps = planesOn(al, r), q = ps[ps.length - 1];
      if (q && maxF - maxTrips(distKm(A, B), W.types[q.t], y) >= r.freq) detachPlane(g, al, q);
    }
    // lägg ned linjer som gått med förlust länge
    if (r.loss >= (mode === 'cash' ? 4 : al.persona === 'a' ? 9 : 6) && r.st.load < (mode === 'cash' ? 0.65 : 0.55) && !(r.a === al.home && al.routes.length < 3)) closeRoute(g, al, r.id);
  }
  // plan utan linje: sätt in dem på mest lönsamma linjen med full beläggning eller öppna ny
  const idle = al.fleet.filter((p) => !p.r && !(p.del > g.m));
  if (tick) {
    // förnya: plan äldre än 24 år ersätts
    for (const p of al.fleet.filter((p2) => !(p2.del > g.m) && (g.m - p2.built) / 12 > 24)) {
      if (rng(g) > 0.35 * skill) continue;
      const t0 = W.types[p.t];
      const r = p.r && al.routes.find((x) => x.id === p.r);
      const A = W.airports[r ? r.a : al.home], B = W.airports[r ? r.b : al.home];
      const t = r ? bestType(distKm(A, B), A, B, y, t0.seats) : null;
      if (!t) continue;
      const res = buyNew(g, al, t, 1, 'std', al.cash > t.price * 1.5 ? 'cash' : 'loan');
      if (Array.isArray(res)) { if (r) { res[0].r = r.id; r.planes.push(res[0].id); } sellPlane(g, al, p.id); }
    }
    // växa: öppna en ny linje där underlaget är stort och utbudet litet
    const reserve = reserveOf(al);
    // dotterbolag: Växa bygger ut med mindre buffert, Ta ut vinst bygger inte ut (bara lediga plan)
    const risk = mode === 'grow' ? Math.max(1, P.risk * 0.6) : P.risk;
    if (idle.length || (mode !== 'cash' && (al.cash > reserve * risk + 1e6))) expand(g, al, y, idle);
    aiTarget(g, al, y);
    aiCompete(g, al, y, P, skill);
    aiHub(g, al, y, skill);
  }
  if (monthOf(g.m) === (hash(al.id) % 12)) aiAdapt(g, al);
  // utdelning: kassa långt över reserven går till ägarna
  const extra = al.cash - reserveOf(al) * 6 - 5e7;
  if (extra > 0 && !mode) { al.cash -= extra * 0.05; if (al.stake > 0 && g.al[g.me]) g.al[g.me].cash += extra * 0.05 * al.stake; }   // utdelning; er ägarandel får sin del
  // plan som stått still länge säljs
  for (const p of idle) { p.idle = (p.idle || 0) + 1; if (p.idle > 6) sellPlane(g, al, p.id); }
}
// Ett plan till på en lönsam linje med full beläggning.
function growRoute(g, al, r, y) {
  const A = W.airports[r.a], B = W.airports[r.b], d = distKm(A, B);
  const cur = al.fleet.find((p) => p.r === r.id);
  const t = bestType(d, A, B, y, cur ? W.types[cur.t].seats : 150);
  const free = al.fleet.find((p) => !p.r && !(p.del > g.m) && flyOk(W.types[p.t], A, B, y));
  if (free) { free.r = r.id; free.idle = 0; r.planes.push(free.id); return; }
  if (!t || ['CCC', 'B'].includes(rating(g, al))) return;
  const pay = aiPay(al, t); if (!pay) return;
  const res = buyNew(g, al, t, 1, 'std', pay);
  if (!Array.isArray(res)) return;
  res[0].r = r.id; r.planes.push(res[0].id);
  if (r.st.load > 0.95 && r.st.profit > r.st.rev * 0.1 && aiMargin(al) > 0.05 && aiPay(al, t)) {   // mycket full och lönsam: ett plan till samma månad
    const r2 = buyNew(g, al, t, 1, 'std', aiPay(al, t));
    if (Array.isArray(r2)) { r2[0].r = r.id; r.planes.push(r2[0].id); }
  }
}
// Hur ett dator-bolag betalar ett nytt plan: kontant med god marginal, lån med kassa för insatsen, annars leasing.
const aiMargin = (al) => { const h = al.hist.slice(-12); let rv = 0, pf = 0; for (const x of h) { rv += x.rev; pf += x.profit; } return rv > 0 ? pf / rv : 0; };
const aiPay = (al, t) => {
  if (al.cash > t.price * 2 + reserveOf(al)) return 'cash';
  if (al.cash > t.price * 0.4 + reserveOf(al)) return 'loan';
  return null;   // dator-bolagen leasar inte: test 2026-12-22 gav överkapacitet och förluster i 1980-talets höga räntor
};
// Kassa bolaget vill ha kvar: tre månaders kostnader.
const reserveOf = (al) => 2e6 + (al.last ? (al.last.rev - al.last.ebitda) * 3 : 0);
function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
// Bästa nya linje från bolagets baser: underlag jämfört med platser som redan finns.
export function routeCandidates(g, al, fromAp, limit = 8) {
  const y = yearOf(g.m), A = W.airports[fromAp], out = [];
  const supply = supplyIndex(g), served = new Set();
  for (const r of al.routes) { if (r.a === fromAp) served.add(r.b); else if (r.b === fromAp) served.add(r.a); }
  for (const c of W.cityList) {
    if (c.id === A.city) continue;
    const b = mainAirport(c.id, y); if (!b) continue;
    if (served.has(b)) continue;
    const dd = demandYear(A.city, c.id, y) / 12;
    if (dd < 60) continue;
    const key = A.city < c.id ? A.city + '|' + c.id : c.id + '|' + A.city;
    const seats = supply.get(key) || 0;
    out.push({ city: c.id, ap: b, monthly: dd, seats, gap: dd * 1.1 - seats * 0.75 });
  }
  return out.sort((x, z) => z.gap - x.gap).slice(0, limit);
}
// Platser per månad per stadspar (alla bolag), förra månaden.
// Alla bolags linjer per stadspar (prestanda 2026-12-20: marketInfo gick igenom alla linjer vid varje anrop).
// Byggs om när månaden byts eller en linje läggs till eller tas bort (routesChanged).
// En enstaka linje (al, r, +1/−1) uppdaterar indexet direkt; utan linje byggs det om.
const pairKey = (r) => { const a = W.airports[r.a].city, b = W.airports[r.b].city; return a < b ? a + '|' + b : b + '|' + a; };
// Stängda flygplatser (buggrättning 2026-12-22: Atatürk stängde 2019 men linjen låg kvar med plan som aldrig flög):
// linjer, nav och hemmabas flyttar till stadens största öppna flygplats. Finns linjen redan där flyttar planen över till den;
// finns ingen öppen flygplats i staden läggs linjen ned och planen blir lediga.
function movedAirports(g, al, y, ev) {
  const to = (ap) => { const A = W.airports[ap]; return !A || apOpen(A, y) ? ap : mainAirport(A.city, y); };
  let changed = false;
  if (to(al.home) !== al.home && to(al.home)) {
    const n = to(al.home); if (ev) ev.push({ kind: 'apmove', o: al.home, n, m: g.m });
    for (const p of al.staff || []) if (p.at === al.home) p.at = n;   // vd:n och hemmanavets hubbchef följer med
    al.home = n; changed = true;
  }
  for (const h of al.hubs || []) { const n = to(h.ap); if (n && n !== h.ap) { if (ev) ev.push({ kind: 'apmove', o: h.ap, n, m: g.m }); for (const p of al.staff || []) if (p.at === h.ap) p.at = n; h.ap = n; changed = true; } }
  if (al.hubs) al.hubs = al.hubs.filter((h, i, l) => h.ap !== al.home && l.findIndex((x) => x.ap === h.ap) === i);
  for (const r of al.routes.slice()) {
    const a = to(r.a), b = to(r.b);
    if (a === r.a && b === r.b) continue;
    changed = true;
    const same = a && b && a !== b && al.routes.find((x) => x !== r && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
    if (!a || !b || a === b) {   // ingen öppen flygplats: linjen läggs ned, planen blir lediga
      for (const p of al.fleet) if (p.r === r.id) delete p.r;
      al.routes = al.routes.filter((x) => x !== r); continue;
    }
    if (same) {   // linjen finns redan från den nya flygplatsen: planen och turerna flyttar dit
      for (const p of al.fleet) if (p.r === r.id) { p.r = same.id; if (!same.planes.includes(p.id)) same.planes.push(p.id); }
      same.freq = Math.max(1, Math.min(same.freq + r.freq, routeMaxFreq(g, al, same) || same.freq + r.freq));
      for (const p of al.staff || []) if (p.at === r.id) p.at = same.id;
      al.routes = al.routes.filter((x) => x !== r); continue;
    }
    if (ev) ev.push({ kind: 'apmove', o: r.a !== a ? r.a : r.b, n: r.a !== a ? a : b, m: g.m });
    r.a = a; r.b = b;
  }
  if (changed) routesChanged(g);
  if (ev) { const seen = new Set(); for (let i = ev.length - 1; i >= 0; i--) if (ev[i].kind === 'apmove' && ev[i].m === g.m) { const k = ev[i].o + ev[i].n; if (seen.has(k)) ev.splice(i, 1); else seen.add(k); } }
}
function routesChanged(g, al, r, d) {
  const x = g._pairs;
  if (!x) return;
  if (!r || x.m !== g.m || x.v < 0) { x.v = -1; return; }
  const k = pairKey(r), l = x.map.get(k) || [];
  if (d > 0) { l.push({ al, r }); x.map.set(k, l); } else { const i = l.findIndex((z) => z.r === r); if (i < 0) { x.v = -1; return; } l.splice(i, 1); }
  x.v += d;
}
function pairIndex(g) {
  // alla ändringar av linjer går via routesChanged (som håller räkningen eller markerar v = −1): ingen räkning per anrop (prestanda 2026-12-22)
  if (g._pairs && g._pairs.m === g.m && g._pairs.v >= 0) return g._pairs.map;
  let n = 0; for (const al of Object.values(g.al)) n += al.routes.length;
  const map = new Map();
  for (const al of Object.values(g.al)) for (const r of al.routes) {
    const k = pairKey(r);
    let l = map.get(k); if (!l) map.set(k, (l = [])); l.push({ al, r });
  }
  Object.defineProperty(g, '_pairs', { value: { m: g.m, v: n, map }, enumerable: false, configurable: true, writable: true });
  return map;
}
export function supplyIndex(g) {
  if (g._sup && g._sup.m === g.m) return g._sup.map;
  const map = new Map();
  for (const al of Object.values(g.al)) for (const r of al.routes) {
    const a = W.airports[r.a].city, b = W.airports[r.b].city, k = a < b ? a + '|' + b : b + '|' + a;
    // förra månadens platser, eller kapaciteten för en ny linje
    let seats = r.st ? r.st.seats : 0;
    if (!r.st) { const ps = planesOn(al, r); if (ps.length) seats = r.freq * ps.reduce((s, p) => s + seatsOf(p.cab), 0) / ps.length * 4.345 * 2; }
    map.set(k, (map.get(k) || 0) + seats);
  }
  Object.defineProperty(g, '_sup', { value: { m: g.m, map }, enumerable: false, configurable: true, writable: true });
  return map;
}
function expand(g, al, y, idle) {
  // större bolag öppnar fler linjer per kvartal, från alla sina nav (kalibrering 2026-12-22: förut en linje per kvartal från ett nav)
  const hs = hubsOf(al), mg = aiMargin(al), want = mg > 0.04 ? Math.min(3, 1 + Math.floor(al.routes.length / 40)) : 1;
  let opened = 0;
  for (let k = 0; k < hs.length * 2 && opened < want; k++) {
    const from = hs[(k + Math.floor(rng(g) * hs.length)) % hs.length];
    if (expandFrom(g, al, y, idle, from)) opened++;
    if (!idle.length && al.cash < reserveOf(al) * 0.5 && rating(g, al) === 'CCC') break;
  }
}
function expandFrom(g, al, y, idle, from) {
  const cands = routeCandidates(g, al, from, 6);
  for (const c of cands) {
    if (c.gap < 120) break;
    const A = W.airports[from], B = W.airports[c.ap], d = distKm(A, B);
    let p = idle.find((x) => flyOk(W.types[x.t], A, B, y));
    if (!p) {
      const t = bestType(d, A, B, y, Math.min(300, c.gap / 30));
      if (!t || ['CCC', 'B'].includes(rating(g, al))) continue;
      const pay = aiPay(al, t); if (!pay) continue;
      const res = buyNew(g, al, t, 1, 'std', pay);
      if (!Array.isArray(res)) continue;
      p = res[0];
    } else idle.splice(idle.indexOf(p), 1);
    const t = W.types[p.t];
    const freq = Math.max(1, Math.min(maxTrips(d, t, y), Math.round(c.gap / 4.345 / 2 / seatsOf(p.cab) / 0.8)));
    addRoute(g, al, from, c.ap, [p.id], freq, suggestPrices(from, c.ap, y));
    return true;
  }
  return false;
}
// Nya bolag: en gång om året per världsdel där underlaget är stort och utbudet litet, oftare efter avregleringen.
const NAME_A = ['Aurora', 'Mistral', 'Sirocco', 'Zephyr', 'Boreal', 'Coral', 'Amber', 'Cobalt', 'Juniper', 'Saffron', 'Willow', 'Tundra', 'Lagoon', 'Monsoon', 'Heron', 'Ibis', 'Petrel', 'Kestrel', 'Solano', 'Polaris', 'Vega', 'Lyra', 'Sable', 'Topaz', 'Indigo', 'Cedar', 'Mira', 'Nimbus'];
const NAME_B = ['Air', 'Jet', 'Wings', 'Express', 'Aero', 'Fly', 'Skies', 'Connect'];
const COLORS = ['#c0392b', '#2471a3', '#1e8449', '#d68910', '#7d3c98', '#117a65', '#a04000', '#2e4053', '#b03a2e', '#5b2c6f', '#0e6655', '#9a7d0a'];
function entrants(g, y) {
  if (monthOf(g.m) !== 3) return;
  // Nya bolag startar oftare när branschen tjänar pengar och sällan när den går med förlust.
  let rev = 0, prof = 0;
  for (const al of Object.values(g.al)) if (al.last && !al.dead) { rev += al.last.rev; prof += al.last.profit; }
  const margin = rev ? prof / rev : 0, mood = margin > 0.06 ? 1 : margin > 0.03 ? 0.5 : margin > 0 ? 0.2 : 0.05;   // balans 2026-12-19: utan detta 90 bolag och ~0 % marginal efter 2005
  const regions = {};
  for (const c of W.cityList) (regions[regionOf(c.cc)] = regions[regionOf(c.cc)] || []).push(c);
  // regioner med få linjer mot antalet städer (användaren 2026-12-22: knappt konkurrens i Asien och Sydamerika) får fler nya bolag
  const lines = {}; let all = 0;
  for (const al of Object.values(g.al)) if (!al.dead && al.ai) for (const r of al.routes) { const k = regionOf(W.airports[r.a].cc); lines[k] = (lines[k] || 0) + 1; all++; }
  const avg = all / W.cityList.length;
  for (const [reg, cities] of Object.entries(regions)) {
    const free = y >= DEREG[reg], under = Math.max(1, Math.min(3, avg / Math.max(0.05, (lines[reg] || 0) / cities.length)));
    const p = (free ? 0.55 : 0.12) * (y >= 1995 && free ? 1.4 : 1) * mood * under;
    if (rng(g) > p) continue;
    // stad med mest outnyttjat underlag
    const sup = supplyIndex(g);
    let best = null, bestGap = 0;
    for (let i = 0; i < 12; i++) {
      const c = cities[Math.floor(rng(g) * cities.length)], ap = mainAirport(c.id, y);
      if (!ap) continue;
      let gap = 0;
      for (const o of cities) if (o !== c) { const k = c.id < o.id ? c.id + '|' + o.id : o.id + '|' + c.id; gap += Math.max(0, demandYear(c.id, o.id, y) / 12 - (sup.get(k) || 0) * 0.75); }
      if (gap > bestGap) { bestGap = gap; best = { c, ap }; }
    }
    if (!best || bestGap < 15000) continue;
    const live = Object.values(g.al).filter((a) => !a.dead).length;
    if (live > 90) continue;
    const name = NAME_A[Math.floor(rng(g) * NAME_A.length)] + ' ' + NAME_B[Math.floor(rng(g) * NAME_B.length)];
    if (Object.values(g.al).some((a) => a.name === name)) continue;
    const id = nid(g, 'n'), code = (name[0] + name.split(' ')[1][0] + 'XYZ'[Math.floor(rng(g) * 3)]).slice(0, 2);
    const persona = free && y >= 1990 ? 'l' : rng(g) < 0.5 ? 'a' : 'c';
    const al = blank({ id, name, code, color: COLORS[Math.floor(rng(g) * COLORS.length)], accent: '#ffffff', home: best.ap, persona, founded: y, logo: { sym: ['star', 'wave', 'bird', 'arrow', 'sun'][Math.floor(rng(g) * 5)], shape: 'circle' } });
    al.rep = 50; al.cash = 12e6 * (1 + (y - 1960) / 40) * (1 + (under - 1) * 0.75); al.aware[best.c.cc] = 0.15;   // där utbudet är litet: mer kapital att växa med
    g.al[id] = al;
    const n = 2 + Math.floor(rng(g) * 3);
    for (let i = 0; i < n; i++) {
      const cands = routeCandidates(g, al, al.home, 4);
      if (!cands.length) break;
      const c = cands[0], A = W.airports[al.home], B = W.airports[c.ap], d = distKm(A, B);
      const t = bestType(d, A, B, y, 150);
      if (!t) break;
      const used = usedMarket(g).find((u) => u.t === t.id);
      const pl = used ? buyUsed(g, al, used.id, 'loan') : buyNew(g, al, t, 1, persona === 'l' ? 'max' : 'std', 'loan');
      const plane = Array.isArray(pl) ? pl[0] : typeof pl === 'object' ? pl : null;
      if (!plane) break;
      if (plane.del > g.m) plane.del = g.m;
      const pr = suggestPrices(al.home, c.ap, y);
      if (persona === 'l') pr.E = Math.round(pr.E * 0.7);
      addRoute(g, al, al.home, c.ap, [plane.id], Math.max(1, Math.min(maxTrips(d, t, y), 7)), pr);
    }
    (g.news = g.news || []).push({ m: g.m, kind: 'new', id, name });
  }
}

/* ---------- Händelser för spelaren ---------- */
function monthEvents(g, me) {
  const ev = [];
  if (me.cash < 0) ev.push({ kind: 'cashLow' });
  // nya plantyper lanseras i januari det år de kommer ut
  if (monthOf(g.m + 1) === 0) for (const t of W.typeList) if (t.from === yearOf(g.m + 1)) ev.push({ kind: 'launch', t: t.id, m: g.m + 1 });
  for (const r of me.routes) if (r.loss === 3) ev.push({ kind: 'loss', a: r.a, b: r.b });
  for (const n of (g.news || []).filter((x) => x.m === g.m)) ev.push(n);
  for (const l of (g.log || []).filter((x) => x.m === g.m && x.auto)) ev.push({ kind: 'auto', d: l.kind, k: l.k, cost: l.cost });
  if (g.news && g.news.length > 60) g.news = g.news.slice(-60);
  return ev;
}

/* ---------- Råd från administrationen ----------
   Nivå Normal: ett råd ibland, Hög: varje månad, Högsta: upp till två och skarpare. Varje råd kan genomföras med ett tryck.
   g.advice = [{ id, kind, m, r?, al?, p?, n? }] (högst 4, gamla försvinner efter 3 månader). */
const ADV_CHANCE = [0, 0, 0.3, 0.7, 1];
export const ADV_MAX = 24;
const advMax = (me) => Math.min(ADV_MAX, 6 + Math.floor(me.routes.length / 25));
export function advise(g, me, y) {
  g.advice = (g.advice || []).filter((a) => g.m - a.m < 3 && !['renew', 'grow', 'spare'].includes(a.kind) && adviceValid(g, me, a));
  const lvl = me.inv.admin ?? 2, key = (a) => a.kind + (a.r || a.k || a.s || a.pl || a.ap || '');
  const have = new Set(g.advice.map(key));
  const c = [];
  const mo = monthOf(g.m);
  // hubbcheferna: råd om navets linjer och linjechefer
  for (const h of (me.staff || []).filter((p) => p.role === 'hub')) hubAdvice(g, me, h, y, c);
  allocAdvice(g, me, y, c);   // chefer som vill ha ett ledigt plan till sin linje
  stratAdvice(g, me, y, c);   // linjechefer som vill byta strategi
  useAdvice(g, me, y, c);     // hubbchefer med lediga plan
  crossHubAdvice(g, me, y, c);   // administrationen: plan mellan nav
  newHubAdvice(g, me, y, c);     // administrationen: nytt nav
  campAdvice(g, me, y, c);    // linjechefer som vill köra en kampanj
  rivalAdvice(g, me, y, c);   // linjechefer som möter ett större nätverksbolags byten
  saveAdvice(g, me, y, c);    // administrationen: bolaget går med förlust, cheferna ska spara
  // den administrativa chefen: en bra chef ser mer (fler råd), utan chef ser administrationen mindre
  const ac = admChief(me), acq = ac ? 0.6 + 0.6 * staffQ(g, me, ac) : 0.75;
  const adm = ADV_CHANCE[lvl] && rng(g) <= ADV_CHANCE[lvl] * acq;
  if (adm) adminStaffAdvice(g, me, y, c);
  weakAdvice(g, me, c);
  // satsningar: höja när något sjunker för mycket, sänka när det redan räcker (och kostar)
  const h6 = me.hist.length > 6 ? me.hist[me.hist.length - 7] : null, repDrop = h6 && h6.rep != null ? h6.rep - me.rep : 0;
  const ccs = [...new Set(me.routes.flatMap((r) => [W.airports[r.a].cc, W.airports[r.b].cc]))], aws = ccs.map((cc) => me.aware[cc] || 0);
  const awAvg = aws.length ? aws.reduce((s, v) => s + v, 0) / aws.length : 1, awMin = aws.length ? Math.min(...aws) : 0;
  const live = me.fleet.filter((p) => !(p.del > g.m)), cond = live.length ? live.reduce((s, p) => s + p.cond, 0) / live.length : 1;
  const age = live.length ? live.reduce((s, p) => s + (g.m - p.built) / 12, 0) / live.length : 0, inc = (me.incT || []).filter((z) => g.m - z.m < 6).length;
  const inv = (k, d, v, w) => { if (adm) c.push({ kind: 'inv', k, d, v: Math.round(v), w }); };
  if ((repDrop > 4 || me.rep < 42) && me.inv.service < 4) inv('service', 1, me.rep, 2.5);
  else if (me.inv.service >= 4 && me.rep >= 80 && yearProfit(me) < 0) inv('service', -1, me.rep, 1.5);
  if (ccs.length && awAvg < 0.3 && me.inv.marketing < 4) inv('marketing', 1, awAvg * 100, 2);
  else if (ccs.length && me.inv.marketing >= 3 && awMin > 0.75) inv('marketing', -1, awMin * 100, 1.5);
  if ((cond < 0.6 || inc >= 3) && me.inv.maint < 4) inv('maint', 1, cond * 100, 2.5);
  else if (me.inv.maint >= 4 && age < 6 && cond > 0.85) inv('maint', -1, cond * 100, 1);
  const dev = fuelNow(g) / fuelPrice(y + mo / 12) - 1;
  if (adm && !(me.hedge && me.hedge.until > g.m) && dev < -0.06) c.push({ kind: 'hedge', w: lvl >= 4 ? 3 : 1 });
  if (adm && y >= FFP_YEAR && !me.ffp && me.routes.length >= 8) {
    const big = Object.values(g.al).filter((a) => a.ai && !a.dead && a.last).sort((a, b) => b.last.pax - a.last.pax).slice(0, 10);
    if (big.filter((a) => a.ffp).length >= 5) c.push({ kind: 'ffp', w: 1 });
  }
  const fresh = c.filter((a) => !have.has(key(a)));
  if (!fresh.length) return mandate(g, me);
  fresh.sort((a, b) => b.w - a.w || rng(g) - 0.5);
  // fler förslag i ett stort bolag (optimering 2026-12-20): cheferna har fler linjer att bevaka
  // platserna turas om mellan slagen (det viktigaste av varje först), så att inte ett slag tränger undan resten
  const n = (lvl >= 4 ? 3 : 2) + Math.min(10, Math.floor(me.routes.length / 40)), by = new Map(), pick = [];
  // först de viktiga (vikt 3: plan, linjer, förlust), sedan resten, båda i tur och ordning mellan slagen
  for (const hi of [true, false]) {
    by.clear();
    for (const a of fresh) if ((a.w >= 3) === hi) { const l = by.get(a.kind); if (l) l.push(a); else by.set(a.kind, [a]); }
    const m = [...by.values()].reduce((t, l) => Math.max(t, l.length), 0);
    for (let i = 0; i < m && pick.length < n; i++) for (const l of by.values()) if (l[i] && pick.length < n) pick.push(l[i]);
  }
  for (const a of pick) { delete a.w; a.id = nid(g, 'a'); a.m = g.m; g.advice.push(a); }
  g.advice = g.advice.slice(-advMax(me));
  return mandate(g, me);
}
/* Mandat (användaren 2026-12-20): en hubbchef eller den administrativa chefen med "Gör själv" (p.md) genomför sina förslag
   direkt, inom bolagets gräns per månad (me.lim, CHIEF_LIM). Linjechefernas förslag går via deras hubbchef. Anställa och
   byta ut chefer, bonusprogram och bränslesäkring frågar alltid. Ger det som gjordes, för rapporten. */
export const CHIEF_LIM = [0, 1e6, 1e7, 1e8, 1e12];
// satsningarna (service, marknadsföring, underhåll, personal) styr bara du (användaren 2026-12-22): cheferna föreslår, gör aldrig själva
const NO_MANDATE = ['hire', 'replace', 'ffp', 'hedge', 'inv'];
let AUTO = false;   // sant när cheferna själva utför råd
export function adviceOwner(me, a) {
  const by = a.by && (me.staff || []).find((p) => p.id === a.by);
  if ((a.kind === 'more' || a.kind === 'sell') && admChief(me)) return admChief(me);   // flottan: administrationen köper och säljer
  if (!by) return admChief(me) || null;
  if (by.role !== 'line') return by;
  const r = me.routes.find((x) => x.id === by.at);
  return (r && hubChief(me, routeHub(me, r))) || null;
}
export function adviceCost(g, me, a) {
  if (a.kind === 'save') return (a.amt || 0) * 3;   // avgångsvederlag för linjecheferna
  const r = a.r && me.routes.find((x) => x.id === a.r);
  if (a.kind === 'camp' && a.c === 'aware') return a.p || 0;
  if (a.kind === 'hub') return a.amt || 0;
  if (a.kind === 'rival') return a.c === 'service' || a.c === 'conn' ? (a.amt || 0) * 3 : 0;
  if (a.kind === 'low' && a.c === 'aware' && a.cc) return campaignCost(g, a.cc, 3);
  if (a.kind === 'more' && r) { const t = a.t || moreTypes(g, me, r)[0]; return t ? leaseFee(W.types[t], 1, yearOf(g.m)) * 3 : 0; }   // leasas: hyran, räknat på ett kvartal
  if (a.kind === 'pay') { const p = (me.staff || []).find((x) => x.id === a.s); return p ? Math.max(0, a.amt - p.sal) : 0; }
  if (a.kind === 'inv' && a.d > 0) return Math.max(0, (invCost(me, a.k, Math.min(4, me.inv[a.k] + 1)) || 0) - (invCost(me, a.k, me.inv[a.k]) || 0));
  return 0;
}
function mandate(g, me) {
  syncHubCfg(me);
  const lim = CHIEF_LIM[me.lim ?? 1] ?? 1e6;
  let spent = 0;
  const did = [], per = new Map();
  for (const a of (g.advice || []).slice()) {
    if (NO_MANDATE.includes(a.kind) && !(a.kind === 'inv' && me.invAdm)) continue;   // satsningar bara om du lämnat dem till administrationen
    const o = adviceOwner(me, a);
    if (!o || !o.md || sickNow(g, o)) continue;
    const cost = adviceCost(g, me, a), own = per.get(o.id) || 0;
    if (spent + cost > lim || own + cost > lim * TIER_MANDATE[tierOf(o)] || (cost > 0 && me.cash - cost < 0)) continue;   // nivån styr hur mycket chefen själv får använda
    const pick = a.kind === 'more' && a.r ? a.t || moreTypes(g, me, me.routes.find((x) => x.id === a.r))[0] : undefined;
    AUTO = !me.invAdm; const okA = applyAdvice(g, a.id, pick); AUTO = false;
    if (okA === false) continue;
    spent += cost; per.set(o.id, own + cost); did.push(a.kind);
  }
  return did.length ? { kind: 'did', n: did.length, cost: Math.round(spent), k: did.reduce((t, x) => ((t[x] = (t[x] || 0) + 1), t), {}), m: g.m } : null;
}
function adviceValid(g, me, a) {
  if (me.cs && (a.kind === 'strat' || (a.kind === 'camp' && a.c === 'promo' && me.cs !== 'agg') || (a.kind === 'rival' && ['promo', 'price'].includes(a.c) && me.cs !== 'agg') || (a.kind === 'raise' && me.cs !== 'prof'))) return false;   // bolagets strategi gäller
  if (a.r && !me.routes.some((r) => r.id === a.r)) return false;
  if (a.al && (!g.al[a.al] || g.al[a.al].dead)) return false;
  const st = me.staff || [];
  if ((a.s && !st.some((p) => p.id === a.s)) || (a.by && !st.some((p) => p.id === a.by))) return false;
  if (a.ap && a.kind !== 'hub' && !hubsOf(me).includes(a.ap)) return false;
  if (a.kind === 'hire' && (a.role === 'hub' ? hubChief(me, a.ap) : lineChief(me, a.r))) return false;
  if (a.pl && !me.fleet.some((p) => p.id === a.pl)) return false;
  if (a.kind === 'shift' && a.b) { const r = me.routes.find((x) => x.id === a.r), hub = r && routeHub(me, r); if (me.routes.some((x) => (x.a === hub && x.b === a.b) || (x.b === hub && x.a === a.b))) return false; }
  if (a.kind === 'more' && me.fleet.some((p) => p.for === a.r)) return false;
  if (a.kind === 'shift' && a.pl && !a.to && !me.fleet.some((p) => p.id === a.pl && p.r === a.r)) return false;
  if (a.kind === 'shift' && a.to && (!me.routes.some((r) => r.id === a.to) || !me.fleet.some((p) => p.id === a.pl && p.r === a.r))) return false;
  if (a.kind === 'use') { const p = me.fleet.find((x) => x.id === a.pl); if (!p || p.r || (p.lent > g.m) || !flyOk(W.types[p.t], W.airports[a.ap], W.airports[a.b], yearOf(g.m)) || me.routes.some((x) => (x.a === a.ap && x.b === a.b) || (x.b === a.ap && x.a === a.b))) return false; }
  if (a.kind === 'hub' && hubBlock(g, me, a.ap)) return false;
  if (a.kind === 'sell' && !me.fleet.some((p) => p.id === a.pl && (p.r || null) === (a.r || null))) return false;
  if (a.kind === 'camp') { const r = me.routes.find((x) => x.id === a.r); if (!r || (r.promo && r.promo.until > g.m) || (a.c === 'aware' && me.camp && me.camp[a.cc] > g.m)) return false; }
  if (a.kind === 'rival') { const r = me.routes.find((x) => x.id === a.r); if (!r || (a.c === 'promo' && r.promo && r.promo.until > g.m) || (a.c === 'service' && (me.inv.service ?? 2) >= 4) || (a.c === 'conn' && me.cw === 1 && me.cb === 1)) return false; }
  if (a.kind === 'raise') { const r = me.routes.find((x) => x.id === a.r); if (r && canGrow(g, me, r)) return false; }   // linjen kan växa i stället (fler plan före högre pris)
  if (a.kind === 'alloc' && !allocOk(g, me, me.fleet.find((p) => p.id === a.pl), me.routes.find((r) => r.id === a.r))) return false;
  return true;
}
// Tre ersättare för en chef (användaren 2026-12-22): lite, mellan och mycket erfarenhet – yngst och billigast till äldst och dyrast.
export function replaceChoices(g, me, p) {
  const cs = candidates(g, me, p.role, p.at).slice().sort((a, b) => a.sk - b.sk || b.by - a.by);
  return cs.length >= 3 ? [cs[0], cs[Math.floor(cs.length / 2)], cs[cs.length - 1]] : cs;
}
export function replaceChief(g, me, p, pick) {
  const ch = replaceChoices(g, me, p), c = { lo: ch[0], mid: ch[1], hi: ch[2] }[pick] || bestCandidate(g, me, p.role, p.at);
  if (!c) return null;
  const xr = p.xr, np = hireStaff(g, me, { ...c, at: p.at }, null);
  if (np) { for (const k of ['ah', 'lead', 'hs', 'sp', 'lc']) if (p[k] != null) np[k] = p[k]; if (xr) np.xr = xr; }
  return np;
}
export function applyAdvice(g, id, pick) {
  const me = g.al[g.me], a = (g.advice || []).find((x) => x.id === id);
  if (!a) return false;
  const r = a.r && me.routes.find((x) => x.id === a.r), d = r ? distKm(W.airports[r.a], W.airports[r.b]) : 0;
  if (a.kind === 'match' && r) { r.p.E = Math.round(a.p * 0.98); r.p.W = Math.round(r.p.E * CLASS_MULT.W); r.p.B = Math.round(r.p.E * classMult('B', d)); r.p.F = Math.round(r.p.E * CLASS_MULT.F); if (!AUTO) me.inv.service = Math.max(me.inv.service, a.n); }
  else if (a.kind === 'raise' && r && lineChief(me, r.id)) { r.pu = Math.min(40, (r.pu || 0) + 10); for (const c of CLS) { if (r.p[c]) r.p[c] = Math.round(r.p[c] * 1.1); } }   // linjechefen håller 10 % över strategin tills planen inte är fulla
  else if (a.kind === 'raise' && r) for (const c of CLS) { if (r.p[c]) r.p[c] = Math.round(r.p[c] * 1.08); }
  else if (a.kind === 'use') {   // hubbchefen öppnar linjen med det lediga planet
    if (!adviceValid(g, me, a)) return false;
    const nr = addRoute(g, me, a.ap, a.b, [a.pl], a.f || 1, suggestPrices(a.ap, a.b, yearOf(g.m)));
    if (!nr) return false;
  }
  else if (a.kind === 'sell') { const p = me.fleet.find((x) => x.id === a.pl); if (!p || (p.r || null) !== (a.r || null)) return false; sellPlane(g, me, p.id); }
  else if (a.kind === 'hub') { if (openHub(g, me, a.ap)) return false; }
  else if (a.kind === 'idea') {   // hubbchefens nya linje: planen och linjechefen i samma beslut
    const h = hubChief(me, a.ap); if (!h || me.routes.some((x) => mkKey(x.a, x.b) === mkKey(a.ap, a.b))) return false;
    const x = routeIdeas(g, me, h, 6).find((i) => i.b === a.b); if (!x) return false;
    if (!launchIdeas(g, me, h, [x], 'lease', true).n) return false;
  }
  else if (a.kind === 'camp' && r) {
    if (a.c === 'aware') { if (!a.cc || !campaign(g, me, 'ad', a.cc, 0, CAMP_MO)) return false; }
    else campaign(g, me, 'promo', r.id, CAMP_PCT, CAMP_MO);
  }
  else if (a.kind === 'rival' && r) {   // motdrag mot ett nätverksbolag
    if (a.c === 'promo') { if (r.promo && r.promo.until > g.m) return false; campaign(g, me, 'promo', r.id, CAMP_PCT, CAMP_MO); }
    else if (a.c === 'price') {
      const rv = marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== me.id && x.al.owner !== me.id && x.r.st);
      const cur = r.cr ?? Math.round(((STRAT_K[r.mgr] ?? 1) - 1) * 100), nx = CR_STEPS.filter((v) => v < cur).pop();
      if (rv.length && lineChief(me, r.id) && nx != null) { r.cr = nx; const avgP = rv.reduce((t, x) => t + x.r.p.E, 0) / rv.length, f = avgP * (1 + nx / 100) / r.p.E; for (const k of CLS) if (r.p[k]) r.p[k] = Math.round(r.p[k] * f); }
      else for (const k of CLS) if (r.p[k]) r.p[k] = Math.round(r.p[k] * 0.92);
    }
    else if (a.c === 'service') { if (AUTO || (me.inv.service ?? 2) >= 4) return false; me.inv.service = (me.inv.service ?? 2) + 1; }
    else if (a.c === 'conn') { if (me.cb === 1) me.cw = 1; else me.cb = 1; }
  }
  else if (a.kind === 'cut' && r) r.freq = Math.max(1, Math.round(r.freq * 0.7));
  else if (a.kind === 'low' && r) {
    // åtgärd efter den främsta orsaken till låg beläggning
    if (a.c === 'price') { for (const c of CLS) if (r.p[c]) r.p[c] = Math.round(r.p[c] * 0.92); }
    else if (a.c === 'freq') r.freq = Math.min(routeMaxFreq(g, me, r), r.freq + 2);
    else if (a.c === 'aware' && a.cc) { if (!campaign(g, me, 'ad', a.cc, 0, 3)) return false; }
    else if (a.c === 'rep' || a.c === 'service') { if (AUTO) return false; me.inv.service = Math.min(4, me.inv.service + 1); }
    else if (a.c === 'season' && (W.cities[W.airports[r.a].city].summer || W.cities[W.airports[r.b].city].summer)) r.sea = SEASONS.summer.slice();
    else r.freq = bestFreq(g, me, r);
  }
  else if (a.kind === 'season' && r) r.sea = SEASONS.summer.slice();
  else if (a.kind === 'strat' && r && MGR.includes(a.v)) { r.mgr = a.v; r.ms = 1; }   // ditt ja gäller som ditt eget val
  else if (a.kind === 'hedge') hedgeFuel(g, me, 12);
  else if (a.kind === 'inv' && me.inv[a.k] != null) me.inv[a.k] = Math.max(0, Math.min(4, me.inv[a.k] + a.d));
  else if (a.kind === 'ffp') setFfp(g, me, 1);
  else if (a.kind === 'hire') { const at = a.role === 'hub' ? a.ap : a.r; hireStaff(g, me, bestCandidate(g, me, a.role, at), 'bal'); }
  else if (a.kind === 'replace') {
    const p = me.staff.find((x) => x.id === a.s);
    if (p) replaceChief(g, me, p, pick);   // den nya tar över order och linjer; pick: lo, mid eller hi (tre val, användaren 2026-12-22)
  }
  else if (a.kind === 'save') applySave(g, me, a.v === 'prof' ? 'prof' : 'bal');
  else if (a.kind === 'calm') { for (const h of (me.staff || []).filter((x) => x.role === 'hub' && x.sv)) { delete h.hs; delete h.sv; } }   // hubbcheferna väljer per linje igen
  else if (a.kind === 'more') {   // godkänt: planet leasas direkt (användaren 2026-12-20); går leasing inte (kreditbetyg CCC) köps det som förut
    if (!r) return false;
    const tid = pick || a.t || moreTypes(g, me, r)[0], t = tid && W.types[tid];
    const res = t && flyOk(t, W.airports[r.a], W.airports[r.b], yearOf(g.m)) && typeAvail(t, yearOf(g.m)) ? orderFor(g, me, r, t, 1, autoCabin(t), 'lease') : 'notavail';
    if (!Array.isArray(res) && typeof orderMore(g, me, r, pick) === 'string') return false;
  }
  else if (a.kind === 'alloc') { const p = me.fleet.find((x) => x.id === a.pl); if (!r || !p || !allocOk(g, me, p, r)) return false; allocPlane(g, me, p, r); }
  else if (a.kind === 'close' && r) closeRoute(g, me, r.id);
  else if (a.kind === 'shift') { if (!doShift(g, me, a, pick === 'comp' || pick === 'shift' ? pick : a.rec)) return false; }
  else if (a.kind === 'pay') { const p = me.staff.find((x) => x.id === a.s); if (p) { p.sal = a.amt; p.mor = Math.min(100, p.mor + 10); p.rv = g.m; } }
  g.advice = g.advice.filter((x) => x.id !== id);
  return true;
}
/* ---------- Chefer (0.2.17, användaren 2026-12-19): administrationen → hubbchef per nav → linjechef per linje ----------
   Administrationen (bolagets ledning) har koll på flottan, rykte, marknadsföring och hubbcheferna. Hubbchefen sköter navets linjer:
   bevakar linjer utan linjechef, ger råd per linje, föreslår att anställa eller byta linjechefer och rapporterar hur de presterar.
   Linjechefen driver en linje efter en strategi. Alla är människor: ålder, kompetens (1–5), lön, humör, startsträcka och bekvämlighet. */
export const MGR = ['bal', 'agg', 'prof'];
export const STRAT_K = { agg: 0.9, bal: 1, prof: 1.1 };   // priset mot konkurrenternas snitt i varje klass
// Hårdhet i tillsynen: varningar innan chefen ersätts, månader mellan varningar, hur ofta det märks.
export const HARD = { m: { w: 3, gap: 9, p: 0.6 }, n: { w: 2, gap: 6, p: 0.8 }, h: { w: 1, gap: 3, p: 1 } };   // linjechefens strategi: balans (80 %), aggressiv (under konkurrenterna), vinst (fullt och dyrare)
const hashStr = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
const r1 = (v) => Math.round(v * 10) / 10;
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
export const ageOf = (p, y) => y - p.by;
export const hubChief = (al, ap) => (al.staff || []).find((p) => p.role === 'hub' && p.at === ap);
export const admChief = (al) => (al.staff || []).find((p) => p.role === 'adm');   // administrativ chef (en per bolag, vid huvudkontoret)
export const lineChief = (al, rid) => (al.staff || []).find((p) => p.role === 'line' && (p.at === rid || (p.xr && p.xr.includes(rid))));
// Linjerna en linjechef har: den första (p.at) och fler som hubbchefen eller du lagt på hen (p.xr).
export const routesOf = (p) => (p.role === 'line' ? [p.at, ...(p.xr || [])] : []);
export const sickNow = (g, p) => p.sick != null && p.sick > g.m;
export function routeHub(al, r) { const hs = hubsOf(al); return hs.includes(r.a) ? r.a : hs.includes(r.b) ? r.b : al.home; }
export const mgrOn = (al, r) => !!lineChief(al, r.id);
export const staffCost = (al) => (al.staff || []).reduce((s, p) => s + p.sal, 0);
// Marknadslön per månad: roll, kompetens, landets välstånd och prisnivån det året.
export function marketPay(role, sk, cc, y) {
  const w = 0.55 + 0.45 * Math.min(1.5, countryWealth(cc, y) / 40);
  return Math.round((role === 'adm' ? 55000 : role === 'hub' ? 40000 : 15000) * (0.5 + 0.17 * sk) * yieldIdx(y) * w);
}
/* Chefernas nivåer (användaren 2026-12-20): lönen följer kompetensen, och varje nivå har ett resultatmål som chefen arbetar mot.
   Junior (billig, kompetens under 2,5), Erfaren (mellan) och Senior (dyr, minst 3,75). Linjechef: beläggning på sina linjer.
   Hubbchef: andel av navets linjer som går med vinst. Administrativ chef: bolagets marginal (12 månader). En chef som växer i jobbet
   får en löneökning när hen når nästa nivå (DEV_PAY av marknadslönen), och blir därför billigare än att anställa en senior direkt. */
export const TIER_SK = [2.5, 3.75], TIER_NAME = ['Junior', 'Erfaren', 'Senior'];
export const TARGETS = { line: [0.65, 0.75, 0.85], hub: [0.6, 0.75, 0.9], adm: [0.02, 0.05, 0.08] };
export const DEV_PAY = 0.92;
export const tierOf = (p) => (p.sk >= TIER_SK[1] ? 2 : p.sk >= TIER_SK[0] ? 1 : 0);
export const targetOf = (p) => (TARGETS[p.role] || TARGETS.line)[tierOf(p)];
// Mandat per nivå: hur stor del av bolagets gräns per månad (me.lim) chefen själv får använda med "Gör själv".
export const TIER_MANDATE = [0.25, 0.6, 1];
// Utfallet mot målet förra månaden (null utan underlag).
export function chiefResult(g, al, p) {
  if (p.role === 'adm') { const h = al.hist.slice(-12), rev = h.reduce((t, x) => t + x.rev, 0); return h.length >= 3 && rev > 0 ? h.reduce((t, x) => t + x.profit, 0) / rev : null; }
  const k = chiefKpi(g, al, p);
  return k.n ? (p.role === 'hub' ? k.win : k.load) : null;
}
function pickName(s, cc, f) {
  const N = globalThis.AB_NAMES, grp = N && N.groups[N.cc[cc] || 'en'];
  if (!grp) return f ? 'Anna Berg' : 'Erik Berg';
  const firsts = (f ? grp.f : grp.m).split(','), a = firsts[Math.floor(rng(s) * firsts.length)];
  if (!grp.s) return a;
  const sur = grp.s.split(',').filter((x) => !(f ? /sson$/ : /dóttir$/).test(x));
  return a + ' ' + sur[Math.floor(rng(s) * sur.length)];
}
// Hur bra chefen är just nu (0–1): kompetens × startsträcka (rampMonths) × humör.
// Linjechefen blir bättre med en bra hubbchef och sämre utan någon.
export function comfortOf() { return 0; }   // bekvämlighet borttagen 2026-12-19 (användaren); finns kvar så att äldre anrop fungerar
// Startsträcka: månader att komma in i rollen, längre ju mindre erfaren (kompetens 5: 3 mån, 3: 8 mån, 1: 13 mån).
export const retireAge = (p) => 63 + (Math.abs(hashStr(p.id + 'ret')) % 5);   // 63–67
export const retireMonth = (p) => Math.abs(hashStr(p.id + 'rm')) % 12;   // pensionsmånaden, så att inte alla går samma december
export const rampMonths = (p) => Math.round(3 + (5 - p.sk) * 2.5);
export function staffQ(g, al, p) {
  const t = g.m - p.hm, T = rampMonths(p), ramp = t < T ? 0.5 + 0.5 * t / T : 1;
  let q = (p.sk / 5) * ramp * (1 - comfortOf(g, p)) * (0.8 + 0.4 * p.mor / 100) * (0.9 + 0.2 * (p.cf ?? 50) / 100);
  if (p.role === 'line') { const r = al.routes.find((x) => x.id === p.at), h = r && hubChief(al, routeHub(al, r)); q *= h ? 0.9 + 0.2 * staffQ(g, al, h) : 0.85; }
  if (sickNow(g, p)) q *= 0.1;   // sjukskriven: nästan ingenting blir gjort
  return clampN(q, 0.05, 1);
}
// Linjechefens arbetsbörda (användaren 2026-12-19): en linje med konkurrenter kräver bevakning (priser, turer), en linje utan konkurrens nästan ingen.
// Vikt per linje: 0,3 utan konkurrens, 1 med en konkurrent, upp till 1,5 med många. Över 2 hinner chefen inte med alla linjer varje månad.
// Säsong (användaren 2026-12-19): en pausad linje kräver nästan inget, en linje i lågsäsong (under 85 % av årssnittet) 60 %.
export function routeWork(g, al, r) {
  const mo = monthOf(g.m);
  if (offSeason(r, mo)) return 0.05;
  const info = marketInfo(g, r.a, r.b), n = info.rivals.filter((x) => x.al.id !== al.id && x.al.owner !== al.id).length;
  const avg = info.season.reduce((s, x) => s + x, 0) / 12, low = info.season[mo] < avg * 0.85 ? 0.6 : 1;
  return (n ? Math.min(1.5, 0.75 + 0.25 * n) : 0.3) * low;
}
export function lineWork(g, al, p) {
  return routesOf(p).reduce((t, id) => { const r = al.routes.find((x) => x.id === id); return t + (r ? routeWork(g, al, r) : 0); }, 0);
}
// Andel av linjerna chefen hinner gå igenom en månad.
export const lineReach = (w) => Math.min(1, 2 / Math.max(w, 0.01));
// Läget i ord: ny i jobbet, toppen, bra, svag, bekväm, missnöjd.
export function staffState(g, al, p) {
  if (g.m - p.hm < rampMonths(p)) return 'new';
  if (p.mor < 30) return 'unhappy';
  if (comfortOf(g, p) > 0.1) return 'comfy';
  const q = staffQ(g, al, p);
  // resultatet mot målet (användaren 2026-12-20): når chefen sin nivås mål är hen minst bra, långt under målet är hen svag
  if (g.m - p.hm >= rampMonths(p) + 3) {
    const res = chiefResult(g, al, p), tg = targetOf(p), gap = p.role === 'adm' ? 0.03 : 0.08;
    if (res != null && res >= tg + (p.role === 'adm' ? 0.02 : 0.08)) return 'top';   // klart över målet
    if (res != null && res >= tg) return q > 0.62 ? 'top' : 'good';
    if (res != null && res < tg - gap) return 'weak';
  }
  return q > 0.62 ? 'top' : q > 0.45 ? 'good' : 'weak';
}
// Chefens mätvärden förra månaden: linjerna hen ansvarar för (linjechef: sina, hubbchef: navets, administrativ chef: alla).
export function chiefKpi(g, al, p, thr = 0.75) {   // thr: gränsen för ge75 (linjechefen: sitt mål)
  const rs = (p.role === 'line' ? routesOf(p).map((id) => al.routes.find((r) => r.id === id)) : p.role === 'hub' ? al.routes.filter((r) => routeHub(al, r) === p.at) : al.routes)
    .filter((r) => r && r.st && r.st.m >= g.m - 1);
  const n = rs.length;
  return { n, load: n ? rs.reduce((t, r) => t + r.st.load, 0) / n : 0, ge75: n ? rs.filter((r) => r.st.load >= thr).length / n : 0, win: n ? rs.filter((r) => r.st.profit > 0).length / n : 0, profit: rs.reduce((t, r) => t + r.st.profit, 0) };
}
// Fem kandidater (samma under en månad): en i varje åldersgrupp, namn efter linjens eller navets länder, kvinnor och män.
export function candidates(g, al, role, at) {
  const y = yearOf(g.m), s = { rs: (g.seed ^ Math.imul(g.m + 7, 2654435761) ^ hashStr(al.id + role + at)) | 0 };
  let ccs;
  if (role === 'adm') ccs = [W.airports[al.home].cc];
  else if (role === 'hub') ccs = [W.airports[at].cc, W.airports[at].cc, W.airports[at].cc, W.airports[al.home].cc];
  else { const r = al.routes.find((x) => x.id === at), ab = typeof at === 'string' && at.includes('>') ? at.split('>').map((k) => W.airports[k]).filter(Boolean) : []; ccs = r ? [W.airports[r.a].cc, W.airports[r.b].cc] : ab.length === 2 ? ab.map((a) => a.cc) : [W.airports[al.home].cc]; }
  const buckets = [[26, 6], [32, 8], [40, 8], [48, 8], [56, 7]].sort(() => rng(s) - 0.5);
  return buckets.map(([a0, n], i) => {
    const age = a0 + Math.floor(rng(s) * n), cc = ccs[Math.floor(rng(s) * ccs.length)], f = rng(s) < 0.5;
    const sk = clampN(1 + ((age - 26) / 36) * 2.6 + (rng(s) - 0.5) * 1.8, 1, 5);
    const pot = clampN(sk + (age < 35 ? 0.8 + rng(s) * 1.4 : age < 45 ? rng(s) * 0.8 : 0), sk, 5);
    const pay = marketPay(role, sk, cc, y) * (age < 32 ? 0.82 : age < 40 ? 0.95 : age < 50 ? 1.05 : 1.12) * (0.9 + rng(s) * 0.22);
    return { id: 'c' + i, n: pickName(s, cc, f), f: f ? 1 : 0, cc, by: y - age, sk: r1(sk), pot: r1(pot), sal: Math.round(pay), dr: Math.round((0.6 + rng(s) * 0.8) * 100) / 100, role, at };
  });
}
// Anställa: rekryteringen kostar en månadslön; en tidigare chef på samma plats får gå (avgångsvederlag).
export function hireStaff(g, al, c, strat, own = false) {
  if (c.role === 'adm' ? c.at !== al.home : c.role === 'hub' ? !hubsOf(al).includes(c.at) : !al.routes.some((r) => r.id === c.at)) return null;
  syncHubCfg(al);   // spara platsens inställningar innan den gamla chefen går
  const old = c.role === 'adm' ? admChief(al) : c.role === 'hub' ? hubChief(al, c.at) : lineChief(al, c.at);
  if (old && old.role === 'line' && old.at !== c.at) old.xr = old.xr.filter((x) => x !== c.at);   // linjen tas från en chef med flera linjer
  else if (old) fireStaff(g, al, old.id);
  const p = { id: nid(g, 's'), n: c.n, f: c.f, cc: c.cc, by: c.by, sk: c.sk, pot: c.pot, sal: c.sal, dr: c.dr, role: c.role, at: c.at, hm: g.m, cz: g.m, mor: 65, rv: g.m, cf: 45 };
  if (al.ask) p.ask = true;
  if (c.role === 'line') {   // ärver: bolagets strategi, ditt eget val, hubbchefens riktning, linjens strategi – i den ordningen
    const r = al.routes.find((x) => x.id === c.at), h = hubChief(al, routeHub(al, r));
    r.mgr = me_cs(al) || (own && MGR.includes(strat) ? strat : null) || (r.ms && MGR.includes(r.mgr) ? r.mgr : null) || (h && h.lead && MGR.includes(h.hs) ? h.hs : null)
      || (MGR.includes(r.mgr) ? r.mgr : MGR.includes(strat) ? strat : 'bal');
    delete r.manual;
  }
  al.xcost = (al.xcost || 0) + c.sal;
  (al.staff = al.staff || []).push(p);
  syncHubCfg(al);
  return p;
}
// Bästa kandidaten för pengarna (när hubbchefen eller administrationen sköter anställningen).
export function bestCandidate(g, al, role, at) {
  const y = yearOf(g.m), cs = candidates(g, al, role, at);
  const score = (c) => c.sk + (c.pot - c.sk) * 0.3 - (c.sal / marketPay(role, 3, c.cc, y)) * 1.2;
  return cs.sort((a, b) => score(b) - score(a))[0];
}
function staffLeave(g, al, p) {
  al.staff = (al.staff || []).filter((x) => x !== p);
}   // linjens strategi stannar på linjen (användaren 2026-12-22): nästa linjechef tar över den

export function fireStaff(g, al, id, sev = 3) {
  const p = (al.staff || []).find((x) => x.id === id);
  if (!p) return 0;
  al.xcost = (al.xcost || 0) + p.sal * sev;
  al.staff = al.staff.filter((x) => x !== p);
  return p.sal * sev;
}
// Beröm (högst var sjätte månad) höjer humöret; varning sänker det men bryter bekvämligheten.
export function praiseStaff(g, al, id) {
  const p = (al.staff || []).find((x) => x.id === id);
  if (!p || (p.pr != null && g.m - p.pr < 6)) return false;
  p.mor = Math.min(100, p.mor + 12); p.pr = g.m; return true;
}
export function warnStaff(g, al, id) {
  const p = (al.staff || []).find((x) => x.id === id);
  if (!p) return false;
  p.mor = Math.max(0, p.mor - 12); p.w = (p.w || 0) + 1; p.cz = Math.max(p.cz ?? p.hm, g.m - 30); return true;
}
// Konkurrenternas hubbchef (skapas första gången någon frågar efter den).
export function rivalChief(g, al) {
  if (al.dead) return null;
  let p = hubChief(al, al.home);
  if (!p) {
    const c = bestCandidate({ ...g, m: g.m - 12 }, al, 'hub', al.home);
    p = { id: nid(g, 's'), n: c.n, f: c.f, cc: c.cc, by: c.by, sk: c.sk, pot: c.pot, sal: c.sal, dr: c.dr, role: 'hub', at: al.home, hm: g.m - 24, cz: g.m - 24, mor: 60, rv: g.m };
    (al.staff = al.staff || []).push(p);
  }
  return p;
}
// Locka över en konkurrents hubbchef till ett av dina nav. Bud = påslag på lönen (0,1, 0,25 eller 0,5).
export function lureChance(g, me, them, p, plus) { return clampN(0.15 + plus * 1.3 + (p.mor < 50 ? 0.15 : 0) - (comfortOf(g, p) > 0.1 ? 0 : 0.05) - Math.max(0, relOf(g, them.id)) / 400, 0.05, 0.9); }
export function lureStaff(g, me, aid, plus, ap) {
  const them = g.al[aid], p = them && rivalChief(g, them);
  if (!p || !hubsOf(me).includes(ap) || ![0.1, 0.25, 0.5].includes(plus)) return null;
  addRel(g, aid, -6);
  if (rng(g) >= lureChance(g, me, them, p, plus)) { p.mor = Math.min(100, p.mor + 5); return 'no'; }
  them.staff = them.staff.filter((x) => x !== p);
  const old = hubChief(me, ap); if (old) fireStaff(g, me, old.id);
  me.staff = me.staff || [];
  me.staff.push({ ...p, id: nid(g, 's'), sal: Math.round(p.sal * (1 + plus)), at: ap, hm: g.m, cz: g.m, mor: 75, rv: g.m, w: 0, cf: 70 });
  return 'yes';
}
// En ändring som en chef vill göra: ny turtäthet eller en prisfaktor (med gränser).
// Med me.ask = true blir den ett förslag (g.props) som spelaren godkänner; annars görs den direkt.
export function doAct(g, me, x) {
  const r = me.routes.find((z) => z.id === x.r);
  if (!r) return false;
  if (x.what === 'free' && Array.isArray(x.pl)) {   // linjechefen lämnar ifrån sig plan som inte behövs
    let n = 0;
    for (const id of x.pl) { const p = me.fleet.find((z) => z.id === id && z.r === r.id); if (p && r.planes.length > 1) { detachPlane(g, me, p); n++; } }
    if (n) r.nm = Math.max(r.nm || 0, g.m + 3);   // ber inte om plan igen direkt
    return n > 0;
  }
  if (x.cab) { const p = me.fleet.find((z) => z.id === x.pl && z.r === r.id); return p ? setCabin(g, me, p.id, x.cab) : false; }
  if (x.freq != null) r.freq = Math.max(1, Math.min(routeMaxFreq(g, me, r), x.freq));
  if (x.p) { for (const c of CLS) if (r.p[c] && x.p[c] > 0) r.p[c] = Math.round(x.p[c]); }   // strategin: pris per klass mot konkurrenterna
  else if (x.f) { for (const c of CLS) if (r.p[c]) r.p[c] = Math.round(r.p[c] * x.f); r.p.E = Math.round(Math.max(x.lo || 0, Math.min(x.hi || 1e9, r.p.E))); }
  return true;
}
// Linjechefen: varje månad turer och pris efter strategin. Sämre chefer hinner mindre och läser läget sämre.
function manage(g, me, r, y, acts, q, force = false) {
  // en ny eller svag chef hinner mindre men gör något de flesta månader
  if (!force && rng(g) > 0.55 + 0.45 * q) return;   // en ny eller svag chef hinner mindre, men gör något de flesta månader (2026-12-20)
  const d = distKm(W.airports[r.a], W.airports[r.b]), ref = refFare(d, y), mx = routeMaxFreq(g, me, r), L = r.st.load + (rng(g) - 0.5) * 0.3 * (1 - q);
  const lo = Math.round(Math.max(ref * 0.6, r.floor && r.floor.until > g.m ? r.floor.p : 0)), hi = Math.round(ref * 1.8);
  const rv = marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== me.id && x.al.owner !== me.id && x.r.st);
  const by = lineChief(me, r.id), aim = by ? targetOf(by) : 0.75;   // linjechefens mål efter nivå; hubbchefen sköter linjer utan chef mot 75 %
  const s = (me.cs && !r.ms ? me.cs : r.mgr) || 'bal', bf = bestFreq(g, me, r, s === 'agg' ? FREQ_W.agg : FREQ_W.prof, aim);   // vinst (aggressiv: även andelen), golv = målet
  const act = (what, o) => acts.push({ r: r.id, a: r.a, b: r.b, what, mgr: s, ...(by ? { by: by.id } : {}), ...o });
  const f = Math.max(1, Math.min(mx, bf));   // turerna som ger mest vinst med minst chefens mål (65/75/85 % efter nivå)
  if (f > r.freq) act('freq+', { freq: Math.min(f, r.freq + 2) });
  else if (f < r.freq) act('freq-', { freq: Math.max(f, r.freq - 2) });
  // pris mot konkurrenterna (r.cr: −15 … +15 % mot deras snittpris i ekonomi) går före strategins prisregler
  const avgP = rv.length ? rv.reduce((t, x) => t + x.r.p.E, 0) / rv.length : null;
  // bolagets strategi går före priset mot konkurrenterna (r.cr)
  if (r.cr != null && avgP && (!me.cs || r.ms)) { const want = Math.max(lo, Math.min(hi, avgP * (1 + r.cr / 100))), f2 = want / r.p.E; if (Math.abs(f2 - 1) > 0.02) act('match', { f: Math.max(0.85, Math.min(1.15, f2)), lo, hi }); }
  // strategin är priset mot konkurrenterna i alla klasser (användaren 2026-12-20): aggressiv 10 % under deras snittpris,
  // balans lika, vinst 10 % över. Klasser som ingen konkurrent har följer ekonomiklassen. Direkt, varje gång chefen ser över linjen.
  else if (avgP) {
    if (r.pu && (L < 0.85 || (me.cs && me.cs !== 'prof'))) r.pu = Math.max(0, r.pu - 5);   // höjningen över strategin tas tillbaka när planen inte längre är fulla
    const k = (STRAT_K[s] ?? 1) * (1 + (r.pu || 0) / 100), want = {};
    for (const c of CLS) {
      if (!r.p[c]) continue;
      // en klass som ingen konkurrent har (t.ex. första klass): referenspriset för klassen, på samma nivå mot referensen som
      // konkurrenternas ekonomipris (användaren 2026-12-20; förut skalades vårt eget pris, så ett fel pris levde vidare)
      const refC = ref * (c === 'W' ? CLASS_MULT.W : classMult(c, d)), has = rv.filter((x) => x.r.p[c] > 0);
      const v = has.length ? has.reduce((t, x) => t + x.r.p[c], 0) / has.length * k : refC * Math.max(0.8, Math.min(1.3, avgP / ref)) * k;
      want[c] = Math.round(c === 'E' ? Math.max(lo, Math.min(hi, v)) : Math.max(refC * 0.5, Math.min(refC * 2, v)));
    }
    if (CLS.some((c) => want[c] && Math.abs(want[c] / r.p[c] - 1) > 0.03)) act('match', { p: want, f: want.E / r.p.E });
  }
  // utan konkurrenter: höja när planen är fulla (då ger det ren vinst), sänka när beläggningen är under golvet (målet)
  // fulla plan: först fler avgångar (användaren 2026-12-20), sedan ett plan till (chefen ber om att leasa); priset höjs bara när inget av det går
  else if (L > Math.max(0.93, aim + 0.04) && r.freq < mx && f <= r.freq) act('freq+', { freq: r.freq + 1 });
  else if (L > Math.max(0.93, aim + 0.04) && r.p.E < hi && !canGrow(g, me, r)) act('price+', { f: s === 'prof' ? 1.05 : 1.03, lo, hi });
  else if (L < aim - 0.02 && r.freq <= bf && r.p.E > lo) act('price-', { f: 0.97, lo, hi });
  // utan konkurrenter och med förlust (buggrättning 2026-12-22: London–Montréal såldes till 58 % av referenspriset med förlust på varje tur
  // och fastnade där): höj mot referenspriset × strategin så länge planen inte blir för tomma
  else if (!rv.length && r.st.profit < 0 && L >= aim - 0.05 && r.p.E < ref * (STRAT_K[s] ?? 1) * 0.97) act('price+', { f: Math.min(1.08, ref * (STRAT_K[s] ?? 1) / r.p.E), lo, hi });
  // plan som turerna inte behöver blir lediga (användaren 2026-12-22: en avgång men fem plan på linjen), med marginal för två turer till;
  // de lediga planen kan hubbchefen sedan be om att sätta in på andra linjer
  if (!me.ai && g.m - (r.since || 0) >= 3) {
    const fl = planesOn(me, r).filter((p) => !(p.del > g.m) && !(p.lent > g.m)).map((p) => ({ p, k: maxTrips(d, W.types[p.t], y) })).sort((a, b) => b.k - a.k || b.p.built - a.p.built);
    const need = Math.max(f, r.freq) + Math.max(1, Math.ceil(r.freq * 0.2)), free = [];   // marginal: en tur eller 20 %
    let sum = 0;
    for (const x of fl) { if (sum >= need) free.push(x.p.id); else sum += x.k; }
    if (free.length) act('free', { pl: free, n: free.length });
  }
}
// Vilken inredning linjechefen vill ha på ett av linjens plan, eller null.
export function cabinWish(g, me, r, y) {
  const st = r.st, planes = planesOn(me, r).filter((p) => !(p.del > g.m) && p.preset !== 'max');
  if (!st || !st.seats || !planes.length) return null;
  let prem = 0, all = 0;
  for (const p of planes) { prem += (p.cab.W || 0) + (p.cab.B || 0) + (p.cab.F || 0); all += (p.cab.E || 0) + (p.cab.W || 0) + (p.cab.B || 0) + (p.cab.F || 0); }
  const pS = st.seats * (all ? prem / all : 0), eS = st.seats - pS;
  const pL = pS > 0 ? (st.paxC.W + st.paxC.B + st.paxC.F) / pS : 0, eL = eS > 0 ? st.paxC.E / eS : 1;
  const biz = marketInfo(g, r.a, r.b).biz;
  const pick = (from, to) => { const p = planes.find((x) => x.preset === from); return p ? { pl: p.id, cab: to } : null; };
  if (y >= BUSINESS_YEAR && biz > 0.25 && eL > 0.85 && !pS) return pick('eco', 'std');
  if (pS && pL > 0.95 && biz > 0.3) return pick('std', 'prem');
  if (pS && pL < 0.45 && eL > 0.9) return pick('prem', 'std') || (pL < 0.25 ? pick('std', 'eco') : null);
  return null;
}
// Hubbchefens råd om navets linjer (matcha, höja, låg beläggning, säsong) och om linjecheferna (anställa, byta, lön).
function hubAdvice(g, me, h, y, c, force = false) {
  const q = staffQ(g, me, h), mo = monthOf(g.m);
  if (!force && rng(g) > 0.25 + 0.6 * q) return;
  for (const r of me.routes) {
    if (routeHub(me, r) !== h.at || !r.st || r.st.m < g.m - (force ? 1 : 0)) continue;
    const A = W.airports[r.a], B = W.airports[r.b], lc = lineChief(me, r.id);
    // linjer som borde läggas ned: förlust i ett halvår, halvtom och inte ny
    if (r.loss >= 6 && r.st.load < 0.6 && g.m - r.since >= 12 && !offSeason(r, mo)) { c.push({ kind: 'close', r: r.id, n: r.loss, w: 3, by: h.id }); continue; }
    if (!lc) {
      for (const a of Object.values(g.al)) {
        if (a.id === me.id || a.dead) continue;
        const z = a.routes.find((x) => x.st && mkKey(x.a, x.b) === mkKey(r.a, r.b));
        if (z && z.p.E > r.p.E * 1.1 && z.st.pax > r.st.pax * 1.1) { c.push({ kind: 'match', r: r.id, al: a.id, p: z.p.E, n: a.inv.service, w: 3, by: h.id }); break; }
      }
      if ((!me.cs || me.cs === 'prof') && r.st.load > 0.96 && !(r.promo && r.promo.until > g.m) && r.freq >= routeMaxFreq(g, me, r) && !canGrow(g, me, r)) c.push({ kind: 'raise', r: r.id, c: r.nm > g.m ? 'no' : 'few', w: 2, by: h.id });
      if (r.st.load < 0.6 && g.m - r.since >= 4) {
        const top = diagnose(g, me, r)[0];
        if (top && top.k !== 'new') c.push({ kind: 'low', r: r.id, c: top.k, ...(top.cc ? { cc: top.cc } : {}), w: 2 + (r.st.profit < 0 ? 1 : 0), by: h.id });
      }
      const summer = (W.cities[A.city].summer || W.cities[B.city].summer) && !r.sea;
      if (summer && r.st.profit < 0 && (mo >= 10 || mo <= 2)) c.push({ kind: 'season', r: r.id, w: 2, by: h.id });
      // linjen behöver någon som sköter den: lönsam nog att bära en lön men inte i balans
      const off = Math.abs(r.st.load - 0.8) > 0.12 || r.st.profit < 0, pay = marketPay('line', 3, A.cc, y);
      if ((off || force) && !r.manual && r.st.rev > pay * 8 && g.m - r.since >= 3) {
        const top = diagnose(g, me, r)[0];
        c.push({ kind: 'hire', role: 'line', r: r.id, c: top ? top.k : 'freq', f: bestFreq(g, me, r), w: 2, by: h.id });
      }
    } else if (!h.lead) {
      const st = staffState(g, me, lc), mkt = marketPay('line', lc.sk, lc.cc, y);
      if (st === 'top' && lc.sal < mkt * 0.88) c.push({ kind: 'pay', s: lc.id, r: r.id, amt: Math.round(mkt * DEV_PAY), w: 1.5, by: h.id });
    }
  }
  { const x = shiftIdea(g, me, h); if (x && !(h.ah && x.rec === 'comp' && !x.to && !x.pl)) c.push({ ...x, w: 3 }); }
  // en hel ny linje (2026-12-22): marknaden, planen (leasade eller lediga) och en linjechef i samma förslag, en gång i kvartalet.
  // Bara erfarna hubbchefer (minst ett halvår i jobbet och kompetens 2,5): nya chefer får små uppgifter först.
  // Administrationen granskar kalkylen; en bra administrativ chef ser oftare när hubbchefen är för optimistisk.
  if (mo % 3 === 1 && g.m - h.hm >= 6 && h.sk >= 2.5 && !(g.advice || []).some((a) => a.kind === 'idea' && a.ap === h.at) && me.cash > reserveCash(me) && !me.aOpen) {
    const x = routeIdeas(g, me, h, 1)[0];
    if (x && x.profit > 0 && x.v > 0) {
      const ac = admChief(me), doubt = ac && x.err > 1.1 && rng(g) < 0.3 + 0.6 * staffQ(g, me, ac);
      c.push({ kind: 'idea', ap: h.at, b: x.b, t: x.t, n: x.n, f: x.freq, p: x.load, pr: x.profit, amt: x.lease, ...(doubt ? { c: 'doubt' } : {}), by: h.id, w: 2.5 });
    }
  }   // flytta plan, ny linje, lägga om: alltid som förslag (användaren 2026-12-20); konkurrera gör en hubbchef som sköter linjerna själv
}
// Hubbchefen om reservplan: många inställda turer på navet och inga plan i reserv.
// Order från dig till en hubbchef (fliken Personal). Svaret beror på hur bra hen är: en ny eller svag hubbchef
// ser mindre och väljer sämre kandidater (misstag), men gör det du ber om.
//   review – se över navets linjer nu: råd om linjerna, linjechefer att anställa och plan i reserv
//   hire   – anställa linjechefer där linjen bär lönen (högst tre per order)
//   strat  – samma strategi för alla linjechefer på navet
export function hubOrderHire(g, me, h) {   // linjerna hubbchefen skulle anställa till, bäst först
  const y = yearOf(g.m);
  return me.routes.filter((r) => routeHub(me, r) === h.at && !lineChief(me, r.id) && !r.manual && r.st && r.st.rev > marketPay('line', 3, W.airports[r.a].cc, y) * 8)
    .sort((a, b) => b.st.rev - a.st.rev).slice(0, 3);
}
// Utför strategin nu (användaren 2026-12-20): linjechefen sätter pris och turer direkt efter strategin och sitt mål,
// också när hen annars frågar först. Används när du byter strategi och med knappen på linjechefens kort. Ger antal ändringar.
// Administrationen säger åt cheferna att spara när bolaget går med förlust (användaren 2026-12-20): avsluta priskampanjerna,
// alla linjer och hubbchefer från aggressiv till balans (vid förlust över 5 % av intäkten: vinst för alla) och inga priser under
// konkurrenterna. Förlust de tre senaste månaderna sammanlagt; högst en gång i kvartalet. v = strategin, n = linjer, p = kampanjer.
// Spara på linjechefer i rimlig grad (användaren 2026-12-20): per nav behålls så många att var och en har högst belastning 2
// (hinner alla sina linjer varje månad); högst en tredjedel sägs upp, de svagaste först. Inga slumpmoment: samma svar när du säger ja.
export function lineCutPlan(g, me) {
  const by = new Map();
  for (const p of (me.staff || []).filter((x) => x.role === 'line')) {
    const r = me.routes.find((x) => x.id === p.at); if (!r) continue;
    const k = routeHub(me, r) || '-'; if (!by.has(k)) by.set(k, []); by.get(k).push(p);
  }
  const out = [];
  for (const ls of by.values()) {
    const cap = Math.floor(ls.length / 3), load = new Map(ls.map((p) => [p.id, lineWork(g, me, p)])), cnt = new Map(ls.map((p) => [p.id, routesOf(p).length])), gone = new Set();
    for (const p of ls.slice().sort((a, b) => staffQ(g, me, a) - staffQ(g, me, b) || a.sal - b.sal)) {
      if (gone.size >= cap) break;
      // varje linje måste få plats hos en kollega som stannar, under belastning 2 och högst sex linjer
      const trial = new Map(load), tc = new Map(cnt); let ok = true;
      for (const rid of routesOf(p)) {
        const r = me.routes.find((x) => x.id === rid), w = r ? routeWork(g, me, r) : 0;
        const to = ls.filter((x) => x !== p && !gone.has(x.id) && trial.get(x.id) + w <= 2.001 && tc.get(x.id) < 6).sort((a, b2) => trial.get(a.id) - trial.get(b2.id))[0];
        if (!to) { ok = false; break; }
        trial.set(to.id, trial.get(to.id) + w); tc.set(to.id, tc.get(to.id) + 1);
      }
      if (ok) { gone.add(p.id); trial.delete(p.id); for (const [k, v] of trial) load.set(k, v); for (const [k, v] of tc) cnt.set(k, v); out.push(p); }
    }
  }
  return out;
}
function cutLineChiefs(g, me, list) {
  for (const p of list) {
    const rids = routesOf(p), hk = routeHub(me, me.routes.find((x) => x.id === p.at) || {});
    fireStaff(g, me, p.id);
    for (const rid of rids) {
      const rr = me.routes.find((x) => x.id === rid), w = rr ? routeWork(g, me, rr) : 0;
      const left = me.staff.filter((x) => x.role === 'line' && routesOf(x).length < 6 && lineWork(g, me, x) + w <= 2.001 && routeHub(me, me.routes.find((r) => r.id === x.at) || {}) === hk).sort((a, b) => lineWork(g, me, a) - lineWork(g, me, b))[0];
      if (left) assignRoute(g, me, left.id, rid);
    }
  }
  return list.length;
}
export const saveTarget = (me, v, r) => (v === 'prof' ? (r.mgr || 'bal') !== 'prof' : r.mgr === 'agg') || r.cr < 0;
// Lugnt igen (användaren 2026-12-20): vinst de tre senaste månaderna och kassan räcker till minst sex månaders kostnader:
// hubbcheferna med sparordern får välja strategi per linje igen. p = månader kassan räcker.
export const CALM_MONTHS = 6;
function saveAdvice(g, me, y, c) {
  if (g.m % 3 || (me.hist || []).length < 3) return;
  const h = me.hist.slice(-3), prof = h.reduce((t, x) => t + (x.profit || 0), 0), rev = h.reduce((t, x) => t + (x.rev || 0), 0);
  const ac = admChief(me), cost = Math.max(1, (rev - prof) / 3), buf = Math.floor(me.cash / cost);
  if (prof > 0 && buf >= CALM_MONTHS && (me.staff || []).some((x) => x.role === 'hub' && x.sv)) { c.push({ kind: 'calm', p: Math.min(99, buf), pr: Math.round(prof / 3), ...(ac ? { by: ac.id } : {}), w: 2 }); return; }
  if (prof >= 0 || rev <= 0) return;
  const v = prof / rev < -0.05 ? 'prof' : 'bal';
  const n = me.routes.filter((r) => saveTarget(me, v, r)).length, p = me.routes.filter((r) => r.promo && r.promo.until > g.m).length, cut = lineCutPlan(g, me);
  const hubs = (me.staff || []).filter((x) => x.role === 'hub' && (v === 'prof' ? x.hs !== 'prof' : x.hs === 'agg')).length;
  if (!n && !p && !hubs && !cut.length) return;
  c.push({ kind: 'save', v, n, p, pr: Math.round(prof / 3), ...(cut.length ? { f: cut.length, amt: Math.round(cut.reduce((t, x) => t + x.sal, 0)) } : {}), ...(ac ? { by: ac.id } : {}), w: 3 });
}
export function applySave(g, me, v) {
  if (me.cs && (v === 'prof' || me.cs === 'agg')) me.cs = v;   // ditt ja ändrar bolagets strategi
  let n = cutLineChiefs(g, me, lineCutPlan(g, me));   // först linjecheferna, sedan strategin (en uppsägning tar bort linjens strategi)
  for (const r of me.routes) {
    if (r.promo && r.promo.until > g.m) { delete r.promo; n++; }
    if (!r.mgr) r.mgr = v;
    if (saveTarget(me, v, r)) { if ((v === 'prof' ? r.mgr !== 'prof' : r.mgr === 'agg')) r.mgr = v; if (r.cr < 0) r.cr = 0; delete r.ms; n++; }
  }
  for (const h of (me.staff || []).filter((x) => x.role === 'hub')) if (v === 'prof' || !h.hs || h.hs === 'agg') { h.hs = v; h.sv = 1; }   // ordern gäller tills läget är lugnt igen (calm)
  for (const r of me.routes) stratNow(g, me, r);   // priserna följer direkt
  return n;
}
export function stratNow(g, me, r) {
  const p = r && lineChief(me, r.id);
  if (!p || !r.st) return 0;
  const acts = []; manage(g, me, r, yearOf(g.m), acts, Math.max(0.6, staffQ(g, me, p)), true);
  let n = 0; for (const x of acts) if (doAct(g, me, x)) n++;
  return n;
}
// Order till en linjechef: se över linjen nu. Ändringarna görs direkt, eller blir förslag om chefen frågar först.
export function lineOrder(g, me, id) {
  const p = (me.staff || []).find((x) => x.id === id && x.role === 'line'), r = p && me.routes.find((x) => x.id === p.at);
  if (!r || !r.st) return { n: 0 };
  const acts = []; manage(g, me, r, yearOf(g.m), acts, staffQ(g, me, p), true);
  if (p.ask) { g.props = [...(g.props || []), ...acts.map((x) => ({ ...x, id: nid(g, 'x'), m: g.m }))].slice(-60); return { n: acts.length, ask: true }; }
  let n = 0; for (const x of acts) if (doAct(g, me, x)) n++;
  return { n };
}
// Ge en linjechef en linje till, eller ta bort en. Högst sex linjer per chef.
export function assignRoute(g, me, pid, rid) {
  const p = (me.staff || []).find((x) => x.id === pid && x.role === 'line'), r = me.routes.find((x) => x.id === rid);
  if (!p || !r || lineChief(me, rid) || routesOf(p).length >= 6) return false;
  p.xr = [...(p.xr || []), rid]; r.mgr = r.mgr || me.routes.find((x) => x.id === p.at)?.mgr || 'bal'; delete r.manual;
  return true;
}
export function unassignRoute(g, me, pid, rid) {
  const p = (me.staff || []).find((x) => x.id === pid), r = me.routes.find((x) => x.id === rid);
  if (!p || !p.xr || !p.xr.includes(rid)) return false;
  p.xr = p.xr.filter((x) => x !== rid); if (!p.xr.length) delete p.xr; if (r) delete r.mgr;
  return true;
}
// Befordra: linjechef till en större linje eller till hubbchef, hubbchef till ett större nav eller till administrativ chef.
// Platsen måste vara ledig. Ny lön minst marknadslönen för den nya rollen; humör och självförtroende upp; kortare startsträcka.
export function promoteTargets(g, me, p) {
  const y = yearOf(g.m), out = [];
  const rev = (r) => (r.st ? r.st.rev : 0);
  if (p.role === 'line') {
    const cur = me.routes.find((x) => x.id === p.at);
    for (const r of me.routes) if (!lineChief(me, r.id) && rev(r) > rev(cur || {}) * 1.3) out.push({ role: 'line', at: r.id, v: rev(r) });
    for (const ap of hubsOf(me)) if (!hubChief(me, ap)) out.push({ role: 'hub', at: ap, v: 1e12 });
  } else if (p.role === 'hub') {
    const n = (ap) => me.routes.filter((r) => routeHub(me, r) === ap).length;
    for (const ap of hubsOf(me)) if (!hubChief(me, ap) && n(ap) > n(p.at)) out.push({ role: 'hub', at: ap, v: n(ap) });
    if (!admChief(me)) out.push({ role: 'adm', at: me.home, v: 1e12 });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, 4).map((x) => ({ ...x, sal: Math.round(Math.max(p.sal * 1.05, marketPay(x.role, p.sk, p.cc, y))) }));
}
// Flytta ner den som missköter sig: administrativ chef till hubbchef, hubbchef till linjechef. Lönen sänks till marknadslönen
// för den nya rollen; humör och självförtroende sjunker, och den som redan är missnöjd kan säga upp sig.
export function demoteTargets(g, me, p) {
  const y = yearOf(g.m), out = [];
  if (p.role === 'adm') for (const ap of hubsOf(me)) if (!hubChief(me, ap)) out.push({ role: 'hub', at: ap, v: me.routes.filter((r) => routeHub(me, r) === ap).length });
  if (p.role === 'hub') for (const r of me.routes) if (!lineChief(me, r.id)) out.push({ role: 'line', at: r.id, v: (routeHub(me, r) === p.at ? 1e9 : 0) + (r.st ? r.st.rev : 0) });
  return out.sort((a, b) => b.v - a.v).slice(0, 4).map((x) => ({ ...x, sal: Math.round(Math.min(p.sal, marketPay(x.role, p.sk, p.cc, y))) }));
}
export function demote(g, me, pid, role, at) {
  const p = (me.staff || []).find((x) => x.id === pid);
  const t = p && demoteTargets(g, me, p).find((x) => x.role === role && x.at === at);
  if (!t) return false;
  move(me, p, t, g);
  p.mor = Math.max(0, p.mor - 20); p.cf = Math.max(0, (p.cf ?? 50) - 15); p.hm = g.m - 4;
  if (p.mor < 25 && rng(g) < 0.4) { staffLeave(g, me, p); return 'quit'; }
  return true;
}
function move(me, p, t, g) {
  delete p.xr;
  p.role = t.role; p.at = t.at; p.sal = t.sal; p.cz = g.m;
  if (t.role === 'line') { const r = me.routes.find((x) => x.id === t.at); r.mgr = r.mgr || 'bal'; delete r.manual; }
  if (t.role !== 'hub') { delete p.lead; delete p.hs; }
  syncHubCfg(me);
}
export function promote(g, me, pid, role, at) {
  const p = (me.staff || []).find((x) => x.id === pid);
  const t = p && promoteTargets(g, me, p).find((x) => x.role === role && x.at === at);
  if (!t) return false;
  move(me, p, t, g);
  p.mor = Math.min(100, p.mor + 15); p.cf = Math.min(100, (p.cf ?? 50) + 10); p.hm = g.m - 3;
  return true;
}
/* ---------- Hubbchefen föreslår nya linjer (användaren 2026-12-19) ----------
   Tre alternativ från navet: resmål, plantyp och antal, turer, pris, kalkyl per månad och en linjechef. Du väljer kontant, lån eller
   leasing; hubbchefen beställer planen, öppnar linjen och anställer linjechefen. Ett halvår efter att planen kommit rapporterar
   hubbchefen utfallet mot kalkylen. En sämre chef räknar fel oftare (kalkylen visas med chefens felmarginal). */
export function routeIdeas(g, me, h, k = 3) {   // k förslag (användaren 2026-12-22: upp till 15 på en gång)
  const y = yearOf(g.m), q = staffQ(g, me, h), A = W.airports[h.at];
  const s = { rs: (g.seed ^ Math.imul(g.m + 11, 2654435761) ^ hashStr(h.id + 'ideas')) | 0 };
  const out = [], idle = idlePlanes(g, me);
  for (const c of routeCandidates(g, me, h.at, Math.max(10, k * 3))) {
    const B = W.airports[c.ap], d = distKm(A, B);
    const t0 = bestType(d, A, B, y, Math.max(60, Math.min(300, c.gap / 30)));
    if (!t0) continue;
    const prices = suggestPrices(h.at, c.ap, y);
    // flera storlekar (användaren 2026-12-20): ett större plan har ofta lägre kostnad per plats men färre turer. Chefen räknar
    // vinsten per månad efter planens kapitalkostnad för varje typ och väljer den bästa; en sämre chef jämför färre typer.
    let types = [t0, ...typeShortlist(A, B, y).filter((x) => x !== t0).slice(0, q >= 0.6 ? 12 : q >= 0.35 ? 3 : 0)];
    if (hasFleetPref(me)) types = prefTypes(g, me, A, B, y, W.typeList.filter((x) => typeAvail(x, y) && flyOk(x, A, B, y))).slice(0, 8);   // styrelsens planval
    if (!types.length) continue;
    let best = null;
    for (const t of types) {
      const per = maxTrips(d, t, y);
      for (const n of [1, 2]) { const top = per * n, st = Math.max(1, Math.round(top / 14)); for (let f = 1; f <= top; f = f + st > top && f < top ? top : f + st) {
        const e = routeEstimate(g, me, h.at, c.ap, t.id, 'std', f, prices), cap = leaseFee(t, n, y) * n, v = e.net - cap;
        if (!best || v > best.v) best = { n, f, e, v, cap, t };
      } }
    }
    const t = best.t;
    // lediga plan som klarar sträckan: flyger direkt, ingen hyra eller kostnad
    const own = {}; for (const p of idle) if (flyOk(W.types[p.t], A, B, y) && (!hasFleetPref(me) || types.includes(W.types[p.t]))) (own[p.t] = own[p.t] || []).push(p.id);
    for (const [tid, ids] of Object.entries(own)) {
      const per2 = maxTrips(d, W.types[tid], y);
      for (let n = 1; n <= Math.min(2, ids.length); n++) for (let f = 1; f <= per2 * n; f++) {
        const e = routeEstimate(g, me, h.at, c.ap, tid, 'std', f, prices);
        if (!best || e.net > best.v) best = { n, f, e, v: e.net, cap: 0, t: W.types[tid], use: ids.slice(0, n) };
      }
    }
    if (!best || best.e.pax < 50) continue;
    const tt = best.t || t;
    const err = 1 + (rng(s) - 0.45) * 0.7 * (1 - q);   // chefens felmarginal: en sämre chef är oftare för optimistisk
    const lc = candidates(g, me, 'line', h.at + '>' + c.ap), pick = rng(s) < 0.4 + 0.6 * q ? lc.slice().sort((a, b) => (b.sk - b.sal / marketPay('line', 3, b.cc, y)) - (a.sk - a.sal / marketPay('line', 3, a.cc, y)))[0] : lc[Math.floor(rng(s) * lc.length)];
    out.push({ b: c.ap, t: tt.id, n: best.n, freq: best.f, pE: prices.E, pax: best.e.pax, load: Math.round(best.e.load * 100), profit: Math.round(best.e.profit * err), real: best.e.profit,
      price: best.use ? 0 : newPlanePrice(tt, best.n) * best.n, lease: best.cap, del: best.use ? 0 : deliveryMonths(g, tt), lc: pick, v: best.v * err, err, ...(best.use ? { use: best.use } : {}) });
  }
  // en bra chef sorterar efter vad linjen tjänar efter planen; en sämre blandar ibland ordningen
  out.sort((a, b) => b.v - a.v);
  if (k > 3) { const pos = out.filter((x) => x.v - (x.lc ? x.lc.sal : 0) > 0); out.length = 0; out.push(...pos); }   // många på en gång: bara de som tjänar efter plan och chef
  if (rng(s) > 0.5 + 0.5 * q && out.length > k) out.splice(Math.floor(rng(s) * Math.min(3, k)), 1);
  return out.slice(0, k).map((x, i) => ({ ...x, i }));
}
/* Styrelsens planval (användaren 2026-12-22): me.fp = { size: 's'|'m'|'l', std: { s, m, l } }.
   size: liten (turboprop/regionaljet), medel (smalkropp, som ett 737-liknande) eller stor (bredkropp/jumbo) – i den mån
   typen klarar linjen, annars närmaste storlek. std: standardplan per distans (kort under 1 500 km, medel till 4 000, lång över);
   slutar typen tillverkas används efterföljaren, och klarar den inte linjen tas den som ligger närmast i platser. */
export const SIZE_GROUP = { prop: 's', turbo: 's', region: 's', jet: 'm', wide: 'l', jumbo: 'l' };
export const distBand = (d) => (d < 1500 ? 's' : d < 4000 ? 'm' : 'l');
export const hasFleetPref = (me) => !!(me.fp && (me.fp.size || (me.fp.std && Object.keys(me.fp.std).length)));
export function stdTypeNow(g, me, band, y) {
  let t = me.fp && me.fp.std && W.types[me.fp.std[band]];
  for (let i = 0; t && !typeAvail(t, y) && i < 6; i++) { const n = successor(g, t, y); if (!n || n === t) break; t = n; }
  return t && typeAvail(t, y) ? t : null;
}
// Ordnar typerna efter styrelsens val: de som passar valet först (bara de, om några passar). Utan val: listan som den är.
export function prefTypes(g, me, A, B, y, list) {
  if (!hasFleetPref(me) || !list.length) return list;
  const std = stdTypeNow(g, me, distBand(distKm(A, B)), y);
  if (std) return list.includes(std) ? [std] : [list.slice().sort((a, b) => Math.abs(a.seats - std.seats) - Math.abs(b.seats - std.seats))[0]];
  const want = me.fp.size; if (!want) return list;
  const ord = ['s', 'm', 'l'], wi = ord.indexOf(want);
  for (let dd = 0; dd < 3; dd++) {
    const ok = list.filter((t) => Math.abs(ord.indexOf(SIZE_GROUP[t.size]) - wi) === dd);
    if (ok.length) return ok;
  }
  return list;
}
// Ett urval plantyper som klarar sträckan, det billigaste per plats i varje storleksklass (för jämförelsen i routeIdeas).
const SIZE_BANDS = [0, 90, 150, 220, 320, 450, 1e9];
function typeShortlist(A, B, y) {
  const best = [];
  for (const t of W.typeList) {
    if (!typeAvail(t, y) || !flyOk(t, A, B, y)) continue;
    const k = SIZE_BANDS.findIndex((v, i) => t.seats >= v && t.seats < SIZE_BANDS[i + 1]), c = (t.burn * fuelPrice(y) + t.price / 1e6 * 9) / t.seats;
    (best[k] = best[k] || []).push({ t, c });
  }
  // de två billigaste per plats i varje storleksklass, de bästa först
  const out = best.filter(Boolean).map((l) => l.sort((a, b) => a.c - b.c).slice(0, 2));
  return [...out.map((l) => l[0]), ...out.map((l) => l[1]).filter(Boolean)].sort((a, b) => a.c - b.c).map((x) => x.t);
}
const idlePlanes = (g, me) => {   // lediga plan: ingen linje, levererade, inte utlånade och inte på väg att ersättas
  const repl = new Set(me.fleet.filter((p) => p.rep).map((p) => p.rep));
  return me.fleet.filter((p) => !p.r && !(p.del > g.m) && !(p.lent > g.m) && !repl.has(p.id)).sort((a, b) => b.built - a.built);
};
// Plantyper du kan välja själv för ett förslag (användaren 2026-12-20): nya typer som säljs och klarar sträckan, och era lediga plan.
export function ideaTypes(g, me, h, x) {
  const y = yearOf(g.m), A = W.airports[h.at], B = W.airports[x.b];
  if (!A || !B) return [];
  const own = new Set(idlePlanes(g, me).filter((p) => flyOk(W.types[p.t], A, B, y)).map((p) => p.t));
  return [...[...own].map((t) => ({ t, own: true })), ...W.typeList.filter((t) => typeAvail(t, y) && flyOk(t, A, B, y)).map((t) => ({ t: t.id, own: false }))]
    .sort((a, b) => W.types[a.t].seats - W.types[b.t].seats || (b.own - a.own));
}
// Samma förslag med en annan plantyp: hubbchefen räknar om antal, turer och kalkyl (med samma felmarginal); linjechefen och priset är kvar.
export function ideaAs(g, me, h, x, tid, own) {
  const y = yearOf(g.m), A = W.airports[h.at], B = W.airports[x.b], t = W.types[tid];
  if (!A || !B || !t || !flyOk(t, A, B, y)) return null;
  const d = distKm(A, B), per = maxTrips(d, t, y), prices = { ...suggestPrices(h.at, x.b, y), E: x.pE };
  const ids = own ? idlePlanes(g, me).filter((p) => p.t === tid).map((p) => p.id) : null;
  if (own && !ids.length) return null;
  let best = null;
  for (let n = 1; n <= (own ? Math.min(2, ids.length) : 2); n++) for (let f = 1; f <= per * n; f++) {
    const e = routeEstimate(g, me, h.at, x.b, tid, 'std', f, prices), cap = own ? 0 : leaseFee(t, n, y) * n, v = e.net - cap;
    if (!best || v > best.v) best = { n, f, e, v, cap };
  }
  const err = x.err || 1, base = { ...x };
  delete base.use;
  return { ...base, t: tid, n: best.n, freq: best.f, pax: best.e.pax, load: Math.round(best.e.load * 100), profit: Math.round(best.e.profit * err), real: best.e.profit,
    price: own ? 0 : newPlanePrice(t, best.n) * best.n, lease: best.cap, del: own ? 0 : deliveryMonths(g, t), v: best.v * err, ...(own ? { use: ids.slice(0, best.n) } : {}), mine: true };
}
// Hubbchefen öppnar linjen: köper eller leasar planen, öppnar linjen (planen flyger när de levereras) och anställer linjechefen.
export function launchIdea(g, me, h, x, pay, hire = true) {
  const t = W.types[x.t], A = W.airports[h.at], B = W.airports[x.b];
  if (!t || !A || !B || !hubsOf(me).includes(h.at) || me.routes.some((r) => (r.a === h.at && r.b === x.b) || (r.b === h.at && r.a === x.b))) return 'gone';
  let res;
  if (x.use) {   // lediga plan: måste fortfarande vara lediga
    res = x.use.map((id) => me.fleet.find((p) => p.id === id));
    if (res.some((p) => !p || p.r || p.del > g.m || p.lent > g.m || me.fleet.some((z) => z.rep === p.id) || !flyOk(W.types[p.t], A, B, yearOf(g.m)))) return 'busy';
  } else {
    res = buyNew(g, me, t, x.n, 'std', pay);
    if (!Array.isArray(res)) return res;
  }
  const d = distKm(A, B), r = addRoute(g, me, h.at, x.b, res.map((p) => p.id), x.freq, { E: x.pE, B: Math.round(x.pE * classMult('B', d)), F: Math.round(x.pE * CLASS_MULT.F) });
  r.fc = { p: Math.round(x.profit), at: Math.max(g.m, res[0].del || 0) + 6, by: h.id };
  if (hire && x.lc) hireStaff(g, me, { ...x.lc, at: r.id }, 'bal');
  return r;
}
// Öppna flera förslag på en gång. Ett förslag vars lediga plan redan tagits av ett tidigare får nya plan av samma typ i stället.
// Ger { n, fail } där fail är antalet som inte gick (kassan, kreditbetyget eller linjen finns redan).
export function launchIdeas(g, me, h, list, pay, hire = true) {
  let n = 0, fail = 0;
  for (const x of list) {
    let r = launchIdea(g, me, h, x, pay, hire);
    if (r === 'busy') { const y = ideaAs(g, me, h, x, x.t, false); r = y ? launchIdea(g, me, h, y, pay, hire) : r; }
    if (typeof r === 'string') fail++; else n++;
  }
  return { n, fail };
}
// Order till den administrativa chefen: se över hubbcheferna och flottan nu (råd direkt, fler och bättre med en bra chef).
export function admOrder(g, me, what) {
  const ac = admChief(me), q = ac ? staffQ(g, me, ac) : 0.4, y = yearOf(g.m);
  if (what !== 'review') return 0;
  const c = []; adminStaffAdvice(g, me, y, c);
  const key = (a) => a.kind + (a.r || a.s || a.ap || a.pl || ''), have = new Set((g.advice || []).map(key));
  const fresh = c.filter((a) => !have.has(key(a))).sort((a, b) => b.w - a.w).slice(0, Math.max(1, Math.round(1 + 4 * q)));
  for (const a of fresh) { delete a.w; a.id = nid(g, 'a'); a.m = g.m; }
  g.advice = [...(g.advice || []), ...fresh].slice(-advMax(me));
  return fresh.length;
}
export function hubOrder(g, me, id, what, v) {
  const h = (me.staff || []).find((p) => p.id === id && p.role === 'hub');
  if (!h) return 0;
  const y = yearOf(g.m), q = staffQ(g, me, h);
  if (what === 'review') {
    const c = []; hubAdvice(g, me, h, y, c, true); allocAdvice(g, me, yearOf(g.m), c);
    const key = (a) => a.kind + (a.r || a.s || a.ap || ''), have = new Set((g.advice || []).map(key));
    const fresh = c.filter((a) => !have.has(key(a))).sort((a, b) => b.w - a.w).slice(0, Math.max(1, Math.round(2 + 4 * q)));
    for (const a of fresh) { delete a.w; a.id = nid(g, 'a'); a.m = g.m; a.by = a.by || h.id; }
    g.advice = [...(g.advice || []), ...fresh].slice(-advMax(me));
    return fresh.length;
  }
  if (what === 'hire') {
    let n = 0;
    for (const r of hubOrderHire(g, me, h)) {
      const cs = candidates(g, me, 'line', r.id);
      const pick = rng(g) < 0.4 + 0.6 * q ? bestCandidate(g, me, 'line', r.id) : cs[Math.floor(rng(g) * cs.length)];
      if (pick && hireStaff(g, me, pick, r.mgr || 'bal')) n++;
    }
    return n;
  }
  if (what === 'spread') {   // linjer utan linjechef läggs på linjecheferna med minst att göra (högst v i arbete var, förval tre: tre linjer med konkurrens)
    const mx = [2, 3, 4, 5, 6].includes(+v) ? +v : 3;
    let n = 0;
    const ls = me.staff.filter((p) => p.role === 'line' && routeHub(me, me.routes.find((r) => r.id === p.at) || {}) === h.at);
    for (const r of me.routes.filter((x) => routeHub(me, x) === h.at && !lineChief(me, x.id) && !x.manual)) {
      const rw = routeWork(g, me, r);   // arbete, inte antal: linjer utan konkurrens väger lätt (högst sex linjer)
      const p = ls.filter((x) => routesOf(x).length < 6 && lineWork(g, me, x) + rw <= mx + 0.01).sort((a, b) => lineWork(g, me, a) - lineWork(g, me, b))[0];
      if (!p) break;
      if (assignRoute(g, me, p.id, r.id)) n++;
    }
    return n;
  }
  if (what === 'cut') return cutLines(g, me, h).length;
  if (what === 'strat' && me.cs) return 0;   // bolagets strategi gäller
  if (what === 'strat' && v === 'auto') { delete h.hs; return 0; }   // hubbchefen väljer per linje efter beläggningen
  if (what === 'strat' && MGR.includes(v)) {
    let n = 0;
    for (const r of me.routes) if (routeHub(me, r) === h.at && lineChief(me, r.id)) { r.mgr = v; delete r.ms; n++; }   // senaste ordern gäller: riktningen tar över också linjer du valt själv
    h.hs = v; return n;
  }
  return 0;
}
// Nedskärning (användaren 2026-12-19): hubbchefen säger upp hälften av navets linjechefer (de svagaste; en sämre hubbchef
// tar ibland fel person), avgångsvederlag tre månadslöner. Deras linjer fördelas på de som är kvar, högst sex var; fler linjer
// per chef sliter (humör, sjukskrivning, sämre styrning). De kvar tappar humör. h.sp = så många linjer per chef hen fördelar
// framöver, så att hubbchefen inte anställer tillbaka.
export function cutPlan(g, me, h) {
  const ls = me.staff.filter((p) => p.role === 'line' && routeHub(me, me.routes.find((r) => r.id === p.at) || {}) === h.at);
  const k = Math.floor(ls.length / 2), routes = ls.reduce((t, p) => t + routesOf(p).length, 0);
  return { n: ls.length, k, routes, per: ls.length - k ? Math.ceil(routes / (ls.length - k)) : 0, cost: ls.slice().sort((a, b) => staffQ(g, me, a) - staffQ(g, me, b)).slice(0, k).reduce((t, p) => t + p.sal * 3, 0) };
}
export function cutLines(g, me, h) {
  const q = staffQ(g, me, h);
  const ls = me.staff.filter((p) => p.role === 'line' && routeHub(me, me.routes.find((r) => r.id === p.at) || {}) === h.at);
  const k = Math.floor(ls.length / 2);
  if (!k) return [];
  const order = ls.slice().sort((a, b) => staffQ(g, me, a) - staffQ(g, me, b));
  if (rng(g) < (1 - q) * 0.4 && order.length > k) { const i = Math.floor(rng(g) * k), j = k + Math.floor(rng(g) * (order.length - k)); [order[i], order[j]] = [order[j], order[i]]; }   // misstag
  const out = order.slice(0, k), orphan = out.flatMap((p) => routesOf(p));
  for (const p of out) fireStaff(g, me, p.id);
  const left = order.slice(k);
  for (const rid of orphan) { const p = left.filter((x) => routesOf(x).length < 6).sort((a, b) => lineWork(g, me, a) - lineWork(g, me, b))[0]; if (p) assignRoute(g, me, p.id, rid); }
  for (const p of left) { p.mor = Math.max(0, p.mor - 10); p.cz = Math.max(p.cz ?? p.hm, g.m - 30); }
  h.sp = Math.min(6, Math.max(3, Math.ceil(Math.max(...left.map((p) => lineWork(g, me, p))))));
  return out;
}
// Antal linjechefer på navet (användaren 2026-12-19, reglage under Personal): sänks det säger hubbchefen upp de svagaste
// (en svag hubbchef tar ibland fel person), höjs det anställer hen nya. Sedan fördelas alla navets linjer om efter arbete,
// tyngst först till chefen med minst att göra (högst sex linjer var). h.lc = målet, som hubbchefen håller sig till.
const hubLines = (me, h) => me.routes.filter((r) => routeHub(me, r) === h.at && !r.manual);
const hubChiefsOf = (me, h) => me.staff.filter((p) => p.role === 'line' && routeHub(me, me.routes.find((r) => r.id === p.at) || {}) === h.at);
export function lineChiefPlan(g, me, h, n) {
  const rs = hubLines(me, h), ls = hubChiefsOf(me, h), y = yearOf(g.m), wk = rs.reduce((t, r) => t + routeWork(g, me, r), 0);
  n = Math.max(1, Math.min(rs.length, n));
  const k = Math.max(0, ls.length - n), weak = ls.slice().sort((a, b) => staffQ(g, me, a) - staffQ(g, me, b)).slice(0, k);
  const hire = Math.max(0, n - ls.length), pay = rs.length ? marketPay('line', 3, W.airports[rs[0].a].cc, y) : 0;
  return { cur: ls.length, n, routes: rs.length, fire: k, hire, work: wk / n, reach: lineReach(wk / n), cover: Math.min(rs.length, n * 6),
    sev: weak.reduce((t, p) => t + p.sal * 3, 0), pay: hire * pay, save: weak.reduce((t, p) => t + p.sal, 0) };
}
export function setLineChiefs(g, me, h, n) {
  const p0 = lineChiefPlan(g, me, h, n), q = staffQ(g, me, h), out = { fired: [], hired: [] };
  n = p0.n;
  let ls = hubChiefsOf(me, h);
  if (ls.length > n) {
    const order = ls.slice().sort((a, b) => staffQ(g, me, a) - staffQ(g, me, b)), k = ls.length - n;
    if (rng(g) < (1 - q) * 0.4 && order.length > k) { const i = Math.floor(rng(g) * k), j = k + Math.floor(rng(g) * (order.length - k)); [order[i], order[j]] = [order[j], order[i]]; }   // misstag
    for (const p of order.slice(0, k)) { fireStaff(g, me, p.id); out.fired.push(p); }
    for (const p of order.slice(k)) { p.mor = Math.max(0, p.mor - 8); }
  }
  ls = hubChiefsOf(me, h);
  for (const p of ls) for (const rid of [...(p.xr || [])]) unassignRoute(g, me, p.id, rid);   // allt fördelas om nedan
  while (ls.length < n) {   // nya chefer på de största linjerna utan chef
    const r = hubLines(me, h).filter((x) => !lineChief(me, x.id)).sort((a, b) => (b.st ? b.st.rev : 0) - (a.st ? a.st.rev : 0))[0];
    if (!r) break;
    const cs = candidates(g, me, 'line', r.id), c = rng(g) < 0.4 + 0.6 * q ? bestCandidate(g, me, 'line', r.id) : cs[Math.floor(rng(g) * cs.length)];
    const p = c && hireStaff(g, me, c, h.hs || r.mgr || 'bal'); if (!p) break;
    out.hired.push(p); ls = hubChiefsOf(me, h);
  }
  for (const r of hubLines(me, h).filter((x) => !lineChief(me, x.id)).sort((a, b) => routeWork(g, me, b) - routeWork(g, me, a))) {
    const p = ls.filter((x) => routesOf(x).length < 6).sort((a, b) => lineWork(g, me, a) - lineWork(g, me, b))[0];
    if (p) assignRoute(g, me, p.id, r.id);
  }
  h.lc = n; delete h.sp;
  return out;
}
// Svaga linjechefer (användaren 2026-12-22): hubbchefen föreslår att byta ut dem efter tre svaga månader i rad, högst tre åt gången.
// Hubbchefen lägger förslaget; med administrationens tidsgräns (me.autoRep) byts chefen ut automatiskt i stället.
function weakAdvice(g, me, c) {
  const busy = new Set((g.advice || []).filter((a) => a.kind === 'replace').map((a) => a.s));
  let n = 0;
  for (const p of (me.staff || []).filter((x) => x.role === 'line' && (x.wk || 0) >= 3 && !busy.has(x.id))) {
    const r = me.routes.find((x) => x.id === p.at), h = r && hubChief(me, routeHub(me, r));
    if (me.autoRep && p.wk < me.autoRep - 1) continue;   // administrationens tidsgräns sköter det
    c.push({ kind: 'replace', s: p.id, st: 'weak', ...(h ? { by: h.id } : {}), w: 2.4 });
    if (++n >= 3) break;
  }
}
// Administrationen om hubbcheferna: anställa där det saknas, byta ut svaga, höja lönen för bra som annars kan lockas bort.
function adminStaffAdvice(g, me, y, c) {
  for (const ap of hubsOf(me)) {
    const h = hubChief(me, ap), n = me.routes.filter((r) => routeHub(me, r) === ap).length;
    if (!h) { if (n >= 3) c.push({ kind: 'hire', role: 'hub', ap, n, w: 2.5 }); continue; }
    const st = staffState(g, me, h), mkt = marketPay('hub', h.sk, h.cc, y);
    if ((st === 'top' || st === 'good') && h.sal < mkt * 0.88) c.push({ kind: 'pay', s: h.id, ap, amt: Math.round(mkt * DEV_PAY), w: 2 });
    // svag hubbchef (användaren 2026-12-20): föreslå att byta ut hen när det finns en klart bättre kandidat; du bestämmer
    if (st === 'weak') { const b = bestCandidate(g, me, 'hub', ap); if (b && b.sk >= h.sk + 0.5) c.push({ kind: 'replace', s: h.id, ap, st, w: 2.8 }); }
  }
}
// Administrationen om flottan: gamla eller slitna plan som behöver ersättas, och fulla linjer som behöver fler plan.
export function successor(g, t, y) {
  const list = W.typeList.filter((x) => typeAvail(x, y) && x.size === t.size && x.range >= t.range * 0.8);
  const fair = W.typeList.filter((x) => typeAvail(x, y) && reasonableSucc(t, x));   // annars en rimlig storlek, aldrig 727 → 747
  return (list.length ? list : fair.length ? fair : W.typeList.filter((x) => typeAvail(x, y))).sort((a, b) => Math.abs(a.seats - t.seats) - Math.abs(b.seats - t.seats) || b.from - a.from)[0];
}
// Ungefär vad ett nytt plan sparar per månad i bränsle, underhåll och besättning mot det gamla (på planets linje).
export function renewSaving(g, me, p, t, y) {
  const r = me.routes.find((x) => x.id === p.r), A = W.airports[r ? r.a : me.home], B = W.airports[r ? r.b : me.home];
  const d = r ? distKm(A, B) : 1200, o = W.types[p.t];
  const trips = Math.min(maxTrips(d, o, y), maxTrips(d, t, y)) * 4.345 * 0.8;
  const c1 = costPerTrip(o, d, A, B, y, me, (g.m - p.built) / 12), c2 = costPerTrip(t, d, A, B, y, me, 0);
  const per = (c) => c.fuel + c.maint + c.crew;
  return Math.max(0, Math.round((per(c1) - per(c2) * o.seats / Math.max(1, t.seats)) * trips));
}
/* ---------- Ersättare och lediga plan (användaren 2026-12-19, ersätter flottchefen) ----------
   Du beställer en ersättare för ett plan under Flotta. Det nya planet bär p.rep (planet det ersätter) och p.for (linjen):
   när det levereras tar det över linjen och det gamla blir ledigt, så att du kan sälja det eller sätta in det på en ny linje.
   Cheferna rör inte planen, men en linje- eller hubbchef kan be att få ett ledigt plan till en linje där efterfrågan finns. */
function attachPlane(g, al, p, r) { if (p.r === r.id) return; detachPlane(g, al, p); p.r = r.id; if (!r.planes.includes(p.id)) r.planes.push(p.id); }
// Beställ en ersättare (motsvarande plan som säljs nu), betalt på sättet pay (lease/loan/cash). Ger planet eller felkod som buyNew.
export function orderReplacement(g, me, pid, pay, sell = false, tt = null) {
  const old = me.fleet.find((x) => x.id === pid), t = old && (tt || replacementType(g, me, old));
  if (!old || !t || old.del > g.m || me.fleet.some((x) => x.rep === pid)) return 'gone';
  // Ersätt och sälj (användaren 2026-12-19): försäljningen av det gamla räknas in i köpet, inte först efteråt
  const res = buyNew(g, me, t, 1, old.preset === 'max' ? 'std' : old.preset, pay, sell ? Math.max(0, saleNet(g, me, old)) : 0);
  if (!Array.isArray(res)) return res;
  res[0].rep = old.id; if (old.r) res[0].for = old.r; if (sell) res[0].rs = 1;
  fleetDeliver(g, me, yearOf(g.m), []);   // levereras direkt: tar över linjen nu
  return res[0];
}
// Plan som en typ kan ersätta (användaren 2026-12-19, Köp nytt plan): typen är deras ersättare och planet är gammalt,
// slitet eller tillverkas inte längre. Äldst först. from: bara plan av den typen (knappen på plantypen under Flotta).
export function replaceable(g, me, t, from = null) {
  const y = yearOf(g.m), repl = new Set(me.fleet.filter((x) => x.rep).map((x) => x.rep));
  return me.fleet.filter((p) => p.r && (!from || p.t === from) && !(p.del > g.m) && !(p.lent > g.m) && !repl.has(p.id)
      && ((g.m - p.built) / 12 >= 15 || p.cond < 0.7 || !typeAvail(W.types[p.t], y)) && replacementType(g, me, p)?.id === t.id)
    .sort((a, b) => a.built - b.built || a.cond - b.cond);
}
// Köp n ersättare av typen t för de äldsta planen den kan ersätta (from: bara av den typen); sell: det gamla säljs direkt.
export function orderReplacements(g, me, t, n, pay, sell, from = null) {
  const out = [];
  for (const p of replaceable(g, me, t, from).slice(0, n)) { const r = orderReplacement(g, me, p.id, pay, sell); if (typeof r === 'string') return out.length ? out : r; out.push(r); }
  return out;
}
// Konkurrera, stanna eller skifta (användaren 2026-12-19): hubbchefen går igenom navets linjer med linjecheferna.
//   1. En halvtom linje och en full linje: flytta ett plan till den fulla.
//   2. En linje som går med förlust: lägga ned den och öppna en bättre från navet med samma plan; linjechefen följer med.
// Kan linjen ta marknadsandelar med priset (främsta orsaken är pris, kännedom, rykte eller service) rekommenderas Konkurrera
// (sänk priset 8 %), annars Skifta. Stanna = gör ingenting. En sämre hubbchef räknar fel på den nya linjens vinst.
export function shiftIdea(g, me, h) {
  const y = yearOf(g.m), mo = monthOf(g.m), q = staffQ(g, me, h);
  const byR = new Map(); for (const x of me.fleet) if (x.r) { const l = byR.get(x.r); if (l) l.push(x); else byR.set(x.r, [x]); }   // planen per linje (prestanda)
  const rs = me.routes.filter((r) => routeHub(me, r) === h.at && r.st && r.st.m >= g.m - 1 && !offSeason(r, mo) && g.m - r.since >= 4);
  const comp = (r) => { const top = diagnose(g, me, r)[0]; return !!top && ['price', 'aware', 'rep', 'service'].includes(top.k); };
  const full = rs.filter((r) => r.st.load >= 0.9 && r.st.profit > 0 && r.freq >= routeMaxFreq(g, me, r) && !(r.nm > g.m)).sort((a, b) => b.st.load - a.st.load);
  // lågsäsong (användaren 2026-12-19): en pausad säsongslinje eller en linje under 85 % av årssnittet lånar ut ett plan
  const low = (r) => { if (offSeason(r, mo)) return true; const s = marketInfo(g, r.a, r.b).season; return s[mo] < s.reduce((t, v) => t + v, 0) / 12 * 0.85; };
  const paused = me.routes.filter((r) => routeHub(me, r) === h.at && offSeason(r, mo) && r.planes.length >= 2);
  // säsong igen (användaren 2026-12-19): en full linje i högsäsong får tillbaka ett plan från linjen med lägst beläggning,
  // helst av samma typ som linjen flyger (det som lånades ut)
  const peak = (r) => { const s = marketInfo(g, r.a, r.b).season; return !!r.sea || s[mo] > s.reduce((t, v) => t + v, 0) / 12 * 1.1; };
  const weak = [...paused, ...rs.filter((r) => r.planes.length >= 2 && (r.st.load < 0.75 || (r.st.load < 0.8 && low(r)) || (r.mgr === 'agg' && r.st.load < 0.65)))].sort((a, b) => (a.st ? a.st.load : 0) - (b.st ? b.st.load : 0));
  for (const s of full) {
    const pk = peak(s), types = new Set((byR.get(s.id) || []).map((x) => x.t));
    const from = pk ? [...weak, ...rs.filter((r) => r !== s && r.planes.length >= 2 && r.st.load < 0.8 && !weak.includes(r)).sort((a, b) => a.st.load - b.st.load)] : weak;
    for (const w of from) {
      const ok = (byR.get(w.id) || []).filter((x) => !(x.del > g.m) && !(x.lent > g.m) && flyOk(W.types[x.t], W.airports[s.a], W.airports[s.b], y));
      const p = ok.find((x) => types.has(x.t)) || ok[0];
      if (!p) continue;
      // ingen pendling (snabbtest 2026-12-19): källan ska ha plats kvar efteråt och den fulla linjen inte bli halvtom
      const seat = (r) => (byR.get(r.id) || []).filter((x) => !(x.del > g.m)).reduce((t, x) => t + W.types[x.t].seats, 0), ps = W.types[p.t].seats;
      const after = w.st && !offSeason(w, mo) ? w.st.load * seat(w) / Math.max(1, seat(w) - ps) : 0, there = s.st.load * seat(s) / (seat(s) + ps);
      if (after > 0.85 || there < 0.6) continue;
      const sea = low(w), c = pk ? 'peak' : sea ? 'season' : null;
      return { kind: 'shift', r: w.id, to: s.id, pl: p.id, n: w.st ? Math.round(w.st.load * 100) : 0, f: Math.round(s.st.load * 100), rec: !sea && !pk && comp(w) ? 'comp' : 'shift', ...(c ? { c } : {}), by: h.id };
    }
  }
  const newLine = (planes) => bestNewLine(g, me, h.at, planes, y);
  const err = 1 + (rng(g) - 0.45) * 0.6 * (1 - q);
  // lägga ned en linje som går dåligt till förmån för en ny med samma plan
  const bad = rs.filter((r) => r.st.load < 0.62 && (r.loss >= 2 || r.st.profit < 0) && g.m - r.since >= 6).sort((a, b) => a.st.profit - b.st.profit)[0];
  const planes = bad ? (byR.get(bad.id) || []).filter((x) => !(x.del > g.m)) : [];
  const best = planes.length ? newLine(planes) : null;
  if (best && best.pr > Math.max(0, bad.st.profit) + Math.abs(bad.st.profit) * 0.5) return { kind: 'shift', r: bad.id, b: best.b, f: best.f, pr: Math.round(best.pr * err), n: Math.round(bad.st.load * 100), rec: comp(bad) ? 'comp' : 'shift', by: h.id };
  // för låg beläggning (användaren 2026-12-20): ett av linjens plan öppnar en ny linje, resten stannar
  // aggressiv och ändå under 65 % (användaren 2026-12-20): priset räcker inte, planet behövs bättre någon annanstans
  const thin = rs.filter((r) => r.st.load < (r.mgr === 'agg' ? 0.65 : 0.6) && g.m - r.since >= (r.mgr === 'agg' ? 3 : 6) && !low(r) && (byR.get(r.id) || []).filter((x) => !(x.del > g.m) && !(x.lent > g.m)).length >= 2).sort((a, b) => a.st.load - b.st.load);
  for (const w of thin) {
    const ps = (byR.get(w.id) || []).filter((x) => !(x.del > g.m) && !(x.lent > g.m)).sort((a, b) => W.types[a.t].seats - W.types[b.t].seats);
    const p = ps[ps.length - 1], best = newLine([p]);
    const seat = ps.reduce((t, x) => t + W.types[x.t].seats, 0), after = w.st.load * seat / Math.max(1, seat - W.types[p.t].seats);
    if (after > 0.95) continue;   // linjen ska klara sig med planen som är kvar
    // varken en full linje (ovan) eller en ny linje lönar sig för planet (användaren 2026-12-20): sälja det
    if (!best || best.pr <= 0) return { kind: 'sell', r: w.id, pl: p.id, pr: Math.round(saleNet(g, me, p)), n: Math.round(w.st.load * 100), by: h.id, w: 3 };
    return { kind: 'shift', r: w.id, pl: p.id, b: best.b, f: best.f, pr: Math.round(best.pr * err), n: Math.round(w.st.load * 100), rec: 'shift', c: 'open', by: h.id };
  }
  return null;
}
// Bästa nya linjen från navet för de här planen: resmål, turer och kalkyl per månad (planen ska klara sträckan).
function bestNewLine(g, me, hub, planes, y, skip, lim = 8) {
  const A = W.airports[hub], t = W.types[planes[0].t];
  let best = null;
  for (const c of routeCandidates(g, me, hub, lim)) {
    const B = W.airports[c.ap];
    if ((skip && skip.has(c.ap)) || !planes.every((p) => flyOk(W.types[p.t], A, B, y)) || me.routes.some((r) => (r.a === hub && r.b === c.ap) || (r.b === hub && r.a === c.ap))) continue;
    const prices = suggestPrices(hub, c.ap, y), per = maxTrips(distKm(A, B), t, y) * planes.length;
    for (let f = 1; f <= Math.min(per, 40); f++) { const e = routeEstimate(g, me, hub, c.ap, t.id, planes[0].preset || 'std', f, prices); if (!best || e.profit > best.pr) best = { b: c.ap, f, pr: e.profit, load: e.load }; }
  }
  return best;
}
// Lediga plan (optimering 2026-12-20): hubbchefen föreslår en ny linje från navet för ett plan som står still.
function useAdvice(g, me, y, c) {
  const idle = idlePlanes(g, me).filter((p) => !p.for);
  for (const p of me.fleet) { if (p.r) delete p.idle; }
  for (const p of idle) p.idle = (p.idle || 0) + 1;   // månader utan linje
  if (!idle.length) return;
  const mine = (g.advice || []).filter((a) => a.kind === 'use' || a.kind === 'sell' || a.kind === 'alloc'), taken = new Set(mine.map((a) => a.pl)), dest = new Set(mine.filter((a) => a.kind === 'use').map((a) => a.ap + '>' + a.b));
  const hs = (me.staff || []).filter((p) => p.role === 'hub' && !sickNow(g, p) && rng(g) < 0.35 + 0.6 * staffQ(g, me, p));
  if (!hs.length) return;
  // en befintlig linje som behöver planet (full, lönsam, inga fler turer med planen den har): allocAdvice sätter in det
  const needy = me.routes.filter((r) => r.st && r.st.m >= g.m - 1 && r.st.load >= 0.9 && r.st.profit > 0 && r.freq >= routeMaxFreq(g, me, r));
  // varje plan provas på alla nav (bästa hubbchefen först); upp till tre plan per hubbchef och månad
  for (const p of idle.filter((x) => !taken.has(x.id)).slice(0, 3 * hs.length)) {
    if (needy.some((r) => allocOk(g, me, p, r))) continue;
    let best = null, by = null;
    for (const h of hs.slice().sort((a, b) => staffQ(g, me, b) - staffQ(g, me, a))) {
      const skip = new Set([...dest].filter((z) => z.startsWith(h.at + '>')).map((z) => z.split('>')[1]));
      const b = bestNewLine(g, me, h.at, [p], y, skip, 16);
      if (b && b.pr > 0 && (!best || b.pr > best.pr)) { best = { ...b, ap: h.at }; by = h; if (b.pr > 0) break; }
    }
    if (best) { dest.add(best.ap + '>' + best.b); c.push({ kind: 'use', pl: p.id, ap: best.ap, b: best.b, f: best.f, pr: Math.round(best.pr), n: Math.round((best.load || 0) * 100), by: by.id, w: 3 }); continue; }
    // varken en befintlig linje eller en ny linje lönar sig (användaren 2026-12-20): ett gammalt plan kan ha blivit olönsamt
    // av bränsle och service per resenär. Förslag att sälja det (flottan: administrationen, annars hubbchefen).
    const ac = admChief(me);
    c.push({ kind: 'sell', pl: p.id, pr: Math.round(saleNet(g, me, p)), by: (ac && !sickNow(g, ac) ? ac : hs[0]).id, w: 3 });
  }
}
// Nytt nav (användaren 2026-12-20): administrationen föreslår ett nav där underlaget är störst, som hubbchefen föreslår linjer.
// Kalkyl: de tre bästa nya linjerna därifrån (plan leasade) minus navets kostnad per månad. Högst ett förslag åt gången.
export function hubIdea(g, me, y) {
  const best = [], cities = new Set(hubsOf(me).map((h) => W.airports[h].city));   // inte i en stad där bolaget redan har ett nav
  const list = W.apList.filter((a) => a.size >= 3 && !cities.has(a.city) && !hubBlock(g, me, a.id)).sort((a, b) => b.size - a.size || (W.cities[b.city].pop || 0) - (W.cities[a.city].pop || 0)).slice(0, 16);
  for (const a of list) {
    const cs = routeCandidates(g, me, a.id, 6), A = W.airports[a.id];
    let tot = 0, n = 0;
    for (const c of cs.slice(0, 3)) {
      const B = W.airports[c.ap], d = distKm(A, B), t = bestType(d, A, B, y, Math.max(60, Math.min(300, c.gap / 30)));
      if (!t) continue;
      const pr = suggestPrices(a.id, c.ap, y), per = maxTrips(d, t, y);
      let v = -Infinity;
      for (const f of [Math.max(1, Math.round(per / 2)), per, per * 2]) { const e = routeEstimate(g, me, a.id, c.ap, t.id, 'std', f, pr); v = Math.max(v, e.net - leaseFee(t, f > per ? 2 : 1, y) * (f > per ? 2 : 1)); }
      if (v > 0) { tot += v; n++; }
    }
    const hc = hubCost(a.id, y), net = tot - hc.month;
    if (n >= 2 && net > 0) best.push({ ap: a.id, pr: Math.round(net), n: cs.filter((c) => c.gap > 0).length, p: Math.round(cs.reduce((t2, c) => t2 + Math.max(0, c.gap), 0)), amt: Math.round(hc.one) });
  }
  return best.sort((a, b) => b.pr - a.pr)[0] || null;
}
function newHubAdvice(g, me, y, c) {
  if (me.routes.length < 6 || (me.hubs || []).length >= 6 || (g.advice || []).some((a) => a.kind === 'hub')) return;
  const ac = admChief(me), q = ac ? staffQ(g, me, ac) : 0.3;
  if (monthOf(g.m) % 3 !== 0 || (ac && sickNow(g, ac)) || rng(g) > 0.3 + 0.6 * q) return;   // en gång i kvartalet ser administrationen över näten
  if (me.routes.length / hubsOf(me).length < 10) return;   // navet har plats för fler linjer: först dem
  const x = hubIdea(g, me, y);
  if (x && me.cash > x.amt) c.push({ kind: 'hub', ...x, ...(ac ? { by: ac.id } : {}), w: 2.5 });
}
// Samordning mellan nav (användaren 2026-12-20): med flera nav flyttar administrationen ett plan från en halvtom linje i ett nav
// till en full linje i ett annat, när navets egen hubbchef inte har något plan att ge. Planet ska klara sträckan.
function crossHubAdvice(g, me, y, c) {
  const ac = admChief(me);
  if (!ac || sickNow(g, ac) || hubsOf(me).length < 2 || rng(g) > 0.3 + 0.6 * staffQ(g, me, ac)) return;
  const mo = monthOf(g.m), live = (r) => r.st && r.st.m >= g.m - 1 && !offSeason(r, mo);
  const byR = new Map(); for (const x of me.fleet) if (x.r && !(x.del > g.m) && !(x.lent > g.m)) { const l = byR.get(x.r); if (l) l.push(x); else byR.set(x.r, [x]); }
  const seat = (r) => (byR.get(r.id) || []).reduce((t, x) => t + W.types[x.t].seats, 0);
  const full = me.routes.filter((r) => live(r) && r.st.load >= 0.93 && r.st.profit > 0 && r.freq >= routeMaxFreq(g, me, r) && !(r.nm > g.m)).sort((a, b) => b.st.load - a.st.load).slice(0, 5);
  const weak = me.routes.filter((r) => live(r) && r.st.load < 0.7 && (byR.get(r.id) || []).length >= 2 && g.m - r.since >= 4).sort((a, b) => a.st.load - b.st.load);
  const busy = new Set((g.advice || []).filter((a) => a.kind === 'shift').flatMap((a) => [a.r, a.to]));
  for (const s of full) {
    if (busy.has(s.id)) continue;
    for (const w of weak) {
      if (busy.has(w.id) || routeHub(me, w) === routeHub(me, s)) continue;   // inom navet: hubbchefens sak
      const p = (byR.get(w.id) || []).filter((x) => flyOk(W.types[x.t], W.airports[s.a], W.airports[s.b], y)).sort((a, b) => W.types[b.t].seats - W.types[a.t].seats)[0];
      if (!p) continue;
      const ps = W.types[p.t].seats, after = w.st.load * seat(w) / Math.max(1, seat(w) - ps), there = s.st.load * seat(s) / (seat(s) + ps);
      if (after > 0.85 || there < 0.6) continue;
      busy.add(s.id); busy.add(w.id);
      c.push({ kind: 'shift', r: w.id, to: s.id, pl: p.id, n: Math.round(w.st.load * 100), f: Math.round(s.st.load * 100), rec: 'shift', by: ac.id, w: 3 });
      break;
    }
  }
}
// Kampanjer (användaren 2026-12-20): linjechefen föreslår den kampanj som passar när linjen inte fylls.
// Få känner till bolaget i ena landet → reklam där i tre månader. Annars, när priset är problemet → rabatt på linjen i tre månader.
export const CAMP_PCT = 20, CAMP_MO = 3;
function campAdvice(g, me, y, c) {
  if ((me.staff || []).some((x) => x.sv)) return;   // sparordern gäller: inga nya kampanjer förrän läget är lugnt igen
  const live = new Set((g.advice || []).filter((a) => a.kind === 'camp').map((a) => a.r)), ads = new Set((g.advice || []).filter((a) => a.kind === 'camp' && a.cc).map((a) => a.cc));
  for (const r of me.routes) {
    if (live.has(r.id) || !r.st || r.st.m < g.m - 1 || r.st.load >= 0.72 || g.m - r.since < 3 || (r.promo && r.promo.until > g.m) || offSeason(r, monthOf(g.m)) || (r.ca && g.m - r.ca < 6)) continue;
    const p = lineChief(me, r.id);
    if (!p || sickNow(g, p) || rng(g) > 0.15 + 0.35 * staffQ(g, me, p)) continue;
    const ca = W.airports[r.a].cc, cb = W.airports[r.b].cc, aw = [[ca, me.aware[ca] || 0], [cb, me.aware[cb] || 0]].sort((x, z) => x[1] - z[1])[0];
    r.ca = g.m;
    // reklam gäller ett helt land: hubbchefen föreslår den (en per land), linjechefen priskampanjen (användaren 2026-12-20)
    const hc = hubChief(me, routeHub(me, r));
    if (aw[1] < 0.4 && !(me.camp && me.camp[aw[0]] > g.m)) { if (!ads.has(aw[0])) { ads.add(aw[0]); c.push({ kind: 'camp', r: r.id, c: 'aware', cc: aw[0], n: Math.round(aw[1] * 100), p: campaignCost(g, aw[0], CAMP_MO), by: (hc && !sickNow(g, hc) ? hc : p).id, w: 2 }); } }
    else if (!me.cs || me.cs === 'agg') c.push({ kind: 'camp', r: r.id, c: 'promo', n: Math.round(r.st.load * 100), p: CAMP_PCT, by: p.id, w: 2 });
  }
}
// Motdrag mot nätverksbolag (användaren 2026-12-20): när ett större bolags byten tar resenärer från linjen märker linjechefen
// det och räknar på fyra motdrag: priskampanj (−20 % i tre månader), prisjustering (under konkurrenternas snitt), högre service
// (hela bolaget) eller egen bytesservice (vänta/omboka). Hen föreslår det som väntas ge mest per månad; en svagare chef räknar fel oftare.
// Kalkylen: priselasticitet −1,6 (som routeEstimate), lediga platser sätter taket, och de resenärer som går till bytet minskar
// med priset (^1,5) och servicen (se transfers). Ger { c, n, p, pr, amt } eller null.
export const CR_STEPS = [-15, -5, 0, 5, 15];
export function rivalMoves(g, me, r) {
  const st = r.st; if (!st || !st.cxn || !st.pax) return [];
  const y = yearOf(g.m), n = st.cxn, pax = st.pax, fare = st.rev / pax, free = Math.max(0, st.seats * 0.97 - pax), out = [];
  const lift = (f) => ({ gain: Math.min(free, pax * (Math.pow(f, -1.6) - 1) + n * (1 - Math.pow(f, 1.5))) });
  if (!(r.promo && r.promo.until > g.m) && !(me.staff || []).some((x) => x.sv)) { const { gain } = lift(1 - CAMP_PCT / 100); out.push({ c: 'promo', p: Math.round(gain), pr: Math.round((pax + gain) * fare * (1 - CAMP_PCT / 100) - pax * fare), mo: CAMP_MO }); }
  const pf = priceStep(g, me, r);
  if (pf < 0.999) { const { gain } = lift(pf); out.push({ c: 'price', p: Math.round(gain), pr: Math.round((pax + gain) * fare * pf - pax * fare), f: Math.round((1 - pf) * 100) }); }
  const sv = me.inv.service ?? 2;
  if (sv < 4) {
    const back = Math.min(free, n * (1 - (1 + 0.15 * (sv - 2)) / (1 + 0.15 * (sv - 1))));
    const cost = Math.max(0, (invCost(me, 'service', sv + 1) || 0) - (invCost(me, 'service', sv) || 0));
    out.push({ c: 'service', p: Math.round(back), pr: Math.round(back * fare - cost), amt: Math.round(cost) });
  }
  const pol = connPolicy(me, y);
  if (st.xfer && (!pol.w || !pol.b)) {
    const add = pol.b ? 1.15 : 1.1, c1 = (pol.b ? 3 : 2) * yieldIdx(y), all = (me.last && me.last.xfer) || st.xfer;
    const more = all * (add - 1) * 0.7, back = Math.min(free, st.xfer * (add - 1) * 0.7 + n * 0.1);
    out.push({ c: 'conn', p: Math.round(back), pr: Math.round(more * fare * 0.7 - (all + more) * c1), amt: Math.round((all + more) * c1), w: pol.b ? 1 : 0 });
  }
  // bolagets strategi gäller: priskampanj och sänkt pris bara när den är aggressiv
  return out.filter((x) => !me.cs || me.cs === 'agg' || (x.c !== 'promo' && x.c !== 'price')).sort((a, b) => b.pr - a.pr);
}
// Prisjusteringen: ett steg under konkurrenternas snittpris (r.cr), eller 8 % när ingen flyger samma linje direkt.
function priceStep(g, me, r) {
  const rv = marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== me.id && x.al.owner !== me.id && x.r.st);
  if (!rv.length || !lineChief(me, r.id)) return 0.92;
  const cur = r.cr ?? Math.round(((STRAT_K[r.mgr] ?? 1) - 1) * 100), nx = CR_STEPS.filter((v) => v < cur).pop();
  return nx == null ? 1 : (1 + nx / 100) / (1 + cur / 100);
}
function rivalAdvice(g, me, y, c) {
  const busy = new Set((g.advice || []).filter((a) => a.kind === 'rival').map((a) => a.r));
  for (const r of me.routes) {
    const st = r.st;
    if (busy.has(r.id) || !st || st.m < g.m - 1 || !st.cxn || st.cxn < Math.max(20, st.pax * 0.02) || (r.cxm && g.m - r.cxm < 6) || g.m - r.since < 4) continue;
    const rival = g.al[st.cxa];
    if (!rival || rival.dead || rival.owner === me.id || rival.routes.length <= me.routes.length) continue;   // bara större bolag
    const p = lineChief(me, r.id);
    if (!p || sickNow(g, p)) continue;
    const q = staffQ(g, me, p);
    if (rng(g) > 0.3 + 0.6 * q) continue;   // en bättre chef märker det oftare
    r.cxm = g.m;
    const s = { rs: (g.seed ^ Math.imul(g.m + 3, 2654435761) ^ hashStr(r.id + 'cx')) | 0 };
    const ms = rivalMoves(g, me, r).map((m) => ({ ...m, v: m.pr * (1 + (rng(s) - 0.5) * 0.8 * (1 - q)) })).sort((a, b) => b.v - a.v);
    const best = ms[0];
    if (!best || best.v <= 0) continue;
    c.push({ kind: 'rival', r: r.id, al: rival.id, c: best.c, n: st.cxn, p: best.p, pr: best.pr, ...(best.amt ? { amt: best.amt } : {}), ...(best.f ? { f: best.f } : {}), by: p.id, w: 2.5 });
  }
}
// Genomför valet: comp sänker priset, shift flyttar planet eller lägger om linjen. Ger den nya linjen, true eller null.
export function doShift(g, me, a, how) {
  const r = me.routes.find((x) => x.id === a.r), y = yearOf(g.m);
  if (!r) return null;
  if (how === 'comp') { for (const c of CLS) if (r.p[c]) r.p[c] = Math.round(r.p[c] * 0.92); if (lineChief(me, r.id) && !me.cs) r.mgr = 'agg'; return true; }
  if (how !== 'shift') return null;
  if (a.to) {
    const s = me.routes.find((x) => x.id === a.to), p = me.fleet.find((x) => x.id === a.pl && x.r === r.id);
    if (!s || !p || !flyOk(W.types[p.t], W.airports[s.a], W.airports[s.b], y)) return null;
    detachPlane(g, me, p); allocPlane(g, me, p, s);
    if (me.routes.includes(r)) { r.freq = Math.max(1, Math.min(r.freq, bestFreq(g, me, r))); r.nm = g.m + 6; }   // källan ber inte om planet tillbaka på ett halvår
    return true;
  }
  if (!a.b || me.routes.some((x) => (x.a === routeHub(me, r) && x.b === a.b) || (x.b === routeHub(me, r) && x.a === a.b))) return null;
  if (a.pl) {   // ett plan härifrån öppnar en ny linje; linjen finns kvar med resten
    const p = me.fleet.find((x) => x.id === a.pl && x.r === r.id), hub = routeHub(me, r);
    if (!p || !flyOk(W.types[p.t], W.airports[hub], W.airports[a.b], y)) return null;
    detachPlane(g, me, p);
    const nr = addRoute(g, me, hub, a.b, [p.id], a.f || 1, suggestPrices(hub, a.b, y));
    if (me.routes.includes(r)) { r.freq = Math.max(1, Math.min(r.freq, routeMaxFreq(g, me, r), bestFreq(g, me, r))); r.nm = g.m + 6; }
    return nr;
  }
  const hub = routeHub(me, r), ids = me.fleet.filter((x) => x.r === r.id).map((x) => x.id), lc = lineChief(me, r.id), mgr = r.mgr;
  closeRoute(g, me, r.id);
  const nr = addRoute(g, me, hub, a.b, ids, a.f || 1, suggestPrices(hub, a.b, y));
  if (!nr) return null;
  if (lc) { if (lc.at === r.id) lc.at = nr.id; else if (lc.xr) lc.xr = lc.xr.map((x) => (x === r.id ? nr.id : x)); nr.mgr = mgr || 'bal'; }
  return nr;
}
// Ersätt flera markerade plan (användaren 2026-12-19, Flotta): typer som går att köpa och klarar allas linjer
// (räckvidd och bana för den svåraste linjen), närmast planens platser först.
export function commonTypes(g, me, ids) {
  const y = yearOf(g.m), ps = ids.map((id) => me.fleet.find((p) => p.id === id)).filter(Boolean);
  if (!ps.length) return [];
  const rs = ps.map((p) => me.routes.find((r) => r.id === p.r)).filter(Boolean), seats = ps.reduce((s, p) => s + W.types[p.t].seats, 0) / ps.length;
  const list = W.typeList.filter((t) => typeAvail(t, y) && rs.every((r) => flyOk(t, W.airports[r.a], W.airports[r.b], y)))
    .sort((a, b) => Math.abs(a.seats - seats) - Math.abs(b.seats - seats) || b.from - a.from);
  // först den ersättare som flest av planen skulle få en och en (2026-12-22: t.ex. jet för turboprop på långa eller fulla linjer)
  const cnt = new Map(); for (const p of ps) { const t = replacementType(g, me, p); if (t) cnt.set(t.id, (cnt.get(t.id) || 0) + 1); }
  const top = [...cnt].sort((a, b) => b[1] - a[1])[0], i = top ? list.findIndex((t) => t.id === top[0]) : -1;
  if (i > 0) list.unshift(list.splice(i, 1)[0]);
  return list;
}
// Plan som kan markeras för ersättning: på en linje, levererade, inte utlånade, ingen ersättare på väg.
export function replaceablePlanes(g, me) {
  const repl = new Set(me.fleet.filter((x) => x.rep).map((x) => x.rep));
  return me.fleet.filter((p) => p.r && !(p.del > g.m) && !(p.lent > g.m) && !repl.has(p.id));
}
// Köp ersättare av typen t till de markerade planen; sell: de gamla säljs direkt. Stannar vid första felet.
export function replaceMany(g, me, ids, t, pay, sell) {
  const out = [];
  for (const id of ids) { const r = orderReplacement(g, me, id, pay, sell, t); if (typeof r === 'string') return out.length ? out : r; out.push(r); }
  return out;
}
// Från propeller till jet (användaren 2026-12-22): kolvmotorplan ersätts alltid med nyare (jet om linjen klarar det), och ett turbopropplan
// ersätts med ett jetplan (som ett 737-liknande) när linjen är lång (över 600 km) eller full (beläggning minst 85 %) och banorna räcker.
// Storleken efter efterfrågan: platser ungefär som resenärerna per tur, minst som det gamla planet.
function jetUpgrade(g, o, r, A, B, y) {
  if (o.size !== 'prop' && o.size !== 'turbo') return null;
  const d = distKm(A, B), load = r.st ? r.st.load : 0;
  if (o.size === 'turbo' && d < 600 && load < 0.85) return null;
  const perTrip = r.st && r.st.pax && r.freq ? r.st.pax / Math.max(1, r.freq * 8.69) : o.seats * load;
  const want = Math.max(o.seats, perTrip * (load >= 0.85 ? 1.3 : 1.1));
  const jets = W.typeList.filter((t) => typeAvail(t, y) && (t.size === 'jet' || t.size === 'region') && flyOk(t, A, B, y));
  if (!jets.length) return null;
  return jets.sort((a, b) => Math.abs(a.seats - want) - Math.abs(b.seats - want) || b.from - a.from)[0];
}
// Ersättaren: motsvarande plan som går att köpa nu (samma storlek och räckvidd, närmast i platser) och som klarar linjen.
export function replacementType(g, me, p) {
  const y = yearOf(g.m), r = p.r && me.routes.find((x) => x.id === p.r), o = W.types[p.t];
  const A = W.airports[r ? r.a : me.home], B = W.airports[r ? r.b : me.home];
  if (r && hasFleetPref(me)) {   // styrelsens planval: närmast i platser bland de typer som passar valet
    const pl = prefTypes(g, me, A, B, y, W.typeList.filter((t) => typeAvail(t, y) && flyOk(t, A, B, y)));
    if (pl.length) return pl.slice().sort((a, b) => Math.abs(a.seats - o.seats) - Math.abs(b.seats - o.seats) || b.from - a.from)[0];
  }
  const up = r && jetUpgrade(g, o, r, A, B, y); if (up) return up;
  const best = successor(g, o, y);
  if (best && (!r || flyOk(best, A, B, y))) return best;
  const ok = W.typeList.filter((t) => typeAvail(t, y) && (!r || flyOk(t, A, B, y))), fair = ok.filter((t) => reasonableSucc(o, t));
  return (fair.length ? fair : ok).sort((x, z) => Math.abs(x.seats - o.seats) - Math.abs(z.seats - o.seats) || z.from - x.from)[0] || null;
}
// Levererade ersättare: in på linjen, det gamla planet blir ledigt. ev får en händelse per byte.
function fleetDeliver(g, me, y, ev) {
  for (const p of me.fleet.filter((x) => (x.for || x.rep) && !(x.del > g.m)).slice()) {
    const old = p.rep && me.fleet.find((z) => z.id === p.rep), r = (old && old.r && me.routes.find((z) => z.id === old.r)) || me.routes.find((z) => z.id === p.for), sell = p.rs;
    delete p.for; delete p.rep; delete p.rs;
    const fits = r && !p.r && flyOk(W.types[p.t], W.airports[r.a], W.airports[r.b], y);
    if (fits) { attachPlane(g, me, p, r); if (!old) r.freq = Math.min(routeMaxFreq(g, me, r), r.freq + Math.max(1, Math.round(maxTrips(distKm(W.airports[r.a], W.airports[r.b]), W.types[p.t], y) * 0.8))); }
    if (old && fits && old.r === r.id) detachPlane(g, me, old);
    if (!old) { if (fits) ev.push({ kind: 'added', t: p.t, a: r.a, b: r.b, m: g.m }); continue; }
    const v = sell && (fits || !old.r) ? sellPlane(g, me, old.id) : null;   // valt vid beställningen: det gamla säljs direkt
    ev.push({ kind: 'replaced', t: p.t, o: old ? old.t : '', pl: old ? old.id : '', a: fits ? r.a : '', b: fits ? r.b : '', m: g.m, ...(v != null ? { sold: Math.round(v) } : {}) });
  }
}
// Byt in lediga plan (knappen under Flotta): varje ledigt plan tar över linjen från det äldsta motsvarande planet
// (samma storleksklass, äldre, klarar sträckan) och det gamla säljs direkt (leasade lämnas tillbaka).
export function swapPlan(g, me) {
  const y = yearOf(g.m), repl = new Set(me.fleet.filter((x) => x.rep).map((x) => x.rep)), used = new Set(), out = [];
  const free = me.fleet.filter((p) => !p.r && !(p.del > g.m) && !(p.lent > g.m) && !repl.has(p.id)).sort((a, b) => b.built - a.built || b.cond - a.cond);
  for (const p of free) {
    const t = W.types[p.t];
    const old = me.fleet.filter((o) => o.r && !(o.del > g.m) && !(o.lent > g.m) && !used.has(o.id) && !repl.has(o.id) && o.built < p.built && W.types[o.t].size === t.size)
      .map((o) => ({ o, r: me.routes.find((r) => r.id === o.r) })).filter((x) => x.r && flyOk(t, W.airports[x.r.a], W.airports[x.r.b], y))
      .sort((a, b) => a.o.built - b.o.built || a.o.cond - b.o.cond)[0];
    if (!old) continue;
    used.add(old.o.id);
    const v = old.o.lease ? -(old.o.lease.until > g.m ? old.o.lease.fee * 3 : 0) : Math.round(planeValue(old.o, W.types[old.o.t], g.m) * 0.95);
    out.push({ nw: p.id, old: old.o.id, r: old.r.id, v, loan: old.o.lease ? 0 : planeLoanPayoff(me, old.o.id) });
  }
  return out;
}
export function doSwaps(g, me) {
  let n = 0, cash = 0;
  for (const x of swapPlan(g, me)) {
    const p = me.fleet.find((z) => z.id === x.nw), r = me.routes.find((z) => z.id === x.r);
    if (!p || !r) continue;
    attachPlane(g, me, p, r);
    const c0 = me.cash; sellPlane(g, me, x.old); cash += me.cash - c0; n++;
  }
  return { n, cash };
}
// Kan planet sättas in på linjen? Ledigt, levererat, inte utlånat och klarar sträckan.
export function allocOk(g, me, p, r) {
  return !!(p && r && !p.r && !(p.del > g.m) && !(p.lent > g.m) && !replacedSet(g, me).has(p.id) && flyOk(W.types[p.t], W.airports[r.a], W.airports[r.b], yearOf(g.m)));
}
// Sätt in ett ledigt plan på linjen och lägg till de turer det hinner.
export function allocPlane(g, me, p, r) {
  attachPlane(g, me, p, r);
  const add = Math.max(1, Math.round(maxTrips(distKm(W.airports[r.a], W.airports[r.b]), W.types[p.t], yearOf(g.m)) * 0.8));
  r.freq = Math.min(routeMaxFreq(g, me, r), r.freq + add);
}
// Ett plan till på en full linje (användaren 2026-12-20): bästa typen sett till kostnad och extra resenärer, alla typer som
// tillverkas nu och klarar sträckan. Extra resenärer = (de som inte fick plats förra månaden − 35 % av linjens resenärer) × 0,8:
// kalibrerat mot 109 fall i balansspel där samma läge kördes med och utan planet (en toppmånad ger mycket färre resenärer
// på riktigt än de som inte fick plats). Högst 90 % av de nya platserna, med bara så många turer som behövs.
// Vinst = intäkt per resenär på linjen − turkostnader, avgifter, service, overhead och leasing. Bäst först; bara typer med vinst.
export function moreGain(g, me, r) {
  if (!r || !r.st || !r.st.pax || !r.st.sp) return [];
  const y = yearOf(g.m), A = W.airports[r.a], B = W.airports[r.b], d = distKm(A, B);
  const spill = Math.max(0, ((r.st.sp || 0) - 0.35 * r.st.pax) * 0.8), yld = r.st.rev / r.st.pax, oh = ohShare(me, y);
  const out = [];
  for (const t of W.typeList) {
    if (!typeAvail(t, y) || !flyOk(t, A, B, y)) continue;
    const per = seatsOf(cabinSeats(t, autoCabin(t), y)) * 4.345 * 2;   // platser per månad för en tur i veckan
    const f = Math.max(1, Math.min(Math.round(maxTrips(d, t, y) * 0.8), Math.ceil(spill / (per * 0.6)))), k = f * 4.345;   // bara de turer som behövs
    const pax = Math.min(spill, per * f * 0.9);
    const c = costPerTrip(t, d, A, B, y, me, 0), rev = pax * yld;
    const cost = (c.fuel + c.crew + c.maint + c.fees) * k + pax / 2 * (paxFee(A, y) + paxFee(B, y)) + pax * SERVICE_PAX[me.inv.service] * 0.7 + rev * oh + leaseFee(t, 1, y);
    const gain = Math.round(rev - cost);
    if (gain > 0) out.push({ t: t.id, gain, pax: Math.round(pax), f });
  }
  out.sort((a, b) => b.gain - a.gain);
  if (hasFleetPref(me) && out.length) { const pf = new Set(prefTypes(g, me, A, B, y, out.map((x) => W.types[x.t])).map((t) => t.id)); out.sort((a, b) => pf.has(b.t) - pf.has(a.t)); }   // styrelsens planval först, om det går med vinst
  return out;
}
export const moreTypes = (g, me, r) => moreGain(g, me, r).map((x) => x.t);
// Valfritt plan till en full linje (användaren 2026-12-20: "Hur väljer jag plan här?"): köps och sätts in på linjen direkt.
export function orderFor(g, me, r, t, n, preset, pay) {
  if (!r || !flyOk(t, W.airports[r.a], W.airports[r.b], yearOf(g.m))) return 'range';
  const res = buyNew(g, me, t, n, preset, pay);
  if (!Array.isArray(res)) return res;
  for (const p of res) p.for = r.id;
  fleetDeliver(g, me, yearOf(g.m), []);
  g.advice = (g.advice || []).filter((a) => !(a.kind === 'more' && a.r === r.id));
  return res;
}
export function orderMore(g, me, r, pick) {
  const y = yearOf(g.m), okT = (id) => W.types[id] && typeAvail(W.types[id], y) && flyOk(W.types[id], W.airports[r.a], W.airports[r.b], y);
  const tid = pick && okT(pick) ? pick : moreTypes(g, me, r)[0];   // planet i rådet gäller även efter omladdning (st.sp sparas inte)
  if (!tid) return 'notavail';
  const on = planesOn(me, r).filter((p) => !(p.del > g.m)), p0 = on.find((p) => p.t === tid) || on[0];
  const same = !p0 ? 'loan' : p0.lease ? 'lease' : planeLoanPayoff(me, p0.id) > 0 ? 'loan' : 'cash';
  let res = 'cash';
  for (const pay of [same, 'lease', 'loan', 'cash'].filter((x, i, l) => l.indexOf(x) === i)) {
    res = buyNew(g, me, W.types[tid], 1, (p0 && p0.preset) || 'std', pay);
    if (Array.isArray(res)) { res[0].for = r.id; fleetDeliver(g, me, yearOf(g.m), []); return res[0]; }
  }
  return res;
}
// Linjechefen föreslår en annan strategi när läget kräver det (användaren 2026-12-20). Sköter hubbchefen linjecheferna och du inte
// valt själv byter hubbchefen i stället (staffMonth). Högst ett förslag per linje och halvår.
function stratAdvice(g, me, y, c) {
  for (const r of me.routes) {
    const lc = lineChief(me, r.id);
    if (r.st && r.st.m === g.m) r.fm = r.st.load >= 0.97 ? (r.fm || 0) + 1 : 0;   // månader i rad med fulla plan
    else { r.fm = 0; continue; }   // ingen statistik denna månad (pausad eller ny): inget förslag
    // full i två månader och planen räcker inte till fler turer: höja priset över strategin (eller ett plan till, allocAdvice)
    if (lc && (!me.cs || me.cs === 'prof') && r.fm >= 2 && r.freq >= routeMaxFreq(g, me, r) && (r.pu || 0) < 40 && !canGrow(g, me, r) && !sickNow(g, lc) && rng(g) < 0.4 + 0.6 * staffQ(g, me, lc)) { c.push({ kind: 'raise', r: r.id, by: lc.id, n: Math.round(r.st.load * 100), c: r.nm > g.m ? 'no' : 'few', w: 2.8 }); r.fm = 0; continue; }
    if (me.cs || !lc || !r.st || r.st.m !== g.m || g.m - r.since < 3 || (r.sa && g.m - r.sa < 6) || sickNow(g, lc)) continue;   // bolagets strategi gäller: inga förslag om byte
    const h = hubChief(me, routeHub(me, r));
    if (h && h.lead && !r.ms) continue;
    const rv = marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== me.id && x.al.owner !== me.id && x.r.st);
    const minP = rv.length ? Math.min(...rv.map((x) => x.r.p.E)) : 0, s = r.mgr || 'bal', L = r.st.load, m = r.st.rev > 0 ? r.st.profit / r.st.rev : -1;
    let v = null, why = '';
    if (s !== 'agg' && rv.length && L < 0.65 && minP && r.p.E > minP * 1.05) { v = 'agg'; why = 'price'; }
    else if (s === 'agg' && L > 0.9 && (m < 0.05 || !rv.length)) { v = L > 0.94 ? 'prof' : 'bal'; why = 'peak'; }
    else if (s === 'bal' && L > 0.94 && m > 0.05) { v = 'prof'; why = 'peak'; }
    else if (s === 'prof' && L < 0.6) { v = rv.length ? 'agg' : 'bal'; why = 'cap'; }
    if (!v || rng(g) > 0.3 + 0.6 * staffQ(g, me, lc)) continue;
    r.sa = g.m;
    c.push({ kind: 'strat', r: r.id, v, c: why, n: Math.round(L * 100), by: lc.id, w: 2.6 });
  }
}
// Kan linjen växa med fler avgångar i stället för högre pris (användaren 2026-12-20)? Ett plan är på väg, ett ledigt plan passar, eller ett
// leasat plan till lönar sig (då ber chefen om det, allocAdvice). Har du sagt nej till plan på linjen höjs priset som förut.
function canGrow(g, me, r) {
  if (me.fleet.some((p) => p.for === r.id)) return true;
  if (r.nm > g.m) return false;   // du har sagt nej till fler plan på linjen: då höjs priset i stället
  if (me.fleet.some((p) => allocOk(g, me, p, r))) return true;
  return moreGain(g, me, r).length > 0;
}
// Linjechefen (eller hubbchefen för linjer utan linjechef) ber om ett ledigt plan när linjen är full och lönsam.
function allocAdvice(g, me, y, c) {
  let left = 1 + Math.floor(me.routes.length / 60);   // ett stort bolag: flera linjer kan få plan samma månad
  const rs = replacedSet(g, me), free = me.fleet.filter((p) => !p.r && !(p.del > g.m) && !(p.lent > g.m) && !rs.has(p.id));
  for (const r of me.routes) {
    if (!r.st || r.st.load < 0.9 || r.st.profit <= 0) continue;
    const mx = routeMaxFreq(g, me, r);
    if (!r.st || r.st.load < 0.9 || r.st.profit <= 0 || r.freq < mx || r.since > g.m - 3 || r.nm > g.m) continue;
    const by = lineChief(me, r.id) || hubChief(me, routeHub(me, r));
    if (!by || sickNow(g, by) || rng(g) > 0.25 + 0.5 * staffQ(g, me, by)) continue;
    const p = free.filter((x) => allocOk(g, me, x, r)).sort((a, b) => Math.abs(W.types[a.t].seats - r.st.seats / Math.max(1, r.freq * 8.69)) - Math.abs(W.types[b.t].seats - r.st.seats / Math.max(1, r.freq * 8.69)))[0];
    if (!p) {   // inget ledigt plan: be om ett till av samma slag, om inget redan är på väg
      if (r.st.load >= 0.93 && r.st.rev > 0 && r.st.profit > 0 && !me.fleet.some((x) => x.for === r.id) && moreTypes(g, me, r).length) { const mg = moreGain(g, me, r)[0]; c.push({ kind: 'more', r: r.id, n: Math.round(r.st.load * 100), by: by.id, w: 3, t: mg.t, pr: mg.gain, p: mg.pax }); if (--left <= 0) return; }   // planet sparas i rådet
      continue;
    }
    c.push({ kind: 'alloc', r: r.id, pl: p.id, n: Math.round(r.st.load * 100), by: by.id, w: 3 });
    free.splice(free.indexOf(p), 1);
    if (--left <= 0) break;   // ett plan per linje
  }
  // lediga plan (användaren 2026-12-20): hubbchefen ber om att sätta in dem på navets linjer med flest resenärer kvar (minst 80 % fullt, vinst)
  const used = new Set(c.filter((a) => a.kind === 'alloc').map((a) => a.r));
  for (const p of free) {
    let best = null, bv = 0;
    for (const r of me.routes) {
      if (used.has(r.id) || !r.st || r.st.m !== g.m || r.st.load < 0.8 || r.st.profit <= 0 || r.nm > g.m || !allocOk(g, me, p, r)) continue;
      const h = hubChief(me, routeHub(me, r));
      if (!h || sickNow(g, h)) continue;
      const v = (r.st.sp || 0) + r.st.load * 100;
      if (v > bv) { bv = v; best = { r, h }; }
    }
    if (!best) continue;
    used.add(best.r.id);
    c.push({ kind: 'alloc', r: best.r.id, pl: p.id, n: Math.round(best.r.st.load * 100), by: best.h.id, w: 3 });
  }
}
// Månaden för cheferna: humör, kompetens, lönerevision, klagomål, lockbud, uppsägningar, och sedan styrningen av linjerna.
// Renovering (användaren 2026-12-22): ny kabin med det som är modernt det året. Resenärerna ser kabinens ålder i stället för planets,
// skicket höjs (nya paneler, stolar, kablar), planet står en månad. Underhåll och slitage räknas fortfarande på planets ålder.
export const cabinAge = (g, p) => g.m - Math.max(p.built, p.rf || 0);
export function refitName(y) {
  return y < 1975 ? 'Ny kabin' : y < 1990 ? 'Ny kabin med stängda bagagehyllor' : y < 2005 ? 'Ny kabin med skärm i stolsryggen' : y < 2016 ? 'Ny kabin med wifi och större hyllor' : 'Modern kabin med LED-belysning';
}
export const refitCost = (g, p) => Math.round(W.types[p.t].price * 0.07 * (p.cab && p.cab.F ? 1.25 : 1));
export const refitOk = (g, p) => !(p.del > g.m) && !(p.fix > g.m) && cabinAge(g, p) >= 96 && (g.m - p.built) / 12 < 28;   // minst åtta år sedan kabinen var ny
export function refitPlane(g, al, pid) {
  const p = al.fleet.find((x) => x.id === pid);
  if (!p || !refitOk(g, p)) return 'gone';
  const c = refitCost(g, p);
  if (al.cash < c) return 'cash';
  al.cash -= c;   // en investering som ett köp: kassan direkt, inte månadens resultat
  p.rf = g.m; p.cond = Math.min(0.95, p.cond + 0.25); p.fix = g.m + 1;
  return true;
}
// Administrationen sköter (användaren 2026-12-22, för att spara tid): lediga plan, förlustlinjer, nya linjer, köpa loss leasade plan,
// lösa lån och bränslesäkring. Varje del är ett val under Administrationen; reserven = tre månaders kostnader.
export const reserveCash = (me) => 3 * Math.max(0, me.last ? me.last.rev - me.last.profit : 0);
function autoAdmin(g, me, ev) {
  const y = yearOf(g.m), mo = monthOf(g.m), out = {};
  const add = (k, v = 1) => { out[k] = (out[k] || 0) + v; };
  // 1. förlustlinjer först (annars kan ett ledigt plan hamna på en linje som läggs ned): läggs ned efter så många månader med förlust i rad (inte under säsongsvila, inte nya linjer); planen blir lediga
  if (me.aClose) for (const r of me.routes.slice()) {
    if (r.manual || offSeason(r, mo) || g.m - r.since < me.aClose + 2 || (r.loss || 0) < me.aClose) continue;
    if (me.routes.length <= 2) break;
    closeRoute(g, me, r.id); add('closed');
  }
  // 2. lediga plan: in på den fullaste lönsamma linjen som planet klarar, annars sälj efter tre månader
  if (me.aIdle) {
    const used = new Set();
    for (const p of idlePlanes(g, me)) {
      let best = null, bv = 0;
      for (const r of me.routes) {
        if (used.has(r.id) || !r.st || r.st.load < 0.85 || r.st.profit <= 0 || r.nm > g.m || !allocOk(g, me, p, r)) continue;
        const v = r.st.load + (r.st.sp || 0) / 1e4;
        if (v > bv) { bv = v; best = r; }
      }
      if (best) { allocPlane(g, me, p, best); used.add(best.id); add('placed'); }
      else if (me.aIdle === 2 && (p.idle || 0) >= 3) { sellPlane(g, me, p.id); add('sold'); }
    }
  }
  // 3. nya linjer: varje kvartal, n per nav med hubbchef, bara de som bär plan och chef; planen leasas
  if (me.aOpen && mo % 3 === 0) for (const h of me.staff.filter((x) => x.role === 'hub' && !sickNow(g, x))) {
    if (me.cash < reserveCash(me)) break;
    const ideas = routeIdeas(g, me, h, Math.max(4, me.aOpen)).slice(0, me.aOpen);
    if (ideas.length) add('opened', launchIdeas(g, me, h, ideas, 'lease').n);
  }
  // 4. köpa loss leasade plan när det sparar och kassan räcker över reserven
  if (me.aBuy) {
    const ls = me.fleet.filter((p) => p.lease && !(p.del > g.m)).map((p) => ({ p, sv: p.lease.fee - planeValue(p, W.types[p.t], g.m) * 0.006 })).filter((x) => x.sv > 0).sort((a, b) => b.sv / buyoutPrice(g, b.p) - a.sv / buyoutPrice(g, a.p));
    for (const { p } of ls.slice(0, 10)) { if (me.cash - buyoutPrice(g, p) < reserveCash(me) * 1.5) break; if (buyoutLease(g, me, p.id, 'cash') === null) add('bought'); }   // null = klart
  }
  // 5. lösa lån när kassan räcker över reserven (dyrast först)
  if (me.aRepay) for (const l of me.loans.slice().sort((a, b) => b.rate - a.rate)) { if (me.cash - l.bal * 1.01 < reserveCash(me) * 1.5) break; if (repayLoan(g, me, l.id)) add('repaid'); }
  // 6. bränslesäkring: 12 månader när priset är minst 6 % under det normala
  if (me.aHedge && !(me.hedge && me.hedge.until > g.m) && fuelNow(g) / fuelPrice(y + mo / 12) - 1 < -0.06 && hedgeFuel(g, me, 12)) add('hedged');
  if (Object.keys(out).length) ev.push({ kind: 'autoadm', ...out, m: g.m });
}
export const RENEW_COND = 0.205;   // skicket går aldrig under 20 %
function staffMonth(g, me, y) {
  if (!Array.isArray(me.staff)) me.staff = [];   // nytt bolag utan chefer (genomspelning 2026-12-22: automatiken kraschade utan chefslista)
  syncHubCfg(me);
  // månader i rad som svag; med administrationens tidsgräns (me.autoRep) byts chefen ut mot en med mellanerfarenhet
  const auto = [];
  for (const p of (me.staff || []).slice()) {
    if (p.role === 'adm') continue;
    p.wk = staffState(g, me, p) === 'weak' ? (p.wk || 0) + 1 : 0;
    if (!p.wk) delete p.wk;
    if (me.autoRep && p.wk >= me.autoRep && !sickNow(g, p)) {
      const np = replaceChief(g, me, p, 'mid');
      if (np) { g.advice = (g.advice || []).filter((a) => !(a.kind === 'replace' && a.s === p.id)); auto.push({ kind: 'autorep', n: np.n, o: p.n, role: np.role, k: me.autoRep, m: g.m }); }
    }
  }
  const mo = monthOf(g.m), ev = [...auto];
  // slitna plan (användaren 2026-12-22): med administrationens inställning (me.autoRenew) ersätter hubbchefen plan som är nere på
  // 20 % skick med ett leasat plan av samma typ eller nästa lämpliga uppgradering; det gamla lämnas eller säljs i samma köp
  if (me.autoRenew) {
    let n = 0, nf = 0, fsum = 0;
    const repl = new Set(me.fleet.filter((x) => x.rep).map((x) => x.rep));
    for (const h of me.staff.filter((x) => x.role === 'hub' && !sickNow(g, x))) {
      let k = 0;
      for (const p of me.fleet.filter((x) => x.r && x.cond <= RENEW_COND && !(x.del > g.m) && !(x.lent > g.m) && !repl.has(x.id))) {
        const r = me.routes.find((z) => z.id === p.r);
        if (!r || routeHub(me, r) !== h.at) continue;
        // renovera före ersätt (användaren 2026-12-22): ett slitet plan under 20 år får en ny kabin (7 % av nypriset, +25 % skick)
        // i stället för att ersättas, om kassan räcker med reserven kvar; äldre plan, eller plan som redan renoverats, ersätts
        if ((g.m - p.built) / 12 < 20 && refitOk(g, p) && me.cash - refitCost(g, p) >= reserveCash(me)) {
          const c = refitCost(g, p); if (refitPlane(g, me, p.id) === true) { nf++; fsum += c; if (++k >= 8) break; continue; }
        }
        const res = orderReplacement(g, me, p.id, 'lease', true);
        if (typeof res === 'string') break;   // kassan eller kreditbetyget räcker inte: försök nästa månad
        n++; if (++k >= 8) break;   // högst åtta per nav och månad
      }
    }
    if (n) ev.push({ kind: 'renew', k: n, m: g.m });
    if (nf) ev.push({ kind: 'refit', k: nf, c: fsum, m: g.m, worn: 1 });
  }
  // renovering (2026-12-22): hubbcheferna renoverar plan vars kabin är äldre än administrationens intervall (me.autoRefit år) och planet under 22 år, högst fyra per nav och månad,
  // bara om kassan räcker för tre månaders kostnader efteråt
  if (me.autoRefit) {
    let n = 0, sum = 0;
    const every = (me.autoRefit === 1 ? 12 : me.autoRefit) * 12;
    for (const h of me.staff.filter((x) => x.role === 'hub' && !sickNow(g, x))) {
      let k = 0;
      for (const p of me.fleet.filter((x) => x.r && refitOk(g, x) && cabinAge(g, x) >= every && (g.m - x.built) / 12 < 22 && !(x.lent > g.m)).sort((a, b) => a.rf - b.rf || a.built - b.built)) {
        const r = me.routes.find((z) => z.id === p.r);
        if (!r || routeHub(me, r) !== h.at) continue;
        const c = refitCost(g, p);
        if (me.cash - c < 3 * Math.max(0, me.last ? me.last.rev - me.last.profit : 0)) break;
        if (refitPlane(g, me, p.id) === true) { n++; sum += c; }
        if (++k >= 4) break;
      }
    }
    if (n) ev.push({ kind: 'refit', k: n, c: sum, m: g.m });
  }
  autoAdmin(g, me, ev);
  me.staff = (me.staff || []).filter((p) => {
    if (p.role === 'adm') p.at = me.home;   // huvudkontoret följer med om hemmabasen flyttas
    if (p.xr) { p.xr = p.xr.filter((id) => me.routes.some((r) => r.id === id)); if (!me.routes.some((r) => r.id === p.at) && p.xr.length) p.at = p.xr.shift(); if (!p.xr.length) delete p.xr; }
    const ok = p.role === 'adm' || (p.role === 'hub' ? hubsOf(me).includes(p.at) : me.routes.some((r) => r.id === p.at));
    if (!ok) { me.xcost = (me.xcost || 0) + p.sal; ev.push({ kind: 'staffgone', n: p.n, role: p.role, m: g.m }); }
    return ok;
  });
  for (const p of me.staff.filter((x) => x.role === 'hub')) { p.ah = true; p.lead = true; }   // hubbchefen sköter alltid linjecheferna (användaren 2026-12-22)
  // administrationens andel linjechefer (me.lcPct): en chef per linje (100 %) till en per sex linjer (17 %); överskott sägs upp när det är minst 10 % för många
  if (me.lcPct) for (const h of me.staff.filter((x) => x.role === 'hub')) {
    const nl = hubLines(me, h).length; if (!nl) continue;
    const n = Math.max(1, Math.min(nl, Math.ceil(nl * me.lcPct / 100))), cur = hubChiefsOf(me, h).length;
    h.lc = n; delete h.sp;
    if (cur > n + Math.max(1, Math.round(n * 0.1))) setLineChiefs(g, me, h, n);
  }
  for (const p of me.staff) {
    const r = p.role === 'line' && me.routes.find((x) => x.id === p.at);
    const w = p.role === 'line' ? lineWork(g, me, p) : 0, n = routesOf(p).length;   // belastning: mer än två linjers arbete sliter
    p.mor = clampN(p.mor + (60 - p.mor) * 0.05 + (r && r.st ? (r.st.profit > 0 ? 0.5 : -0.5) : 0) - (w > 2 ? 1.2 * (w - 2) : 0), 0, 100);
    if (w > 2 && !sickNow(g, p) && rng(g) < 0.008 * (w - 2) * (1.5 - p.mor / 100)) { p.sick = g.m + 2 + Math.floor(rng(g) * 3); ev.push({ kind: 'sick', n: p.n, k: n, m: g.m }); }
    if (mo === 11) {
      const a = ageOf(p, y), t0 = tierOf(p);
      p.sk = r1(Math.min(p.pot, Math.max(1, p.sk + (a < 35 ? 0.25 : a < 45 ? 0.12 : a < 55 ? 0.03 : -0.03))));
      // nästa nivå: löneökning till DEV_PAY av marknadslönen och ett högre mål (användaren 2026-12-20)
      if (tierOf(p) > t0) { p.sal = Math.max(p.sal, Math.round(marketPay(p.role, p.sk, p.cc, y) * DEV_PAY)); p.mor = Math.min(100, p.mor + 8); p.rv = g.m; ev.push({ kind: 'chiefup', n: p.n, role: p.role, t: tierOf(p), m: g.m }); }
    }
  }
  // pension (användaren 2026-12-19: chefer ersätts av pengar eller pension): går vid retireAge, i sin pensionsmånad det året
  for (const p of me.staff.slice()) if (mo === retireMonth(p) && ageOf(p, y) >= retireAge(p)) {
    staffLeave(g, me, p); ev.push({ kind: 'retire', n: p.n, role: p.role, m: g.m });
    // efterträdare direkt när någon sköter anställningarna: administrationen för hubbchefer, hubbchefen för linjechefer
    const r = p.role === 'line' && me.routes.find((z) => z.id === p.at), boss = r && hubChief(me, routeHub(me, r));
    if ((p.role === 'hub' && me.autoHub) || (r && boss && boss.ah)) {
      const np = hireStaff(g, me, bestCandidate(g, me, p.role, p.at), r ? r.mgr || 'bal' : 'bal');
      if (np) { for (const k of ['ah', 'lead', 'hs', 'sp', 'lc', 'xr']) if (p[k] != null) np[k] = p[k]; ev.push({ kind: 'succ', n: np.n, o: p.n, role: p.role, m: g.m }); }
    }
  }
  // ett halvår efter att planen kom: hubbchefen rapporterar utfallet mot kalkylen; träffsäkerhet bygger självförtroende
  for (const r of me.routes) if (r.fc && g.m >= r.fc.at) {
    const h = me.staff.find((p) => p.id === r.fc.by), act = r.st && r.st.m === g.m ? r.st.profit : 0, fc = r.fc.p;
    if (h) { const ok = act >= fc * 0.8 - Math.abs(fc) * 0.05; h.cf = clampN((h.cf ?? 50) + (ok ? 6 : act < fc * 0.5 ? -6 : 0), 0, 100); if (ok && h.sk < (h.pot || 5)) h.sk = r1(Math.min(h.pot || 5, h.sk + 0.1)); }   // erfarenhet (2026-12-22): det som går bra gör chefen bättre
    ev.push({ kind: 'idearep', n: h ? h.n : '', a: r.a, b: r.b, fc, act, m: g.m });
    delete r.fc;
  }
  g.pending = g.pending || [];
  // lönerevision vid årsskiftet: yngre och de som utvecklats vill ha mer
  if (mo === 11 && me.staff.length) {
    // pengarna är i fast penningvärde: en liten real höjning (mer för unga), högst upp till DEV_PAY av marknadslönen.
    // Det stora steget kommer när chefen når nästa nivå (ovan). Förut 2,5 % + inflationen + 4 % för unga varje år, så en chef
    // som vuxit i jobbet till slut kostade mer än en senior som anställs direkt (användaren 2026-12-20: det ska vara billigare).
    for (const p of me.staff.slice(0, 40)) {
      const a = ageOf(p, y), up = 0.01 + (a < 35 ? 0.01 : 0) + (p.pr != null && g.m - p.pr < 12 ? 0.01 : 0), cap = marketPay(p.role, p.sk, p.cc, y) * DEV_PAY;
      if (p.sal < cap) { p.sal = Math.round(Math.min(cap, p.sal * (1 + up))); p.rv = g.m; }
    }
  }
  // förenklat 2026-12-19: inga lockbud, avlastningsfrågor, klagomål eller chefsfrågor att besvara. En bra chef under marknadslön kan
  // fortfarande sluta när en konkurrent lockar (händelse), och missnöjda kan säga upp sig.
  for (const p of me.staff.slice()) { const mkt = marketPay(p.role, p.sk, p.cc, y); if (g.m - p.hm >= 12 && p.sal < mkt * 0.85 && rng(g) < 0.002 * p.sk) { staffLeave(g, me, p); ev.push({ kind: 'poached', n: p.n, role: p.role, m: g.m }); } }
  // styrningen: linjechefer och hubbchefer
  const acts = [];
  const reach = new Map();
  for (const r of me.routes) { const p = lineChief(me, r.id); if (!p || !r.st || r.st.m !== g.m || offSeason(r, mo)) continue; if (!reach.has(p.id)) reach.set(p.id, lineReach(lineWork(g, me, p))); if (rng(g) < reach.get(p.id)) manage(g, me, r, y, acts, staffQ(g, me, p), reach.get(p.id) >= 1 && !sickNow(g, p)); }   // hinner hen alla sina linjer (belastning högst 2) följer hen strategin varje månad (användaren 2026-12-20)   // fler eller tyngre linjer: hen hinner inte alla varje månad
  // hubbchefen som sköter navet styr också linjer utan linjechef, lättare: upp till tio i månaden (användaren 2026-12-20)
  for (const h of me.staff.filter((p) => p.role === 'hub' && p.lead && !sickNow(g, p))) {
    const hq = staffQ(g, me, h);
    const free = me.routes.filter((r) => routeHub(me, r) === h.at && !r.manual && !lineChief(me, r.id) && r.st && r.st.m === g.m && !offSeason(r, mo));
    for (const r of free.slice(0, 10)) if (rng(g) < 0.5 + 0.4 * hq) manage(g, me, r, y, acts, hq * 0.8);
  }
  // kvartalsrapport från hubbcheferna om linjecheferna
  if (mo % 3 === 2) for (const h of me.staff.filter((p) => p.role === 'hub')) {
    const list = me.staff.filter((p) => p.role === 'line' && (() => { const r = me.routes.find((x) => x.id === p.at); return r && routeHub(me, r) === h.at; })()).map((p) => ({ s: p.id, st: staffState(g, me, p) }));
    if (list.length) ev.push({ kind: 'perf', s: h.id, list: list.slice(0, 20), m: g.m });
  }
  // varje chef sköter sig själv eller frågar först (p.ask); ändringar utan chef följer bolagets val.
  // Linjechefer under en hubbchef som styr dem frågar hubbchefen i stället för dig.
  const led = (p) => { if (p.role !== 'line') return null; const r = me.routes.find((x) => x.id === p.at), h = r && hubChief(me, routeHub(me, r)); return h && h.lead ? h : null; };
  const askOf = (x) => { const p = x.by && me.staff.find((z) => z.id === x.by); return p ? !!p.ask && !led(p) : !!me.ask; };
  // hubbchefen som styr: strategi varje kvartal, byter ut svaga och höjer lönen för bra linjechefer
  for (const h of me.staff.filter((p) => p.role === 'hub' && p.lead)) {
    const hq = staffQ(g, me, h);
    for (const p of me.staff.filter((x) => led(x) === h)) {
      const r = me.routes.find((x) => x.id === p.at), st = staffState(g, me, p), mkt = marketPay('line', p.sk, p.cc, y);
      // riktning från dig (användaren 2026-12-19) gäller alla navets linjer, annars väljer hubbchefen per linje
      // din egen strategi för en linje (r.ms) går före både riktningen och hubbchefens val (användaren 2026-12-20)
      if (!r || r.ms || me.cs) continue;   // bolagets strategi från administrationen går före hubbchefen
      if (h.hs) r.mgr = h.hs;
      else if (mo % 3 === 0 && r.st && rng(g) < 0.4 + 0.5 * hq) r.mgr = r.st.load < 0.62 ? 'agg' : r.st.load > 0.92 ? 'prof' : 'bal';
      void st; void mkt;
    }
  }
  // tillsyn (användaren 2026-12-19): hubbchefen över linjecheferna och administrationen över hubbcheferna, med tre nivåer av hårdhet.
  // Svag, bekväm eller missnöjd → varning (bryter bekvämligheten); efter så många varningar ersätts chefen. Bra chefer under marknadslön får höjt.
  // tillsyn: hubbchefen (över linjecheferna) och administrationen (över hubbcheferna) höjer lönen för bra chefer under marknadslön,
  // så att de inte lockas bort. Ingen ersätts för att hen är svag; chefer slutar av pengar eller pension.
  const overseeAll = (q, list, role) => {
    for (const p of list) {
      const st = staffState(g, me, p), mkt = marketPay(role, p.sk, p.cc, y);
      if ((st === 'top' || st === 'good') && p.sal < mkt * 0.88 && rng(g) < 0.2 * (0.5 + q)) { p.sal = Math.round(mkt * DEV_PAY); p.mor = Math.min(100, p.mor + 8); p.rv = g.m; }
    }
  };
  for (const h of me.staff.filter((p) => p.role === 'hub' && p.ah)) {
    const hq = staffQ(g, me, h);
    if (rng(g) < 0.4 + 0.5 * hq) hubOrder(g, me, h.id, 'spread', h.lc ? 6 : h.sp || 3);   // med ett mål (h.lc) fördelas linjerna på de chefer som finns   // linjer utan linjechef läggs på linjecheferna (högst tre var, fler efter en nedskärning)
    overseeAll(hq, me.staff.filter((x) => x.role === 'line' && led(x) === h), 'line');
    if (mo % 2 === 0 && rng(g) < 0.3 + 0.6 * hq) {   // konkurrera eller skifta: hubbchefen gör sin rekommendation själv och berättar
      const x = shiftIdea(g, me, h), r = x && me.routes.find((z) => z.id === x.r), to = x && x.to && me.routes.find((z) => z.id === x.to);
      const e = r && { kind: 'hubshift', h: h.n, how: x.rec, fa: r.a, fb: r.b, ...(to ? { ta: to.a, tb: to.b } : x.b ? { ta: routeHub(me, r), tb: x.b, nw: 1 } : {}), m: g.m };
      if (e && x.rec === 'comp' && doShift(g, me, x, 'comp')) ev.push(e);   // plan och linjer: förslag till dig i stället (hubAdvice)
    }
  }
  if (me.autoHub) { const ac = admChief(me); overseeAll(ac ? staffQ(g, me, ac) : 0.3, me.staff.filter((x) => x.role === 'hub'), 'hub'); }
  // administrationen anställer alltid hubbchefer till nav som saknar (me.autoHub), en i månaden; den administrativa chefen väljer
  if (me.autoHub) { const ap = hubsOf(me).find((x) => !hubChief(me, x)); if (ap) { const ac = admChief(me), aq = ac ? staffQ(g, me, ac) : 0.4, cs = candidates(g, me, 'hub', ap); const c = rng(g) < 0.4 + 0.6 * aq ? bestCandidate(g, me, 'hub', ap) : cs[Math.floor(rng(g) * cs.length)]; const p = c && hireStaff(g, me, c, 'bal'); if (p) ev.push({ kind: 'admhire', n: p.n, ap, m: g.m }); } }
  // anställer alltid: hubbchefen anställer linjechefer till navets linjer som saknar (inte de du sköter själv), en i månaden;
  // en sämre hubbchef väljer ibland fel person
  for (const h of me.staff.filter((p) => p.role === 'hub' && p.ah)) {
    const hq = staffQ(g, me, h);
    if (h.lc && hubChiefsOf(me, h).length >= h.lc) continue;   // målet nått: anställer inte fler
    // fler i månaden när många linjer saknar chef (optimering 2026-12-20): en till per tolv linjer utan chef, högst fem
    const open = me.routes.filter((x) => routeHub(me, x) === h.at && !lineChief(me, x.id) && !x.manual).sort((a, b) => (b.st ? b.st.rev : 0) - (a.st ? a.st.rev : 0));
    const k = Math.min(5, 1 + Math.floor(open.length / 12), h.lc ? h.lc - hubChiefsOf(me, h).length : 99);
    for (const r of open.slice(0, k)) { if (lineChief(me, r.id)) continue; const cs = candidates(g, me, 'line', r.id), c = rng(g) < 0.4 + 0.6 * hq ? bestCandidate(g, me, 'line', r.id) : cs[Math.floor(rng(g) * cs.length)]; const p = c && hireStaff(g, me, c, h.hs || 'bal'); if (p) ev.push({ kind: 'hubhire', n: p.n, h: h.n, a: r.a, b: r.b, m: g.m }); }
  }
  const now = acts.filter((x) => !askOf(x)), later = acts.filter(askOf);
  for (const x of now) doAct(g, me, x);
  if (later.length) {
    // förslagen ersätter äldre förslag för samma linje och gäller i två månader
    const keep = (g.props || []).filter((x) => g.m - x.m < 2 && !later.some((z) => z.r === x.r && (z.freq != null) === (x.freq != null)));
    g.props = [...keep, ...later.map((x) => ({ ...x, id: nid(g, 'x'), m: g.m }))].slice(-60);
  }
  g.props = (g.props || []).filter((x) => g.m - x.m < 2);
  return { acts: now, ev };
}
// En chefs fråga: ett förslag (A) och ett alternativ (C) för en linje. Mindre erfarna chefer föreslår ibland fel håll.
function chiefQuestion(g, me, p, y) {
  let r = p.role === 'line' ? me.routes.find((x) => x.id === p.at) : null;
  if (p.role === 'hub') { const rs = me.routes.filter((x) => routeHub(me, x) === p.at && x.st && x.st.m === g.m && !x.manual && !lineChief(me, x.id)); r = rs.length ? rs[Math.floor(rng(g) * rs.length)] : null; }
  if (!r || !r.st || r.st.m !== g.m || offSeason(r, monthOf(g.m))) return null;
  const L = r.st.load, mx = routeMaxFreq(g, me, r), q = staffQ(g, me, p), wrong = rng(g) < (1 - q) * 0.4;
  const rv = marketInfo(g, r.a, r.b).rivals.filter((x) => x.al.id !== me.id && x.al.owner !== me.id && x.r.st), avg = rv.length ? rv.reduce((t, x) => t + x.r.p.E, 0) / rv.length : null;
  const up = { what: 'price+', f: 1.06 }, down = { what: 'price-', f: 0.94 };
  let a, c, why;
  if (L > 0.9) { why = 'full'; a = up; c = r.freq < mx ? { what: 'freq+', freq: r.freq + 1 } : { what: 'price+', f: 1.03 }; }
  else if (L < 0.65) { why = 'low'; a = down; c = r.freq > 1 ? { what: 'freq-', freq: r.freq - 1 } : { what: 'price-', f: 0.97 }; }
  else if (avg && r.p.E > avg * 1.12) { why = 'dear'; a = { what: 'match', f: Math.max(0.85, (avg * 0.98) / r.p.E) }; c = { what: 'price-', f: 0.95 }; }
  else if (avg && r.p.E < avg * 0.85 && L > 0.75) { why = 'cheap'; a = { what: 'price+', f: Math.min(1.15, (avg * 0.95) / r.p.E) }; c = { what: 'price+', f: 1.03 }; }
  else return null;
  if (wrong) { const t = a; a = a.what === 'price+' || a.what === 'freq+' ? down : up; c = t; }   // en mindre erfaren chef läser läget fel
  return { r: r.id, why, qa: a, qc: c };
}
export function approveProps(g, ids) {
  const me = g.al[g.me], all = g.props || [], pick = ids ? all.filter((x) => ids.includes(x.id)) : all;
  for (const x of pick) { doAct(g, me, x); const p = x.by && (me.staff || []).find((z) => z.id === x.by); if (p) p.cf = Math.min(100, (p.cf ?? 50) + 2); }
  g.props = all.filter((x) => !pick.includes(x));
  return pick.length;
}
export function dropProps(g, ids) {
  const me = g.al[g.me], gone = (g.props || []).filter((x) => !ids || ids.includes(x.id));
  for (const x of gone) { const p = x.by && (me.staff || []).find((z) => z.id === x.by); if (p) p.cf = Math.max(0, (p.cf ?? 50) - 1); }
  g.props = ids ? (g.props || []).filter((x) => !ids.includes(x.id)) : [];
}
export function dismissAdvice(g, id) {
  const a = (g.advice || []).find((x) => x.id === id), r = a && ['more', 'alloc'].includes(a.kind) && g.al[g.me].routes.find((x) => x.id === a.r);
  if (r) r.nm = g.m + 6;   // nej till plan för linjen: chefen frågar inte igen på ett halvår
  g.advice = (g.advice || []).filter((x) => x.id !== id);
}
// Milstolpar (SPEC: Mål och avslut): datum när de nåddes sparas i g.ms; returnerar de som nåddes nu.
export const MILESTONES = ['jet', 'long', 'routes10', 'pax1m', 'home', 'region', 'world'];
function milestones(g, me) {
  const ms = g.ms = g.ms || {}, now = [];
  const live = Object.values(g.al).filter((a) => !a.dead && a.last && a.id !== me.id), mine = me.last ? me.last.pax : 0, cc = W.airports[me.home].cc;
  const biggest = (f) => mine > 0 && live.filter(f).every((a) => a.last.pax < mine);
  const test = {
    jet: () => me.fleet.some((p) => !(p.del > g.m) && ['jet', 'wide', 'jumbo'].includes(W.types[p.t].size)),
    long: () => me.routes.some((r) => r.st && distKm(W.airports[r.a], W.airports[r.b]) >= 5000),
    routes10: () => me.routes.length >= 10,
    pax1m: () => me.hist.slice(-12).reduce((s, h) => s + h.pax, 0) >= 1e6,
    home: () => biggest((a) => W.airports[a.home].cc === cc) && live.some((a) => W.airports[a.home].cc === cc),
    region: () => biggest((a) => regionOf(W.airports[a.home].cc) === regionOf(cc)),
    world: () => biggest(() => true),
  };
  for (const k of MILESTONES) if (!ms[k] && test[k]()) { ms[k] = g.m; now.push(k); }
  return now;
}
// Föregångaren till en ny plantyp: den senaste typen i samma storleksklass med närmast antal platser, att jämföra med.
export function predecessor(t) {
  return W.typeList.filter((x) => x.size === t.size && x.from < t.from && x.id !== t.id)
    .sort((a, b) => b.from - a.from || Math.abs(a.seats - t.seats) - Math.abs(b.seats - t.seats))[0] || null;
}
// Bränsle per plats och 1 000 km (kg), för att jämföra typer.
export const fuelPerSeat = (t) => t.burn / t.speed / t.seats * 1000;

/* ---------- Statistik för vyerna ---------- */
// Underlag för en möjlig linje mellan två flygplatser: efterfrågan per månad och segment, utbud och konkurrenter.
export function marketInfo(g, a, b) {
  const y = yearOf(g.m), mo = monthOf(g.m), A = W.airports[a], B = W.airports[b];
  const ca = W.cities[A.city], cb = W.cities[B.city], d = distKm(A, B);
  const yearly = demandYear(ca.id, cb.id, y), bs = bizShare(ca, cb);
  const season = Array.from({ length: 12 }, (_, i) => (seasonCity(ca, i) + seasonCity(cb, i)) / 2 * (1 - bs) + bs * bizSeason(i));
  const key = ca.id < cb.id ? ca.id + '|' + cb.id : cb.id + '|' + ca.id;
  const rivals = (pairIndex(g).get(key) || []).slice();
  const seats = supplyIndex(g).get(key) || 0, pax = rivals.reduce((s, x) => s + (x.r.st ? x.r.st.pax : 0), 0);
  const grow = demandYear(ca.id, cb.id, y + 5) / Math.max(1, yearly);
  return { d, yearly, monthly: yearly / 12 * season[mo], biz: bs, season, rivals, seats, pax, unserved: Math.max(0, yearly / 12 - pax), grow, ref: refFare(d, y) };
}
/* Varför är beläggningen låg? Administrationens analys av en linje (från nivå Normal).
   Returnerar orsaker { k, v, w } sorterade efter vikt; v är ett tal att visa (andel, turer, kännedom …). */
export function diagnose(g, al, r) {
  const st = r.st; if (!st || !st.seats) return [];
  const info = marketInfo(g, r.a, r.b), A = W.airports[r.a], B = W.airports[r.b], mo = monthOf(g.m), out = [];
  const others = info.rivals.filter((x) => x.al.id !== al.id && x.r.st);
  const avg = (f) => others.length ? others.reduce((s, x) => s + f(x), 0) / others.length : null;
  if (g.m - r.since < 4) out.push({ k: 'new', v: g.m - r.since, w: 3 });
  const sAvg = info.season.reduce((s, x) => s + x, 0) / 12;
  if (info.season[mo] < sAvg * 0.9) out.push({ k: 'season', v: info.season[mo] / sAvg - 1, w: 2 * (1 - info.season[mo] / sAvg) * 10 });
  const totSeats = st.seats + others.reduce((s, x) => s + x.r.st.seats, 0), totPax = st.pax + others.reduce((s, x) => s + x.r.st.pax, 0);
  if (totSeats > totPax * 1.45) out.push({ k: 'cap', v: totPax / totSeats, w: 4 * (totSeats / Math.max(1, totPax) - 1) });
  const rp = avg((x) => x.r.p.E);
  if (rp && r.p.E > rp * 1.08) out.push({ k: 'price', v: r.p.E / rp - 1, w: 10 * (r.p.E / rp - 1) });
  else if (!rp && r.p.E > info.ref * 1.15) out.push({ k: 'price', v: r.p.E / info.ref - 1, w: 8 * (r.p.E / info.ref - 1), ref: 1 });
  const rf = others.length ? Math.max(...others.map((x) => x.r.freq)) : 0;
  if (rf >= r.freq * 2 && rf >= 4) out.push({ k: 'freq', v: rf, w: 1.5 + Math.log2(rf / r.freq) });
  const aw = Math.max(al.aware[A.cc] || 0, al.aware[B.cc] || 0);
  if (aw < 0.3) out.push({ k: 'aware', v: aw, cc: (al.aware[A.cc] || 0) <= (al.aware[B.cc] || 0) ? A.cc : B.cc, w: 3 * (0.3 - aw) * 10 });
  const rr = avg((x) => x.al.rep);
  if (rr != null && al.rep < rr - 8) out.push({ k: 'rep', v: Math.round(rr - al.rep), w: (rr - al.rep) / 6 });
  const rs = others.length ? Math.max(...others.map((x) => x.al.inv.service)) : 0;
  if (rs > al.inv.service && info.biz > 0.25) out.push({ k: 'service', v: rs, w: 1.5 * (rs - al.inv.service) });
  const perTrip = st.seats / Math.max(1, r.freq * 4.345 * 2), paxTrip = st.pax / Math.max(1, r.freq * 4.345 * 2);
  if (r.freq <= 2 && perTrip > paxTrip * 1.8) out.push({ k: 'plane', v: Math.round(perTrip), w: 2.5 });
  return out.sort((x, z) => z.w - x.w);
}
// Bästa turtäthet: så många turer att beläggningen hamnar nära målet (80 %) med dagens efterfrågan, högst vad planen hinner.
// Bästa turtäthet efter vinst (2026-12-19): färre turer fyller planen men tappar resenärer till konkurrenterna
// (andelen växer med turtätheten), fler turer kostar per tur. w > 0 väger in intäkterna (marknadsandel): vinst 0,03, balans 0,12, aggressiv 0,35.
export const FREQ_W = { prof: 0.03, bal: 0.12, agg: 0.35 };
const me_cs = (al) => (al && MGR.includes(al.cs) ? al.cs : null);
// Bolagets strategi (användaren 2026-12-22): administrationen bestämmer för hela bolaget och det går före hubb- och linjechefer.
// 'auto' tar bort den; då väljer cheferna igen. Priserna följer direkt.
export function setCompanyStrat(g, me, v) {
  if (!MGR.includes(v)) { delete me.cs; return 0; }
  me.cs = v;
  for (const r of me.routes) {
    r.mgr = v; delete r.ms; delete r.cr;
    if (v !== 'prof') delete r.pu;
    if (v !== 'agg' && r.promo && r.promo.until > g.m) delete r.promo;   // priskampanjer avviker från balans och vinst
    stratNow(g, me, r);
  }
  for (const h of (me.staff || []).filter((x) => x.role === 'hub')) delete h.hs;
  return me.routes.length;
}
// Inställningarna hör till hubben och administrationen, inte till chefen (användaren 2026-12-22): en ny chef ärver dem.
const CFG_KEYS = { hub: ['md', 'ah', 'lead', 'hs', 'sv', 'hd', 'sp', 'lc'], adm: ['md'] };
export function syncHubCfg(me) {
  if (me.ai) return;
  const hs = me.hset = me.hset || {};
  for (const p of me.staff || []) {
    const keys = CFG_KEYS[p.role];
    if (!keys) continue;
    const k = p.role === 'adm' ? 'adm' : p.at, c = hs[k];
    if (c && c.id !== p.id) for (const x of keys) { if (c[x] != null) p[x] = c[x]; else delete p[x]; }
    const o = { id: p.id };
    for (const x of keys) if (p[x] != null) o[x] = p[x];
    hs[k] = o;
  }
  if (me.cs) for (const r of me.routes) if (r.mgr && !r.ms) r.mgr = me.cs;
}
export function bestFreq(g, al, r, w = FREQ_W.bal, aim = null) {
  const st = r.st, mx = routeMaxFreq(g, al, r);
  if (!st || !st.seats || !r.freq || !mx) return r.freq;
  // Platser per tur räknas på de turer statistiken gäller (st.f), inte dagens r.freq –
  // annars ändras svaret varje gång man använder det innan nästa månad spelats.
  const f = st.f || r.freq, perFreq = st.seats / f;
  if (!st.pax) return Math.max(1, Math.min(mx, f));
  const pl = al.fleet.find((p) => p.r === r.id && !(p.del > g.m)), t = pl && W.types[pl.t];
  const A = W.airports[r.a], B = W.airports[r.b], y = yearOf(g.m);
  const c = t ? costPerTrip(t, distKm(A, B), A, B, y, al, (g.m - pl.built) / 12) : null;
  const fc = c ? (c.fuel + c.crew + c.maint + c.fees) * 4.345 : st.cost * 0.8 / f;   // per tur och retur i veckan, per månad
  const ppc = Math.max(0, (st.cost - fc * f) / st.pax), yld = st.rev / st.pax;
  const D0 = st.pax * (st.load >= 0.95 ? 1.25 : 1);   // fullt: efterfrågan är större än det vi ser
  // hur mycket fler turer ger (buggrättning 2026-12-22): när marknaden är långt ifrån mättad växer resenärerna i takt med turerna
  // (förut alltid upphöjt till 0,6 – en linje med en tur och vinst på varje tur stannade på en tur fast planen stod still)
  const mi = marketInfo(g, r.a, r.b), u = mi.monthly > 0 ? Math.max(0, Math.min(1, 1 - mi.pax / mi.monthly)) : 0, e = 0.6 + 0.4 * u;
  let best = f, bestV = -Infinity, bestA = 0, bestAV = -Infinity;
  for (let n = 1; n <= mx; n++) {
    const pax = Math.min(D0 * Math.pow(n / f, e), perFreq * n * 0.97);
    const v = pax * (yld - ppc) - n * fc + w * pax * yld;
    if (v > bestV + 1e-6) { bestV = v; best = n; }
    if (aim != null && pax / (perFreq * n) >= aim && v > bestAV + 1e-6) { bestAV = v; bestA = n; }   // mest vinst med minst målet i beläggning
  }
  // chefens mål är ett golv (användaren 2026-12-20): mest vinst efter kostnader bland turtätheterna som ger minst målets beläggning
  // når ingen turtäthet målet (t.ex. priset följer konkurrenterna) gäller mest vinst – förut föll linjen till en avgång och fastnade där
  if (aim != null) return Math.max(1, Math.min(mx, bestA || best));
  return Math.max(1, Math.min(mx, best));
}
// Kalkyl för en ny linje: uppskattad beläggning och resultat per månad.
export function routeEstimate(g, al, a, b, typeId, preset, freq, prices) {
  COST.diff = g.diff;
  const y = yearOf(g.m), A = W.airports[a], B = W.airports[b], d = distKm(A, B), t = W.types[typeId];
  const info = marketInfo(g, a, b), cab = cabinSeats(t, preset, y);
  const n = info.rivals.length + 1, ref = info.ref;
  const ratio = prices.E / ref;
  const awareness = Math.max(al.aware[A.cc] || 0, al.aware[B.cc] || 0, 0.02);
  const myShare = Math.min(0.95, (1 / n) * Math.pow(Math.max(0.3, ratio), -1.6) * (0.5 + awareness) * (0.7 + (al.rep - 50) / 100) * (info.rivals.length ? 1 : 1.2));
  const priceF = Math.min(2.6, Math.pow(Math.max(0.25, ratio), -1));
  const freqF = 1 - Math.exp(-freq / 3);
  const want = info.yearly / 12 * priceF * freqF * myShare;
  const seats = seatsOf(cab) * freq * 4.345 * 2;
  const pax = Math.min(want, seats * 0.97);
  const bizPax = Math.min(pax * info.biz, (cab.B + cab.F + (cab.W || 0)) * freq * 4.345 * 2);
  const rev = (pax - bizPax) * prices.E + bizPax * (cab.B ? prices.B : cab.F ? prices.F : cab.W ? prices.W || prices.E : prices.E);
  const c = costPerTrip(t, d, A, B, y, al, 0), k = freq * 4.345;
  const cost = (c.fuel + c.crew + c.maint + c.fees) * k + pax / 2 * (paxFee(A, y) + paxFee(B, y)) + pax * SERVICE_PAX[al.inv.service] * 0.7;
  // oh: försäljning, reklam och bonusprogram som andel av intäkten (bokförs för hela bolaget, inte på linjen). net = profit − oh,
  // det cheferna jämför med planens kapitalkostnad när de väljer nya linjer och nav (balans 2026-12-20: utan det blev förslagen för optimistiska)
  const oh = rev * ohShare(al, y);
  return { pax: Math.round(pax), seats: Math.round(seats), load: seats ? pax / seats : 0, rev: Math.round(rev), cost: Math.round(cost), profit: Math.round(rev - cost), oh: Math.round(oh), net: Math.round(rev - cost - oh), maxFreq: maxTrips(d, t, y) };
}
// Flygplatsens statistik förra månaden: resenärer, bolagens andelar och största resmål.
export function airportStats(g, ap) {
  const byAl = {}, dest = {};
  let pax = 0, deps = 0;
  for (const al of Object.values(g.al)) for (const r of al.routes) {
    if (!r.st || (r.a !== ap && r.b !== ap)) continue;
    const half = r.st.pax / 2;
    pax += half; deps += r.freq * 4.345;
    byAl[al.id] = (byAl[al.id] || 0) + half;
    const other = W.airports[r.a === ap ? r.b : r.a].city;
    dest[other] = (dest[other] || 0) + half;
  }
  const A = W.airports[ap], c = W.cities[A.city];
  return { pax, deps, byAl, dest: Object.entries(dest).sort((x, z) => z[1] - x[1]).slice(0, 20), biz: null, city: c };
}
// Marknadsandel totalt (resenärer) för ett bolag förra månaden.
export function totalShare(g, id) {
  let all = 0, mine = 0;
  for (const al of Object.values(g.al)) if (al.last) { all += al.last.pax; if (al.id === id) mine += al.last.pax; }
  return all ? mine / all : 0;
}
export function campaign(g, al, kind, target, pct, months) {
  const y = yearOf(g.m);
  if (kind === 'promo') {
    const r = al.routes.find((x) => x.id === target);
    if (!r) return false;
    r.promo = { pct, until: g.m + months };
    return true;
  }
  // reklam i ett land: kostar per månad efter landets välstånd
  const cost = Math.round(60000 * months * (0.3 + countryWealth(target, y) / 40));
  if (al.cash < cost) return false;
  al.cash -= cost; al.camp = al.camp || {}; al.camp[target] = g.m + months;
  return true;
}
export const campaignCost = (g, cc, months) => Math.round(60000 * months * (0.3 + countryWealth(cc, yearOf(g.m)) / 40));
void uidN;

/* ---------- Uppköp (docs/SPEC.md, Uppköp) ---------- */
// Bolagsvärde: flotta och kassa minus skulder, plus fem års vinst (bara om bolaget tjänar pengar).
const debtOf = (al) => al.loans.reduce((s, l) => s + l.bal, 0);
const yearProfit = (al) => { const h = al.hist.slice(-12); return h.length ? h.reduce((s, x) => s + x.profit, 0) * 12 / h.length : 0; };
export function companyValue(g, al) {
  const net = fleetValue(g, al) + al.cash - debtOf(al);
  return Math.round(Math.max(fleetValue(g, al) * 0.3, net + Math.max(0, yearProfit(al)) * 5));
}
// Köparens stil efter servicenivån: lågpris, normal eller premium.
export const styleOf = (al) => (al.ai ? (al.persona === 'p' ? 'prem' : al.persona === 'l' ? 'budget' : 'norm') : al.inv.service <= 1 ? 'budget' : al.inv.service >= 3 ? 'prem' : 'norm');
// Minoritetspost (2026-12-22): köp 10 % åt gången, högst 49 %. Priset är andelen av bolagsvärdet plus 10 %; ni får er andel av
// utdelningen, och vid ett bud på hela bolaget räknas den egna andelen av (ni köper bara resten). Sälj tillbaka för 95 % av värdet.
export const STAKE_STEP = 0.1, STAKE_MAX = 0.49;
export const stakePrice = (g, al, pct = STAKE_STEP) => Math.round(companyValue(g, al) * pct * 1.1);
export function buyStake(g, me, aid) {
  const al = g.al[aid];
  if (!al || al.dead || !al.ai || al.owner === me.id) return 'gone';
  const pct = Math.min(STAKE_STEP, STAKE_MAX - (al.stake || 0)); if (pct <= 0.001) return 'max';
  const tk = takeover(g, me, al); if (['insult', 'authority', 'state', 'enemy', 'own'].includes(tk.block)) return 'block';
  const c = stakePrice(g, al, pct); if (me.cash < c) return 'cash';
  me.cash -= c; al.stake = Math.round(((al.stake || 0) + pct) * 100) / 100;
  return null;
}
export function sellStake(g, me, aid) {
  const al = g.al[aid]; if (!al || !(al.stake > 0) || al.dead || al.owner === me.id) return false;
  me.cash += Math.round(companyValue(g, al) * al.stake * 0.95); delete al.stake; return true;
}
export const BID_WAIT = 3, BID_BAN = 12, INSULT = 0.7;   // vänta efter nej; ett kränkande bud (under 70 % av deras pris) stänger ett år
// Säljvilja 0–100 med skäl ([text, poäng]); block = skäl till att de inte säljer alls.
export function takeover(g, buyer, al) {
  const y = yearOf(g.m), value = companyValue(g, al), why = [];
  const add = (txt, v) => { if (v) why.push([txt, Math.round(v)]); return v; };
  const prof = yearProfit(al), rev = (al.hist.slice(-12).reduce((s, x) => s + x.rev, 0)) || 1, rt = rating(g, al);
  const crisis = prof < 0 && (al.cash < 0 || rt === 'CCC' || rt === 'B');
  let will = 30, block = null;
  will += prof < 0 ? add('Förlust senaste året', 25) : prof / rev > 0.08 ? add('Går bra just nu', -10) : 0;
  will += rt === 'CCC' || rt === 'B' ? add('Kreditbetyg ' + rt, 20) : rt === 'AAA' || rt === 'AA' ? add('Starka finanser (' + rt + ')', -5) : 0;
  if (al.cash < 0) will += add('Kassan är tom', 15);
  // I kris är stoltheten borta: personlighet, rykte och storlek väger lite.
  const pride = (v) => (crisis && v < 0 ? v * 0.3 : v);
  will += add({ a: 'Aggressivt bolag säljer motvilligt', c: 'Försiktigt bolag, lättare att förhandla med', p: 'Premiumbolag är stolta', l: '' }[al.persona] || '', pride({ a: -15, c: 10, p: -10, l: 0 }[al.persona] || 0));
  // Rykte och stil: ett fint bolag vill inte gå upp i ett sämre.
  const gap = buyer.rep - al.rep;
  will += add(gap >= 0 ? 'Ert rykte är bättre än deras' : 'Ert rykte är sämre än deras', pride(Math.max(-20, Math.min(15, gap * 0.6))));
  const bs = styleOf(buyer), ts = styleOf(al);
  if (ts === 'prem' && bs === 'budget') { if (!crisis) { add('Premiumbolag går inte upp i ett lågprisbolag', -40); block = 'style'; } else will += add('Premiumbolag går inte gärna upp i ett lågprisbolag', -15); }
  else if (ts === 'prem' && bs === 'norm') will += add('De tycker att er service är för enkel', pride(-15));
  else if (bs === ts) will += add('Ni har samma affärsidé', 5);
  if (gap < -20 && !crisis && !block) block = 'rep';
  // Storlek: ett litet bolag tas inte på allvar som köpare.
  const bp = (buyer.last && buyer.last.pax) || 0, tp = (al.last && al.last.pax) || 1;
  if (bp < tp * 0.2) will += add('Ni är mycket mindre än de', pride(-20)); else if (bp > tp * 2) will += add('Ni är större och stabilare', 5);
  // Press: linjer där ni möts.
  const shared = al.routes.filter((r) => buyer.routes.some((m) => (m.a === r.a && m.b === r.b) || (m.a === r.b && m.b === r.a))).length;
  if (shared) will += add('Ni pressar dem på ' + shared + ' linjer', Math.min(15, shared * 3));
  const rel = relOf(g, al.id);
  if (buyer.id === g.me && Math.abs(rel) >= 5) will += add(rel > 0 ? 'Er relation är god' : 'Er relation är dålig', Math.max(-25, Math.min(20, rel / 3)));
  if (buyer.id === g.me && rel <= -60 && !crisis) block = block || 'enemy';
  if (al.bidAt && g.m - al.bidAt < 12) will += add('Ni lade ett bud som de avvisade för ' + (g.m - al.bidAt) + ' mån sedan', -20);
  if (al.bidBan > g.m) block = block || 'insult';
  else if (al.bidAt && g.m - al.bidAt < BID_WAIT) block = block || 'wait';
  if (al.flag && !deregulated(W.airports[al.home].cc, y)) { add('Staten äger bolaget före avregleringen', -40); if (!(al.cash < 0 || rt === 'CCC')) block = 'state'; else will -= 40; }
  if (crisis) will += add('Bolaget är i kris: stoltheten är borta', 15);
  if (buyer.id === g.me && al.stake > 0) will += add('Ni äger redan ' + Math.round(al.stake * 100) + ' % av bolaget', 10);
  // Konkurrensmyndigheten (efter avregleringen): ingen får över 40 % av resenärerna i världsdelen genom köp
  const reg = regionOf(W.airports[al.home].cc), sh = deregulated(W.airports[al.home].cc, y) ? regionShare(g, [buyer.id, al.id, ...ownedBy(g, buyer.id)], reg) : 0;
  if (sh > AUTH_SHARE) { add('Konkurrensmyndigheten stoppar köp som ger över 40 % av marknaden i världsdelen', -50); block = 'authority'; }
  if (al.owner) block = 'own';
  will = Math.round(Math.max(0, Math.min(100, will)));
  // Deras pris: en premie som sjunker med säljviljan, och lite som bara de vet (samma hela året).
  const noise = 0.94 + (((g.seed ^ (y * 2654435761) ^ al.id.split('').reduce((s, c) => s * 31 + c.charCodeAt(0), 7)) >>> 0) % 1200) / 10000;
  // I kris säljer de billigt: bara en del av värdet när kassan är tom eller betyget lågt.
  const own = buyer.id === g.me && al.stake > 0 ? 1 - al.stake : 1;   // med en egen post köper ni bara resten
  const ask = Math.round(value * (1.45 - will / 100 * 0.6) * noise * (crisis ? 0.7 : 1) * own);
  // Budreglaget: spelet sätter lägsta och högsta rimliga bud.
  const min = Math.round(value * own * (crisis ? 0.35 : 0.6) / 1e5) * 1e5, max = Math.round(value * own * 2 / 1e5) * 1e5;
  return { value, will, min, max, why: why.sort((x, z) => Math.abs(z[1]) - Math.abs(x[1])), block, ask, debt: debtOf(al), crisis };
}
// Svaret på ett bud: 'yes', 'counter' (med motbud) eller 'no'.
export function bidAnswer(tk, amount) {
  if (tk.block) return { ans: 'no' };
  const r = amount / tk.ask;
  if (r >= 1) return { ans: 'yes' };
  if (r >= 0.88 && tk.will >= 25) return { ans: 'counter', amount: Math.ceil(tk.ask / 1e5) * 1e5 };
  return { ans: r < INSULT ? 'insult' : 'no' };
}
// Finansiering: kassa först, resten som förvärvslån (högst 60 % av deras flotta, 10 år).
export function bidFunding(g, buyer, al, amount) {
  const loan = Math.max(0, Math.min(fleetValue(g, al) * 0.6, amount - Math.max(0, buyer.cash - 2e6)));
  return { loan: Math.round(loan), cash: Math.round(amount - loan), ok: buyer.cash - (amount - loan) >= 0 };
}
// mid: andra omgången efter ett motbud (2026-12-22) – ni möts halvvägs; de antar om det är nära deras pris och de vill sälja,
// annars avbryter de förhandlingen.
export function placeBid(g, buyer, aid, amount, keep = false, mid = false) {
  const al = g.al[aid];
  if (!al || al.dead || !al.ai) return { ans: 'gone' };
  const tk = takeover(g, buyer, al), res = mid ? (!tk.block && amount >= tk.ask * 0.94 && tk.will >= 35 ? { ans: 'yes' } : { ans: 'no' }) : bidAnswer(tk, amount);
  if (res.ans === 'counter') al.bidLast = amount;
  if (res.ans === 'no' || res.ans === 'insult') al.bidAt = g.m;
  if (res.ans === 'insult') al.bidBan = g.m + BID_BAN;
  if (res.ans !== 'yes') return res;
  const f = bidFunding(g, buyer, al, amount);
  if (!f.ok) return { ans: 'cash' };
  if (f.loan > 0) takeLoan(g, buyer, f.loan, 'bank', 10, true);
  buyer.cash -= amount;
  delete al.stake; delete al.bidLast;
  if (keep) keepAsSub(g, buyer, al); else mergeInto(g, buyer, al);
  return res;
}
/* ---------- Konkurrensmyndighet, dotterbolag och uppköp mellan bolag (0.3) ---------- */
export const AUTH_SHARE = 0.4;
// Andel av resenärerna hos bolag med hemmabas i världsdelen.
export function regionShare(g, ids, reg) {
  let tot = 0, mine = 0;
  for (const a of Object.values(g.al)) { if (a.dead || !a.last || regionOf(W.airports[a.home].cc) !== reg) continue; tot += a.last.pax; if (ids.includes(a.id)) mine += a.last.pax; }
  return tot ? mine / tot : 0;
}
export const ownedBy = (g, id) => Object.values(g.al).filter((a) => !a.dead && a.owner === id).map((a) => a.id);
// Dotterbolag: namnet och identiteten finns kvar, automatiken sköter det och överskottet går till ägaren.
function keepAsSub(g, buyer, al) {
  al.owner = buyer.id; delete al.flag; al.sm = 'bal';
  if (buyer.id === g.me) addRel(g, al.id, 200);
  (g.news = g.news || []).push({ m: g.m, kind: 'subsidiary', id: al.id, name: al.name });
}
// Ett dotterbolag slås ihop med ägaren.
export function mergeSub(g, aid) {
  const al = g.al[aid], me = g.al[g.me];
  if (!al || al.dead || al.owner !== g.me) return false;
  mergeInto(g, me, al);
  return true;
}
// Varje månad: dotterbolagets överskott över reserven delas ut till ägaren (syns som övriga intäkter).
// Hur dotterbolaget drivs (användaren 2026-12-19): Växa behåller det mesta och bygger ut, Balans delar ut hälften,
// Ta ut vinst delar ut nästan allt, bygger inte ut och lägger ned förlustlinjer snabbare.
export const SUB_MODES = { grow: { keep: 3, share: 0.2 }, bal: { keep: 2, share: 0.5 }, cash: { keep: 1, share: 0.9 } };
function subDividend(g, al) {
  const o = al.owner && g.al[al.owner];
  if (!o || o.dead) { delete al.owner; delete al.ceo; delete al.sm; return; }
  const c = al.ceo, y = yearOf(g.m);
  if (c) {
    al.cash -= c.sal;   // dotterbolaget betalar sin vd
    if (monthOf(g.m) === retireMonth(c) && y - c.by >= retireAge(c)) { (g.news = g.news || []).push({ m: g.m, kind: 'subceo', id: al.id, name: al.name }); delete al.ceo; }
  }
  const M = al.owner === g.me ? SUB_MODES[al.sm] || SUB_MODES.bal : SUB_MODES.bal, x = al.cash - reserveOf(al) * M.keep;
  if (x > 0) { al.cash -= x * M.share; (o.extra = o.extra || []).push({ amt: Math.round(x * M.share), left: 1 }); }
}
// Vd:ns förmåga styr hur bra automatiken sköter dotterbolaget; utan vd går det sämre. Ny vd behöver tid (som andra chefer).
export function subSkill(g, al) {
  const c = al.ceo;
  if (!c) return 0.45;
  const t = g.m - c.hm, T = rampMonths(c), ramp = t < T ? 0.6 + 0.4 * t / T : 1;
  return clampN((0.5 + 0.1 * c.sk) * ramp, 0.3, 1);
}
export const subCandidates = (g, al) => candidates(g, al, 'adm', al.home).map((c) => ({ ...c, sal: Math.round(c.sal * 1.3) }));
export function hireSubCeo(g, aid, cid) {
  const al = g.al[aid], c = al && al.owner === g.me && subCandidates(g, al).find((x) => x.id === cid);
  if (!c) return false;
  al.ceo = { id: 'v' + aid + g.m, n: c.n, f: c.f, cc: c.cc, by: c.by, sk: c.sk, sal: c.sal, hm: g.m };
  return true;
}
export function setSubMode(g, aid, m) { const al = g.al[aid]; if (!al || al.owner !== g.me || !SUB_MODES[m]) return false; al.sm = m; return true; }
// Underprissättning: dominerande på en linje (minst 60 %) och sålt under egen kostnad med konkurrenter kvar.
// Varning efter 8 månader, efter 12 böter (2 % av årets intäkter) och lägsta pris (95 % av referensen) i ett år.
export function authority(g, me, y) {
  const keys = new Set();
  for (const a of Object.values(g.al)) if (!a.dead && a.id !== me.id && a.owner !== me.id) for (const r of a.routes) if (r.st) keys.add(mkKey(r.a, r.b));
  const ev = [];
  for (const r of me.routes) {
    if (r.floor && r.floor.until <= g.m) delete r.floor;
    if (!r.st || r.st.m !== g.m) continue;
    const A = W.airports[r.a], B = W.airports[r.b];
    const under = (deregulated(A.cc, y) || deregulated(B.cc, y)) && keys.has(mkKey(r.a, r.b)) && r.st.share >= 0.6 && r.st.pax > 0 && r.st.rev < r.st.cost * 0.95;
    r.under = under ? (r.under || 0) + 1 : Math.max(0, (r.under || 0) - 1);
    if (!r.under) delete r.under;
    if (r.under === 8) ev.push({ kind: 'predwarn', a: r.a, b: r.b, m: g.m });
    if (r.under >= 12) {
      const rev12 = me.hist.slice(-12).reduce((s, h) => s + h.rev, 0), fine = Math.round(Math.max(0.5e6 * yieldIdx(y), rev12 * 0.02));
      me.xcost = (me.xcost || 0) + fine;
      r.floor = { p: Math.round(refFare(distKm(A, B), y) * 0.95), until: g.m + 12 };
      r.p.E = Math.max(r.p.E, r.floor.p); r.promo = null; delete r.under;
      ev.push({ kind: 'predfine', a: r.a, b: r.b, cost: fine, m: g.m });
    }
  }
  return ev;
}
// Bud på ditt bolag: går det dåligt länge kan en större konkurrent lägga bud (inte på lätt svårighet).
function bidOnMe(g, me, y) {
  if (g.diff === 'easy' || (g.bidMeAt && g.m - g.bidMeAt < 12) || monthOf(g.m) % 3 !== 0 || (g.pending || []).some((d) => d.kind === 'bidme')) return;
  const rt = rating(g, me);
  if (!(yearProfit(me) < 0 && me.hist.length >= 12 && (me.cash < reserveOf(me) || ['BB', 'B', 'CCC'].includes(rt)))) return;
  const value = companyValue(g, me), reg = regionOf(W.airports[me.home].cc);
  const buyers = Object.values(g.al).filter((a) => a.ai && !a.dead && !a.owner && a.last && me.last && a.last.pax > me.last.pax && yearProfit(a) > 0 && a.cash + bankLimit(g, a) > value)
    .sort((a, b) => (regionOf(W.airports[b.home].cc) === reg) - (regionOf(W.airports[a.home].cc) === reg) || b.last.pax - a.last.pax);
  if (!buyers.length || rng(g) > 0.5) return;
  const b = buyers[0];
  g.bidMeAt = g.m;
  (g.pending = g.pending || []).push({ kind: 'bidme', id: nid(g, 'q'), m: g.m, al: b.id, amt: Math.round(value * (0.9 + rng(g) * 0.35) / 1e5) * 1e5 });
}
// Konkurrenter köper varandra: en gång om året kan ett friskt bolag köpa ett bolag i kris i samma världsdel.
function aiMerge(g, y) {
  if (monthOf(g.m) !== 5 || rng(g) > 0.6) return;
  const live = Object.values(g.al).filter((a) => a.ai && !a.dead && !a.owner && a.last && a.hist.length >= 12);
  const targets = live.filter((a) => { const rt = rating(g, a); return yearProfit(a) < 0 && (a.cash < 0 || rt === 'B' || rt === 'CCC'); });
  for (const t of targets) {
    const reg = regionOf(W.airports[t.home].cc);
    const bs = live.filter((a) => a !== t && regionOf(W.airports[a.home].cc) === reg && yearProfit(a) > 0 && a.last.pax > t.last.pax);
    for (const b of bs.sort((x, z) => z.last.pax - x.last.pax)) {
      const tk = takeover(g, b, t);
      if (tk.block || b.cash + bankLimit(g, b) < tk.ask) continue;
      const short = tk.ask - Math.max(0, b.cash - 1e6);
      if (short > 0 && !takeLoan(g, b, short, 'bank', 10, true)) continue;
      b.cash -= tk.ask;
      mergeInto(g, b, t);
      g.news[g.news.length - 1].by = b.name;
      return;
    }
  }
}
// Slå ihop: flotta, linjer, lån, kassa och kunder blir köparens. Deras hemmabas blir ett nav.
function mergeInto(g, buyer, al) {
  if (al.home !== buyer.home && !hubsOf(buyer).includes(al.home)) (buyer.hubs = buyer.hubs || []).push({ ap: al.home, since: g.m });
  const pax = (x) => (x.last && x.last.pax) || 1, w = pax(al) / (pax(al) + pax(buyer));
  buyer.rep = Math.round(buyer.rep * (1 - w) + al.rep * w);
  for (const p of al.fleet) buyer.fleet.push(p);
  for (const r of al.routes) {
    const same = buyer.routes.find((m) => (m.a === r.a && m.b === r.b) || (m.a === r.b && m.b === r.a));
    if (same) { for (const id of r.planes) { same.planes.push(id); const p = buyer.fleet.find((x) => x.id === id); if (p) p.r = same.id; } same.freq = Math.min(same.freq + r.freq, routeMaxFreq(g, buyer, same)); }
    else { r.since = g.m; buyer.routes.push(r); }
  }
  for (const l of al.loans) buyer.loans.push(l);
  buyer.cash += al.cash;
  for (const [k, v] of Object.entries(al.aware)) buyer.aware[k] = Math.max(buyer.aware[k] || 0, v);
  for (const [k, v] of Object.entries(al.loyal)) { const c = buyer.loyal[k] || [0, 0]; buyer.loyal[k] = [Math.max(c[0], v[0]), Math.max(c[1], v[1])]; }
  al.dead = g.m; al.fleet = []; al.routes = []; al.loans = []; al.loyal = {}; al.aware = {}; al.hist = []; al.last = null; al.cash = 0; routesChanged(g);
  (g.news = g.news || []).push({ m: g.m, kind: 'acquired', id: al.id, name: al.name });
}
