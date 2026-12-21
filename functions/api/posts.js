import { body, cleanText, fail, json, preflight } from '../_lib/http.js';
import { AuthError, currentUser, requireActive } from '../_lib/auth.js';
import { isHighlighted, rankFor } from '../_lib/rank.js';
import { nextCairoMorning } from '../_lib/time.js';
import { currentQuestion } from '../_lib/questions.js';
import { publicReply } from './replies.js';

const POINTS = { like: 1, heart: 2, coffee: 5 };
const PAGE_SIZE = 20;
const MAX_PAGE = 50;

// المؤشر: وقت البوست ومعرّفه، عشان بوستين في نفس الميلي ثانية ميتكرروش ولا يتخطّوا.
function parseCursor(raw) {
  const value = String(raw || '');
  const split = value.indexOf('_');
  if (split < 1) return null;
  const timestamp = Number(value.slice(0, split));
  const id = value.slice(split + 1).trim();
  if (!Number.isFinite(timestamp) || !id) return null;
  return { timestamp, id };
}
const FIELDS = {
  like: { count: 'likes', list: 'liked_by' },
  heart: { count: 'hearts', list: 'hearted_by' },
  coffee: { count: 'coffees', list: 'coffeed_by' },
};

// اللي حسّوا زي كده: كل واحد اتسجل في أي نوع تفاعل، مرة واحدة بس.
function feltCount(row) {
  const people = new Set();
  for (const { list } of Object.values(FIELDS)) {
    let actors = [];
    try { actors = JSON.parse(row[list] || '[]'); } catch { actors = []; }
    for (const id of actors) people.add(id);
  }
  return people.size;
}

// ردود الصفحة كلها بضربة واحدة، مش استعلام لكل بوست.
async function repliesFor(env, rows, viewer) {
  const map = new Map();
  if (!rows.length) return map;
  const ids = rows.map((row) => row.id);
  const marks = ids.map((_, index) => `?${index + 1}`).join(',');
  let result = { results: [] };
  try {
    result = await env.DB.prepare(
      `SELECT * FROM replies WHERE post_id IN (${marks}) ORDER BY created_at ASC`,
    ).bind(...ids).all();
  } catch {
    result = { results: [] };
  }
  const owners = new Map(rows.map((row) => [row.id, row]));
  for (const reply of result.results || []) {
    const post = owners.get(reply.post_id);
    if (!map.has(reply.post_id)) map.set(reply.post_id, []);
    map.get(reply.post_id).push(publicReply(reply, viewer, post));
  }
  return map;
}

function publicPost(row, viewer, replies = []) {
  const mine = {};
  for (const [type, field] of Object.entries(FIELDS)) {
    let list = [];
    try { list = JSON.parse(row[field.list] || '[]'); } catch { list = []; }
    mine[type] = Boolean(viewer && list.includes(viewer.id));
  }
  const rank = rankFor(row.author_points);
  return {
    id: row.id,
    author: row.author,
    emoji: row.emoji,
    text: row.text,
    phase: row.phase,
    likes: row.likes,
    hearts: row.hearts,
    coffees: row.coffees,
    felt: feltCount(row),
    timestamp: row.timestamp,
    isSehhar: Boolean(row.is_sehhar),
    expiresAt: row.expires_at || null,
    questionId: row.question_id || null,
    hidden: Boolean(row.hidden),
    replies,
    adsSafe: Boolean(row.ads_safe),
    rank: { title: rank.title, badge: rank.badge },
    highlighted: isHighlighted(row.author_points),
    isMine: Boolean(viewer && row.author_id === viewer.id),
    mine,
  };
}

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  try {
    const viewer = await currentUser(request, env);

    if (request.method === 'GET') {
      const url = new URL(request.url);
      const wanted = cleanText(url.searchParams.get('id'), 64);
      if (wanted) {
        const row = await env.DB.prepare(
          `SELECT p.*, u.points AS author_points
             FROM posts p LEFT JOIN users u ON u.id = p.author_id
            WHERE p.id = ?1`,
        ).bind(wanted).first();
        if (!row) return fail('المنشور غير موجود.', 404);
        if (row.hidden && !(viewer && (row.author_id === viewer.id || viewer.role === 'admin'))) {
          return fail('المنشور غير موجود.', 404);
        }
        if (row.expires_at && row.expires_at <= Date.now()) {
          return json({ error: 'اختفى هذا الكلام مع الفجر', expired: true }, 410);
        }
        const single = await repliesFor(env, [row], viewer);
        return json({ post: publicPost(row, viewer, single.get(row.id) || []) });
      }
      // خواطري: بوستات المستخدم نفسه. بتخصه، فبتتجاب كلها من غير ترقيم.
      if (url.searchParams.get('mine') === '1') {
        if (!viewer) return fail('يجب تسجيل الدخول.', 401);
        const own = await env.DB.prepare(
          `SELECT p.*, u.points AS author_points
             FROM posts p LEFT JOIN users u ON u.id = p.author_id
            WHERE p.author_id = ?1 AND (p.expires_at IS NULL OR p.expires_at > ?2)
            ORDER BY p.timestamp DESC, p.id DESC LIMIT 200`,
        ).bind(viewer.id, Date.now()).all();
        const ownRows = own.results || [];
        const ownReplies = await repliesFor(env, ownRows, viewer);
        return json({ posts: ownRows.map((row) => publicPost(row, viewer, ownReplies.get(row.id) || [])) });
      }

      // الساحة صفحة صفحة: الصفحة الأولى ٢٠ بوست، والباقي بمؤشر (cursor) بدل الأرقام.
      const asked = Number(url.searchParams.get('limit'));
      const limit = Number.isFinite(asked) && asked > 0 ? Math.min(Math.floor(asked), MAX_PAGE) : PAGE_SIZE;
      const cursor = parseCursor(url.searchParams.get('cursor'));
      const rows = cursor
        ? await env.DB.prepare(
          `SELECT p.*, u.points AS author_points
             FROM posts p LEFT JOIN users u ON u.id = p.author_id
            WHERE (p.expires_at IS NULL OR p.expires_at > ?4)
              AND (p.hidden = 0 OR p.author_id = ?5)
              AND (p.timestamp < ?1 OR (p.timestamp = ?1 AND p.id < ?2))
            ORDER BY p.timestamp DESC, p.id DESC LIMIT ?3`,
        ).bind(cursor.timestamp, cursor.id, limit + 1, Date.now(), viewer?.id || '').all()
        : await env.DB.prepare(
          `SELECT p.*, u.points AS author_points
             FROM posts p LEFT JOIN users u ON u.id = p.author_id
            WHERE (p.expires_at IS NULL OR p.expires_at > ?2)
              AND (p.hidden = 0 OR p.author_id = ?3)
            ORDER BY p.timestamp DESC, p.id DESC LIMIT ?1`,
        ).bind(limit + 1, Date.now(), viewer?.id || '').all();

      const list = rows.results || [];
      const hasMore = list.length > limit;
      const page = hasMore ? list.slice(0, limit) : list;
      const last = page[page.length - 1];
      const pageReplies = await repliesFor(env, page, viewer);
      return json({
        posts: page.map((row) => publicPost(row, viewer, pageReplies.get(row.id) || [])),
        question: await currentQuestion(env),
        hasMore,
        nextCursor: hasMore && last ? `${last.timestamp}_${last.id}` : null,
      });
    }

    if (request.method !== 'POST') return fail('method', 405);

    const user = await requireActive(request, env);
    const data = await body(request);
    const action = cleanText(data.action, 20);

    if (action === 'create') {
      const text = cleanText(data.text, 180);
      if (text.length < 1) return fail('اكتب شيئًا أولًا.');
      const recent = await env.DB.prepare(
        'SELECT COUNT(*) AS n FROM posts WHERE author_id = ?1 AND timestamp > ?2',
      ).bind(user.id, Date.now() - 10 * 60 * 1000).first();
      if ((recent?.n || 0) >= 5) return fail('أنت تنشر بسرعة. انتظر قليلًا.', 429);

      const phase = ['sabah', 'gad', 'rawaqan', 'sehhar'].includes(data.phase) ? data.phase : 'sabah';
      const emoji = typeof data.emoji === 'string' ? data.emoji.slice(0, 4) : '✨';
      const id = crypto.randomUUID();
      const now = Date.now();
      // بوستات سهرة السهرانين مؤقتة: بتختفي ٨ الصبح بتوقيت القاهرة.
      const expiresAt = phase === 'sehhar' ? nextCairoMorning(now) : null;
      // أي بوست بيتكتب وسؤال الليلة شغال، بيتحسب رد عليه.
      const question = await currentQuestion(env);
      const questionId = question ? question.id : null;
      await env.DB.prepare(
        `INSERT INTO posts (id, author_id, author, emoji, text, phase, timestamp, is_sehhar, ads_safe, expires_at, question_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9, ?10)`,
      ).bind(id, user.id, user.username, emoji, text, phase, now, phase === 'sehhar' ? 1 : 0, expiresAt, questionId).run();

      return json({ post: publicPost({
        id, author: user.username, emoji, text, phase, likes: 0, hearts: 0, coffees: 0,
        liked_by: '[]', hearted_by: '[]', coffeed_by: '[]', timestamp: now,
        is_sehhar: phase === 'sehhar' ? 1 : 0, ads_safe: 1, author_points: user.points,
        expires_at: expiresAt, question_id: questionId,
      }, user) });
    }

    if (action === 'react') {
      const type = cleanText(data.type, 10);
      const postId = cleanText(data.postId, 64);
      if (!FIELDS[type]) return fail('نوع التفاعل غير صحيح.');
      const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ?1').bind(postId).first();
      if (!post) return fail('المنشور غير موجود.', 404);
      if (post.author_id === user.id) return fail('لا يمكنك التفاعل مع منشورك.', 403);

      const { count, list } = FIELDS[type];
      let actors = [];
      try { actors = JSON.parse(post[list] || '[]'); } catch { actors = []; }
      const has = actors.includes(user.id);
      const next = has ? actors.filter((id) => id !== user.id) : [...actors, user.id];
      const step = has ? -1 : 1;
      const delta = has ? -POINTS[type] : POINTS[type];

      await env.DB.prepare(
        `UPDATE posts SET ${count} = MAX(0, ${count} + ?1), ${list} = ?2 WHERE id = ?3`,
      ).bind(step, JSON.stringify(next), postId).run();
      await env.DB.prepare(
        'UPDATE users SET points = MAX(0, points + ?1) WHERE id = ?2',
      ).bind(delta, post.author_id).run();

      // سجل التفاعلات: بنسجّل وقت التفاعل عشان الرسم البياني اليومي في اللوحة.
      if (has) {
        await env.DB.prepare(
          `DELETE FROM reactions_log WHERE id = (
             SELECT id FROM reactions_log
             WHERE user_id = ?1 AND post_id = ?2 AND kind = ?3
             ORDER BY created_at DESC LIMIT 1
           )`,
        ).bind(user.id, postId, type).run();
      } else {
        await env.DB.prepare(
          'INSERT INTO reactions_log (id, user_id, post_id, kind, created_at) VALUES (?1, ?2, ?3, ?4, ?5)',
        ).bind(crypto.randomUUID(), user.id, postId, type, Date.now()).run();
      }

      const fresh = await env.DB.prepare(
        'SELECT likes, hearts, coffees, liked_by, hearted_by, coffeed_by FROM posts WHERE id = ?1',
      ).bind(postId).first();
      return json({
        ok: true, active: !has,
        counts: { likes: fresh.likes, hearts: fresh.hearts, coffees: fresh.coffees },
        felt: feltCount(fresh),
      });
    }

    if (action === 'delete') {
      const postId = cleanText(data.postId, 64);
      const post = await env.DB.prepare('SELECT author_id FROM posts WHERE id = ?1').bind(postId).first();
      if (!post) return fail('المنشور غير موجود.', 404);
      if (post.author_id !== user.id && user.role !== 'admin') return fail('غير مسموح.', 403);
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
