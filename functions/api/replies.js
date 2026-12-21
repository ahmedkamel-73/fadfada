import { body, cleanText, fail, json, preflight } from '../_lib/http.js';
import { AuthError, currentUser, requireActive } from '../_lib/auth.js';

const MAX = 60;

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  try {
    const viewer = await currentUser(request, env);

    if (request.method === 'GET') {
      const postId = cleanText(new URL(request.url).searchParams.get('postId'), 64);
      if (!postId) return fail('المنشور مطلوب.');
      const post = await env.DB.prepare('SELECT author_id FROM posts WHERE id = ?1').bind(postId).first();
      if (!post) return fail('المنشور غير موجود.', 404);
      const rows = await env.DB.prepare(
        'SELECT * FROM replies WHERE post_id = ?1 ORDER BY created_at ASC',
      ).bind(postId).all();
      return json({ replies: (rows.results || []).map((row) => publicReply(row, viewer, post)) });
    }

    if (request.method !== 'POST') return fail('method', 405);
    const user = await requireActive(request, env);
    const data = await body(request);
    const action = cleanText(data.action, 20);

    if (action === 'create') {
      const postId = cleanText(data.postId, 64);
      const raw = String(data.text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
      if (!postId) return fail('المنشور مطلوب.');
      if (!raw) return fail('اكتب ردّك أولًا.');
      if (raw.length > MAX) return fail(`الرد ${MAX} حرف على الأقصى`);
      const post = await env.DB.prepare('SELECT id, author_id FROM posts WHERE id = ?1').bind(postId).first();
      if (!post) return fail('المنشور غير موجود.', 404);

      const already = await env.DB.prepare(
        'SELECT id FROM replies WHERE post_id = ?1 AND user_id = ?2',
      ).bind(postId, user.id).first();
      if (already) return fail('رددت على هذا المنشور بالفعل. رد واحد فقط.', 409);

      const id = crypto.randomUUID();
      const now = Date.now();
      try {
        await env.DB.prepare(
          'INSERT INTO replies (id, post_id, user_id, author, emoji, text, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)',
        ).bind(id, postId, user.id, user.username, user.emoji || '✨', raw, now).run();
      } catch {
        return fail('رددت على هذا المنشور بالفعل. رد واحد فقط.', 409);
      }
      return json({
        reply: publicReply({
          id, post_id: postId, user_id: user.id, author: user.username,
          emoji: user.emoji || '✨', text: raw, created_at: now,
        }, user, post),
      });
    }

    if (action === 'delete') {
      const replyId = cleanText(data.replyId, 64);
      if (!replyId) return fail('الرد مطلوب.');
      const reply = await env.DB.prepare('SELECT * FROM replies WHERE id = ?1').bind(replyId).first();
      if (!reply) return fail('الرد غير موجود.', 404);
      const post = await env.DB.prepare('SELECT author_id FROM posts WHERE id = ?1').bind(reply.post_id).first();
      const allowed = reply.user_id === user.id || post?.author_id === user.id || user.role === 'admin';
      if (!allowed) return fail('غير مسموح.', 403);
      await env.DB.prepare('DELETE FROM replies WHERE id = ?1').bind(replyId).run();
      return json({ ok: true });
    }

    return fail('إجراء غير صحيح.');
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message, error.status);
    return fail('حدث خطأ في الخادم.', 500);
  }
}

export function publicReply(row, viewer, post) {
  return {
    id: row.id,
    author: row.author,
    emoji: row.emoji,
    text: row.text,
    createdAt: row.created_at,
    isMine: Boolean(viewer && row.user_id === viewer.id),
    canDelete: Boolean(viewer && (
      row.user_id === viewer.id || post?.author_id === viewer.id || viewer.role === 'admin'
    )),
  };
}
