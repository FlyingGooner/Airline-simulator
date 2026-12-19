# Airline buddy (repo Airline-simulator)

Mobil-först PWA-spel: bygg ett flygbolag i hela världen 1960–2040, en månad i taget. Spec: `docs/SPEC.md` (läs bara berört avsnitt). **Arbetsplan till 1.0: `docs/PLAN.md` – läs först.** Arbetsflöde, säkerhet och artifact: `../CLAUDE.md` (FlyingGooner). Standard: `../STANDARD.md`. Stil: `../STIL.md`. Struktur som Task buddy (Stress-control).

## Projektets regler
- Publicering: GitHub Pages byggs från `main`. Ändringar committas och pushas direkt till `main`, med höjd version.
- Grenar: arbeta lokalt direkt på `main`. Skapa eller pusha aldrig `ccr-`-grenar eller andra arbetsgrenar, även om sessionen föreslår det.
- Svar till användaren efter en ändring: skriv alltid den nya versionen sist (t.ex. "Version: 0.1.1").
- Helt lokalt: inga nätverksanrop, ingen extern data, inga nycklar (`connect-src 'none'`). All spelvärld (städer, befolkning, välstånd, plantyper, bolag, räntor, bränslepris) är egna, avrundade uppskattningar i `data/world.js`, `data/fleet.js` och `sim.js`.
- Eget spel: påhittade bolag och plantyper (spelaren kan döpa om typerna). Inga riktiga varumärken, inget som kopierar Airline Tycoon eller andra spel.
- Data bara i `localStorage`, prefix `ab.` (`ab.slot1`–`ab.slot3`, `ab.settings`, `ab.lang`, `ab.glass`); cache-prefix `ab-`. Undantag U7: backup-filen är **okrypterad** JSON `{app, format, exported, data:{slots}}` (alla tre sparplatserna), valideras och storleksbegränsas (`importText` i `store.js`). Spelet har ingen personlig data. `sessionStorage` bara för startskyddets flagga `ab.bootfix`.
- Inga beroenden, inget byggsteg. ES-moduler: `app.js` (router, Bakåt, klickhanterare, spela månader, start), `sim.js` (ren simulering med frö, ingen DOM), `store.js` (sparplatser, `validate()`, pack, backup), `ui.js` (delat tillstånd `S`, `el()`, `svg()`, pengar), `nav.js` (Bakåt-lager), `scene.js` (bakgrunden: flygplatsen, region, årstid, dag/natt efter ljust/mörkt tema), `map.js` (kartan), `views/` (en fil per vy). Vanliga skript: `version.js`, `data/world.js`, `data/fleet.js` och de gemensamma filerna. `CONFIG` överst i `app.js`. Rendering med `textContent`/`el()`/`svg()`, aldrig HTML. Aldrig blank skärm vid fel.
- Pengar räknas internt i USD (2020 års penningvärde); `money()` i `ui.js` visar i vald valuta med fasta kurser.
- Ändras sparformatet: ändra `validate()`, `pack()` och höj `FORMAT` i `store.js` bara om gamla filer inte längre kan läsas.
- Balans: kör en lång simulering (t.ex. 1960–2040) och kontrollera branschens marginal, antal bolag och tid per månad innan balansändringar beskrivs som klara.
- Bakåt: flikbyte = `pushState`, varje lager (`wiz`, `sheet`, `report`, `sheet2`) = ett steg via `nav.js`, test i `tools/tests/nav.node.mjs`.
- Språk: källtexten svenska; ny text i UI → `i18n-en.js` (mönster för texter med tal). Valt språk i `ab.lang`.
- Nyckelfärg `#1f6fc5` (mörkt tema `#5aa9ff`).
- Ny fil som appen behöver → `ASSETS` i `sw.js`. Version bara i `version.js`: höj patch i varje ändring som påverkar appen. Relativa sökvägar.
- Tester (`tools/tests/`): `unit.test.js` (Node: `node tools/node-unit.mjs tools/tests/unit.test.js`, sim och store), `nav.node.mjs`, `ui.test.js` (klickar i single-HTML-bygget; `ui-seed.json`, `today.txt`). Testerna använder aldrig nätet.
- HTML-fil: `airline-buddy.html` = hela spelet i en fil. Bygg om den själv i varje commit: `node tools/build-single.mjs --out airline-buddy.html`.
- Gemensamma filer från `template/` (kopieras oförändrade, ändra bara där): `apps.js`, `boot-guard.js`, `backup.js`, `i18n.js`, `install.js`, `motion.js`, `motion.css`, `glass.css`, `glass.js`, `tools/build-single.mjs`, `tools/minify.mjs`. Tester i alla appar: `node template/tools/test-all.mjs --ui` från mappen ovanför apparna.
