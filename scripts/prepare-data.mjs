// Converts OurAirports CSVs (public domain, https://ourairports.com/data/)
// into data/airports.json used by the site build.
//
// Usage: node scripts/prepare-data.mjs <folder-with-airports.csv-countries.csv-regions.csv>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/prepare-data.mjs <csv-folder>');
  process.exit(1);
}

function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const read = f => parseCSV(readFileSync(join(dir, f), 'utf8'));
const countries = Object.fromEntries(read('countries.csv').map(c => [c.code, c.name]));
const regions = Object.fromEntries(read('regions.csv').map(r => [r.code, r.name]));

const seen = new Set();
const out = [];
for (const a of read('airports.csv')) {
  const iata = (a.iata_code || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(iata)) continue;
  if (a.scheduled_service !== 'yes') continue;
  if (a.type !== 'large_airport' && a.type !== 'medium_airport') continue;
  if (seen.has(iata)) continue;
  seen.add(iata);
  const region = regions[a.iso_region] || '';
  out.push({
    iata,
    icao: (a.icao_code || a.gps_code || '').trim(),
    name: a.name.trim(),
    city: (a.municipality || '').trim() || region,
    region: /unassigned|\(/i.test(region) ? '' : region,
    regionCode: a.iso_region,
    country: a.iso_country,
    countryName: countries[a.iso_country] || a.iso_country,
    continent: a.continent,
    lat: +(+a.latitude_deg).toFixed(4),
    lon: +(+a.longitude_deg).toFixed(4),
    elev: a.elevation_ft ? +a.elevation_ft : null,
    size: a.type === 'large_airport' ? 'large' : 'medium',
    wiki: a.wikipedia_link || '',
  });
}
out.sort((x, y) => x.iata.localeCompare(y.iata));
writeFileSync(new URL('../data/airports.json', import.meta.url), JSON.stringify(out));
console.log(`Wrote ${out.length} airports`);
