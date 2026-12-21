import { body, cleanText, fail, json, preflight } from '../_lib/http.js';
import { AuthError, requireAdmin } from '../_lib/auth.js';

const SLOTS = ['top_feed', 'feed_every_5', 'login_banner', 'post_page'];

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  if (request.method === 'GET') {
    const result = await env.DB.prepare('SELECT slot, enabled, html FROM ads WHERE enabled = 1').all();
    const slots = {};
    for (const row of result.results || []) slots[row.slot] = row.html;
    return json({ slots });
  }

  try {
    await requireAdmin(request, env);
    if (request.method !== 'POST') return fail('method', 405);
    const data = await body(request);
    const slot = cleanText(data.slot, 40);
    if (!SLOTS.includes(slot)) return fail('المساحة غير صحيحة.');
    const html = String(data.html ?? '').slice(0, 4000);
    const enabled = data.enabled ? 1 : 0;
    await env.DB.prepare(
      `INSERT INTO ads (slot, enabled, html, updated_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(slot) DO UPDATE SET enabled = ?2, html = ?3, updated_at = ?4`,
    ).bind(slot, enabled, html, Date.now()).run();
    return json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message, error.status);
    return fail('حدث خطأ في الخادم.', 500);
  }
}
