# Handoff (2026-12-19, efter 0.2.24)

Läs `CLAUDE.md` och `docs/PLAN.md` först. Testskripten (Playwright och scenariotest) låg i sessionens scratchpad och försvinner vid clear; de beskrivs nedan så att de kan skrivas om.

## Gjort i 0.2.21
- **Administrativa chefen:**
  - Order om hubbcheferna: "Se över hubbcheferna och flottan nu" (`admOrder`).
  - "Administrationen sköter dem" (`al.admLead`): byter ut svaga hubbchefer och höjer lönen för bra. Händelse `admswap`. Den nya chefen ärver ah, lead, hs och ask.
  - Anställ hubbchefer automatiskt (`al.autoHub`).
  - Ordern visas på adm-kortet och under Personal → Administration (`admOrders()` i `views/staff.js`). Adm-kortet visar inte längre "Ändringar på linjerna".
- **Hubbchefen föreslår nya linjer:**
  - Knappen "Föreslå nya linjer" (`hideas`) öppnar arket `ideas` i `views/people.js`.
  - `routeIdeas()` i `sim.js` ger tre förslag: resmål, plantyp × antal, turer, pris, kalkyl, leverans och linjechef. Kandidaten tas fram med `candidates(..., 'line', 'A>B')`.
  - En svag chef räknar fel oftare och väljer sämre.
  - Betalning: Leasa, Låna eller Kontant. Linjechef: "Anställ hubbchefens förslag" eller "Ingen än".
  - Är knappen avstängd står orsaken under den (kassa, eller kreditbetyg CCC).
  - `launchIdea()` köper eller leasar planen, öppnar linjen, anställer linjechefen och sparar kalkylen i `r.fc` (routeRow index 19, validerad i `vRoute`).
  - Ett halvår efter leveransen rapporterar hubbchefen utfallet (händelse `idearep`). Självförtroendet ändras med ±6.
- **Turtäthet efter vinst:** `bestFreq(g, al, r, w)` maximerar vinst + w·intäkt, med en enkel efterfrågemodell där andelen växer med turtätheten (^0,6). `FREQ_W`: vinst 0,03, balans 0,12, aggressiv 0,35.
  - Förut skar Balans och Vinst ned turer mot ett beläggningsmål och tjänade minst.
  - Vinst höjer inte priset mer än 10 % över konkurrenternas snitt.
- **Bolaget → beslutsloggen:** chefsbesluten har fått namn, och bokstaven A/B/C visas inte längre.

## Testat
- test-all --ui grönt, enhetstester 37 ok, `security.mjs` utan fel. Nya tester: adm-order och admLead, hubbchefens linjeförslag och uppföljning.
- Scenariotest i sim av alla chefsinställningar. Allt var OK utom strategin, som är åtgärdad ovan. Testat:
  - strategi
  - pris mot konkurrenterna ±15 %
  - frågar först och godkänn
  - alla frågar först
  - manuella linjer lämnas orörda
  - se över linjen och linjerna
  - anställ
  - fördela (högst 3 linjer var)
  - strategi för alla linjer
  - extra linjer sköts
  - belastning ger sjukskrivning, avlastning och uppsägning
  - ah och lead
  - aord och autoHub
  - befordra och flytta ner
  - alla beslut A/B/C + validate
- Playwright (ljust, sv): alla reglage för adm- och hubbchefer sparas rätt. Nya linjer-arket ritas, och betalningsvalen fungerar.

## Inte klart / nästa
1. Klart i 0.2.22: ditt bolag får inte CCC under det första året. `rating()` bedömer då bara kassa och tillgångar mot skulden; gäller inte AI-bolag. "Öppna linjen" är testat i webbläsaren (ljust och mörkt): leasing går, linjen öppnas med 2 leasade plan och en linjechef.
3. Testskriptet kraschade på linjechefens kort ("reading 'cr'"), troligen i skriptet. Kontrollera att `seg_scomp` och `sstrat` tål att linjen saknas.
4. **Cheferna lönar sig lite:** vinst år 3 var 59 mn utan chefer och 62 mn med. Överväg en starkare effekt.
5. Kandidatnamn kan bli kända personer ("Michael Jackson"). Lägg en blocklista i `pickName`.
6. Balansagenten arbetade i en scratchpad-kopia som försvinner vid clear. Kör om den om det behövs: AI-marginalen ligger på 10–20 % mot målet 3–8 %, och boten går i konkurs 1989 vid start 1960 (seed 1).
7. Resten av PLAN 3e: flytta plan mellan linjer, linjechefen begär plan, misstag och granskning. Sedan steg 2 (balans) och steg 4 (manual sv + en med alla chefsfunktioner).

## Klart i 0.2.26–0.2.29: plan på begäran, enklare chefer
- **Chefen ber om ett plan till** (`more`, i `allocAdvice()` när inget ledigt plan passar): ja beställer med `orderMore()`, samma typ, inredning och betalning som linjens plan. Har linjen flera typer väljer du typ direkt i rådet. Planet bär `p.for` och sätts in med fler turer när det kommer (händelse `added`). Nej (`dismissAdvice`) sätter `r.nm`, och chefen frågar inte om planen igen på ett halvår.
- **Flotta:** knappen "Lediga plan (N)" överst visar bara lediga plan.
- **Hubbchefens nya linjer** kan använda lediga plan (`x.use`). De flyger direkt utan kostnad; `launchIdea` kontrollerar att de fortfarande är lediga ('busy').
- **Hubbchefen styr inte linjer:** `hubWatch` är borttagen. Linjer utan linjechef sköter du. Valet "Jag behåller linjen" (`r.manual`) hindrar att hubbchefen tillsätter en linjechef.
- **Nedskärning:** "Säg upp hälften av linjecheferna" (`cutPlan`/`cutLines`). De svagaste sägs upp mot tre månadslöner, och deras linjer fördelas på de som är kvar, högst sex var. `h.sp` gör att hubbchefen sedan fördelar fler per chef i stället för att anställa tillbaka. Belastningen märks redan: fler linjer ger sämre styrning, lägre humör och fler sjukskrivningar.
- **Förenklat (användaren):**
  - Borttaget: beröm, varning, flytta upp/ner, locka konkurrenters chefer, priset mot konkurrenterna och "se över linjen" på chefskortet, bekvämlighet (`comfortOf` ger 0), hårdhet och varningar i tillsynen.
  - Inga fler beslut om lönerevision (lönerna räknas upp av sig själva i december), lockbud, avlastning, klagomål eller chefsfrågor.
  - Chefer slutar bara av pengar eller pension. En bra chef under 90 % av marknadslönen kan lockas bort (händelse `poached`). Pension sker vid `retireAge` (63–67, i december, händelse `retire`). Sköter administrationen eller hubbchefen anställningarna tillsätts en efterträdare direkt med samma order (`succ`).
  - Startsträckan beror på erfarenheten: `rampMonths` = 3 mån vid kompetens 5, 8 vid 3 och 13 vid 1.
  - Tillsynen höjer bara lönen för bra chefer under marknadslön.
- **Toasten** läggs i den översta öppna dialogen (`toast()` i ui.js och `fill()` i app.js), så den syns ovanpå ark.
- **Testat:** enhetstester 46 ok, test-all grönt, Playwright (`chefs.js`, `swap.js` i scratchpad): alla chefsreglage, nya linjer, nedskärning, linjer till och från chef, sparka, byt in och lediga plan; ljust och mörkt, inga JS-fel.

## Klart i 0.2.25: flottchefen borttagen, ersättare och lediga plan
Användaren ville inte ha flottchefen (0.2.23–0.2.24). Den är borttagen; äldre sparningar läses in utan den (`role: 'fleet'` och `al.fl` faller bort i `validate()`, `p.lock` likaså).
- **Ersättare:** under Flotta → ett plan → Ersättare. Typen är alltid motsvarande plan som säljs nu (`replacementType()`: `successor()` om den klarar linjen, annars närmast i platser). Du väljer bara lån, leasing eller kontant (`orderReplacement()`).
- **Leverans:** `fleetDeliver()` sätter in det nya planet på linjen där det gamla flyger och gör det gamla ledigt. Det säljs inte. Händelsen `replaced` säger i rapporten att planet står ledigt, så att du kan sälja det eller öppna en ny linje (t.ex. lågpris).
- **Cheferna rör inte planen:** inga råd om att ersätta, köpa eller skaffa reservplan (renew/grow/spare borttagna). Linjecheferna byter inte längre inredning. Hubbchefens förslag på nya linjer (med plan) finns kvar, eftersom du godkänner dem själv.
- **Chefen ber om ett ledigt plan:** rådet `alloc` (`allocAdvice()`) när en linje är full (minst 90 %), lönsam, på max turer och ett ledigt plan klarar sträckan. Det kommer från linjechefen, eller hubbchefen om linjen saknar linjechef. Ja ger `allocPlane()`: planet sätts in och turerna ökas.
- **Byt in lediga plan** (0.2.26, knapp överst under Flotta när det finns något att byta): `swapPlan()`/`doSwaps()`. Varje ledigt plan, nyast först, tar över linjen från det äldsta planet i samma storleksklass som är äldre och vars sträcka det klarar. Det gamla säljs direkt (leasade lämnas tillbaka, lånet löses). Ett ark visar vad som byts och vad kassan får innan du bekräftar.
- **Flotta sorteras** på Typ, Skick (sämst först) eller Ålder (äldst först). Plan som är minst 22 år eller har skick under 60 % markeras.
- **Balansfyndet från 0.2.24 gäller fortfarande:** gamla plan är för billiga att flyga.

## Klart i 0.2.23: flottchef och hubbchefens tillsyn
- **Flottchef** (`role: 'fleet'`, `fleetMonth()` i sim.js, inställningar i `al.fl`):
  - Betalning: leasing, lån eller kontant.
  - Ersätt vid 18, 22 eller 26 år.
  - Kassareserv i månader.
  - "Sköter flottan" eller "Frågar först".
- **Vad flottchefen gör:**
  - Beställer ersättare och fler plan till fulla linjer.
  - Sätter in reservplan och säljer överflödiga.
  - Köper ut leasade plan eller ersätter dem.
  - En sämre chef väljer ibland fel typ eller hinner inte.
- **Beställda plan** bär `p.for` (linjen) och `p.rep` (planet de ersätter). `fleetDeliver()` byter in dem och säljer det gamla varje månad, även utan flottchef. Rådet "Ett plan behöver ersättas" beställer därför direkt när du säger ja.
- **Lås ett plan** (`p.lock`) i planets ark under Flotta.
- **Hubbchefen:**
  - Varnar svaga linjechefer och ersätter dem efter `h.wl` varningar (högst en varning per halvår, `p.lw`).
  - Fördelar linjer utan linjechef automatiskt, högst `h.sp` linjer per chef.
- **Testat:** enhetstester 41 ok, Playwright ljust och mörkt (alla reglage sparas, inga JS-fel), test-all grönt.
- **Inte testat:** att flottchefen sköter flottan rimligt över många år. Kör en lång simulering med flottchef och kontrollera kassa och antal plan.


## Klart i 0.2.24: färre chefsinställningar, hårdhet, flottchefen räknar
- **Hubbchefen:** en växel, "Linjecheferna: Hubbchefen sköter dem / Jag sköter dem" (`h.ah` och `h.lead` tillsammans). Ersätter Anställ automatiskt, Styr dem, Ersätt efter N varningar och Fördela automatiskt.
  - Med "sköter dem": anställer, fördelar (högst 3 per chef), väljer strategi och har tillsyn. Hårdheten väljs med `h.hd`: m = mild (3 varningar), n = normal (2), h = hård (1, tätare).
  - Med "Jag sköter dem": knapparna Anställ linjechefer, Fördela och Strategi för alla.
- **Administrationen:** "Administrationen sköter dem / Jag sköter dem" (`al.autoHub`) och hårdheten `al.admHd`. `admLead` är borttagen; äldre sparningar blir `autoHub`.
- **Tillsynen:** `overseeAll()` i staffMonth. Svaga, bekväma eller missnöjda får en varning (som bryter bekvämligheten) och ersätts efter N varningar. Bra chefer under marknadslön får höjd lön. Händelser: hubwarn, hubswap, admwarn, admswap.
- Den egna växeln "Ändringar på linjerna" per chef är borttagen. Kvar finns bara den gemensamma (Administration → Ändringar på linjerna).
- **Flottchefen räknar nu:**
  - Ett nytt plan till en full linje bara om kalkylen (`routeEstimate`) med fler turer, minus leasingen, ger plus. Linjen måste också ha mer än 15 % marginal.
  - Bolaget måste ha gått med vinst det senaste året.
  - Ersättare beställs bara på lönsamma linjer.
  - Unga leasade plan köps ut i stället för att ersättas. På olönsamma linjer lämnas leasade plan tillbaka.
- **Kreditbetyg:** ditt bolag med mer i kassan än skulder får minst A (gäller inte AI-bolag).
- **Lång simulering** (10 linjer från 1990, allt på autopilot, scratchpad `long.mjs`):
  - London 30 år: med chefer kassa 1 445 mn och vinst +21 mn år 2020 (utan chefer 854 mn och −26 mn). Snittåldern på planen 10 år mot 48.
  - Paris 25 år: med chefer något sämre (kassa 370 mn mot 476 mn).
  - Tid per månad 83–109 ms.
- **Balansfynd att åtgärda:** gamla plan är för billiga att flyga. Plan som är 61 år flyger med vinst, så förnyelse lönar sig för lite. Höj underhåll och bränsle med åldern i `costPerTrip`, och/eller pensionera plan när skicket är för dåligt.

## Balansagentens ogranskade ändring
Agenten stoppades av användningsgränsen. Dess diff ligger i `docs/balance-agent-ogranskad.patch` (sim.js och tools/balance.mjs: leasing och ett lönsamhetskrav när boten bygger ut). Den är **inte granskad och inte testad**. Läs den, kör `tools/balance.mjs` före och efter, och ta bara med det som håller. Radera sedan filen.

## 0.2.30 (2026-12-19)
- Linjechefens belastning är arbete, inte antal linjer (`routeWork`/`lineWork`/`lineReach` i `sim.js`): linje utan konkurrens 0,3, med konkurrens 1–1,5. Över 2 hinner hen bara en del av linjerna varje månad (`lineReach`), humöret sjunker och sjukskrivning blir möjlig. Kvaliteten sänks inte längre per extra linje. Hubbchefens fördelning och nedskärning går efter belastning.
- Pension sprids över året (`retireMonth`), så att gamla sparfiler med äldre chefer inte tappar alla samma december. Kortet visar pensionsmånad.
- Kvarvarande texter om beröm/varning/bekväm borttagna.

## 0.2.31 (2026-12-19)
- **Flotta:** en rad per plantyp (antal, ålder och skick som intervall, slitna/lediga/på väg); tryck för att se planen (`S.fleetOpen`).
- **Köp nytt plan:** "Kan ersätta N äldre plan" per typ (`replaceable()`: plan på linje, ≥15 år, skick < 70 % eller typen tillverkas inte, och typen är deras ersättare). I formuläret: Ersätt och sälj (förval) / Ersätt, behåll / Bara köpa (`orderReplacements()`, flaggan `rs` = planRow[16]).
- **Dotterbolag:** vd (`al.ceo`, `subCandidates`/`hireSubCeo`, `subSkill` styr AI-skickligheten med startsträcka) och driftsätt `al.sm` Växa/Balans/Ta ut vinst (`SUB_MODES`: utdelning, utbyggnad, nedläggning). Kortet öppnas direkt efter köp som dotterbolag. Vd:n går i pension (nyhet `subceo`).
- **Balans:** underhåll stiger snabbt efter 25 år (`ageF` + 0,012·(ålder−25)²) och bränslet 0,4 %/år efter 10 år. AI-marginalen 1980–2000 hamnar på 3–8 % (förut 8–13 %). Nya bolag startar mer sällan när branschens marginal är under 3 %, men antalet når ändå ~90 runt 2010 och marginalen ~2 % (rimligt för flygbranschen).
- **Balansboten** (`tools/balance.mjs`) går i konkurs i alla 12 spel – den bygger ut utan lönsamhetskrav och anställer inga chefer. Se den ogranskade patchen. Lång körning med hubbchef + linjechefer (long4.mjs i scratchpad): vinst 85 mn mot 43 mn utan chefer – cheferna lönar sig när de sköter linjerna.

## 0.2.32 (2026-12-19) – polering och förenkling
- Tunnare, jämna ramar: `--frame`/`--frame-btn` i `styles.css` i stället för den tjocka, förskjutna konturen (kort, knappar, flikrad, spelrad).
- Personal → Administration: utan lång förklaring, utan hubbchefslista (finns under Hubbchefer), utan Flottan-kortet, Råd bara när det finns råd. Kostnadsnivåer (`invCosts`) som en rad.
- Linjen: bara ekonomi syns, övriga klasser under en knapp (`S.sheet.cls`). Kortare rad om konkurrenterna.
- Planet: Ersättare bara för gamla/slitna/utgångna plan eller när en är beställd.
- Rapporten: kostnaderna som en summa med Visa kostnaderna (`S.repCost`).
- Inställningar: Valuta och Alla mina appar hopfällda. Kartans "Möjliga mål" krockade med CSS-klassen `.cand`.

## 0.2.33 (2026-12-19) – direktleverans, ersätt plan, en månad i taget, svårighetsnivåer
- **Ingen leveranstid** (användaren): `deliveryMonths()` ger 0, så köpta och leasade plan flyger direkt. Ersättare (`orderReplacement`, `orderMore`) levereras på en gång via `fleetDeliver()`. Händelsen `delivery` och inställningen "Plan som levereras" är borttagna. Gamla sparfiler med plan på väg (`del > g.m`) levereras som förut.
- **Ersätt plan** (Flotta): knappen Ersätt överst och "Ersätt"/"Ersätt slitna (N)" på varje plantyp öppnar `mrep`. Där markerar man valfria plan (oavsett skick) med snabbval: gamla och slitna, alla av en storlek (t.ex. alla jumbo), eller avmarkera. Ersättaren väljs bland `commonTypes()`, typer som klarar **alla** de markerade linjerna, närmast i platser först. Sälj/behåll och betalning väljs, och `replaceMany()` köper alla på en gång.
- **En månad i taget** (användaren): spelraden har bara **Nästa månad**. Valet 1–3 mån och inställningarna för vad som stoppar framspolningen är borttagna. `S.set.ff` och `g.stop` finns kvar i sparformatet men används inte.
- **Svårighetsnivåer:** spelarens kostnader `DIFF_COST` lätt 0,85 / normal 0,97 / svår 1,06 / expert 1,15. AI:ns skicklighet `DIFF_SKILL` 0,4 / 0,75 / 0,95 / 1,05.
- **Balansboten** väljer nu linjer efter `routeEstimate` och turer efter `bestFreq`. Den bygger bara ut med vinst, kassabuffert och måttlig skuld. bal8 (12 spel 1960–2040):
  - Högsta bolagsvärdet i snitt: lätt 200, normal 145, svår 105, expert 93 mn.
  - Ordningen stämmer nu, men boten går fortfarande i konkurs i 11 av 12 spel, oftast 1990–2020. Den anställer inga chefer och har ingen plan när marginalen sjunker.
  - Nästa steg: låt boten anställa chefer och lägga ned förlustlinjer, eller spela igenom själv.

## 0.2.34 (2026-12-19) – antal linjechefer
- Personal → hubbchefen: **reglage för antal linjechefer** (1 till navets antal linjer) i stället för "Säg upp hälften", "Anställ linjechefer" och "Fördela linjer".
  - Reglaget visar vad antalet ger: belastning per chef, hur stor andel av linjerna de hinner med varje månad, vederlag, sparad lön eller ny lön.
  - Verkställ (`setLineChiefs()`): sänkt antal säger upp de svagaste (en svag hubbchef tar ibland fel person); höjt antal anställer nya till de största linjerna. Sedan fördelas alla navets linjer om, tyngst först till chefen med minst att göra.
  - Målet sparas som `h.lc`. När hubbchefen sköter linjecheferna anställer hen inte över målet, och linjerna fördelas på de chefer som finns.
- Svar på frågan: färre chefer betyder att var och en får fler linjer. Över 2 i belastning hinner de bara en del av linjerna varje månad (`lineReach`). Hälften så många chefer på linjer med konkurrens hinner alltså ungefär hälften så mycket.

## 0.2.35 (2026-12-19) – konkurrera, stanna eller skifta
- **Linjechefernas arbete följer säsongen:** `routeWork` ger en pausad linje 0,05 och en linje i lågsäsong (under 85 % av årssnittet) 60 %. Cheferna hinner då mer på de andra linjerna.
- **Hubbchefen föreslår skiften** (`shiftIdea`, råd av slaget `shift`, `doShift`). Varje förslag har tre val: **Konkurrera** (priset −8 %, linjechefen blir aggressiv), **Stanna** (avfärda) och **Skifta**. Hubbchefen rekommenderar Konkurrera när linjens främsta orsak är pris, kännedom, rykte eller service, annars Skifta.
  1. **Flytta ett plan:** från en halvtom linje (under 75 %, minst två plan) till en full linje (95 %, max turer, vinst).
  2. **Lågsäsong:** en pausad säsongslinje, eller en linje i lågsäsong under 80 %, lånar ut ett plan (`c: 'season'`).
  3. **Säsong igen:** en full linje i högsäsong (eller en säsongslinje) får tillbaka ett plan från linjen med lägst beläggning, helst av samma typ som den flyger (`c: 'peak'`).
  4. **Lägga om en förlustlinje:** stänga linjen och öppna den bästa nya linjen från navet med samma plan. Linjechefen följer med (`b`, `f`, `pr` = hubbchefens kalkyl; en sämre hubbchef räknar fel).
- **Hubbchefen sköter linjecheferna** (`h.ah`): hen gör sin rekommendation själv varannan månad och rapporterar (`hubshift`).
- **Ersätt plan:** planen är grupperade per typ (tryck markerar hela typen, pilen visar planen), snabbvalen har jämn stil och listan med ersättare visar de 3 bästa.

## 0.2.36 (2026-12-19) – snabbtest av skiften
- **Snabbtest:** 3 frön × 48 månader, med "jag godkänner" och "hubbchefen sköter". Inga fel, och sparfilen validerades varje månad.
- **Bugg som hittades:** plan pendlade mellan linjer (Milano → Stockholm → Milano samma år).
- **Rättning:**
  - Ett plan flyttas bara om källan beräknas ligga under 85 % efteråt och den fulla linjen över 60 %.
  - Källan ber inte om planet tillbaka på sex månader (`r.nm`), och en linje med `nm` får inga plan via skiften.
- **Efter rättningen:** 0–2 flyttar per 4 år och frö, ingen pendling. "Lägga om" och "Säsong igen" dök inte upp av sig själva i snabbtestet (kräver förlust i 3+ månader eller säsongslinjer); de är täckta av enhetstestet.

## 0.2.50 (2026-12-20) – byten inom bolaget, bytesservice, bonusprogram för byten
- Byten (användaren: "kunderna borde få fördel av att flyga New York–London–Tokyo om jag har rutterna"): `transfers(g, live, y, offers)` räknar nu alla bolag tillsammans. Byte på varje flygplats där bolaget har minst två linjer (nav ger full faktor, annan flygplats 60 %), omväg högst `XFER_DETOUR` 1,6 (andel `1 − 1,4·(omväg)`). Bolag som erbjuder samma stadspar delar på `0,2·min(Σatt, 1,6)` av efterfrågan efter attraktivitet, så ett ensamt bolag får samma som förut.
- Bytesservice (`connPolicy`, sparas `al.cw`/`al.cb`): vänta ×1,15, omboka ×1,1, kostnad 3 resp. 2 USD (2020) per bytesresenär och sträcka-par, bokförs som avgifter. Datorbolag: ombokar om minst 20 plan från 1985, väntar om klassiskt och minst 30 plan. Val under Bolaget → Nav → Anslutningar.
- Bonusprogram (användaren): bytesresans attraktivitet × (1 + 0,25·nivå·min(1, linjer/25)).
- Test: tre slumpkänsliga test gjordes stabila (hubbchefen välbetald så att hen inte lockas bort, 60 månader för lönehöjningen, dotterbolagets utdelning mäts som ägarens intäkt i stället för dotterbolagets kassa). Nytt test för byten.
- Balans 12 spel 1960–2040 (före/efter): branschens marginal 1980 5,4/5,4 %, 1990 9,2/8,5 %, 2000 5,7/5,1 %; AI-bolag 2000 71/70. Testboten klarade sig till 2040 i 1 av 12 (förut 0).
- Testbänk 500 linjer m12: andel ≥75 % 66 % (förut 62 %), ca 263 ms/mån med balanskörning samtidigt (förut 236).
- Kvar: testboten går fortfarande i konkurs i balansspelen (efterfrågekrisen 2020, PROPENSITY 0,5, och tunna marginaler/skuld tidigare); linjechefernas motdrag mot stora nätverksbolag (användaren 2026-12-20: kampanjer, pris, kvalitet när ett större bolags anslutningar tar resenärer) är inte byggt.

## 0.2.49 (2026-12-20) – administrationen föreslår nya nav
- Nytt förslag `hub` (användaren): en gång i kvartalet, när bolaget har minst tio linjer per nav, ser administrationen över flygplatser (storlek ≥ 3, tillåtna enligt `hubBlock`, inte i en stad där bolaget redan har nav) och föreslår den med bäst kalkyl: de tre bästa nya linjerna därifrån med leasade plan minus navets kostnad per månad (`hubIdea`). Kortet visar underlag, möjliga linjer, kostnad att öppna och per månad, kassa och kalkyl; Gör det öppnar navet. Räknas mot mandatets gräns.

## 0.2.48 (2026-12-20) – sälja, lojalitet med prisband, mandat, chefernas roller, större plan
- Sälja (användaren): ett plan föreslås säljas när varken en befintlig linje (full, lönsam, inga fler turer) eller en ny linje från något nav lönar sig – lediga plan efter en månad, och ett plan på en halvtom linje (`shiftIdea` → `sell` med `r`). Planen köps och säljs av administrationen när det finns en administrativ chef.
- Lojalitet med prisband (användaren): lojala resenärer ser vårt pris som konkurrenternas snitt så länge det ligger inom ±15 % (affär) / ±5 % (fritid); bonusprogram +2,5 pe per nivå, sämre service än bästa konkurrenten −5 pe per steg; utanför bandet försvinner effekten över 10 pe (`allocate`). Balans 12 spel 1960–2040 före/efter: branschens marginal 1980 5,8/5,4 %, 2000 5,5/5,7 %, AI-bolag 45/47 och 72/71. Testboten går i konkurs i alla 12 spel både före och efter (känt, task "balans och genomspelning"), i snitt 2006 före och 2013 efter.
- Mandat (`p.md`, `me.lim`, `CHIEF_LIM`): hubbchef och administrativ chef kan få "Gör själv": deras förslag (och linjechefernas via hubbchefen) genomförs direkt inom bolagets gräns per månad (kampanjer, nya plan, lönehöjningar räknas). Anställa/byta chefer, bonusprogram och bränslesäkring frågar alltid. Rapporten: "Cheferna genomförde N förslag själva …". Kort under Personal → Administration → Chefernas mandat.
- Roller: reklam (per land) föreslås av hubbchefen, en per land; linjechefen föreslår priskampanjer. Hubbchefen som sköter navet styr också upp till tio linjer utan linjechef i månaden (`manage`). Administrationen samordnar mellan nav (`crossHubAdvice`: plan från halvtom linje i ett nav till full linje i ett annat). Mätvärden per chef (`chiefKpi`: linjer, beläggning, andel ≥75 %, resultat) på chefens kort; en etablerad chef vars linjer går med förlust och mest under 75 % räknas som svag.
- Planstorlek (användaren): hubbchefens förslag jämför nu flera typer (`typeShortlist`, två billigaste per plats i varje storleksklass) och väljer största vinst efter kapitalkostnad. London 2005: förut 2 × 68 platser, 355 000/mån; nu 1 × 150 platser, 956 000/mån. En sämre chef jämför färre typer.
- Testbänk 500 linjer: andel ≥75 % m12 62 %, m24 85 %, m36 90 %, ca 180 ms/mån.

## 0.2.47 (2026-12-20) – runda 3: prestanda, sälja plan, rättvis fördelning av förslag
- Prestanda: `marketInfo` gick igenom alla bolags linjer vid varje anrop; nu ett index per stadspar (`pairIndex`, uppdateras stegvis i `addRoute`/`closeRoute`/`detachPlane`, byggs om vid månadsbyte, konkurs och uppköp). `shiftIdea` och `routeCandidates` slår upp planen/linjerna en gång. 500 linjer: 419 → ca 235 ms/månad (Node), samma resultat.
- Nytt förslag `sell` (användaren): ett plan som stått still i tre månader (`p.idle`, sparas redan) och inte ger någon lönsam ny linje från något nav föreslås säljas av hubbchefen; ett gammalt plan kan ha blivit olönsamt av bränsle och service per resenär. `use` provar nu varje ledigt plan på alla nav.
- Förslagen per månad fördelas i tur och ordning mellan slagen, först de viktiga (vikt 3: plan, linjer, förlust), sedan resten, så att inget slag tränger undan de andra (1000 linjer: lediga plan 93 → 5).
- Rättat: `stratAdvice` kraschade när en linje saknade statistik för månaden (från 0.2.45).

## 0.2.46 (2026-12-20) – cheferna klarar 500 linjer, kampanjer, lediga plan
- Optimering runda 1–2 med testbänk (500 linjer, 5 nav, "ja" till alla förslag, 36 månader). Före: andel linjer med minst 75 % beläggning m12 44 %, m24 70 %, m36 82 %; lediga plan återanvändes aldrig. Efter: m12 60 %, m18 75 %, m24 82 %, m36 88 % (snitt 89 %), alla linjer har linjechef efter 12 månader (förr 24).
- Hubbchefen anställer upp till fem linjechefer i månaden (en till per tolv linjer utan chef), i stället för en.
- Fler förslag i ett stort bolag: 2–3 + en per 40 linjer i månaden (högst 10 extra), listan rymmer 6 + en per 25 linjer (högst 24, även i `store.js`). Varje slag får först plats med sitt viktigaste förslag, så att "beställ plan" inte tränger undan resten. Flera linjer kan få ledigt plan eller beställa plan samma månad.
- Nytt förslag `use`: hubbchefen sätter ett ledigt plan på en ny linje från navet (planet ska klara sträckan); Gör det öppnar linjen direkt. Upp till tre per hubbchef och månad.
- Nytt förslag `camp` (användaren): linjechefen föreslår kampanj när linjen är under 72 %: reklam i landet där kännedomen är under 40 % (`campaign('ad')`, tre månader), annars priskampanj −20 % i tre månader (`campaign('promo')`). Högst var sjätte månad per linje.
- Lojalitet (svar till användaren): per stad, affärs- och fritidsresenärer, rör sig 5 % i månaden mot er andel × nöjdhet (service, rykte); bonusprogram förstärker. Affärsresenärer väger lojalitet tyngst.

## 0.2.45 (2026-12-20) – full linje över tid, omallokering, Gör det
- Linjechefen: full (minst 97 %) två månader i rad och planen räcker inte till fler turer → förslag att höja priset 10 % över strategin (`raise` med `by` = linjechefen, `r.pu` sparas, högst 40 %). Höjningen tas tillbaka 5 % i taget när beläggningen är under 85 %. Fler turer när planen räcker gör linjechefen själv. Ett plan till (`more`) kräver nu bara att linjen är lönsam, inte 10 % marginal.
- Hubbchefen: aggressiv linje under 65 % → planet flyttas till en full linje (över 90 %) eller öppnar en ny linje; planet måste klara sträckan (`flyOk`).
- Förslagen om plan och linjer har nu Gör det / Nej tack (och Konkurrera i stället när chefen tror på det); Gör det genomför direkt.

## 0.2.44 (2026-12-20) – strategier som pris mot konkurrenterna, chefernas förslag
- **Strategierna förenklade** (användaren): Aggressiv = 10 % under konkurrenternas snittpris, Balans = samma, Vinst = 10 % över, i varje klass (`STRAT_K` i sim.js; klasser som ingen konkurrent har följer ekonomi). Linjechefen sätter priset direkt när det skiljer mer än 3 % (`manage`, act `match` med `p` per klass; `doAct` och props i store.js tar `p`). Turerna styrs mot ungefär 80 % beläggning, lika för alla strategier. Utan konkurrenter styr beläggningen priset som förut. Hubbchefen beordrar med "Riktning för linjecheferna".
- **Linjechefen föreslår strategi** (`stratAdvice`, advice `strat` med `v`): t.ex. Aggressiv när konkurrenterna är billigare och planen halvtomma, Vinst när planen är fulla. Högst ett förslag per linje och halvår (`r.sa`, sparas inte). Ja = ditt eget val (`r.ms`). Visas inte när hubbchefen styr och du inte valt själv (då byter hubbchefen).
- **Hubbchefen föreslår** (`shiftIdea`, nu alltid som förslag, också när hubbchefen sköter linjecheferna; bara Konkurrera gör hen själv): flytta plan till en linje över 90 % (förut 95 %), lägga ned en förlustlinje (beläggning under 62 %, förlust 2 mån, minst 6 mån gammal) till förmån för en ny, eller – nytt – öppna en ny linje med ett av planen från en linje under 60 % (`c: 'open'`, `doShift` med `b` och `pl`).
- Fler plan för fler turer: linjechefen ber redan om ett plan till när linjen är full (minst 93 %) och lönsam (`more`).
- Enhetstester.

## 0.2.43 (2026-12-20) – linjechefen följer din strategi
- Användaren: linjechefen gjorde inte det hen valt (Aggressiv på London–New York, men priset låg över konkurrenterna). Orsak: när hubbchefen sköter linjecheferna valde hen om strategin varje kvartal efter beläggningen (83 % → Balans) och skrev över ditt val. Nu sätter ditt val `r.ms` (sparas, rad-index 21 i `routeRow`) och hubbchefen rör inte den linjen; en ny riktning för hela navet (`hubOrder 'strat'`) tar över och nollställer `ms`. Linjechefens ark visar vems val som gäller och knappen "Låt hubbchefen välja".
- En ny eller svag linjechef agerar nu de flesta månader (`manage`: 0,55 + 0,45·q i stället för 0,35 + 0,6·q); i ett test gjorde en ny chef ingenting på nio månader.
- Enhetstest.

## 0.2.42 (2026-12-20) – inga "Se över"-knappar, välj plantyp i Nya linjer
- Knapparna "Se över linjerna nu" (hubbchef) och "Se över hubbcheferna nu" (administration) borttagna: råden kommer ändå varje månad. `hubOrder(...,'review')` och `admOrder` finns kvar i sim.js (tester).
- Nya linjer: varje förslag har en väljare för plantyp (`ideaTypes()`: nya typer som säljs och klarar sträckan, och lediga egna plan). Byter du typ räknar hubbchefen om antal, turer och kalkyl med samma felmarginal (`ideaAs()`, fältet `err` i förslaget); linjechef, resmål och pris är kvar. Hubbchefens val märks i listan och ger tillbaka originalförslaget. Enhetstest.

## 0.2.41 (2026-12-20) – planikonerna och kostnaden för nya linjer
- Planen i Flotta-listan såg genomskinliga ut (kroppen hade kortets färg): egna fasta färger på `.plane-icon` i ljust och mörkt.
- Nya linjer (hubbchefens förslag, `views/people.js`): kassan står överst, och varje förslag visar vad planen kostar, vad som tas från kassan nu, leasing per månad och kassan efteråt.

## 0.2.40 (2026-12-20) – Sommardag och natt, hubbchef byts, skrollen
- **Bakgrunden** (användaren valde förslaget "Sommardag" bland tre, med byggnader och en nattbild i mörkt läge, utan det stora molnet i mitten): `scene.js` är omskriven som utsikt från en takterrass. Förgrund: golv, glasräcke, kikare, lampor och stjärtfenan på planet vid gaten i bolagets färg. Bortom banan: hangar, torn med fyr, terminal med glas och plan vid bryggorna, frakthall (storlek 3+), parkeringshus (storlek 4), tankar, staden (hav och udde vid kusten, annars berg eller dyner). Låga moln vid horisonten och små moln vid kanterna; mitten av himlen är fri. Natt = samma bild: tokens på `#scene`, `.day`/`.night` växlar sol/måne, solblänk/stjärnor, upplysta fönster, ban- och taxiljus, lampsken på golvet, landningsljus och fenans belysning. Gamla scenklasser i styles.css borttagna; `.plane-icon` har fått egna färger för stjärt och vinge (delade förut klasser med scenen).
- **Hubbchef:** administrationen (`adminStaffAdvice`) föreslår att byta ut en svag hubbchef när en klart bättre kandidat finns (minst ett halvt steg). Den nya tar över ordern (`ah`, `lead`, `hs`, `sp`, `lc`, `xr`). Enhetstest.
- **Skrollen:** `body` har inte längre `min-height: 100dvh` (gav skroll i installerad app på Android fast innehållet fick plats). Kunde inte återskapas i Chromium; inte testat på telefon.

## 0.2.39 (2026-12-20) – bakgrunden i tecknad stil
- Användaren: "mycket snyggare, som en bild ur en tecknad serie". Stillbilden ritas om: cel-skuggade cumulusmoln i två lager (`cumulus()` i scene.js), solsken och strålar, mjuka bergsryggar i dis, stadens hus med skuggsida, terminalglas som speglar himlen, asfalt med kantlinjer och sättningszon, klippt gräs i ränder, träd och plan med ljus ovansida och skuggad undersida. Konturlinje bara på planen och fordonen. Färgerna som tokens på `#scene` (ljust och natt). Regnet över Storbritannien borttaget.

## 0.2.38 (2026-12-19) – ersätt och sälj, hubbchefens riktning, stillbild
- Ersätt och sälj: försäljningen av det gamla räknas in i köpet (`buyNew(..., credit)`, `saleNet()` i sim.js). Planets egen Ersätt-ruta har nu Sälj det här / Behåll det här (förval sälj); förut blev det gamla bara ledigt.
- Hubbchefen: Riktning för linjecheferna (Hubbchefen väljer / Balans / Aggressiv / Vinst) syns alltid när navet har linjer; `h.hs` styr alla linjer varje månad även när hubbchefen sköter linjecheferna.
- Öppna linje: när inget ledigt plan passar står det varför per typ (räckvidd, banlängd på vilken flygplats, kortaste sträcka). A70 London–New York går Heathrow/Gatwick–JFK/Newark men inte Stansted/Luton/LaGuardia (banan under 3 100 m).
- Bakgrunden är en stillbild (inga animeringar, sparar batteri). Användaren vill ha den mycket snyggare (tecknad tv-seriekvalitet) – pågår i 0.2.39.
- Fel rättat: bakgrundens stjärnor och kompetensstjärnorna hette båda `.stars`, så kandidaternas stjärnor syntes inte i ljust tema (nu `.sky-stars`).

## 0.2.37 (2026-12-19) – räckviddsklass och kortaste sträcka
- Varje plantyp har ett märke med bakgrundsfärg: **Kort** (propeller, turboprop, regionaljet), **Medel** (jetplan), **Lång** (bredkropp, jumbo). Det syns i Flotta, Köp nytt plan, Ersätt plan och på planet (`haulTag` i `ui.js`).
- **Kortaste sträcka** (användaren: ingen varning, det ska inte gå): bredkropp minst 1 500 km, jumbo minst 3 000 km (`MIN_DIST`, `minDist`, `fitFor`).
  - `flyOk()` (räckvidd + bana + kortaste sträcka) ersätter `canFly()` överallt där plan väljs: öppna linje, lägga till plan, ersättare, Ersätt plan, skiften, hubbchefens nya linjer, `bestType` och dator-bolagen.
  - Köp nytt plan visar intervallet, t.ex. "1 500–11 000 km".
  - Gamla sparfiler med stora plan på korta linjer flyger vidare, men planet visar "Får inte flyga kortare än … km".
- **Lång simulering** (normal, big, frö 3, 1960–2010): dator-bolagens marginal 8–12 % 1985–1995 och 4–5 % 2000, 87 bolag 2010. Ungefär som före ändringen.

## 0.2.51 (2026-12-20) – testboten överlever, motdrag mot nätverksbolag, chefsnivåer, val av plan
- **Testboten** (`tools/balance.mjs`) gick i konkurs i 11 av 12 spel. Orsakerna: den värderade linjer bara på täckningsbidrag (utan försäljning, reklam, bonusprogram, admin och kapital), köpte flera plan till samma kandidat utan att öppna linjen, och prissatte cirka 10 % under AI. Nu räknar den full kostnad (`routeNet`), öppnar linjen direkt med planet och följer konkurrenternas snitt. I spelmodellen: `crisisAid()` (staterna garanterar lån 2020–2021, banken lånar mot 85 % av flottan) och `routeIdeas`/`hubIdea` väljer på `net` (med `ohShare`).
- **Balans, 12 spel** (`tools/balance12.sh`, före → efter): 1/12 → 11/12 överlever till 2040 (expert-challenger går i konkurs 2002). Branschens marginal 1980 5,4 → 4,3 %, 1990 8,5 → 7,4 %, 2000 5,1 → 4,6 %, 2020 −48,6 → −49,3 %, 2030 9,2 → 8,7 %. AI-bolag 2000 69,6 → 70,5, 2030 88 → 88.
- **Motdrag mot nätverksbolag:** `transfers()` låter byten ta resenärer från direktlinjer (`XFER_STEAL`). Rådet `rival` (`rivalAdvice`/`rivalMoves`) kommer från linjechefen med fyra motdrag: priskampanj, prisjustering, högre service eller egen bytesservice. Det namnger bolaget och visar vad motdraget väntas ge.
- **Chefsnivåer:** junior, erfaren och senior (`tierOf`, `TARGETS`). Målen för linjechefer är 65/75/85 % beläggning, för hubbchefer 60/75/90 % lönsamma linjer och för administrationen 2/5/8 % marginal. Läget (`staffState`) mäts mot målet. Mandatet per chef efter nivå är 25/60/100 %. Den som växer upp en nivå får 92 % av marknadslönen (`DEV_PAY`), så en junior som utvecklas är billigare än att anställa en senior.
- **Linjechefen:**
  - Turerna styrs mot chefens mål (`bestFreq(..., aim)`).
  - "Utför strategin nu" (`stratNow`), och priset följer direkt när man byter strategi.
  - Chefen utför strategin själv varje månad när räckvidden är 100 % (belastning ≤ 2).
  - Klasser som konkurrenterna saknar prissätts från referenspriset.
  - Analysrutan heter "Linjechefens analys" och visar målet. Turanalysen med 80 % finns bara utan linjechef.
- **Ett plan till en full linje:** `moreGain()` räknar på alla typer som klarar sträckan:
  - Extra resenärer: de som inte fick plats (`st.sp`, sätts i `allocate`) plus de som tätare avgångar lockar.
  - Kostnader: turer, avgifter, service, overhead och leasing.
  - Rådet `more` visar bästa plan, fler resenärer och vad det väntas ge. Chefen frågar bara om något plan ger plus.
  - "Välj annat plan" öppnar köpbladet för linjen (`orderFor`): bara typer som klarar sträckan, och planet sätts in direkt.
- **Inte testat:** ett riktigt sparat spel med flera linjer där `more` kommer av sig själv. Skärmbilderna gjordes med injicerat råd på en sparfil med en linje.

## 0.2.52 (2026-12-20) – rådet om ett plan till kalibrerat, inget kabinval
- **Testat i balansspel** (kopia av `tools/balance.mjs` som anställer linjechefer). Vid varje `more`-råd kördes spelet två gånger från samma läge, med och utan planet, 4 månader: 109 fall i 3 spel.
  - Den gamla uppskattningen lovade plus i nästan alla fall, men bara A35-fallen 2021–22 gav plus på riktigt.
  - Resenärerna som inte fick plats en toppmånad (`st.sp`) blev bara 10–40 % extra på riktigt.
  - Nu räknar `moreGain` med (`st.sp` − 35 % av linjens resenärer) × 0,8 och utan extra efterfrågan av tätare avgångar. Det stämmer med verkligheten i 102 av 109 fall.
  - Utan `st.sp` (första månaden efter inläsning) ges inget råd.
- **Kabinvalet borttaget** (köp och planbladet): `autoCabin(t)` för spelarens nya plan.
  - Små plan: bara ekonomi.
  - Smalkroppsjet: standard (några business, före 1979 första klass).
  - Bredkropp: premium (premium ekonomi, business och några första klass).
  - AI-bolagen är oförändrade.
  - Linjechefens råd om inredning (`cabinWish`) finns kvar.
- **Inte gjort:** ny balanskörning av 12 spel efter kabinändringen (den påverkar bara spelarens plan, och boten köper via `buyNew`).
