# Handoff (2026-12-19, efter 0.2.22)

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

## Nästa stora sak: flottchef (användaren 2026-12-19)
Ny roll `role: 'fleet'`, en per bolag, under den administrativa chefen. Anställs som de andra: fem kandidater, lön, humör, startsträcka. Hanteringen av flygplan sköts då helt automatiskt.
- **Beställer:** fler plan till fulla linjer, och ersättare för gamla eller slitna plan (`successor()`, `renewSaving()`).
- **Roterar:** sätter in nya plan på linjen när de levereras, flyttar lediga plan till linjer som behöver dem och håller ungefär ett reservplan per tolv (`spareShare`).
- **Säljer och löser:** säljer gamla plan (`sellPlane`, som löser planets lån via `planeLoanPayoff`). Lämnar tillbaka leasade plan när avtalet går ut, eller köper ut dem när det lönar sig (`buyoutLease`).
- **Inställningar på kortet:**
  - Betalning: leasing, lån eller kontant.
  - Kassareserv: hur många månaders kostnader som alltid ska finnas kvar.
  - Ersätt vid ålder: 18, 22 eller 26 år.
  - Sköter själv eller Frågar först (förslag via `g.props` eller råd).
  - Lås ett plan som chefen inte får röra.
- **Kvalitet:** en sämre chef beställer ibland fel typ, för tidigt eller för sent. Administrationen ska hålla koll på det.
- **Rapport:** varje kvartal (händelse), och beslutsloggen.
- **Sparning:** ändra `validate()`/`pack()` för rollen och de nya inställningarna, och lägg till enhetstester och ett Playwright-test.

Se också över chefsfunktionerna: cheferna lönar sig lite (punkt 4 ovan) och testskriptet kraschade på linjechefens kort (punkt 3).

## Balansagentens ogranskade ändring
Agenten stoppades av användningsgränsen. Dess diff ligger i `docs/balance-agent-ogranskad.patch` (sim.js och tools/balance.mjs: leasing och ett lönsamhetskrav när boten bygger ut). Den är **inte granskad och inte testad**. Läs den, kör `tools/balance.mjs` före och efter, och ta bara med det som håller. Radera sedan filen.
