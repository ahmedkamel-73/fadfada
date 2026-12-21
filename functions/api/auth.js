import { body, cleanText, fail, json, PHONES, EMOJIS, preflight } from '../_lib/http.js';
import { currentUser, hashPassword, signToken, verifyPassword } from '../_lib/auth.js';

const DAY = 24 * 60 * 60 * 1000;

function publicUser(row) {
  return { id: row.id, username: row.username, emoji: row.emoji, points: row.points, role: row.role };
}

export async function onRequest({ request, env }) {
  const early = preflight(request);
  if (early) return early;

  if (request.method === 'GET') {
    const user = await currentUser(request, env);
    if (!user) return fail('مش مسجل', 401);
    return json({ user: publicUser(user) });
  }
  if (request.method !== 'POST') return fail('method', 405);

  const data = await body(request);
  const action = cleanText(data.action, 20);
  const phone = cleanText(data.phone, 11);
  const password = String(data.password ?? '');

  if (!PHONES.test(phone)) return fail('رقم التليفون غلط');
  if (password.length < 8) return fail('الباسورد لازم ٨ حروف على الأقل');

  const existing = await env.DB.prepare('SELECT * FROM users WHERE phone = ?1').bind(phone).first();

  if (action === 'register') {
    if (existing) return fail('الرقم ده متسجل قبل كده، سجل دخول', 409);
    const username = cleanText(data.username, 20);
    if (username.length < 2) return fail('الاسم قصير');
    const emoji = EMOJIS.includes(data.emoji) ? data.emoji : '✨';
    const taken = await env.DB.prepare('SELECT id FROM users WHERE username = ?1').bind(username).first();
    if (taken) return fail('الاسم موجود، جرب اسم تاني', 409);

    const id = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare(
      'INSERT INTO users (id, phone, username, emoji, password_hash, points, role, created_at, consent_at) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?7, ?8)',
    ).bind(id, phone, username, emoji, await hashPassword(password), 'user', now, now).run();

    const token = await signToken({ sub: id, exp: now + 30 * DAY }, env.JWT_SECRET);
    return json({ user: { id, username, emoji, points: 0, role: 'user' }, token });
  }

  if (action === 'login') {
    if (!existing) return fail('الرقم أو الباسورد غلط', 401);
    const ok = await verifyPassword(password, existing.password_hash);
    if (!ok) return fail('الرقم أو الباسورد غلط', 401);
    const token = await signToken({ sub: existing.id, exp: Date.now() + 30 * DAY }, env.JWT_SECRET);
    return json({ user: publicUser(existing), token });
  }

  return fail('action غلط');
}
