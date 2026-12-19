# Plan till 1.0 (överlämning 2026-12-19, efter 0.2.8)

Användaren vill nå 1.0 och har sagt "kör allt". Ordningen nedan är godkänd. Arbeta direkt på `main`, en commit per steg med höjd patch (0.2.9, 0.2.10 …), svensk commit, svaret slutar med "Version: x.y.z". Följ `CLAUDE.md` (bygg single-HTML, `node template/tools/test-all.mjs --ui Airline-simulator` från `/home/user`, Playwright 400 px ljust och mörkt).

## Läget
- 0.2.5 leasing, 0.2.6 reglage/svep i menyn/köpa loss leasade plan/kostnadsnivå per svårighet, 0.2.7 bud på andra bolag (reglage, skäl, spärrar, kris, kränkt ett år), 0.2.8 realistisk flygplats i mangastil (banor, trafik efter linjer, plantyper, staden efter folkmängd).
- Bakgrunden: `scene.js` (Web Animations via `run()`, punkter `LAND`, `TAKEOFF`, `TAXI_IN`, `TAXI_OUT` …), trafikdata från `sceneTraffic()` i `app.js`. Testsida för scenen: skapa tillfälligt `_scene.html` (laddar `data/*.js`, `init()`, `drawScene()` med `?ap=LHR&y=2000`), ta bort före commit.
- Playwright: `html.still` sätts när `navigator.webdriver` – för att se animeringar: `addInitScript` som sätter `webdriver` till false.

## 1. Passagerare går ombord (litet, först)
Användaren: "se passagerarplan nå terminalen och ta emot passagerare via brygga och trappor". Inkommande taxning (`TAXI_IN`) ska sluta vid en ledig gate (svänga in), bryggan ansluter, små passagerare (prickar/figurer) går in/ut, på mindre flygplatser och fjärrplatser trappor + buss. Sedan pushback och taxning ut (`TAXI_OUT`). Samma takt som banan (rotationerna i `drawScene`).

## 2. Balans och genomspelning (viktigast)
- `tools/balance.mjs` (en bot spelar ett helt spel; `--diff --pack --seed --year --every`) och `tools/balance12.sh [startår]` (12 spel parallellt, resultat i `/tmp/ab-balance`).
- Senaste läget: boten ("klok") går i konkurs på alla nivåer 1970–2008. Spelarens rörelsemarginal ≈ AI:s men spelaren har 80 % lån i 1980-talets räntor (~16 %); konkurs av likviditet trots positivt eget kapital; oljekrisen 1974 knäcker små bolag. AI-marginaler 10–20 % (1960-talet 16–24 %) är för höga (mål 3–8 %). `AI_COST = 1.15`, `DIFF_COST` i `sim.js`.
- Mål: klok bot överlever lätt och normal hela 1960–2040, svår/expert märkbart svårare, AI-marginal 3–8 %, antal bolag rimligt, tid per månad låg. Överväg: botens likviditet (buffert, sälja plan, banklån i kris), konkursregeln, oljekrisens styrka, statsstöd.
- Spela också igenom i appen som en spelare (Playwright, klicka: öppna linjer, köpa/leasa plan, nav, kampanjer, bud, spela år framåt) och rätta det som är fel eller oklart.

## 3. Resten av 0.3 i SPEC (Versioner)
Grafer och milstolpar; bonusprogram; säsongslinjer; bränslesäkring; relationer med andra bolag (hjälp, neka, värva); uppköp: dotterbolag, förhandling över månader, bud på ditt bolag, konkurrenter köper varandra; konkurrensmyndighet och underprissättning; premium ekonomi.

## 4. Inför 1.0
Manual och Hjälp (sv + en), säkerhetsgranskning (agenten `sakerhet` + `template/tools/security.mjs`), prestanda på telefon, texterna. Efter 1.0: allianser, två byten, frakt, scenarier.
