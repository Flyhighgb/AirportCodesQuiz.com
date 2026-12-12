// Daily Challenge leaderboard. Cloudflare Pages Function.
// Requires a KV namespace bound as LEADERBOARD (Pages project > Settings > Bindings).
//   GET  /api/leaderboard?date=YYYY-MM-DD  -> { top: [{ name, score, correct }] }
//   POST /api/leaderboard  { date, name, score, correct }

const MAX_SCORE = 2000; // 10 questions x (100 base + 50 speed + 50 streak/typed bonus)
const TOP_N = 50;
const BLOCKED = /(fuck|shit|cunt|nigg|fag|bitch|whore|slut|rape|nazi|hitler|porn|dick|cock|pussy|asshole|bastard)/i;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

const today = () => new Date().toISOString().slice(0, 10);

export async function onRequestGet({ request, env }) {
  if (!env.LEADERBOARD) return json({ top: [] });
  const date = new URL(request.url).searchParams.get('date') || today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Bad date' }, 400);
  const top = (await env.LEADERBOARD.get('lb:' + date, 'json')) || [];
  return json({ top: top.slice(0, 20) });
}

export async function onRequestPost({ request, env }) {
  if (!env.LEADERBOARD) return json({ error: 'Leaderboard is not set up yet.' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const { date, name, score, correct } = body || {};
  if (date !== today()) return json({ error: 'Only today\'s challenge can be submitted.' }, 400);
  const clean = String(name || '').trim();
  if (!/^[A-Za-z0-9 _.-]{2,16}$/.test(clean) || BLOCKED.test(clean.replace(/[\s_.-]/g, ''))) {
    return json({ error: 'Please choose a different name.' }, 400);
  }
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return json({ error: 'Invalid score' }, 400);
  if (!Number.isInteger(correct) || correct < 0 || correct > 10) return json({ error: 'Invalid score' }, 400);
  if (correct * 100 > score || score > correct * 200 + 0) return json({ error: 'Invalid score' }, 400);

  // One submission per IP per day.
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ipKey = `ip:${date}:${ip}`;
  if (await env.LEADERBOARD.get(ipKey)) return json({ error: 'You have already submitted a score today.' }, 429);
  await env.LEADERBOARD.put(ipKey, '1', { expirationTtl: 60 * 60 * 48 });

  const key = 'lb:' + date;
  const top = (await env.LEADERBOARD.get(key, 'json')) || [];
  top.push({ name: clean, score, correct, t: Date.now() });
  top.sort((a, b) => b.score - a.score || a.t - b.t);
  await env.LEADERBOARD.put(key, JSON.stringify(top.slice(0, TOP_N)), { expirationTtl: 60 * 60 * 24 * 90 });
  return json({ ok: true });
}
