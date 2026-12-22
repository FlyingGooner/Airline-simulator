// views/settings.js – fliken Inställningar: spelet (valuta, framspolning, avsluta), allmänt (språk, glas), kortet Data
// (okrypterad backup-fil enligt undantag U7, import med Ångra, radera all data sist), Alla mina appar och Om.
import { CURRENCIES } from '../sim.js';
import { HELP } from '../help.js';
import { S, el, btn, card, fold, toast } from '../ui.js';
import { exportText, importText, allSlots, restoreSlots, undoRestore, saveSettings, MAX_CHARS, SLOTS, deleteSlot, validate } from '../store.js';

const sw = (act, on, label) => el('label', { class: 'check' }, el('input', { type: 'checkbox', role: 'switch', 'data-on': act, checked: on ? true : null }), el('span', { text: label }));
const today = () => new Date().toISOString().slice(0, 10);
// Hjälp (manualen, 2026-12-22): byggs från docs/MANUAL.md och docs/MANUAL.en.md med tools/build-help.mjs, på valt språk.
function helpCard() {
  const en = !!(self.I18N && self.I18N.lang && self.I18N.lang() === 'en'), secs = HELP[en ? 'en' : 'sv'];
  const body = (items) => { const out = []; let ul = null;
    for (const [k, t] of items) { if (k === 'li') { if (!ul) out.push((ul = el('ul', { class: 'help-list' }))); ul.append(el('li', { 'data-no-tr': '', text: t })); } else { ul = null; out.push(el('p', { 'data-no-tr': '', text: t })); } }
    return out; };
  return card('help', el('h2', { text: 'Hjälp' }), ...secs.map(([h, items]) => (h ? el('details', { class: 'rep-fold' }, el('summary', { class: 'fold-h', 'data-no-tr': '', text: h }), ...body(items)) : body(items))));
}

export function render() {
  const g = S.g, st = g.stop;
  return [el('h1', { class: 'title', text: 'Inställningar' }),
    fold('cur', card('', el('h2', { text: 'Valuta' }), el('div', { class: 'chips' }, Object.keys(CURRENCIES).map((c) => el('button', { type: 'button', class: 'chip' + (c === g.cur ? ' on' : ''), 'data-act': 'setcur', 'data-v': c, text: c }))),
      el('p', { class: 'muted', text: 'Spelet räknar i fast penningvärde. Valutan ändrar bara hur beloppen visas.' })), ['', g.cur]),
    card('', el('h2', { text: 'Störningar och olyckor' }),
      el('label', { class: 'field' }, el('span', { text: 'Små störningar (inställt, försening, överbokning)' }),
        el('select', { 'data-on': 'autod' }, [['ask', 'Fråga mig'], ['A', 'Generöst'], ['B', 'Efter reglerna'], ['C', 'Billigast']].map(([v, l]) => el('option', { value: v, selected: g.opt.auto === v ? true : null, text: l })))),
      el('p', { class: 'muted', text: 'Strejk, fel på en plantyp och olyckor frågar alltid.' }),
      sw('accon', g.opt.acc, 'Allvarliga olyckor'),
      el('p', { class: 'muted', text: 'Av betyder att bara tillbud finns kvar. Dåligt underhåll ger ändå fel, förseningar och flygförbud.' })),
    card('', el('h2', { text: 'Allmänt' }),
      el('div', { class: 'row static' }, el('span', { class: 'row-main', text: 'Språk' }), btn('Svenska / English', 'lang', { class: 'link' })),
      sw('glass', !self.Glass || self.Glass.on, 'Genomskinligt glas'),
),
    // Guiden (användaren 2026-12-20): egen sida guide.html, bara när spelet körs som app (inte i single-HTML-filen)
    document.querySelector('script[type="module"][src]') ? card('', el('h2', { text: 'Guide' }),
      el('p', { class: 'muted', text: 'Hur du spelar bäst, vad svårighetsgraderna innebär och hur alla funktioner fungerar.' }),
      btn('Öppna guiden', 'guide', { class: 'btn primary' })) : null,
    fold('help', helpCard()),
    dataCard(),
    card('', el('h2', { text: 'Spelet' }), el('p', { class: 'muted', text: 'Spelet sparas efter varje spelad period och när appen stängs.' }),
      btn('Spara och gå till start', 'quit', { class: 'btn' })),
    fold('apps', card('apps', el('h2', { text: 'Alla mina appar' }), self.appsRows ? self.appsRows('Airline-simulator') : null)),
    card('', el('h2', { text: 'Om' }), el('p', { class: 'muted', text: 'Airline buddy ' + (self.APP_VERSION || '') + '. Ett eget spel: påhittade bolag och plantyper, egna avrundade siffror. Ingen data lämnar enheten.' })),
  ];
}
function dataCard() {
  return card('data', el('h2', { text: 'Data' }),
    el('p', { class: 'muted', text: 'Backup-filen innehåller alla tre sparplatserna som vanlig text, utan lösenord (spelet har ingen personlig data).' }),
    el('div', { class: 'data-actions' }, btn('Spara backup-fil', 'bksave', { class: 'btn primary' }),
      el('label', { class: 'btn-file' }, el('span', { text: 'Läs in backup-fil' }), el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', 'data-on': 'bkload' }))),
    S.set.bk ? el('p', { class: 'muted', text: 'Senaste backup: ' + S.set.bk }) : el('p', { class: 'muted', text: 'Ingen backup sparad än' }),
    btn('Radera all data', 'wipeq', { class: 'btn danger' }));
}
export const SHEETS = {
  wipeq: () => [el('h2', { text: 'Radera all data?' }), el('p', { text: 'Alla tre sparplatserna och inställningarna tas bort från den här enheten. Spara en backup först om du vill ha kvar spelen.' }),
    el('div', { class: 'dlg-actions' }, btn('Radera allt', 'wipeok', { class: 'btn danger' }), btn('Avbryt', 'close', { class: 'btn' }))],
};
export const ACTS = {
  autod: (t) => { S.g.opt.auto = t.value; },
  accon: (t) => { S.g.opt.acc = t.checked; },
  guide: () => { location.href = 'guide.html'; },
  setcur: (t, c) => { S.g.cur = t.dataset.v; c.persist(); c.render(); },
  glass: (t) => { if (self.Glass) self.Glass.set(t.checked); },
  lang: () => { if (self.I18N && self.I18N.ask) self.I18N.ask(); },
  quit: (t, c) => c.quit(),
  bksave: async (t, c) => {
    c.persist();
    const r = await self.Backup.save({ slug: 'airline-buddy', today: today(), text: exportText(allSlots()) });
    if (r === 'saved' || r === 'fallback') { S.set.bk = today(); saveSettings(S.set); c.render(); toast('Backup sparad'); }
    else if (r !== 'declined') toast('Kunde inte spara filen');
  },
  bkload: async (t, c) => {
    const file = t.files && t.files[0];
    t.value = '';
    if (!file) return;
    const r = await self.Backup.read(file, MAX_CHARS);
    if (r.error) { toast(r.error); return; }
    let data;
    try { data = importText(r.text); } catch (e) { toast(e.message); return; }
    if (S.g) c.persist();
    const before = restoreSlots(data.slots);
    if (!before) { toast('Kunde inte spara – lagringen är full'); return; }
    // Spelet som spelas byts mot det inlästa på samma plats (eller går till start om platsen blev tom).
    const reopen = () => {
      const n = S.slot, g = n && data.slots[n];
      if (g) { S.g = validate(JSON.parse(JSON.stringify(g))); c.render(); } else { S.g = null; c.quit(); }   // inte spara tillbaka det gamla spelet
    };
    reopen();
    toast('Backupen är inläst', 'Ångra', () => { S.g = null; S.slot = 0; undoRestore(before); location.reload(); });   // S.g = null: annars sparar persist() det inlästa spelet igen
  },
  wipeq: (t, c) => { S.sheet = { kind: 'wipeq' }; c.render(); },
  wipeok: () => {
    S.g = null; S.slot = 0;   // annars sparar persist() spelet igen när sidan laddas om
    for (const n of SLOTS) deleteSlot(n);
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('ab.')) localStorage.removeItem(k); } catch { /* blockerad lagring */ }
    location.replace(location.pathname);
  },
};
