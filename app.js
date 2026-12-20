// app.js – Airline buddy: start, flikar, Bakåt, lager (sheets), spela månad och spola fram, sparning.
// Simuleringen ligger i sim.js (ren logik), sparningen i store.js, vyerna i views/. Rendering bara via el()/svg().
import { init, stepMonth, yearOf, LAST_YEAR } from './sim.js';
import { S, el, toast, me, monthName } from './ui.js';
import { playbar } from './views/report.js';
import { topLayer, layerDepth, closeTop } from './nav.js';
import { saveSlot, loadSlot, saveSettings } from './store.js';
import { drawScene } from './scene.js';
import * as start from './views/start.js';
import * as hub from './views/hub.js';
import * as routes from './views/routes.js';
import * as fleet from './views/fleet.js';
import * as company from './views/company.js';
import * as people from './views/people.js';
import * as settings from './views/settings.js';
import * as report from './views/report.js';
import * as decide from './views/decide.js';
import * as staff from './views/staff.js';

const CONFIG = {
  startView: 'map',
  autosave: true,          // sparar efter varje spelad period
  chunk: 3,                // månader per steg vid framspolning (skärmen hinner rita däremellan)
};

const app = document.getElementById('app'), tabbar = document.querySelector('.tabbar'), sceneHost = document.getElementById('scene');
const dlg = document.getElementById('sheet'), dlg2 = document.getElementById('sheet2');
const VIEWS = { map: hub.render, routes: routes.render, fleet: fleet.render, people: people.render, company: company.render, settings: settings.render };
const SHEETS = { ...hub.SHEETS, ...routes.SHEETS, ...fleet.SHEETS, ...company.SHEETS, ...settings.SHEETS, ...start.SHEETS, ...decide.SHEETS, ...staff.SHEETS, ...people.SHEETS, report: report.render };
const SLIDE = {
  // reglage: medan man drar uppdateras bara texten, när man släpper ritas vyn om
  slide: (t) => { const f = ACTS[t.dataset.set]; if (!f) return; const txt = f(+t.value, t); const v = t.closest('.slider')?.querySelector('.sl-val'); if (v && txt != null) v.textContent = txt; },
  slidedone: (t, c) => { const f = ACTS[t.dataset.set]; if (f) { f(+t.value, t); c.render(); } },
};
function foldAct(t, c) {   // fäll ut eller ihop ett kort (fold() i ui.js)
  const k = t.dataset.k;
  if (S.fold.has(k)) S.fold.delete(k); else S.fold.add(k);
  c.render();
}
const ACTS = { fold: foldAct, ...SLIDE, ...start.ACTS, ...hub.ACTS, ...routes.ACTS, ...fleet.ACTS, ...company.ACTS, ...settings.ACTS, ...report.ACTS, ...decide.ACTS, ...staff.ACTS, ...people.ACTS };

/* ---------- Ritning ---------- */
function safe(fn, ...a) {
  try { return fn(...a); } catch (e) {
    return el('section', { class: 'card err' }, el('h2', { text: 'Något gick fel' }), el('p', { class: 'muted', text: String((e && e.message) || e).slice(0, 200) }),
      el('button', { type: 'button', class: 'btn', 'data-act': 'reload', text: 'Ladda om' }));
  }
}
// Bakgrundens trafik: bolagen som flyger från flygplatsen (mest först), deras plantyper och hur mycket trafik det är.
function sceneTraffic(ap) {
  const n = {}, types = [];
  let routes = 0;
  for (const al of Object.values(S.g.al)) {
    if (al.dead) continue;
    let c = al.home === ap ? 4 : 0;
    for (const r of al.routes) if (r.a === ap || r.b === ap) {
      c++; routes++;
      for (const id of r.planes.slice(0, 3)) { const p = al.fleet.find((x) => x.id === id); if (p && types.length < 60) types.push(p.t); }
    }
    if (c) n[al.id] = c;
  }
  const liv = Object.entries(n).sort((x, z) => z[1] - x[1]).slice(0, 8).map(([id]) => ({ c: S.g.al[id].color, a: S.g.al[id].accent }));
  return { liv, types, busy: routes >= 25 ? 3 : routes >= 8 ? 2 : 1 };
}
function render() {
  const game = !!S.g;
  document.body.classList.toggle('in-game', game);
  tabbar.hidden = !game;
  if (game) {
    app.dataset.view = S.view;
    app.replaceChildren(...[safe(VIEWS[S.view])].flat(Infinity).filter(Boolean));
    for (const t of tabbar.querySelectorAll('[data-view]')) {
      const on = t.dataset.view === S.view;
      t.classList.toggle('on', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    }
  } else {
    app.dataset.view = 'start';
    app.replaceChildren(...[safe(S.wiz ? start.wizard : start.render)].flat(Infinity).filter(Boolean));
  }
  const pb = document.getElementById('playbar');
  pb.hidden = !game;
  if (game) pb.replaceChildren(...[safe(playbar)].flat());
  const ap = game ? (S.hub || me().home) : (S.wiz && S.wiz.home) || 'ARN';
  drawScene(sceneHost, ap, game ? S.g.m : (S.wiz ? S.wiz.year * 12 + 6 : new Date().getFullYear() * 12 + new Date().getMonth()), game ? sceneTraffic(ap) : {});
  sheets();
  syncHistory();
}
// Lagren ritas i två <dialog>: sheet (vyns lager eller rapporten) och sheet2 (bekräftelse ovanpå).
function sheets() {
  const one = S.report ? { kind: 'report' } : S.sheet;
  fill(dlg, one);
  fill(dlg2, S.sheet2);
}
function fill(d, sh) {
  if (!sh) { const sn = d.querySelector('#snackbar'); if (sn) document.body.append(sn); if (d.open) d.close(); d.replaceChildren(); return; }
  const fn = SHEETS[sh.kind];
  d.dataset.kind = sh.kind;
  const keep = d.open && d.dataset.k === sheetKey(sh) ? d.querySelector('.sheet-body')?.scrollTop || 0 : 0;
  const snack = d.querySelector('#snackbar');   // toasten ligger i arket medan den visas: behåll den
  d.replaceChildren(el('div', { class: 'sheet-grab', 'aria-hidden': 'true' }), el('div', { class: 'sheet-body' }, ...[safe(fn, sh)].flat(Infinity).filter(Boolean)));
  if (snack) d.append(snack);
  d.dataset.k = sheetKey(sh);
  if (!d.open) d.showModal();
  if (keep) d.querySelector('.sheet-body').scrollTop = keep;
}
const sheetKey = (sh) => sh.kind + ':' + (sh.id || '');
for (const d of [dlg, dlg2]) {
  d.addEventListener('cancel', (ev) => { ev.preventDefault(); back(); });
  d.addEventListener('click', (ev) => { if (ev.target === d) back(); });   // tryck utanför
}
// Stäng översta lagret via historiken (samma väg som telefonens Bakåt).
function back() { if (topLayer(S)) { closeTop(S); render(); } }

/* ---------- Bakåt (som Task buddy): flikar och lager i historiken, popstate stänger det översta ---------- */
let histDepth = 0, navTimer = 0, pendingView = null, ownNav = false;
function syncHistory() {
  if (ownNav) return;
  const d = layerDepth(S);
  if (d > histDepth) { for (let i = histDepth + 1; i <= d; i++) history.pushState({ app: 1, layer: topLayer(S), depth: i }, '', location.hash); histDepth = d; }
  else if (d < histDepth) {
    const k = histDepth - d; histDepth = d; ownNav = true;
    S.navPending = true; clearTimeout(navTimer);
    navTimer = setTimeout(() => { S.navPending = false; }, 400);
    history.go(-k);
  }
}
function closeLayers() { S.sheet = null; S.sheet2 = null; S.report = null; }
function go(v, push = true) {
  if (!Object.hasOwn(VIEWS, v)) v = CONFIG.startView;
  if (push && ownNav) { pendingView = v; return; }
  if (push) histDepth = Math.min(histDepth, layerDepth(S));
  S.view = v;
  if (location.hash !== '#' + v) {
    if (push) history.pushState({ app: 1, depth: histDepth }, '', '#' + v); else history.replaceState({ app: 1, depth: histDepth }, '', '#' + v);
  }
  render();
  scrollTo(0, 0);
}
addEventListener('popstate', (e) => {
  S.navPending = false; clearTimeout(navTimer);
  const target = e.state?.depth ?? 0;
  if (ownNav) {
    ownNav = false; histDepth = target;
    if (pendingView) { const v = pendingView; pendingView = null; go(v); } else syncHistory();
    return;
  }
  if (layerDepth(S) > target) {
    while (layerDepth(S) > target && closeTop(S));
    histDepth = layerDepth(S);
    render();
    return;
  }
  histDepth = target;
  const v = location.hash.slice(1);
  if (S.g && Object.hasOwn(VIEWS, v) && v !== S.view) { closeLayers(); go(v, false); }
  else syncHistory();
});
tabbar.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-view]');
  if (!t) return;
  ev.preventDefault();
  closeLayers();
  go(t.dataset.view);
});

// Svep sidledes på menyn nertill → nästa/föregående flik (samma i alla appar).
(function navSwipe(nav, item, on) {
  if (!nav) return;
  let t0 = null;
  nav.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  nav.addEventListener('touchend', (e) => {
    if (!t0) return;
    const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y; t0 = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    const items = [...nav.querySelectorAll(item)].filter((x) => !x.hidden && x.offsetParent);
    const next = items[items.findIndex((x) => x.matches(on)) + (dx > 0 ? 1 : -1)];
    if (next) next.click();
  }, { passive: true });
})(tabbar, '.tab', '.on');

/* ---------- Handlingar: en klickhanterare, data-act på elementet ---------- */
const ctx = { render, go, back, play, persist, openGame, quit, toast, CONFIG };
// Håll in −/+: handlingen upprepas, allt snabbare. Knappen ritas om under tiden, så dess data sparas.
let hold = null, skipClick = false;
function holdStart(ev) {
  const t = ev.target.closest('.icon-btn[data-act]');
  if (!t || S.busy) return;
  const a = t.dataset.act, ds = { ...t.dataset }, fn = ACTS[a];
  if (!fn) return;
  holdStop();
  hold = { n: 0 };
  const tick = () => { if (!hold) return; fn({ dataset: ds }, ctx); hold.n++; skipClick = true; hold.timer = setTimeout(tick, hold.n > 10 ? 50 : hold.n > 4 ? 90 : 140); };
  hold.timer = setTimeout(tick, 420);
}
function holdStop() { if (hold) { clearTimeout(hold.timer); hold = null; } }
for (const host of [app, dlg, dlg2]) host.addEventListener('pointerdown', holdStart);
for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, () => { holdStop(); setTimeout(() => { skipClick = false; }, 0); });
function onAct(ev) {
  const t = ev.target.closest('[data-act]');
  if (!t || S.navPending || S.busy) return;
  if (skipClick && t.classList.contains('icon-btn')) { skipClick = false; return; }
  const a = t.dataset.act;
  if (a === 'reload') { location.reload(); return; }
  if (a === 'close') { back(); return; }
  // segmentknappar: handlingen seg_<namn> i någon av vyerna (kartans lägen ligger i hub.js)
  const fn = a === 'seg' && ACTS['seg_' + t.dataset.name] ? ACTS['seg_' + t.dataset.name] : ACTS[a];
  if (!fn) return;
  ev.preventDefault();
  const was = S.sheet;
  fn(t, ctx, ev);
  // en knapp i rapporten som öppnar ett blad (t.ex. Plan till linjen): rapporten ritas annars ovanpå bladet, så att inget händer (2026-12-20)
  if (S.report && S.sheet && S.sheet !== was) { S.report = null; render(); }
}
for (const host of [app, dlg, dlg2, document.getElementById('playbar')]) host.addEventListener('click', onAct);
// Fält: ändringar skickas som 'input'/'change' till handlingen i data-on.
for (const host of [app, dlg, dlg2, document.getElementById('playbar')]) {
  host.addEventListener('change', (ev) => { const t = ev.target.closest('[data-on]'); if (t && ACTS[t.dataset.on]) ACTS[t.dataset.on](t, ctx, ev); });
  host.addEventListener('input', (ev) => { const t = ev.target.closest('[data-live]'); if (t && ACTS[t.dataset.live]) ACTS[t.dataset.live](t, ctx, ev); });
}
// Tangentbord: Enter/mellanslag på kartans prickar.
app.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[role="button"][data-act]')) { ev.preventDefault(); onAct(ev); } });

/* ---------- Spelet ---------- */
function persist() {
  if (!S.g || !S.slot) return true;
  const ok = saveSlot(S.slot, S.g);
  if (!ok) toast('Kunde inte spara – lagringen är full. Ta bort ett annat spel eller spara en backup.');
  return ok;
}
function openGame(n, g) {
  S.g = g; S.slot = n; S.hub = me().home; S.view = 'map'; S.wiz = null; closeLayers();
  S.set.slot = n; saveSettings(S.set);
  go('map');
}
function quit() {
  persist();
  S.g = null; closeLayers();
  S.set.slot = 0; saveSettings(S.set);
  history.replaceState({ app: 1, depth: 0 }, '', '#start');
  histDepth = 0;
  render();
}
// Spela n månader. Stannar vid det som valts under Inställningar → Framspolning.
async function play(n) {
  n = Math.max(1, Math.min(3, n | 0));   // högst ett kvartal i taget
  if (!S.g || S.g.over || S.busy) return;
  if (S.g.pending && S.g.pending.length) { S.sheet2 = { kind: 'decide' }; render(); return; }   // ett beslut väntar
  S.busy = true; document.body.classList.add('busy');
  const bar = document.getElementById('playbar');
  const reps = [], events = [];
  const from = S.g.m;
  try {
    for (let i = 0; i < n; i++) {
      if (yearOf(S.g.m) > LAST_YEAR) break;
      const r = stepMonth(S.g);
      reps.push(r);
      events.push(...S.g.events.map((e) => ({ ...e, m: S.g.m - 1 })));
      if (S.g.over) break;
      if (S.g.pending && S.g.pending.length) break;
      if (n > 1 && stops(S.g.events)) break;
      if (n > 1 && i % CONFIG.chunk === CONFIG.chunk - 1 && i < n - 1) {
        bar.dataset.progress = monthName(S.g.m);
        bar.querySelector('.play-date')?.replaceChildren(monthName(S.g.m));
        await new Promise((res) => setTimeout(res, 0));
      }
    }
  } finally {
    S.busy = false; document.body.classList.remove('busy'); delete bar.dataset.progress;
  }
  if (CONFIG.autosave) persist();
  S.report = { from, to: S.g.m, reps, events };
  if (S.g.pending && S.g.pending.length && !S.g.over) S.sheet2 = { kind: 'decide' };
  render();
}
function stops(evs) {
  const s = S.g.stop;
  return evs.some((e) => (e.kind === 'delivery' && s.delivery) || (e.kind === 'cashLow' && s.cashLow) || (e.kind === 'loss' && s.loss) || (['bankrupt', 'new', 'milestone', 'predwarn', 'predfine'].includes(e.kind) && s.events));
}

/* ---------- Start ---------- */
// Speldata från data/world.js och data/fleet.js (vanliga skript, laddade före appen).
init(self.AB_WORLD, self.AB_FLEET);
document.getElementById('version').textContent = self.APP_VERSION || '';
if (S.set.slot) {
  const g = loadSlot(S.set.slot);
  if (g) { S.g = g; S.slot = S.set.slot; S.hub = me().home; }
}
const h = location.hash.slice(1);
if (S.g && Object.hasOwn(VIEWS, h)) S.view = h;
history.replaceState({ app: 1, depth: 0 }, '', '#' + (S.g ? S.view : 'start'));
if (navigator.webdriver || matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('still');
render();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register(window.trustedTypes ? trustedTypes.createPolicy('sw', { createScriptURL: (u) => (u === 'sw.js' ? u : '') }).createScriptURL('sw.js') : 'sw.js', { updateViaCache: 'none' }).catch(() => { /* appen fungerar ändå */ });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) toast('Ny version finns', 'Ladda om', () => location.reload()); });
}
