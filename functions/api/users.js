import { fail, json, preflight } from '../_lib/http.js';
import { AuthError, requireUser } from '../_lib/auth.js';
import { rankFor } from '../_lib/rank.js';

// أسماء ونقط ومكانة بس. مفيش أرقام تليفونات ولا إيميلات.
export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;
  if (request.method !== 'GET') return fail('method', 405);

  try {
    await requireUser(request, env);
    const result = await env.DB.prepare(
      'SELECT id, username, emoji, points FROM users ORDER BY points DESC LIMIT 100',
    ).all();
    const people = (result.results || []).map((row) => ({
      username: row.username,
      emoji: row.emoji,
      points: row.points,
      rank: rankFor(row.points).title,
    }));
    return json({ people });
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message, error.status);
    return fail('حصل خطأ في السيرفر', 500);
  }
}
