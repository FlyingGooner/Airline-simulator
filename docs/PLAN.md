# Plan till 1.0 (överlämning 2026-12-19, efter 0.2.8)

Användaren vill nå 1.0 och har sagt "kör allt". Ordningen nedan är godkänd. Arbeta direkt på `main`, en commit per steg med höjd patch (0.2.9, 0.2.10 …), svensk commit, svaret slutar med "Version: x.y.z". Följ `CLAUDE.md` (bygg single-HTML, `node template/tools/test-all.mjs --ui Airline-simulator` från `/home/user`, Playwright 400 px ljust och mörkt).

## Läget
- 0.2.5 leasing, 0.2.6 reglage/svep i menyn/köpa loss leasade plan/kostnadsnivå per svårighet, 0.2.7 bud på andra bolag (reglage, skäl, spärrar, kris, kränkt ett år), 0.2.8 realistisk flygplats i mangastil (banor, trafik efter linjer, plantyper, staden efter folkmängd).
- Bakgrunden: `scene.js` (Web Animations via `run()`, punkter `LAND`, `TAKEOFF`, `TAXI_IN`, `TAXI_OUT` …), trafikdata från `sceneTraffic()` i `app.js`. Testsida för scenen: skapa tillfälligt `_scene.html` (laddar `data/*.js`, `init()`, `drawScene()` med `?ap=LHR&y=2000`), ta bort före commit.
- Playwright: `html.still` sätts när `navigator.webdriver` – för att se animeringar: `addInitScript` som sätter `webdriver` till false.

## 1. Passagerare går ombord – KLART 0.2.9
(0.2.10: bortre banans trafik till höger om tornet, start åt vänster över terminaltaket, två plan parkerade vid hangaren; efter användarens påpekande att plan försvann bakom terminalen.)

## 1b. (gammal beskrivning)
Användaren: "se passagerarplan nå terminalen och ta emot passagerare via brygga och trappor". Inkommande taxning (`TAXI_IN`) ska sluta vid en ledig gate (svänga in), bryggan ansluter, små passagerare (prickar/figurer) går in/ut, på mindre flygplatser och fjärrplatser trappor + buss. Sedan pushback och taxning ut (`TAXI_OUT`). Samma takt som banan (rotationerna i `drawScene`).

## 2. Balans och genomspelning (viktigast)
- `tools/balance.mjs` (en bot spelar ett helt spel; `--diff --pack --seed --year --every`) och `tools/balance12.sh [startår]` (12 spel parallellt, resultat i `/tmp/ab-balance`).
- Senaste läget: boten ("klok") går i konkurs på alla nivåer 1970–2008. Spelarens rörelsemarginal ≈ AI:s men spelaren har 80 % lån i 1980-talets räntor (~16 %); konkurs av likviditet trots positivt eget kapital; oljekrisen 1974 knäcker små bolag. AI-marginaler 10–20 % (1960-talet 16–24 %) är för höga (mål 3–8 %). `AI_COST = 1.15`, `DIFF_COST` i `sim.js`.
- Läget 2026-12-19 (0.2.10): turtäthet som fastnade på 0 rättad i `detachPlane`. Boten har fått buffert, storleksspärr för köp/leasing, väntar på leveranser, flyttar överskottsplan. Nu överlever den till 2001–2016 (förut 1970–1990), men alla 12 spel slutar fortfarande i konkurs. AI-marginalen efter 2000 ligger redan 3–8 %; 1960–1980 fortfarande 10–20 %. Boten stagnerar efter ca 2000 (växer inte, rykte faller mot 40, marginal −2 %): undersök förnyelse/ålder, rykte och priser för boten. `--dump ÅR` skriver botens linjer i juli det året.
- Mål: klok bot överlever lätt och normal hela 1960–2040, svår/expert märkbart svårare, AI-marginal 3–8 %, antal bolag rimligt, tid per månad låg. Överväg: botens likviditet (buffert, sälja plan, banklån i kris), konkursregeln, oljekrisens styrka, statsstöd.
- Spela också igenom i appen som en spelare (Playwright, klicka: öppna linjer, köpa/leasa plan, nav, kampanjer, bud, spela år framåt) och rätta det som är fel eller oklart.

## 3. Resten av 0.3 i SPEC (Versioner)
**Läget 2026-12-19:** 0.2.12 relationer, aktiva konkurrenter, olyckor i tre grader, nytt nav, spola högst 3 mån. 0.2.13 premium ekonomi, bränslesäkring (dagspris `g.fx`), bonusprogram, säsongslinjer. 0.2.14 administration som satsning med råd (`advise`), grafer, milstolpar. 0.2.15 konkurrensmyndighet (40 % i världsdelen stoppar köp, underprissättning ger varning/böter/lägsta pris), bud på ditt bolag (`bidme`, slutar spelet vid försäljning), AI köper varandra (`aiMerge`), dotterbolag (`owner`, utdelning, slå ihop senare), assistenter (Hög) och linjeansvarig med strategi (Högsta, `r.mgr`), analys av låg beläggning (`diagnose`) och bästa turtäthet (`bestFreq`), flygplanslån knutna till planen (`loan.pl`, löses vid försäljning). Kvar av 3: förhandling i flera omgångar, köpa delar av bolag.

Grafer och milstolpar; bonusprogram; säsongslinjer; bränslesäkring; relationer med andra bolag (hjälp, neka, värva); uppköp: dotterbolag, förhandling över månader, bud på ditt bolag, konkurrenter köper varandra; konkurrensmyndighet och underprissättning; premium ekonomi.

## 3d. Chefer i stället för assistenter (användaren 2026-12-19) – KLART 0.2.17
0.2.16 gav assistenter och linjeansvariga en kostnad per linje, förslag att godkänna (Frågar först), råd om satsningar, färgad beläggning och kassa mot kostnad vid köp. Nästa steg ersätter assistenterna och den linjeansvarige med människor:
- **Hubbchef** per nav (t.ex. London) och **linjechef** per linje från navet (t.ex. London–Paris). Hubbchefen är chef över linjecheferna, sköter administrationen för navet, återkommer med hur linjecheferna presterar och tar emot klagomål. Linjer utan linjechef bevakas lite av hubbchefen (som assistenterna nu).
- **Anställa:** alltid 5 kandidater med påhittat namn som passar linjens länder (London–Paris: engelska eller franska namn), kvinnor och män, ålder, kompetens (1–5) och lön. Yngre är billigare och utvecklas längre, men ger sämre resultat direkt och vill ha mer i lön oftare.
- Hubbchefen föreslår att anställa linjechefer där de saknas och säger vad som blir bättre på linjen; säger du ja sköter hubbchefen anställningen.
- **Över tid:** startsträcka (ungefär ett halvår), sedan mest effektiva, efter några år kan de bli bekväma: sämre prestation eller HR-ärenden.
- **Du som vd:** beröm, varna, sparka (avgångsvederlag) och byta ut. Klagomål från personalen på en linje går via hubbchefen till dig som ett beslut.
- **Lönerevision** varje år (beslut: ge det de begär, mindre eller inget, med risk att de slutar).
- **Konkurrenter** försöker locka dina chefer (beslut: matcha eller släpp), och du kan locka deras med ett bud och välja strategi.
- Strategi per linjechef (balans, aggressiv, vinst), Frågar först och lönerna som egen kostnadsrad behålls.

Gjort i 0.2.17: allt ovan, plus fliken **Personal** (administrationen med nivå och kostnad, cheferna per nav med beläggning, resultat, inställda turer och löner, linjer utan linjechef), hubbchefen kan styra linjecheferna (`lead`), chefer på auto eller Frågar först var för sig, frågor med chefens förslag eller ett annat (självförtroende), pris mot konkurrenterna (±15 %) och konkurrenternas pris vid reglagen. Ansvarsfördelning: administrationen – flottan (när beställa, vad ett nytt plan sparar), rykte, marknadsföring, bränsle, hubbcheferna; hubbchefen – linjecheferna, linjer som borde läggas ned, plan i reserv; linjechefen – turer, pris, beläggning, inredning (ekonomi ↔ premium). Plan utan linje står i reserv och minskar inställda turer. Analysens bästa turtäthet räknar på statistikens turer (`st.f`) och ändras inte längre varje gång den används.

## 3e. Cheferna kan göra allt du kan (användaren 2026-12-19) – NÄSTA
Mål: varje sak spelaren gör själv ska någon chef kunna föreslå, och med tiden utföra. Förslagen följer en kedja där flera chefer hjälps åt, och de kan ha fel.
- **Hubbchefen** föreslår en ny linje från navet (marknad, väntad beläggning och resultat), och i samma förslag planen som behövs (köpa, leasa eller flytta lediga) och en linjechef. Ja = allt görs i ordning; köpet går via administrationen (kassan, lånen).
- **Hubbchefen** föreslår att flytta plan mellan navets linjer: från halvtomma till fulla linjer, eller till en ny linje med fler resenärer och bättre lönsamhet. Föreslår säsongslinjer, introduktionspris och reklam i ett land.
- **Linjechefen** begär ett plan till (eller ett större/mindre) när linjen är full eller planet fel; hubbchefen tar ställning först (ja, nej, flytta ett reservplan), sedan administrationen (köpa eller leasa).
- **Administrationen** föreslår nya nav, lån och amortering, säkring, bonusprogram, sälja gamla plan, lease i stället för köp, och tar hand om hubbchefernas begäran.
- **Erfarenhet:** varje förslag som går bra höjer kompetens och självförtroende; nya chefer får bara små uppgifter (turer, pris), erfarna får större (nya linjer, plan, anställningar). Nivåer: 1–2 justerar, 3 föreslår linjer och plan, 4–5 får utföra själva när de står på auto.
- **Misstag:** kalkylen i ett förslag är fel i proportion till (1 − kompetens); ibland en övertro (för optimistisk linje, för stort plan). Det straffar sig i resultatet.
- **Koll på varandra:** chefen ovanför granskar (hubbchefen granskar linjechefens begäran, administrationen hubbchefens linjer och köp) och flaggar tveksamma förslag ("Administrationen tror att beläggningen blir lägre"); bättre granskare hittar fler fel. Efter ett halvår följs utfallet upp: blev det som chefen sa? Det påverkar förtroendet och syns på chefens kort.

## 4. Inför 1.0
Manual och Hjälp (sv + en), säkerhetsgranskning (agenten `sakerhet` + `template/tools/security.mjs`), prestanda på telefon, texterna. Efter 1.0: allianser, två byten, frakt, scenarier.
