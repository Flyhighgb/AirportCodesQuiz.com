// Explainer articles for /learn/. Each starts with a direct answer (for snippets and AI answers).
// Links use relative site paths. Keep claims factual and conservative.

export const ARTICLES = [
  {
    slug: 'what-is-an-airport-code',
    title: 'What Is an Airport Code? A Simple Guide to IATA Codes',
    h1: 'What is an airport code?',
    description: 'An airport code is a three-letter IATA identifier such as LHR or JFK. Learn who assigns them, how they work and how they differ from ICAO codes.',
    answer: 'An airport code is a short identifier for an airport. The three-letter codes printed on boarding passes and bag tags, such as LHR for London Heathrow or JFK for New York JFK, are IATA codes, assigned by the International Air Transport Association.',
    faqs: [
      ['Who assigns airport codes?', 'Three-letter airport codes are assigned by the International Air Transport Association (IATA), the trade body for the world\'s airlines.'],
      ['Are airport codes always three letters?', 'IATA codes are always three letters. ICAO codes, used by pilots and air traffic control, are four letters.'],
      ['Can two airports share a code?', 'No. Each IATA airport code is unique worldwide, which is why many codes look unrelated to their city.'],
    ],
    body: `
<h2>Where you see airport codes</h2>
<p>Airport codes appear on tickets, boarding passes, baggage tags, departure boards and flight search results. Because every code is unique, a three-letter code removes any doubt about which airport is meant, even when several cities share a name (there are Portlands in Oregon and Maine, for example: PDX and PWM).</p>
<h2>IATA codes vs ICAO codes</h2>
<p>Most airports have two codes:</p>
<ul>
<li><strong>IATA code</strong>: three letters, used by airlines, travel agents and passengers. Example: <a href="/airports/lhr/">LHR</a>.</li>
<li><strong>ICAO code</strong>: four letters, used for flight plans and air traffic control. Example: EGLL for Heathrow.</li>
</ul>
<p>Read more in <a href="/learn/iata-vs-icao-codes/">IATA vs ICAO codes explained</a>.</p>
<h2>How codes are chosen</h2>
<p>Where possible, a code is based on the city or airport name (MAD for Madrid, SYD for Sydney). When the obvious letters are taken, or when the code dates back to an older name, the result can be surprising. That is why Chicago O'Hare is <a href="/airports/ord/">ORD</a> and Orlando is <a href="/airports/mco/">MCO</a>. See <a href="/learn/why-airport-codes-dont-match-city-names/">why airport codes don't match city names</a>.</p>
<h2>Test yourself</h2>
<p>Start with the <a href="/quizzes/easy/">Easy airport codes quiz</a>, covering the world's best-known hubs, or try today's <a href="/daily/">Daily Challenge</a>.</p>`,
  },
  {
    slug: 'iata-vs-icao-codes',
    title: 'IATA vs ICAO Airport Codes: What Is the Difference?',
    h1: 'IATA vs ICAO codes: what\'s the difference?',
    description: 'IATA codes have three letters and are used for tickets and bags. ICAO codes have four letters and are used by pilots and air traffic control. Here is how they compare.',
    answer: 'IATA airport codes have three letters (JFK, LHR) and are used by airlines and passengers for tickets, timetables and baggage. ICAO airport codes have four letters (KJFK, EGLL), begin with a regional prefix, and are used by pilots and air traffic control for flight planning.',
    faqs: [
      ['Why do US ICAO codes start with K?', 'The ICAO prefix K covers the contiguous United States. For most US airports the ICAO code is simply K plus the three-letter code, so LAX is KLAX.'],
      ['What ICAO prefix does the UK use?', 'UK airports use the prefix EG, for example EGLL for Heathrow and EGKK for Gatwick.'],
      ['Do all airports have an IATA code?', 'No. Many small airfields have an ICAO or local code but no IATA code, because IATA codes are mainly needed for airline ticketing.'],
    ],
    body: `
<h2>Side by side</h2>
<div class="table-wrap"><table class="list-table">
<thead><tr><th>&nbsp;</th><th>IATA</th><th>ICAO</th></tr></thead>
<tbody>
<tr><td>Length</td><td>3 letters</td><td>4 letters</td></tr>
<tr><td>Assigned by</td><td>International Air Transport Association</td><td>International Civil Aviation Organization (UN agency)</td></tr>
<tr><td>Used for</td><td>Tickets, bags, timetables, booking</td><td>Flight plans, air traffic control, weather reports</td></tr>
<tr><td>Heathrow</td><td>LHR</td><td>EGLL</td></tr>
<tr><td>New York JFK</td><td>JFK</td><td>KJFK</td></tr>
<tr><td>Toronto Pearson</td><td>YYZ</td><td>CYYZ</td></tr>
<tr><td>Sydney</td><td>SYD</td><td>YSSY</td></tr>
</tbody></table></div>
<h2>How ICAO prefixes work</h2>
<p>The first letter of an ICAO code shows the region: K for the contiguous United States, C for Canada, E for northern Europe, L for southern Europe, R for East Asia, Y for Australia and Z for China, among others. The second letter usually narrows it to a country, such as EG for the United Kingdom or LF for France.</p>
<p>Every airport page on this site lists both codes. Try <a href="/airports/lhr/">Heathrow</a> or <a href="/airports/yyz/">Toronto Pearson</a>.</p>`,
  },
  {
    slug: 'why-airport-codes-dont-match-city-names',
    title: 'Why Don\'t Airport Codes Match City Names? (ORD, MCO, YYZ Explained)',
    h1: 'Why don\'t airport codes match city names?',
    description: 'ORD for Chicago, MCO for Orlando, YYZ for Toronto: the stories behind airport codes that don\'t match their cities, from old names to filler X letters.',
    answer: 'Airport codes often don\'t match city names because they come from an airport\'s old name (ORD from Orchard Field), a city\'s former name (BOM from Bombay), a filler letter added when codes grew from two to three letters (LAX), or because the obvious letters were already taken. Codes are rarely changed once assigned.',
    faqs: [
      ['Why is Chicago O\'Hare ORD?', 'O\'Hare was originally Orchard Field. It was renamed in 1949 but kept the ORD code.'],
      ['Why does LAX have an X?', 'Los Angeles used the two-letter code LA. When codes moved to three letters, an X was added as filler.'],
      ['Why is Orlando MCO?', 'Orlando International was once McCoy Air Force Base.'],
    ],
    body: `
<h2>1. Codes from old airport names</h2>
<ul>
<li><a href="/airports/ord/">ORD</a>: Chicago O'Hare was Orchard Field.</li>
<li><a href="/airports/mco/">MCO</a>: Orlando was McCoy Air Force Base.</li>
<li><a href="/airports/msy/">MSY</a>: New Orleans was Moisant Field, on Moisant Stock Yards.</li>
<li><a href="/airports/bna/">BNA</a>: Nashville was Berry Field.</li>
<li><a href="/airports/geg/">GEG</a>: Spokane was Geiger Field.</li>
</ul>
<h2>2. Codes from old city names</h2>
<ul>
<li><a href="/airports/bom/">BOM</a>: Mumbai (Bombay).</li>
<li><a href="/airports/maa/">MAA</a>: Chennai (Madras).</li>
<li><a href="/airports/ccu/">CCU</a>: Kolkata (Calcutta).</li>
<li><a href="/airports/led/">LED</a>: St Petersburg (Leningrad).</li>
<li><a href="/airports/pek/">PEK</a>: Beijing (Peking).</li>
</ul>
<h2>3. The filler X</h2>
<p>Early US codes had two letters, often taken from weather station identifiers. When three letters became standard, some airports simply added an X: <a href="/airports/lax/">LAX</a>, <a href="/airports/pdx/">PDX</a> and <a href="/airports/phx/">PHX</a>.</p>
<h2>4. Reserved letters</h2>
<p>In the United States, codes beginning with N were reserved for the US Navy, which is why Newark is <a href="/airports/ewr/">EWR</a>. Codes beginning with K and W were avoided because they are used for US radio and TV call signs.</p>
<h2>5. Canada's Y codes</h2>
<p>Nearly all Canadian airports start with Y, such as <a href="/airports/yyz/">YYZ</a> and <a href="/airports/yvr/">YVR</a>. See <a href="/learn/why-canadian-airport-codes-start-with-y/">why Canadian codes start with Y</a>.</p>
<h2>6. Named after a nearby town or district</h2>
<p>Some airports take their code from the town they are actually in: <a href="/airports/cvg/">CVG</a> (Covington, Kentucky, for Cincinnati), <a href="/airports/kef/">KEF</a> (Keflavík, for Reykjavík) and <a href="/airports/gru/">GRU</a> (Guarulhos, for São Paulo).</p>
<p>Ready to test yourself? Take the <a href="/quizzes/tricky/">Tricky Airport Codes quiz</a>.</p>`,
  },
  {
    slug: 'why-canadian-airport-codes-start-with-y',
    title: 'Why Do Canadian Airport Codes Start With Y?',
    h1: 'Why do Canadian airport codes start with Y?',
    description: 'YYZ, YVR, YUL: almost every Canadian airport code begins with Y. Here is the history behind it and how to remember the main ones.',
    answer: 'Almost all Canadian airport codes start with Y because of the two-letter identifiers once used for Canadian weather and radio reporting stations. When three-letter codes were adopted, a Y was placed in front, so Toronto became YYZ, Vancouver YVR and Montréal YUL.',
    faqs: [
      ['What does YYZ stand for?', 'YYZ is Toronto Pearson. The YZ part came from the identifier of the station at Malton, where the airport was built, with the Canadian Y prefix in front.'],
      ['Do any Canadian airports not start with Y?', 'A few smaller Canadian airports have codes that do not start with Y, but all the major ones do.'],
      ['What is the ICAO code for Canadian airports?', 'Canadian ICAO codes start with C, often C plus the IATA code, for example CYYZ for Toronto Pearson.'],
    ],
    body: `
<h2>The main Canadian codes</h2>
<div class="table-wrap"><table class="list-table">
<thead><tr><th>Code</th><th>Airport</th></tr></thead>
<tbody>
<tr><td><a href="/airports/yyz/">YYZ</a></td><td>Toronto Pearson</td></tr>
<tr><td><a href="/airports/yvr/">YVR</a></td><td>Vancouver</td></tr>
<tr><td><a href="/airports/yul/">YUL</a></td><td>Montréal-Trudeau</td></tr>
<tr><td><a href="/airports/yyc/">YYC</a></td><td>Calgary</td></tr>
<tr><td><a href="/airports/yeg/">YEG</a></td><td>Edmonton</td></tr>
<tr><td><a href="/airports/yow/">YOW</a></td><td>Ottawa</td></tr>
<tr><td><a href="/airports/yhz/">YHZ</a></td><td>Halifax</td></tr>
<tr><td><a href="/airports/ywg/">YWG</a></td><td>Winnipeg</td></tr>
</tbody></table></div>
<h2>How to remember them</h2>
<p>Ignore the Y and look at the last two letters: VR for Vancouver, YC for Calgary, EG for Edmonton, OW for Ottawa, HZ for Halifax and WG for Winnipeg. Toronto (YZ) and Montréal (UL) just need memorising.</p>
<p>Practise with the <a href="/countries/canada/">Canada airport codes quiz</a>.</p>`,
  },
  {
    slug: 'how-to-memorize-airport-codes',
    title: 'How to Memorise Airport Codes: 7 Proven Tips',
    h1: 'How to memorise airport codes',
    description: 'Practical techniques to learn airport codes fast: start with hubs, learn the patterns, use spaced repetition and quiz yourself daily.',
    answer: 'The fastest way to memorise airport codes is to start with the 50 busiest hubs, learn the common patterns (Canadian Y codes, the filler X, codes from old names), and practise in short daily quiz sessions, reviewing the ones you miss.',
    faqs: [
      ['How long does it take to learn airport codes?', 'Most people can learn the 50 best-known hub codes in a week of short daily sessions.'],
      ['What is the best way to practise?', 'Short, frequent quizzes with immediate feedback work best. Review the codes you missed at the end of each round.'],
    ],
    body: `
<ol>
<li><strong>Start with the hubs.</strong> The <a href="/quizzes/easy/">Easy quiz</a> covers the world's best-known airports. Master these first.</li>
<li><strong>Learn the patterns.</strong> Canadian codes start with Y. An X is often filler (LAX, PDX). Codes from old city names (BOM, LED, PEK) follow a theme.</li>
<li><strong>Learn the stories.</strong> A story sticks better than letters. ORD is Orchard Field; MCO is McCoy Air Force Base. Every airport page has its details.</li>
<li><strong>Group by region.</strong> Learn one region at a time with the <a href="/quizzes/europe/">Europe</a>, <a href="/quizzes/asia/">Asia</a> or <a href="/quizzes/north-america/">North America</a> quizzes.</li>
<li><strong>Practise both directions.</strong> Switch between Code → Airport and Airport → Code modes.</li>
<li><strong>Go typed.</strong> Once multiple choice is easy, use Type the code mode. Recall beats recognition.</li>
<li><strong>Little and often.</strong> Play the <a href="/daily/">Daily Challenge</a> every day and keep your streak alive.</li>
</ol>
<p><strong>Try it now:</strong> our free <a href="/practice/">Learn mode</a> uses spaced repetition, so the codes you miss come back until they stick.</p>`,
  },
  {
    slug: 'how-airport-codes-are-assigned',
    title: 'How Are Airport Codes Assigned? The History of Three-Letter Codes',
    h1: 'How are airport codes assigned?',
    description: 'How IATA assigns three-letter airport codes, why early codes had two letters, and why codes rarely change even when airports or cities are renamed.',
    answer: 'Airport codes are assigned by IATA, usually on request from an airport or airline. A new code must be unique worldwide, so IATA tries to match the city or airport name where the letters are available. Once assigned, codes are rarely changed because they are built into airline and booking systems.',
    faqs: [
      ['Can an airport change its code?', 'It is possible but rare, because a change has to be updated across airline, booking and baggage systems worldwide.'],
      ['Why did early codes have two letters?', 'In the early days of aviation in the US, airports often used two-letter codes taken from weather station identifiers. They moved to three letters as air travel grew.'],
    ],
    body: `
<h2>From two letters to three</h2>
<p>In the 1930s, many US airports used two-letter codes taken from National Weather Service station identifiers. As the number of airports grew, a three-letter system became standard. Some airports kept their two letters and added an X, which is why Los Angeles is <a href="/airports/lax/">LAX</a>.</p>
<h2>Who decides today</h2>
<p>IATA manages the three-letter codes. Because each code is unique, a new airport gets the best available combination, which is not always the obvious one. New airports sometimes reuse a city's familiar code when an old airport closes. Denver's current airport took over DEN from Stapleton, for example.</p>
<h2>Why codes stick</h2>
<p>Codes are embedded in reservation systems, baggage handling and timetables. Changing one costs money and risks confusion, so codes usually survive renamings. That's why you still see Bombay in <a href="/airports/bom/">BOM</a> and Leningrad in <a href="/airports/led/">LED</a>.</p>`,
  },
];
