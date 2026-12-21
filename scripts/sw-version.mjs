// بيكتب اسم الكاش الجديد في sw.js. شغّله قبل أي نشر: npm run sw
import { readFile, writeFile } from 'node:fs/promises';
import { computeCacheName } from './sw-cache.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const name = await computeCacheName();
const path = ROOT + 'sw.js';
const sw = await readFile(path, 'utf8');
const next = sw.replace(/const CACHE = '[^']+';/, `const CACHE = '${name}';`);
if (next === sw) {
  console.log(`• الكاش زي ما هو: ${name}`);
} else {
  await writeFile(path, next);
  console.log(`• اتحدّث اسم الكاش: ${name}`);
}
