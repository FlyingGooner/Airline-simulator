# Airline buddy – specifikation

> **Utkast 2026-12-18.** Ingen kod ännu. Repo: `Airline-simulator`. Öppna frågor står sist.

## Idé
Ett eget tycoon-spel om att driva ett flygbolag i hela världen från 1960 och framåt. Du börjar litet, med ett par begagnade propellerplan och en hemmabas. Etablerade bolag dominerar redan marknaden. Du öppnar linjer, sätter priser, konkurrerar om passagerarna och tar marknadsandelar. Över tid åldras flottan, ny teknik kommer, och du måste förnya flottan för att hänga med.

Spelet är ett **eget spel i genren**. Städer, länder och verklig statistik används för realismens skull. Flygbolag, tillverkare, plantyper och händelser är påhittade. Inga varumärken, namn eller logotyper från verkliga bolag eller spel.

## Mål
- **Konkurrens som känns:** varje linje är en marknad där flera bolag slåss om samma passagerare. Pris, turtäthet, restid, planens komfort och bolagets rykte avgör vem som får dem.
- **Marknadsandel som mål:** att gå från 0 % till störst på en linje, i ett land, i en världsdel och i världen.
- **Realism:** passagerarunderlag, priser och kostnader ska ligga i rätt storleksordning för varje epok. Oslo–Västerås ska vara en liten nischlinje, London–Paris en av världens största marknader (se Efterfrågan).
- **Tid som spelar roll:** valfritt startår från 1960. Nya plantyper blir tillgängliga efter hand, gamla blir dyra att flyga, efterfrågan växer och händelser i varje epok förändrar spelplanen.
- **Korta pass på mobilen:** fatta några beslut, spela ett kvartal, läs rapporten.

## Icke-mål
- Inga nätverksanrop, inget konto, ingen multiplayer, ingen synk (STANDARD 1–2). All statistik ligger i appen.
- Ingen flygsimulering, ingen exakt tidtabell per minut, inga enskilda passagerare som figurer.
- Inga verkliga flygbolag, tillverkare eller plantypsnamn.
- Inga köp eller annonser i appen.

## Begrepp
- **Bolaget:** spelarens flygbolag. Har namn, färg, hemmabas, kassa, lån, rykte och flotta.
- **Konkurrent:** datorstyrt bolag. Ett **etablerat** bolag (nationellt bolag) har från start en bas, en flotta och linjer. **Nya** bolag kan dyka upp senare, särskilt efter avregleringen.
- **Stad:** riktig stad med flygplats. Har befolkning i upptagningsområdet per år, ekonomi, turism, roll (huvudstad, finanscentrum), land, världsdel och flygplatsstorlek (max banlängd, slottider).
- **Linje:** förbindelse mellan två städer som ett eller flera bolag trafikerar. Spelarens linje har plantyp, antal turer per vecka och pris per klass.
- **Marknad:** alla resande mellan två städer, oavsett bolag. Har en total efterfrågan som fördelas mellan bolagen.
- **Plantyp:** påhittad modell från en påhittad tillverkare. Har tillgänglig från–till (år), räckvidd, platser, fart, bränsleåtgång, banlängd, komfort, pris och driftkostnad.
- **Plan:** ett enskilt flygplan i flottan. Har typ, byggår, ägt eller leasat, skick och linje.
- **Bas:** stad där bolaget har underhåll och personal. Plan måste utgå från en bas.
- **Trafikrätt:** tillstånd att flyga en linje mellan två länder. Behövs i reglerade epoker (se Epoker).
- **Slottid:** rätt att starta och landa på en full flygplats. Begränsat antal per flygplats.
- **Rykte:** 0–100. Påverkas av service, punktlighet, plantypernas ålder och olyckor.

## Tid och tempo
**Beslut per kvartal, simulering per månad.**

- Spelet går i **turer om ett kvartal**. Du fattar dina beslut (linjer, priser, plan, lån), trycker **Spela kvartal**, och de tre månaderna räknas fram. Sedan kommer kvartalsrapporten och spelet väntar på dig.
- Varför inte bara kvartal? Månadssteg ger säsonger (sommartrafik till Medelhavet, vinter till Alperna och Karibien), plan som levereras mitt i ett kvartal och händelser som slår till direkt. Varför inte veckor? Från 1960 till 2030 blir det 3 600 steg, för många beslut och för lite som händer per steg.
- Under kvartalet rör sig planen på kartan, och kassan räknas upp månad för månad. Det tar några sekunder, och det går att hoppa över.
- **Avbrott mitt i ett kvartal:** stora händelser (oljekris, konkurs hos konkurrent, olycka) pausar spelet med en ruta. Du kan svara direkt eller låta det vänta till kvartalets slut.
- **Automatiskt läge** (inställning): spela vidare kvartal efter kvartal tills något viktigt händer.
- 1960–2030 blir 280 kvartal. Plantyper och efterfrågan räknas fram till 2030, sedan planar utvecklingen ut så att man kan fortsätta.

## Nytt spel och inställningar
Vid **Nytt spel** väljer man:
- **Startår:** 1960, 1965 … 2010.
- **Hemmabas:** valfri stad i världen. Städer med ett etablerat bolag ger hård konkurrens hemma, små städer ger lugnare start men litet underlag.
- **Bolagets namn och färg.**
- **Valuta:** SEK, EUR, USD, GBP, NOK, DKK, JPY, AUD, CAD, CHF.
- **Startkapital:** litet, normalt, stort eller eget belopp. Förslaget räknas om efter startår och valuta.
- **Svårighet:** konkurrenternas aggressivitet, räntan på lån, hur mycket underlaget varierar.
- **Händelser:** historiska (oljekriser osv.), slumpade, båda eller inga.
- **Konkurs:** spelet slut, eller räddningsplan (se Ekonomi).

Valutan och språket kan bytas senare under Inställningar. Startår, hemmabas och svårighet gäller hela spelet.

### Pengar och valuta
- Spelet räknar internt i **fast penningvärde (USD i 2020 års värde)**. Det gör att priser och kostnader går att jämföra mellan epoker, och att inflation inte får siffrorna att rusa iväg.
- Valutan är bara visning, med fasta kurser (som Budget buddy, utan hämtning). Valt år kan visas i "dåtidens pengar" som en inställning senare.
- Biljettpriser och kostnader följer verkliga utvecklingen: flyget var dyrt 1960 (en resa London–New York kostade en månadslön för många) och blev mycket billigare per kilometer fram till idag.

## Epoker
Startåret avgör plantyper, konkurrenternas storlek och reglerna. Stiliserat efter flygets historia, inte exakt:

| Epok | Plantyper | Regler och läge |
|---|---|---|
| 1960– | Propeller- och turbopropplan, de första jetplanen (dyra, törstiga) | Reglerat: trafikrätter mellan länder, nationella bolag dominerar, höga priser. Delad värld: begränsad trafik mellan öst och väst |
| 1970– | Stora widebody-plan, bättre jetplan | Charterboom till Medelhavet. Oljekris 1973 |
| 1980– | Snålare tvåmotoriga jetplan | Oljekris 1979–80. Avreglering i USA (1978) och sedan Europa (1990-talet): trafikrätter försvinner, nya bolag startar |
| 1990– | Regionaljet, långdistans med två motorer | Öst öppnas. Lågprisbolag. Höghastighetståg tar passagerare på vissa sträckor |
| 2000– | Mycket snåla plan | Kriser som får efterfrågan att rasa tillfälligt. Asien och Mellanöstern växer snabbast |

## Plantyper
- Ca 30 påhittade typer från 5–6 påhittade tillverkare (`data/aircraft.js`).
- Värdena (platser, räckvidd, fart, bränsle per säte och km, pris) ligger nära verkliga plan från samma tid och storlek, men namnen är egna.
- Storleksklasser: litet propellerplan (20–50 platser), turboprop (40–80), regionaljet (50–100), kort jet (100–180), mellanjet (180–250), widebody (250–450), jumbo (400–550).
- **Åldrande:** skicket sjunker med åren och flygtiden. Lågt skick ger högre underhåll, fler förseningar och sämre rykte. Gamla typer drar mer bränsle, så när bränslet blir dyrt lönar det sig att förnya.
- **Skaffa plan:** köpa nytt (leveranstid 1–3 år, förskott), köpa begagnat (direkt, sämre skick) eller leasa (låg startkostnad, löpande avgift).
- **Sälja:** till begagnatmarknaden. Priset beror på typ, ålder och skick.

## Städer och karta
- **Hela världen från start:** ca 200 städer i alla världsdelar (`data/cities.js`).
- Kartan ritas som SVG (förenklade kontinenter, städer som prickar, linjer som storcirkelbågar). Flytta med fingret, zooma genom att nypa. Ingen bildfil, inget kartbibliotek.
- Städerna visas efter zoom: storstäder alltid, mindre städer när man zoomar in.

## Efterfrågan och realism
Det viktigaste i spelet: att underlaget känns rätt. Oslo–Västerås och London–Paris ska skilja sig som i verkligheten, och det ska kontrolleras med tester mot verklig statistik.

### 1. Gravitationsmodell
Total efterfrågan mellan två städer räknas ungefär som

```
resor per år = K(år) × (folk_A × folk_B)^α × (välstånd_A × välstånd_B)^β × vikt_A × vikt_B × par × avstånd(d)
```

Det är samma sorts modell som flygbolag och myndigheter använder för att uppskatta trafik.

- **folk:** befolkningen i stadens upptagningsområde (storstadsregionen, inte bara kommunen). London ca 14 miljoner, Paris ca 12 miljoner, Västerås ca 0,3 miljoner.
- **välstånd:** BNP per invånare i landet det året. Avgör hur många som har råd att flyga.
- **vikt:** stadens dragningskraft utöver folkmängden: huvudstad, finanscentrum, turistmål, hub. London och Paris är bland de största både för affärer och turism, Västerås nästan inget av det.
- **par:** band mellan länderna: samma land, samma språk, gamla kolonibanden, EU och Norden, och hinder (öst–väst före 1990, visum, konflikter).
- **avstånd(d):** under ca 300–500 km tar bil och tåg de flesta resenärerna. Mellan ca 500 och 1 500 km är flyget starkast. Längre bort minskar resandet långsamt. Vatten emellan (Stockholm–Helsingfors, London–Dublin) ger flyget en fördel. **Höghastighetståg** sänker flygets andel kraftigt på vissa sträckor från det år de öppnar (London–Paris 1994, Madrid–Sevilla 1992).
- **K(år):** hur vanligt det är att flyga över huvud taget. Växer kraftigt från 1960 (flyg var lyx) till idag.

### 2. Konkurrerande flygplatser
Städer nära varandra delar på underlaget. Västerås ligger ca 100 km från Stockholm: de flesta i Västerås kör till Arlanda, där utbudet är större, och bara en liten del flyger från Västerås. Modellen ger varje stad en andel av upptagningsområdet som beror på avståndet till närmaste större flygplats och hur mycket den erbjuder.

### 3. Exempel (ungefärliga mål för modellen, ca 2019)
| Marknad | Flyg per år, alla bolag | Varför |
|---|---|---|
| London–Paris | ca 2–3 miljoner (mer före tåget 1994) | Två världsstäder, 340 km men vatten emellan, stor konkurrens från tåg |
| London–New York | ca 3–4 miljoner | Världens största långlinje |
| Stockholm–Göteborg | ca 1 miljon (minskar) | Inrikes, 400 km, tåget tar andelar |
| Oslo–Stockholm | ca 1,5 miljoner | Huvudstäder, nära band |
| Oslo–Västerås | några tusen | Liten stad, Arlanda nära, ingen naturlig efterfrågan |

Siffrorna kontrolleras och förfinas när statistiken samlas in.

### 4. Kalibrering mot verklig statistik
Som livsmedelsdatan i Fitness buddy:
- **Indata** i `data/indata/` (CSV): befolkning per stad och decennium, BNP per invånare per land och år, flygplatser, höghastighetståg och historiska händelser.
- **Referenser** i `tools/data/`: verkliga passagerarsiffror för 50–100 kända stadspar under olika år (offentlig statistik från bl.a. Eurostat, amerikanska transportdepartementet och nationella luftfartsmyndigheter).
- **`node tools/data.mjs`** bygger `data/cities.js` och kör **kalibreringstesterna**: modellen ska hamna inom ett intervall (t.ex. faktor 1,5) från referensen för varje par, och ordningen ska stämma (London–Paris > Stockholm–Göteborg > Oslo–Västerås). Testerna körs också i `test-all`.
- Parametrarna (α, β, avståndskurvan, K(år)) justeras tills testerna går igenom. Det gör modellen trovärdig även för par där vi saknar statistik.
- Källorna samlas in en gång och sparas i repot. Appen hämtar aldrig något. Att hämta dem kräver att sessionens nätverk tillåter källornas webbplatser, eller att du laddar ner filerna själv.

### 5. Klasser och säsong
- **Ekonomi och business** har var sin efterfrågan. Andelen affärsresenärer är högre mellan finanscentrum och lägre till turistmål.
- **Säsong** per stad och månad: Medelhavet och Alperna har tydliga toppar, affärslinjer är jämna med en dipp i juli och vid jul.
- **Variation:** några procent slumpad variation per månad (styrs av svårighetsgraden), så att det inte blir helt förutsägbart.

## Marknadsandelar
Räknas per marknad och månad i `sim.js`, med enhetstester.

1. **Priskänslighet:** lägre medelpris på marknaden lockar fler att flyga alls. Lågpris kan alltså öka marknaden, inte bara ta andelar.
2. **Attraktion** för varje bolag på marknaden räknas fram ur:
   - pris (viktigast för ekonomiklass),
   - turtäthet (viktigast för affärsresenärer),
   - restid (jet slår propeller, direktflyg slår byten),
   - komfort och planens ålder,
   - rykte,
   - hemmafördel (bolagets bas i någon av städerna).
3. **Andel:** varje bolags del är dess attraktion delad med summan av allas (logit-fördelning, samma metod som används inom transportekonomi). Ett bolag kan aldrig flyga fler än antalet platser. Passagerare som inte får plats går till nästa bolag eller stannar hemma.
4. Det ska alltid synas **varför** man vinner eller förlorar: "Konkurrenten har 14 turer/vecka mot dina 4", "Ditt pris är 30 % över snittet", "Dina plan är 22 år gamla".

Marknadsandel visas per linje, per land, per världsdel och totalt.

## Konkurrenterna
- **Etablerade bolag:** ett nationellt bolag per större land (ca 40), påhittade namn och färger. Startar med flotta, nav i huvudstaden och linjer som motsvarar ungefär hur stora bolagen i landet var det året.
- **Beteende** (regelbaserat, ingen maskininlärning):
  - öppnar lönsamma linjer där efterfrågan är stor och få flyger,
  - svarar på konkurrens: sänker priset, ökar turtätheten eller drar sig ur,
  - förnyar flottan när bränslepriset stiger eller planen blir gamla,
  - kan gå med förlust en tid men går i konkurs när kassan tar slut.
- **Personlighet:** försiktigt, aggressivt, premium eller lågpris.
- **Nya bolag** startar efter avregleringen och som lågprisbolag på 90-talet.
- **Uppköp** (senare): köp en konkurrent i kris och ta över flotta och linjer.
- För att orka simulera ca 40 bolag i hela världen räknas bolag som är långt från spelaren förenklat (per region i stället för per linje), tills de konkurrerar med spelaren.

## Ekonomi
- **Intäkter:** biljetter per klass, senare frakt och post.
- **Kostnader** (verkliga nivåer per epok, i fast penningvärde):
  - bränsle, med verkligt prisförlopp (oljekriserna 1973 och 1979, låga priser på 90-talet, toppen 2008),
  - besättning,
  - underhåll (växer med planets ålder),
  - flygplatsavgifter (högre på stora flygplatser),
  - leasing, ränta och avskrivning,
  - administration och försäljning per bas och land.
- **Kontroll:** kostnad per platskilometer och intäkt per passagerarkilometer ska ligga nära verkliga värden för epoken. Det testas också i `tools/data.mjs`.
- **Lån:** ränta efter epok, svårighet och bolagets kreditbetyg.
- **Konkurs:** när kassan varit negativ i två kvartal. Antingen är spelet slut, eller så erbjuds en räddningsplan (sälj plan, stäng linjer, nödlån med hög ränta), beroende på inställningen.
- **Rapporter:** kvartalsrapport med resultat, intäkt och kostnad per linje, grafer över tid, marknadsandelar mot konkurrenterna.

## Händelser
Visas som en ruta.
- **Historiska** (valbara): oljekriserna, avregleringen, öst öppnas, höghastighetståg, kriser som får efterfrågan att rasa tillfälligt. Stiliserade och utan detaljer om verkliga olyckor eller attentat.
- **Slumpade:** strejk, askmoln eller storm som stänger flygplatser, tekniskt fel (oftare på gamla plan), stort evenemang som ökar efterfrågan till en stad, konkurrent i kris.

## Mål och avslut
- **Fritt spel:** spela så länge du vill.
- **Milstolpar:** första jetplanet, första långlinjen, 10 linjer, 1 miljon passagerare om året, störst i hemlandet, störst i världsdelen, störst i världen.
- **Scenarier** (senare): t.ex. "Starta 1985 och slå ut det nationella bolaget före 1995".
- **Poäng** för topplista lokalt: bolagets värde vid ett valt slutår.

## Skärmar (bara mobil, 390 px)
Flikar längst ned: **Karta**, **Linjer**, **Flotta**, **Bolaget**, **Inställningar**. Överst alltid: datum (kvartal och år), kassa och knappen **Spela kvartal**.

- **Karta:** städer och linjer. Tryck på en stad för att se underlaget, vilka som flyger därifrån och knappen **Öppna linje**.
- **Öppna linje** (lager): välj motstad, plan och turer per vecka. Spelet visar underlaget, konkurrenterna, ett förslag på pris, beräknad beläggning och vinst innan du bekräftar.
- **Linjer:** lista med beläggning, resultat och marknadsandel. Tryck för detalj: konkurrenter på linjen, pris, turer och förslag.
- **Flotta:** dina plan med ålder, skick och linje, och **Skaffa plan** (nya, begagnade och leasing som finns det året).
- **Bolaget:** kassa, lån, rykte, kvartalsrapporter, marknadsandelar, konkurrenter och milstolpar.
- **Inställningar:** Allmänt (språk, valuta, tema, automatiskt läge), Spelet (nytt spel), Data (STANDARD 5), Hjälp, Alla mina appar.

Bakåt: flikbyte = `pushState`, varje lager ett steg via `nav.js`, som i Task buddy.

## Data och sparning
- `localStorage`, prefix `ab.`. Spelet sparas automatiskt efter varje kvartal och när appen göms.
- Sparningen ska vara kompakt (helst under 1 MB). Historik sparas per kvartal och sammanfattas per år efter några år.
- Kortet Data enligt STANDARD 5 (undantag U5): krypterad backup-fil via `backup.js`, import med Ångra, Radera all data sist.
- Datamodellen beskrivs i `docs/DATA.md` och valideras i `validate()`.

## Teknik
- Struktur som Task buddy: ES-moduler (`app.js`, `ui.js`, `store.js`, `nav.js`, `views/`), inga beroenden, inget byggsteg, `CONFIG` överst i `app.js`, rendering med `textContent`/`el()`/SVG.
- **Simuleringen** i `sim.js` (ren logik utan DOM, testbar i Node), deterministisk med ett frö så att samma spel ger samma utfall och testerna är stabila.
- Speldata (städer, plantyper, konkurrenter, händelser) som vanliga skript i `data/`, byggda av `tools/data.mjs`.
- **Prestanda:** 200 städer ger ca 20 000 möjliga stadspar. Bara par som någon flyger räknas varje månad, och resten bara när någon överväger en ny linje. Ett kvartal ska ta under 200 ms på en mellanklasstelefon.
- Svenska och engelska via `i18n.js`/`i18n-en.js`, single-HTML (`airline-buddy.html`), gemensamma filer från `template/`.

## Versioner
1. **0.1:** nytt spel med inställningar (startår 1960, hemmabas, valuta, startkapital), hela världen (ca 200 städer) med kalibrerad efterfrågan, 10 plantyper, 10 etablerade konkurrenter med enkelt beteende, öppna och stänga linjer, pris och turtäthet, marknadsandelar, köpa och sälja plan, kvartalsturer och rapport, sparning.
2. **0.2:** alla plantyper till 2030, begagnat och leasing, åldrande och underhåll, alla startår, trafikrätter och avreglering, ca 40 konkurrenter med personligheter.
3. **0.3:** händelser och oljekriser, business-klass, rykte, milstolpar, lån och konkurs, grafer.
4. **Senare:** nav och resenärer som byter plan, slottider, nya bolag och lågpris, uppköp, scenarier, frakt.

## Öppna frågor
1. **Detaljnivå i ekonomin:** enkel (pris och turer per linje) eller detaljerad (personal, löner och service ombord)? Förslag: enkel i 0.1, service ombord i 0.3.
2. **Byten och nav:** ska resenärer kunna byta plan på ditt nav (t.ex. Göteborg–Stockholm–New York)? Roligt men tyngre att räkna. Förslag: version 0.4.
3. **Flera sparade spel** samtidigt, eller ett?
4. **Statistiken:** ska jag samla in den härifrån (kräver att nätverket tillåter källornas webbplatser), eller laddar du ner filerna?
