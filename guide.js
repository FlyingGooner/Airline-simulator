// guide.js – spelguiden (guide.html): hur man spelar bäst, svårighetsgraderna och alla funktioner (användaren 2026-12-20).
// Vanligt skript, ingen modul. Texten finns på svenska och engelska här (språket från ab.lang, som spelet); ritas med DOM, aldrig HTML.
// Interaktivt: sök, innehållsflikar, hopfällbara avsnitt, jämförelse av svårighetsgrader, "vilken nivå passar mig", leasa eller äga, checklista.
// Inget sparas: checklistan och svaren gäller bara medan sidan är öppen.
(() => {
  'use strict';
  let lang = 'sv';
  try { lang = localStorage.getItem('ab.lang') || ((navigator.language || '').toLowerCase().startsWith('sv') ? 'sv' : 'en'); } catch { /* blockerad lagring */ }
  if (lang !== 'en') lang = 'sv';
  const T = (x) => (Array.isArray(x) ? x[lang === 'en' ? 1 : 0] : x);

  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k === 'on') for (const [ev, f] of Object.entries(v)) n.addEventListener(ev, f);
      else if (k === 'class') n.className = v;
      else if (k === 'w') n.style.width = v;   // bredd via CSSOM (CSP tillåter inte style-attribut)
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(typeof c === 'string' ? document.createTextNode(c) : c);
    return n;
  }

  // ---------- Siffror från spelet (sim.js, 0.2.58) ----------
  const DIFF = {
    easy: { name: ['Lätt', 'Easy'], cost: 0.85, spread: -0.5, skill: 0.4, bids: false,
      text: ['För dig som vill lära dig spelet och bygga i lugn takt. Dina kostnader är 15 % lägre än konkurrenternas basnivå, lånen är billigare, konkurrenterna svarar sällan och ingen lägger bud på ditt bolag.',
        'For learning the game and building at a calm pace. Your costs are 15% below the rivals’ base level, loans are cheaper, rivals rarely respond and nobody bids for your company.'] },
    normal: { name: ['Normal', 'Normal'], cost: 0.97, spread: 0, skill: 0.75, bids: true,
      text: ['Spelet som det är tänkt. Du har en liten kostnadsfördel som nystartat bolag, lån till marknadsränta, och konkurrenterna reagerar på ungefär tre av fyra av dina drag.',
        'The game as intended. You have a small cost edge as a newcomer, loans at market rate, and rivals react to about three of four of your moves.'] },
    hard: { name: ['Svår', 'Hard'], cost: 1.06, spread: 0.7, skill: 0.95, bids: true,
      text: ['Konkurrenterna svarar nästan alltid, dina kostnader är något högre och lånen dyrare. Du behöver tänka igenom varje linje och hålla en buffert i kassan.',
        'Rivals almost always respond, your costs are a bit higher and loans dearer. Think every route through and keep a cash buffer.'] },
    expert: { name: ['Expert', 'Expert'], cost: 1.15, spread: 1, skill: 1.05, bids: true,
      text: ['Som svår, men utan någon fördel alls: samma kostnader som konkurrenterna, dyrast lån och konkurrenter som svarar varje månad. Ett dåligt köp eller en oljekris utan buffert kan räcka för att gå under.',
        'Like hard, but with no edge at all: the same costs as the rivals, the dearest loans and rivals that respond every month. One bad purchase or an oil crisis without a buffer can be enough to go under.'] },
  };
  // Leasa eller äga ett litet jetplan i 8 år, testat i spelet (0.2.58): ägandets totala kostnad (ränta, avskrivning, förlust vid försäljning) i procent av leasingen.
  const LEASE = [[1975, 42], [1985, 58], [1995, 63], [2005, 63], [2015, 73], [2025, 63]];

  // ---------- Innehåll ----------
  const P = (sv, en) => ['p', [sv, en]];
  const TIP = (sv, en) => ['tip', [sv, en]];
  const WARN = (sv, en) => ['warn', [sv, en]];
  const H = (sv, en) => ['h3', [sv, en]];
  const UL = (...items) => ['ul', items];
  const OL = (...items) => ['ol', items];

  const SECTIONS = [
    { id: 'start', ico: '🚀', t: ['Kom igång', 'Getting started'], body: [
      P('Du bygger ett eget flygbolag mellan 1960 och 2040, en månad i taget. Du fattar dina beslut och trycker Nästa månad; då räknas månaden fram och du får rapporten. Spelet slutar i december 2040 och poängen är bolagets värde.',
        'You build your own airline between 1960 and 2040, one month at a time. Make your decisions and tap Next month; the month is calculated and you get the report. The game ends in December 2040 and the score is the company’s value.'),
      H('Nytt spel', 'New game'),
      OL(['Startår och valuta. Tidigt år ger propellerplan och reglerade marknader, senare år jetplan och fri konkurrens.', 'Start year and currency. An early year means propeller planes and regulated markets, a later one jets and open competition.'],
        ['Startpaket: Regionalbolaget (små plan, liten flygplats, inget lån – säkrast), Utmanaren (begagnade jetplan, låga priser) eller Det nya stora (nya plan, stor flygplats, stort lån – svårast i början).', 'Start pack: Regional (small planes, small airport, no loan – safest), Challenger (used jets, low fares) or The new big one (new planes, big airport, big loan – hardest at first).'],
        ['Bolaget: namn, kod, färg och logga.', 'The company: name, code, colour and logo.'],
        ['Svårighet (se avsnittet Svårighetsgrader). Startår, hemmabas och svårighet gäller hela spelet.', 'Difficulty (see Difficulty levels). Start year, home base and difficulty apply to the whole game.']),
      H('Flikarna', 'The tabs'),
      UL(['Karta – dina linjer och flygplatser. Tryck på en flygplats för statistik och Utforska nya linjer.', 'Map – your routes and airports. Tap an airport for statistics and Explore new routes.'],
        ['Linjer – varje linje med beläggning, resultat, pris och turer, och linjechefens analys.', 'Routes – each route with load, result, fares and frequency, and the route manager’s analysis.'],
        ['Flotta – dina plan, lediga plan, köp, leasing, ersättare och försäljning.', 'Fleet – your planes, idle planes, buying, leasing, replacements and sales.'],
        ['Personal – administrativ chef, hubbchefer, linjechefer, råd och chefernas mandat.', 'Staff – admin chief, hub managers, route managers, advice and the managers’ mandate.'],
        ['Bolaget – råd från administrationen, resultat, kassa och lån, satsningar, reklam, konkurrenter, nyheter och nav.', 'Company – advice from administration, results, cash and loans, investments, advertising, rivals, news and hubs.'],
        ['Inst. – valuta, störningar, språk, backup och den här guiden.', 'Settings – currency, disruptions, language, backup and this guide.']),
      TIP('Spelet sparas efter varje månad och när appen stängs. Du har tre sparplatser.', 'The game saves after every month and when the app closes. You have three save slots.') ] },

    { id: 'first', ico: '✅', t: ['Första året, steg för steg', 'The first year, step by step'], body: [
      P('Bocka av medan du spelar. Det här är den säkraste vägen genom starten på alla svårighetsgrader.', 'Tick these off as you play. This is the safest way through the start on every difficulty.'),
      ['check', [
        ['Öppna 2–3 linjer från hemmabasen till stora städer 500–1 500 km bort, där få konkurrenter flyger.', 'Open 2–3 routes from your home base to big cities 500–1,500 km away, where few rivals fly.'],
        ['Låt strategin vara Balans tills du ser hur linjerna går.', 'Keep the strategy on Balanced until you see how the routes do.'],
        ['Spela en månad och läs rapporten: beläggning, resultat per linje och kassa.', 'Play a month and read the report: load, result per route and cash.'],
        ['Linje full (över ca 90 %)? Ta rådet om ett plan till. Halvtom? Färre turer eller lägre pris.', 'Route full (above about 90%)? Take the advice for another plane. Half empty? Fewer flights or lower fares.'],
        ['Lägg ned en linje som gått med förlust i tre månader trots ändringar.', 'Close a route that has lost money for three months despite changes.'],
        ['Anställ en linjechef när du har 3–4 linjer, och en hubbchef när du har flera linjechefer.', 'Hire a route manager once you have 3–4 routes, and a hub manager when you have several route managers.'],
        ['Håll kassa för minst tre månaders kostnader. Ta hellre flygplanslån än banklån.', 'Keep cash for at least three months of costs. Prefer aircraft loans to bank loans.'],
      ]] ] },

    { id: 'best', ico: '🏆', t: ['Så spelar du bäst', 'How to play well'], body: [
      H('Linjer', 'Routes'),
      UL(['Börja hemifrån. Kännedomen är högst i hemlandet, så de första linjerna bör gå från hemmabasen.', 'Start at home. Awareness is highest in your home country, so the first routes should leave from your home base.'],
        ['Stora städer, lagom avstånd, få konkurrenter. Utforska nya linjer visar uppskattad efterfrågan och resultat innan du öppnar.', 'Big cities, moderate distance, few rivals. Explore new routes shows estimated demand and result before you open.'],
        ['Rätt plan till rätt linje: ett halvfullt stort plan förlorar pengar, ett fullt litet plan lämnar resenärer på marken.', 'Right plane for the route: a half-full big plane loses money, a full small plane leaves passengers behind.'],
        ['Fler turer ger avtagande nytta: 30 turer i veckan lockar inte dubbelt så många som 15.', 'More flights give diminishing returns: 30 a week does not attract twice as many as 15.']),
      H('Pengar', 'Money'),
      UL(['Det är kassan som avgör om du överlever, inte resultatet. Följ kassan och kassa-bufferten i rapporten.', 'Cash decides whether you survive, not profit. Watch cash and the buffer in the report.'],
        ['Äga är billigare än leasa i längden (se Leasa eller äga). Leasa när kassan är tunn eller du är osäker på linjen.', 'Owning is cheaper than leasing in the long run (see Lease or own). Lease when cash is thin or you’re unsure of the route.'],
        ['Satsa normalt på underhåll och personal. Att snåla syns inte direkt men ger fel, strejker och olyckor senare.', 'Invest normally in maintenance and staff. Cutting back doesn’t show at once but brings faults, strikes and accidents later.'],
        ['Byt ut plan i tid. Underhållet växer snabbt efter 25 år; ersätt plan i stället för att flyga dem till 40.', 'Replace planes in time. Maintenance grows fast after 25 years; replace planes rather than fly them to 40.']),
      H('Världen förändras', 'The world changes'),
      UL(['Oljekriserna 1973 och 1979 höjer bränslet kraftigt. Ha buffert innan dess.', 'The oil crises of 1973 and 1979 push fuel up sharply. Have a buffer before then.'],
        ['Räntorna är 15–20 % i början av 80-talet. Undvik stora rörliga lån då.', 'Interest rates are 15–20% in the early 80s. Avoid big floating loans then.'],
        ['Avregleringen öppnar för fri prissättning, nya linjer och lågprisbolag.', 'Deregulation opens up free pricing, new routes and low-cost airlines.'],
        ['Krisen 2020–2021 halverar efterfrågan. Staterna garanterar lån, så banken lånar ut mer än vanligt. Ställ in strategin Vinst och vänta ut den.', 'The 2020–2021 crisis halves demand. Governments guarantee loans, so the bank lends more than usual. Set the Profit strategy and wait it out.']),
      WARN('Konkurs: om kassan varit negativ i sex månader och banken inte lånar ut mer är spelet slut.', 'Bankruptcy: if cash has been negative for six months and the bank won’t lend more, the game is over.') ] },

    { id: 'diff', ico: '🎚️', t: ['Svårighetsgrader', 'Difficulty levels'], body: [
      P('Svårighetsgraden ändrar dina kostnader, din låneränta och hur skickliga konkurrenterna är. Ingen dold hjälp: spelet fuskar aldrig åt någon.', 'Difficulty changes your costs, your loan rate and how skilled the rivals are. No hidden help: the game never cheats for anyone.'),
      ['diff'],
      H('Vilken passar mig?', 'Which one suits me?'),
      ['quiz'] ] },

    { id: 'chiefs', ico: '👥', t: ['Chefer och strategier', 'Managers and strategies'], body: [
      P('När bolaget växer blir det för mycket att sköta varje linje själv. Cheferna gör jobbet åt dig, enligt den strategi du väljer.', 'As the company grows, running every route yourself becomes too much. Managers do the work for you, following the strategy you pick.'),
      UL(['Linjechefen sköter turer och pris på sina linjer. Hen väljer de turer som ger mest vinst efter kostnader, med minst sitt mål i beläggning. När linjen är full ber hen om ett plan till.', 'The route manager runs flights and fares on their routes, choosing the frequency that gives most profit after costs with at least their target load. When the route is full they ask for another plane.'],
          ['Hubbchefen är chef över linjecheferna: anställer, fördelar linjer, föreslår nya linjer och vilka som borde läggas ned.', 'The hub manager leads the route managers: hires, assigns routes, proposes new routes and which ones to close.'],
          ['Administrativ chef har koll på hela bolaget: rykte, marknadsföring, bränsle och nya nav. Säger åt cheferna att spara när bolaget går med förlust.', 'The admin chief watches the whole company: reputation, marketing, fuel and new hubs. Tells managers to save when the company is losing money.'],
          ['En linjechef hinner med ungefär två linjers arbete varje månad. Med fler linjer följer hen strategin bara på en del av dem.', 'A route manager can handle about two routes’ worth of work each month. With more, they only follow the strategy on some of them.']),
      H('Strategier', 'Strategies'),
      ['table', [['Strategi', 'Strategy'], ['Pris mot konkurrenterna', 'Fare vs rivals'], ['Passar när', 'Use when']], [
        [['Aggressiv', 'Aggressive'], ['ca 10 % lägre', 'about 10% lower'], ['du vill ta andelar och har kassa att offra', 'you want market share and have cash to spare']],
        [['Balans', 'Balanced'], ['som snittet', 'the average'], ['i de flesta lägen', 'most of the time']],
        [['Vinst', 'Profit'], ['ca 10 % högre', 'about 10% higher'], ['du har gott rykte, eller bolaget går med förlust', 'you have a good reputation, or the company is losing money']] ]],
      P('Utför strategin nu sätter pris och turer direkt i stället för nästa månad. Byter du strategi gäller den genast.', 'Run strategy now sets fares and flights at once instead of next month. Changing strategy takes effect immediately.'),
      H('Nivåer och mål', 'Levels and targets'),
      ['table', [['Nivå', 'Level'], ['Linjechef: beläggning', 'Route mgr: load'], ['Hubbchef: linjer med vinst', 'Hub mgr: profitable routes'], ['Admin: marginal', 'Admin: margin']], [
        [['Junior', 'Junior'], '65 %', '60 %', '2 %'],
        [['Erfaren', 'Experienced'], '75 %', '75 %', '5 %'],
        [['Senior', 'Senior'], '85 %', '90 %', '8 %'] ]],
      TIP('Billigast: anställ en junior och låt hen växa. Vid nästa nivå höjs lönen till 92 % av marknadslönen, medan en senior anställd direkt kostar 105–112 %. Under 85 % av marknadslönen kan en bra chef lockas bort.', 'Cheapest: hire a junior and let them grow. At the next level pay rises to 92% of market pay, while a senior hired directly costs 105–112%. Below 85% of market pay a good manager may be poached.'),
      H('Mandat', 'Mandate'),
      P('Under Personal → Chefernas mandat väljer du vilka chefer som får genomföra sina förslag själva och hur mycket de får kosta per månad. Seniorer får använda hela gränsen, juniorer en fjärdedel. Det som inte ryms kommer som råd till dig.', 'Under Staff → Managers’ mandate you choose which managers may carry out their own proposals and how much they may spend per month. Seniors may use the whole limit, juniors a quarter. Whatever doesn’t fit comes to you as advice.') ] },

    { id: 'advice', ico: '💡', t: ['Råd och förslag', 'Advice and proposals'], body: [
      P('Cheferna skickar råd under Bolaget och Personal. Varje råd visar vad det kostar och vad det väntas ge. Gör det genomför rådet, Nej tack tar bort det.', 'Managers send advice under Company and Staff. Each piece of advice shows what it costs and what it is expected to bring. Do it carries it out, No thanks dismisses it.'),
      UL(['Ett plan till: linjen är full och resenärer blir kvar. Linjechefen ber om att leasa det plan som ger mest vinst efter kostnader. Leasa godkänner, och planet flyger direkt med fler avgångar. Annat plan eller köp låter dig välja typ och betalning. Leasade plan köper du enkelt loss senare under Flotta.', 'One more plane: the route is full and passengers are left behind. The route manager asks to lease the plane with most profit after costs. Lease approves it, and the plane flies at once with more flights. Other plane or buy lets you choose type and payment. Leased planes are easy to buy out later under Fleet.'],
          ['Ledigt plan: har du lediga plan ber hubbchefen om att sätta in dem på navets fullaste linjer. Gör det sätter in planet med fler avgångar direkt.', 'Idle plane: if you have idle planes, the hub manager asks to put them on the hub’s fullest routes. Do it adds the plane and more flights at once.'],
          ['Fler avgångar före högre pris: när planen är fulla lägger linjechefen först till turer, sedan ber hen om ett plan till. Priset höjs bara när linjen inte kan växa, eller när du har sagt nej till fler plan.', 'More flights before higher fares: when planes are full, the route manager first adds flights, then asks for another plane. Fares rise only when the route can’t grow, or when you have said no to more planes.'],
          ['Strategi och priser: byta strategi på linjer som går dåligt eller där en konkurrent pressar.', 'Strategy and fares: change strategy on routes doing badly or under pressure from a rival.'],
          ['Motdrag: en konkurrent sänker priset eller flyger oftare på din linje. Chefen föreslår ett svar.', 'Counter-moves: a rival cuts fares or adds flights on your route. The manager suggests a response.'],
          ['Nya linjer och nav: hubbchefen och administrationen föreslår linjer och nya nav som väntas bära sina kostnader.', 'New routes and hubs: hub managers and administration propose routes and new hubs expected to carry their costs.'],
          ['Kampanjer: priskampanj eller reklam när det lönar sig.', 'Campaigns: a fare campaign or advertising when it pays.'],
          ['Spara: bolaget har gått med förlust i tre månader. Administrationen avslutar kampanjer, byter till Balans (eller Vinst vid stor förlust), stoppar priser under konkurrenterna och föreslår att säga upp en del linjechefer – bara så många att de andra hinner med linjerna.', 'Save: the company has lost money for three months. Administration ends campaigns, switches to Balanced (or Profit for big losses), stops fares below rivals and proposes cutting some route managers – only as many as the others can cover.'],
          ['Lugnt igen: vinst i tre månader och kassa för minst sex månader. Cheferna väljer strategi fritt igen.', 'Calm again: profit for three months and cash for at least six months. Managers choose strategy freely again.']),
      TIP('Lägre beläggning än målet syns som orsaker i linjechefens analys under Linjer.', 'Load below target shows up as causes in the route manager’s analysis under Routes.') ] },

    { id: 'fleet', ico: '✈️', t: ['Flotta och plan', 'Fleet and planes'], body: [
      UL(['Köp nytt, köp begagnat eller leasa. Vid köp väljer du kontant, flygplanslån (70–85 % av priset, lägre ränta) eller leasing.', 'Buy new, buy used or lease. When buying you choose cash, an aircraft loan (70–85% of the price, lower rate) or leasing.'],
          ['Kabinen sätts automatiskt efter plantypen: små plan bara ekonomi, medelstora jetplan ekonomi och lite business, stora långdistansplan även lite första klass.', 'The cabin is set automatically from the type: small planes economy only, mid-size jets economy and some business, large long-haul planes also some first class.'],
          ['Lediga plan sätter du in på en ny linje under Karta eller på en linje du redan har.', 'Put idle planes on a new route under Map or on a route you already fly.'],
          ['Ersätt äldre plan: välj en ersättare, så tar den över linjen när den kommer och det gamla planet säljs eller behålls.', 'Replace older planes: pick a replacement; it takes over the route on arrival and the old plane is sold or kept.'],
          ['Ett sålt plan ger 95 % av värdet. Förlusten mot bokfört värde syns som egen rad i resultatet.', 'A sold plane brings 95% of its value. The loss against book value shows as its own line in the result.']),
      H('Leasa eller äga?', 'Lease or own?'),
      ['lease'],
      UL(['Äga: billigare i längden. Kostar avskrivning (ca 7 % av värdet per år, påverkar resultatet men inte kassan) och ränta om du lånat.', 'Own: cheaper in the long run. Costs depreciation (about 7% of value a year, affects profit but not cash) and interest if borrowed.'],
          ['Leasa: ingen kontantinsats, ingen skuld, kan lämnas tillbaka mot tre månaders hyra. Bra när kassan är tunn eller linjen osäker.', 'Lease: no down payment, no debt, can be returned for three months’ rent. Good when cash is thin or the route uncertain.']) ] },

    { id: 'hubs', ico: '🔀', t: ['Nav och byten', 'Hubs and connections'], body: [
      P('Linjer kan bara gå från ett nav (din hemmabas är det första). Resenärer byter mellan dina linjer där du flyger båda sträckorna, smidigast på ett nav. Omvägen får vara högst 60 %.', 'Routes can only leave from a hub (your home base is the first). Passengers connect between your routes where you fly both legs, most smoothly at a hub. The detour may be at most 60%.'),
      UL(['Ett nav kostar mycket men ger bytesresenärer på alla linjer som går därifrån.', 'A hub costs a lot but brings connecting passengers to every route leaving it.'],
          ['Täta turer på båda sträckorna ger kort väntetid och fler som byter.', 'Frequent flights on both legs mean short waits and more connections.'],
          ['Nav passar långlinjer; korta linjer går ofta bättre punkt till punkt.', 'Hubs suit long-haul; short routes often do better point to point.']) ] },

    { id: 'rivals', ico: '⚔️', t: ['Konkurrenter', 'Rivals'], body: [
      UL(['Etablerade bolag finns från start, nya dyker upp, särskilt efter avregleringen.', 'Established airlines exist from the start; new ones appear, especially after deregulation.'],
          ['De sänker priser, flyger oftare och öppnar på dina linjer. Dina linjechefer svarar enligt strategin.', 'They cut fares, add flights and open on your routes. Your route managers respond according to the strategy.'],
          ['Relationen byggs av hur ni behandlar varandra: hjälp höjer den, priskrig och att värva deras personal sänker den.', 'The relationship depends on how you treat each other: help raises it, price wars and poaching staff lower it.'],
          ['Uppköp: du kan köpa konkurrenter, och de kan lägga bud på dig (inte på Lätt).', 'Takeovers: you can buy rivals, and they can bid for you (not on Easy).']) ] },

    { id: 'company', ico: '🏢', t: ['Bolaget: pengar och satsningar', 'Company: money and investments'], body: [
      UL(['Satsningar: service, marknadsföring, underhåll och personal, från minimal till högsta. Normal är vad ett vanligt bolag lägger. Effekten kommer efter 1–6 månader.', 'Investments: service, marketing, maintenance and staff, from minimal to highest. Normal is what a typical airline spends. The effect comes after 1–6 months.'],
          ['Reklamkampanj: tre månader i ett land höjer kännedomen snabbt.', 'Advertising campaign: three months in one country raises awareness quickly.'],
          ['Lån: flygplanslån är billigast, banklån till allt annat. Räntan följer epoken och ditt kreditbetyg.', 'Loans: aircraft loans are cheapest, bank loans for everything else. The rate follows the era and your credit rating.'],
          ['Bränsle: säkra priset när det är lågt och en kris kan komma.', 'Fuel: hedge the price when it is low and a crisis may be coming.'],
          ['Störningar: under Inställningar väljer du om små störningar ska lösas generöst, efter reglerna, billigast, eller om spelet ska fråga.', 'Disruptions: under Settings you choose whether small disruptions are handled generously, by the rules, cheapest, or if the game should ask.']) ] },
  ];

  // ---------- Interaktiva delar ----------
  function diffWidget() {
    const box = el('div', {});
    let cur = 'normal';
    const seg = el('div', { class: 'seg', role: 'tablist' });
    const out = el('div', { role: 'tabpanel' });
    const bar = (label, v, max, txt, cls) => el('div', { class: 'bar' }, el('span', { text: T(label) }),
      el('div', { class: 'track' }, el('div', { class: 'fill' + (cls ? ' ' + cls : ''), w: Math.round(Math.max(4, Math.min(100, (v / max) * 100))) + '%' })),
      el('span', { class: 'val', text: txt }));
    function draw() {
      const d = DIFF[cur];
      seg.replaceChildren(...Object.keys(DIFF).map((k) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === cur), class: k === cur ? 'on' : '', text: T(DIFF[k].name), on: { click: () => { cur = k; draw(); } } })));
      const pctCost = Math.round((d.cost - 1) * 100);
      out.replaceChildren(
        el('p', { text: T(d.text) }),
        el('div', { class: 'bars' },
          bar(['Dina kostnader', 'Your costs'], d.cost, 1.2, (pctCost > 0 ? '+' : '') + pctCost + ' %', d.cost > 1 ? 'neg' : 'pos'),
          bar(['Låneränta', 'Loan rate'], d.spread + 1.5, 2.5, (d.spread > 0 ? '+' : d.spread < 0 ? '−' : '±') + Math.abs(d.spread).toFixed(1).replace('.', lang === 'en' ? '.' : ',') + ' %', d.spread > 0 ? 'neg' : 'pos'),
          bar(['Konkurrenternas skärpa', 'Rival sharpness'], d.skill, 1.05, Math.round(d.skill * 100) + ' %', d.skill > 0.8 ? 'neg' : ''),
          bar(['Bud på ditt bolag', 'Bids for your company'], d.bids ? 1 : 0.04, 1, d.bids ? T(['Ja', 'Yes']) : T(['Nej', 'No']), d.bids ? 'neg' : 'pos')),
        el('p', { class: 'muted', text: T(['Kostnaderna jämförs med konkurrenternas basnivå (deras egna kostnader är 15 % över den). Låneräntan är påslaget på marknadsräntan. Skärpan är hur ofta konkurrenterna svarar på dina drag.',
          'Costs are compared with the rivals’ base level (their own costs are 15% above it). The loan rate is the markup on the market rate. Sharpness is how often rivals respond to your moves.']) }));
    }
    draw();
    box.append(seg, out);
    return box;
  }

  function quizWidget() {
    const Q = [
      [['Har du spelat ekonomi- eller tycoonspel förut?', 'Have you played management or tycoon games before?'], [['Nej', 'No'], ['Lite', 'A bit'], ['Mycket', 'A lot']]],
      [['Vad vill du ha ut av spelet?', 'What do you want from the game?'], [['Bygga i lugn takt', 'Build at a calm pace'], ['En lagom utmaning', 'A fair challenge'], ['Kämpa för varje krona', 'Fight for every penny']]],
      [['Hur känns det att gå i konkurs?', 'How do you feel about going bankrupt?'], [['Helst inte', 'Rather not'], ['Det händer', 'It happens'], ['Det hör till', 'Part of the game']]],
    ];
    const ans = Q.map(() => -1);
    const res = el('div', { class: 'result', hidden: true, 'aria-live': 'polite' });
    const box = el('div', {});
    Q.forEach(([q, opts], i) => {
      const row = el('div', { class: 'opts' });
      const draw = () => row.replaceChildren(...opts.map((o, j) => el('button', { type: 'button', class: 'chip' + (ans[i] === j ? ' on' : ''), 'aria-pressed': String(ans[i] === j), text: T(o), on: { click: () => { ans[i] = j; draw(); verdict(); } } })));
      draw();
      box.append(el('div', { class: 'q' }, el('p', { text: T(q) }), row));
    });
    function verdict() {
      if (ans.some((a) => a < 0)) return;
      const s = ans.reduce((a, b) => a + b, 0);
      const k = s <= 1 ? 'easy' : s <= 3 ? 'normal' : s <= 5 ? 'hard' : 'expert';
      res.hidden = false;
      res.replaceChildren(el('span', { text: T(['Förslag: ', 'Suggestion: ']) }), el('strong', { text: T(DIFF[k].name) }), el('span', { text: '. ' + T(DIFF[k].text) }));
    }
    box.append(res);
    return box;
  }

  function leaseWidget() {
    const box = el('div', {});
    const range = el('input', { type: 'range', min: 0, max: LEASE.length - 1, step: 1, value: 2, 'aria-label': T(['År', 'Year']) });
    const out = el('div', {});
    const draw = () => {
      const [y, own] = LEASE[+range.value];
      out.replaceChildren(
        el('p', { text: T(['Ett litet jetplan i 8 år, köpt ', 'A small jet for 8 years, bought in ']) + y + ':' }),
        el('div', { class: 'bars' },
          el('div', { class: 'bar' }, el('span', { text: T(['Leasa', 'Lease']) }), el('div', { class: 'track' }, el('div', { class: 'fill neg', w: '100%' })), el('span', { class: 'val', text: '100' })),
          el('div', { class: 'bar' }, el('span', { text: T(['Äga', 'Own']) }), el('div', { class: 'track' }, el('div', { class: 'fill pos', w: own + '%' })), el('span', { class: 'val', text: String(own) }))),
        el('p', { class: 'muted', text: T(['Att äga kostar ungefär ' + own + ' % av leasingen (ränta, avskrivning och förlust vid försäljning inräknat). Hyran är 11–17 % av planets pris per år.',
          'Owning costs about ' + own + '% of leasing (interest, depreciation and the loss on sale included). Rent is 11–17% of the plane’s price per year.']) }));
    };
    range.addEventListener('input', draw);
    draw();
    box.append(range, out);
    return box;
  }

  function checkWidget(items) {
    const box = el('div', {});
    const prog = el('p', { class: 'progress', 'aria-live': 'polite' });
    const done = items.map(() => false);
    const upd = () => { prog.textContent = done.filter(Boolean).length + ' / ' + items.length + T([' klara', ' done']); };
    items.forEach((it, i) => {
      const cb = el('input', { type: 'checkbox' });
      const lab = el('label', { class: 'check' }, cb, el('span', { text: T(it) }));
      cb.addEventListener('change', () => { done[i] = cb.checked; lab.classList.toggle('done', cb.checked); upd(); });
      box.append(lab);
    });
    upd();
    box.append(prog);
    return box;
  }

  function block(b) {
    const [k, v, w] = b;
    if (k === 'p') return el('p', { text: T(v) });
    if (k === 'h3') return el('h3', { text: T(v) });
    if (k === 'tip') return el('p', { class: 'tip', text: T(v) });
    if (k === 'warn') return el('p', { class: 'tip warn', text: T(v) });
    if (k === 'ul' || k === 'ol') return el(k, {}, v.map((x) => el('li', { text: T(x) })));
    if (k === 'table') return el('table', {}, el('thead', {}, el('tr', {}, v.map((h) => el('th', { text: T(h) })))), el('tbody', {}, w.map((r) => el('tr', {}, r.map((c) => el('td', { text: T(c) }))))));
    if (k === 'diff') return diffWidget();
    if (k === 'quiz') return quizWidget();
    if (k === 'lease') return leaseWidget();
    if (k === 'check') return checkWidget(v);
    return null;
  }

  // ---------- Sidan ----------
  function render() {
    document.documentElement.lang = lang;
    document.title = T(['Guide – Airline buddy', 'Guide – Airline buddy']);
    const back = document.getElementById('back');
    back.setAttribute('aria-label', T(['Tillbaka till spelet', 'Back to the game']));
    document.getElementById('back-t').textContent = T(['Till spelet', 'Back to game']);

    const main = document.getElementById('guide');
    const secs = SECTIONS.map((s) => {
      const d = el('details', { class: 'sec', id: s.id }, el('summary', {}, el('span', { class: 'ico', 'aria-hidden': 'true', text: s.ico }), el('span', { text: T(s.t) })), el('div', { class: 'body' }, s.body.map(block)));
      return d;
    });
    secs[0].open = true;
    const toc = el('nav', { class: 'toc', 'aria-label': T(['Innehåll', 'Contents']) }, SECTIONS.map((s, i) => el('a', { class: 'chip', href: '#' + s.id, text: s.ico + ' ' + T(s.t), on: { click: (e) => { e.preventDefault(); secs[i].open = true; secs[i].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } } })));
    const empty = el('p', { class: 'empty', hidden: true, text: T(['Inget i guiden matchar sökningen.', 'Nothing in the guide matches the search.']) });
    const search = el('input', { type: 'search', class: 'search', placeholder: T(['Sök i guiden, t.ex. lån eller nav', 'Search the guide, e.g. loans or hubs']), 'aria-label': T(['Sök i guiden', 'Search the guide']) });
    const opened = new WeakMap();
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      let any = false;
      secs.forEach((d) => {
        if (!opened.has(d)) opened.set(d, d.open);
        const hit = !q || d.textContent.toLowerCase().includes(q);
        d.hidden = !hit;
        if (hit) any = true;
        d.open = q ? hit : opened.get(d);
        if (!q) opened.delete(d);
      });
      empty.hidden = any;
    });
    const other = lang === 'en' ? 'sv' : 'en';
    const langBtn = el('button', { type: 'button', class: 'lang', lang: other, text: other === 'en' ? 'English' : 'Svenska', on: { click: () => { lang = other; render(); } } });
    document.querySelectorAll('.lang').forEach((n) => n.remove());
    document.body.append(langBtn);
    main.replaceChildren(
      el('h1', { text: T(['Guide till Airline buddy', 'Airline buddy guide']) }),
      el('p', { class: 'lead', text: T(['Hur du spelar bäst, vad svårighetsgraderna innebär och hur alla funktioner fungerar. Tryck på ett avsnitt för att öppna det.',
        'How to play well, what the difficulty levels mean and how every feature works. Tap a section to open it.']) }),
      search, toc, ...secs, empty,
      el('p', { class: 'foot', text: 'Airline buddy ' + (self.APP_VERSION || '') }));
    const h = location.hash.slice(1), i = SECTIONS.findIndex((s) => s.id === h);
    if (i >= 0) { secs[i].open = true; secs[i].scrollIntoView(); }
  }

  try { render(); } catch (e) {
    const m = document.getElementById('guide');
    if (m) m.replaceChildren(el('p', { text: T(['Guiden kunde inte visas. Gå tillbaka till spelet med knappen i hörnet.', 'The guide could not be shown. Go back to the game with the button in the corner.']) }));
  }
})();
