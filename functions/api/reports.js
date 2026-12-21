import { body, cleanText, fail, json, preflight } from '../_lib/http.js';
import { AuthError, requireActive } from '../_lib/auth.js';

const REASONS = ['مضايق', 'شتيمة', 'تهديد', 'كلام سياسي', 'محتوى غير لائق'];

// البلاغ مش بيمسح حاجة. بيشيل البوست من جانب الإعلانات بس،
// والبوست بيفضل موجود ومقروء زي ما هو.
export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;
  if (request.method !== 'POST') return fail('method', 405);

  try {
    const user = await requireActive(request, env);
    const data = await body(request);
    const postId = cleanText(data.postId, 64);
    const reason = REASONS.includes(data.reason) ? data.reason : 'غير محدد';

    const post = await env.DB.prepare('SELECT id, ads_safe FROM posts WHERE id = ?1').bind(postId).first();
    if (!post) return fail('المنشور غير موجود.', 404);

    const already = await env.DB.prepare(
      'SELECT id FROM reports WHERE post_id = ?1 AND reporter_id = ?2',
    ).bind(postId, user.id).first();
    if (already) return json({ ok: true, duplicate: true });

    await env.DB.prepare(
      'INSERT INTO reports (id, post_id, reporter_id, reason, created_at) VALUES (?1, ?2, ?3, ?4, ?5)',
    ).bind(crypto.randomUUID(), postId, user.id, reason, Date.now()).run();
    await env.DB.prepare('UPDATE posts SET ads_safe = 0 WHERE id = ?1').bind(postId).run();

    return json({ ok: true, adsSafe: false });
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message, error.status);
    return fail('حدث خطأ في الخادم.', 500);
  }
}
