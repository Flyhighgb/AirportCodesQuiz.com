// Static site generator for airportcodesquiz.com. No dependencies.
// Usage: node scripts/build.mjs   (outputs to dist/)
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EASY, STORIES, FAQS, WELL_KNOWN } from '../src/editorial.mjs';
import { ARTICLES } from '../src/learn.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist');
const SITE = 'https://www.airportcodesquiz.com';
const NAME = 'Airport Codes Quiz';
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'hello@airportcodesquiz.com';
// AdSense: set ADSENSE_CLIENT (e.g. ca-pub-1234567890123456) in Cloudflare Pages env vars to switch ads on.
const ADSENSE_CLIENT = process.env.ADSENSE_CLIENT || '';
const ADSENSE_SLOT = process.env.ADSENSE_SLOT || '';
const GA_ID = process.env.GA_ID || '';
const TODAY = new Date().toISOString().slice(0, 10);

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
  ['/learn/', 'Learn'],
];

function layout({ path, title, description, body, jsonld = [], ogType = 'website', noindex = false }) {
  const url = SITE + path;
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
<link rel="stylesheet" href="/styles.css">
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
<div><h4>Play</h4><ul><li><a href="/daily/">Daily Challenge</a></li><li><a href="/quizzes/easy/">Easy quiz</a></li><li><a href="/quizzes/tricky/">Tricky codes</a></li><li><a href="/quizzes/">All quizzes</a></li></ul></div>
<div><h4>Explore</h4><ul><li><a href="/airports/">Airport codes A–Z</a></li><li><a href="/countries/">Codes by country</a></li><li><a href="/learn/">Learn</a></li><li><a href="/faq/">FAQ</a></li></ul></div>
<div><h4>About</h4><ul><li><a href="/about/">About us</a></li><li><a href="/contact/">Contact</a></li><li><a href="/privacy/">Privacy policy</a></li><li><a href="/terms/">Terms of use</a></li></ul></div>
</div>
<p class="foot-note">© ${new Date().getFullYear()} ${NAME}. Airport data from <a href="https://ourairports.com/data/" rel="nofollow">OurAirports</a> (public domain). Not affiliated with IATA or ICAO.</p>
</div></footer>
<script src="/quiz.js" defer></script>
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
function quizBlock(id, title, pool, { count = 10, daily = false } = {}) {
  const data = { id, title, count, daily, pool: pool.map(a => daily && easySet.has(a.iata) ? [a.iata, a.name, a.city, a.countryName, 1] : [a.iata, a.name, a.city, a.countryName]) };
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
  const others = QUIZZES.filter(o => o.slug !== q.slug).slice(0, 6);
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
${f.html}
<section class="section"><h2>More quizzes</h2><div class="cards">${others.map(quizCard).join('')}</div></section>
</div>`;
  const short = q.title.replace(/:.*/, '');
  write(path, layout({ path, title: q.slug === 'tricky' ? q.title : `${short}: Free Online Quiz | ${NAME}`, description: desc, body, jsonld: [quizLd(q.title, desc, path, q.pool, q.level), c.ld, f.ld] }), { priority: 0.9 });
}

function quizCard(q) {
  return `<a class="card" href="/quizzes/${q.slug}/"><span class="emoji" aria-hidden="true">${q.emoji}</span><h3>${esc(q.title.replace(/:.*/, ''))}</h3><p>${esc(q.blurb)}</p><span class="badge ${q.badge}">${q.badge === 'region' ? 'Region' : q.badge}</span></a>`;
}

function homePage() {
  const path = '/';
  const board = EASY.slice(0, 7).map(c => byCode[c]).map(a => `<div class="board-row"><a class="c" href="${airportUrl(a)}">${a.iata}</a><span>${esc(a.city)}</span><span class="s">ON TIME</span></div>`).join('');
  const f = faqBlock(FAQS.slice(0, 5));
  const storyChips = Object.keys(STORIES).slice(0, 18).map(c => byCode[c]).filter(Boolean).map(a => `<li>${chip(a)}</li>`).join('');
  const desc = `Free airport codes quiz with ${plural(airports.length, 'airport')}. Play the Daily Challenge, quizzes by region and difficulty, and look up any IATA airport code.`;
  const body = `
<section class="hero"><div class="wrap hero-grid">
<div>
<span class="eyebrow">Free · No sign-up · ${airports.length.toLocaleString('en-GB')} airports</span>
<h1>How well do you know your airport codes?</h1>
<p class="lede">LHR, JFK, ORD, YYZ… Test yourself with the internet's most complete airport codes quiz. Play the Daily Challenge, pick a region, or look up the story behind any code.</p>
<div class="btn-row"><a class="btn btn-primary btn-lg" href="/daily/">Play today's challenge</a><a class="btn btn-ghost btn-lg" style="color:#fff;border-color:#3a4f8f" href="/quizzes/">Browse quizzes</a></div>
<div class="board" style="margin-top:28px" aria-label="Popular airport codes"><div class="board-row head"><span>CODE</span><span>DESTINATION</span><span class="s">STATUS</span></div>${board}</div>
</div>
<div>${quizBlock('home', 'Airport Codes Quiz', easyPool)}</div>
</div></section>
<div class="wrap">
<div class="stat-row">
<div class="stat"><strong>${airports.length.toLocaleString('en-GB')}</strong><span>airport codes</span></div>
<div class="stat"><strong>${new Set(airports.map(a => a.country)).size}</strong><span>countries</span></div>
<div class="stat"><strong>${QUIZZES.length}</strong><span>quizzes</span></div>
<div class="stat"><strong>1</strong><span>new challenge every day</span></div>
</div>
<section class="section"><h2>Pick your quiz</h2><p>By difficulty, by region, or the codes that make no sense at all.</p>
<div class="cards">${QUIZZES.map(quizCard).join('')}</div></section>
${adSlot()}
<section class="section"><h2>Codes with a story</h2><p>Why is Chicago ORD and Orlando MCO? Tap a code to find out.</p><ul class="chips">${storyChips}</ul></section>
<section class="section"><h2>Learn the codes</h2><div class="cards">${ARTICLES.map(a => `<a class="card" href="/learn/${a.slug}/"><h3>${esc(a.h1)}</h3><p>${esc(a.description.slice(0, 120))}…</p></a>`).join('')}</div></section>
<section class="section"><h2>Look up any airport code</h2><p>Browse all ${airports.length.toLocaleString('en-GB')} airports alphabetically or by country.</p>
<div class="az">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => `<a href="/airports/starting-with-${l.toLowerCase()}/">${l}</a>`).join('')}</div></section>
${f.html}
</div>`;
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: NAME, url: SITE + '/', logo: SITE + '/apple-touch-icon.png' };
  write(path, layout({ path, title: 'Airport Codes Quiz: Test Your Knowledge of IATA Airport Codes', description: desc, body, jsonld: [org, quizLd('Airport Codes Quiz', desc, path, easyPool, 'Beginner'), f.ld] }), { priority: 1.0 });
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
<p class="lede">Every quiz is free, has three game modes and draws 10 random questions, so no two rounds are the same.</p>
<h2>By difficulty</h2><div class="cards">${QUIZZES.filter(q => !q.continent && q.slug !== 'world').map(quizCard).join('')}</div>
<h2>By region</h2><div class="cards">${QUIZZES.filter(q => q.continent || q.slug === 'world').map(quizCard).join('')}</div>
${adSlot()}
<h2>By country</h2><p>Every country page has its own quiz and a full list of codes.</p>
<ul class="chips">${bigCountries.map(([cc, n]) => `<li><a href="/countries/${countrySlug[cc]}/">${esc(byCountry[cc][0].countryName)} <span class="muted">(${n})</span></a></li>`).join('')}</ul>
<p><a href="/countries/">See all countries →</a></p>
<h2>Daily Challenge</h2><p>Ten codes, once a day, the same for everyone. <a href="/daily/">Play today's challenge</a>.</p>
</div>`;
  write(path, layout({ path, title: `Airport Codes Quizzes: By Region, Country & Difficulty | ${NAME}`, description: 'Free airport code quizzes by difficulty, region and country, plus a Daily Challenge. Multiple choice or typed answers.', body, jsonld: [c.ld] }), { priority: 0.9 });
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
    const desc = `All ${plural(aps.length, 'airport code')} in ${name}${hasQuiz ? ', plus a free quiz' : ''}. Main airports: ${top}.`;
    const f = faqBlock([
      [`How many airports with scheduled flights are there in ${name}?`, `We list ${plural(aps.length, 'airport')} in ${name} with scheduled passenger service and an IATA code.`],
      [`What are the main airport codes in ${name}?`, `The main airports in ${name} include ${sorted.slice(0, 5).map(a => `${a.iata} (${a.name})`).join(', ')}.`],
    ], `${name} airport codes FAQ`);
    const regions = [...new Set(aps.map(a => a.region).filter(Boolean))];
    const body = hasQuiz ? `
<section class="hero"><div class="wrap">${c.html.replace('class="crumbs"', 'class="crumbs" style="color:#9fb0e0"')}<div class="hero-grid">
<div><span class="eyebrow">Country quiz</span><h1>${esc(name)} airport codes</h1><p class="lede">${esc(desc)}</p></div>
<div>${quizBlock('country-' + cc.toLowerCase(), `${name} Airport Codes Quiz`, aps)}</div></div></div></section>
${adSlot()}<div class="wrap">` : `<div class="wrap">${c.html}<h1>${esc(name)} airport codes</h1><p class="lede">${esc(desc)}</p>`;
    const rest = `
<section class="section"><h2>All airport codes in ${esc(name)}</h2>
<p class="answer">${esc(name)} has ${plural(aps.length, 'airport')} with scheduled flights and an IATA code. The busiest-type airports are ${esc(top)}.</p>
${studyTable(sorted, 1000)}</section>
${regions.length > 1 && regions.length < 60 ? `<p class="muted">Regions covered: ${esc(regions.sort().join(', '))}.</p>` : ''}
${f.html}
<p><a href="/quizzes/${CONTINENTS[aps[0].continent]?.slug || 'world'}/">Try the ${CONTINENTS[aps[0].continent]?.name || 'World'} airport codes quiz →</a></p>
</div>`;
    const ld = [c.ld, f.ld];
    if (hasQuiz) ld.push(quizLd(`${name} Airport Codes Quiz`, desc, path, sorted, 'Intermediate'));
    write(path, layout({ path, title: `${name} Airport Codes: All ${aps.length} Airports${hasQuiz ? ' + Quiz' : ''} | ${NAME}`, description: desc, body: body + rest, jsonld: ld }), { priority: aps.length > 20 ? 0.8 : 0.5 });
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

function airportPages() {
  for (const a of airports) {
    const path = airportUrl(a);
    const near = airports.filter(b => b !== a).map(b => [b, haversine(a, b)]).sort((x, y) => x[1] - y[1]).slice(0, 8);
    const sameCity = near.filter(([b, d]) => d < 80 && b.city === a.city).map(([b]) => b);
    const story = STORIES[a.iata];
    const cont = CONTINENTS[a.continent];
    const c = crumbs([['/', 'Home'], ['/airports/', 'Airport codes'], [`/countries/${countrySlug[a.country]}/`, a.countryName], [path, a.iata]]);
    const answer = `${a.iata} is the IATA airport code for ${a.name} in ${place(a)}.${a.icao ? ` Its ICAO code is ${a.icao}.` : ''}`;
    const faqs = [
      [`What airport is ${a.iata}?`, `${a.iata} is ${a.name}, located in ${place(a)}.`],
      ...(a.icao ? [[`What is the ICAO code for ${a.iata}?`, `The ICAO code for ${a.name} is ${a.icao}.`]] : []),
      [`What city is ${a.iata} airport in?`, `${a.iata} serves ${a.city}${a.countryName ? ', ' + a.countryName : ''}.`],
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
${story ? `<section class="story" style="margin-top:24px"><h2>Why is it ${a.iata}?</h2><p>${esc(story)}</p></section>` : ''}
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
    write(path, layout({ path, title: `${a.iata} Airport Code: ${a.name}, ${a.city} | ${NAME}`, description: desc, body, jsonld: [airportLd, c.ld, f.ld] }), { priority: a.size === 'large' ? 0.7 : 0.5 });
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
    const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: art.title, description: art.description, url: SITE + path, datePublished: '2026-12-12', dateModified: TODAY, author: { '@type': 'Organization', name: NAME, url: SITE + '/about/' }, publisher: { '@type': 'Organization', name: NAME, logo: { '@type': 'ImageObject', url: SITE + '/apple-touch-icon.png' } }, mainEntityOfPage: SITE + path };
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

  simplePage('/contact/', 'Contact', 'Get in touch with Airport Codes Quiz.', `<p>Found an error in an airport code, have an idea for a quiz, or want to work with us? Email <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>`, 0.3);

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
<p>Depending on where you live, you may have rights to access, correct or delete personal data, or to object to its processing. Contact us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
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
  writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map(u => `<url><loc>${u.loc}</loc><lastmod>${TODAY}</lastmod><priority>${u.priority.toFixed(1)}</priority></url>`).join('\n')}\n</urlset>\n`);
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

> ${NAME} (www.airportcodesquiz.com) is a free website for learning and testing knowledge of IATA airport codes. It has a Daily Challenge, quizzes by difficulty, region and country, and a reference page for each of ${airports.length.toLocaleString('en-GB')} airports with scheduled passenger flights, listing IATA and ICAO codes, location and the story behind the code.

## Quizzes
- [Daily Challenge](${SITE}/daily/): 10 airport codes per day, the same for everyone
${QUIZZES.map(q => `- [${q.title}](${SITE}/quizzes/${q.slug}/): ${q.blurb}`).join('\n')}

## Reference
- [Airport codes A–Z](${SITE}/airports/): every IATA airport code with scheduled service
- [Airport codes by country](${SITE}/countries/)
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

// ---------- run ----------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(join(ROOT, 'public'))) copyFileSync(join(ROOT, 'public', f), join(OUT, f));
copyFileSync(join(ROOT, 'src/styles.css'), join(OUT, 'styles.css'));
copyFileSync(join(ROOT, 'src/quiz.js'), join(OUT, 'quiz.js'));

homePage();
dailyPage();
quizzesHub();
QUIZZES.forEach(quizPage);
countryPages();
airportIndex();
airportPages();
learnPages();
staticPages();
seoFiles();
console.log(`Built ${sitemap.length} pages into dist/`);
