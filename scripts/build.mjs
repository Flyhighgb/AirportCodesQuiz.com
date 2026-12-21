// Static site generator for airportcodesquiz.com. No dependencies.
// Usage: node scripts/build.mjs   (outputs to dist/)
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { EASY, STORIES, FAQS, WELL_KNOWN, AIRLINES } from '../src/editorial.mjs';
import { ARTICLES } from '../src/learn.mjs';
import { WORLD, EUROPE, US, ASIA, HUBS, DATA_YEAR } from '../src/busiest.mjs';
import { PUZZLE_THEMES } from '../src/puzzles.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist');
const SITE = 'https://www.airportcodesquiz.com';
const NAME = 'Airport Codes Quiz';
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'hello@airportcodesquiz.com';
// email_off stops Cloudflare Email Obfuscation rewriting the link to /cdn-cgi/l/email-protection,
// which crawlers (Ahrefs, Google) report as a broken 404 link.
const emailLink = () => `<!--email_off--><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a><!--/email_off-->`;
// AdSense: set ADSENSE_CLIENT (e.g. ca-pub-1234567890123456) in Cloudflare Pages env vars to switch ads on.
const ADSENSE_CLIENT = process.env.ADSENSE_CLIENT || '';
const ADSENSE_SLOT = process.env.ADSENSE_SLOT || '';
const GA_ID = process.env.GA_ID || '';
// Mobile app store links. Set APP_IOS_URL / APP_ANDROID_URL (Cloudflare Pages env vars) or edit the defaults here.
const APP_IOS_URL = process.env.APP_IOS_URL || 'https://apps.apple.com/app/airport-codes-quiz/id6748875659';
const APP_ANDROID_URL = process.env.APP_ANDROID_URL || 'https://play.google.com/store/apps/details?id=com.amateurgames1.airportcodesquiz';
const HAS_APP = !!(APP_IOS_URL || APP_ANDROID_URL);
const APP_IOS_ID = (APP_IOS_URL.match(/id(\d{6,})/) || [])[1] || '';
function appCardHtml() {
  if (!HAS_APP) return '';
  return `<section class="app-card" id="app"><span class="app-icon" aria-hidden="true"><b>A</b><b>C</b><b>Q</b></span>
<div><h2>Get the Airport Codes Quiz app</h2><p>Take the quiz with you. Available on iPhone and Android.</p></div>
<div class="store-btns">${APP_IOS_URL ? `<a class="store-btn" href="${esc(APP_IOS_URL)}" target="_blank" rel="noopener">Download on the App Store</a>` : ''}${APP_ANDROID_URL ? `<a class="store-btn" href="${esc(APP_ANDROID_URL)}" target="_blank" rel="noopener">Get it on Google Play</a>` : ''}</div></section>`;
}
const TODAY = new Date().toISOString().slice(0, 10);
// Date the page content last really changed. Used for sitemap <lastmod> and dateModified,
// so Google can trust them. Bump it when you change page templates or data, not on every deploy.
const CONTENT_UPDATED = '2026-12-21';
// Cache-busting version for CSS/JS, so returning visitors never get stale styles.
const V = createHash('sha1').update(['src/styles.css', 'src/quiz.js', 'src/map.js', 'src/tricode.js', 'src/learn.js', 'src/sprint.js', 'src/puzzle-core.js', 'src/puzzles.js'].map(f => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', f))).join('')).digest('hex').slice(0, 8);

const airports = JSON.parse(readFileSync(join(ROOT, 'data/airports.json'), 'utf8'));
const byCode = Object.fromEntries(airports.map(a => [a.iata, a]));

const CONTINENTS = {
  NA: { name: 'North America', slug: 'north-america', emoji: '🌎' },
  EU: { name: 'Europe', slug: 'europe', emoji: '🌍' },
  AS: { name: 'Asia', slug: 'asia', emoji: '🌏' },
  AF: { name: 'Africa', slug: 'africa', emoji: '🌍' },
  SA: { name: 'South America', slug: 'south-america', emoji: '🌎' },
  OC: { name: 'Oceania', slug: 'oceania', emoji: '🌏' },
};

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const jsonScript = o => JSON.stringify(o).replace(/</g, '\\u003c');
const plural = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`;
const sitemap = [];

function write(path, html, { sitemap: inMap = true, priority = 0.6 } = {}) {
  const file = path.endsWith('/') ? join(OUT, path, 'index.html') : join(OUT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  if (inMap && path.endsWith('/')) sitemap.push({ loc: SITE + path, priority });
}

function haversine(a, b) {
  const R = 6371, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const countrySlug = {};
for (const a of airports) countrySlug[a.country] = slugify(a.countryName);
const airportUrl = a => `/airports/${a.iata.toLowerCase()}/`;
const place = a => [a.city, a.region && a.region !== a.city ? a.region : '', a.countryName].filter(Boolean).join(', ');
const chip = a => `<a href="${airportUrl(a)}"><span class="code-chip">${a.iata}</span>${esc(a.city)}</a>`;

// ---------- layout ----------
function adSlot() {
  if (!ADSENSE_CLIENT) return '';
  const ins = ADSENSE_SLOT
    ? `<ins class="adsbygoogle" style="display:block" data-ad-client="${ADSENSE_CLIENT}" data-ad-slot="${ADSENSE_SLOT}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script>`
    : '';
  return `<div class="ad-slot wrap">${ins}</div>`;
}

const NAV = [
  ['/quizzes/', 'Quizzes'],
  ['/airports/', 'Airport codes'],
  ['/countries/', 'Countries'],
  ['/puzzles/', 'Puzzles'],
  ['/learn/', 'Learn'],
];

function layout({ path, title, description: rawDesc, body, jsonld = [], ogType = 'website', noindex = false, scripts = [] }) {
  const url = SITE + path;
  const description = rawDesc.length > 160 ? rawDesc.slice(0, 157).replace(/[\s,;:.(]+\S*$/, '') + '…' : rawDesc;
  const nav = NAV.map(([href, label]) => `<a href="${href}"${path.startsWith(href) ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: NAME, url: SITE + '/', potentialAction: { '@type': 'SearchAction', target: SITE + '/airports/{search_term_string}/', 'query-input': 'required name=search_term_string' } },
    ...jsonld,
  ].map(o => `<script type="application/ld+json">${jsonScript(o)}</script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
${noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b1530">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/styles.css?v=${V}">
${APP_IOS_ID ? `<meta name="apple-itunes-app" content="app-id=${APP_IOS_ID}">` : ''}
${HAS_APP ? `<script>window.ACQ_APP=${jsonScript({ ios: APP_IOS_URL, android: APP_ANDROID_URL })}</script>` : ''}
${ADSENSE_CLIENT ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>` : ''}
${GA_ID ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');</script>` : ''}
${ld}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">
<a class="logo" href="/" aria-label="${NAME} home"><span class="logo-mark" aria-hidden="true"><span>A</span><span>C</span><span>Q</span></span>${NAME}</a>
<button class="nav-toggle" aria-expanded="false" aria-label="Menu">☰</button>
<nav class="nav" aria-label="Main">${nav}<a class="cta" href="/daily/">Daily Challenge</a></nav>
</div></header>
<main id="main">
${body}
</main>
<footer class="site-foot"><div class="wrap">
<div class="foot-grid">
<div><a class="logo" href="/"><span class="logo-mark" aria-hidden="true"><span>A</span><span>C</span><span>Q</span></span>${NAME}</a>
<p>The free home of airport code quizzes, games and a complete guide to ${plural(airports.length, 'airport code')}.</p></div>
<div><h4>Play</h4><ul><li><a href="/daily/">Daily Challenge</a></li><li><a href="/daily/tricode/">Tricode puzzle</a></li><li><a href="/practice/">Learn mode</a></li><li><a href="/puzzles/">Airport puzzles</a></li><li><a href="/passport/">Your passport</a></li><li><a href="/quizzes/easy/">Easy quiz</a></li><li><a href="/quizzes/map/">Map quiz</a></li><li><a href="/quizzes/airline-codes/">Airline codes</a></li><li><a href="/quizzes/icao-codes/">ICAO codes</a></li><li><a href="/quizzes/">All quizzes</a></li>${HAS_APP ? '<li><a href="/#app">Get the app</a></li>' : ''}</ul></div>
<div><h4>Explore</h4><ul><li><a href="/airports/">Airport codes A–Z</a></li><li><a href="/countries/">Codes by country</a></li><li><a href="/cities/">Codes by city</a></li><li><a href="/busiest-airports/">Busiest airports</a></li><li><a href="/airport-codes-list/">Download the list</a></li><li><a href="/learn/">Learn</a></li><li><a href="/printable/">Printable quizzes</a></li><li><a href="/embed-quiz/">Embed a quiz</a></li><li><a href="/faq/">FAQ</a></li></ul></div>
<div><h4>About</h4><ul><li><a href="/about/">About us</a></li><li><a href="/contact/">Contact</a></li><li><a href="/privacy/">Privacy policy</a></li><li><a href="/terms/">Terms of use</a></li></ul></div>
</div>
<p class="foot-note">© ${new Date().getFullYear()} ${NAME}. Airport data from <a href="https://ourairports.com/data/" rel="nofollow">OurAirports</a> (public domain). Not affiliated with IATA or ICAO.</p>
</div></footer>
<script src="/quiz.js?v=${V}" defer></script>
${scripts.map(s => `<script src="${s}?v=${V}" defer></script>`).join('')}
</body>
</html>`;
}

function crumbs(items) {
  const html = `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([href, label], i) => i < items.length - 1 ? `<a href="${href}">${esc(label)}</a> › ` : `<span>${esc(label)}</span>`).join('')}</nav>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([href, label], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: SITE + href })) };
  return { html, ld };
}

function faqBlock(faqs, heading = 'Frequently asked questions') {
  const html = `<section class="faq"><h2>${esc(heading)}</h2>${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return { html, ld };
}

// ---------- quizzes ----------
function quizBlock(id, title, pool, { count = 10, daily = false, kind = 'airport', rows = null } = {}) {
  const data = { id, title, count, daily, kind, pool: rows || pool.map(a => daily && easySet.has(a.iata) ? [a.iata, a.name, a.city, a.countryName, 1] : [a.iata, a.name, a.city, a.countryName]) };
  return `<div class="quiz" data-quiz><script type="application/json">${jsonScript(data)}</script>
<noscript><p>This quiz needs JavaScript. You can still study the codes in the list below.</p></noscript></div>`;
}

function quizLd(title, description, path, pool, level) {
  const sample = pool.slice(0, 5);
  return {
    '@context': 'https://schema.org', '@type': 'Quiz', name: title, description, url: SITE + path,
    educationalLevel: level, inLanguage: 'en', isAccessibleForFree: true,
    about: { '@type': 'Thing', name: 'IATA airport codes' },
    provider: { '@type': 'Organization', name: NAME, url: SITE + '/' },
    hasPart: sample.map(a => ({
      '@type': 'Question', eduQuestionType: 'Multiple choice', name: `Which airport has the code ${a.iata}?`,
      acceptedAnswer: { '@type': 'Answer', text: `${a.iata} is ${a.name} in ${place(a)}.` },
    })),
  };
}

function studyTable(pool, limit = 400) {
  const rows = pool.slice(0, limit).map(a => `<tr><td><a href="${airportUrl(a)}">${a.iata}</a></td><td>${esc(a.name)}</td><td>${esc(a.city)}</td><td>${esc(a.countryName)}</td></tr>`).join('');
  return `<div class="table-wrap"><table class="list-table"><thead><tr><th>Code</th><th>Airport</th><th>City</th><th>Country</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

const large = airports.filter(a => a.size === 'large');
const easyPool = EASY.map(c => byCode[c]).filter(Boolean);
const easySet = new Set(EASY);
const QUIZZES = [
  { slug: 'easy', title: 'Easy Airport Codes Quiz', badge: 'easy', emoji: '🛫', blurb: 'The world\'s best-known hubs. Perfect for a warm-up.', pool: easyPool, level: 'Beginner',
    intro: `Start here. These ${easyPool.length} codes cover the airports you hear about most, from ATL and LHR to DXB and SIN.` },
  { slug: 'medium', title: 'Medium Airport Codes Quiz', badge: 'medium', emoji: '✈️', blurb: 'Major international airports beyond the famous hubs.', pool: large.filter(a => !easySet.has(a.iata)), level: 'Intermediate',
    intro: 'Major international airports from every continent. You will know some, and the rest are worth learning.' },
  { slug: 'hard', title: 'Hard Airport Codes Quiz', badge: 'hard', emoji: '🧭', blurb: 'Regional and secondary airports. For true aviation geeks.', pool: airports.filter(a => a.size === 'medium'), level: 'Advanced',
    intro: 'Regional and secondary airports with scheduled flights. Only true aviation geeks score well here.' },
  { slug: 'tricky', title: 'Tricky Airport Codes Quiz: Codes That Don\'t Match the City', badge: 'hard', emoji: '🤔', blurb: 'ORD, MCO, YYZ, BOM… codes with a backstory.', pool: Object.keys(STORIES).map(c => byCode[c]).filter(Boolean), level: 'Intermediate',
    intro: 'Every code in this quiz has a story: an old airport name, a former city name, a filler X or a reserved letter. <a href="/learn/why-airport-codes-dont-match-city-names/">Read the stories</a>.' },
  { slug: 'world', title: 'World Airport Codes Quiz', badge: 'medium', emoji: '🌐', blurb: `All ${large.length.toLocaleString('en-GB')} major airports, worldwide.`, pool: large, level: 'Intermediate',
    intro: 'A random mix of every major international airport in the world.' },
  ...Object.entries(CONTINENTS).map(([code, c]) => {
    let pool = large.filter(a => a.continent === code);
    if (pool.length < 60) pool = airports.filter(a => a.continent === code);
    return { slug: c.slug, title: `${c.name} Airport Codes Quiz`, badge: 'region', emoji: c.emoji, blurb: `${plural(pool.length, 'airport')} across ${c.name}.`, pool, level: 'Intermediate', continent: code,
      intro: `Test yourself on airport codes across ${c.name}. Questions mix airports from ${new Set(pool.map(a => a.country)).size} countries.` };
  }),
];

// ---------- Themed packs ----------
const codesPool = s => s.split(/\s+/).filter(Boolean).map(c => byCode[c]).filter(Boolean);
const FUNNY = [['SUX', 'sucks'], ['BOO', 'boo!'], ['FAT', 'fat'], ['EAT', 'eat'], ['PIE', 'pie'], ['YUM', 'yum'], ['FUN', 'fun'], ['DAD', 'dad'], ['CAT', 'cat'], ['DOG', 'dog'], ['HOG', 'hog'], ['POP', 'pop'], ['PEE', 'pee'], ['DUD', 'dud'], ['GUM', 'gum'], ['BOB', 'Bob'], ['HOT', 'hot'], ['SIN', 'sin'], ['DIE', 'die'], ['MAD', 'mad'], ['BUD', 'bud'], ['ART', 'art'], ['DUB', 'dub'], ['BED', 'bed'], ['ZAG', 'zig-zag'], ['BOS', 'boss'], ['ORK', 'orc']].filter(([c]) => byCode[c]);
const PACKS = [
  { slug: 'holiday-airports', pack: true, title: 'Holiday Airport Codes Quiz: Beach and Sun Hotspots', badge: 'easy', emoji: '🏖️', blurb: 'PMI, AGP, FAO, CUN, DPS… the codes on your holiday boarding pass.', level: 'Beginner',
    pool: codesPool('PMI AGP ALC FAO TFS LPA ACE FUE IBZ MAH HER RHO CFU KGS ZTH JTR JMK DLM AYT BJV LCA PFO MLA NCE SPU DBV TIV OLB CAG CTA NAP PSA CUN PUJ MBJ SJD PVR HNL OGG DPS HKT USM KBV MLE MRU SEZ DXB BKK CMB GOI ZNZ HRG SSH RAK BGI ANU UVF NAS'),
    intro: 'Mallorca is PMI, Malaga is AGP and Faro is FAO. Test yourself on the codes of the most popular beach and sun destinations, from the Canaries and the Greek islands to Cancún, Bali and the Maldives.' },
  { slug: 'ski-airports', pack: true, title: 'Ski Airport Codes Quiz: Gateways to the Slopes', badge: 'medium', emoji: '⛷️', blurb: 'GVA, INN, SZG, EGE, ASE… the airports skiers fly into.', level: 'Intermediate',
    pool: codesPool('GVA SZG INN GNB CMF TRN BZO EGE ASE HDN JAC SUN MTJ BZN SLC RNO YYC YLW CTS ZQN'),
    intro: 'Geneva (GVA) for the French Alps, Innsbruck (INN) and Salzburg (SZG) for Austria, Eagle (EGE) for Vail and Aspen (ASE) for, well, Aspen. How many ski gateway codes do you know?' },
  { slug: 'island-airports', pack: true, title: 'Island Airport Codes Quiz', badge: 'medium', emoji: '🏝️', blurb: 'From SXM and SBH to BOB and RAR: airports on islands.', level: 'Intermediate',
    pool: codesPool('SXM SBH MLE PPT BOB HNL OGG KOA LIH JTR JMK MLA IBZ MAH TFS LPA PDL FNC KEF GUM NAN RAR SEZ MRU ZNZ DPS LGK USM HKT BDA NAS GCM AUA CUR BGI ANU UVF STT SJU PMI CFU RUN'),
    intro: 'Island airports, from Caribbean favourites like Sint Maarten (SXM) and St Barts (SBH) to Bora Bora (BOB), Rarotonga (RAR) and the Azores (PDL).' },
  { slug: 'airline-hubs', pack: true, title: 'Airline Hub Airport Codes Quiz', badge: 'medium', emoji: '🛬', blurb: 'The home bases of the world\'s big airlines: ATL, DXB, IST, DOH…', level: 'Intermediate',
    pool: Object.keys(HUBS).map(c => byCode[c]).filter(Boolean),
    intro: 'Every airport in this quiz is a main base for a major airline: Delta at ATL, Emirates at DXB, Turkish Airlines at IST, Qatar Airways at DOH. Name the airport behind each hub code.',
    extra: () => `<section class="section"><h2>Which airlines are based where?</h2><div class="table-wrap"><table class="list-table"><thead><tr><th>Code</th><th>Airport</th><th>Main airlines</th></tr></thead><tbody>${Object.entries(HUBS).filter(([c]) => byCode[c]).map(([c, al]) => `<tr><td><a class="code-chip" href="${airportUrl(byCode[c])}">${c}</a></td><td>${esc(byCode[c].name)}</td><td>${esc(al.join(', '))}</td></tr>`).join('')}</tbody></table></div></section>` },
  { slug: 'funny-airport-codes', pack: true, title: 'Funny Airport Codes Quiz: Codes That Spell Words', badge: 'easy', emoji: '😂', blurb: 'SUX, BOO, FAT, PIE, YUM… real airport codes that spell words.', level: 'Beginner',
    pool: FUNNY.map(([c]) => byCode[c]),
    intro: 'Sioux City really is SUX, Bodø is BOO and Fresno is FAT. Every code here is a real airport code that spells a word. Can you match them to the right airport?',
    extra: () => `<section class="section"><h2>Real airport codes that spell words</h2><div class="table-wrap"><table class="list-table"><thead><tr><th>Code</th><th>Reads as</th><th>Airport</th></tr></thead><tbody>${FUNNY.map(([c, w]) => `<tr><td><a class="code-chip" href="${airportUrl(byCode[c])}">${c}</a></td><td>${esc(w)}</td><td>${esc(byCode[c].name)}, ${esc(byCode[c].countryName)}</td></tr>`).join('')}</tbody></table></div>
<p>Sioux City is the best-known case: the airport once asked to change SUX, then embraced it and now sells "Fly SUX" merchandise. For codes with a history rather than a pun, try the <a href="/quizzes/tricky/">tricky codes quiz</a>.</p></section>` },
];
QUIZZES.push(...PACKS);

// ---------- pages ----------
function quizPage(q) {
  const path = `/quizzes/${q.slug}/`;
  const desc = `Free ${q.title.replace(/:.*/, '').toLowerCase()} with ${plural(q.pool.length, 'airport')}. Multiple choice or typed answers, instant feedback and a full study list of codes.`;
  const c = crumbs([['/', 'Home'], ['/quizzes/', 'Quizzes'], [path, q.title.replace(/:.*/, '')]]);
  const faqs = [
    [`How many questions are in the ${q.title.replace(/:.*/, '')}?`, `Each round has 10 questions drawn at random from ${plural(q.pool.length, 'airport')}, so every round is different.`],
    ['Can I type the answers instead of multiple choice?', 'Yes. Choose "Type the code" before you start for the hardest mode, which also earns bonus points.'],
    ['How is the score calculated?', 'Each correct answer earns 100 points, plus up to 50 for speed, a bonus for answer streaks, and 50 extra in typed mode.'],
  ];
  const f = faqBlock(faqs);
  const others = (q.pack ? QUIZZES.filter(o => o.pack && o.slug !== q.slug).concat(QUIZZES.slice(0, 2)) : QUIZZES.filter(o => o.slug !== q.slug)).slice(0, 6);
  const body = `
<section class="hero"><div class="wrap">
${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}
<div class="hero-grid">
<div><span class="eyebrow">${esc(q.level)} quiz</span><h1>${esc(q.title)}</h1><p class="lede">${q.intro}</p>
<p class="lede">${plural(q.pool.length, 'airport')} · 10 questions per round · 3 game modes</p></div>
<div>${quizBlock(q.slug, q.title.replace(/:.*/, ''), q.pool)}</div>
</div></div></section>
${adSlot()}
<div class="wrap">
<section class="section"><h2>Codes in this quiz</h2>
<p>Study the list, then play again. Each code links to its airport page with the ICAO code, location and the story behind the letters.</p>
${studyTable(q.pool)}
${q.pool.length > 400 ? `<p class="muted">Showing 400 of ${q.pool.length.toLocaleString('en-GB')} airports. Browse every code in the <a href="/airports/">A–Z list</a>.</p>` : ''}
</section>
${q.extra ? q.extra() : ''}
${f.html}
<section class="section"><h2>More quizzes</h2><div class="cards">${others.map(quizCard).join('')}</div></section>
</div>`;
  const short = q.title.replace(/:.*/, '');
  write(path, layout({ path, title: (q.slug === 'tricky' || q.slug === 'funny-airport-codes') ? q.title : `${short}: Free Online Quiz | ${NAME}`, description: desc, body, jsonld: [quizLd(q.title, desc, path, q.pool, q.level), c.ld, f.ld] }), { priority: 0.9 });
}

function quizCard(q) {
  return `<a class="card" href="${q.href || `/quizzes/${q.slug}/`}"><span class="emoji" aria-hidden="true">${q.emoji}</span><h3>${esc(q.title.replace(/:.*/, ''))}</h3><p>${esc(q.blurb)}</p><span class="badge ${q.badge}">${q.badge === 'region' ? 'Region' : q.badge}</span></a>`;
}

function homePage() {
  const path = '/';
  const board = EASY.slice(0, 7).map(c => byCode[c]).map(a => `<div class="board-row"><a class="c" href="${airportUrl(a)}">${a.iata}</a><span>${esc(a.city)}</span><span class="s">ON TIME</span></div>`).join('');
  const f = faqBlock([[
    'What is the IATA airport codes quiz?',
    `It is a free online quiz on the three-letter IATA airport codes printed on boarding passes and bag tags, such as LHR for London Heathrow and JFK for New York. You see a code and pick or type the airport, or the other way round. It covers ${airports.length.toLocaleString('en-GB')} airports, with a Daily Challenge, quizzes by difficulty and region, and a US airport codes quiz for every state.`,
  ], ...FAQS.slice(0, 5)]);
  const storyChips = Object.keys(STORIES).slice(0, 18).map(c => byCode[c]).filter(Boolean).map(a => `<li>${chip(a)}</li>`).join('');
  const desc = `Free IATA airport codes quiz with ${plural(airports.length, 'airport')}. Play the Daily Challenge, US airport codes and world quizzes by region and difficulty, and look up any code.`;
  const body = `
<section class="hero"><div class="wrap hero-grid">
<div>
<span class="eyebrow">Free · No sign-up · ${airports.length.toLocaleString('en-GB')} airports</span>
<h1>How well do you know your airport codes?</h1>
<p class="lede">LHR, JFK, ORD, YYZ… Test yourself with the internet's most complete IATA airport codes quiz. Play the Daily Challenge, pick a region, or look up the story behind any code.</p>
<div class="btn-row"><a class="btn btn-primary btn-lg" href="/daily/">Play today's challenge</a><a class="btn btn-ghost btn-lg" style="color:#fff;border-color:#3a4f8f" href="/quizzes/">Browse quizzes</a></div>
<div class="board" style="margin-top:28px" aria-label="Popular airport codes"><div class="board-row head"><span>CODE</span><span>DESTINATION</span><span class="s">STATUS</span></div>${board}</div>
</div>
<div>${quizBlock('home', 'Airport Codes Quiz', easyPool)}</div>
</div></section>
<div class="wrap">
<div class="stat-row">
<div class="stat"><strong>${airports.length.toLocaleString('en-GB')}</strong><span>airport codes</span></div>
<div class="stat"><strong>${new Set(airports.map(a => a.country)).size}</strong><span>countries</span></div>
<div class="stat"><strong>${QUIZZES.length + SPECIAL.length - 1 + bigStates.length}</strong><span>quizzes</span></div>
<div class="stat"><strong>1</strong><span>new challenge every day</span></div>
</div>
<section class="section"><h2>Pick your quiz</h2><p>By difficulty, by region, or the codes that make no sense at all. In the US? Try the <a href="/countries/united-states/">US airport codes quiz</a> or a <a href="/quizzes/#states">quiz for your state</a>.</p>
<div class="cards">${[...SPECIAL, ...QUIZZES].map(quizCard).join('')}</div></section>
<section class="section"><h2>Airport puzzles</h2><p>Word searches and crosswords for aviation fans, free to play or print. <a href="/puzzles/">All airport puzzles →</a></p>
<div class="cards"><a class="card" href="/puzzles/word-search/daily/"><span class="emoji" aria-hidden="true">🔎</span><h3>Daily word search</h3><p>12 hidden cities, airports or airlines. New every day.</p></a><a class="card" href="/puzzles/crossword/daily/"><span class="emoji" aria-hidden="true">✏️</span><h3>Daily crossword</h3><p>A mini crossword with clues built on airport codes.</p></a><a class="card" href="/puzzles/word-search/busiest-airports/"><span class="emoji" aria-hidden="true">🌐</span><h3>Busiest airports word search</h3><p>Atlanta, Dubai, Tokyo, London… find them all.</p></a></div></section>
${adSlot()}
<section class="section"><h2>Codes with a story</h2><p>Why is Chicago ORD and Orlando MCO? Tap a code to find out.</p><ul class="chips">${storyChips}</ul></section>
${appCardHtml()}
<section class="section"><h2>Cities with more than one airport</h2><p>London has six airport codes and New York three. Which is which?</p><ul class="chips">${METROS.slice(0, 16).map(m => `<li><a href="${cityUrl(m)}">${esc(m.city)} <span class="muted">(${m.aps.map(x => x.iata).join(' ')})</span></a></li>`).join('')}</ul><p><a href="/cities/">All city airport codes →</a></p></section>
<section class="section"><h2>Learn the codes</h2><div class="cards">${ARTICLES.map(a => `<a class="card" href="/learn/${a.slug}/"><h3>${esc(a.h1)}</h3><p>${esc(a.description.slice(0, 120))}…</p></a>`).join('')}</div></section>
<section class="section"><h2>Look up any airport code</h2><p>Browse all ${airports.length.toLocaleString('en-GB')} airports alphabetically or by country.</p>
<div class="az">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => `<a href="/airports/starting-with-${l.toLowerCase()}/">${l}</a>`).join('')}</div></section>
${f.html}
</div>`;
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: NAME, url: SITE + '/', logo: SITE + '/apple-touch-icon.png' };
  write(path, layout({ path, title: 'Airport Codes Quiz: Test Your Knowledge of IATA Airport Codes', description: desc, body, jsonld: [org, quizLd('IATA Airport Codes Quiz', desc, path, easyPool, 'Beginner'), f.ld] }), { priority: 1.0 });
}

function dailyPage() {
  const path = '/daily/';
  const pool = [...easyPool, ...WELL_KNOWN.map(c => byCode[c]).filter(Boolean)];
  const desc = 'A new set of 10 airport codes every day, the same for everyone. Keep your streak going and share your score.';
  const c = crumbs([['/', 'Home'], [path, 'Daily Challenge']]);
  const f = faqBlock([
    ['When does the Daily Challenge reset?', 'A new challenge starts every day at midnight UTC (midnight in London in winter, 1am in summer).'],
    ['Does everyone get the same codes?', 'Yes. Every player gets the same 10 codes each day, so you can compare scores with friends.'],
    ['How do streaks work?', 'Play on consecutive days to build your streak. Your streak is stored on your device, so use the same browser.'],
  ]);
  const body = `
<section class="hero"><div class="wrap">${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}<div class="hero-grid">
<div><span class="eyebrow">New every day</span><h1>Daily Airport Codes Challenge</h1><p class="lede">${desc}</p><p class="lede">Can you get a perfect 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩?</p></div>
<div>${quizBlock('daily', 'Daily Challenge', pool, { daily: true })}</div>
</div></div></section>
${adSlot()}
<div class="wrap">
<p style="margin-top:20px"><a href="/daily/tricode/">🟩 Also try today's Tricode puzzle: guess the code in 6 tries →</a></p>
<p><a href="/daily/archive/">Missed a day? Play past challenges →</a></p>
${appCardHtml()}
<section class="section"><h2>Warm up first</h2><div class="cards">${QUIZZES.slice(0, 4).map(quizCard).join('')}</div></section>
${f.html}</div>`;
  const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Daily Airport Codes Challenge', applicationCategory: 'GameApplication', operatingSystem: 'Any', url: SITE + path, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
  write(path, layout({ path, title: `Daily Airport Codes Challenge | ${NAME}`, description: desc, body, jsonld: [app, c.ld, f.ld] }), { priority: 0.9 });
}

function quizzesHub() {
  const path = '/quizzes/';
  const c = crumbs([['/', 'Home'], [path, 'Quizzes']]);
  const bigCountries = Object.entries(airports.reduce((m, a) => (m[a.country] = (m[a.country] || 0) + 1, m), {})).sort((x, y) => y[1] - x[1]).slice(0, 24);
  const body = `<div class="wrap">${c.html}
<h1>Airport codes quizzes</h1>
<p class="lede">Every IATA airport codes quiz here is free, has three game modes and draws 10 random questions, so no two rounds are the same. Looking for the US? Start with the <a href="/countries/united-states/">US airport codes quiz</a> or pick a state below.</p>
<h2>Game modes</h2><div class="cards">${SPECIAL.map(quizCard).join('')}</div>
<h2>By difficulty</h2><div class="cards">${QUIZZES.filter(q => !q.continent && !q.pack && q.slug !== 'world').map(quizCard).join('')}</div>
<h2>Themed packs</h2><div class="cards">${PACKS.map(quizCard).join('')}</div>
<h2>By region</h2><div class="cards">${QUIZZES.filter(q => q.continent || q.slug === 'world').map(quizCard).join('')}</div>
${adSlot()}
<h2>By country</h2><p>Every country page has its own quiz and a full list of codes.</p>
<ul class="chips">${bigCountries.map(([cc, n]) => `<li><a href="/countries/${countrySlug[cc]}/">${esc(byCountry[cc][0].countryName)} <span class="muted">(${n})</span></a></li>`).join('')}</ul>
<p><a href="/countries/">See all countries →</a></p>
<h2 id="states">By US state</h2><p>Play the <a href="/countries/united-states/">full US airport codes quiz</a>, or narrow it down to one state.</p>${stateChips()}
<h2>Daily Challenge</h2><p>Ten codes, once a day, the same for everyone. <a href="/daily/">Play today's challenge</a> or catch up on <a href="/daily/archive/">past challenges</a>.</p>
<h2>Puzzles</h2><p>Prefer a puzzle? Try an <a href="/puzzles/word-search/">airport word search</a>, an <a href="/puzzles/crossword/">airport crossword</a> or the <a href="/puzzles/">daily puzzles</a>.</p>
<h2>Printable and embeddable</h2><p><a href="/printable/">Printable quiz sheets</a> with answer keys, and quizzes you can <a href="/embed-quiz/">embed on your own site</a>.</p>
</div>`;
  write(path, layout({ path, title: `Airport Codes Quizzes: By Region, Country & Difficulty | ${NAME}`, description: 'Free IATA airport codes quizzes by difficulty, region and country, a US airport codes quiz for every state, plus a Daily Challenge.', body, jsonld: [c.ld] }), { priority: 0.9 });
}

const byCountry = {};
for (const a of airports) (byCountry[a.country] ||= []).push(a);

function countryPages() {
  const list = Object.entries(byCountry).sort((x, y) => x[1][0].countryName.localeCompare(y[1][0].countryName));
  for (const [cc, aps] of list) {
    const name = aps[0].countryName;
    const slug = countrySlug[cc];
    const path = `/countries/${slug}/`;
    const sorted = [...aps].sort((x, y) => (x.size === y.size ? x.city.localeCompare(y.city) : x.size === 'large' ? -1 : 1));
    const hasQuiz = aps.length >= 6;
    const c = crumbs([['/', 'Home'], ['/countries/', 'Countries'], [path, name]]);
    const top = sorted.slice(0, 3).map(a => `${a.iata} (${a.city})`).join(', ');
    const desc = cc === 'US'
      ? `Free US airport codes quiz: test yourself on all ${aps.length} United States airport codes, or play a quiz for your state. Main airports: ${top}.`
      : `All ${plural(aps.length, 'airport code')} in ${name}${hasQuiz ? ', plus a free quiz' : ''}. Main airports: ${top}.`;
    const f = faqBlock([
      ...(cc === 'US' ? [['What is the US airport codes quiz?', `A free quiz on the three-letter IATA codes of the ${aps.length} US airports with scheduled flights, from ATL and LAX to small regional fields. Pick multiple choice or type your answers, and there is a separate quiz for every state with five or more airports.`]] : []),
      [`How many airports with scheduled flights are there in ${name}?`, `We list ${plural(aps.length, 'airport')} in ${name} with scheduled passenger service and an IATA code.`],
      [`What are the main airport codes in ${name}?`, `The main airports in ${name} include ${sorted.slice(0, 5).map(a => `${a.iata} (${a.name})`).join(', ')}.`],
    ], `${name} airport codes FAQ`);
    const regions = [...new Set(aps.map(a => a.region).filter(Boolean))];
    const isUS = cc === 'US';
    const quizName = isUS ? 'US Airport Codes Quiz' : `${name} Airport Codes Quiz`;
    const body = hasQuiz ? `
<section class="hero"><div class="wrap">${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}<div class="hero-grid">
<div><span class="eyebrow">Country quiz</span><h1>${esc(name)} airport codes</h1><p class="lede">${esc(desc)}</p></div>
<div>${quizBlock('country-' + cc.toLowerCase(), quizName, aps)}</div></div></div></section>
${adSlot()}<div class="wrap">` : `<div class="wrap">${c.html}<h1>${esc(name)} airport codes</h1><p class="lede">${esc(desc)}</p>`;
    const rest = `
<section class="section"><h2>All airport codes in ${esc(name)}</h2>
<p class="answer">${esc(name)} has ${plural(aps.length, 'airport')} with scheduled flights and an IATA code. The busiest-type airports are ${esc(top)}.</p>
${studyTable(sorted, 1000)}</section>
${cc === 'US' ? `<section class="section" id="states"><h2>US airport codes by state</h2><p>Every state with five or more airports has its own quiz.</p>${stateChips()}</section>` : ''}
${regions.length > 1 && regions.length < 60 && cc !== 'US' ? `<p class="muted">Regions covered: ${esc(regions.sort().join(', '))}.</p>` : ''}
${f.html}
<p><a href="/quizzes/${CONTINENTS[aps[0].continent]?.slug || 'world'}/">Try the ${CONTINENTS[aps[0].continent]?.name || 'World'} airport codes quiz →</a></p>
</div>`;
    const ld = [c.ld, f.ld];
    if (hasQuiz) ld.push(quizLd(quizName, desc, path, sorted, 'Intermediate'));
    const title = isUS ? `US Airport Codes Quiz: All ${aps.length} United States Airports | ${NAME}` : `${name} Airport Codes: All ${aps.length} Airports${hasQuiz ? ' + Quiz' : ''} | ${NAME}`;
    write(path, layout({ path, title, description: desc, body: body + rest, jsonld: ld }), { priority: aps.length > 20 ? 0.8 : 0.5 });
  }
  // index
  const path = '/countries/';
  const c = crumbs([['/', 'Home'], [path, 'Countries']]);
  const byCont = {};
  for (const [cc, aps] of list) (byCont[aps[0].continent] ||= []).push([cc, aps]);
  const body = `<div class="wrap">${c.html}<h1>Airport codes by country</h1><p class="lede">Choose a country to see every airport code and play its quiz.</p>
${Object.entries(CONTINENTS).map(([k, ct]) => `<h2>${ct.emoji} ${ct.name}</h2><ul class="chips">${(byCont[k] || []).map(([cc, aps]) => `<li><a href="/countries/${countrySlug[cc]}/">${esc(aps[0].countryName)} <span class="muted">(${aps.length})</span></a></li>`).join('')}</ul>`).join('')}
</div>`;
  write(path, layout({ path, title: `Airport Codes by Country: Lists & Quizzes for ${list.length} Countries | ${NAME}`, description: `Airport code lists and quizzes for ${list.length} countries, from the United States and United Kingdom to China and Brazil.`, body, jsonld: [c.ld] }), { priority: 0.8 });
}

function airportTitle(a) {
  const city = a.city.split(/[\/(,]/)[0].trim();
  const cityIn = norm(a.name).includes(norm(city));
  const sn = a.name.replace(/International Airport$/, 'International').replace(/ Airport$/, '');
  const lead = `${a.iata} Airport Code: `;
  const options = [
    `${lead}${a.name}${cityIn ? '' : ` (${city})`} | ${NAME}`, `${lead}${a.name}${cityIn ? '' : ` (${city})`}`,
    `${lead}${sn}${cityIn ? '' : ` (${city})`}`, `${lead}${a.name}`, `${lead}${sn}`, `${lead}${city}`,
  ];
  return options.find(t => t.length <= 62) || options[options.length - 1];
}

function airportPages() {
  for (const a of airports) {
    const path = airportUrl(a);
    const near = airports.filter(b => b !== a).map(b => [b, haversine(a, b)]).sort((x, y) => x[1] - y[1]).slice(0, 8);
    const sameCity = near.filter(([b, d]) => d < 80 && b.city === a.city).map(([b]) => b);
    const story = STORIES[a.iata];
    const ins = insights(a);
    const bf = busyFacts(a);
    const cont = CONTINENTS[a.continent];
    const c = crumbs([['/', 'Home'], ['/airports/', 'Airport codes'], [`/countries/${countrySlug[a.country]}/`, a.countryName], [path, a.iata]]);
    const answer = `${a.iata} is the IATA airport code for ${a.name} in ${place(a)}.${a.icao ? ` Its ICAO code is ${a.icao}.` : ''}${bf.rank ? ` It is ${bf.rank.text}${bf.rank.detail ? `, with ${bf.rank.detail}` : ''}.` : bf.us ? ` It is ${bf.us.text}.` : ''}${bf.centre ? ' ' + centreText(a, bf.centre) : ''}`;
    const faqs = [
      [`What airport is ${a.iata}?`, `${a.iata} is ${a.name}, located in ${place(a)}.`],
      ...(a.icao ? [[`What is the ICAO code for ${a.iata}?`, `The ICAO code for ${a.name} is ${a.icao}.`]] : []),
      [`What city is ${a.iata} airport in?`, `${a.iata} serves ${a.city}${a.countryName ? ', ' + a.countryName : ''}.`],
      ...(bf.centre ? [[`How far is ${a.iata} airport from ${bf.centre.name} city centre?`, `${centreText(a, bf.centre)} Actual travel distance by road or rail is longer.`]] : []),
      ...(bf.hubs ? [[`Which airlines are based at ${a.iata}?`, `${a.name} is a hub or home base for ${bf.hubs.length > 1 ? bf.hubs.slice(0, -1).join(', ') + ' and ' + bf.hubs[bf.hubs.length - 1] : bf.hubs[0]}.`]] : []),
      ...(bf.rank || bf.us ? [[`How busy is ${a.iata}?`, `${a.iata} is ${(bf.rank || bf.us).text}${(bf.rank || bf.us).detail ? `, with ${(bf.rank || bf.us).detail}` : ''} (source: ${(bf.rank || bf.us).src}).${bf.rank && bf.us ? ` It is also ${bf.us.text}.` : ''}`]] : []),
      ...(story ? [[`Why is ${a.name} ${a.iata}?`, story]] : []),
      ...(sameCity.length ? [[`What other airports serve ${a.city}?`, `${a.city} is also served by ${sameCity.map(b => `${b.name} (${b.iata})`).join(', ')}.`]] : []),
    ];
    const f = faqBlock(faqs, `${a.iata} airport code FAQ`);
    const miniPool = [a, ...near.map(([b]) => b)];
    const desc = `${a.iata} is the airport code for ${a.name}, ${place(a)}.${a.icao ? ` ICAO: ${a.icao}.` : ''} Location, nearby airports${story ? ', the story behind the code' : ''} and a quick quiz.`;
    const airportLd = {
      '@context': 'https://schema.org', '@type': 'Airport', name: a.name, iataCode: a.iata, ...(a.icao ? { icaoCode: a.icao } : {}),
      url: SITE + path, geo: { '@type': 'GeoCoordinates', latitude: a.lat, longitude: a.lon },
      address: { '@type': 'PostalAddress', addressLocality: a.city, ...(a.region ? { addressRegion: a.region } : {}), addressCountry: a.country },
      ...(a.wiki ? { sameAs: [a.wiki] } : {}),
    };
    const body = `<div class="wrap">${c.html}
<div class="two-col"><div>
<h1>${a.iata} airport code: ${esc(a.name)}</h1>
<p class="answer">${esc(answer)}</p>
<div class="tiles tiles-lg" aria-hidden="true">${a.iata.split('').map((ch, i) => `<span class="tile" style="animation-delay:${i * 90}ms">${ch}</span>`).join('')}</div>
<table class="facts">
<tr><th>IATA code</th><td><strong>${a.iata}</strong></td></tr>
${a.icao ? `<tr><th>ICAO code</th><td>${esc(a.icao)}</td></tr>` : ''}
<tr><th>Airport name</th><td>${esc(a.name)}</td></tr>
<tr><th>City</th><td>${esc(a.city)}</td></tr>
${a.region ? `<tr><th>Region</th><td>${esc(a.region)}</td></tr>` : ''}
<tr><th>Country</th><td><a href="/countries/${countrySlug[a.country]}/">${esc(a.countryName)}</a></td></tr>
<tr><th>Continent</th><td>${cont ? `<a href="/quizzes/${cont.slug}/">${cont.name}</a>` : a.continent}</td></tr>
<tr><th>Coordinates</th><td><a href="https://www.openstreetmap.org/?mlat=${a.lat}&amp;mlon=${a.lon}#map=12/${a.lat}/${a.lon}" rel="nofollow noopener" target="_blank">${a.lat}, ${a.lon}</a></td></tr>
${a.elev !== null ? `<tr><th>Elevation</th><td>${a.elev.toLocaleString('en-GB')} ft (${Math.round(a.elev * 0.3048).toLocaleString('en-GB')} m)</td></tr>` : ''}
<tr><th>Airport type</th><td>${a.size === 'large' ? 'Major international airport' : 'Regional airport'} with scheduled passenger flights</td></tr>
</table>
${bf.rank || bf.us || bf.centre || bf.hubs ? `<section class="glance" style="margin-top:24px"><h2>${a.iata} at a glance</h2><ul class="fact-list">
${bf.rank ? `<li>📈 <a href="${bf.rank.href}">${bf.rank.text[0].toUpperCase() + bf.rank.text.slice(1)}</a>${bf.rank.detail ? `: ${bf.rank.detail}` : ''}.</li>` : ''}
${bf.us ? `<li>🇺🇸 <a href="${bf.us.href}">${bf.us.text[0].toUpperCase() + bf.us.text.slice(1)}</a>: ${bf.us.detail}.</li>` : ''}
${bf.centre ? `<li>📍 ${centreText(a, bf.centre)}</li>` : ''}
${bf.hubs ? `<li>✈️ Hub or home base for ${bf.hubs.map(n => airlineCode[n.replace(/ \(.*\)/, '')] ? `<a href="/quizzes/airline-codes/">${esc(n)} (${airlineCode[n.replace(/ \(.*\)/, '')]})</a>` : esc(n)).join(', ')}.</li>` : ''}
${metroOf[a.iata] ? `<li>🏙️ One of ${metroOf[a.iata].aps.length} airports serving ${esc(metroOf[a.iata].city)}: <a href="${cityUrl(metroOf[a.iata])}">compare them</a>.</li>` : ''}
</ul>${bf.rank || bf.us ? `<p class="muted" style="font-size:.85rem">Traffic figures: ${esc([bf.rank?.src, bf.us?.src].filter(Boolean).join('; '))}.</p>` : ''}</section>` : ''}
<section class="insights" style="margin-top:24px"><h2>Decoding ${a.iata}</h2><p class="breakdown">${ins.breakdown}</p>
${ins.facts.length ? `<ul class="fact-list">${ins.facts.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</section>
${story ? `<section class="story" style="margin-top:24px"><h2>Why is it ${a.iata}?</h2><p>${esc(story)}</p></section>` : ''}
${metroOf[a.iata] ? `<section style="margin-top:24px"><h2>Other ${esc(metroOf[a.iata].city)} airports</h2><p>${a.iata} is one of ${metroOf[a.iata].aps.length} airports serving ${esc(metroOf[a.iata].city)}${metroOf[a.iata].metro ? `, all covered by the city code <strong>${metroOf[a.iata].metro}</strong>` : ''}. <a href="${cityUrl(metroOf[a.iata])}">All ${esc(metroOf[a.iata].city)} airport codes</a>.</p><ul class="chips">${metroOf[a.iata].aps.filter(b => b !== a).map(b => `<li>${chip(b)}</li>`).join('')}</ul></section>` : ''}
${ins.confused.length ? `<section style="margin-top:24px"><h2>Don't confuse ${a.iata} with…</h2><p class="muted">These codes are just one letter different.</p><ul class="chips">${ins.confused.map(b => `<li>${chip(b)}</li>`).join('')}</ul></section>` : ''}
</div>
<aside>
<div class="aside-box"><h3>Quick quiz: ${esc(a.city)} area</h3><p class="muted" style="font-size:.9rem">5 questions on ${a.iata} and its neighbours.</p></div>
${quizBlock('near-' + a.iata.toLowerCase(), `${a.iata} area quiz`, miniPool, { count: 5 })}
</aside></div>
${adSlot()}
<section class="section"><h2>Airports near ${a.iata}</h2>
<div class="table-wrap"><table class="list-table"><thead><tr><th>Code</th><th>Airport</th><th>City</th><th>Distance</th></tr></thead><tbody>
${near.map(([b, d]) => `<tr><td><a href="${airportUrl(b)}">${b.iata}</a></td><td>${esc(b.name)}</td><td>${esc(b.city)}, ${esc(b.countryName)}</td><td>${Math.round(d).toLocaleString('en-GB')} km</td></tr>`).join('')}
</tbody></table></div></section>
${f.html}
<section class="section"><h2>Test yourself</h2><div class="cards">
${byCountry[a.country].length >= 6 ? `<a class="card" href="/countries/${countrySlug[a.country]}/"><h3>${esc(a.countryName)} airport codes quiz</h3><p>${plural(byCountry[a.country].length, 'airport')}</p></a>` : ''}
${cont ? `<a class="card" href="/quizzes/${cont.slug}/"><h3>${cont.name} airport codes quiz</h3><p>Codes across ${cont.name}</p></a>` : ''}
<a class="card" href="/daily/"><h3>Daily Challenge</h3><p>10 new codes every day</p></a>
</div></section>
</div>`;
    write(path, layout({ path, title: airportTitle(a), description: desc, body, jsonld: [airportLd, c.ld, f.ld] }), { priority: a.size === 'large' ? 0.7 : 0.5 });
  }
}

function airportIndex() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const az = cur => `<div class="az">${letters.map(l => `<a href="/airports/starting-with-${l.toLowerCase()}/"${l === cur ? ' style="background:#ffb703"' : ''}>${l}</a>`).join('')}</div>`;
  const path = '/airports/';
  const c = crumbs([['/', 'Home'], [path, 'Airport codes']]);
  const body = `<div class="wrap">${c.html}<h1>Airport codes A–Z</h1>
<p class="lede">Every one of the ${airports.length.toLocaleString('en-GB')} airports with scheduled passenger flights and an IATA code. Choose a letter, or jump to a famous code.</p>
${az()}
<p><a href="/busiest-airports/">Busiest airports in the world</a> · <a href="/cities/">Cities with more than one airport</a> · <a href="/airport-codes-list/">Download the full list (CSV)</a></p>
<h2>Popular airport codes</h2><ul class="chips">${easyPool.map(a => `<li>${chip(a)}</li>`).join('')}</ul>
<h2>Codes with a story</h2><ul class="chips">${Object.keys(STORIES).map(k => byCode[k]).filter(Boolean).map(a => `<li>${chip(a)}</li>`).join('')}</ul>
</div>`;
  write(path, layout({ path, title: `Airport Codes A–Z: Complete List of ${airports.length.toLocaleString('en-GB')} IATA Codes | ${NAME}`, description: `Complete A–Z list of ${airports.length.toLocaleString('en-GB')} IATA airport codes with airport names, cities, countries and ICAO codes.`, body, jsonld: [c.ld] }), { priority: 0.9 });
  for (const l of letters) {
    const p = `/airports/starting-with-${l.toLowerCase()}/`;
    const list = airports.filter(a => a.iata[0] === l);
    const cc = crumbs([['/', 'Home'], [path, 'Airport codes'], [p, `Codes starting with ${l}`]]);
    const b = `<div class="wrap">${cc.html}<h1>Airport codes starting with ${l}</h1><p class="lede">${plural(list.length, 'airport code')} beginning with ${l}, from ${list[0]?.iata} to ${list[list.length - 1]?.iata}.</p>${az(l)}
<section class="section">${studyTable(list, 1000)}</section></div>`;
    write(p, layout({ path: p, title: `Airport Codes Starting With ${l}: ${list.length} IATA Codes | ${NAME}`, description: `All ${list.length} IATA airport codes starting with the letter ${l}, with airport name, city and country.`, body: b, jsonld: [cc.ld] }), { priority: 0.6 });
  }
}

function learnPages() {
  for (const art of ARTICLES) {
    const path = `/learn/${art.slug}/`;
    const c = crumbs([['/', 'Home'], ['/learn/', 'Learn'], [path, art.h1]]);
    const f = faqBlock(art.faqs);
    const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: art.title, description: art.description, url: SITE + path, datePublished: '2026-12-12', dateModified: CONTENT_UPDATED, author: { '@type': 'Organization', name: NAME, url: SITE + '/about/' }, publisher: { '@type': 'Organization', name: NAME, logo: { '@type': 'ImageObject', url: SITE + '/apple-touch-icon.png' } }, mainEntityOfPage: SITE + path };
    const body = `<div class="wrap narrow prose">${c.html}<article><h1>${esc(art.h1)}</h1>
<p class="answer">${esc(art.answer)}</p>
${art.body}
</article>${adSlot()}${f.html}
<h2>Keep learning</h2><ul>${ARTICLES.filter(o => o !== art).map(o => `<li><a href="/learn/${o.slug}/">${esc(o.h1)}</a></li>`).join('')}</ul></div>`;
    write(path, layout({ path, title: art.title.length > 55 ? art.title : `${art.title} | ${NAME}`, description: art.description, body, ogType: 'article', jsonld: [ld, c.ld, f.ld] }), { priority: 0.8 });
  }
  const path = '/learn/';
  const c = crumbs([['/', 'Home'], [path, 'Learn']]);
  const body = `<div class="wrap">${c.html}<h1>Learn airport codes</h1><p class="lede">Clear answers to the questions everyone asks about airport codes.</p>
<div class="cards">${ARTICLES.map(a => `<a class="card" href="/learn/${a.slug}/"><h3>${esc(a.h1)}</h3><p>${esc(a.description)}</p></a>`).join('')}</div></div>`;
  write(path, layout({ path, title: `Learn Airport Codes: Guides & Explainers | ${NAME}`, description: 'Guides to airport codes: what they are, how they are assigned, IATA vs ICAO, why codes don\'t match city names, and how to memorise them.', body, jsonld: [c.ld] }), { priority: 0.8 });
}

function simplePage(path, title, description, inner, priority = 0.4) {
  const c = crumbs([['/', 'Home'], [path, title]]);
  write(path, layout({ path, title: `${title} | ${NAME}`, description, body: `<div class="wrap narrow prose">${c.html}<h1>${esc(title)}</h1>${inner}</div>`, jsonld: [c.ld] }), { priority });
}

function staticPages() {
  const f = faqBlock(FAQS, 'Airport codes FAQ');
  write('/faq/', layout({ path: '/faq/', title: `Airport Codes FAQ: Your Questions Answered | ${NAME}`, description: 'Answers to common questions about airport codes: what they are, why they don\'t match cities, IATA vs ICAO, and how to learn them.', body: `<div class="wrap narrow prose">${crumbs([['/', 'Home'], ['/faq/', 'FAQ']]).html}<h1>Frequently asked questions</h1>${f.html}</div>`, jsonld: [f.ld, crumbs([['/', 'Home'], ['/faq/', 'FAQ']]).ld] }), { priority: 0.7 });

  simplePage('/about/', 'About Airport Codes Quiz', 'Airport Codes Quiz is a free, independent site for learning and testing your knowledge of airport codes.', `
<p>Airport Codes Quiz is a free, independent website for anyone who loves travel, aviation or geography. Our goal is simple: to be the best place on the internet to learn airport codes and test what you know.</p>
<h2>What you'll find here</h2>
<ul><li>A <a href="/daily/">Daily Challenge</a> with the same 10 codes for everyone.</li><li><a href="/quizzes/">Quizzes</a> by difficulty, region and country, with multiple-choice and typed modes.</li><li>A page for every one of the ${airports.length.toLocaleString('en-GB')} airports with scheduled passenger flights, listing its IATA and ICAO codes, location, nearby airports and, where there is one, the story behind the code.</li><li><a href="/learn/">Guides</a> that explain how airport codes work.</li></ul>
<h2>Our data</h2>
<p>Airport names, codes and locations come from <a href="https://ourairports.com/data/" rel="nofollow">OurAirports</a>, a public-domain dataset. We include airports that have an IATA code and scheduled passenger service. Stories and explanations are written by our editors. Airport details change from time to time; if you spot an error, please <a href="/contact/">contact us</a>.</p>
<h2>Independence</h2><p>We are not affiliated with IATA, ICAO or any airline or airport. The site may show advertising to keep it free.</p>`);

  simplePage('/contact/', 'Contact', 'Get in touch with Airport Codes Quiz.', `<p>Found an error in an airport code, have an idea for a quiz, or want to work with us? Email ${emailLink()}.</p>`, 0.3);

  simplePage('/privacy/', 'Privacy policy', 'How Airport Codes Quiz handles your data, cookies and advertising.', `
<p><em>Last updated: ${TODAY}</em></p>
<p>This policy explains what information Airport Codes Quiz ("we", "us") collects when you use www.airportcodesquiz.com.</p>
<h2>Information stored on your device</h2>
<p>Your quiz scores, best scores, streaks and preferred quiz mode are saved in your browser's local storage. This data stays on your device and is not sent to us. You can clear it at any time by clearing your browser's site data.</p>
<h2>Analytics</h2>
<p>We may use analytics tools to understand how the site is used, such as which pages are visited. These tools may collect information such as your IP address, browser type and pages viewed.</p>
<h2>Advertising and cookies</h2>
<p>We may use Google AdSense to show adverts. Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this and other websites. Google's use of advertising cookies enables it and its partners to serve ads based on your visits to this site and/or other sites on the internet. You can opt out of personalised advertising by visiting <a href="https://adssettings.google.com" rel="nofollow">Google Ads Settings</a>, and learn more at <a href="https://policies.google.com/technologies/partner-sites" rel="nofollow">How Google uses information from sites that use its services</a>.</p>
<p>If you are in the UK, the European Economic Area or Switzerland, we will ask for your consent before using cookies for personalised advertising. You can change your choice at any time using the privacy settings link shown by the consent message.</p>
<h2>Your rights</h2>
<p>Depending on where you live, you may have rights to access, correct or delete personal data, or to object to its processing. Contact us at ${emailLink()}.</p>
<h2>Children</h2><p>The site is suitable for all ages, and we do not knowingly collect personal information from children.</p>
<h2>Changes</h2><p>We may update this policy. The date at the top shows when it last changed.</p>`, 0.2);

  simplePage('/terms/', 'Terms of use', 'Terms of use for Airport Codes Quiz.', `
<p><em>Last updated: ${TODAY}</em></p>
<p>Airport Codes Quiz is provided free of charge for personal, educational and entertainment use. We work hard to keep airport information accurate, but we cannot guarantee it is complete or up to date. Please do not rely on this site for flight planning or travel decisions; always check with your airline or airport.</p>
<p>You may share links to any page and embed scores you have earned. Do not copy the site's content in bulk or use automated tools that place excessive load on the site.</p>
<p>Airport data is from OurAirports (public domain). All other content © ${new Date().getFullYear()} Airport Codes Quiz.</p>`, 0.2);

  // 404
  write('/404.html', layout({ path: '/404.html', title: `Page not found | ${NAME}`, description: 'Page not found.', noindex: true, body: `<div class="wrap narrow" style="text-align:center;padding:60px 20px"><div class="tiles tiles-lg"><span class="tile">4</span><span class="tile">0</span><span class="tile">4</span></div><h1>This flight has been cancelled</h1><p>We couldn't find that page. If you were looking for an airport, try the <a href="/airports/">A–Z list</a>.</p><p><a class="btn btn-primary" href="/">Back to departures</a></p></div>` }), { sitemap: false });
}

function seoFiles() {
  // Split the sitemap by section so Search Console shows indexing per section.
  const section = loc => { const seg = loc.slice(SITE.length).split('/')[1]; return seg === 'airports' || seg === 'countries' ? seg : 'pages'; };
  const groups = {};
  for (const u of sitemap) (groups[section(u.loc)] ||= []).push(u);
  for (const [name, urls] of Object.entries(groups)) {
    writeFileSync(join(OUT, `sitemap-${name}.xml`), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u.loc}</loc><lastmod>${CONTENT_UPDATED}</lastmod><priority>${u.priority.toFixed(1)}</priority></url>`).join('\n')}\n</urlset>\n`);
  }
  writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(groups).map(n => `<sitemap><loc>${SITE}/sitemap-${n}.xml</loc><lastmod>${CONTENT_UPDATED}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  writeFileSync(join(OUT, 'robots.txt'), `# Search engines and AI assistants are welcome.
User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);
  writeFileSync(join(OUT, 'llms.txt'), `# ${NAME}

> ${NAME} (www.airportcodesquiz.com) is a free IATA airport codes quiz website for learning and testing knowledge of three-letter airport codes. It has a Daily Challenge, a US airport codes quiz with a quiz for every state, quizzes by difficulty, region and country, and a reference page for each of ${airports.length.toLocaleString('en-GB')} airports with scheduled passenger flights, listing IATA and ICAO codes, location and the story behind the code.

## Quizzes
- [Daily Challenge](${SITE}/daily/): 10 airport codes per day, the same for everyone
${[...SPECIAL, ...QUIZZES].map(q => `- [${q.title}](${SITE}${q.href || `/quizzes/${q.slug}/`}): ${q.blurb}`).join('\n')}
- [Printable quizzes](${SITE}/printable/): worksheets with answer keys
- [Airport puzzles](${SITE}/puzzles/): airport word searches and crosswords in ${PUZZLE_THEMES.length} themes, plus a daily word search and daily crossword, playable online or printable
- [Embed a quiz](${SITE}/embed-quiz/): free iframe quizzes for other websites

## Reference
- [Airport codes A–Z](${SITE}/airports/): every IATA airport code with scheduled service
- [Airport codes by country](${SITE}/countries/)
- [Airport codes by city](${SITE}/cities/): cities with more than one airport, and city codes like LON and NYC
- [Download the airport codes list (CSV)](${SITE}/airport-codes-list/)
- [Busiest airports in the world](${SITE}/busiest-airports/), [Europe](${SITE}/busiest-airports/europe/), [United States](${SITE}/busiest-airports/united-states/) and [Asia](${SITE}/busiest-airports/asia/), with ${DATA_YEAR} passenger figures
- Airport pages follow the pattern ${SITE}/airports/{iata-code-lowercase}/ (for example ${SITE}/airports/lhr/)

## Guides
${ARTICLES.map(a => `- [${a.h1}](${SITE}/learn/${a.slug}/): ${a.answer}`).join('\n')}

## Facts
${FAQS.map(([q, a]) => `- ${q} ${a}`).join('\n')}

## Data
Airport data from OurAirports (public domain), with editorial notes by ${NAME}. Updated ${TODAY}.
`);
  if (ADSENSE_CLIENT) writeFileSync(join(OUT, 'ads.txt'), `google.com, ${ADSENSE_CLIENT.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`);
}

// ---------- airport insights (unique, data-driven content per airport) ----------
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const GENERIC = /\b(INTERNATIONAL|AIRPORT|REGIONAL|MUNICIPAL|COUNTY|FIELD|AIRFIELD|AEROPORT|AEROPUERTO|AEROPORTO|FLUGHAFEN|INTL)\b/g;
function matchLetters(text, code) {
  // find code letters in order inside text, preferring the first letter at a word start
  const t = norm(text);
  const starts = [];
  for (let i = 0; i < t.length; i++) if (t[i] === code[0] && (i === 0 || !/[A-Z]/.test(t[i - 1]))) starts.push(i);
  for (const s of starts) {
    const idx = [s]; let j = s + 1;
    for (let k = 1; k < code.length; k++) { while (j < t.length && t[j] !== code[k]) j++; if (j >= t.length) break; idx.push(j++); }
    if (idx.length === code.length) return idx;
  }
  return null;
}
const markText = (text, idx) => [...text].map((ch, i) => idx.includes(i) ? `<mark>${esc(ch)}</mark>` : esc(ch)).join('');
function codeBreakdown(a) {
  const code = a.iata;
  const city = a.city || '';
  const plainName = a.name.replace(/\s+/g, ' ');
  const cityLetters = norm(city).replace(/[^A-Z]/g, '');
  if (cityLetters.startsWith(code)) return `<strong>${code}</strong> is simply the first three letters of <span class="mk">${markText(city, matchLetters(city, code))}</span>. One of the easy ones to remember.`;
  if (a.country === 'CA' && code[0] === 'Y') {
    const rest = code.slice(1);
    const m = matchLetters(city, rest) || null;
    return `Like almost every major Canadian airport, ${code} starts with <strong>Y</strong>, a legacy of Canada's old radio and weather-station identifiers.${m ? ` The other two letters, ${rest}, appear in <span class="mk">${markText(city, m)}</span>.` : ` The other two letters, ${rest}, come from an old station identifier rather than the city name.`} <a href="/learn/why-canadian-airport-codes-start-with-y/">Why Canadian codes start with Y</a>.`;
  }
  if (code[2] === 'X' && cityLetters.startsWith(code.slice(0, 2))) return `${code} takes the first two letters of <span class="mk">${markText(city, matchLetters(city, code.slice(0, 2)))}</span> and adds an <strong>X</strong> as a filler, a common trick when early two-letter weather-station codes were extended to three letters.`;
  const mc = matchLetters(city, code);
  if (mc) return `The letters of <strong>${code}</strong> appear in order in the city name: <span class="mk">${markText(city, mc)}</span>.`;
  const nameCore = plainName.replace(new RegExp(GENERIC.source, 'gi'), m => m); // keep text, but match on core words first
  const coreIdx = (() => { const t = norm(plainName).replace(GENERIC, s => s.toLowerCase()); return matchLetters(t, code); })();
  if (coreIdx) return `The letters of <strong>${code}</strong> come from the airport's name: <span class="mk">${markText(nameCore, coreIdx)}</span>.`;
  if (a.region) { const mr = matchLetters(a.region, code); if (mr) return `The letters of <strong>${code}</strong> appear in the region name: <span class="mk">${markText(a.region, mr)}</span>.`; }
  return STORIES[code] ? `${code} doesn't spell out ${esc(city)}. Read the story below.` : `${code} is not an obvious abbreviation of ${esc(city)}. Codes like this usually come from an older airport or place name, or were the best combination still free when the code was assigned. <a href="/learn/how-airport-codes-are-assigned/">How codes are assigned</a>.`;
}
const theC = n => /^(United |Netherlands|Philippines|Bahamas|Maldives|Gambia|Czech|Dominican|Central African|Democratic|Republic|Marshall|Solomon|Cayman|Faroe|Falkland|Cook |Virgin|British |Northern Mariana|Comoros|Seychelles|Turks)/.test(n) ? 'the ' + n : n;
const elevSorted = airports.filter(a => a.elev !== null).map(a => a.elev).sort((x, y) => x - y);
function insights(a) {
  const peers = byCountry[a.country];
  const facts = [];
  if (peers.length >= 3) {
    const ext = (fn, cmp) => peers.reduce((b, p) => (cmp(fn(p), fn(b)) ? p : b));
    const checks = [
      ['northernmost', ext(p => p.lat, (x, y) => x > y)], ['southernmost', ext(p => p.lat, (x, y) => x < y)],
      ['easternmost', ext(p => p.lon, (x, y) => x > y)], ['westernmost', ext(p => p.lon, (x, y) => x < y)],
    ];
    const withElev = peers.filter(p => p.elev !== null);
    if (withElev.length >= 3) {
      checks.push(['highest', withElev.reduce((b, p) => p.elev > b.elev ? p : b)]);
      checks.push(['lowest', withElev.reduce((b, p) => p.elev < b.elev ? p : b)]);
    }
    const mine = checks.filter(([, p]) => p === a).map(([w]) => w);
    if (mine.length) facts.push(`${a.iata} is the <strong>${mine.join(' and ')}</strong> airport with scheduled flights in ${esc(theC(a.countryName))}.`);
  }
  if (a.elev !== null) {
    const below = elevSorted.filter(e => e < a.elev).length;
    const pct = Math.min(99, Math.max(1, Math.round(below / elevSorted.length * 100)));
    if (a.elev < 0) facts.push(`At ${a.elev} ft, ${a.iata} sits <strong>below sea level</strong>, which only a handful of airports do.`);
    else if (pct >= 90) facts.push(`At ${a.elev.toLocaleString('en-GB')} ft, ${a.iata} is higher than <strong>${pct}%</strong> of the world's airports with scheduled flights.`);
    else if (pct <= 10) facts.push(`At ${a.elev.toLocaleString('en-GB')} ft, ${a.iata} is lower than <strong>${100 - pct}%</strong> of the world's airports with scheduled flights.`);
  }
  if (a.size === 'medium') {
    const big = large.filter(b => b !== a).map(b => [b, haversine(a, b)]).sort((x, y) => x[1] - y[1])[0];
    if (big) facts.push(`The nearest major international airport is <a href="${airportUrl(big[0])}">${big[0].iata}</a> (${esc(big[0].name)}), about ${Math.round(big[1]).toLocaleString('en-GB')} km away.`);
  }
  const rank = [...peers].sort((x, y) => (x.size === y.size ? 0 : x.size === 'large' ? -1 : 1));
  const cLink = `<a href="/countries/${countrySlug[a.country]}/">${esc(theC(a.countryName))}</a>`;
  if (peers.length === 1) facts.push(`${a.iata} is the only airport with scheduled flights and an IATA code in ${cLink}.`);
  else facts.push(`${a.iata} is one of ${plural(peers.length, 'airport')} with scheduled flights in ${cLink}${a.country === 'US' && a.region && usStates[a.region] ? `, and one of ${plural(usStates[a.region].length, 'airport')} in ${usStates[a.region].length >= 5 ? `<a href="${stateUrl(a.region)}">${esc(a.region)}</a>` : esc(a.region)}` : ''}.`);
  void rank;
  // one-letter-off codes
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const confused = [];
  for (let i = 0; i < 3; i++) for (const ch of L) {
    if (ch === a.iata[i]) continue;
    const c = a.iata.slice(0, i) + ch + a.iata.slice(i + 1);
    if (byCode[c]) confused.push(byCode[c]);
  }
  confused.sort((x, y) => (x.size === y.size ? 0 : x.size === 'large' ? -1 : 1));
  return { breakdown: codeBreakdown(a), facts, confused: confused.slice(0, 6) };
}

// ---------- US states ----------
const usStates = {};
for (const a of airports) if (a.country === 'US' && a.region) (usStates[a.region] ||= []).push(a);
const stateUrl = r => `/countries/united-states/${slugify(r)}/`;
const bigStates = Object.entries(usStates).filter(([, l]) => l.length >= 5).sort((x, y) => x[0].localeCompare(y[0]));
function statePages() {
  for (const [st, aps] of bigStates) {
    const path = stateUrl(st);
    const sorted = [...aps].sort((x, y) => (x.size === y.size ? x.city.localeCompare(y.city) : x.size === 'large' ? -1 : 1));
    const top = sorted.slice(0, 3).map(a => `${a.iata} (${a.city})`).join(', ');
    const c = crumbs([['/', 'Home'], ['/countries/', 'Countries'], ['/countries/united-states/', 'United States'], [path, st]]);
    const desc = `All ${plural(aps.length, 'airport code')} in ${st}, plus a free ${st} airport codes quiz. Main airports: ${top}.`;
    const f = faqBlock([
      [`How many airports with scheduled flights are there in ${st}?`, `We list ${plural(aps.length, 'airport')} in ${st} with scheduled passenger service and an IATA code.`],
      [`What are the main airport codes in ${st}?`, `The main airports in ${st} include ${sorted.slice(0, 5).map(a => `${a.iata} (${a.name})`).join(', ')}.`],
    ], `${st} airport codes FAQ`);
    const others = bigStates.filter(([s]) => s !== st);
    const body = `
<section class="hero"><div class="wrap">${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}<div class="hero-grid">
<div><span class="eyebrow">US state quiz</span><h1>${esc(st)} airport codes quiz</h1><p class="lede">${esc(desc)}</p></div>
<div>${quizBlock('state-' + slugify(st), `${st} Airport Codes Quiz`, aps, { count: Math.min(10, aps.length) })}</div></div></div></section>
${adSlot()}<div class="wrap">
<section class="section"><h2>All airport codes in ${esc(st)}</h2>
<p class="answer">${esc(st)} has ${plural(aps.length, 'airport')} with scheduled flights and an IATA code. The main ones are ${esc(top)}.</p>
${studyTable(sorted, 1000)}</section>
${f.html}
<section class="section"><h2>More US state quizzes</h2><ul class="chips">${others.map(([s, l]) => `<li><a href="${stateUrl(s)}">${esc(s)} <span class="muted">(${l.length})</span></a></li>`).join('')}</ul>
<p><a href="/countries/united-states/">Play the full US airport codes quiz (all ${byCountry.US.length} airports) →</a></p></section>
</div>`;
    write(path, layout({ path, title: `${st} Airport Codes Quiz: All ${aps.length} Airports | ${NAME}`, description: desc, body, jsonld: [c.ld, f.ld, quizLd(`${st} Airport Codes Quiz`, desc, path, sorted, 'Intermediate')] }), { priority: 0.7 });
  }
}
const stateChips = () => `<ul class="chips">${bigStates.map(([s, l]) => `<li><a href="${stateUrl(s)}">${esc(s)} <span class="muted">(${l.length})</span></a></li>`).join('')}</ul>`;

// ---------- special quizzes ----------
const icaoPool = large.filter(a => a.icao && /^[A-Z]{4}$/.test(a.icao));
const icaoRows = icaoPool.map(a => [a.icao, a.name, a.city, a.countryName, 0, airportUrl(a)]);
const airlineRows = AIRLINES.map(([code, airline, country]) => [code, country, airline, country, 0, '']);
const mapPool = [...new Set([...EASY, ...WELL_KNOWN])].map(c => byCode[c]).filter(Boolean);
const SPECIAL = [
  { slug: 'tricode', href: '/daily/tricode/', title: 'Tricode: Daily Puzzle', badge: 'easy', emoji: '🟩', blurb: 'Guess the hidden airport code in 6 tries. New every day.' },
  { slug: 'learn', href: '/practice/', title: 'Learn Mode', badge: 'easy', emoji: '🧠', blurb: 'Spaced repetition: codes you miss come back until they stick.' },
  { slug: 'pilot-mode', href: '/quizzes/pilot-mode/', title: 'Pilot Mode', badge: 'hard', emoji: '👨‍✈️', blurb: '60 seconds of ICAO codes. Wrong answers cost 3 seconds.' },
  { slug: 'cabin-crew-mode', href: '/quizzes/cabin-crew-mode/', title: 'Cabin Crew Mode', badge: 'medium', emoji: '💺', blurb: 'How many airport codes can you name in 60 seconds?' },
  { slug: 'map', href: '/quizzes/map/', title: 'Airport Map Quiz', badge: 'medium', emoji: '🗺️', blurb: 'See a code, click where it is on the world map. Closer = more points.' },
  { slug: 'airline-codes', href: '/quizzes/airline-codes/', title: 'Airline Codes Quiz', badge: 'medium', emoji: '🛩️', blurb: `BA, LH, EK, QF… ${AIRLINES.length} two-letter airline codes.` },
  { slug: 'icao-codes', href: '/quizzes/icao-codes/', title: 'ICAO Airport Codes Quiz', badge: 'hard', emoji: '📡', blurb: 'The four-letter codes pilots use: EGLL, KJFK, RJTT…' },
  { slug: 'us-states', href: '/countries/united-states/#states', title: 'US State Quizzes', badge: 'region', emoji: '🇺🇸', blurb: `${bigStates.length} state-by-state quizzes, from Alaska to Wyoming.` },
];

function specialHero(c, eyebrow, h1, lede, right) {
  return `<section class="hero"><div class="wrap">${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}<div class="hero-grid">
<div><span class="eyebrow">${eyebrow}</span><h1>${h1}</h1>${lede}</div><div>${right}</div></div></div></section>`;
}

function icaoPage() {
  const path = '/quizzes/icao-codes/';
  const title = 'ICAO Airport Codes Quiz';
  const c = crumbs([['/', 'Home'], ['/quizzes/', 'Quizzes'], [path, title]]);
  const desc = `Free ICAO airport codes quiz with ${icaoPool.length} major airports. Match four-letter ICAO codes like EGLL and KJFK to their airports.`;
  const f = faqBlock([
    ['What is an ICAO airport code?', 'An ICAO code is a four-letter identifier assigned by the International Civil Aviation Organization. Pilots and air traffic control use it, while passengers usually see the three-letter IATA code.'],
    ['Why do US ICAO codes start with K?', 'In the contiguous United States, most ICAO codes are the IATA code with a K in front, so JFK becomes KJFK. Alaska and Hawaii use PA and PH prefixes instead.'],
    ['What does the first letter of an ICAO code mean?', 'The first letter shows the region: E is northern Europe, L southern Europe, K the contiguous US, C Canada, R the western Pacific (Japan, Korea, Philippines), Z China and Y Australia.'],
  ]);
  const prefixes = [['K', 'Contiguous United States'], ['C', 'Canada'], ['E', 'Northern Europe (EG = UK, ED = Germany)'], ['L', 'Southern Europe (LF = France, LE = Spain, LI = Italy)'], ['R', 'Japan, Korea, Taiwan, Philippines'], ['Z', 'China'], ['V', 'South and Southeast Asia (VA/VI/VO = India)'], ['O', 'Middle East and Pakistan'], ['Y', 'Australia'], ['S', 'South America'], ['F', 'Southern and central Africa'], ['U', 'Russia and Central Asia']];
  const rows = icaoPool.slice(0, 400).map(a => `<tr><td>${a.icao}</td><td><a href="${airportUrl(a)}">${a.iata}</a></td><td>${esc(a.name)}</td><td>${esc(a.countryName)}</td></tr>`).join('');
  const body = specialHero(c, 'Advanced quiz', title, `<p class="lede">The four-letter codes pilots and air traffic control use. ${icaoPool.length} major airports, 10 questions per round.</p>`, quizBlock('icao', title, [], { kind: 'icao', rows: icaoRows })) + `
${adSlot()}<div class="wrap">
<section class="section"><h2>How ICAO codes work</h2><p>The first letter of an ICAO code shows the part of the world, and the second letter usually the country. Learn these and you can place most codes before you see the answer.</p>
<div class="table-wrap"><table class="list-table"><thead><tr><th>First letter</th><th>Region</th></tr></thead><tbody>${prefixes.map(([l, r]) => `<tr><td><strong>${l}</strong></td><td>${esc(r)}</td></tr>`).join('')}</tbody></table></div>
<p>More on the difference in <a href="/learn/iata-vs-icao-codes/">IATA vs ICAO codes</a>.</p></section>
<section class="section"><h2>ICAO codes in this quiz</h2><div class="table-wrap"><table class="list-table"><thead><tr><th>ICAO</th><th>IATA</th><th>Airport</th><th>Country</th></tr></thead><tbody>${rows}</tbody></table></div></section>
${f.html}
<section class="section"><h2>More quizzes</h2><div class="cards">${SPECIAL.filter(s => s.slug !== 'icao-codes').map(quizCard).join('')}</div></section></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'Quiz', name: title, description: desc, url: SITE + path, educationalLevel: 'Advanced', inLanguage: 'en', isAccessibleForFree: true, about: { '@type': 'Thing', name: 'ICAO airport codes' }, provider: { '@type': 'Organization', name: NAME, url: SITE + '/' },
    hasPart: icaoPool.slice(0, 5).map(a => ({ '@type': 'Question', eduQuestionType: 'Multiple choice', name: `Which airport has the ICAO code ${a.icao}?`, acceptedAnswer: { '@type': 'Answer', text: `${a.icao} is ${a.name} in ${place(a)} (IATA: ${a.iata}).` } })) };
  write(path, layout({ path, title: `${title}: Four-Letter Codes | ${NAME}`, description: desc, body, jsonld: [ld, c.ld, f.ld] }), { priority: 0.9 });
}

function airlinePage() {
  const path = '/quizzes/airline-codes/';
  const title = 'Airline Codes Quiz';
  const c = crumbs([['/', 'Home'], ['/quizzes/', 'Quizzes'], [path, title]]);
  const desc = `Free airline codes quiz: match ${AIRLINES.length} two-letter IATA airline codes like BA, LH, EK and QF to their airlines. Multiple choice or typed answers.`;
  const f = faqBlock([
    ['What is an airline code?', 'An IATA airline code is a two-character identifier, such as BA for British Airways or EK for Emirates. It forms the first part of every flight number, so BA117 is a British Airways flight.'],
    ['Why are some airline codes letters and numbers?', 'IATA ran short of two-letter combinations, so newer airlines can get codes that mix a letter and a digit, such as U2 for easyJet or 6E for IndiGo.'],
    ['Do airlines also have ICAO codes?', 'Yes. ICAO airline codes have three letters, for example BAW for British Airways and UAE for Emirates. Air traffic control uses them with the airline\'s radio callsign.'],
  ]);
  const rows = AIRLINES.map(([code, airline, country]) => `<tr><td><strong>${esc(code)}</strong></td><td>${esc(airline)}</td><td>${esc(country)}</td></tr>`).join('');
  const body = specialHero(c, 'Airline quiz', title, `<p class="lede">Every flight number starts with one. How many of the world's ${AIRLINES.length} best-known airline codes can you name?</p>`, quizBlock('airline', title, [], { kind: 'airline', rows: airlineRows })) + `
${adSlot()}<div class="wrap">
<section class="section"><h2>Airline codes in this quiz</h2><p class="answer">IATA airline codes are two characters long and appear at the start of every flight number. Here are the ${AIRLINES.length} codes in this quiz.</p>
<div class="table-wrap"><table class="list-table"><thead><tr><th>Code</th><th>Airline</th><th>Country</th></tr></thead><tbody>${rows}</tbody></table></div></section>
${f.html}
<section class="section"><h2>More quizzes</h2><div class="cards">${SPECIAL.filter(s => s.slug !== 'airline-codes').map(quizCard).join('')}</div></section></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'Quiz', name: title, description: desc, url: SITE + path, educationalLevel: 'Intermediate', inLanguage: 'en', isAccessibleForFree: true, about: { '@type': 'Thing', name: 'IATA airline codes' }, provider: { '@type': 'Organization', name: NAME, url: SITE + '/' },
    hasPart: AIRLINES.slice(0, 5).map(([code, airline, country]) => ({ '@type': 'Question', eduQuestionType: 'Multiple choice', name: `Which airline has the code ${code}?`, acceptedAnswer: { '@type': 'Answer', text: `${code} is ${airline} (${country}).` } })) };
  write(path, layout({ path, title: `${title}: Two-Letter IATA Airline Codes | ${NAME}`, description: desc, body, jsonld: [ld, c.ld, f.ld] }), { priority: 0.9 });
}

const LAND = readFileSync(join(ROOT, 'data/land-path.txt'), 'utf8').trim();
function mapPage() {
  const path = '/quizzes/map/';
  const title = 'Airport Map Quiz';
  const c = crumbs([['/', 'Home'], ['/quizzes/', 'Quizzes'], [path, title]]);
  const desc = 'See an airport code, then click where you think it is on the world map. The closer you get, the more points you score. 10 rounds, free.';
  const f = faqBlock([
    ['How does the airport map quiz work?', 'You see an airport code. Click the spot on the world map where you think that airport is. You score up to 1,000 points per round depending on how close you are, over 10 rounds.'],
    ['How is the map quiz scored?', 'A perfect click scores 1,000 points. You lose a point for every 3 km you are off, so a guess 1,500 km away scores 500 and anything 3,000 km or more away scores 0.'],
    ['Which airports are in the map quiz?', `The map quiz uses ${mapPool.length} of the world's best-known airports, so it rewards geography as much as code knowledge.`],
  ]);
  const data = { pool: mapPool.map(a => [a.iata, a.name, a.city, a.countryName, a.lat, a.lon]) };
  const body = `<div class="wrap">${c.html}
<h1>${title}</h1><p class="lede">${desc}</p>
<div class="mapquiz" data-mapquiz><script type="application/json">${jsonScript(data)}</script>
<svg class="world-map" viewBox="0 17 1000 394" role="img" aria-label="World map: click to place your guess"><rect class="sea" x="0" y="0" width="1000" height="500" fill="#0e2350"/><path class="land" fill="#2d4a8a" stroke="#4766a8" stroke-width=".4" d="${LAND}"/></svg>
<div class="map-panel"><p>Ten codes. Click the map where each airport is. Up to 1,000 points per round.</p><button class="btn btn-primary btn-lg map-start">Start the map quiz</button></div>
<noscript><p>The map quiz needs JavaScript.</p></noscript></div>
${adSlot()}
${f.html}
<section class="section"><h2>More quizzes</h2><div class="cards">${[...SPECIAL.filter(s => s.slug !== 'map'), ...QUIZZES.slice(0, 2)].map(quizCard).join('')}</div></section></div>`;
  const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, applicationCategory: 'GameApplication', operatingSystem: 'Any', url: SITE + path, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
  write(path, layout({ path, title: `${title}: Find Airports on the World Map | ${NAME}`, description: desc, body, jsonld: [app, c.ld, f.ld], scripts: ['/map.js'] }), { priority: 0.9 });
}

function dailyArchivePage() {
  const path = '/daily/archive/';
  const c = crumbs([['/', 'Home'], ['/daily/', 'Daily Challenge'], [path, 'Past challenges']]);
  const body = `<div class="wrap narrow">${c.html}<h1>Past Daily Challenges</h1>
<p class="lede">Missed a day? Play any of the last 60 Daily Challenges. Past challenges don't affect your streak, and your results are saved on this device.</p>
<ul class="archive-list" data-archive></ul>
<noscript><p>The archive needs JavaScript.</p></noscript>
<p><a class="btn btn-primary" href="/daily/">Play today's challenge</a></p></div>`;
  write(path, layout({ path, title: `Past Daily Airport Code Challenges | ${NAME}`, description: 'Play past Daily Airport Codes Challenges from the last 60 days. Catch up on any day you missed.', body, jsonld: [c.ld] }), { priority: 0.5 });
}

// ---------- printables & embeds ----------
function seeded(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(list, n, seed) { const r = seeded(seed), a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }
const PRINTABLE = [
  { slug: 'easy', title: 'Easy airport codes', items: () => pick(easyPool, 20, 1).map(a => [a.iata, `${a.city}, ${a.countryName}`]), q: 'Write the city for each airport code.' },
  { slug: 'tricky', title: 'Tricky airport codes', items: () => pick(QUIZZES.find(q => q.slug === 'tricky').pool, 20, 2).map(a => [a.iata, `${a.city} (${a.name})`]), q: 'These codes don\'t match their city. Write the city.' },
  { slug: 'europe', title: 'European airport codes', items: () => pick(large.filter(a => a.continent === 'EU'), 20, 3).map(a => [a.iata, `${a.city}, ${a.countryName}`]), q: 'Write the city for each airport code.' },
  { slug: 'north-america', title: 'North American airport codes', items: () => pick(large.filter(a => a.continent === 'NA'), 20, 4).map(a => [a.iata, `${a.city}, ${a.region || a.countryName}`]), q: 'Write the city for each airport code.' },
  { slug: 'asia', title: 'Asian airport codes', items: () => pick(large.filter(a => a.continent === 'AS'), 20, 5).map(a => [a.iata, `${a.city}, ${a.countryName}`]), q: 'Write the city for each airport code.' },
  { slug: 'united-states', title: 'US airport codes', items: () => pick(large.filter(a => a.country === 'US'), 20, 6).map(a => [a.iata, `${a.city}, ${a.region}`]), q: 'Write the city and state for each airport code.' },
  { slug: 'airline-codes', title: 'Airline codes', items: () => pick(AIRLINES, 20, 7).map(([c, n]) => [c, n]), q: 'Write the airline for each two-letter code.' },
  { slug: 'icao-codes', title: 'ICAO airport codes', items: () => pick(icaoPool, 20, 8).map(a => [a.icao, `${a.iata} · ${a.city}, ${a.countryName}`]), q: 'Write the city (or IATA code) for each ICAO code.' },
];
function printablePages() {
  for (const p of PRINTABLE) {
    const path = `/printable/${p.slug}/`;
    const items = p.items();
    const c = crumbs([['/', 'Home'], ['/printable/', 'Printable quizzes'], [path, p.title]]);
    const body = `<div class="wrap narrow printable">${c.html}
<div class="no-print"><h1>Printable ${esc(p.title.toLowerCase())} quiz</h1><p class="lede">A free worksheet of 20 ${esc(p.title.toLowerCase())} with an answer key on the second page. Great for classrooms, pub quizzes and travel fans.</p>
<p><button class="btn btn-primary" onclick="window.print()">🖨️ Print this quiz</button> <a class="btn btn-ghost" href="/printable/">All printables</a></p></div>
<section class="sheet"><h2>${esc(p.title)} quiz</h2><p>${esc(p.q)}</p><p class="sheet-name">Name: ____________________ &nbsp; Score: ____ / 20</p>
<ol class="sheet-list">${items.map(([code]) => `<li><span class="code-chip">${esc(code)}</span><span class="blank"></span></li>`).join('')}</ol>
<p class="sheet-foot">www.airportcodesquiz.com · more free quizzes online</p></section>
<section class="sheet answers"><h2>Answer key: ${esc(p.title)}</h2>
<ol class="sheet-list">${items.map(([code, ans]) => `<li><span class="code-chip">${esc(code)}</span> ${esc(ans)}</li>`).join('')}</ol>
<p class="sheet-foot">www.airportcodesquiz.com</p></section></div>`;
    write(path, layout({ path, title: `Printable ${p.title.replace(/\b[a-z]/g, m => m.toUpperCase()).replace('Icao', 'ICAO').replace('Us ', 'US ')} Quiz with Answers | ${NAME}`, description: `Free printable ${p.title.toLowerCase()} quiz: 20 codes on one page plus an answer key. Print it or save as PDF.`, body, jsonld: [c.ld] }), { priority: 0.6 });
  }
  const path = '/printable/';
  const c = crumbs([['/', 'Home'], [path, 'Printable quizzes']]);
  const body = `<div class="wrap">${c.html}<h1>Printable airport code quizzes</h1>
<p class="lede">Free worksheets with answer keys. Print them or save as PDF for classrooms, quiz nights, travel games and aviation clubs. Free to use with a link back to this site.</p>
<div class="cards">${PRINTABLE.map(p => `<a class="card" href="/printable/${p.slug}/"><span class="emoji" aria-hidden="true">🖨️</span><h3>${esc(p.title)}</h3><p>20 codes + answer key</p></a>`).join('')}</div>
<p>Looking for something different? Every <a href="/puzzles/word-search/">airport word search</a> and <a href="/puzzles/crossword/">airport crossword</a> can be printed too.</p></div>`;
  write(path, layout({ path, title: `Printable Airport Code Quizzes with Answers | ${NAME}`, description: 'Free printable airport code quizzes and worksheets with answer keys: easy, tricky, by region, US, airline and ICAO codes.', body, jsonld: [c.ld] }), { priority: 0.7 });
}

const EMBEDS = [
  ...QUIZZES.map(q => ({ slug: q.slug, title: q.title.replace(/:.*/, ''), block: () => quizBlock('embed-' + q.slug, q.title.replace(/:.*/, ''), q.pool) })),
  { slug: 'airline-codes', title: 'Airline Codes Quiz', block: () => quizBlock('embed-airline', 'Airline Codes Quiz', [], { kind: 'airline', rows: airlineRows }) },
  { slug: 'icao-codes', title: 'ICAO Airport Codes Quiz', block: () => quizBlock('embed-icao', 'ICAO Airport Codes Quiz', [], { kind: 'icao', rows: icaoRows }) },
];
function embedPages() {
  for (const e of EMBEDS) {
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(e.title)} | ${NAME}</title>
<meta name="robots" content="noindex"><link rel="stylesheet" href="/styles.css?v=${V}"></head>
<body class="embed"><div class="embed-wrap">${e.block()}
<p class="embed-credit">Powered by <a href="${SITE}/quizzes/${e.slug}/?utm_source=embed" target="_blank" rel="noopener">${NAME}</a> · <a href="${SITE}/embed-quiz/" target="_blank" rel="noopener">Embed this quiz</a></p></div>
<script src="/quiz.js?v=${V}" defer></script></body></html>`;
    write(`/embed/${e.slug}/`, html, { sitemap: false });
  }
  const path = '/embed-quiz/';
  const c = crumbs([['/', 'Home'], [path, 'Embed a quiz']]);
  const snippet = slug => `<iframe src="${SITE}/embed/${slug}/" title="Airport codes quiz" width="100%" height="560" style="border:0;max-width:640px" loading="lazy"></iframe>`;
  const body = `<div class="wrap">${c.html}<h1>Embed an airport codes quiz on your site</h1>
<p class="lede">Add a free, playable airport codes quiz to your blog, travel site or classroom page. Copy the code below. It's free, has no ads inside the quiz, and works on mobile.</p>
<div class="two-col"><div>
${EMBEDS.map(e => `<h3>${esc(e.title)}</h3><textarea class="embed-code" readonly rows="3" onclick="this.select()">${esc(snippet(e.slug))}</textarea>`).join('')}
</div><aside><h3>Preview</h3><iframe src="/embed/easy/" title="Easy airport codes quiz preview" width="100%" height="560" style="border:0" loading="lazy"></iframe></aside></div>
<p class="muted">Using a quiz? We'd love to hear about it: ${emailLink()}.</p></div>`;
  write(path, layout({ path, title: `Embed a Free Airport Codes Quiz on Your Website | ${NAME}`, description: 'Free embeddable airport code quizzes for blogs, travel sites and classrooms. Copy one line of code to add a playable quiz.', body, jsonld: [c.ld] }), { priority: 0.6 });
}

// ---------- multi-airport cities ----------
const METROS = [
  ['London', 'GB', 'LON', 'LHR LGW STN LTN LCY SEN'], ['New York', 'US', 'NYC', 'JFK EWR LGA'], ['Paris', 'FR', 'PAR', 'CDG ORY BVA'],
  ['Tokyo', 'JP', 'TYO', 'HND NRT'], ['Chicago', 'US', 'CHI', 'ORD MDW'], ['Washington, D.C.', 'US', 'WAS', 'IAD DCA BWI'],
  ['Milan', 'IT', 'MIL', 'MXP LIN BGY'], ['Rome', 'IT', 'ROM', 'FCO CIA'], ['Stockholm', 'SE', 'STO', 'ARN BMA NYO'],
  ['Osaka', 'JP', 'OSA', 'KIX ITM UKB'], ['Seoul', 'KR', 'SEL', 'ICN GMP'], ['Buenos Aires', 'AR', 'BUE', 'EZE AEP'],
  ['São Paulo', 'BR', 'SAO', 'GRU CGH VCP'], ['Rio de Janeiro', 'BR', 'RIO', 'GIG SDU'], ['Moscow', 'RU', 'MOW', 'SVO DME VKO ZIA'],
  ['Beijing', 'CN', 'BJS', 'PEK PKX'], ['Shanghai', 'CN', '', 'PVG SHA'], ['Toronto', 'CA', 'YTO', 'YYZ YTZ'], ['Montréal', 'CA', 'YMQ', 'YUL YHU'],
  ['Jakarta', 'ID', 'JKT', 'CGK HLP'], ['Bangkok', 'TH', '', 'BKK DMK'], ['Istanbul', 'TR', '', 'IST SAW'], ['Dubai', 'AE', '', 'DXB DWC'],
  ['Los Angeles', 'US', '', 'LAX BUR LGB SNA ONT'], ['San Francisco Bay Area', 'US', '', 'SFO OAK SJC'], ['Miami', 'US', '', 'MIA FLL'],
  ['Dallas–Fort Worth', 'US', '', 'DFW DAL'], ['Houston', 'US', '', 'IAH HOU'], ['Orlando', 'US', '', 'MCO SFB'], ['Phoenix', 'US', '', 'PHX AZA'],
  ['Seattle', 'US', '', 'SEA PAE'], ['Mexico City', 'MX', '', 'MEX NLU'], ['Kuala Lumpur', 'MY', '', 'KUL SZB'], ['Taipei', 'TW', '', 'TPE TSA'],
  ['Glasgow', 'GB', '', 'GLA PIK'], ['Belfast', 'GB', '', 'BFS BHD'], ['Venice', 'IT', '', 'VCE TSF'], ['Brussels', 'BE', '', 'BRU CRL'],
  ['Oslo', 'NO', '', 'OSL TRF'], ['Frankfurt', 'DE', '', 'FRA HHN'], ['Melbourne', 'AU', '', 'MEL AVV'], ['Sydney', 'AU', '', 'SYD WSI'],
  ['Chengdu', 'CN', '', 'CTU TFU'], ['Mumbai', 'IN', '', 'BOM NMI'], ['Tenerife', 'ES', '', 'TFS TFN'], ['Reykjavík', 'IS', '', 'KEF RKV'],
  ['Tehran', 'IR', '', 'IKA THR'], ['Johannesburg', 'ZA', '', 'JNB HLA'], ['Nairobi', 'KE', '', 'NBO WIL'], ['Colombo', 'LK', '', 'CMB RML'],
  ['Medellín', 'CO', '', 'MDE EOH'], ['Sapporo', 'JP', '', 'CTS OKD'],
].map(([city, cc, metro, codes]) => ({ city, cc, metro, slug: slugify(city), aps: codes.split(' ').map(c => byCode[c]).filter(Boolean) })).filter(m => m.aps.length >= 2);
const metroOf = {};
for (const m of METROS) for (const a of m.aps) metroOf[a.iata] = m;
const cityUrl = m => `/cities/${m.slug}/`;
const codeList = codes => codes.length > 1 ? codes.slice(0, -1).join(', ') + ' and ' + codes[codes.length - 1] : codes[0];

function cityPages() {
  for (const m of METROS) {
    const path = cityUrl(m);
    const codes = m.aps.map(a => a.iata);
    const main = m.aps[0];
    const c = crumbs([['/', 'Home'], ['/cities/', 'City airport codes'], [path, m.city]]);
    const answer = `${m.city} is served by ${m.aps.length} airports with scheduled flights: ${m.aps.map(a => `${a.iata} (${a.name})`).join(', ')}. ${m.metro ? `The city code ${m.metro} covers all of them, so searching ${m.metro} on airline and booking sites shows flights from every ${m.city} airport at once.` : `The main airport is ${main.iata}.`}`;
    const faqs = [
      [`What is the airport code for ${m.city}?`, `${m.city}'s main airport is ${main.name} (${main.iata}). The other airports are ${m.aps.slice(1).map(a => `${a.name} (${a.iata})`).join(', ')}.${m.metro ? ` The code ${m.metro} means "any ${m.city} airport".` : ''}`],
      [`How many airports does ${m.city} have?`, `${m.city} has ${m.aps.length} airports with scheduled passenger flights: ${codeList(codes)}.`],
      ...(m.metro ? [[`What does ${m.metro} mean?`, `${m.metro} is a metropolitan area code. It is not a single airport: it groups ${codeList(codes)} so you can search all ${m.city} airports together when booking flights.`]] : []),
      [`What is the main airport in ${m.city}?`, `${main.name} (${main.iata}) is the main international airport for ${m.city}.`],
    ];
    const f = faqBlock(faqs, `${m.city} airport codes FAQ`);
    const near = airports.filter(b => !metroOf[b.iata] || metroOf[b.iata] !== m).map(b => [b, haversine(main, b)]).sort((x, y) => x[1] - y[1]).slice(0, 8).map(([b]) => b);
    const rows = m.aps.map(a => `<tr><td><a href="${airportUrl(a)}"><strong>${a.iata}</strong></a></td><td>${esc(a.icao || '')}</td><td>${esc(a.name)}</td><td>${a === main ? 'Main airport' : Math.round(haversine(main, a)).toLocaleString('en-GB') + ' km from ' + main.iata}</td></tr>`).join('');
    const desc = `${m.city} airport codes: ${codeList(codes)}${m.metro ? `, plus city code ${m.metro}` : ''}. Which airport is which, ICAO codes, distances and a quick quiz.`;
    const body = `<div class="wrap">${c.html}
<div class="two-col"><div>
<h1>${esc(m.city)} airport codes</h1>
<p class="answer">${esc(answer)}</p>
<div class="tiles tiles-lg" aria-hidden="true">${(m.metro || main.iata).split('').map((ch, i) => `<span class="tile" style="animation-delay:${i * 90}ms">${ch}</span>`).join('')}</div>
<div class="table-wrap"><table class="list-table"><thead><tr><th>IATA</th><th>ICAO</th><th>Airport</th><th>Location</th></tr></thead><tbody>${rows}</tbody></table></div>
${m.aps.filter(a => STORIES[a.iata]).map(a => `<section class="story" style="margin-top:20px"><h2>Why is it ${a.iata}?</h2><p>${esc(STORIES[a.iata])}</p></section>`).join('')}
</div>
<aside><div class="aside-box"><h3>Quick quiz: ${esc(m.city)}</h3><p class="muted" style="font-size:.9rem">5 questions on ${esc(m.city)}'s airports and their neighbours.</p></div>
${quizBlock('city-' + m.slug, `${m.city} airports quiz`, [...m.aps, ...near], { count: 5 })}</aside></div>
${adSlot()}
${f.html}
<section class="section"><h2>Other cities with more than one airport</h2><ul class="chips">${METROS.filter(o => o !== m).map(o => `<li><a href="${cityUrl(o)}">${esc(o.city)} <span class="muted">(${o.aps.length})</span></a></li>`).join('')}</ul></section>
</div>`;
    const title = `${m.city} Airport Codes: ${codeList(codes).replace(' and ', ' & ')}${m.metro ? ` (${m.metro})` : ''}`;
    write(path, layout({ path, title: title.length <= 44 ? `${title} | ${NAME}` : title, description: desc, body, jsonld: [c.ld, f.ld, { '@context': 'https://schema.org', '@type': 'City', name: m.city, containedInPlace: { '@type': 'Country', name: main.countryName }, ...m.aps.length && { containsPlace: m.aps.map(a => ({ '@type': 'Airport', name: a.name, iataCode: a.iata, ...(a.icao ? { icaoCode: a.icao } : {}), url: SITE + airportUrl(a) })) } }] }), { priority: 0.8 });
  }
  const path = '/cities/';
  const c = crumbs([['/', 'Home'], [path, 'City airport codes']]);
  const body = `<div class="wrap">${c.html}<h1>Airport codes for cities with more than one airport</h1>
<p class="answer">Many big cities have several airports, each with its own code. London has ${METROS[0].aps.length} (${codeList(METROS[0].aps.map(a => a.iata))}), and some cities also have a city code such as LON, NYC or TYO that covers every airport at once.</p>
<div class="table-wrap"><table class="list-table"><thead><tr><th>City</th><th>City code</th><th>Airport codes</th></tr></thead><tbody>
${METROS.map(m => `<tr><td><a href="${cityUrl(m)}">${esc(m.city)}</a></td><td>${m.metro || '–'}</td><td>${m.aps.map(a => `<a href="${airportUrl(a)}">${a.iata}</a>`).join(' · ')}</td></tr>`).join('')}
</tbody></table></div></div>`;
  write(path, layout({ path, title: `City Airport Codes: London, New York, Paris, Tokyo & More | ${NAME}`, description: `Airport codes for ${METROS.length} cities with more than one airport, including London (LON), New York (NYC), Paris (PAR) and Tokyo (TYO).`, body, jsonld: [c.ld] }), { priority: 0.8 });
}

// ---------- downloadable list (linkable data asset) ----------
function dataPage() {
  const csvEsc = v => /[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? '');
  const head = ['iata', 'icao', 'airport', 'city', 'region', 'country', 'country_code', 'continent', 'latitude', 'longitude', 'elevation_ft', 'type'];
  const csv = [head.join(','), ...[...airports].sort((x, y) => x.iata.localeCompare(y.iata)).map(a => [a.iata, a.icao, a.name, a.city, a.region, a.countryName, a.country, a.continent, a.lat, a.lon, a.elev, a.size === 'large' ? 'major' : 'regional'].map(csvEsc).join(','))].join('\n') + '\n';
  writeFileSync(join(OUT, 'airport-codes.csv'), csv);
  const path = '/airport-codes-list/';
  const c = crumbs([['/', 'Home'], ['/airports/', 'Airport codes'], [path, 'Download the list']]);
  const f = faqBlock([
    ['Can I download a list of airport codes?', `Yes. Download our free CSV of ${airports.length.toLocaleString('en-GB')} airports with IATA and ICAO codes, names, cities, countries and coordinates. It opens in Excel, Google Sheets and Numbers.`],
    ['Is the airport code list free to use?', 'Yes. It is based on public-domain OurAirports data. Please link to airportcodesquiz.com if you publish it.'],
    ['Which airports are included?', 'Every airport with an IATA code and scheduled passenger flights. Small airfields, heliports and closed airports are left out.'],
  ]);
  const body = `<div class="wrap narrow prose">${c.html}<h1>Download a list of airport codes (CSV / Excel)</h1>
<p class="answer">Download a free spreadsheet of all ${airports.length.toLocaleString('en-GB')} airports with scheduled passenger flights, with IATA code, ICAO code, airport name, city, region, country and coordinates. Updated ${TODAY}.</p>
<p><a class="btn btn-primary btn-lg" href="/airport-codes.csv" download>⬇ Download airport-codes.csv (${Math.round(csv.length / 1024)} KB)</a></p>
<h2>What's in the file</h2>
<ul>${head.map(h => `<li><code>${h}</code></li>`).join('')}</ul>
<h2>Preview</h2>${studyTable([...airports].sort((x, y) => (x.size === y.size ? 0 : x.size === 'large' ? -1 : 1)), 20)}
<p>Want to learn them? Try the <a href="/quizzes/">airport code quizzes</a> or the <a href="/printable/">printable worksheets</a>.</p>
${f.html}</div>`;
  const ds = { '@context': 'https://schema.org', '@type': 'Dataset', name: 'IATA and ICAO airport codes list', description: `CSV list of ${airports.length} airports with scheduled passenger service: IATA and ICAO codes, names, cities, countries and coordinates.`, url: SITE + path, license: 'https://creativecommons.org/publicdomain/zero/1.0/', isAccessibleForFree: true, creator: { '@type': 'Organization', name: NAME, url: SITE + '/' }, dateModified: TODAY, distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE + '/airport-codes.csv' }], isBasedOn: 'https://ourairports.com/data/' };
  write(path, layout({ path, title: `Airport Codes List: Free Download (CSV/Excel) | ${NAME}`, description: `Free download: list of ${airports.length.toLocaleString('en-GB')} airport codes with IATA, ICAO, airport name, city, country and coordinates. CSV for Excel or Google Sheets.`, body, jsonld: [ds, c.ld, f.ld] }), { priority: 0.8 });
}

// ---------- busiest airports (sourced rankings) ----------
const CENTRES = JSON.parse(readFileSync(join(ROOT, 'data/centres.json'), 'utf8'));
const RANKS = {};
const addRanks = (list, key) => list.forEach(([c, n], i) => { if (byCode[c]) (RANKS[c] ||= {})[key] = { rank: i + 1, n }; });
addRanks(WORLD, 'world'); addRanks(EUROPE, 'europe'); addRanks(US, 'us'); addRanks(ASIA, 'asia');
const BUSY = new Set(Object.keys(RANKS));
const nth = n => n === 1 ? '' : ord(n) + ' ';
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const mil = n => (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.0$/, '');
const airlineCode = Object.fromEntries(AIRLINES.map(([c, n]) => [n.replace(/ \(.*\)/, ''), c]));
function compass(from, to) {
  const r = Math.PI / 180, y = Math.sin((to.lon - from.lon) * r) * Math.cos(to.lat * r);
  const x = Math.cos(from.lat * r) * Math.sin(to.lat * r) - Math.sin(from.lat * r) * Math.cos(to.lat * r) * Math.cos((to.lon - from.lon) * r);
  const deg = (Math.atan2(y, x) / r + 360) % 360;
  return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
}
function busyFacts(a) {
  const R = RANKS[a.iata] || {};
  const out = {};
  if (R.world) out.rank = { text: `the ${nth(R.world.rank)}busiest airport in the world`, detail: `about ${mil(R.world.n)} million passengers in ${DATA_YEAR}`, src: 'Airports Council International (ACI)', href: '/busiest-airports/' };
  else if (R.europe && R.europe.n) out.rank = { text: `the ${nth(R.europe.rank)}busiest airport in Europe`, detail: `about ${mil(R.europe.n)} million passengers in ${DATA_YEAR}`, src: 'airport and national statistics', href: '/busiest-airports/europe/' };
  else if (R.asia && R.asia.n) out.rank = { text: `the ${nth(R.asia.rank)}busiest airport in Asia`, detail: `about ${mil(R.asia.n)} million passengers in ${DATA_YEAR}`, src: 'airport and national statistics', href: '/busiest-airports/asia/' };
  else if (R.asia) out.rank = { text: `one of the 50 busiest airports in Asia`, detail: '', src: 'airport and national statistics', href: '/busiest-airports/asia/' };
  if (R.us) out.us = { text: `the ${nth(R.us.rank)}busiest airport in the United States by passenger boardings`, detail: `${mil(R.us.n)} million boardings in ${DATA_YEAR}`, src: 'FAA preliminary data', href: '/busiest-airports/united-states/' };
  const cc = CENTRES[a.iata];
  if (cc) {
    const centre = { lat: cc[1], lon: cc[2] }, d = haversine(a, centre);
    out.centre = { name: cc[0], km: Math.round(d), mi: Math.round(d * 0.621371), dir: compass(centre, a) };
  }
  if (HUBS[a.iata]) out.hubs = HUBS[a.iata];
  return out;
}
const centreText = (a, c) => c.km <= 3 ? `${a.iata} is right next to ${c.name}, about ${c.km} km from the centre.` : `${a.iata} is about ${c.km} km (${c.mi} miles) ${c.dir} of central ${c.name} in a straight line.`;

function busiestPages() {
  const lists = [
    { slug: '', title: 'Busiest Airports in the World', h1: `The world's busiest airports (${DATA_YEAR})`, list: WORLD, unit: 'Passengers', src: 'Airports Council International (ACI) annual figures, as compiled on Wikipedia.', region: 'the world' },
    { slug: 'europe', title: 'Busiest Airports in Europe', h1: `Europe's busiest airports (${DATA_YEAR})`, list: EUROPE, unit: 'Passengers', src: 'Airport operators and national statistics offices, as compiled on Wikipedia.', region: 'Europe' },
    { slug: 'united-states', title: 'Busiest Airports in the US', h1: `The busiest airports in the United States (${DATA_YEAR})`, list: US, unit: 'Boardings', src: 'FAA preliminary enplanement (passenger boarding) data, as compiled on Wikipedia. Total passengers are roughly double the boardings.', region: 'the United States' },
    { slug: 'asia', title: 'Busiest Airports in Asia', h1: `Asia's busiest airports (${DATA_YEAR})`, list: ASIA, unit: 'Passengers', src: 'Airport operators and national statistics, as compiled on Wikipedia. Some airports have not yet published full-year figures.', region: 'Asia' },
  ];
  for (const L of lists) {
    const path = `/busiest-airports/${L.slug ? L.slug + '/' : ''}`;
    const rows = L.list.filter(([c]) => byCode[c]);
    const pool = rows.map(([c]) => byCode[c]);
    const top = pool.slice(0, 3);
    const c = crumbs([['/', 'Home'], ...(L.slug ? [['/busiest-airports/', 'Busiest airports']] : []), [path, L.title]]);
    const answer = `The busiest airport in ${L.region} is ${top[0].name} (${top[0].iata}) with about ${mil(rows[0][1])} million ${L.unit.toLowerCase()} in ${DATA_YEAR}, followed by ${top[1].name} (${top[1].iata}) and ${top[2].name} (${top[2].iata}).`;
    const f = faqBlock([
      [`What is the busiest airport in ${L.region}?`, answer],
      [`What are the codes of the busiest airports in ${L.region}?`, `The top ten are ${pool.slice(0, 10).map(a => a.iata).join(', ')}.`],
      ['Where do these figures come from?', L.src],
    ]);
    const desc = `${L.title} ${DATA_YEAR}: the top ${rows.length} ranked by ${L.unit.toLowerCase()}, with airport codes. #1 is ${top[0].iata} (${top[0].city}). Play the quiz.`;
    const body = `
<section class="hero"><div class="wrap">${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}<div class="hero-grid">
<div><span class="eyebrow">Rankings + quiz</span><h1>${esc(L.h1)}</h1><p class="lede">${esc(answer)}</p></div>
<div>${quizBlock('busiest-' + (L.slug || 'world'), `${L.title} quiz`, pool)}</div></div></div></section>
${adSlot()}<div class="wrap">
<p class="chips-row">${lists.filter(o => o !== L).map(o => `<a class="btn btn-ghost" href="/busiest-airports/${o.slug ? o.slug + '/' : ''}">${esc(o.title)}</a>`).join(' ')}</p>
<section class="section"><h2>Top ${rows.length}: ${esc(L.title.toLowerCase())}</h2>
<div class="table-wrap"><table class="list-table"><thead><tr><th>#</th><th>Code</th><th>Airport</th><th>City</th><th>Country</th><th>${L.unit} (${DATA_YEAR})</th></tr></thead><tbody>
${rows.map(([code, n], i) => { const a = byCode[code]; return `<tr><td>${i + 1}</td><td><a href="${airportUrl(a)}"><strong>${a.iata}</strong></a></td><td>${esc(a.name)}</td><td>${esc(a.city)}</td><td>${esc(a.countryName)}</td><td>${n ? n.toLocaleString('en-GB') : 'not yet published'}</td></tr>`; }).join('')}
</tbody></table></div>
<p class="muted">Source: ${esc(L.src)}</p></section>
${f.html}</div>`;
    const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: `${L.title} ${DATA_YEAR}`, itemListOrder: 'https://schema.org/ItemListOrderDescending', numberOfItems: rows.length, itemListElement: rows.map(([code], i) => ({ '@type': 'ListItem', position: i + 1, name: byCode[code].name, url: SITE + airportUrl(byCode[code]) })) };
    write(path, layout({ path, title: `${L.title} ${DATA_YEAR}: Top ${rows.length} with Codes | ${NAME}`.length <= 65 ? `${L.title} ${DATA_YEAR}: Top ${rows.length} with Codes | ${NAME}` : `${L.title} ${DATA_YEAR}: Top ${rows.length} with Codes`, description: desc, body, jsonld: [ld, c.ld, f.ld, quizLd(`${L.title} quiz`, desc, path, pool, 'Intermediate')] }), { priority: 0.9 });
  }
}

// ---------- Tricode daily puzzle ----------
function tricodePage() {
  const db = {};
  for (const a of airports) db[a.iata] = [a.lat, a.lon, a.name, a.city.split(/[\/(]/)[0].trim(), a.countryName, a.continent];
  writeFileSync(join(OUT, 'codes-db.json'), JSON.stringify(db));
  const answers = pick([...new Set([...EASY, ...WELL_KNOWN, ...WORLD.map(x => x[0]), ...EUROPE.slice(0, 40).map(x => x[0]), ...US.slice(0, 30).map(x => x[0]), ...ASIA.slice(0, 30).map(x => x[0])])].filter(c => byCode[c]), 9999, 20261213);
  const path = '/daily/tricode/';
  const c = crumbs([['/', 'Home'], ['/daily/', 'Daily Challenge'], [path, 'Tricode']]);
  const f = faqBlock([
    ['How do you play Tricode?', 'Guess the hidden three-letter airport code in six tries. Each guess must be a real airport code. Green means the right letter in the right place, yellow means the letter is in the code but in another place, and grey means it is not in the code. Each guess also shows how far that airport is from the answer and in which direction.'],
    ['Is there a new Tricode every day?', 'Yes. A new puzzle starts every day at midnight UTC, and everyone gets the same code.'],
    ['Are there hints?', 'After three guesses you see the continent of the answer, and after five guesses you see the country.'],
    ['Is Tricode like Wordle?', 'It works in a similar way, but with airport codes, and every guess also gives a distance and direction clue, so geography helps as much as spelling.'],
  ]);
  const body = `<div class="wrap narrow">${c.html}
<div class="tc-wrap"><h1>Tricode <span class="badge">Daily puzzle</span></h1>
<p class="lede">Guess today's airport code in 6 tries. 🟩 right letter, right place · 🟨 right letter, wrong place · each guess shows distance and direction to the answer.</p>
<div class="tricode" data-tricode><script type="application/json">${jsonScript({ a: Buffer.from(answers.join('')).toString('base64'), db: `/codes-db.json?v=${V}` })}</script><noscript><p>Tricode needs JavaScript.</p></noscript></div></div>
${adSlot()}
${f.html}
<section class="section"><h2>More daily games</h2><div class="cards"><a class="card" href="/daily/"><span class="emoji">📅</span><h3>Daily Challenge</h3><p>10 codes, same for everyone</p></a><a class="card" href="/quizzes/map/"><span class="emoji">🗺️</span><h3>Map quiz</h3><p>Click where the airport is</p></a></div></section></div>`;
  const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Tricode: daily airport code puzzle', applicationCategory: 'GameApplication', operatingSystem: 'Any', url: SITE + path, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
  write(path, layout({ path, title: `Tricode: Daily Airport Code Puzzle (Like Wordle) | ${NAME}`.length <= 65 ? `Tricode: Daily Airport Code Puzzle (Like Wordle) | ${NAME}` : 'Tricode: Daily Airport Code Puzzle, Like Wordle', description: 'Guess the hidden airport code in 6 tries. A free daily puzzle like Wordle, with distance and direction clues. New code every day.', body, jsonld: [app, c.ld, f.ld], scripts: ['/tricode.js'] }), { priority: 0.9 });
}

// ---------- Airport puzzles: word searches and crosswords ----------
const PZ = new Function(readFileSync(join(ROOT, 'src/puzzle-core.js'), 'utf8') + '\nreturn PZ;')();
const PZ_TYPES = {
  'word-search': { name: 'Word Search', plural: 'word searches', emoji: '🔎', attr: 'data-wordsearch' },
  crossword: { name: 'Crossword', plural: 'crosswords', emoji: '✏️', attr: 'data-crossword' },
};
const pzUrl = (type, slug) => `/puzzles/${type}/${slug}/`;
function pzRows(t) {
  // Rows of { display, code, clue, href, country } for a theme, checked against the airport data.
  return t.items.map(x => {
    if (t.kind === 'word') return { display: x[0], code: '', clue: x[1], href: '' };
    if (t.kind === 'airline') return { display: x[1], code: x[0], clue: `Airline with the code ${x[0]} (${x[2]})`, href: '', country: x[2] };
    const a = byCode[x[0]];
    if (!a) { console.warn(`puzzles: unknown airport code ${x[0]} in ${t.slug}`); return null; }
    const where = a.country === 'US' ? a.region : a.countryName;
    if (t.kind === 'airport') return { display: x[1], code: x[0], clue: x[2], href: airportUrl(a), country: where, a };
    return { display: x[1], code: x[0], clue: `City with the airport code ${x[0]} (${where})`, href: airportUrl(a), country: where, a };
  }).filter(r => r && PZ.clean(r.display).length <= 12);
}
const pzWsItems = rows => rows.map(r => [r.display, r.display, r.code, r.href]);
const pzCwItems = rows => rows.map(r => [r.display, r.clue, r.display, r.href]);
function wsStatic(rows, seed) {
  const d = PZ.wordSearch(rows.map(r => ({ answer: r.display })), { seed, count: 12, size: 12 });
  const cells = d.grid.split('').map(ch => `<span class="ws-cell">${ch}</span>`).join('');
  return `<div class="ws-wrap"><div class="ws-grid" style="--n:${d.size}">${cells}</div><div class="ws-side"><h2 class="ws-list-h">Find these</h2><ul class="ws-list">${d.placed.map(p => `<li>${rows[p.i].code ? `<span class="code-chip">${esc(rows[p.i].code)}</span>` : ''}<span class="ws-w">${esc(rows[p.i].display)}</span></li>`).join('')}</ul></div></div>`;
}
function cwStatic(rows, seed) {
  const d = PZ.crossword(rows.map(r => ({ answer: r.display })), { seed, count: 12 });
  const nums = {};
  d.entries.forEach(e => { nums[e.r * d.w + e.c] = e.num; });
  const cells = d.grid.split('').map((ch, k) => ch === '#' ? '<div class="cw-cell blk"></div>' : `<div class="cw-cell">${nums[k] ? `<span class="cw-num">${nums[k]}</span>` : ''}</div>`).join('');
  const list = dir => d.entries.filter(e => e.dir === dir).map(e => `<li><b>${e.num}</b> ${esc(rows[e.i].clue)} (${PZ.enumeration(rows[e.i].display)})</li>`).join('');
  return `<div class="cw-wrap"><div class="cw-left"><div class="cw-grid" style="--w:${d.w}">${cells}</div></div><div class="cw-clues"><div class="cw-clue-box"><h2>Across</h2><ol class="cw-clue-list">${list('a')}</ol></div><div class="cw-clue-box"><h2>Down</h2><ol class="cw-clue-list">${list('d')}</ol></div></div></div>`;
}
function pzWidget(type, cfg, staticHtml) {
  return `<div class="pz" ${PZ_TYPES[type].attr}><script type="application/json">${jsonScript(cfg)}</script>${staticHtml}<noscript><p>The interactive puzzle needs JavaScript. You can still print this page and solve it on paper.</p></noscript></div>`;
}
const pzCard = (type, t) => `<a class="card" href="${pzUrl(type, t.slug)}"><span class="emoji" aria-hidden="true">${t.emoji}</span><h3>${esc(t.title)} ${PZ_TYPES[type].name.toLowerCase()}</h3><p>${esc(t.blurb)}</p></a>`;
const pzDailyWs = '<a class="card" href="/puzzles/word-search/daily/"><span class="emoji" aria-hidden="true">📅</span><h3>Daily word search</h3><p>A new airport word search every day, the same for everyone.</p><span class="badge easy">Daily</span></a>';
const pzDailyCw = '<a class="card" href="/puzzles/crossword/daily/"><span class="emoji" aria-hidden="true">🗓️</span><h3>Daily crossword</h3><p>A new mini airport crossword every day.</p><span class="badge medium">Daily</span></a>';
const pzDailyCards = () => `<a class="card" href="/puzzles/word-search/daily/"><span class="emoji" aria-hidden="true">📅</span><h3>Daily word search</h3><p>A new airport word search every day, the same for everyone.</p><span class="badge easy">Daily</span></a><a class="card" href="/puzzles/crossword/daily/"><span class="emoji" aria-hidden="true">🗓️</span><h3>Daily crossword</h3><p>A new mini airport crossword every day.</p><span class="badge medium">Daily</span></a><a class="card" href="/daily/tricode/"><span class="emoji" aria-hidden="true">🟩</span><h3>Tricode</h3><p>Guess the hidden airport code in 6 tries.</p><span class="badge easy">Daily</span></a>`;
const pzTitle = (main) => `${main} | ${NAME}`.length <= 65 ? `${main} | ${NAME}` : main;
const pzApp = (name, path) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, applicationCategory: 'GameApplication', operatingSystem: 'Any', url: SITE + path, isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } });

function puzzlePages() {
  const themes = PUZZLE_THEMES.map(t => ({ ...t, rows: pzRows(t) }));
  for (const t of themes) {
    for (const type of Object.keys(PZ_TYPES)) {
      const T = PZ_TYPES[type], isWs = type === 'word-search';
      const path = pzUrl(type, t.slug);
      const h1 = `${t.title} ${T.name.toLowerCase()}`;
      const c = crumbs([['/', 'Home'], ['/puzzles/', 'Puzzles'], [`/puzzles/${type}/`, `Airport ${T.plural}`], [path, t.title]]);
      const cfg = isWs ? { id: t.slug, items: pzWsItems(t.rows), seed: 1, count: 12, size: 12 } : { id: t.slug, items: pzCwItems(t.rows), seed: 1, count: 12 };
      const how = isWs
        ? `Find the 12 hidden words. Drag across the letters, or tap the first letter and then the last. Words run across, down and diagonally${t.kind !== 'word' ? '. Too easy? Switch to <strong>Show codes</strong> and you only see the ' + (t.kind === 'airline' ? 'airline code' : 'airport code') + ', so you have to work out the word first' : ''}. <strong>Hard</strong> mode adds backwards and upward words. Press <strong>New grid</strong> for a fresh puzzle from ${t.rows.length} words.`
        : `Click a square or a clue and type your answer. Press the same square again (or the space bar) to switch between across and down. <strong>Check</strong> marks wrong letters in red, and you can reveal a letter or a word if you get stuck. Press <strong>New crossword</strong> for a fresh grid from ${t.rows.length} clues.`;
      const answerRows = t.rows.map(r => `<tr><td>${r.code ? (r.href ? `<a class="code-chip" href="${r.href}">${esc(r.code)}</a>` : `<span class="code-chip">${esc(r.code)}</span>`) : ''}</td><td>${esc(r.display)}</td><td>${esc(t.kind === 'word' ? r.clue : (r.a ? r.a.name : r.country))}</td></tr>`).join('');
      const head = t.kind === 'word' ? '<th></th><th>Word</th><th>Meaning</th>' : t.kind === 'airline' ? '<th>Code</th><th>Airline</th><th>Country</th>' : `<th>Code</th><th>${t.kind === 'airport' ? 'Name' : 'City'}</th><th>Airport</th>`;
      const other = isWs ? 'crossword' : 'word-search';
      const f = faqBlock(isWs ? [
        [`How do I play the ${t.short} word search?`, `Find all 12 hidden words in the grid by dragging across the letters, or by tapping the first and last letter. Found words are coloured in and crossed off the list. You get a timer, a hint button and a new grid whenever you want one.`],
        ['Can I print this word search?', 'Yes. Press Print (or use your browser\'s print menu) and you get the grid and word list on one page, ready for a classroom, a long flight or a quiz night. It is free to use.'],
        ['What does Show codes do?', t.kind === 'word' ? 'This theme uses airport words rather than codes, so the full word list is always shown.' : `It hides the words and shows only the ${t.kind === 'airline' ? 'two-letter airline code' : 'three-letter airport code'}. You have to know (or guess) the ${t.kind === 'airline' ? 'airline' : t.kind === 'airport' ? 'airport name' : 'city'} before you can find it, which makes it a great way to learn the codes.`],
      ] : [
        [`How do I play the ${t.short} crossword?`, 'Click a square or a clue, then type. The cursor moves along the word as you type. Press the same square again or the space bar to switch direction, and use Check if you want to see wrong letters.'],
        ['Can I print this crossword?', 'Yes. Press Print to get the empty grid and all the clues on one page. It is free to use in classrooms and quiz nights.'],
        ['Is there a new crossword every day?', 'Yes. The daily airport crossword changes every day at midnight UTC and everyone gets the same puzzle. You can also press New crossword on this page for a fresh grid at any time.'],
      ]);
      const body = `<div class="wrap">${c.html}
<div class="pz-head no-print"><h1>${esc(h1)} <span class="badge">${isWs ? 'Word search' : 'Crossword'}</span></h1>
<p class="lede">${t.intro}</p></div>
<h2 class="print-only">${esc(h1)}</h2>
${pzWidget(type, cfg, isWs ? wsStatic(t.rows, 1) : cwStatic(t.rows, 1))}
<p class="print-only sheet-foot">More free airport puzzles at www.airportcodesquiz.com/puzzles/</p>
<div class="no-print">${adSlot()}
<section class="section"><h2>How to play</h2><p>${how}</p></section>
<section class="section"><h2>Try the ${esc(t.short)} ${other === 'crossword' ? 'crossword' : 'word search'}</h2><div class="cards">${pzCard(other, t)}${pzDailyCards()}</div></section>
<section class="section"><details class="pz-answers"><summary>Show all ${t.rows.length} ${t.kind === 'word' ? 'words' : 'answers with codes'}</summary><div class="table-wrap"><table class="list-table"><thead><tr>${head}</tr></thead><tbody>${answerRows}</tbody></table></div></details>
${t.kind === 'city' || t.kind === 'airport' ? `<p>Want to learn these codes properly? Try the <a href="/quizzes/">airport code quizzes</a> or drill them in <a href="/practice/">Learn mode</a>.</p>` : t.kind === 'airline' ? '<p>Test yourself on the codes in the <a href="/quizzes/airline-codes/">airline codes quiz</a>.</p>' : '<p>Ready for the codes themselves? Start with the <a href="/quizzes/easy/">easy airport codes quiz</a>.</p>'}</section>
${f.html}
<section class="section"><h2>More airport ${T.plural}</h2><div class="cards">${themes.filter(x => x.slug !== t.slug).map(x => pzCard(type, x)).join('')}</div></section></div></div>`;
      const main = isWs ? `Airport Word Search: ${t.title}` : `Airport Crossword: ${t.title}`;
      const desc = isWs
        ? `Free ${t.short} word search: find 12 hidden ${t.kind === 'word' ? 'words' : t.kind === 'airline' ? 'airlines' : t.kind === 'airport' ? 'airport names' : 'cities'}${t.kind === 'word' ? '' : ', or play with only the codes shown'}. Play online with a timer or print it.`
        : `Free ${t.short} crossword: ${t.kind === 'word' ? 'airport words' : 'clues built on ' + (t.kind === 'airline' ? 'airline' : 'airport') + ' codes'}. Play online with check and reveal, get a new grid any time, or print it.`;
      write(path, layout({ path, title: pzTitle(main), description: desc, body, jsonld: [pzApp(main, path), c.ld, f.ld], scripts: ['/puzzles.js'] }), { priority: 0.7 });
    }
  }
  // Daily puzzles: theme and grid picked from the date in the browser.
  for (const type of Object.keys(PZ_TYPES)) {
    const T = PZ_TYPES[type], isWs = type === 'word-search';
    const path = `/puzzles/${type}/daily/`;
    const c = crumbs([['/', 'Home'], ['/puzzles/', 'Puzzles'], [`/puzzles/${type}/`, `Airport ${T.plural}`], [path, 'Daily']]);
    const pool = themes;
    const cfg = { id: 'daily', daily: true, offset: isWs ? 0 : 3, count: 12, size: 12, themes: pool.map(t => ({ title: t.title, items: isWs ? pzWsItems(t.rows) : pzCwItems(t.rows) })) };
    const seed = PZ.daySeed(TODAY), t0 = pool[(seed + cfg.offset) % pool.length];
    const f = faqBlock([
      [`When does the daily ${T.name.toLowerCase()} change?`, 'Every day at midnight UTC. Everyone gets the same puzzle, so you can race your friends.'],
      ['What themes are there?', `The theme rotates daily: ${themes.map(t => t.short).join(', ')}.`],
    ]);
    const body = `<div class="wrap">${c.html}
<div class="pz-head no-print"><h1>Daily airport ${T.name.toLowerCase()} <span class="badge">New every day</span></h1>
<p class="lede">${isWs ? 'A fresh airport word search every day: 12 hidden words, one theme, the same grid for everyone. How fast can you find them all?' : 'A fresh mini airport crossword every day, with clues built on airport and airline codes. The same grid for everyone.'}</p></div>
${pzWidget(type, cfg, isWs ? wsStatic(t0.rows, seed) : cwStatic(t0.rows, seed))}
<div class="no-print">${adSlot()}
<section class="section"><h2>More daily games</h2><div class="cards">${pzDailyCards()}<a class="card" href="/daily/"><span class="emoji" aria-hidden="true">☀️</span><h3>Daily Challenge</h3><p>10 airport codes, same for everyone.</p></a></div></section>
${f.html}
<section class="section"><h2>Pick a theme</h2><div class="cards">${themes.map(x => pzCard(type, x)).join('')}</div></section></div></div>`;
    const main = `Daily Airport ${T.name}: New Every Day`;
    write(path, layout({ path, title: pzTitle(main), description: isWs ? 'A free airport word search every day. 12 hidden cities, airports or airlines, the same grid for everyone. Play online or print it.' : 'A free mini airport crossword every day, with clues built on airport and airline codes. The same grid for everyone. Play online or print it.', body, jsonld: [pzApp(main, path), c.ld, f.ld], scripts: ['/puzzles.js'] }), { priority: 0.8 });
  }
  // Index page per type
  for (const type of Object.keys(PZ_TYPES)) {
    const T = PZ_TYPES[type], isWs = type === 'word-search';
    const path = `/puzzles/${type}/`;
    const c = crumbs([['/', 'Home'], ['/puzzles/', 'Puzzles'], [path, `Airport ${T.plural}`]]);
    const body = `<div class="wrap">${c.html}<h1>Airport ${T.plural}</h1>
<p class="lede">${isWs ? `Free airport word searches you can play online or print. ${themes.length} themes, from the world's busiest airports to airline names, each with a "show codes" mode that turns the puzzle into an airport code quiz.` : `Free airport crosswords you can play online or print. ${themes.length} themes with clues built on airport codes, airline codes and airport words, and a new grid whenever you want one.`}</p>
<div class="cards">${isWs ? pzDailyWs : pzDailyCw}${themes.map(x => pzCard(type, x)).join('')}</div>
${adSlot()}
<p>Prefer the other kind? Try the <a href="/puzzles/${isWs ? 'crossword' : 'word-search'}/">airport ${isWs ? 'crosswords' : 'word searches'}</a>, or see <a href="/puzzles/">all airport puzzles</a>.</p></div>`;
    write(path, layout({ path, title: pzTitle(`Airport ${isWs ? 'Word Searches' : 'Crosswords'}: Free & Printable`), description: isWs ? `Free airport word searches: ${themes.length} themes including busiest airports, holiday airports, US airports and airlines. Play online or print.` : `Free airport crosswords: ${themes.length} themes with clues built on airport and airline codes. Play online with check and reveal, or print.`, body, jsonld: [c.ld] }), { priority: 0.8 });
  }
  // Hub
  const path = '/puzzles/';
  const c = crumbs([['/', 'Home'], [path, 'Puzzles']]);
  const f = faqBlock([
    ['What airport puzzles are there?', `There are airport word searches and airport crosswords in ${themes.length} themes (${themes.map(t => t.short).join(', ')}), a daily word search, a daily crossword and Tricode, a daily airport code guessing game.`],
    ['Are the puzzles free and printable?', 'Yes. Every puzzle is free to play online with no sign-up, and every word search and crossword has a Print button for classrooms, quiz nights and long flights.'],
    ['Do the puzzles help you learn airport codes?', 'Yes. Word searches have a Show codes mode that shows only the airport or airline code, and the crossword clues are built on codes, so you have to know the code to solve them.'],
  ]);
  const body = `<div class="wrap">${c.html}<h1>Airport puzzles</h1>
<p class="lede">Word searches, crosswords and daily brain teasers for aviation fans. All free, all printable, and all secretly teaching you airport codes.</p>
<h2>Daily puzzles</h2><div class="cards">${pzDailyCards()}</div>
<h2 id="word-search">Airport word searches</h2><div class="cards">${themes.map(x => pzCard('word-search', x)).join('')}</div>
${adSlot()}
<h2 id="crossword">Airport crosswords</h2><div class="cards">${themes.map(x => pzCard('crossword', x)).join('')}</div>
<section class="section"><h2>More ways to play</h2><p>Prefer a straight quiz? Try the <a href="/quizzes/">airport code quizzes</a>, the <a href="/quizzes/map/">map quiz</a> or the <a href="/printable/">printable quiz sheets</a>.</p></section>
${f.html}</div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Airport puzzles', itemListElement: [...themes.map(t => pzUrl('word-search', t.slug)), ...themes.map(t => pzUrl('crossword', t.slug))].map((u, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + u })) };
  write(path, layout({ path, title: pzTitle('Airport Puzzles: Word Searches & Crosswords'), description: `Free airport puzzles: word searches and crosswords in ${themes.length} themes, plus a daily word search and crossword. Play online or print them.`, body, jsonld: [ld, c.ld, f.ld] }), { priority: 0.8 });
}

// ---------- Learn mode (spaced repetition) ----------
function learnPage() {
  const deck = [...new Set([...EASY, ...WORLD.map(x => x[0]), ...WELL_KNOWN, ...EUROPE.slice(0, 60).map(x => x[0]), ...US.slice(0, 50).map(x => x[0]), ...ASIA.slice(0, 50).map(x => x[0])])].filter(c => byCode[c] && /^[A-Z]{3}$/.test(c));
  const path = '/practice/';
  const c = crumbs([['/', 'Home'], [path, 'Learn mode']]);
  const f = faqBlock([
    ['What is the fastest way to learn airport codes?', 'Use spaced repetition: test yourself, then review each code just before you would forget it. Codes you miss come back the same day, and codes you know come back after 1, 3, 7, 16 and then 35 days. Most people can learn the 100 busiest airport codes in two weeks with 5 minutes a day.'],
    ['How does Learn mode work?', 'Each round has 10 cards. Codes that are due for review come first, then new codes from the world\'s busiest and best-known airports. A right answer moves the code up a level so you see it less often; a wrong answer sends it back to the start.'],
    ['Do codes I miss in other quizzes get added?', 'Yes. Any airport code you get wrong in a quiz on this site is added to Learn mode automatically, so you can practise exactly the codes you find hard.'],
    ['Is my progress saved?', 'Your progress is saved in your browser on this device. There is no account and nothing is sent to us. Clearing your browser data resets it.'],
    ['When is a code mastered?', 'A code counts as mastered once you have answered it correctly at five spaced reviews in a row.'],
  ]);
  const body = `<div class="wrap narrow">${c.html}
<h1>Learn Airport Codes <span class="badge">Spaced repetition</span></h1>
<p class="lede">The quickest way to memorise airport codes: 10 cards a round, and the codes you miss keep coming back until they stick. ${deck.length} of the world's most useful codes, plus any you miss in our other quizzes.</p>
<div class="learn" data-learn><script type="application/json">${jsonScript({ d: Buffer.from(deck.join('')).toString('base64'), db: `/codes-db.json?v=${V}` })}</script><noscript><p>Learn mode needs JavaScript.</p></noscript></div>
${adSlot()}
<section class="section"><h2>How to memorise airport codes</h2>
<p>Many codes are easy once you know the pattern: the code is often the first letters of the city (<a href="/airports/mad/">MAD</a> Madrid, <a href="/airports/ams/">AMS</a> Amsterdam). Others keep an old name (<a href="/airports/ord/">ORD</a> was Orchard Field, <a href="/airports/pek/">PEK</a> is from Peking). Most Canadian codes start with Y, and codes starting with N were reserved for the US Navy, which is why Newark is <a href="/airports/ewr/">EWR</a>. Learn the patterns, then let spaced repetition handle the rest.</p>
<p>When you are ready, test yourself with the <a href="/quizzes/easy/">easy quiz</a>, try the <a href="/daily/tricode/">Tricode daily puzzle</a>, or browse the <a href="/busiest-airports/">busiest airports</a>.</p></section>
${f.html}</div>`;
  const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Learn airport codes with spaced repetition', applicationCategory: 'EducationalApplication', operatingSystem: 'Any', url: SITE + path, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
  write(path, layout({ path, title: `Learn Airport Codes Fast: Spaced Repetition Practice`, description: `Memorise airport codes with spaced repetition. 10 cards a round, missed codes come back until they stick. ${deck.length} key codes, free, no sign-up.`, body, jsonld: [app, c.ld, f.ld], scripts: ['/learn.js'] }), { priority: 0.8 });
}

// ---------- Passport (badges and stamps) ----------
function passportPage() {
  const path = '/passport/';
  const c = crumbs([['/', 'Home'], [path, 'Your passport']]);
  const f = faqBlock([
    ['How do I earn passport stamps?', 'Score 8 out of 10 or more on a continent, country or US state quiz and that region is stamped in your passport. Collect all six continents for the Globetrotter badge.'],
    ['How do I unlock badges?', 'Badges unlock as you play: finish your first quiz, score a perfect 10, solve the Tricode puzzle, win a head-to-head challenge, master codes in Learn mode and more. Locked badges show what you need to do.'],
    ['Do I need an account?', 'No. Your passport is saved in your browser on this device, and nothing is sent to us. Clearing your browser data resets it.'],
  ]);
  const body = `<div class="wrap narrow">${c.html}
<h1>Your airport codes passport 🛂</h1>
<p class="lede">Collect a stamp for every continent, country and US state you master, and unlock badges as you play.</p>
<div class="passport" data-passport><noscript><p>Your passport needs JavaScript.</p></noscript></div>
<section class="section"><h2>Where to start</h2><div class="cards">${[...QUIZZES.filter(q => q.continent).slice(0, 3), SPECIAL[0], SPECIAL[1]].map(quizCard).join('')}</div></section>
${f.html}</div>`;
  write(path, layout({ path, title: `Your Passport: Badges and Stamps | ${NAME}`, description: 'Collect passport stamps for every continent, country and US state you master, and unlock badges as you play free airport code quizzes.', body, jsonld: [c.ld, f.ld] }), { priority: 0.5 });
}

// ---------- Sprint modes (pilot / cabin crew) ----------
function sprintPages() {
  const deck = [...new Set([...EASY, ...WORLD.map(x => x[0]), ...WELL_KNOWN, ...EUROPE.slice(0, 60).map(x => x[0]), ...US.slice(0, 50).map(x => x[0]), ...ASIA.slice(0, 50).map(x => x[0])])].map(c => byCode[c]).filter(Boolean);
  const short = a => a.city.split(/[\/(,]/)[0].trim();
  const modes = [
    { slug: 'pilot-mode', id: 'pilot', label: 'Pilot mode', codeName: 'four-letter ICAO code', headline: 'Pilot mode: ICAO codes against the clock', badge: 'pilot', badgeAt: 20,
      pool: deck.filter(a => a.icao && /^[A-Z]{4}$/.test(a.icao)).map(a => [a.icao, a.name, short(a), a.countryName]),
      ranks: [[0, 'Student pilot'], [8, 'First Officer'], [14, 'Captain'], [20, 'Senior Captain'], [28, 'Chief Pilot']],
      title: 'Pilot Mode: Timed ICAO Airport Codes Quiz', h1: 'Pilot mode 👨‍✈️', eyebrow: 'Hard · 60-second sprint',
      lede: 'Pilots and air traffic control use four-letter ICAO codes: EGLL for Heathrow, KJFK for New York JFK, OMDB for Dubai. You have 60 seconds to name as many as you can. Wrong answers cost 3 seconds.',
      faqs: [['What is pilot mode?', 'A 60-second timed quiz on four-letter ICAO airport codes, the codes used in flight plans and by air traffic control. Each right answer scores a point and each wrong answer takes 3 seconds off the clock.'],
        ['What is a good score in pilot mode?', 'Under 8 is Student pilot, 8 or more is First Officer, 14 or more is Captain, 20 or more is Senior Captain and earns the Captain badge, and 28 or more is Chief Pilot.'],
        ['How are ICAO codes different from IATA codes?', 'IATA codes have three letters and appear on tickets and bag tags. ICAO codes have four letters, and the first letter usually shows the region: E for northern Europe, K for the contiguous United States, O for the Middle East.']] },
    { slug: 'cabin-crew-mode', id: 'crew', label: 'Cabin crew mode', codeName: 'three-letter airport code', headline: 'Cabin crew mode: airport codes against the clock', badge: 'crew', badgeAt: 25,
      pool: deck.map(a => [a.iata, a.name, short(a), a.countryName]),
      ranks: [[0, 'Trainee crew'], [10, 'Cabin crew'], [18, 'Senior cabin crew'], [25, 'Purser'], [32, 'Cabin services director']],
      title: 'Cabin Crew Mode: Timed Airport Codes Quiz', h1: 'Cabin crew mode 💺', eyebrow: '60-second sprint',
      lede: 'Cabin crew read airport codes on every roster, bag tag and boarding pass. How many three-letter codes can you name in 60 seconds? Wrong answers cost 3 seconds.',
      faqs: [['What is cabin crew mode?', 'A 60-second timed quiz on the three-letter IATA codes of the world\'s busiest and best-known airports. Each right answer scores a point and each wrong answer takes 3 seconds off the clock.'],
        ['What is a good score in cabin crew mode?', 'Under 10 is Trainee crew, 10 or more is Cabin crew, 18 or more is Senior cabin crew, 25 or more is Purser and earns the Senior crew badge, and 32 or more is Cabin services director.'],
        ['Do cabin crew need to know airport codes?', 'Yes. Rosters, boarding passes and bag tags all use three-letter airport codes, and many airline training courses test the codes of the airline\'s destinations.']] },
  ];
  for (const m of modes) {
    const path = `/quizzes/${m.slug}/`;
    const c = crumbs([['/', 'Home'], ['/quizzes/', 'Quizzes'], [path, m.label]]);
    const f = faqBlock(m.faqs);
    const widget = `<div class="sprint-wrap quiz" data-sprint><script type="application/json">${jsonScript({ id: m.id, label: m.label, codeName: m.codeName, headline: m.headline, badge: m.badge, badgeAt: m.badgeAt, ranks: m.ranks, pool: m.pool })}</script><noscript><p>This game needs JavaScript.</p></noscript></div>`;
    const other = modes.find(o => o !== m);
    const body = `${specialHero(c, m.eyebrow, m.h1, `<p class="lede">${m.lede}</p><p class="lede">${m.pool.length} airports · 60 seconds · ${m.ranks.length} ranks to earn</p>`, widget)}
${adSlot()}
<div class="wrap">
<section class="section"><h2>Ranks</h2><ul class="chips">${m.ranks.map(([n, r]) => `<li><span>${esc(r)} <span class="muted">(${n}+)</span></span></li>`).join('')}</ul>
<p>Want to practise first? Try the ${m.id === 'pilot' ? '<a href="/quizzes/icao-codes/">ICAO codes quiz</a>' : '<a href="/quizzes/easy/">easy quiz</a>'} without a timer, or drill the codes you miss in <a href="/practice/">Learn mode</a>. Then try <a href="/quizzes/${other.slug}/">${other.label.toLowerCase()}</a>.</p></section>
${f.html}</div>`;
    write(path, layout({ path, title: `${m.title} | ${NAME}`.length <= 65 ? `${m.title} | ${NAME}` : m.title, description: `${m.lede.split('. ').slice(-2).join('. ')}`.slice(0, 155), body, jsonld: [c.ld, f.ld, quizLd(m.title, m.lede, path, [], m.id === 'pilot' ? 'Advanced' : 'Intermediate')], scripts: ['/sprint.js'] }), { priority: 0.8 });
  }
}

// ---------- run ----------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(join(ROOT, 'public'))) copyFileSync(join(ROOT, 'public', f), join(OUT, f));
copyFileSync(join(ROOT, 'src/styles.css'), join(OUT, 'styles.css'));
copyFileSync(join(ROOT, 'src/quiz.js'), join(OUT, 'quiz.js'));
copyFileSync(join(ROOT, 'src/map.js'), join(OUT, 'map.js'));
copyFileSync(join(ROOT, 'src/tricode.js'), join(OUT, 'tricode.js'));
copyFileSync(join(ROOT, 'src/learn.js'), join(OUT, 'learn.js'));
copyFileSync(join(ROOT, 'src/sprint.js'), join(OUT, 'sprint.js'));
writeFileSync(join(OUT, 'puzzles.js'), readFileSync(join(ROOT, 'src/puzzle-core.js'), 'utf8') + '\n' + readFileSync(join(ROOT, 'src/puzzles.js'), 'utf8'));

homePage();
dailyPage();
quizzesHub();
QUIZZES.forEach(quizPage);
mapPage();
icaoPage();
airlinePage();
dailyArchivePage();
countryPages();
statePages();
// States with too few airports have no page. Old links to them go to the US page instead of a 404.
writeFileSync(join(OUT, '_redirects'), Object.entries(usStates).filter(([, l]) => l.length < 5).map(([st]) => `${stateUrl(st)} /countries/united-states/ 301`).join('\n') + '\n');
printablePages();
embedPages();
airportIndex();
cityPages();
dataPage();
busiestPages();
tricodePage();
learnPage();
passportPage();
sprintPages();
puzzlePages();
airportPages();
learnPages();
staticPages();
seoFiles();
console.log(`Built ${sitemap.length} pages into dist/`);
