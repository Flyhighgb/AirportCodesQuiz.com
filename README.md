# airportcodesquiz.com

The free home of airport code quizzes: a Daily Challenge, quizzes by difficulty, region and country, and a reference page for every IATA airport code with scheduled passenger flights.

Built as a fast static site with a zero-dependency Node build script. Every page is plain HTML (good for SEO, answer engines and AI crawlers), with a small JavaScript quiz engine on top.

## What gets built

| Section | URL | Count |
|---|---|---|
| Home with instant quiz | `/` | 1 |
| Daily Challenge | `/daily/` | 1 |
| Quizzes (easy, medium, hard, tricky, world, 6 continents) | `/quizzes/{slug}/` | 11 |
| Country pages with list + quiz | `/countries/{country}/` | ~230 |
| Airport pages (IATA, ICAO, location, nearby, story, mini-quiz) | `/airports/{code}/` | ~3,240 |
| A–Z index pages | `/airports/starting-with-{letter}/` | 26 |
| Guides | `/learn/{slug}/` | 6 |
| FAQ, About, Contact, Privacy, Terms | | 5 |

Plus `sitemap.xml`, `robots.txt` (allows search and AI crawlers), `llms.txt`, `404.html`, Open Graph image and JSON-LD structured data (WebSite, Organization, Quiz, Airport, FAQPage, Article, BreadcrumbList).

## Project layout

```
data/airports.json        processed airport data (from OurAirports, public domain)
scripts/prepare-data.mjs  rebuilds data/airports.json from OurAirports CSVs
scripts/build.mjs         generates the site into dist/
scripts/make-images.py    regenerates og.png and app icons (needs Pillow)
src/editorial.mjs         hand-written content: easy list, "why this code" stories, FAQs
src/learn.mjs             guide articles
src/quiz.js               quiz engine (modes, scoring, streaks, daily challenge, sharing)
src/styles.css            styles
public/                   static files copied as-is (favicon, icons, _headers)
```

## Build locally

```bash
npm run build     # outputs dist/
npm run serve     # http://localhost:8787
```

## Deploy on Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick this repository.
2. Build settings: Framework preset **None**, Build command `npm run build`, Build output directory `dist`.
3. Environment variable: `NODE_VERSION` = `22`.
4. After the first deploy: **Custom domains** → add `www.airportcodesquiz.com`, then add `airportcodesquiz.com` too.
5. Redirect the bare domain to www: **Rules** → **Redirect Rules** → create a rule for hostname `airportcodesquiz.com` → dynamic redirect to `concat("https://www.airportcodesquiz.com", http.request.uri.path)`, status 301, preserve query string.

Every push to `main` redeploys the site automatically.

## After launch

- **Google Search Console**: add `https://www.airportcodesquiz.com` (DNS verification is one click on Cloudflare), submit `sitemap.xml`.
- **Bing Webmaster Tools**: import from Search Console. Bing powers ChatGPT search and Copilot.
- **Email**: Cloudflare **Email Routing** can forward `hello@airportcodesquiz.com` to your own inbox (the address on the Contact and Privacy pages). Change it with the `CONTACT_EMAIL` environment variable.
- **Analytics** (optional): set `GA_ID` (e.g. `G-XXXXXXX`) as an environment variable, or turn on Cloudflare Web Analytics in the dashboard.

## Turning on AdSense

The site is AdSense-ready: privacy policy, about, contact and terms pages exist, and ad slots are built into the templates but stay hidden until you switch them on.

1. Apply at adsense.google.com with `airportcodesquiz.com`.
2. In Cloudflare Pages → Settings → Environment variables, add `ADSENSE_CLIENT` = your publisher ID (e.g. `ca-pub-1234567890123456`). Redeploy. This adds the AdSense script and generates `ads.txt` automatically.
3. Optionally create a display ad unit and set `ADSENSE_SLOT` to its slot ID to fill the reserved ad spaces (otherwise use Auto ads).
4. In AdSense → **Privacy & messaging**, turn on the GDPR consent message (required for UK and EU visitors).

## Updating airport data

Download `airports.csv`, `countries.csv` and `regions.csv` from https://ourairports.com/data/ into a folder, then:

```bash
node scripts/prepare-data.mjs /path/to/folder
npm run build
```
