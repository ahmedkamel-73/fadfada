import { body, cleanText, fail, json, preflight } from '../_lib/http.js';
import { AuthError, requireAdmin } from '../_lib/auth.js';
import { cairoDayLabel, cairoDayStart } from '../_lib/time.js';
import { currentQuestion } from '../_lib/questions.js';

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  try {
    await requireAdmin(request, env);

    if (request.method === 'GET') {
      // قسم المستخدمين: بحث بالاسم، ومع كل واحد عدّاد بوستاته وحالته.
      const wanted = new URL(request.url).searchParams.get('section');
      if (wanted === 'users') {
        const q = cleanText(new URL(request.url).searchParams.get('q'), 30);
        const rows = await env.DB.prepare(
          `SELECT u.id, u.username, u.emoji, u.points, u.role, u.created_at, u.banned,
                  (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id) AS posts,
                  (SELECT COUNT(*) FROM replies r WHERE r.user_id = u.id) AS replies
             FROM users u
            WHERE ?1 = '' OR u.username LIKE '%' || ?1 || '%'
            ORDER BY u.created_at DESC LIMIT 200`,
        ).bind(q).all();
        return json({
          users: (rows.results || []).map((row) => ({
            id: row.id,
            username: row.username,
            emoji: row.emoji,
            points: row.points || 0,
            role: row.role,
            createdAt: row.created_at,
            banned: Boolean(row.banned),
            posts: row.posts,
            replies: row.replies,
          })),
        });
      }

      // نظرة عامة: آخر ٧ أيام (بتوقيت القاهرة) + الإجماليات.
      if (wanted === 'overview') {
        const dayMs = 24 * 60 * 60 * 1000;
        const todayStart = cairoDayStart();
        const days = [];
        for (let i = 6; i >= 0; i -= 1) {
          const start = todayStart - i * dayMs;
          const end = start + dayMs;
          const [posts, users, replies, reactions] = await Promise.all([
            env.DB.prepare('SELECT COUNT(*) AS n FROM posts WHERE timestamp >= ?1 AND timestamp < ?2').bind(start, end).first(),
            env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE created_at >= ?1 AND created_at < ?2').bind(start, end).first(),
            env.DB.prepare('SELECT COUNT(*) AS n FROM replies WHERE created_at >= ?1 AND created_at < ?2').bind(start, end).first(),
            env.DB.prepare('SELECT COUNT(*) AS n FROM reactions_log WHERE created_at >= ?1 AND created_at < ?2').bind(start, end).first(),
          ]);
          days.push({
            label: cairoDayLabel(start),
            posts: posts?.n || 0,
            users: users?.n || 0,
            replies: replies?.n || 0,
            reactions: reactions?.n || 0,
          });
        }
        const totals = await env.DB.prepare(
          'SELECT COUNT(*) AS posts, SUM(likes) AS likes, SUM(hearts) AS hearts, SUM(coffees) AS coffees FROM posts',
        ).first();
        const totalsUsers = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
        const totalsReplies = await env.DB.prepare('SELECT COUNT(*) AS n FROM replies').first();
        return json({
          days,
          totals: {
            posts: totals?.posts || 0,
            users: totalsUsers?.n || 0,
            replies: totalsReplies?.n || 0,
            reactions: (totals?.likes || 0) + (totals?.hearts || 0) + (totals?.coffees || 0),
          },
        });
      }

      // قسم الأسئلة: القايمة كاملة + سؤال الليلة الحالي.
      if (wanted === 'questions') {
        const q = cleanText(new URL(request.url).searchParams.get('q') || '', 60);
        const rows = (await env.DB.prepare(
          'SELECT id, text, position FROM questions ORDER BY position, created_at',
        ).all()).results || [];
        const tonight = await currentQuestion(env);
        const filtered = q ? rows.filter((row) => row.text.includes(q)) : rows;
        return json({
          questions: filtered.map((row) => ({ id: row.id, text: row.text, position: row.position })),
          total: rows.length,
          tonight: tonight ? { id: tonight.id, text: tonight.text } : null,
        });
      }

      // قسم البوستات: بحث في النص أو اسم الكاتب، ومع كل بوست عدّاداته وحالته.
      if (wanted === 'posts') {
        const q = cleanText(new URL(request.url).searchParams.get('q'), 60);
        const rows = await env.DB.prepare(
          `SELECT p.id, p.author, p.text, p.timestamp, p.likes, p.hearts, p.coffees, p.ads_safe, p.hidden, p.expires_at,
                  (SELECT COUNT(*) FROM replies r WHERE r.post_id = p.id) AS replies
             FROM posts p
            WHERE ?1 = '' OR p.text LIKE '%' || ?1 || '%' OR p.author LIKE '%' || ?1 || '%'
            ORDER BY p.timestamp DESC LIMIT 100`,
        ).bind(q).all();
        return json({
          posts: (rows.results || []).map((row) => ({
            id: row.id,
            author: row.author,
            text: row.text,
            timestamp: row.timestamp,
            likes: row.likes || 0,
            hearts: row.hearts || 0,
            coffees: row.coffees || 0,
            replies: row.replies,
            adsSafe: Boolean(row.ads_safe),
            hidden: Boolean(row.hidden),
            expiresAt: row.expires_at || null,
          })),
        });
      }

      // ردود بوست واحد، للأدمن.
      if (wanted === 'replies') {
        const postId = cleanText(new URL(request.url).searchParams.get('postId'), 64);
        if (!postId) return fail('المنشور مطلوب.');
        const rows = await env.DB.prepare(
          'SELECT id, author, emoji, text, created_at FROM replies WHERE post_id = ?1 ORDER BY created_at ASC',
        ).bind(postId).all();
        return json({ replies: (rows.results || []).map((row) => ({
          id: row.id, author: row.author, emoji: row.emoji, text: row.text, createdAt: row.created_at,
        })) });
      }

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
      if (!wanted.length) return fail('اكتب سؤالًا واحدًا على الأقل.');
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

    // الأسئلة: إضافة سؤال جديد، أو مسح سؤال واحد بالـ id (مفيش مسح جماعي).
    if (action === 'addQuestion') {
      const text = cleanText(data.text, 120);
      if (text.length < 4) return fail('السؤال قصير جدًا.');
      const existing = await env.DB.prepare('SELECT id, text FROM questions').all();
      const rows = existing.results || [];
      if (rows.some((row) => row.text === text)) return fail('السؤال موجود بالفعل');
      if (rows.length >= 200) return fail('بلغت القائمة الحد الأقصى.');
      const last = rows.length ? Math.max(...rows.map((row) => Number(row.position) || 0)) : 0;
      await env.DB.prepare(
        'INSERT INTO questions (id, text, position, created_at) VALUES (?1, ?2, ?3, ?4)',
      ).bind(crypto.randomUUID(), text, last + 1, Date.now()).run();
      return json({ ok: true });
    }

    if (action === 'deleteQuestion') {
      const questionId = cleanText(data.questionId, 64);
      const row = await env.DB.prepare('SELECT id FROM questions WHERE id = ?1').bind(questionId).first();
      if (!row) return fail('السؤال غير موجود.', 404);
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM questions').first();
      if ((count?.n || 0) <= 1) return fail('يجب بقاء سؤال واحد على الأقل.');
      await env.DB.prepare('DELETE FROM questions WHERE id = ?1').bind(questionId).run();
      return json({ ok: true });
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

    // ---------- إدارة المستخدمين ----------
    if (['banUser', 'unbanUser', 'makeAdmin', 'deleteUser'].includes(action)) {
      const userId = cleanText(data.userId, 64);
      if (!userId) return fail('المستخدم مطلوب');
      const target = await env.DB.prepare('SELECT id, username, role FROM users WHERE id = ?1').bind(userId).first();
      if (!target) return fail('المستخدم غير موجود.', 404);

      // مفيش أدمن يحظر أو يمسح أدمن تاني — القاعدة هنا في السيرفر، مش في الواجهة بس.
      if (target.role === 'admin' && (action === 'banUser' || action === 'deleteUser')) {
        return fail('غير مسموح بحظر أو حذف أدمن', 403);
      }
      if (action === 'banUser') {
        await env.DB.prepare('UPDATE users SET banned = 1, banned_at = ?1 WHERE id = ?2')
          .bind(Date.now(), userId).run();
        return json({ ok: true, banned: true });
      }
      if (action === 'unbanUser') {
        await env.DB.prepare('UPDATE users SET banned = 0, banned_at = NULL WHERE id = ?1')
          .bind(userId).run();
        return json({ ok: true, banned: false });
      }
      if (action === 'makeAdmin') {
        await env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?1").bind(userId).run();
        return json({ ok: true, role: 'admin' });
      }
      // مسح الحساب: بوستاته وردوده وتفاعلاته معاه.
      await deleteAccount(env, target);
      return json({ ok: true, deleted: true });
    }

    const postId = cleanText(data.postId, 64);
    if (!postId) return fail('المنشور مطلوب.');

    // إخفاء: البوست مبيظهرش في الساحة، بس بيفضل موجود وصاحبه يشوفه.
    if (action === 'hidePost' || action === 'unhidePost') {
      await env.DB.prepare('UPDATE posts SET hidden = ?1, hidden_at = ?2 WHERE id = ?3')
        .bind(action === 'hidePost' ? 1 : 0, action === 'hidePost' ? Date.now() : null, postId).run();
      return json({ ok: true, hidden: action === 'hidePost' });
    }
    if (action === 'restoreAds') {
      await env.DB.prepare('UPDATE posts SET ads_safe = 1 WHERE id = ?1').bind(postId).run();
      return json({ ok: true });
    }
    if (action === 'deletePost') {
      await env.DB.prepare('DELETE FROM posts WHERE id = ?1').bind(postId).run();
      await env.DB.prepare('DELETE FROM reports WHERE post_id = ?1').bind(postId).run();
      return json({ ok: true });
    }
    return fail('إجراء غير صحيح.');
  } catch (error) {
    if (error instanceof AuthError) return fail(error.message, error.status);
    return fail('حدث خطأ في الخادم.', 500);
  }
}


// مسح حساب: بوستاته، ردوده، ردود الناس على بوستاته، تفاعلاته، وبلاغاته.
// بنمشي على الصفوف صف صف بالـ id — مفيش أي حذف شامل.
async function deleteAccount(env, user) {
  const posts = (await env.DB.prepare('SELECT id FROM posts WHERE author_id = ?1').bind(user.id).all()).results || [];
  for (const post of posts) {
    await env.DB.prepare('DELETE FROM posts WHERE id = ?1').bind(post.id).run();
    await env.DB.prepare('DELETE FROM reports WHERE post_id = ?1').bind(post.id).run();
    await env.DB.prepare('DELETE FROM replies WHERE post_id = ?1').bind(post.id).run();
  }
  await env.DB.prepare('DELETE FROM replies WHERE user_id = ?1').bind(user.id).run();
  await env.DB.prepare('DELETE FROM reports WHERE reporter_id = ?1').bind(user.id).run();

  // تفاعلاته: بتتشال من القوايم، والعدّادات بتنزل، ونقط صاحب البوست بتترجع.
  const touched = (await env.DB.prepare(
    "SELECT id, author_id, liked_by, hearted_by, coffeed_by FROM posts WHERE liked_by LIKE '%' || ?1 || '%' OR hearted_by LIKE '%' || ?1 || '%' OR coffeed_by LIKE '%' || ?1 || '%'",
  ).bind(user.id).all()).results || [];
  const POINTS = { liked_by: 1, hearted_by: 2, coffeed_by: 5 };
  for (const post of touched) {
    let pointsBack = 0;
    const patch = {};
    for (const [field, value] of Object.entries(POINTS)) {
      let list = [];
      try { list = JSON.parse(post[field] || '[]'); } catch { list = []; }
      if (!list.includes(user.id)) continue;
      const next = list.filter((id) => id !== user.id);
      patch[field] = JSON.stringify(next);
      pointsBack += value;
    }
    if (!Object.keys(patch).length) continue;
    const liked = patch.liked_by ?? post.liked_by ?? '[]';
    const hearted = patch.hearted_by ?? post.hearted_by ?? '[]';
    const coffeed = patch.coffeed_by ?? post.coffeed_by ?? '[]';
    await env.DB.prepare(
      'UPDATE posts SET liked_by = ?1, hearted_by = ?2, coffeed_by = ?3, likes = ?4, hearts = ?5, coffees = ?6 WHERE id = ?7',
    ).bind(
      liked, hearted, coffeed,
      JSON.parse(liked).length, JSON.parse(hearted).length, JSON.parse(coffeed).length,
      post.id,
    ).run();
    if (pointsBack) {
      await env.DB.prepare('UPDATE users SET points = MAX(0, points - ?1) WHERE id = ?2')
        .bind(pointsBack, post.author_id).run();
    }
  }

  await env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(user.id).run();
}
