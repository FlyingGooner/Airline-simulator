// views/start.js – startskärmen (tre sparplatser) och Nytt spel (fyra steg: år och valuta, startpaket, bolaget, svårighet).
import { W, newGame, apOpen, typeAvail, typeExists, CURRENCIES, DIFFS } from '../sim.js';
import { S, el, btn, card, money, monthName, logo, seg, country } from '../ui.js';
import { SLOTS, slotInfo, deleteSlot, loadSlot } from '../store.js';

/* ---------- Sparplatser ---------- */
export function render() {
  return [
    el('header', { class: 'start-head' }, el('p', { class: 'lead', text: 'Bygg ett flygbolag från 1960 till 2040.' })),
    el('ul', { class: 'slots' }, SLOTS.map((n) => {
      const s = slotInfo(n);
      if (!s) return el('li', {}, el('button', { type: 'button', class: 'slot empty', 'data-act': 'newgame', 'data-n': n },
        el('span', { class: 'slot-n', text: String(n) }), el('span', { class: 'slot-main' }, el('b', { text: 'Tom sparplats' }), el('small', { text: 'Starta ett nytt spel' })), el('span', { class: 'chev', 'aria-hidden': 'true', text: '›' })));
      return el('li', { class: 'slot-li' }, el('button', { type: 'button', class: 'slot', 'data-act': 'continue', 'data-n': n },
        el('span', { class: 'slot-n', text: String(n) }),
        el('span', { class: 'slot-main' }, el('b', { 'data-no-tr': '', text: s.name }), el('small', { text: monthName(s.m) + (s.over ? ' · avslutat' : '') })),
        el('span', { class: 'slot-cash', text: money(s.cash) }), el('span', { class: 'chev', 'aria-hidden': 'true', text: '›' })),
        el('button', { type: 'button', class: 'icon-btn danger', 'data-act': 'delslot', 'data-n': n, 'aria-label': 'Ta bort spelet', text: '🗑' }));
    })),
    el('p', { class: 'muted center', text: 'Spelet sparas på den här enheten efter varje spelad månad. Under Inställningar kan du spara en backup-fil.' }),
  ];
}

/* ---------- Startpaket ---------- */
// Plantyper som finns ett visst år, närmast önskat antal platser inom storleksklasserna.
function pickType(y, sizes, seats, used) {
  const ok = W.typeList.filter((t) => sizes.includes(t.size) && (used ? typeExists(t, y) && y <= t.to + 20 : typeAvail(t, y)));
  ok.sort((a, b) => Math.abs(a.seats - seats) - Math.abs(b.seats - seats) || b.from - a.from);
  return ok[0] || W.typeList.filter((t) => typeAvail(t, y))[0];
}
export const PACKS = {
  region: { name: 'Regionalbolaget', text: 'Små plan, låga kostnader och en mindre flygplats som bas. Säkert men långsamt.', cash: 9e6,
    planes: (y) => { const t = pickType(y, ['turbo', 'prop', 'region'], 70); return [{ t: t.id }, { t: t.id }]; }, inv: { service: 2, marketing: 2 }, aware: 0.25 },
  challenger: { name: 'Utmanaren', text: 'Begagnade plan med tät stolsrad, låga priser och mycket reklam. Snabb tillväxt men tunna marginaler.', cash: 12e6,
    planes: (y) => { const t = pickType(y, ['jet'], 150, true); const age = Math.min(14, Math.max(2, y - t.from - 1)); return [{ t: t.id, age, cond: 0.75, preset: 'max' }, { t: t.id, age, cond: 0.75, preset: 'max' }, { t: t.id, age: age + 2, cond: 0.7, preset: 'max' }]; },
    inv: { service: 1, marketing: 3 }, aware: 0.2 },
  big: { name: 'Det nya stora', text: 'Nya plan, bra service och en stor flygplats. Stora lån – det måste gå bra från start.', cash: 20e6,
    planes: (y) => { const t = pickType(y, ['jet'], 170); const w = pickType(y, ['wide', 'jumbo', 'jet'], 280); return [{ t: t.id, preset: 'prem' }, { t: t.id, preset: 'prem' }, { t: w.id, preset: 'prem' }]; },
    loan: true, inv: { service: 3, marketing: 2 }, aware: 0.3 },
};
// Förslag på bas efter valuta och paket.
const HOMES = { SEK: ['ARN', 'VST', 'ARN'], NOK: ['OSL', 'BGO', 'OSL'], DKK: ['CPH', 'BIL', 'CPH'], EUR: ['CDG', 'BVA', 'FRA'], GBP: ['LHR', 'STN', 'LHR'], USD: ['JFK', 'MDW', 'JFK'],
  JPY: ['HND', 'ITM', 'HND'], AUD: ['SYD', 'MEL', 'SYD'], CAD: ['YYZ', 'YVR', 'YYZ'], CHF: ['ZRH', 'GVA', 'ZRH'] };
function suggestHome(cur, pack, y) {
  const list = HOMES[cur] || HOMES.SEK, i = pack === 'region' ? 1 : pack === 'big' ? 2 : 0;
  for (const id of [list[i], list[0], 'LHR']) { const a = W.airports[id]; if (a && apOpen(a, y)) return id; }
  return 'LHR';
}
const YEARS = [1960, 1965, 1970, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025];
const COLORS = ['#1d4e89', '#b3261e', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f', '#37474f', '#c2185b'];
const SYMS = ['star', 'wave', 'bird', 'arrow', 'sun', 'leaf', 'crown'];
const STEPS = ['År och valuta', 'Startpaket', 'Bolaget', 'Svårighet'];
const DIFF_TEXT = { easy: ['Lätt', 'Billigare lån, långsammare konkurrenter.'], normal: ['Normal', 'Som det var.'], hard: ['Svår', 'Dyrare lån, konkurrenterna svarar snabbt.'], expert: ['Expert', 'Som svår, men inget får gå fel.'] };

function newWiz(n) {
  return { n, step: 0, year: 1980, cur: 'SEK', pack: 'challenger', name: 'Nordljus', code: 'NL', color: COLORS[0], sym: 'star', home: null, diff: 'normal', q: '' };
}
export function wizard() {
  const w = S.wiz, y = w.year;
  if (!w.home) w.home = suggestHome(w.cur, w.pack, y);
  const head = el('header', { class: 'wiz-head' },
    el('button', { type: 'button', class: 'icon-btn', 'data-act': 'close', 'aria-label': 'Avbryt', text: '✕' }),
    el('div', {}, el('h1', { class: 'title sm', text: 'Nytt spel' }), el('p', { class: 'muted', text: STEPS[w.step] })),
    el('ol', { class: 'dots', 'aria-hidden': 'true' }, STEPS.map((_, i) => el('li', { class: i <= w.step ? 'on' : '' }))));
  let body;
  if (w.step === 0) body = [
    card('', el('h2', { text: 'Startår' }), el('div', { class: 'chips' }, YEARS.map((yr) => el('button', { type: 'button', class: 'chip' + (yr === y ? ' on' : ''), 'data-act': 'wset', 'data-k': 'year', 'data-v': yr, text: String(yr) }))),
      el('p', { class: 'muted', text: eraText(y) })),
    card('', el('h2', { text: 'Valuta' }), el('div', { class: 'chips' }, Object.keys(CURRENCIES).map((c) => el('button', { type: 'button', class: 'chip' + (c === w.cur ? ' on' : ''), 'data-act': 'wset', 'data-k': 'cur', 'data-v': c, text: c }))),
      el('p', { class: 'muted', text: 'Alla belopp visas i den här valutan. Du kan byta under Inställningar.' })),
  ];
  else if (w.step === 1) body = Object.entries(PACKS).map(([k, p]) => {
    const planes = p.planes(y);
    return el('button', { type: 'button', class: 'pack' + (w.pack === k ? ' on' : ''), 'data-act': 'wset', 'data-k': 'pack', 'data-v': k },
      el('b', { text: p.name }), el('span', { text: p.text }),
      el('small', { 'data-no-tr': '', text: planes.map((x) => W.types[x.t].name).join(', ') }),
      el('small', { text: 'Kassa ' + money(p.cash) + (p.loan ? ' · planen på lån' : '') }));
  });
  else if (w.step === 2) {
    const me = { color: w.color, accent: '#ffffff', logo: { sym: w.sym, shape: 'circle' } };
    const q = w.q.trim().toLowerCase();
    const hits = q ? W.apList.filter((a) => apOpen(a, y) && (a.name.toLowerCase().includes(q) || W.cities[a.city].name.toLowerCase().includes(q) || a.id.toLowerCase() === q)).slice(0, 8) : [];
    const home = W.airports[w.home];
    body = [
      card('id-card', el('div', { class: 'id-preview' }, logo(me, 48), el('div', {}, el('b', { 'data-no-tr': '', text: w.name || '…' }), el('small', { 'data-no-tr': '', text: w.code }))),
        el('label', { class: 'field' }, el('span', { text: 'Namn' }), el('input', { type: 'text', value: w.name, maxlength: 30, 'data-live': 'wname', autocomplete: 'off' })),
        el('label', { class: 'field' }, el('span', { text: 'Kod (2 tecken)' }), el('input', { type: 'text', value: w.code, maxlength: 2, 'data-live': 'wcode', autocomplete: 'off', class: 'code-in' })),
        el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Färg' }, COLORS.map((c) => el('button', { type: 'button', class: 'swatch c' + c.slice(1) + (c === w.color ? ' on' : ''), 'data-act': 'wset', 'data-k': 'color', 'data-v': c, 'aria-label': 'Färg ' + c, 'aria-pressed': c === w.color ? 'true' : 'false' }))),
        el('div', { class: 'syms' }, SYMS.map((sy) => el('button', { type: 'button', class: 'sym-btn' + (sy === w.sym ? ' on' : ''), 'data-act': 'wset', 'data-k': 'sym', 'data-v': sy, 'aria-label': 'Symbol' }, logo({ color: '#8e8e93', accent: '#ffffff', logo: { sym: sy } }, 30))))),
      card('', el('h2', { text: 'Hemmabas' }), el('p', {}, el('b', { 'data-no-tr': '', text: home.name }), el('span', { class: 'muted', 'data-no-tr': '', text: ' · ' + W.cities[home.city].name + ', ' + country(home.cc) })),
        el('p', { class: 'muted', text: 'Alla flygplatser kan vara bas. En stor flygplats har fler resenärer men högre avgifter.' }),
        el('input', { type: 'search', class: 'search', placeholder: 'Sök flygplats eller stad', value: w.q, 'data-live': 'wq', autocomplete: 'off' }),
        el('ul', { class: 'pick-list', id: 'ap-hits' }, hits.map((a) => apHit(a)))),
    ];
  } else body = [
    card('', el('h2', { text: 'Svårighet' }), el('div', { class: 'opts' }, DIFFS.map((d) => el('button', { type: 'button', class: 'opt' + (d === w.diff ? ' on' : ''), 'data-act': 'wset', 'data-k': 'diff', 'data-v': d },
      el('b', { text: DIFF_TEXT[d][0] }), el('small', { text: DIFF_TEXT[d][1] }))))),
    card('summary', el('h2', { text: 'Sammanfattning' }),
      el('p', { 'data-no-tr': '', text: w.name + ' (' + w.code + ') · ' + W.airports[w.home].name }),
      el('p', { text: PACKS[w.pack].name + ' · start januari ' + y + ' · ' + w.cur })),
  ];
  const nav = el('div', { class: 'wiz-nav' },
    w.step ? btn('Tillbaka', 'wstep', { class: 'btn', 'data-d': -1 }) : el('span'),
    w.step < 3 ? btn('Nästa', 'wstep', { class: 'btn primary', 'data-d': 1 }) : btn('Starta spelet', 'wstart', { class: 'btn primary' }));
  return [head, ...body, nav];
}
const apHit = (a) => el('li', {}, el('button', { type: 'button', class: 'row', 'data-act': 'wset', 'data-k': 'home', 'data-v': a.id },
  el('span', { class: 'row-main' }, el('b', { 'data-no-tr': '', text: a.name }), el('small', { 'data-no-tr': '', text: W.cities[a.city].name + ', ' + country(a.cc) })),
  el('span', { class: 'size-tag', text: ['', 'liten', 'mellan', 'stor', 'mycket stor'][a.size] })));
function eraText(y) {
  if (y < 1970) return 'Propellerplan och de första jetplanen. Flyget är dyrt och priserna är reglerade.';
  if (y < 1979) return 'Jumbojetens tid. Oljekriser väntar. Priserna är fortfarande reglerade.';
  if (y < 1993) return 'USA avreglerar 1978, Europa följer omkring 1993. Business class införs.';
  if (y < 2008) return 'Fri konkurrens och lågprisbolag. Biljetterna säljs på nätet.';
  return 'Snåla plan, hård konkurrens och dyrt bränsle.';
}

/* ---------- Handlingar ---------- */
export const SHEETS = {
  delslot: (sh) => [el('h2', { text: 'Ta bort spelet?' }), el('p', { text: 'Spelet på sparplats ' + sh.id + ' tas bort från den här enheten. Det går inte att ångra.' }),
    el('div', { class: 'dlg-actions' }, btn('Ta bort', 'delslotok', { class: 'btn danger', 'data-n': sh.id }), btn('Avbryt', 'close', { class: 'btn' }))],
};
export const ACTS = {
  newgame: (t, c) => { S.wiz = newWiz(+t.dataset.n); c.render(); scrollTo(0, 0); },
  continue: (t, c) => { const n = +t.dataset.n, g = loadSlot(n); if (g) c.openGame(n, g); },
  delslot: (t, c) => { S.sheet = { kind: 'delslot', id: t.dataset.n }; c.render(); },
  delslotok: (t, c) => { deleteSlot(+t.dataset.n); S.sheet = null; c.render(); },
  wset: (t, c) => {
    const w = S.wiz, k = t.dataset.k, v = t.dataset.v;
    w[k] = k === 'year' ? +v : v;
    if (k === 'year' || k === 'cur' || k === 'pack') w.home = null;
    if (k === 'home') w.q = '';
    c.render();
  },
  wname: (t) => { S.wiz.name = t.value.slice(0, 30); const b = document.querySelector('.id-preview b'); if (b) b.textContent = S.wiz.name || '…'; },
  wcode: (t) => { S.wiz.code = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2); t.value = S.wiz.code; const s = document.querySelector('.id-preview small'); if (s) s.textContent = S.wiz.code; },
  wq: (t) => {
    S.wiz.q = t.value;
    const q = t.value.trim().toLowerCase(), y = S.wiz.year;
    const hits = q ? W.apList.filter((a) => apOpen(a, y) && (a.name.toLowerCase().includes(q) || W.cities[a.city].name.toLowerCase().includes(q) || a.id.toLowerCase() === q)).slice(0, 8) : [];
    document.getElementById('ap-hits')?.replaceChildren(...hits.map(apHit));
  },
  wstep: (t, c) => { const w = S.wiz; if (w.step === 2 && (!w.name.trim() || w.code.length < 2)) { document.querySelector('.field input')?.focus(); return; } w.step = Math.max(0, Math.min(3, w.step + +t.dataset.d)); c.render(); scrollTo(0, 0); },
  wstart: (t, c) => {
    const w = S.wiz, p = PACKS[w.pack], y = w.year;
    const planes = p.planes(y);
    const loanAmt = p.loan ? planes.reduce((s, x) => s + W.types[x.t].price, 0) * 0.8 : 0;
    const g = newGame({ year: y, cur: w.cur, diff: w.diff, seed: (Date.now() ^ (Math.random() * 4294967296)) >>> 0,
      me: { name: w.name.trim(), code: w.code, color: w.color, accent: '#ffffff', logo: { sym: w.sym, shape: 'circle' }, home: w.home },
      cash: p.cash + (p.loan ? 0 : 0), planes, inv: p.inv, aware: p.aware, loans: p.loan ? [{ amount: loanAmt, kind: 'plane', years: 12 }] : [] });
    // Nya plan på lån: lånet betalar planen (kassan rörs inte).
    if (p.loan) g.al.P.cash -= loanAmt;
    S.wiz = null;
    c.openGame(w.n, g);
    c.persist();
  },
};
