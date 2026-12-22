# Airline buddy – specifikation

> **Utkast 2026-12-18.** Ingen kod ännu. Repo: `Airline-simulator`. Öppna frågor står sist.

## Idé
Ett eget tycoon-spel om att driva ett flygbolag i hela världen från 1960 och framåt. Du börjar litet, med ett par begagnade propellerplan och en hemmabas. Etablerade bolag dominerar redan marknaden. Du öppnar linjer, sätter priser, konkurrerar om passagerarna och tar marknadsandelar. Över tid åldras flottan, ny teknik kommer, och du måste förnya flottan för att hänga med.

Spelet är ett **eget spel i genren**. Riktiga städer och länder används, med ungefärliga siffror för realismens skull. Flygbolag, tillverkare, plantyper och händelser är påhittade. Inga varumärken, namn eller logotyper från verkliga bolag eller spel.

### Eget spel, ingen kopia
Airline buddy får inte efterlikna Airline Tycoon, Airline Manager, Airlines, Aerobiz eller andra spel i genren. Det betyder:
- **Ingen spelvärld med figurer:** inget kontor eller flygplatshus att gå runt i, inga tecknade personer eller rollfigurer, inga minispel. Spelet är en karta, siffror och beslut.
- **Egen form:** gränssnittet följer de andra apparna (STIL.md): mobil först, flikar längst ned, knappar, reglage och statistik. Bakom gränssnittet finns en egen tecknad miljö (se Grafik och stil). Ingen grafik, inga ikoner, inga ljud, texter eller menyer hämtade eller återskapade från andra spel, filmer eller serier.
- **Egna regler och siffror:** modellerna i den här specen (efterfrågan, marknadsandelar, konkurrenternas beteende) bygger på allmänt kända samband inom transportekonomi, inte på hur något annat spel räknar.
- **Egna namn:** inga namn på bolag, plan, personer eller händelser från andra spel.

## Mål
- **Konkurrens som känns:** varje linje är en marknad där flera bolag slåss om samma passagerare. Pris, turtäthet, restid, planens komfort och bolagets rykte avgör vem som får dem.
- **Marknadsandel som mål:** att gå från 0 % till störst på en linje, i ett land, i en världsdel och i världen.
- **Realism:** passagerarunderlag, priser och kostnader ska ligga i rätt storleksordning för varje epok. Oslo–Västerås ska vara en liten nischlinje, London–Paris en av världens största marknader (se Efterfrågan).
- **Tid som spelar roll:** valfritt startår från 1960. Nya plantyper blir tillgängliga efter hand, gamla blir dyra att flyga, efterfrågan växer och händelser i varje epok förändrar spelplanen.
- **Korta pass på mobilen:** fatta några beslut, spela en månad, läs rapporten.

## Icke-mål
- Inga nätverksanrop, inget konto, ingen multiplayer, ingen synk (STANDARD 1–2). Ingen extern data: inga källor hämtas eller importeras, varken av appen eller när speldatan byggs. Alla siffror är egna, avrundade uppskattningar skrivna direkt i repot.
- Ingen flygsimulering, ingen exakt tidtabell per minut, inga enskilda passagerare som figurer.
- Inga verkliga flygbolag, tillverkare eller plantypsnamn.
- Inga köp eller annonser i appen.

## Begrepp
- **Bolaget:** spelarens flygbolag. Har namn, färg, hemmabas, kassa, lån, rykte och flotta.
- **Konkurrent:** datorstyrt bolag. Ett **etablerat** bolag (nationellt bolag) har från start en bas, en flotta och linjer. **Nya** bolag kan dyka upp senare, särskilt efter avregleringen.
- **Stad:** riktig stad eller storstadsregion. Har befolkning per år, ekonomi, turism, roll (huvudstad, finanscentrum), land och världsdel. Efterfrågan räknas mellan städer.
- **Flygplats:** en riktig flygplats som hör till en stad. Storstäder har flera (t.ex. London: en stor huvudflygplats, flera mindre runt omkring och en innerstadsflygplats). Varje flygplats har storlek, banlängd, avgifter, avstånd till centrum och ett upptagningsområde. Linjer, baser och nav ligger alltid på en flygplats.
- **Linje:** förbindelse mellan två städer som ett eller flera bolag trafikerar. Spelarens linje har plantyp, antal turer per vecka och pris per klass.
- **Marknad:** alla resande mellan två städer, oavsett bolag. Har en total efterfrågan som fördelas mellan bolagen.
- **Plantyp:** påhittad modell från en påhittad tillverkare. Har tillgänglig från–till (år), räckvidd, platser, fart, bränsleåtgång, banlängd, komfort, pris och driftkostnad.
- **Plan:** ett enskilt flygplan i flottan. Har typ, byggår, ägt eller leasat, skick och linje.
- **Bas:** stad där bolaget har plan stationerade, underhåll och personal. Alla plan utgår från en bas. Billig att öppna.
- **Nav (hubb):** en bas som byggts ut för byten: terminal, lounge, bagagehantering och fler anställda. Resenärer kan byta plan här. Kostar mycket men ger stora fördelar (se Nav och byten).
- **Trafikrätt:** tillstånd att flyga en linje mellan två länder. Behövs i reglerade epoker (se Epoker).
- **Kabin:** hur planets platser är fördelade på klasser (ekonomi, första klass, business från 1979, premium ekonomi från 1992). Du väljer själv per plan, även bara ekonomi.
- **Inga slottider:** spelaren behöver aldrig boka start- och landningstider eller gater. Trängsel på stora flygplatser syns bara som lite högre avgifter.
- **Rykte:** bolagets anseende, 0–100, totalt och per världsdel. Högt rykte gör att man kan ta högre priser (se Rykte och störningar).
- **Kännedom:** hur välkänt bolaget är i varje land, 0–100 %. Styrs av marknadsföring och hur mycket du flyger där. Att känna till ett bolag är inte samma sak som att föredra det.
- **Lojalitet:** hur mycket resenärerna i en stad föredrar ett visst bolag, 0–100, separat för affärs- och fritidsresenärer (se Lojalitet och kampanjer).

## Tid och tempo
**En tur är en månad.**

- Du fattar dina beslut (köp plan, öppna linjer, sätt priser, ta lån) och trycker **Nästa månad**. Månaden räknas fram, och du får **månadsrapporten**: passagerare, intäkter, kostnader, resultat och marknadsandel per linje, jämfört med förra månaden. Sedan väntar spelet på dig.
- Det gör att du ser utfallet av varje beslut direkt: köper du ett plan och öppnar en linje syns resultatet redan nästa rapport.
- Under månaden rör sig planen på kartan och kassan räknas upp. Det tar ett par sekunder och går att hoppa över.
- **Kvartal och år** sammanfattas också: kvartalsrapport med trender och årsbokslut med bolagsvärde, rykte och marknadsandelar mot konkurrenterna.
- **En månad i taget** (användaren 2026-12-19): ingen framspolning. Nya plan levereras direkt, så det finns inget att vänta in; varje tryck på **Nästa månad** räknar fram en månad och visar rapporten.
- **Viktiga händelser** (oljekris, konkurs hos konkurrent, bud på ditt bolag, plan som levereras) visas som en ruta i rapporten eller stoppar flermånadsspel.
- Månader ger också säsonger: sommartrafik till Medelhavet, vintertrafik till Alperna och Karibien.
- **Spelets längd:** högst 1960–2040, alltså 960 månader. Spelet slutar i december 2040 med ett slutbokslut och poäng (bolagets värde). Efter 2025 är plantyper, efterfrågan, bränsle och räntor egna framtidsantaganden (lugn tillväxt, några nya snålare plantyper som presenteras i förväg).

## Nytt spel och inställningar
Att komma igång ska gå på en minut: fyra steg, med bra förval i varje.

1. **Startår och valuta:** startår 1960, 1965 … 2010, och valuta (förval efter språk, t.ex. SEK på svenska, GBP eller USD på engelska). Valutan kan bytas när som helst under Inställningar.
2. **Startpaket** (se nedan): tre färdiga upplägg för olika strategier, eller *Eget* för den som vill välja allt själv.
3. **Bolaget:** namn, kod, färger och logga (se Bolagets identitet). Ett slumpat förslag finns, så man kan trycka vidare direkt.
4. **Svårighet och regler:** lätt, normal, svår eller expert (se Konkurrenterna), och under *Fler val*: händelser, allvarliga olyckor, konkurs och förenklade regler.

Spelet startar sedan i januari startåret med en kort **guide** i tre steg som visar hur man öppnar sin första linje, sätter pris och spelar en månad. Guiden kan hoppas över och visas igen under Hjälp.

### Startpaket
Varje paket ger plan, pengar, lån och en föreslagen hemmabas som passar strategin. Innehållet anpassas till startåret (propellerplan 1960, jetplan senare). Hemmabasen kan bytas till vilken flygplats som helst innan start, och paketet räknas då om.

| | Regionalbolaget | Utmanaren | Det nya stora |
|---|---|---|---|
| Idé | Små plan på korta linjer från en liten flygplats där ingen annan flyger | Lågpris eller billigt fullservice mot de etablerade bolagen från en mellanstor flygplats | Fullservice från en storstad, med sikte på nav och långlinjer |
| Hemmabas (förslag) | liten flygplats (t.ex. Västerås) | mellanstor flygplats (t.ex. Luton, Skavsta) | stor flygplats (t.ex. Gatwick, Arlanda) |
| Plan | 3 små begagnade propeller- eller turbopropplan | 2 begagnade korta jetplan (1960: större propellerplan) | 1 nytt mellanstort plan + 1 begagnat kort |
| Kassa | liten | normal | stor |
| Lån | inget | flygplanslån på planen | stort flygplanslån |
| Affärsmodell | blandning | lågpris (eller fullservice före avregleringen) | fullservice |
| Kännedom | 30 % i regionen | 20 % i hemlandet | 30 % i hemlandet |
| Svårt med | litet underlag, måste växa försiktigt | priskrig från etablerade bolag | höga kostnader och stor skuld från dag ett |

- *Eget:* välj hemmabas, startkapital (litet, normalt, stort eller eget belopp) och starta utan plan.
- Alla paket ska ge en rimlig chans att överleva med kloka beslut (se Balans). Balanstesterna kör alla tre paketen.

Valutan och språket kan bytas senare under Inställningar. Startår, hemmabas och svårighet gäller hela spelet.

### Pengar och valuta
- Spelet räknar internt i **fast penningvärde (USD i 2020 års värde)**. Det gör att priser och kostnader går att jämföra mellan epoker, och att inflation inte får siffrorna att rusa iväg.
- Valutan är bara visning, med fasta kurser (som Budget buddy, utan hämtning). Valt år kan visas i "dåtidens pengar" som en inställning senare.
- Biljettpriser och kostnader följer verkliga utvecklingen: flyget var dyrt 1960 (en resa London–New York kostade en månadslön för många) och blev mycket billigare per kilometer fram till idag.

## Bolagets identitet
Ditt bolag ska kännas som ditt. Allt väljs vid Nytt spel och kan ändras senare (kostar en del pengar i spelet, som en riktig namnändring).
- **Namn:** fritt, t.ex. "Nordvind Air".
- **Kod:** två tecken som bolagets flygnummer börjar med (t.ex. NV 123). Får inte krocka med konkurrenterna.
- **Färger:** en huvudfärg och en accentfärg från en palett som fungerar i ljust och mörkt tema.
- **Logga:** byggs i appen av enkla former, inga bildfiler. Välj symbol (t.ex. stjärna, våg, fågel, pil, krona, sol, bokstav) och form (cirkel, sköld, romb), så används färgerna. Konkurrenterna har egna, påhittade loggor byggda på samma sätt.
- **Bemålning:** planen ritas med bolagets färger på kartan, i flottan och i rapporterna. Välj mönster (rand, svans, hel kropp).
- **Slogan (valfri):** visas i rapporterna.
- **Flygnummer** syns på linjerna (NV 101 Stockholm–London), och planen kan få namn (som många bolag döper sina plan).
- **Rykte och varumärke:** ett byte av namn eller identitet sänker ryktet lite under några kvartal. Det ska vara ett beslut, inte något man gör hela tiden.
- **Dotterbolag** efter uppköp behåller sin identitet.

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
- **Namn:** påhittade tillverkare och modeller, t.ex. *Atlas A20*, *Meridian M-300*, *Kestrel K7*, *Nordwerk NW 45*. Namnen ska inte likna verkliga plan eller tillverkare. Ingen verklig modell (Boeing, Airbus, Douglas, Fokker osv.) finns i appen.
- **Egna namn på plantyper:** under **Flotta → Plantyper** kan du byta namn på vilken plantyp som helst i ditt eget spel, t.ex. skriva ett verkligt namn om du vill. Namnet sparas bara i din sparplats och följer med i backupen. Appen levereras aldrig med sådana namn. Knappen **Återställ namn** tar tillbaka originalet.
- **Utseende:** varje plantyp ritas som en enkel SVG-silhuett i koden, uppifrån och från sidan, utan bildfiler. Silhuetten byggs av typens egenskaper: storlek, propeller eller jet, antal motorer (2, 3 eller 4), motorer under vingarna eller bak, smal eller bred kropp, en eller två våningar. Planen målas i bolagets färger och mönster (se Bolagets identitet), så att din flotta ser ut som ditt bolag.
- Storleksklasser: litet propellerplan (20–50 platser), turboprop (40–80), regionaljet (50–100), kort jet (100–180), mellanjet (180–250), widebody (250–450), jumbo (400–550).
- **Åldrande:** skicket sjunker med åren och flygtiden. Lågt skick ger högre underhåll, fler förseningar och sämre rykte. Gamla typer drar mer bränsle, så när bränslet blir dyrt lönar det sig att förnya.
- **Skaffa plan:** köpa nytt (levereras direkt, se Byta ut ett plan), köpa begagnat (direkt, sämre skick) eller leasa (låg startkostnad, löpande avgift).
- **Sälja:** till begagnatmarknaden. Priset beror på typ, ålder och skick.

### Klasser och kabin
Du bestämmer själv vilka klasser varje plan har, även att ta bort dem helt för fler platser.

**Klasser och när de finns** (stiliserat efter verkligheten):
| Klass | Finns från | Yta per plats (ekonomi = 1) | Typisk efterfrågan |
|---|---|---|---|
| Ekonomi | alltid | 1 (tät kabin 0,85) | de flesta, priskänsliga |
| Första klass | alltid | 3,5 på 60–80-talet, 5 med sviter från 2000 | mycket få, betalar 4–8 gånger ekonomi, nästan bara långa affärs- och lyxlinjer, minskar efter 2000 |
| Business | ca 1979 | 1,5 på korta linjer, 2,2 på långa, 3 med flatbäddar från 2000 | affärsresenärer, betalar 2,5–5 gånger ekonomi |
| Premium ekonomi | ca 1992 (version 0.3) | 1,4 | lite bättre betalt, både affärs- och fritidsresenärer |

Före 1979 har planen alltså första klass och ekonomi, som i verkligheten, och business ersätter sedan första klass på de flesta linjer.

**Vilka plan klarar vilka klasser:**
- Små propellerplan och regionalplan: bara ekonomi (business på korta linjer går från 1979 som enklare stolar).
- Kortare jetplan: ekonomi och business (och första klass före 1979).
- Widebody och jumbo: alla klasser, men **ingen klass är tvingande**. En jumbo kan köras med bara ekonomi för maximalt antal platser, t.ex. på charter eller tätt trafikerade linjer.

**Så väljer du kabin:**
- Kryssa i vilka klasser planet ska ha (de som finns det året och för typen) och dra ett reglage för hur stor del av ytan som ska vara premium. Antalet platser räknas fram av ytan.
- Exempel för en jumbo-typ (ytan räcker till ca 540 ekonomiplatser):
  - *Bara ekonomi, tät:* ca 600 platser.
  - *Bara ekonomi:* 540 platser.
  - *Ekonomi + business:* ca 430 + 50.
  - *Ekonomi + business + första:* ca 360 + 60 + 12.
- Färdiga upplägg finns som snabbval: *Max platser*, *Charter*, *Standard*, *Premium*.
- Byte av kabin kostar pengar och tar planet ur trafik en månad (en vecka om man bara tar bort klasser).
- **Tät kabin** ger fler platser men lägre komfort, som sänker attraktionen och betyget något.

**På linjen:**
- Du sätter pris per klass. Saknar planen en klass säljs den inte på linjen.
- Efterfrågan per klass kommer från efterfrågemodellen (se Klasser och säsong).
- Linjedetaljen visar beläggning och **intäkt per ytenhet** för varje klass, så att man ser om kabinen passar linjen: "Första klass ger 30 % mindre per yta än business på den här linjen – byt till två klasser" eller "Business är fullbokad varje månad – öka andelen business".

**Balans:** ingen klass ska alltid vara bäst. Första klass lönar sig bara på de största affärslinjerna, business på de flesta långa linjer och affärslinjer, och bara ekonomi på charter, turistlinjer och lågpris. Balanstesterna kontrollerar att varje upplägg är bäst på någon typ av linje.

## Flottförnyelse
Plan blir sämre med åren, och nya typer blir bättre. Att byta i rätt tid är ett av de viktigaste besluten.

### Vad som händer när ett plan åldras
- **Skick** sjunker med ålder och flygtimmar, snabbare med lågt underhåll (se Satsningar).
- **Underhållskostnaden** stiger med åldern: ungefär oförändrad de första 10 åren, sedan allt brantare. Stora översyner (var 6:e–8:e år) kostar mycket och tar planet ur trafik 1–2 månader.
- **Bränsle:** varje ny generation drar ungefär 15–25 % mindre per säte än den förra, och tekniken förbättras med ca 1 % om året. Ett 25 år gammalt plan kan alltså dra 30–40 % mer per säte än ett nytt. När bränslepriset stiger (oljekriserna) blir skillnaden avgörande.
- **Resenärerna** föredrar nyare plan: gamla plan sänker komforten och attraktionen något.
- **Andrahandsvärdet** sjunker varje år. Säljer man i tid får man mer tillbaka.
- **Reservdelar:** när tillverkaren slutar bygga en typ blir delarna dyrare efter några år.
- **Bullerregler:** i vissa epoker förbjuds de äldsta och mest bullriga jetplanen på många flygplatser (stiliserat efter verkligheten, t.ex. kring 1990-talet och 2000-talet). Spelet varnar flera år i förväg.
- Ett plan får flyga hur länge som helst, men blir till slut så dyrt att det inte lönar sig.

### Hjälp att välja
- **Jämför typer:** i **Skaffa plan** och i planets detalj kan du jämföra ditt gamla plan med en ny typ på samma linje: bränsle, underhåll, platser, komfort och månadskostnad, och hur många år det tar innan bytet har betalat sig.
- **Råd i rapporten:** "6 plan är över 20 år och kostar 35 % mer per säte än nya – byte betalar sig på ca 4 år" eller "Bullerregler från 1995 stoppar 3 av dina plan i London".
- **Flottplan** under **Flotta:** en tidslinje med planens ålder, beställda plan och när de levereras, så att man ser när förnyelsen behövs.

### Byta ut ett plan
1. **Beställ** ett nytt plan (eller köp begagnat, eller leasa).
   - **Plantyper som tillverkas:** nya plan, köpta eller leasade, levereras **direkt** (användaren 2026-12-19: väntetiden gjorde spelet krångligare utan att tillföra något). En ersättare tar över linjen samma månad.
   - **Presenterade plantyper:** nya modeller presenteras **2–4 år innan** första leveransen. De syns i Skaffa plan med *Kommer år XXXX* och värden som kan ändras lite fram till leveransen. Man kan förbeställa dem, och de första kunderna får rabatt och levereras först. Ingen leverans sker före första leveransåret.
2. **Välj vilket plan det ersätter.** När det nya levereras tar det automatiskt över det gamlas linjer och tider.
3. **Det gamla** säljs på begagnatmarknaden, lämnas tillbaka (om det är leasat), flyttas till en annan linje eller skrotas. Du väljer vid beställningen eller när det levereras.
4. **Inbyte:** tillverkaren kan erbjuda att ta det gamla planet i inbyte vid en större beställning, till ett lägre men säkert pris.
5. **Flottrabatt:** stora beställningar av samma typ ger rabatt, och en enda typ sänker kostnaderna (se Affärsmodell och lågpris).

### Konkurrenterna
Konkurrenterna åldras och förnyar på samma sätt. Bolag som väntar för länge får höga kostnader, och det är ett av sätten de kan hamna i kris och bli möjliga att köpa.

## Städer och flygplatser
- **Hela världen från start:** ca 200 städer och ca 350 flygplatser i alla världsdelar (`data/cities.js`, `data/airports.js`).
- **Flera flygplatser per stad:** London, New York, Paris, Tokyo, Stockholm med flera har en stor huvudflygplats och mindre flygplatser runt omkring. Flygplatserna har sina riktiga, geografiska namn (Heathrow, Gatwick, Stansted, Luton, Arlanda, Bromma, Skavsta, Västerås osv.).
- **Mindre städer** har oftast en flygplats. Vissa flygplatser ligger mellan två städer och delar upptagningsområde med båda (Västerås: Västerås och västra delen av Stockholmsregionen).
- **Egenskaper per flygplats:**
  - *storlek:* liten, mellan, stor, mycket stor – avgör hur många plan och bytesresenärer den klarar utan trängsel,
  - *banlängd:* avgör vilka plantyper som kan använda den (korta banor stoppar de största planen),
  - *avgifter:* låga på små flygplatser, höga på de stora,
  - *avstånd till centrum och kollektivtrafik:* påverkar hur mycket resenärerna värderar den,
  - *utbyggnad över tid:* banor förlängs och terminaler byggs ut med åren (stiliserat), och vissa flygplatser öppnar eller stänger under spelets gång.
- Kartan ritas som SVG (förenklade kontinenter, städer som prickar, linjer som storcirkelbågar). Flytta med fingret, zooma genom att nypa. Ingen bildfil, inget kartbibliotek.
- När man zoomar in på en storstad delar pricken upp sig i stadens flygplatser.
## Efterfrågan och realism
Det viktigaste i spelet: att underlaget känns rätt. Oslo–Västerås och London–Paris ska skilja sig som i verkligheten, och det ska kontrolleras med tester.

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

### 2. Flygplatserna delar på underlaget
Efterfrågan räknas mellan städer, sedan väljer resenärerna flygplats:
- Varje flygplats har ett **upptagningsområde**: befolkningen inom rimligt avstånd, viktad efter restid till flygplatsen. Västerås flygplats når hela Västerås men bara en liten del av Stockholmsregionen.
- Resenärerna väljer bland flygplatserna och bolagen tillsammans: pris, turtäthet och restid till flygplatsen vägs ihop. En flygplats långt från centrum måste vara billigare eller ha fler turer för att vinna.
- Affärsresenärer värderar närhet högt (innerstadsflygplats, stor huvudflygplats). Fritidsresenärer och priskänsliga åker gärna längre för ett billigare pris.
- Därför flyger de flesta i Västerås från Arlanda, där utbudet är större, och Oslo–Västerås blir en liten linje. Men ett bolag som satsar på Västerås med låga priser kan locka resenärer från Stockholmsregionen, precis som lågprisbolag gjort i verkligheten.
### 3. Exempel (ungefärliga mål för modellen, ca 2019)
| Marknad | Flyg per år, alla bolag | Varför |
|---|---|---|
| London–Paris | ca 2–3 miljoner (mer före tåget 1994) | Två världsstäder, 340 km men vatten emellan, stor konkurrens från tåg |
| London–New York | ca 3–4 miljoner | Världens största långlinje |
| Stockholm–Göteborg | ca 1 miljon (minskar) | Inrikes, 400 km, tåget tar andelar |
| Oslo–Stockholm | ca 1,5 miljoner | Huvudstäder, nära band |
| Oslo–Västerås | några tusen | Liten stad, Arlanda nära, ingen naturlig efterfrågan |

Siffrorna är ungefärliga storleksordningar, inte exakta värden.

### 4. Kalibrering
Som livsmedelsdatan i Fitness buddy:
- **Indata** i `data/indata/` (CSV): befolkning per stad och decennium, BNP per invånare per land och år, flygplatser, höghastighetståg och historiska händelser.
- **Riktmärken** i `tools/data/`: ungefärlig storleksordning på resandet för 50–100 kända stadspar under olika år (som tabellen ovan), skrivna för hand som intervall.
- **`node tools/data.mjs`** bygger `data/cities.js` och kör **kalibreringstesterna**: modellen ska hamna inom ett intervall (t.ex. faktor 1,5) från referensen för varje par, och ordningen ska stämma (London–Paris > Stockholm–Göteborg > Oslo–Västerås). Testerna körs också i `test-all`.
- Parametrarna (α, β, avståndskurvan, K(år)) justeras tills testerna går igenom. Det gör modellen trovärdig även för par som inte har något riktmärke.
- **Ingen extern data:** inga filer laddas ner eller importeras från statistikkällor. Befolkning, välstånd, räntor och riktmärken är egna avrundade uppskattningar (t.ex. befolkning i hela 100 000-tal, välstånd i ett fåtal nivåer), skrivna direkt i `data/indata/` och `tools/data/`. Appen gör inga anrop.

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
   - restid (jet slår propeller, direktflyg slår byten, se Nav och byten),
   - komfort och planens ålder,
   - rykte och kännedom i städernas länder,
   - lojalitet i städerna (se Lojalitet och kampanjer),
   - hemmafördel (bolagets bas i någon av städerna).
3. **Andel:** varje bolags del är dess attraktion delad med summan av allas (logit-fördelning, samma metod som används inom transportekonomi). Ett bolag kan aldrig flyga fler än antalet platser. Passagerare som inte får plats går till nästa bolag eller stannar hemma.
4. Det ska alltid synas **varför** man vinner eller förlorar: "Konkurrenten har 14 turer/vecka mot dina 4", "Ditt pris är 30 % över snittet", "Dina plan är 22 år gamla".

Marknadsandel visas per linje, per land, per världsdel och totalt.

## Konkurrenterna på din linje
Innan och efter att du öppnar en linje ska du kunna se exakt vad du konkurrerar mot.

**Linjedetaljen** (och förhandsvisningen i **Öppna linje**) visar för varje bolag på samma stadspar, även bytesresor via deras nav:
- **per klass:** pris, uppskattad beläggning och om klassen finns,
- turer per vecka och avgångsflygplats (Heathrow eller Luton gör skillnad),
- plantyp, planets ålder och kabin (tät eller rymlig),
- **standard:** servicenivå och komfort som en stjärnskala per klass,
- rykte och lojalitet i städerna,
- uppskattad marknadsandel och hur den ändrats senaste månaderna.

**Jämförelsen** ställer dig mot varje konkurrent i samma klass och visar var du vinner eller förlorar, t.ex.:
- "Ekonomi: ditt pris 1 290 kr, Nordstjärnan 1 150 kr. Du har bättre standard (4 mot 3 stjärnor) men lägre lojalitet i Stockholm (12 mot 55)."
- "Business: bara du säljer business på linjen."

**Tre sätt att vinna resenärer** från ett bolag med samma klass på samma linje, och de går att kombinera:
1. **Lägre pris.**
2. **Högre standard:** bättre service, nyare plan, rymligare kabin, fler turer eller bättre flygplats.
3. **Marknadsföring och kampanjer:** högre kännedom och lojalitet (se nedan).

Spelet räknar ut vad som ger mest för pengarna och visar ett förslag ("Sänk ekonomipriset 8 % eller höj servicen ett steg för att nå samma beläggning som Nordstjärnan").

**På kartan** kan man slå på konkurrenternas linjer, för ett bolag i taget eller alla, och trycka på en linje för att se vem som flyger den.

## Flygplatsstatistik och nya linjer
Underlaget ska gå att utforska innan man satsar: vilka som reser från en flygplats, vart, med vem, och var det finns resenärer som ingen tar hand om.

### Flygplatsens statistik
Tryck på en flygplats (på kartan, i listan eller i en linje) för att öppna dess sida:
- **Resenärer** per månad och år, alla bolag, med graf över tid och tillväxt.
- **Största resmål:** de 20 städer flest reser till, med antal resenärer, vilka bolag som flyger dit och om det finns direktflyg.
- **Bolagen på flygplatsen:** marknadsandel per bolag (din andel markerad), antal avgångar och plan baserade där.
- **Resenärerna:** andel affärs- och fritidsresenärer, säsongskurva per månad, upptagningsområde och vilka andra flygplatser som konkurrerar om samma resenärer.
- **Flygplatsen:** storlek, banlängd (största plantyp som kan landa), avgifter, trängsel och planerad utbyggnad.
- **Din närvaro:** dina linjer, bas eller nav, lojalitet och kännedom i staden.

### Utforska nya linjer
Läget **Utforska** på kartan och i listan, från valfri flygplats (förval: navet du står på):
- **Kartan** färgar möjliga resmål efter underlag: starkare färg = fler resenärer. Resmål utom räckvidd för dina plantyper eller med för kort bana visas gråa.
- **Listan** visar möjliga linjer sorterade på uppskattad vinst, underlag, konkurrens eller avstånd, och kan filtreras på:
  - världsdel och avstånd,
  - *ingen konkurrens* eller *bara en konkurrent*,
  - *mycket affärsresor* eller *mycket fritidsresor*,
  - *säsong* (sommar- och vinterresmål),
  - *passar planet* (välj en av dina plantyper eller ett plan du funderar på att köpa).

**Kundunderlaget för en möjlig linje** (tryck på ett resmål):
- **Total efterfrågan** mellan städerna per månad, uppdelad på ekonomi, business och första klass och på affärs- och fritidsresenärer.
- **Utbud idag:** platser per vecka från alla bolag, och hur många resenärer som **inte får plats eller saknar direktflyg** (outnyttjat underlag).
- **Prisnivå** per klass hos konkurrenterna.
- **Säsongskurva** över året.
- **Prognos** fem år framåt (befolkning, välstånd och epokens tillväxt), som ett intervall.
- **Bytespotential:** hur många bytesresenärer linjen skulle ge via dina nav.
- **Kalkyl:** välj plantyp, kabin och turer per vecka, så visas uppskattad beläggning, intäkt, kostnad och resultat per månad. Knappen **Öppna linje** tar med valen.

### Hur säkra siffrorna är
- Siffror för linjer och flygplatser där du redan flyger är **exakta**.
- För andra visas **uppskattningar med ett intervall** (t.ex. "8 000–12 000 resenärer per månad"). Intervallet blir smalare för städer där du har kännedom och lojalitet.
- **Marknadsundersökning** (från 0.2): för en kostnad får du exakta siffror för ett stadspar eller en flygplats i ett år framåt.
- Konkurrenternas siffror är alltid uppskattningar utom det som syns utåt (linjer, turer, plan, priser).

## Lojalitet och kampanjer
Resenärer väljer inte bara efter pris. Den som flugit med ett bolag och varit nöjd väljer det gärna igen.

### Hur lojaliteten fungerar
- **Lojalitet** räknas per stad och bolag, 0–100, med ett värde för affärsresenärer och ett för fritidsresenärer.
- **Den växer** när resenärer från staden flyger med dig och är nöjda. Nöjdheten beror på service, punktlighet, komfort, planets ålder och om priset kändes rimligt. Ju fler från staden som flyger med dig, desto snabbare växer den.
- **Den sjunker** sakta av sig själv (resenärer glömmer) och snabbt vid dåliga upplevelser: förseningar, inställda flygningar, strejker, olyckor, sänkt service eller kraftiga prishöjningar.
- **Effekt (prisband, 2026-12-20):** lojala resenärer stannar så länge priset ligger inom ett band mot konkurrenternas snittpris i samma klass: **affärsresenärer ±15 %, fritidsresenärer ±5 %**. Bonusprogrammet breddar bandet (+2,5 procentenheter per nivå), sämre service än den bästa konkurrenten krymper det (−5 per steg). Inom bandet ser de lojala ditt pris som konkurrenternas; utanför går de gradvis, helt borta 10 procentenheter över bandet. Andelen lojala = lojaliteten i städerna. I beräkningen är lojaliteten dessutom en del av attraktionen (se Marknadsandelar).
- **Nav och många destinationer** ger högre lojalitet, eftersom ett bolag som flyger överallt från staden är mer användbart.
- **Etablerade bolag** börjar med hög lojalitet i sina hemstäder. Att bryta den tar tid, och det är därför ett nytt bolag ofta måste vara billigare eller bättre i början.

### Kampanjer
Under **Bolaget → Satsningar → Kampanjer**, eller direkt från en linje:
- **Introduktionspris:** rabatt på en linje eller klass under en period, t.ex. **50 % första året**. Ger många nya resenärer som provar dig. De som blir nöjda bygger lojalitet som finns kvar när rabatten tar slut.
  - Kostar intäkter under perioden. Spelet visar uppskattad kostnad och hur mycket lojalitet den kan ge.
  - När rabatten tar slut sjunker beläggningen en del: resenärer som bara kom för priset försvinner. En gradvis höjning ("rabatten minskar varje kvartal") ger mindre tapp än en plötslig.
  - Före avregleringen begränsar prisbandet hur stor rabatten får vara, så då är reklam och standard viktigare.
- **Reklamkampanj** för en stad, ett land eller en linje: höjer kännedomen snabbt.
- **Öppningskampanj:** reklam och introduktionspris samtidigt när en linje öppnas, så att den fylls snabbare.
- **Konkurrenterna svarar:** ett stort introduktionspris på deras bästa linje kan få dem att sänka priset eller starta en egen kampanj (se Sätta press på konkurrenter).

### Bonusprogram (från ca 1981)
- Du kan starta ett **bonusprogram**: resenärer samlar poäng och får resor och förmåner.
- **Kostar** några procent av intäkterna (resorna som delas ut och administrationen).
- **Ger:** högre lojalitet, särskilt hos affärsresenärer, och starkare ju fler destinationer du har. Nivåer (t.ex. silver och guld) ger mest lojalitet hos dem som flyger ofta.
- Konkurrenterna startar egna program, och efter en tid har nästan alla stora bolag ett. Den som saknar program tappar affärsresenärer.

### Det här visas
- **Bolaget → Lojalitet:** din lojalitet per stad jämfört med konkurrenterna, och vad som höjt eller sänkt den.
- Linjedetaljen och rapporterna visar lojaliteten i linjens städer.

## Nav och byten
Du väljer själv vilka flygplatser som blir nav, **vilken flygplats som helst**, även små som Luton, Stansted eller Västerås. Ett nav kostar, men gör att du kan sälja resor mellan städer som du inte flyger direkt emellan.

### Stor eller liten flygplats som nav
| | Stor huvudflygplats (t.ex. Heathrow, Arlanda) | Liten flygplats (t.ex. Luton, Västerås) |
|---|---|---|
| Avgifter och navkostnad | höga | låga |
| Upptagningsområde | stort, många affärsresenärer | mindre, mest fritids- och priskänsliga resenärer |
| Konkurrens | de etablerade bolagens nav, hård konkurrens | lite eller ingen |
| Byten | lockar bytesresenärer, kort bytestid | bytesresenärer finns, men färre väljer en okänd liten flygplats |
| Kapacitet | stor, men trängsel ger högre avgifter | begränsad: ett litet nav kan bara ta ett visst antal plan och bytesresenärer innan det måste byggas ut |
| Banlängd | alla plan | de största planen kan vara uteslutna |

- **Bygga ut flygplatsen:** ett nav på en liten flygplats kan byggas ut i steg (mot en kostnad och några års tid) för fler plan och bytesresenärer. Banlängden går bara att öka på vissa flygplatser.
- Ett litet nav passar ett lågprisbolag med direktflyg. Ett stort nav passar ett fullservicebolag med långlinjer och byten. Det finns mycket som talar för båda.

### Exempel: Los Angeles–New York–London
Du har nav i New York och London och flyger Los Angeles–New York och New York–London.
- Du säljer då inte bara Los Angeles–New York och New York–London, utan även **Los Angeles–London med byte i New York**.
- Resenärer från Los Angeles till London jämför din bytesresa med konkurrenternas direktflyg och andra bytesresor. Din resa tar längre tid, så den måste vara billigare eller ha bättre tider för att vinna.
- Flyger du dessutom London–Stockholm, London–Paris och London–Rom blir det bytesresor från Los Angeles och New York till alla de städerna via London. Varje ny linje från ett nav ger många nya resor: med 10 linjer från ett nav finns 45 bytesresor.
- Bytesresenärerna fyller platser som annars hade stått tomma. Det gör att även linjer med litet eget underlag kan löna sig om de matar ett nav.

### Hur bytesresor räknas
- **Högst ett byte**, på vilken flygplats som helst där bolaget flyger båda sträckorna (ändrat 2026-12-20, användaren). På ett nav går bytet smidigast; på en flygplats som inte är nav väljer färre bytet (60 %).
- Omvägen får vara högst 60 % längre än direkt, och ju längre omväg desto färre väljer resan. New York–London–Tokyo (ca 39 % omväg) fungerar men lockar färre än Los Angeles–New York–London (ca 15 %).
- **Konkurrens om bytesresenärerna:** bolag som erbjuder samma resa (via olika städer) delar på resenärerna efter hur attraktiv anslutningen är: turtäthet, omväg, nav, pris, kännedom, bytesservice och bonusprogram. En bra anslutning inom samma bolag vinner alltså mot konkurrenterna.
- **Bytesservice** (Bolaget → Nav → Anslutningar): *Vänta på anslutande resenärer* (+15 % attraktivitet, kostar per bytesresenär) och *Omboka gratis vid försening* (+10 %). Stora datorbolag ombokar; klassiska nätverksbolag väntar också.
- **Bonusprogram:** två flyg i samma resa ger poäng för båda, så bytesresan blir upp till 50 % mer attraktiv med silver och guld (25 % med poäng), fullt från 25 linjer.
- **Restid** för bytesresan = båda flygningarna plus bytestid (ca 1–2 timmar beroende på navets storlek) plus väntetid som beror på turtätheten på båda sträckorna (glesa linjer ger lång väntan). Resenärerna drar av för bytet, och affärsresenärer drar av mer.
- Bytesresorna tävlar om resenärerna på samma sätt som direktflygen (se Marknadsandelar).
- **Platser:** bytesresenärer och lokala resenärer delar på planets platser. Spelet prioriterar de som betalar mest per km. Rapporten visar hur många på varje linje som byter.
- **Intäkt:** biljettpriset delas mellan sträckorna efter längd, så varje linjes resultat blir rättvist.
- **Byten tar resenärer från direktlinjer** (2026-12-20): 30 % av ett bolags bytesresenärer på en resa hade annars flugit direkt med ett annat bolag (`XFER_STEAL`). De tas mest från dyra direktlinjer och sådana med sämre service, högst 15 % per resa och 25 % av en linjes ekonomiresenärer. Rapporten för linjen visar vilket bolag som tar flest (`st.cxa`, `st.cxn`, sparas inte).
- **Motdrag:** linjechefen märker när ett större bolag (fler linjer) tar minst 2 % av linjens resenärer och föreslår det motdrag som väntas ge mest per månad: priskampanj (−20 % i tre månader), prisjustering (ett steg under konkurrenternas snitt, eller −8 %), högre service (hela bolaget) eller egen bytesservice. Förslaget säger vilket bolag det gäller, hur många resenärer de tar, vad motdraget väntas ge och kalkylen (`rivalMoves`, förslag `rival`). Högst ett per linje och halvår.
- **Pris:** spelet sätter priset på bytesresor automatiskt utifrån priserna på sträckorna och konkurrensen, men du kan ändra rabatten för bytesresor per nav.

### Vad ett nav kostar och ger
Ett nav på Heathrow kostar mångdubbelt mer än ett på Skavsta, men ger fler och mer betalande resenärer. Det ska vara ett verkligt val.

**Kostnaderna består av:**
- **Engångskostnad** för att bygga navet: terminalyta, lounge, bagagesystem, underhållshangar.
- **Fast månadskostnad:** hyra, personal på marken, lounge, IT.
- **Avgift per passagerare** som reser från flygplatsen (alla bolag betalar den, nav eller inte).
- **Landningsavgift per start** efter planets vikt.
- **Bytesavgift** per bytesresenär (bagage och personal för byten).
- **Trängselpåslag** på de största flygplatserna när de är nära fulla, 0–30 %.

**Ungefärliga nivåer** i fast penningvärde (USD 2020, visas i vald valuta). Egna uppskattningar som justeras i balanstesterna och per epok:

| Flygplatsklass | Exempel | Nav, engångs | Nav, per månad | Avgift per resenär | Bas (utan byten) |
|---|---|---|---|---|---|
| Liten | Västerås, Skavsta | 1–2 milj. | 0,1 milj. | 5–8 | ca 15 % av navets kostnad |
| Mellan | Luton, Stansted, Bromma | 4–6 milj. | 0,3 milj. | 10–15 | ca 15 % |
| Stor | Gatwick, Arlanda, Köpenhamn | 12–20 milj. | 0,8 milj. | 18–25 | ca 15 % |
| Mycket stor | Heathrow, JFK, Paris huvudflygplats | 35–50 milj. | 2 milj. | 35–45 + trängsel | ca 15 % |

**Exempel: samma plan (180 platser) på samma linje till Barcelona, en tur om dagen:**

| | Från Heathrow | Från Skavsta |
|---|---|---|
| Snittpris | ca 160 (många affärsresenärer, business säljs) | ca 85 (bara fritid, priskänsliga) |
| Beläggning | ca 85 % | ca 80 % |
| Resenärer per tur | ca 153 | ca 144 |
| Flygplatsavgift per resenär | ca 40 | ca 6 |
| Kvar per resenär efter avgift | ca 120 | ca 79 |
| Konkurrens | stor: etablerade bolag med många turer | liten eller ingen |
| Underlag för fler turer | stort: många turer per dag går att fylla | litet: 1–2 turer per dag |

Heathrow ger alltså mer per resenär och kan fyllas med många fler turer, men kostar mer, kräver ett stort nav för att löna sig och har hård konkurrens. Skavsta är billigt och lugnt men har ett tak för hur mycket som går att fylla.

**Vad navet ger:**
- bytesresor (se ovan),
- **hemmafördel** i navets stad: fler lokala resenärer väljer dig, särskilt affärsresenärer (lojalitet),
- lägre kostnad för underhåll och besättning för planen som står där,
- möjlighet att ha många plan stationerade.

**Navkalkyl:** innan du bygger ett nav visar spelet engångskostnad, månadskostnad, uppskattat antal lokala resenärer och bytesresenärer med dina nuvarande linjer, och hur många linjer navet behöver för att gå jämnt ut.

Ett nav lönar sig när många linjer går därifrån. Ett nav med två linjer kostar mer än det ger, och ett nav på Heathrow behöver många fler linjer än ett på Skavsta för att bära sig.

### Regler
- **Före avregleringen** får du bara ha nav på flygplatser i ditt hemland. Linjer till och från utlandet kräver trafikrätter.
- **Efter avregleringen** får du ha nav i hela din världsdel (t.ex. inom Europa).
- **Inrikeslinjer i andra länder** (t.ex. Los Angeles–New York för ett europeiskt bolag) är inte tillåtna i verkligheten. I spelet krävs därför ett **dotterbolag** i landet, som du får genom att köpa ett bolag där eller starta ett nytt. Dotterbolagets nav och linjer kan bytas med dina (Los Angeles–New York med dotterbolaget, New York–London med ditt bolag).
- Inställningen **Förenklade regler** tar bort kraven på trafikrätter och dotterbolag för den som bara vill bygga.

### Konkurrenternas nav
De etablerade bolagen har nav i sina huvudstäder från start, och de stora bolagen bygger fler med tiden. De räknar med bytesresor på samma sätt som du. Lågprisbolagen flyger oftast direkt utan nav, och det är en del av varför deras kostnader är låga.

### Skärmar
- På **kartan** visas dina nav som större prickar, och linjerna från dem som en stjärna.
- **Bolaget → Nav och baser:** öppna bas eller nav, se kostnad, antal linjer, bytesresenärer per månad och vad navet tjänar.
- **Linjedetaljen** visar hur många resenärer som byter och vart de ska vidare.

## Konkurrenterna
- **Etablerade bolag:** ett nationellt bolag per större land (ca 40), påhittade namn och färger. Startar med flotta, nav i huvudstaden och linjer som motsvarar ungefär hur stora bolagen i landet var det året.
- **Beteende** (regelbaserat, ingen maskininlärning):
  - öppnar lönsamma linjer där efterfrågan är stor och få flyger,
  - svarar på konkurrens: sänker priset, ökar turtätheten eller drar sig ur,
  - förnyar flottan när bränslepriset stiger eller planen blir gamla,
  - kan gå med förlust en tid men går i konkurs när kassan tar slut.
- **Personlighet:** försiktigt, aggressivt, premium eller lågpris.
- **Nya bolag** startar efter avregleringen och som lågprisbolag på 90-talet.
- För att orka simulera ca 40 bolag i hela världen räknas bolag som är långt från spelaren förenklat (per region i stället för per linje), tills de konkurrerar med spelaren.

### Hur konkurrenterna blir bra motståndare
Målet: konkurrenterna ska vara svåra att slå på deras hemmaplan, svara när du angriper och ta chanser när du är svag, utan att fuska och utan att bli förutsägbara.

1. **Samma regler och samma data som du.** De räknar med samma efterfrågemodell, samma plantyper, priser och kostnader. På normal svårighet fuskar de inte: inga gratis plan, ingen dold kunskap om framtiden. Det gör att de beter sig som riktiga bolag och att du kan lära dig av dem.
2. **De räknar ut lönsamhet, som du.** Varje månad går varje bolag igenom sina alternativ och väljer de bästa:
   - *Nya linjer:* uppskattar passagerare, intäkt och kostnad för kandidatlinjer från sina baser, med samma beräkning som spelaren får i "Öppna linje".
   - *Befintliga linjer:* höjer eller sänker pris och turtäthet mot målet för beläggning och vinst, och lägger ned linjer som gått med förlust länge.
   - *Flotta:* jämför vad planen kostar att flyga mot nyare typer, förbeställer nya modeller när de presenteras.
   - *Ekonomi:* tar lån för att växa när räntan är låg, sparar när det går dåligt.
3. **De försvarar sig.** När du öppnar en linje på deras marknad räknar de ut vad de förlorar och svarar: matchar priset, ökar turtätheten, sätter in ett nyare plan eller, om linjen inte är värd det, drar sig ur. Hemmabasen och de största linjerna försvaras hårdast.
4. **De angriper.** Har du en lönsam linje där få flyger kommer de efter några kvartal. Går ditt bolag dåligt blir de mer aggressiva, och ett starkt bolag kan till och med lägga bud på dig (se Uppköp).
5. **Personlighet och minne.** Försiktiga, aggressiva, premium- och lågprisbolag väljer olika. De minns vem som startat priskrig mot dem och svarar hårdare nästa gång. Lite slump i besluten gör dem mindre förutsägbara.
6. **Långsiktig plan.** Varje bolag har ett mål per decennium (bygga nav, växa långlinjer, ta hemmamarknaden) så att de inte bara reagerar månad för månad.
7. **Svårighetsgrad** ändrar hur väl de spelar, inte reglerna:
   - *Lätt:* reagerar långsamt (efter 4–6 månader), gör större fel i sina uppskattningar, sällan priskrig.
   - *Normal:* reagerar efter 1–3 månader, rimliga uppskattningar.
   - *Svår:* reagerar redan nästa månad, nästan exakta uppskattningar, samordnar flottan med sina planer, försvarar hemmaplan till varje pris.
   - *Expert* (valfritt): lite billigare plan och bränsle för konkurrenterna. Det enda läget där de får en fördel, och det står tydligt.
8. **Balanstester i Node.** Hela spelet kan köras utan skärm (`sim.js` är ren logik). `tools/balance.mjs` kör många spel med olika frön 1960–2040 där testbolag spelar i stället för dig (fullständig lista under Balans):
   - *passiv* (gör ingenting) ska gå i konkurs eller stagnera,
   - *bara låga priser* (sänker priset utan att sänka kostnaderna) ska gå i konkurs,
   - *riktigt lågprisbolag* (låg kostnad enligt Affärsmodell och lågpris, efter avregleringen) ska kunna växa sig störst i en världsdel och slå ut etablerade bolag som inte anpassar sig, men det ska ta många år och kräva rätt beslut,
   - *klok* (kopierar konkurrenternas logik) ska kunna växa men inte för lätt,
   - konkurrenterna ska överleva i rimlig takt och marknadsandelarna se trovärdiga ut (de stora bolagen ska fortfarande finnas 1980 om ingen angriper dem).
   
   Testerna körs i `test-all` och visar om en ändring gör konkurrenterna för svaga eller för starka.

### Sätta press på konkurrenter
Du kan medvetet försvaga ett bolag genom att gå in på dess linjer. Det är så man gör ett bolag redo att säljas.

- **Ta deras linjer:** öppna linjer där de tjänar mest. De tappar passagerare direkt, och de måste välja:
  - *matcha priset:* behåller passagerarna men tappar marginalen,
  - *öka turtätheten eller sätta in bättre plan:* kostar pengar,
  - *dra sig ur linjen:* tappar intäkten helt.
  
  Oavsett val tappar de lönsamhet. Om de har högre kostnader än du förlorar de mer än du på ett priskrig.
- **Hur de svarar** beror på personlighet, ekonomi och hur viktig linjen är. Hemmabasen och de största linjerna försvaras hårdast, ibland med förlust. Ett starkt bolag kan i stället slå tillbaka mot dina linjer.
- **Det syns vad det kostar dem:** linjedetaljen visar konkurrentens uppskattade marginal före och efter ("Nordstjärnan tjänade ca 2 milj./mån på linjen, nu ca 0,3 milj.").
- **Priskrig kostar dig också.** Det lönar sig bara om du har lägre kostnader, större kassa eller tålamod.
- Konkurrenter gör samma sak mot dig och mot varandra.

### Utnötning: mota bort en konkurrent
Med kampanjer och låga priser under lång tid kan du tvinga bort en konkurrent från en linje, en stad eller hela marknaden, på bekostnad av din egen ekonomi. Det blir en kamp om vem som orkar längst.

- **Båda förlorar pengar** så länge priskriget pågår. Den som har lägst kostnad per plats, störst kassa och bäst lånemöjligheter håller ut längst.
- **Uthållighet:** linjedetaljen och konkurrentens profil visar ungefär hur många månader varje sida klarar förlusterna i nuvarande takt ("Du: ca 18 månader. Nordstjärnan: ca 7 månader"). Siffran för konkurrenten är en uppskattning från deras kassa och resultat.
- **Konkurrenten ger sig** när linjen kostat dem för mycket. Först minskar de turerna, sedan lämnar de linjen, och om priskrigen gäller hela deras hemmamarknad kan de hamna i kris (och bli möjliga att köpa, se Uppköp).
- **Vad som gör det svårare:**
  - statligt ägda bolag får stöd i kris före avregleringen och håller ut längre,
  - etablerade bolag har hög lojalitet och tappar resenärer långsammare,
  - ett aggressivt bolag kan slå tillbaka på dina bästa linjer i stället för att försvara sig,
  - flera konkurrenter på samma linje kan dela på bördan.
- **Efter segern:**
  - du kan höja priserna, men gradvis: en plötslig höjning sänker lojaliteten,
  - höga marginaler lockar **nya konkurrenter** efter en tid, särskilt efter avregleringen och från lågprisbolag,
  - lojaliteten du byggt under kampanjen finns kvar och skyddar dig.
- **Konkurrensmyndigheten** (från 0.3, efter avregleringen): om du är dominerande på en marknad och säljer under din egen kostnad länge för att slå ut andra kan den utreda **underprissättning**. Följden kan bli böter och krav på högre priser på linjen i ett år. Spelet varnar innan ("Du har sålt under kostnad i 10 månader med 70 % av marknaden").
- Konkurrenterna kan använda samma strategi mot dig.

### Relationer med andra bolag
Du har en **relation** till varje bolag, från −100 (fiender) till +100 (nära partner). Den byggs av hur ni behandlar varandra, och varje val har en ekonomisk följd.

**Hjälpa ett annat bolag:**
- **Låna ut plan** när de saknar kapacitet (t.ex. efter ett tekniskt fel eller en strejk) och du har plan över. Du får hyra, men planet tjänar inte pengar åt dig under tiden och konkurrenten blir starkare. Relation ++.
- **Ta hand om deras resenärer** vid en störning, om du flyger samma linje:
  - *gratis platser:* kostar platser du kunnat sälja, relation +++, ditt rykte +,
  - *till självkostnad:* nästan ingen kostnad, relation ++,
  - *till fullt pris:* intäkt, relation +.
- **Dela på resurser:** hyr ut plats i din terminal, underhåll av deras plan eller marktjänst på ditt nav. Ger intäkter och relation +.

**Neka eller utnyttja:**
- **Neka hjälp** när de ber om det: ingen kostnad nu, relation −.
- **Vinna deras kunder** vid en störning: erbjud deras strandade resenärer resor med dig till rabatt och gör reklam för det. Kostar rabatten och reklamen, ger dig lojalitet och rykte, sänker deras rykte. Relation −−.
- **Värva personal** från ett bolag i kris: billigare utbildning för dig, sämre service för dem. Relation −−.
- **Ta deras linjer och priskrig** (se Sätta press och Utnötning): relation − för varje månad det pågår.

**De ber dig om hjälp:** när ett bolag får problem kan det fråga dig, med tre alternativ som vid störningar (t.ex. A: gratis hjälp, B: hjälp mot betalning, C: nej). Kostnad, intäkt och effekt på relation och rykte visas innan du väljer.

**Vad relationen påverkar:**
- **Uppköp:** god relation höjer säljviljan och gör ett vänligt uppköp billigare. Dålig relation gör dem avvisande.
- **Hjälp tillbaka:** bolag med god relation hjälper dig vid dina störningar och lånar ut plan. Bolag med dålig relation nekar eller passar på att vinna dina kunder.
- **Konkurrens:** bolag med god relation undviker att starta priskrig mot dig. Fiender riktar in sig på dina linjer.
- **Samarbeten** (från 0.3): med god relation kan ni **sälja varandras resor** (en resa med byte där ena sträckan flygs av dem), dela på intäkten och ge resenärerna fler resmål. Senare kan det bli allianser.
- **Inga prisavtal:** spelet tillåter inte att bolag kommer överens om priser. Det är olagligt, och konkurrensmyndigheten bötfäller den som försöker (det finns inget sådant val).

**Relationen ändras långsamt:** den sjunker sakta mot noll av sig själv, och bolag minns stora svek längre än små tjänster. Personligheten spelar in: aggressiva bolag glömmer svek sent, försiktiga uppskattar hjälp mer.

Konkurrenterna har relationer till varandra också, och det påverkar vilka som köper och hjälper varandra.

### Konkurrentens profil
Under **Bolaget → Konkurrenter** har varje bolag en profil med det som skulle vara känt om ett verkligt bolag (årsredovisningar och tidtabeller):
- **Flotta:** en rad per plantyp med antal, åldersintervall, skicksintervall och hur många som är slitna, lediga eller på väg; tryck på typen för att se dess plan. Sortering på typ, skick (sämst först) eller ålder (äldst först) gäller både typerna och planen i dem.
- **Linjer och nav:** karta och lista med turer per vecka, uppskattad beläggning och marknadsandel.
- **Ekonomi:** omsättning, resultat, marginal, kassa, skulder och kreditbetyg per kvartal, och en graf över tid.
- **Ägare:** staten, privat eller börsnoterat, och hur stor del staten äger.
- **Personlighet:** försiktigt, aggressivt, premium eller lågpris (syns efter en tid, när man sett hur de beter sig).
- **Mot dig:** linjer där ni konkurrerar, vem som vinner, passagerare de tappat till dig senaste året, och er **relation** (se Relationer med andra bolag).
- **Säljvilja:** en mätare från *inte till salu* till *söker köpare*, med skälen ("förlust 4 kvartal i rad", "kreditbetyg CCC", "staten äger 60 %").

### Uppköp
- Alla bolag har ett **bolagsvärde**: tillgångar (flotta, kassa) minus skulder, plus ett värde för vinsten de senaste åren och marknadspositionen. Bolagets egen syn på sitt värde kan vara högre (stolthet, varumärke) eller lägre (kris).

**Säljviljan** räknas fram ur:
- **ekonomi:** förluster, låg kassa, lågt kreditbetyg och stora lån höjer den kraftigt,
- **press från dig:** marknadsandel och vinst de tappat till dig de senaste två åren höjer den,
- **ägare:** statligt ägda bolag är svåra att köpa före avregleringen (bara nära konkurs). Börsbolag är lättast,
- **personlighet:** aggressiva bolag säljer motvilligt, försiktiga lättare,
- **tidigare bud:** ett avvisat bud gör dem mer avvisande i ett år,
- **relation:** en god relation höjer säljviljan, sänker premien och gör att de hellre förhandlar. En dålig relation kan göra dem omöjliga att köpa utom i konkurs,
- **konkurrensmyndigheten** (från 0.3) kan stoppa köpet om du blir för stor.

**Lägga ett bud** – tre nivåer, sedan förhandling:
1. Välj nivå. Spelet visar beloppen och en ungefärlig chans att de säger ja:
   - *Lågt bud:* under deras egen värdering. Fungerar bara när säljviljan är hög.
   - *Marknadsmässigt:* ungefär bolagsvärdet plus en normal premie.
   - *Generöst:* klart över. Accepteras oftast, men det kostar.
2. **De svarar** med *ja*, *nej* eller ett **motbud** (t.ex. "vi accepterar 15 % mer" eller "bara om ni tar över alla lån").
3. **Förhandling** i högst tre omgångar: acceptera motbudet, höj, eller dra dig ur. Varje omgång tar en månad, och under tiden kan läget ändras (en annan konkurrent kan lägga bud, eller deras kris kan förvärras).
4. Säger de nej kan du vänta, sätta mer press och försöka igen. Ett nytt bud inom 12 månader möts med större misstro.

**Alternativ till hela bolaget:**
- *Köpa delar:* ett bolag i kris kan sälja enskilda plan, linjer eller ett nav. Billigare och utan deras skulder.
- *Bud direkt till aktieägarna* (börsbolag, efter avregleringen): kringgår ledningen men kräver en högre premie och ger ett sämre rykte i landet en tid.
- *Vänta på konkurs:* ett bolag som går i konkurs säljer sina plan på begagnatmarknaden och lämnar sina linjer öppna, men andra kan hinna före.

**Så fungerar det i 0.2.7** (första versionen):
- Budet ställs med ett **reglage**. Spelet sätter lägsta och högsta rimliga bud (60–200 % av bolagsvärdet, i kris från 35 %). Under reglaget visas en ungefärlig chans (*troligt ja*, *osäkert, kanske motbud*, *troligt nej*, *så lågt att de kan bli kränkta*).
- **Skälen** visas med poäng: förlust, kreditbetyg, tom kassa, personlighet, rykte (ert mot deras), affärsidé (er servicenivå mot deras), storlek, press på gemensamma linjer, tidigare bud och statligt ägande.
- **Spärrar:** ett premiumbolag säljer inte till ett lågprisbolag (servicenivå minimal/låg), ett bolag med mer än 20 poäng bättre rykte säljer inte, och statliga bolag säljer inte före avregleringen – utom i **kris**.
- **Kris** (förlust senaste året och tom kassa eller betyg B/CCC): stoltheten är borta (personlighet, rykte och storlek väger 30 %), spärrarna släpper och priset blir 30 % lägre.
- **Svar:** ja, motbud (budet minst 88 % av deras pris) eller nej. Efter ett nej går det att buda igen först efter **3 månader**, och nej-et sänker viljan i ett år. Ett bud under 70 % av deras pris är **kränkande**: inga bud tas emot på ett år.
- **Betalning:** kassan först, resten som förvärvslån på högst 60 % av deras flottas värde (10 år). Deras lån följer med.
- **Sammanslagning:** plan, linjer, lån, kassa, kännedom och lojalitet blir era; samma linje slås ihop; deras hemmabas blir ett nav; ryktet blir ett vägt snitt efter resenärer. Dotterbolag, förhandling över flera månader, bud på ditt bolag och konkurrensmyndigheten kommer senare.

**Efter köpet** väljer du:
- *Slå ihop:* flotta, linjer, personal och skulder blir ditt bolags. Överlappande linjer slås ihop. Ryktet blir ett vägt snitt. Personalavtalen följer med, och höga löner där kan ge strejk om de sänks.
- *Behåll som dotterbolag:* namnet och identiteten finns kvar och sköts av automatiken, men vinsten går till dig. Bra för att behålla ett starkt varumärke i ett annat land eller ett lågprisbolag vid sidan av fullservice.

**Övrigt:**
- **Lån för köp:** ett större köp kan finansieras med banklån.
- **Du kan själv bli uppköpt:** går ditt bolag dåligt länge kan en konkurrent lägga bud med samma tre nivåer. Du kan tacka nej, förhandla eller sälja (spelet slutar då med bolagets värde som poäng). På lätt svårighet kommer inga bud.
- **Konkurrenter köper varandra** också, så att världen förändras även där du inte flyger.

## Affärsmodell och lågpris
Ett lågprisbolag ska kunna slå ut stora etablerade bolag, som skett i verkligheten. Men det är **låga kostnader** som gör det möjligt, inte bara låga priser. Den som sänker priset utan att sänka kostnaderna går i konkurs.

### Kostnadsspakar
Varje bolag, spelaren och konkurrenterna, har en kostnadsnivå som beror på besluten:
- **En plantyp i flottan:** billigare underhåll, utbildning och reservdelar. Varje extra plantyp kostar.
- **Hög nyttjandegrad:** fler flygningar per plan och dag (kortare tid på marken) gör att varje plan tjänar mer. Kräver korta vändor och enkel service.
- **Sekundära flygplatser:** mindre flygplatser nära storstäder (t.ex. Stansted, Luton eller Skavsta) har mycket lägre avgifter och ingen trängsel. Resenärerna har längre resa dit, så affärsresenärerna väljer bort dem, men de priskänsliga bryr sig inte.
- **Tätare kabin:** fler platser per plan, lägre komfort.
- **Ingen gratis service:** mat, bagage och platsval kostar extra. Ger extraintäkter men sämre betyg hos affärsresenärer.
- **Direktförsäljning:** från slutet av 1990-talet kan biljetter säljas på nätet, vilket sänker försäljningskostnaden kraftigt.
- **Lägre personalkostnader:** nya bolag har lägre löner och färre gamla avtal än etablerade bolag.

### Etablerade bolag har det svårare att anpassa sig
- De har **höga fasta kostnader** från den reglerade tiden: blandad flotta, nav med byten, högre löner, pensioner och dyra avtal.
- De **ändrar sig långsamt:** att sänka kostnaderna tar flera år och kan leda till strejker.
- De har **fördelar** som lågpris saknar: nav som matar långlinjer, business-resenärer, lojalitet, bra tider på huvudflygplatserna och statligt stöd i kris (före avregleringen).
- Därför kan de **svara på olika sätt:** priskrig (dyrt för dem), starta eget lågprisbolag som dotterbolag, slå sig ihop med andra etablerade bolag eller dra sig tillbaka till nav och långlinjer. Den som inte anpassar sig kan gå i konkurs.

### När det fungerar
- **Före avregleringen** sätter staten i praktiken priserna mellan länder: varje linje har ett **prisband** (lägsta och högsta pris per klass) som bolagen måste hålla sig inom. Konkurrensen sker då med turtäthet, plan och service. Lågpris fungerar bara inrikes eller som charter (charter har eget, lägre band men får inte sälja enkla biljetter).
- **Efter avregleringen** (USA 1978, Europa 1990-talet) är fältet öppet, och det är då ett lågprisbolag kan ta stora marknadsandelar.
- Låga priser **ökar marknaden:** många som annars inte skulle ha flugit börjar flyga. Lågprisbolaget växer därför både genom att ta passagerare och genom att skapa nya.

### Spelarens val
Vid Nytt spel och senare under **Bolaget → Affärsmodell** väljer du inriktning: **fullservice**, **lågpris** eller **en blandning**. Valet ger förslag på standardinställningar (kabin, service, flygplatser) men hindrar inget. Det är besluten som avgör kostnaderna. Rapporterna visar kostnad per plats och km jämfört med konkurrenterna, så att du ser om din modell fungerar.

## Balans
Genomgång av var spelet kan bli för lätt, för svårt eller enformigt, och hur det motverkas. Allt här kontrolleras av balanstesterna (`tools/balance.mjs`).

### Början: överleva första åren
- **Startkapital** räknas från epokens priser: *normalt* = ungefär två begagnade plan av minsta jettypen (propellerplan före jetåldern) plus sex månaders kostnader. *Litet* = hälften, *stort* = dubbelt.
- **Nystartslån:** banken lånar ut mot planen som säkerhet även innan bolaget har vinst, men lånetaket baseras på planens värde, inte på vinsten.
- **Kännedom** börjar på ca 20 % i hemlandet och 0 % utomlands, så de första linjerna bör gå från hemmabasen.
- **Krav:** med normalt startkapital, normal svårighet och rimliga beslut (testbolaget *klok*) ska bolaget överleva de första två åren i minst 95 % av fröna. Med dåliga beslut ska det märkas inom ett år.

### Mitten: inga genvägar
Kända genvägar i spel av den här sorten, och vad som stoppar dem:
- **Orimligt många turer:** varje plan har ett tak för timmar per dygn (ca 8–10 h på 60-talet, 11–14 h idag) och vändtid på marken. Antalet turer per vecka räknas fram av sträckans längd, så ett plan kan inte flyga fler turer än det hinner. Turtäthet ger avtagande nytta: 30 turer i veckan lockar inte dubbelt så många som 15.
- **Monopolpriser:** priskänsligheten gör att för höga priser minskar resandet. Före avregleringen gäller prisband.
- **Billiga begagnade plan i mängd:** begagnatmarknaden har begränsat utbud per typ (planen som andra bolag säljer), och priset stiger när många vill köpa.
- **Jättebeställningar:** varje tillverkare bygger bara ett visst antal plan per typ och månad, och alla bolag står i samma kö. (Ersatt 2026-12-19: nya plan levereras direkt, ingen kö.)
- **Bytesresor överallt:** väntetiden på navet beror på turtätheten på båda sträckorna. Glesa linjer ger långa väntetider och lockar få bytesresenärer. Ett navs kostnad växer med antalet bytesresenärer.
- **Snåla på allt:** minimalt underhåll och minimal personal ska i genomsnitt ge sämre resultat över 10 år än normal nivå (testbolaget *snål*), genom fel, strejker, flygförbud, sämre rykte och olyckor.
- **Låna till allt:** lånetaket och kreditbetyget stoppar det. Negativ realränta på 70-talet gör det lönsamt att låna, som i verkligheten, men oljekrisen samtidigt gör det farligt.
- **Bränslerisk** (från 0.3): bränslesäkring låser priset för 6–12 månader mot en avgift. Skyddar vid oljekris men kostar när priset faller.

### Slutet: hålla det spännande när bolaget är stort
I tycoonspel blir den som är stor ofta bara större. Det motverkas av:
- **Ökande administration:** varje bas, nav, land och plantyp kostar, och stora bolag får lite högre kostnad per plats om de inte förenklar.
- **Konkurrensmyndighet** (från 0.3, efter avregleringen): har du över ca 40 % av marknaden i ett land eller en världsdel kan uppköp stoppas eller kräva att du säljer linjer.
- **Konkurrenterna samarbetar** när du blir dominerande: de undviker priskrig med varandra och riktar in sig på dina linjer. Senare kan de bilda allianser.
- **Världen förändras:** nya plantyper, avreglering, lågprisbolag, kriser och tillväxt i Asien och Mellanöstern gör att en stark position 1975 inte är säker 1995.
- **Automatik** (från 0.2) så att ett stort bolag inte blir ett klickjobb:
  - *automatiskt pris* per linje eller nav med mål för beläggning (t.ex. 80 %),
  - *automatisk förnyelse:* regler som "ersätt plan äldre än 20 år med samma storleksklass",
  - *automatisk turtäthet* efter efterfrågan.
  
  Automatiken använder samma logik som konkurrenterna och kan alltid stängas av eller köras över per linje.
- **Säsongslinjer** (från 0.3): en linje kan bara gå vissa månader (t.ex. Mallorca maj–september), och planen flyttas till andra linjer resten av året.

### Svårighet utan fusk
Svårighetsgraden ändrar hur skickliga konkurrenterna är, räntepåslaget, startkapitalets förslag och variationen i efterfrågan. Spelet använder aldrig dold hjälp åt spelaren eller konkurrenterna (ingen "gummiband"), utom i läget Expert som står tydligt.

### Balanstesterna
Testboten (`tools/balance.mjs`, 2026-12-20) räknar som en klok spelare: linjens resultat minus försäljning, reklam och bonusprogram (andel av intäkten), administration per plan och planets kapital (leasing eller värde × avskrivning + ränta). Den öppnar bara linjer som väntas bära sin fulla kostnad med marginal, tar bort plan eller lägger ned linjer som inte gör det, prissätter mot konkurrenternas snitt och öppnar nav efter spelets egen kalkyl (`hubIdea`). Hubbchefernas linjeförslag och administrationens navförslag räknar också med försäljningskostnaden (`routeEstimate(...).net`).

`tools/balance.mjs` kör 50–100 spel per test med olika frön och startår och kontrollerar bland annat:
- alla tre startpaketen överlever starten med kloka beslut i minst 95 %,
- *passiv* går i konkurs eller stagnerar,
- *bara låga priser* går i konkurs,
- *snål* (minimal underhåll och personal) gör sämre än *klok* i genomsnitt,
- *utnötning:* ett bolag med lägre kostnader och större kassa kan mota bort en konkurrent från en linje inom 1–3 år, men förlorar pengar under tiden; ett bolag med högre kostnader ska oftast förlora kampen,
- *riktigt lågprisbolag* kan bli störst i en världsdel efter avregleringen men inte före,
- *klok* överlever starten i minst 95 % och växer, men blir inte störst i världen före ca 25 års spel på normal svårighet,
- *nav-byggare* (ett starkt nav) slår *punkt-till-punkt* på långlinjer, och tvärtom på korta,
- varje kabinupplägg är bäst på någon typ av linje,
- konkurrenterna överlever i rimlig takt, och marknadsandelarna ser trovärdiga ut,
- ingen konkurrent får plötsliga hopp när den går från förenklad till detaljerad simulering.

## Chefer: nivåer och mål
Lönen följer kompetensen, och varje nivå har ett resultatmål som chefen arbetar mot (användaren 2026-12-20):

| Nivå | Kompetens | Linjechef: beläggning | Hubbchef: navets linjer med vinst | Administrativ chef: marginal | Mandat (andel av gränsen) |
|---|---|---|---|---|---|
| Junior (billig) | under 2,5 | 65 % | 60 % | 2 % | 25 % |
| Erfaren | 2,5–3,7 | 75 % | 75 % | 5 % | 60 % |
| Senior (dyr) | från 3,75 | 85 % | 90 % | 8 % | 100 % |

- **Så når de målet:** målet är ett golv (användaren 2026-12-20). Linjechefen väljer de turer som ger mest vinst efter kostnader bland dem som ger minst målets beläggning (`bestFreq(..., aim)`; aggressiv strategi väger också in andelen). Priset följer strategin mot konkurrenternas snitt i varje klass; utan konkurrenter höjs det när planen är fulla och sänks när beläggningen är under golvet.
- **Varje månad:** en linjechef som hinner alla sina linjer (belastning högst 2) följer strategin varje månad; med högre belastning bara en del av linjerna (`lineReach`). "Utför strategin nu" och ett byte av strategi sätter pris och turer direkt (`stratNow`).
- **Läge:** når chefen målet är hen minst *bra*; långt under (8 procentenheter, 3 för marginalen) är hen *svag*.
- **Utveckling:** kompetensen växer med åren (mest före 35). Vid nästa nivå höjs lönen till 92 % av marknadslönen (`DEV_PAY`). Annars en liten real höjning, högst upp till 92 %. En senior som anställs direkt kostar 105–112 %. Att låta en junior växa blir därför billigare. Under 85 % av marknadslönen kan en bra chef lockas bort.
- **Referenspriset** (`refFare`): penningvärdesindex för året × bränslets nivå × (30 + 0,085 USD/km upp till 2 000 km + 0,045 USD/km därutöver). Premium ekonomi ×1,45, business ×3 (×2,1 under 1 500 km), första klass ×5,5.

### Plan, turer och strategi (2026-12-22)
- Kostnaden för en linje räknas på de turer som flygs, fördelade exakt på planen (förut räknades varje plan för minst en tur, så 6 plan och 1 avgång kostade 6 turer och chefen såg aldrig fler avgångar som lönsamma).
- Når ingen turtäthet linjechefens mål för beläggning väljer chefen turtätheten med mest vinst (förut föll linjen till en avgång).
- Plan som turerna inte behöver (marginal för två turer till) lämnar linjechefen ifrån sig; de blir lediga och kan sättas in på andra linjer.
- Hubbens och administrationens inställningar (gör själv, sköta linjecheferna, riktning, sparorder m.m.) hör till platsen (`me.hset`), inte chefen: en ny chef tar över dem.
- Bolagets strategi (`me.cs`: balans, aggressiv, vinst) väljs under Administrationen och går före hubb- och linjechefer: de byter inte strategi och föreslår inga byten. Ditt eget val för en linje (`r.ms`) gäller fortfarande. "Cheferna väljer" tar bort den.
- Begagnade plan är aldrig äldre än typen.
- Linjens strategi stannar på linjen när chefen slutar; en ny linjechef ärver (bolagets strategi, ditt val, hubbens riktning, linjens strategi – i den ordningen).
- Med bolagets strategi avviker ingen chef: inga byten eller förslag om byte, inga priskampanjer eller prissänkningar mot konkurrenter (utom med aggressiv), ingen höjning över strategin (utom med vinst), priset mot konkurrenterna (`r.cr`) gäller inte. Att välja den avslutar kampanjer som avviker.
- En plantyp säljs ny tills en rimlig ersättare finns: 0,7–1,6 gånger platserna och räckvidd nog (727 → 737, inte 727 → 747), högst 15 år extra. Luckorna fylldes 2026-12-22 med Meridian M-10, Atlas A20, Orion O-40, Atlas A75, Orion O-65, Meridian M-75 och Atlas A90.
- Ersätt plan förmarkerar bara plan som är minst 15 år eller under 70 % skick. Flotta → Lediga plan har Sälj alla lediga (med bekräftelse).
- Nya linjer (hubbchefen, också via Linjer → Nya linjer från navet): 3, 5, 10 eller 15 förslag; med fler än tre bara de som väntas gå med vinst efter plan och linjechef. Öppna alla öppnar dem med vald betalning; lediga plan som redan tagits ersätts av nya av samma typ.
- Slitna plan (2026-12-22): med Administrationen → Slitna plan ersätter hubbcheferna plan på 20 % skick med ett leasat av samma typ eller nästa rimliga uppgradering (`me.autoRenew`, högst åtta per nav och månad). Simulerat 1960–2041: 129 byten, inget slitet plan kvar.
- Renovering (2026-12-22): ny kabin med årets namn (`refitName`, 2016– "Modern kabin med LED-belysning"), 7 % av typens pris, planet står en månad, skicket +25 procentenheter. Resenärerna ser kabinens ålder (`cabinAge`), värdet räknas som om planet var yngre (12 % av åren före renoveringen). Underhåll och bränsle följer planets ålder. Administrationen kan låta hubbcheferna renovera (`me.autoRefit`).
- Bränsle: slitna motorer drar 0,8 % mer per år efter åtta år, högst 20 %.
- Satsningar (2026-12-22): bara du ändrar service, marknadsföring, underhåll och personal, om du inte lämnat dem till administrationen (`me.invAdm`).
- Lös alla lån: saldot plus 1 % per lån, med bekräftelse.
- Ersätt plan: val för linjernas längd (korta, medel, långa) så att den längsta linjen inte styr ersättaren för alla.
- Ny typ Orion O-67 (1982–2010, bred tvåmotorig, 220 platser, 9 800 km).
- Prestanda: planen på en linje hittas via `r.planes` (`planesOn`), en månad med 450 linjer och 1 500 plan gick från 0,8 till 0,45 s.
- Administrationen sköter (2026-12-22): lediga plan (sätt in på fullaste lönsamma linjen, eller sälj efter tre månader), förlustlinjer (läggs ned efter 6 eller 12 månader i rad), nya linjer (1, 3 eller 5 per nav och kvartal, leasade plan), köpa loss leasade plan, lösa lån, bränslesäkring och kort månadsrapport. Reserv = tre månaders kostnader (`reserveCash`). Fält `aIdle`, `aClose`, `aOpen`, `aBuy`, `aRepay`, `aHedge`, `repShort`.
- Kalibrering mot verkligheten (2026-12-22): efterfrågan anpassad mot 51 verkliga marknader 2019 (`DEM` i sim.js, `tools/data/markets.mjs`; log-fel 1,2 → 0,47; inhemska marknader i medelinkomstländer var 5–30 gånger för små). Resebenägenheten ger spelets 168 städer ungefär 60 % av världens resenärer per årtionde (1960 63 mn … 2019 2,7 mdr). Biljettpriserna sänkta 1960–1990 och från 2020 så att branschens marginal hamnar nära verkligheten.
- Tillväxt och utnyttjande (2026-12-22, steg 2): planen kan användas 9 h/dygn 1960 till 15,5 h 2020 (`UTIL`, inkl. vändtid), ungefär verkliga blocktimmar. Dator-bolagen öppnar upp till tre linjer per kvartal från alla nav när de tjänar pengar, sätter in lediga plan först, flyttar överflödiga plan från friska linjer, och lågprisbolag öppnar baser (upp till fyra nav). De leasar inte: med leasing växte de till överkapacitet och förluster. Test: fler plan ger nästan inga fler resenärer – priserna och efterfrågan begränsar, inte flottan.
- Omgång 0.2.77 (2026-12-22): 40 nya städer i stora inrikesmarknader (USA, Kina, Indien, Brasilien m.fl., sist i `CITIES` så att flygplatskoderna inte ändras). Spelarens kostnadsnivå närmare dator-bolagens (`AI_COST` 1,12, normal 1,04). `eraCost`: +30 % besättning och underhåll 1960, inget från 1985. Kriser (`SHOCK`, `CRISES`: 1974, 1980, 1991, 2001, 2009) minskar resandet och syns som nyhet. Priskrig: fler bolag på samma linje drar priset nedåt (−4 % per konkurrent, högst −12 %). Gamla sparfiler (`g.cal` < `CAL_VER`): dator-bolagen får en gång fler plan på fulla, lönsamma linjer (`catchUp`). Hubbchefen föreslår själv en hel ny linje (råd `idea`, kvartalsvis, bara erfarna chefer), administrationen flaggar för optimistiska kalkyler (`c: 'doubt'`), och en träffsäker kalkyl höjer kompetensen 0,1. Rapporten: det cheferna skött själva i en hopfälld del. Uppköp: mötas halvvägs efter ett motbud (`placeBid(…, mid)`), minoritetspost 10 % åt gången upp till 49 % (`buyStake`/`sellStake`, `al.stake`), med del av utdelningen och lägre pris vid bud på resten. Test för varje rådstyp: `tools/tests/advice.node.mjs`.
- Linjechefer (2026-12-22): hubbchefen sköter alltid linjecheferna; ingen egen vy för linjechefer, hubbchefens kort visar antal, löner och samlad kvalitet (Administrationen visar samma för hubbcheferna). Administrationen kan bestämma andelen linjechefer (`me.lcPct`: 1 per 1, 2, 3 eller 6 linjer).
- Renovering vart 8, 10, 12 eller 15 år (`me.autoRefit` = år).
- Svaga chefer (2026-12-22): efter tre svaga månader i rad föreslås byte av linjechef (hubbchefen, om hen inte själv sköter linjecheferna); hubbchefer via administrationen. Tre ersättare: lite, mellan och mycket erfarenhet med ålder och lön. Administrationen kan byta själv efter 6, 12 eller 24 svaga månader (`me.autoRep`, mot mellanerfarenhet; `p.wk` räknar månaderna).
- Konkurrens (2026-12-22): regioner med få AI-linjer mot antalet städer får upp till tre gånger större chans till nya bolag och mer startkapital. Simulering seed 1 till 2010: Asien 281 → 371 AI-linjer, Latinamerika 27 → 51, marginal 1,3 → 1,1 %.
- Månadsrapporten: råd och förslag först, linjerna med vinst och med förlust samt chefernas ändringar ihopfällda. Linjer: rullista för nav när de är fler än tre.

### Fler avgångar före högre pris (2026-12-20)
- När planen är fulla lägger linjechefen först till turer (upp till vad planen hinner). Räcker inte planen ber hen om att **leasa** ett plan till (rådet `more`, planet som ger mest vinst efter kostnader, `moreGain`). Godkänner du (Leasa) leasas planet och flyger direkt med fler avgångar; Annat plan eller köp öppnar köpet.
- Priset höjs över strategin (`raise`, `price+`) bara när linjen inte kan växa (`canGrow`: inget plan på väg, inget ledigt plan som passar, inget leasat plan som lönar sig) eller när du har sagt nej till fler plan på linjen (ett halvår).
- Lediga plan: hubbchefen ber om att sätta in dem på navets fullaste lönsamma linjer (minst 80 % beläggning), ett plan per linje (`alloc`).
- Mandat: en chef med Gör själv leasar inom gränsen; hyran för tre månader räknas mot mandatet.

### Administrationen säger åt cheferna att spara (2026-12-20)
- **Spara (`save`):** de tre senaste månaderna med förlust (kontroll en gång i kvartalet). Förslaget:
  - avsluta priskampanjerna;
  - byta från aggressiv till balans på alla linjer och hos hubbcheferna (vid förlust över 5 % av intäkten: vinst för alla);
  - inga priser under konkurrenterna;
  - säga upp linjechefer i rimlig grad (`lineCutPlan`): per nav högst en tredjedel, de svagaste först, och bara om deras linjer ryms hos kollegorna under belastning 2 och sex linjer.
  - Priserna följer direkt (`stratNow`). Hubbcheferna får ordern (`hs`, `sv`) och linjecheferna föreslår inga kampanjer medan den gäller. Avgångsvederlaget räknas mot mandatet.
- **Lugnt igen (`calm`):** vinst de tre senaste månaderna och kassa för minst sex månaders kostnader (`CALM_MONTHS`). Hubbcheferna med sparordern väljer strategi per linje igen.

## Ekonomi
- **Alla val har ekonomiska följder:** varje beslut i spelet (linjer, plan, kampanjer, satsningar, störningar, hjälp till andra bolag, uppköp) visar vad det kostar eller ger i vald valuta, och ungefärlig effekt på rykte, lojalitet och relationer, innan du bekräftar. Valutan väljs vid Nytt spel och kan bytas under Inställningar.
- **Intäkter:** biljetter per klass, senare frakt och post.
- **Kostnader** (verkliga nivåer per epok, i fast penningvärde):
  - bränsle, med verkligt prisförlopp (oljekriserna 1973 och 1979, låga priser på 90-talet, toppen 2008),
  - besättning,
  - underhåll (växer med planets ålder, snabbt efter 25 år: ett 40 år gammalt plan kostar ungefär 80 % mer per tur än ett nytt), och bränslet ökar lite med åldern,
  - flygplatsavgifter (högre på stora flygplatser),
  - leasing, ränta och avskrivning,
  - administration och försäljning per bas och land.
- **Kontroll:** kostnad per platskilometer och intäkt per passagerarkilometer ska ligga nära verkliga värden för epoken. Det testas också i `tools/data.mjs`.
- **Lån:** se Lån och räntor nedan.
- **Konkurs:** när kassan varit negativ i sex månader och inga fler lån beviljas. Antingen är spelet slut, eller så erbjuds en räddningsplan (sälj plan, stäng linjer, nödlån med hög ränta), beroende på inställningen.
- **Rapporter:** månadsrapport med resultat, intäkt och kostnad per linje; kvartalsrapport och årsbokslut med grafer över tid och marknadsandelar mot konkurrenterna.

### Lån och räntor
Det ska gå att låna för att växa, både till plan och till annat, mot räntor som följer verkligheten.

- **Historisk ränta:** varje år har en basränta (`data/indata/rates.csv`, egna avrundade värden som följer den ungefärliga historiska utvecklingen). Ungefärliga nivåer: 4–6 % på 60-talet, 7–10 % på 70-talet, 15–20 % i början av 80-talet, 6–9 % på 90-talet, 1–5 % på 2000- och 2010-talen.
- **Din ränta** = basränta + påslag efter ditt **kreditbetyg** (AAA till CCC). Betyget beror på skuldsättning, vinst de senaste åren, kassa och bolagets storlek. Ett välskött bolag lånar billigt, ett skuldtyngt dyrt.
- **Inflation:** räntan visas som den var (nominell), men eftersom spelet räknar i fast penningvärde krymper skulden i takt med inflationen. Därför blir lån med 18 % ränta 1981 inte orimligt dyra när inflationen samtidigt var hög, precis som i verkligheten.
- **Lånetyper:**
  - *Flygplanslån:* när du köper ett plan kan du låna 70–85 % av priset med planet som säkerhet. Lägre ränta än banklån, 10–15 års löptid. Säljs planet går lånet först.
  - *Banklån:* för linjer, baser, uppköp eller kassa. 3–10 års löptid, högre ränta.
  - *Krisen 2020–2021:* efterfrågan föll med mer än hälften. Staterna garanterade lån, så banken lånar då ut mot 85 % av flottans värde i stället för 50 % (`crisisAid`). En nyhet i mars 2020 berättar det.
  - *Kredit:* en checkkredit som täcker tillfälliga underskott, hög ränta, dras automatiskt (kan stängas av).
- **Lånetak:** hur mycket du får låna beror på kreditbetyget och hur mycket skuld du redan har (t.ex. skuld högst 4–6 gånger årets rörelseresultat före avskrivningar). Banken säger nej när det blir för mycket.
- **Fast eller rörlig ränta:** fast ränta låses vid lånet, rörlig följer basräntan varje år. Rörlig är billigare när räntan faller och farlig före 80-talets räntechock.
- **Amortering:** varje månad (annuitet). Du kan lösa lån i förtid mot en liten avgift.
- **Köpa loss leasade plan** (användaren 2026-12-20): Flotta → Leasade plan (n) listar dem; i planets blad finns Köpa loss: kontant eller flygplanslån på 80 % (15 år), med hyran som försvinner och lånets ungefärliga månadskostnad. Priset är marknadsvärdet, plus 8 % så länge avtalet gäller (`buyoutPrice`, `buyoutLease`).
- **Köpa loss flera** (0.2.60): i listan Leasade plan markeras plan med kryssrutor; en ruta som står kvar överst visar vad köpet kostar kontant och vad det sparar per månad kontant och med lån, med två knappar (Kontant, Lån 80 %). Allt eller inget (`buyoutMany`).
- **Guide** (2026-12-20): `guide.html` (+ `guide.css`, `guide.js`, i `ASSETS`), öppnas från Inställningar → Guide och har en knapp i hörnet tillbaka till spelet. Text på svenska och engelska i `guide.js` (språk från `ab.lang`). Visas inte i single-HTML-filen.
- **Köpa plan:** i Skaffa plan väljer du betalning: kontant, flygplanslån (visar ränta, månadskostnad och löptid innan du bekräftar) eller leasing.
- **Bolaget → Lån:** alla lån med ränta, kvarvarande skuld, månadskostnad och kreditbetyg, och knappar för nytt lån och lösen.
- Konkurrenterna lånar på samma villkor.

## Satsningar
Fyra områden där du väljer hur mycket du satsar: **service**, **marknadsföring**, **underhåll** och **personal**. Varje område har en nivå som du ställer under **Bolaget → Satsningar**. Kostnaden räknas om efter flottans storlek och epok, så att nivån betyder samma sak när bolaget växer.

Gemensamt för alla fyra:
- **Nivåer:** *minimal*, *låg*, *normal*, *hög*, *högsta*. Normal motsvarar vad ett vanligt bolag lägger det året.
- **Effekten kommer med fördröjning** (1–6 månader) och har **avtagande nytta:** från låg till normal ger mycket, från hög till högsta ger lite.
- **Att spara syns inte direkt.** Snålar man på underhåll och personal går det bra en tid, sedan kommer problemen.
- Rapporten visar din nivå jämfört med konkurrenterna och vad den kostar per månad.

### Service
- Mat och dryck, komfort, lounger och kundtjänst. Kan ställas olika för ekonomi och business (och första klass).
- **Ger:** högre betyg, högre attraktion, särskilt hos affärsresenärer, och möjlighet att ta bättre betalt.
- Lågprisbolag kan köra minimal service i ekonomi med extraavgifter (se Affärsmodell och lågpris), men då väljer affärsresenärerna andra bolag.

### Marknadsföring
- En grundbudget för hela bolaget och **kampanjer** för ett land, en världsdel eller en ny linje under 1–6 månader.
- **Ger:** högre kännedom. Ett nytt bolag eller ett bolag som just kommit till ett land är okänt, och okända bolag väljs mer sällan även om priset är bra. Kännedomen sjunker sakta om man slutar annonsera.
- Kampanjer (introduktionspris, reklam och öppningskampanjer) beskrivs i Lojalitet och kampanjer.

### Underhåll
- Hur ofta och noggrant planen ses över.
- **Ger:** bättre skick på planen, färre tekniska fel och förseningar, längre livslängd och lägre risk för olyckor (se Säkerhet och olyckor).
- **Lågt underhåll** sänker kostnaderna direkt men gör att skicket sjunker snabbare, särskilt på gamla plan. Myndigheten gör stickprov och kan **belägga plan med flygförbud** och ge böter om underhållet är för dåligt.

### Personal
- **Löner:** under marknaden, marknadslön eller över. **Utbildning:** låg, normal eller hög. Antalet anställda räknas fram automatiskt efter flottan och linjerna. Du anställer inte person för person.
- **Låga löner** sparar mycket men ger fler som slutar, sämre service, risk för **strejk** (inställda flygningar i dagar eller veckor) och fler misstag.
- **Låg utbildning** ger fler misstag, förseningar och högre risk för olyckor.
- **Höga löner och bra utbildning** ger bättre service, punktlighet och säkerhet och nästan inga strejker.
- Etablerade bolag har ofta dyra gamla avtal. Att sänka lönerna där kan ge strejk.

## Rykte och störningar
Ryktet är vad allmänheten tycker om ditt bolag. Det byggs långsamt och kan rasa fort.

### Vad ryktet ger
- **Högre priser:** ett bolag med högt rykte kan ta betalt mer utan att tappa resenärer, ungefär +10–20 % vid mycket högt rykte. Lågt rykte kräver lägre priser för samma beläggning.
- Högre attraktion på alla linjer och snabbare tillväxt av lojalitet och kännedom.
- Lättare att rekrytera (färre strejker), lite bättre kreditbetyg och högre bolagsvärde.
- Konkurrenter med högt rykte är svårare att slå ut och dyrare att köpa.

### Vad som höjer och sänker det
Ryktet räknas varje månad från några delar som visas var för sig under **Bolaget → Rykte**, med pilar för vad som ändrats och varför:
- **Valuta för pengarna:** pris jämfört med standard (service, komfort, planens ålder). *Höga priser och låg standard sänker ryktet*, låga priser och god standard höjer det.
- **Punktlighet:** förseningar och inställda flygningar.
- **Service:** nivån på service och personal (se Satsningar).
- **Säkerhet:** tillbud, olyckor och flygförbud.
- **Hur störningar hanteras:** besluten nedan.
- **Händelser i omvärlden:** till exempel kraftiga prishöjningar, att man lämnar en ort, eller strejker som drabbar många.

Ryktet rör sig sakta uppåt (månader och år) men kan falla snabbt vid en stor händelse. Det finns ett rykte per världsdel, så en skandal i Asien påverkar Europa mindre.

### Beslut vid störningar
När något går fel får du ett beslut med **tre alternativ** som kostar olika mycket och påverkar ryktet olika. **Orsaken** spelar roll: resenärerna förlåter väder mer än ett tekniskt fel eller en strejk, och från ca 2005 gäller strängare regler för ersättning när felet är bolagets eget (stiliserat).

**Exempel: inställt flyg**
| | Orsak: tekniskt fel eller egen personal | Orsak: storm, snö eller askmoln |
|---|---|---|
| **A. Köp platser hos en konkurrent** samma dag | dyrast, rykte ++ (men konkurrenten får lite lojalitet) | dyrt, rykte + |
| **B. Hotell, mat och ombokning** nästa dag, plus ersättning | dyrt, rykte + | måttligt, rykte + |
| **C. Bara ombokning** (det som krävs) | billigt, rykte −− (och böter efter 2005) | billigt, rykte – |

**Fler exempel:**
- **Lång försening:** A) ersätt med ett reservplan (dyrt, rykte +), B) mat och värdecheck (måttligt, ±0), C) inget (billigt, rykte −).
- **Överbokning:** A) erbjud frivilliga en stor värdecheck (måttligt, ±0), B) placera några i högre klass om det finns plats (billigt, rykte +), C) neka ombordstigning med minsta ersättning (billigt, rykte −).
- **Strejk:** A) ge personalen det de kräver (dyrt på sikt, rykte +, strejken slutar direkt), B) hyr in plan med besättning från ett annat bolag (dyrt nu, ±0), C) ställ in och vänta ut (billigt nu, rykte −−, längre strejk).
- **Tekniskt fel på en plantyp:** A) belägg alla plan av typen med flygförbud för kontroll (dyrt, rykte +), B) kontrollera planen i tur och ordning (måttligt, ±0), C) flyg vidare (billigt, rykte −− om det kommer ut, och högre risk).
- **Allvarlig olycka:** A) öppen information, stöd till anhöriga och egen utredning (dyrt, ryktet faller mindre), B) samarbete med haverikommissionen och det som krävs (måttligt), C) så lite som möjligt (billigt, ryktet faller mycket mer). Texten är saklig och utan detaljer.

Spelet visar kostnad och ungefärlig effekt på ryktet för varje alternativ innan du väljer. Konkurrenterna fattar samma sorts beslut efter sin personlighet.

### Standardval för små störningar
För att framspolning och stora bolag inte ska avbrytas hela tiden väljer du under **Bolaget → Rykte → Störningar** hur små störningar hanteras automatiskt: **Generöst** (A), **Efter reglerna** (B) eller **Billigast** (C), eller **Fråga mig**. Stora händelser (olycka, strejk, flygförbud) frågar alltid. Månadsrapporten visar vad som hänt och vad det kostade.

## Säkerhet och olyckor
Olyckor ska kunna ske, och risken ska bero på dina beslut.

### Risken
- Varje plan har en liten risk per flygning för **tillbud** och en mycket mindre för **allvarlig olycka**.
- Risken beror på:
  - **epok:** flyget var många gånger farligare 1960 än idag, och risken sjunker över tid för alla,
  - **underhåll** (din nivå),
  - **personalens utbildning och löner** (trötthet och misstag),
  - **planets skick och ålder**,
  - **plantypen** (de första generationerna jetplan har högre risk),
  - **flygplatsen och vädret** (vissa platser är svårare, vintermånader).
- Med normal nivå på underhåll och personal ska en allvarlig olycka vara **mycket ovanlig**: kanske en gång på flera decennier för ett stort bolag i 60-talet, nästan aldrig idag. Med minimal nivå blir risken många gånger högre.
- Risken räknas ut för hela månaden per plan med ett frö, så den är slumpad men går att testa.

### Tillbud
- Tekniskt fel, nödlandning, startavbrott eller allvarlig försening.
- **Följder:** inställda flygningar, kostnad för reparation och ersättning till resenärer, en liten minskning av ryktet. Plan kan stå på marken en tid.
- Många tillbud på kort tid är en varningssignal: rapporten säger till ("3 tillbud på 6 månader – underhållet är lågt").

### Allvarlig olycka
- **Följder:**
  - planet går förlorat (försäkringen täcker en del av värdet),
  - kraftigt sänkt rykte och sänkt efterfrågan på bolaget i flera månader, mest i landet där det hände,
  - **haverikommission:** om orsaken var dåligt underhåll eller utbildning får bolaget böter och kan få flygförbud för plantypen tills underhållet höjts,
  - högre försäkringspremie i några år.
- Texten är saklig och kort. Inga detaljer om offer, inga bilder.
- Konkurrenterna kan också råka ut för olyckor, och då påverkas efterfrågan på deras linjer.

### Försäkring
- Alla bolag betalar försäkring. Premien beror på flottans värde, epok och bolagets säkerhetshistorik.

### Inställning
- **Allvarliga olyckor:** på (förval) eller av. Av betyder att bara tillbud finns kvar. Dåligt underhåll ger fortfarande fel, förseningar och flygförbud.

## Händelser
Visas som en ruta.
- **Historiska** (valbara): oljekriserna, avregleringen, öst öppnas, höghastighetståg, kriser som får efterfrågan att rasa tillfälligt. Stiliserade och utan detaljer om verkliga olyckor eller attentat.
- **Slumpade:** strejk, askmoln eller storm som stänger flygplatser, tekniskt fel (oftare på gamla plan), stort evenemang som ökar efterfrågan till en stad, konkurrent i kris.

## Mål och avslut
- **Fritt spel:** spela så länge du vill, som längst till december 2040. Då kommer slutbokslutet.
- **Milstolpar:** första jetplanet, första långlinjen, 10 linjer, 1 miljon passagerare om året, störst i hemlandet, störst i världsdelen, störst i världen.
- **Scenarier** (senare): t.ex. "Starta 1985 och slå ut det nationella bolaget före 1995".
- **Poäng** för topplista lokalt: bolagets värde vid ett valt slutår (senast 2040).

## Grafik och stil
Spelet ska vara snyggt och kännas levande, inte bara siffror.

### Stil
- **Tecknad stil inspirerad av anime i allmänhet:** klara färger, mjuka toningar i himlen, tydliga konturer och cel-skuggning (plana skuggytor). Egen stil, ingen kopia av en viss ateljé, film, serie eller person.
- **Allt ritas i koden** som SVG (och canvas där det behövs för prestanda). Inga bildfiler, inga bibliotek, inget hämtat. Det gör att allt fungerar offline och anpassar sig till skärmen.
- **Inga figurer:** inga personer eller rollfigurer (se Eget spel, ingen kopia). Miljön är städer, himmel, flygplatser och plan.
- Ett realistiskt mål är en tecknad, illustrativ stil med enkla former och fina färger. Detaljerade handritade bilder går inte att få fram utan bildfiler.

### Utsikten över flygplatsen

**Sedan 0.2.40 ("Sommardag"):** utsikt från en takterrass med glasräcke och stjärtfenan på planet vid gaten i spelarens färg; bortom banan hangar, torn, terminal med plan vid bryggorna, frakthall och parkeringshus på stora flygplatser, och staden vid havet eller slätten. Inget stort moln mitt på himlen. Mörkt tema visar samma bild som natt (måne, stjärnor, upplysta fönster, banljus). Punkterna nedan gäller fortfarande där de passar (trafik, plantyper, stad, stillbild).

**Sedan 0.2.8:** mangastil med tunn bläckkontur, och flygplatsen speglar spelet:
- **Banor** efter storlek: stora flygplatser (storlek 3–4) har två parallella banor med terminalen emellan, små en.
- **Trafik** efter hur många linjer som går från flygplatsen (alla bolag): stora flygplatser har fulla gater, en fjärrplats med buss, ett plan som taxar, ett som landar och två som lyfter; små har ett plan vid gaten med trappa och ett som landar.
- **Planen** är de typer som faktiskt flyger dit i spelet (annars typer som fanns det året och klarar banan): propellerplan, regionalplan, smalkroppsplan, bredkroppsplan och jumbo med puckel. Färgerna är bolagens som flyger där.
- **Stillbild** (sedan 0.2.38, användaren: statisk men snyggare, sparar batteri): ett ögonblick på flygplatsen, inget rör sig. Mjukt ljus runt solen eller månen, dis vid horisonten, moln i två lager och ett plan på marschhöjd med kondensstrimmor.
- **Staden** i bakgrunden efter folkmängd det året och avstånd till flygplatsen; skyskrapor växer med åren (lägre i Europa). Inga berg.
- Detaljer: torn med glashytt, glasfasad, bryggor, hangar, banljus och vindstrut, skuggor under planen, fönster som lyser på natten.

**Omgång 0.2.78 (2026-12-22).** Råd som redan blivit gjorda eller inte längre går (t.ex. administrationen satte in det lediga planet samma månad) tas bort innan rapporten visas. Automatiken kraschar inte längre för ett bolag utan chefslista (hittat i en automatisk genomspelning). Prestanda: index över linjer per stadspar räknas en gång per bolag och månad, serier (`lerpSeries`) och nav (`hubsOf`) sparas, turer per plan räknas en gång per linje – ungefär 40 % snabbare månad på ett stort bolag. Manual på svenska och engelska (`docs/MANUAL.md`, `docs/MANUAL.en.md`) som Hjälp under Inställningar, byggd med `node tools/build-help.mjs` till `help.js`. Säkerhetsgranskning: minoritetspost och senaste motbud läses bara in för bolag som inte redan är ägda eller nedlagda.

**Omgång 0.2.79 (2026-12-22).** Från propeller till jet: ersättaren för ett kolvmotorplan är alltid nyare (jet om linjen klarar det), och ett turbopropplan ersätts med ett jetplan (smalkropp eller regionaljet) när linjen är över 600 km eller har minst 85 % beläggning och banorna räcker. Storleken väljs efter resenärerna per tur, minst lika många platser som förut (`jetUpgrade` i `sim.js`). Gäller dina ersättningar och hubbchefernas automatiska ersättning. 0.2.80: Ersätt plan (flera på en gång) föreslår först den ersättare som flest av de markerade planen skulle få en och en.

**0.2.81 (2026-12-22).** Buggrättning: turtätheten (`bestFreq`) räknade med att fler turer bara gav lite fler resenärer (upphöjt till 0,6). När marknaden är långt ifrån mättad växer resenärerna i takt med turerna; nu väger uträkningen in hur stor del av efterfrågan som inte flyger (exponent 0,6–1). Förut kunde en linje med flera plan och vinst på varje tur stanna på en tur.

**0.2.82 (2026-12-22): Styrelsen och vd:n.** Spelaren är styrelsen. Den administrativa chefen heter nu vd och administrationens nivå huvudkontor. Personal → Styrelsen: vd och huvudkontor, bolagets strategi med knapparna Cheferna sköter allt / Jag sköter allt (satsningar och strategi ändras inte), och styrelsens beslut i fällbara grupper (Flottan, Linjer, Ekonomi, Chefer och rapport, Chefernas mandat) med hur många som sköts av cheferna. Texten under ett val visas bara när cheferna sköter det. Styrelsens planval (`me.fp`): planstorlek liten/medel/stor och standardplan per distans (kort under 1 500 km, medel till 4 000, lång över). Gäller hubbchefernas nya linjer (också med lediga plan), fler plan till fulla linjer (bland dem som går med vinst) och ersättare (också hubbchefernas automatiska). Klarar typen inte linjen tas närmaste storlek eller närmast i platser; slutar standardplanet tillverkas tas efterföljaren (`prefTypes`, `stdTypeNow`).

**0.2.83 (2026-12-22): enklare gränssnitt.** Linjevyn: planen och "ett plan till" först, sedan vem som sköter linjen; pris och turer fällda när en linjechef sköter linjen; säsong och kampanj samt bolag på sträckan fällda (`sfold()` i `ui.js`, fällbar del i ett lager). Karta: "Utforska nya linjer" först, dina linjer härifrån hopfällda. Hubbchefer: navens order syns bara när navet är utfällt, sammanfattningen av alla hubbchefer överst. Flotta: mindre Ersätt-knapp per typ. Råden heter "Råd från cheferna". Ungefär hälften så långa sidor.

**0.2.84 (2026-12-22): buggrättningar och ägarandelar.** Stängda flygplatser (t.ex. Atatürk 2019): linjer, nav och hemmabas flyttar till stadens största öppna flygplats (`movedAirports()` i `sim.js`, händelse `apmove`); förut låg linjen kvar med plan som aldrig flög. En klass utan pris säljs från ekonomipriset × klassens faktor, aldrig gratis. Linjechefen höjer priset mot referenspriset × strategin på en linje utan konkurrenter som går med förlust. Bolaget → Ägarandelar: dotterbolag och poster med värde. Linjer → Markera flera: markera linjer (alla, förlustlinjer, en och en) och lägg ned dem på en gång efter bekräftelse (`S.rsel`). Spill-rundan i fördelningen delar inte längre med noll när alla med lediga platser har andelen 0 (gav kassan NaN). Engelska stadsnamn (`CITY_EN` i `ui.js`), sökningen hittar båda.

**0.2.85 (2026-12-22): Styrelsens huvudval och buggrättningar.** "Cheferna sköter allt / Jag sköter allt" är ett val som visar läget (Blandat när man ändrat var för sig); Jag sköter allt gör också chefernas ändringar av turer och pris till förslag (`P.ask`). Flyttar hemmabasen (stängd flygplats) följer vd:n och hemmanavets hubbchef med. Engelska för "N turer/vecka" i förslagen på nya linjer.

**0.2.86 (2026-12-22): renovera före ersätt.** Med "Hubbcheferna ersätter" slitna plan renoveras ett plan under 20 år som får renoveras (`refitOk`) i stället för att ersättas, om kassan räcker med reserven kvar (händelse `refit` med `worn`). Äldre eller redan renoverade plan ersätts som förut.
