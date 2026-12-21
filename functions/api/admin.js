import { body, cleanText, fail, json, preflight } from '../_lib/http.js';
import { AuthError, requireAdmin } from '../_lib/auth.js';

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  try {
    await requireAdmin(request, env);

    if (request.method === 'GET') {
      // عدّاد صغير بس: التطبيق بيسأل عليه كل دقيقة عشان يشوف في بلاغ جديد ولا لأ.
      if (new URL(request.url).searchParams.get('badge') === '1') {
        const unseenOnly = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE seen_at IS NULL').first();
        return json({ newReports: unseenOnly?.n || 0 });
      }
      const [users, posts, flagged, reports, questions, unseen] = await Promise.all([
        env.DB.prepare('SELECT COUNT(*) AS n FROM users').first(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM posts').first(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM posts WHERE ads_safe = 0').first(),
        env.DB.prepare(
          `SELECT r.id, r.post_id, r.reason, r.created_at, r.seen_at, p.text, p.author
             FROM reports r LEFT JOIN posts p ON p.id = r.post_id
            ORDER BY r.created_at DESC LIMIT 50`,
        ).all(),
        env.DB.prepare('SELECT id, text FROM questions ORDER BY position, created_at').all(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE seen_at IS NULL').first(),
      ]);
      return json({
        stats: {
          users: users?.n || 0,
          posts: posts?.n || 0,
          flagged: flagged?.n || 0,
          newReports: unseen?.n || 0,
        },
        reports: (reports.results || []).map((row) => ({
          id: row.id,
          postId: row.post_id,
          seenAt: row.seen_at || null,
          reason: row.reason,
          at: row.created_at,
          text: row.text,
          author: row.author,
        })),
        questions: (questions.results || []).map((row) => ({ id: row.id, text: row.text })),
      });
    }

    if (request.method !== 'POST') return fail('method', 405);
    const data = await body(request);
    const action = cleanText(data.action, 20);

    // أسئلة الليلة: الأدمن بيحرّر القائمة كلها من اللوحة.
    if (action === 'saveQuestions') {
      const list = Array.isArray(data.questions) ? data.questions : [];
      const wanted = [];
      for (const item of list) {
        const text = cleanText(item, 120);
        if (text.length >= 4 && !wanted.includes(text)) wanted.push(text);
        if (wanted.length >= 50) break;
      }
      if (!wanted.length) return fail('اكتب سؤال واحد على الأقل');
      const rows = (await env.DB.prepare('SELECT id, text FROM questions ORDER BY position, created_at').all()).results || [];
      const existing = new Set(rows.map((row) => row.text));
      for (const row of rows) {
        if (!wanted.includes(row.text)) {
          await env.DB.prepare('DELETE FROM questions WHERE id = ?1').bind(row.id).run();
        }
      }
      let position = rows.length + 1;
      for (const text of wanted) {
        if (existing.has(text)) continue;
        await env.DB.prepare(
          'INSERT INTO questions (id, text, position, created_at) VALUES (?1, ?2, ?3, ?4)',
        ).bind(crypto.randomUUID(), text, position, Date.now()).run();
        position += 1;
      }
      const fresh = (await env.DB.prepare('SELECT id, text FROM questions ORDER BY position, created_at').all()).results || [];
      return json({ ok: true, questions: fresh.map((row) => ({ id: row.id, text: row.text })) });
    }

    // البلاغ: «تم» بيعلّمه مقروء، عشان عدّاد «جديد» ينزل.
    if (action === 'seenReport' || action === 'seenAll') {
      const reportId = cleanText(data.reportId, 64);
      if (action === 'seenReport') {
        if (!reportId) return fail('البلاغ مطلوب');
        await env.DB.prepare('UPDATE reports SET seen_at = ?1 WHERE id = ?2 AND seen_at IS NULL')
          .bind(Date.now(), reportId).run();
      } else {
        await env.DB.prepare('UPDATE reports SET seen_at = ?1 WHERE seen_at IS NULL')
          .bind(Date.now()).run();
      }
      const unseen = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE seen_at IS NULL').first();
      return json({ ok: true, newReports: unseen?.n || 0 });
    }

    const postId = cleanText(data.postId, 64);
    if (!postId) return fail('البوست مطلوب');

    if (action === 'restoreAds') {
      await env.DB.prepare('UPDATE posts SET ads_safe = 1 WHERE id = ?1').bind(postId).run();
      return json({ ok: true });
    }
    if (action === 'deletePost') {
      await env.DB.prepare('DELETE FROM posts WHERE id = ?1').bind(postId).run();
      await env.DB.prepare('DELETE FROM reports WHERE post_id = ?1').bind(postId).run();
      return json({ ok: true });
    }
    return fail('action غلط');
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message, error.status);
    return fail('حصل خطأ في السيرفر', 500);
  }
}
