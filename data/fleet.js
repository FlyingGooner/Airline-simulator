// Plantyper och etablerade bolag i Airline buddy. Vanligt skript (self.AB_FLEET). Allt påhittat: tillverkare, modeller och bolag.
// Värdena ligger nära verkliga plan av samma tid och storlek (egna avrundade uppskattningar), men inga namn liknar verkliga.
(function () {
  // plantyp: id, namn, tillverkare, från år, till år (sista nya), storleksklass, platser (bara ekonomi), räckvidd km, fart km/h,
  // bränsle kg per timme, pris i miljoner USD (2020), banlängd m, motorer, motorplacering (w vinge, r bak), bred kropp, två våningar
  const TYPES = [
    ['k20', 'Kestrel K20', 'Kestrel', 1950, 1968, 'prop', 48, 2400, 430, 650, 6, 1500, 2, 'w', 0, 0],
    ['n44', 'Nordwerk NW 44', 'Nordwerk', 1956, 1975, 'turbo', 60, 2000, 480, 600, 9, 1400, 2, 'w', 0, 0],
    ['m4', 'Meridian M-4', 'Meridian', 1952, 1966, 'prop', 90, 6400, 520, 1900, 14, 2000, 4, 'w', 0, 0],
    ['a10', 'Atlas A10', 'Atlas', 1958, 1972, 'jet', 160, 7000, 880, 6500, 55, 3000, 4, 'w', 0, 0],
    ['a12', 'Atlas A12', 'Atlas', 1964, 1982, 'jet', 120, 2800, 820, 3200, 32, 1900, 3, 'r', 0, 0],
    ['m20', 'Meridian M-20', 'Meridian', 1966, 1988, 'jet', 105, 2500, 800, 2700, 28, 1800, 2, 'r', 0, 0],
    ['a70', 'Atlas A70', 'Atlas', 1970, 1990, 'jumbo', 480, 9500, 900, 11500, 210, 3100, 4, 'w', 1, 1],
    ['o30', 'Orion O-30', 'Orion', 1972, 1990, 'wide', 300, 8000, 880, 8200, 150, 2700, 3, 'w', 1, 0],
    ['n46', 'Nordwerk NW 46', 'Nordwerk', 1968, 1986, 'turbo', 48, 1700, 460, 520, 12, 1200, 2, 'w', 0, 0],
    ['n50', 'Nordwerk NW 50', 'Nordwerk', 1985, 2010, 'turbo', 68, 1500, 510, 550, 18, 1200, 2, 'w', 0, 0],
    ['a30', 'Atlas A30', 'Atlas', 1984, 2005, 'jet', 150, 4400, 830, 2600, 50, 2000, 2, 'w', 0, 0],
    ['o60', 'Orion O-60', 'Orion', 1988, 2012, 'jet', 180, 5500, 840, 2700, 62, 2100, 2, 'w', 0, 0],
    ['m70', 'Meridian M-70', 'Meridian', 1992, 2015, 'region', 90, 3000, 800, 1700, 38, 1700, 2, 'r', 0, 0],
    ['a80', 'Atlas A80', 'Atlas', 1995, 2020, 'wide', 360, 11000, 900, 7400, 230, 2800, 2, 'w', 1, 0],
    ['o90', 'Orion O-90', 'Orion', 2005, 2032, 'jumbo', 560, 14000, 900, 11000, 380, 3000, 4, 'w', 1, 1],
    ['a35', 'Atlas A35 Neo', 'Atlas', 2014, 2040, 'jet', 186, 6000, 840, 2250, 75, 2000, 2, 'w', 0, 0],
    ['o78', 'Orion O-78', 'Orion', 2011, 2040, 'wide', 300, 13500, 905, 5400, 210, 2800, 2, 'w', 1, 0],
    ['n90', 'Nordwerk NW 90', 'Nordwerk', 2010, 2040, 'turbo', 76, 1600, 520, 520, 24, 1200, 2, 'w', 0, 0],
    ['m95', 'Meridian M-95', 'Meridian', 2016, 2040, 'region', 120, 5000, 830, 1750, 50, 1800, 2, 'w', 0, 0],
    // framtidsantaganden efter 2025: presenteras några år i förväg
    ['o95', 'Orion O-95', 'Orion', 2031, 2040, 'wide', 380, 14500, 910, 6300, 280, 2900, 2, 'w', 1, 0],
    ['a40', 'Atlas A40 Zephyr', 'Atlas', 2034, 2040, 'jet', 200, 6500, 830, 2050, 85, 2000, 2, 'w', 0, 0],
    // luckor fyllda (2026-12-22): varje typ har en rimlig efterföljare i ungefär samma storlek när den slutar tillverkas
    ['m10', 'Meridian M-10', 'Meridian', 1961, 1978, 'jet', 100, 4600, 820, 3000, 26, 2100, 2, 'r', 0, 0],
    ['a20', 'Atlas A20', 'Atlas', 1970, 1988, 'jet', 170, 6800, 860, 4600, 58, 2400, 3, 'r', 0, 0],
    ['o40', 'Orion O-40', 'Orion', 1986, 2008, 'wide', 270, 10000, 880, 6500, 170, 2600, 2, 'w', 1, 0],
    ['a75', 'Atlas A75', 'Atlas', 1988, 2010, 'jumbo', 440, 12500, 910, 10500, 300, 3000, 4, 'w', 1, 1],
    ['o65', 'Orion O-65', 'Orion', 2008, 2030, 'jet', 190, 6200, 840, 2400, 70, 2100, 2, 'w', 0, 0],
    ['m75', 'Meridian M-75', 'Meridian', 2010, 2030, 'region', 95, 3600, 820, 1500, 42, 1700, 2, 'r', 0, 0],
    ['o67', 'Orion O-67', 'Orion', 1982, 2010, 'wide', 220, 9800, 860, 4800, 120, 2400, 2, 'w', 1, 0],   // bred tvåmotorig för långa linjer med medelstort underlag
    ['a90', 'Atlas A90', 'Atlas', 2028, 2040, 'jumbo', 500, 15000, 905, 9200, 400, 3000, 4, 'w', 1, 1],
  ].map((r) => ({ id: r[0], name: r[1], maker: r[2], from: r[3], to: r[4], size: r[5], seats: r[6], range: r[7], speed: r[8],
    burn: r[9], price: r[10] * 1e6, runway: r[11], engines: r[12], mount: r[13], wide: !!r[14], deck2: !!r[15] }));

  // Etablerade bolag: id, namn, kod, färg, accent, hemmaflygplats (kod eller stads-id), storlek (1–5), personlighet, grundat
  // personlighet: c försiktigt, a aggressivt, p premium, l lågpris
  const AIRLINES = [
    ['ns', 'Nordstjärnan', 'NJ', '#1d4e89', '#e0a526', 'ARN', 3, 'c', 1946], ['fj', 'Fjordfly', 'FJ', '#b3261e', '#ffffff', 'osl', 2, 'c', 1950],
    ['bl', 'Bellaire', 'BE', '#0a3d62', '#e74c3c', 'LHR', 5, 'p', 1940], ['ga', 'Gallia Air', 'GL', '#2c3e50', '#c0392b', 'ORY', 5, 'p', 1933],
    ['hz', 'Rhein Zentral', 'HZ', '#f1c40f', '#1c2833', 'FRA', 5, 'c', 1953], ['ol', 'Oranjelijn', 'OL', '#00a8e8', '#ffffff', 'AMS', 4, 'c', 1919],
    ['ib', 'Meseta Air', 'MS', '#c0392b', '#f39c12', 'mad', 4, 'a', 1940], ['al', 'Aquila Linee', 'AQ', '#16a085', '#c0392b', 'FCO', 4, 'p', 1946],
    ['al2', 'Alpenluft', 'AP', '#d35400', '#ffffff', 'zrh', 3, 'p', 1931], ['bt', 'Baltica', 'BT', '#27ae60', '#ffffff', 'hel', 2, 'c', 1951],
    ['vo', 'Volga Aero', 'VA', '#34495e', '#e74c3c', 'SVO', 5, 'a', 1932], ['dk', 'Danica', 'DA', '#c0392b', '#ffffff', 'CPH', 2, 'c', 1948],
    ['am', 'Americana', 'AM', '#1f3a93', '#c0392b', 'JFK', 5, 'a', 1930], ['pc', 'Pacific Coast', 'PC', '#2980b9', '#f1c40f', 'LAX', 4, 'a', 1934],
    ['gl', 'Lakeshore Air', 'GA', '#8e44ad', '#ffffff', 'ORD', 4, 'c', 1931], ['dx', 'Magnolia Air', 'DX', '#c0392b', '#2c3e50', 'atl', 4, 'a', 1928],
    ['mp', 'Maple Air', 'MA', '#e74c3c', '#ffffff', 'YYZ', 3, 'c', 1937], ['az', 'Sierra Madre', 'SR', '#117a65', '#d4ac0d', 'mex', 3, 'c', 1934],
    ['cr', 'Atlântica', 'CS', '#1e8449', '#f4d03f', 'GRU', 3, 'a', 1927], ['pa', 'Pampa', 'PM', '#5dade2', '#ffffff', 'bue', 2, 'c', 1950],
    ['nl', 'Nilo', 'NL', '#1a5276', '#d4ac0d', 'cai', 2, 'c', 1932], ['sv', 'Savanna', 'SV', '#784212', '#f5b041', 'jnb', 2, 'c', 1934],
    ['fa', 'Dune Air', 'FG', '#7b241c', '#d4ac0d', 'DXB', 3, 'p', 1985], ['ds', 'Desert Star', 'DS', '#5b2c6f', '#f8c471', 'doh', 2, 'p', 1993],
    ['ma', 'Kesari Air', 'KE', '#cb4335', '#f5b041', 'bom', 3, 'c', 1932], ['sk', 'Sakura', 'SK', '#e74c3c', '#ffffff', 'HND', 5, 'p', 1951],
    ['cd', 'Celestial Dragon', 'CD', '#b03a2e', '#f4d03f', 'bjs', 4, 'c', 1988], ['hk', 'Jade Harbour', 'JH', '#117864', '#ffffff', 'hkg', 3, 'p', 1946],
    ['li', 'Lion City', 'LC', '#1b2631', '#d4ac0d', 'sin', 3, 'p', 1947], ['sm', 'Chao Phraya Air', 'CP', '#6c3483', '#f4d03f', 'bkk', 3, 'c', 1960],
    ['kr', 'Hanguk', 'HG', '#2e86c1', '#ffffff', 'GMP', 3, 'a', 1962], ['so', 'Southern Cross', 'SC', '#c0392b', '#ffffff', 'SYD', 4, 'p', 1920],
    ['kw', 'Aotea Air', 'AO', '#17202a', '#ffffff', 'akl', 2, 'c', 1940], ['ot', 'Ottoman Air', 'OT', '#c0392b', '#ffffff', 'ISL', 3, 'a', 1933],
    ['ae', 'Kyklades Air', 'KY', '#1f618d', '#ffffff', 'ath', 2, 'c', 1957], ['ir', 'Emerald Isle', 'EI', '#1e8449', '#ffffff', 'dub', 2, 'c', 1936],
    ['pl', 'Wisła Air', 'WA', '#2e4053', '#e74c3c', 'waw', 2, 'c', 1929], ['lu', 'Lusitania', 'LU', '#1e8449', '#c0392b', 'lis', 2, 'c', 1945],
    // fler etablerade bolag (2026-12-18): världsdelar och länder som saknade eget bolag
    ['aa', 'Andes Austral', 'AN', '#7b1fa2', '#ffd54f', 'scl', 2, 'c', 1929], ['ea', 'Esmeralda Aérea', 'EZ', '#00796b', '#ffeb3b', 'bog', 2, 'c', 1919],
    ['in', 'Inti Air', 'IN', '#e65100', '#fff3e0', 'lim', 1, 'a', 1946], ['nd', 'Niger Delta Airways', 'ND', '#2e7d32', '#ffffff', 'los', 2, 'c', 1958],
    ['ki', 'Kilima Air', 'KI', '#c62828', '#212121', 'nbo', 2, 'c', 1977], ['ab', 'Abay Air', 'AB', '#1b5e20', '#fbc02d', 'add', 2, 'c', 1945],
    ['mg', 'Maghreb Sky', 'MG', '#b71c1c', '#1b5e20', 'cas', 2, 'c', 1953], ['nf', 'Nafud Air', 'NF', '#0d47a1', '#c5e1a5', 'jed', 3, 'c', 1945],
    ['sx', 'Simorgh Air', 'SG', '#00695c', '#e53935', 'thr', 2, 'c', 1961], ['kg', 'Kaghan Air', 'KG', '#1b5e20', '#ffffff', 'khi', 2, 'c', 1955],
    ['fw', 'Formosa Wings', 'FW', '#283593', '#ef9a9a', 'tpe', 3, 'p', 1959], ['rm', 'Rimba Air', 'RB', '#1565c0', '#d32f2f', 'kul', 2, 'c', 1947],
    ['mx', 'Merapi Air', 'MP', '#006064', '#ffb300', 'jkt', 3, 'c', 1949], ['sp', 'Sampaguita Air', 'SP', '#0277bd', '#fdd835', 'mnl', 2, 'c', 1941],
    ['mk', 'Mekong Air', 'MK', '#00838f', '#ffca28', 'han', 2, 'c', 1956], ['gx', 'Galil Air', 'GI', '#1a237e', '#ffffff', 'tlv', 2, 'c', 1948],
    ['br', 'Brabant Air', 'BR', '#37474f', '#4fc3f7', 'bru', 3, 'c', 1923], ['do', 'Donau Air', 'DN', '#c62828', '#ffffff', 'vie', 2, 'p', 1957],
    ['hh', 'Huanghe Air', 'HH', '#d84315', '#ffd600', 'bjs', 3, 'c', 1955], ['ra', 'Rainier Air', 'RN', '#2e7d32', '#90caf9', 'sea', 3, 'c', 1946],
    ['sa', 'Saguaro Air', 'SQ', '#ef6c00', '#4e342e', 'phx', 2, 'l', 1981], ['pz', 'Puszta Air', 'PZ', '#33691e', '#e53935', 'bud', 2, 'c', 1946],
    ['vl', 'Vltava Air', 'VL', '#1565c0', '#e53935', 'prg', 2, 'c', 1923],
  ].map((r) => ({ id: r[0], name: r[1], code: r[2], color: r[3], accent: r[4], home: r[5], size: r[6], persona: r[7], founded: r[8] }));

  self.AB_FLEET = { TYPES, AIRLINES };
})();
