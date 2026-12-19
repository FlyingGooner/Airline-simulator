// packs.js – de tre startpaketen och hur ett nytt spel skapas från dem. Ren modul (ingen DOM): används av Nytt spel (views/start.js),
// testerna och den automatiska testspelaren (tools/balance.mjs).
import { W, newGame, homeAirport, typeAvail, typeExists } from './sim.js';

/* ---------- Startpaket ---------- */
// Plantyper som finns ett visst år, närmast önskat antal platser inom storleksklasserna.
// rw = hemmabasens banlängd: planen måste kunna starta där (annars närmaste typ som kan det, oavsett storlek).
function pickType(y, sizes, seats, used, rw = 9999) {
  const can = (t) => (used ? typeExists(t, y) && y <= t.to + 20 : typeAvail(t, y)) && t.runway <= rw;
  const near = (list) => list.sort((a, b) => Math.abs(a.seats - seats) - Math.abs(b.seats - seats) || b.from - a.from)[0];
  return near(W.typeList.filter((t) => sizes.includes(t.size) && can(t))) || near(W.typeList.filter(can)) || W.typeList.filter((t) => typeAvail(t, y))[0];
}
export const PACKS = {
  region: { name: 'Regionalbolaget', text: 'Små plan, låga kostnader och en mindre flygplats som bas. Säkert men långsamt.', cash: 9e6,
    planes: (y, rw) => { const t = pickType(y, ['turbo', 'prop', 'region'], 70, false, rw); return [{ t: t.id }, { t: t.id }]; }, inv: { service: 2, marketing: 2 }, aware: 0.25 },
  challenger: { name: 'Utmanaren', text: 'Begagnade plan med tät stolsrad, låga priser och mycket reklam. Snabb tillväxt men tunna marginaler.', cash: 12e6,
    planes: (y, rw) => { const t = pickType(y, ['jet'], 150, true, rw); const age = Math.min(14, Math.max(2, y - t.from - 1)); return [{ t: t.id, age, cond: 0.75, preset: 'max' }, { t: t.id, age, cond: 0.75, preset: 'max' }, { t: t.id, age: age + 2, cond: 0.7, preset: 'max' }]; },
    inv: { service: 1, marketing: 3 }, aware: 0.2 },
  big: { name: 'Det nya stora', text: 'Nya plan, bra service och en stor flygplats. Stora lån – det måste gå bra från start.', cash: 20e6,
    // före 1970 är marknaden liten: inget bredkroppsplan, och före 1966 propellerplan (de första jetplanen är för dyra för ett nytt bolag)
    planes: (y, rw) => { const t = y < 1966 ? pickType(y, ['prop', 'turbo'], 100, false, rw) : pickType(y, ['jet'], 170, false, rw); const w = y < 1970 ? pickType(y, ['prop', 'turbo', 'region'], 90, false, rw) : pickType(y, ['wide', 'jumbo', 'jet'], 280, false, rw); return [{ t: t.id, preset: 'prem' }, { t: t.id, preset: 'prem' }, { t: w.id, preset: 'prem' }]; },
    loan: true, inv: { service: 3, marketing: 2 }, aware: 0.3 },
};
// Förslag på bas efter valuta och paket.
const HOMES = { SEK: ['ARN', 'VST', 'ARN'], NOK: ['OSL', 'BGO', 'OSL'], DKK: ['CPH', 'BIL', 'CPH'], EUR: ['CDG', 'BVA', 'FRA'], GBP: ['LHR', 'STN', 'LHR'], USD: ['JFK', 'MDW', 'JFK'],
  JPY: ['HND', 'ITM', 'HND'], AUD: ['SYD', 'MEL', 'SYD'], CAD: ['YYZ', 'YVR', 'YYZ'], CHF: ['ZRH', 'GVA', 'ZRH'] };
export function suggestHome(cur, pack, y) {
  const list = HOMES[cur] || HOMES.SEK, i = pack === 'region' ? 1 : pack === 'big' ? 2 : 0;
  // flygplatsen själv om den är öppen det året, annars stadens största öppna (Arlanda öppnar 1962: då Bromma)
  for (const id of [list[i], list[0], 'LHR']) { const h = homeAirport(id, y); if (h) return h; }
  return 'LHR';
}
// Ett nytt spel från ett startpaket. Nya plan på lån: lånet betalar planen (kassan rörs inte).
export function startGame({ year, cur, diff, pack, seed, me }) {
  const p = PACKS[pack] || PACKS.region, planes = p.planes(year, W.airports[me.home] ? W.airports[me.home].runway : 9999);
  const loanAmt = p.loan ? planes.reduce((s, x) => s + W.types[x.t].price, 0) * 0.8 : 0;
  const g = newGame({ year, cur, diff, seed, me, cash: p.cash, planes, inv: p.inv, aware: p.aware, loans: p.loan ? [{ amount: loanAmt, kind: 'plane', years: 18 }] : [] });
  if (p.loan) g.al.P.cash -= loanAmt;
  return g;
}
