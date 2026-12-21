// اسم كاش الـ service worker = بصمة محتوى الملفات الثابتة.
// أي تغيير في app.js أو styles.css أو الأيقونات بيغيّر الاسم تلقائيًا،
// فمفيش نشر بيقعد متخزّن في كاش قديم.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const ROOT = new URL('..', import.meta.url).pathname;

export async function staticFiles(root = ROOT) {
  const sw = await readFile(root + 'sw.js', 'utf8');
  const list = sw.match(/const STATIC = \[([\s\S]*?)\];/);
  if (!list) throw new Error('مفيش STATIC في sw.js');
  return [...list[1].matchAll(/'([^']+)'/g)].map((hit) => hit[1]);
}

export async function computeCacheName(root = ROOT) {
  const files = await staticFiles(root);
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file);
    hash.update(await readFile(root + file.replace(/^\//, '')));
  }
  return `fadfada-${hash.digest('hex').slice(0, 10)}`;
}
