// UI-flöden (T-API) i single-HTML-bygget (tools/ui-run.js i template). Testerna använder aldrig nätet.
const q = (s) => document.querySelector(s);
const qa = (s) => [...document.querySelectorAll(s)];
const click = async (s, ms = 80) => { const e = q(s); if (!e) throw new Error('saknas: ' + s); e.click(); await T.wait(ms); };
const slot = (n) => JSON.parse(localStorage.getItem('ab.slot' + n) || 'null');

T.test('startskärmen: tre tomma sparplatser, version', () => {
  T.ok(/\d+\.\d+\.\d+/.test(q('#version').textContent), 'version');
  T.eq(qa('[data-act=newgame]').length, 3);
});
T.test('nytt spel: fyra steg, hemmabas via sök, spelet sparas', async () => {
  await click('[data-act=newgame]');
  T.ok(q('#app .wiz, #app [data-act=wstep]'), 'guiden');
  await click('.primary[data-act=wstep]');
  await click('[data-act=wset][data-v=region]');
  await click('.primary[data-act=wstep]');
  const s = q('input[type=search]'); s.value = 'Västerås'; s.dispatchEvent(new Event('input', { bubbles: true })); await T.wait(120);
  await click('#ap-hits [data-act=wset]');
  await click('.primary[data-act=wstep]');
  await click('[data-act=wstart]', 300);
  const g = slot(1);
  T.ok(g && g.al.P && g.al.P.home === 'VST', 'sparat med VST som bas');
  T.ok(q('#playbar [data-act=play]'), 'spelraden');
});
T.test('flygplats: öppna en linje från möjliga mål', async () => {
  await click('main .row[data-act=airport]', 200);
  T.ok(q('#sheet[open]'), 'lagret öppet');
  await click('[data-act=openroute]', 200);
  T.eq(slot(1) ? 1 : 0, 1);
});
T.test('Bakåt stänger översta lagret', async () => {
  if (!q('#sheet[open]')) await click('main .row[data-act=airport]', 200);
  history.back(); await T.wait(250);
  T.ok(!q('#sheet[open]'), 'stängt');
});
T.test('spela en månad: rapport och nytt datum', async () => {
  const m = slot(1).m;
  await click('#playbar [data-act=play]', 800);
  T.ok(q('#sheet[open]') && /Rapport/.test(q('#sheet').textContent), 'rapporten');
  T.eq(slot(1).m, m + 1);
  await click('#sheet .dlg-actions [data-act=close]', 200);
});
T.test('flikarna ritar utan fel', async () => {
  for (const v of ['routes', 'fleet', 'company', 'settings', 'map']) { await click(`.tabbar [data-view=${v}]`, 120); T.ok(q('#app').children.length, v); }
});
T.test('inställningar: backup är okrypterad och Radera all data ligger sist', async () => {
  await click('.tabbar [data-view=settings]', 120);
  T.ok(!q('#app input[type=password]'), 'inget lösenord');
  const acts = qa('#app [data-act]').map((e) => e.dataset.act);
  T.ok(acts.includes('bksave'), 'spara backup');
  const cards = qa('#app .card');
  const data = cards.find((c) => c.querySelector('[data-act=bksave]'));
  const btns = [...data.querySelectorAll('[data-act]')];
  T.eq(btns[btns.length - 1].dataset.act, 'wipeq');
});
