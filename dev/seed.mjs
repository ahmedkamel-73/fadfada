// بيجهز حساب أدمن وبوستات تجريبية. شغّله مرة واحدة: npm run seed
import { createD1 } from './d1.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { hashPassword } from '../functions/_lib/auth.js';

const ROOT = new URL('..', import.meta.url).pathname;
const DB = createD1(process.env.DB_FILE || join(ROOT, 'dev', 'fadfada.db'));
DB.exec(await readFile(join(ROOT, 'schema.sql'), 'utf8'));

const password = process.env.ADMIN_PASSWORD || 'fadfada-admin-2026';
const name = process.env.ADMIN_NAME || 'أدمن';

const existing = await DB.prepare('SELECT id FROM users WHERE username = ?1').bind(name).first();
if (existing) {
  console.log(`• حساب الأدمن موجود بالفعل (${name})`);
} else {
  await DB.prepare(
    'INSERT INTO users (id, username, emoji, password_hash, points, role, created_at) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6)',
  ).bind(crypto.randomUUID(), name, '🛡️', await hashPassword(password), 'admin', Date.now()).run();
  console.log(`• اتعمل حساب أدمن: ${name} / ${password}`);
  console.log('  غيّر الباسورد قبل أي نشر حقيقي.');
}

const count = await DB.prepare('SELECT COUNT(*) AS n FROM posts').first();
if (!count?.n) {
  const samples = [
    ['كان يوم طويل.. فنجان قهوة وكفاية.', '☕'],
    ['أول مرة أحس إني مش محتاج أشرح نفسي لحد.', '✨'],
    ['يارب ارزقني السكينة، مش عارف منين أبدأ النهاردة.', '🌙'],
  ];
  for (const [text, emoji] of samples) {
    await DB.prepare(
      'INSERT INTO posts (id, author_id, author, emoji, text, phase, timestamp, is_sehhar, ads_safe) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, 1)',
    ).bind(crypto.randomUUID(), 'seed', 'قهوة سادة', emoji, text, 'sabah', Date.now() - Math.floor(Math.random() * 3600000)).run();
  }
  console.log('• اتحطت ٣ بوستات تجريبية');
}
console.log('خلص.');
