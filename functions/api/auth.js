import { body, cleanText, fail, json, EMOJIS, preflight } from '../_lib/http.js';
import { currentUser, hashPassword, signToken, verifyPassword } from '../_lib/auth.js';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const SIGNUPS_PER_HOUR = Number(globalThis.SIGNUPS_PER_HOUR || 3) || 3;

// الاسم اللي بيتكتب في الساحة. عربي أو إنجليزي أو أرقام، ومسافة وشرطة ونقطة.
const NAME_SHAPE = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,19}$/u;

// أسماء محجوزة: محدش يسجل باسم الأدمن ولا بحاجة تشبهه.
const RESERVED = ['ادمن', 'أدمن', 'admin', 'administrator', 'الادارة', 'الإدارة', 'ففضة', 'فضفضه', 'فادفادا'];

function clientIp(request) {
  const raw = request.headers.get('CF-Connecting-IP')
    || request.headers.get('x-forwarded-for')
    || 'local';
  return String(raw).split(',')[0].trim().slice(0, 60) || 'local';
}

function publicUser(row) {
  return { id: row.id, username: row.username, emoji: row.emoji, points: row.points, role: row.role };
}

async function findByName(env, username) {
  return env.DB.prepare('SELECT * FROM users WHERE username = ?1 COLLATE NOCASE').bind(username).first();
}

async function isFree(env, username) {
  if (RESERVED.includes(username.trim().toLowerCase())) return false;
  return !(await findByName(env, username));
}

// بدائل جاهزة لو الاسم متاخد — بنختار أسماء متاحة فعلاً.
async function suggestionsFor(env, base) {
  const out = [];
  const stem = base.slice(0, 16);
  for (let n = 2; n <= 9 && out.length < 3; n += 1) {
    const candidate = `${stem}${n}`;
    if (await isFree(env, candidate)) out.push(candidate);
  }
  if (out.length < 3) {
    const tails = ['_', '.', 'x', 'جديد'];
    for (const tail of tails) {
      const candidate = `${stem}${tail}`.slice(0, 20);
      if (out.length >= 3) break;
      if (await isFree(env, candidate)) out.push(candidate);
    }
  }
  return out;
}

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  if (request.method === 'GET') {
    const user = await currentUser(request, env);
    if (!user) return fail('غير مسجّل.', 401);
    return json({ user: publicUser(user) });
  }
  if (request.method !== 'POST') return fail('method', 405);

  const data = await body(request);
  const action = cleanText(data.action, 20);
  const username = cleanText(data.username, 20);
  const password = String(data.password ?? '');

  if (action === 'register') {
    if (username.length < 2) return fail('الاسم قصير، اكتب حرفين على الأقل.');
    if (!NAME_SHAPE.test(username)) return fail('الاسم يحتوي حروفًا غير مسموحة. اجعله عربيًا أو إنجليزيًا أو أرقامًا.');
    if (password.length < 8) return fail('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
    if (RESERVED.includes(username.toLowerCase())) return fail('هذا الاسم محجوز، اختر غيره.', 409);

    // حد الإنشاء من نفس العنوان: الرقم كان هو اللي بيمنع الحسابات المتعددة.
    const ip = clientIp(request);
    const recent = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM signup_ips WHERE ip = ?1 AND created_at > ?2',
    ).bind(ip, Date.now() - HOUR).first();
    if ((recent?.n || 0) >= SIGNUPS_PER_HOUR) {
      return fail('أنشأت حسابات كثيرة من المكان نفسه. حاول بعد قليل.', 429);
    }

    if (!(await isFree(env, username))) {
      return json({
        error: 'هذا الاسم مستخدم بالفعل.',
        suggestions: await suggestionsFor(env, username),
      }, 409);
    }

    const emoji = EMOJIS.includes(data.emoji) ? data.emoji : '✨';
    const id = crypto.randomUUID();
    const now = Date.now();
    try {
      await env.DB.prepare(
        'INSERT INTO users (id, username, emoji, password_hash, points, role, created_at) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6)',
      ).bind(id, username, emoji, await hashPassword(password), 'user', now).run();
    } catch {
      // اتنين سجلوا نفس الاسم في نفس اللحظة: القيد في الداتابيز هو اللي بيحكم.
      return json({
        error: 'هذا الاسم مستخدم بالفعل.',
        suggestions: await suggestionsFor(env, username),
      }, 409);
    }
    await env.DB.prepare('INSERT INTO signup_ips (ip, created_at) VALUES (?1, ?2)').bind(ip, now).run();

    const token = await signToken({ sub: id, exp: now + 30 * DAY }, env.JWT_SECRET);
    return json({ user: { id, username, emoji, points: 0, role: 'user' }, token });
  }

  if (action === 'login') {
    if (!username || !password) return fail('اكتب اسمك وكلمة المرور.');
    const user = await findByName(env, username);
    if (!user) return fail('الاسم أو كلمة المرور غير صحيحة.', 401);
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return fail('الاسم أو كلمة المرور غير صحيحة.', 401);
    const token = await signToken({ sub: user.id, exp: Date.now() + 30 * DAY }, env.JWT_SECRET);
    return json({ user: publicUser(user), token });
  }

  return fail('إجراء غير صحيح.');
}
