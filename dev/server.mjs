// سيرفر محلي: بيخدم الملفات وبيشغّل نفس دوال functions/ على D1 حقيقي.
import { createServer } from 'node:http';
import { readFile, writeFile, access } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import { createD1 } from './d1.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = Number(process.env.PORT || 8788);
const DB_FILE = process.env.DB_FILE || join(ROOT, 'dev', 'fadfada.db');
const SECRET_FILE = join(ROOT, '.dev.vars');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

async function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  try {
    const raw = await readFile(SECRET_FILE, 'utf8');
    const match = raw.match(/^JWT_SECRET=(.+)$/m);
    if (match) return match[1].trim();
  } catch { /* أول مرة */ }
  const secret = randomBytes(48).toString('base64');
  await writeFile(SECRET_FILE, `JWT_SECRET=${secret}\n`, 'utf8');
  console.log('• اتولد مفتاح جديد للجلسات في .dev.vars');
  return secret;
}

const routes = {
  '/api/auth': '../functions/api/auth.js',
  '/api/posts': '../functions/api/posts.js',
  '/api/reports': '../functions/api/reports.js',
  '/api/users': '../functions/api/users.js',
  '/api/admin': '../functions/api/admin.js',
  '/api/ads': '../functions/api/ads.js',
  '/api/question': '../functions/api/question.js',
  '/api/replies': '../functions/api/replies.js',
};

const secret = await loadSecret();
const DB = createD1(DB_FILE);
DB.exec(await readFile(join(ROOT, 'schema.sql'), 'utf8'));
const env = {
  DB,
  JWT_SECRET: secret,
  // في كلاودفلير env.ASSETS بيجيب الملفات الثابتة؛ هنا بنعمل نفس الشكل محلياً.
  ASSETS: {
    fetch: async () => new Response(await readFile(join(ROOT, 'index.html')), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }),
  },
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  const single = path.match(/^\/p\/([^/]+)\/?$/);
  if (single) {
    try {
      const module = await import('../functions/p/[id].js');
      const webRequest = new Request(`http://localhost:${PORT}${path}`, { method: request.method, headers: request.headers });
      const result = await module.onRequest({ request: webRequest, env, params: { id: decodeURIComponent(single[1]) } });
      const text = await result.text();
      response.writeHead(result.status, Object.fromEntries(result.headers.entries()));
      response.end(text);
    } catch (error) {
      console.error('single post error', error);
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('حصل خطأ');
    }
    return;
  }

  // الصفحة الرئيسية بتمر على نفس الـ middleware بتاع كلاودفلير، عشان الميتا تتولد زي الإنتاج.
  if (path === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
    try {
      const module = await import('../functions/_middleware.js');
      const html = await readFile(join(ROOT, 'index.html'));
      const webRequest = new Request(`http://localhost:${PORT}/`, { method: 'GET', headers: request.headers });
      const result = await module.onRequest({
        request: webRequest,
        env,
        next: async () => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      });
      response.writeHead(result.status, Object.fromEntries(result.headers.entries()));
      response.end(await result.text());
    } catch (error) {
      console.error('home error', error);
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('حصل خطأ');
    }
    return;
  }

  if (routes[path]) {
    try {
      const module = await import(routes[path]);
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const payload = Buffer.concat(chunks).toString('utf8');
      const webRequest = new Request(`http://localhost:${PORT}${url.pathname}${url.search}`, {
        method: request.method,
        headers: request.headers,
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : payload,
      });
      const result = await module.onRequest({ request: webRequest, env, params: {} });
      const text = await result.text();
      const headers = Object.fromEntries(result.headers.entries());
      response.writeHead(result.status, headers);
      response.end(text);
    } catch (error) {
      console.error('api error', path, error);
      response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ error: 'حصل خطأ في السيرفر' }));
    }
    return;
  }

  const filePath = join(ROOT, normalize(path === '/' ? '/index.html' : path).replace(/^(\.\.[/\\])+/, ''));
  if (!existsSync(filePath)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('مش موجود');
    return;
  }
  const data = await readFile(filePath);
  response.writeHead(200, {
    'Content-Type': MIME[extname(filePath)] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  response.end(data);
});

server.listen(PORT, () => {
  console.log(`فضفضة شغالة على http://localhost:${PORT}`);
  console.log(`الداتابيز: ${DB_FILE}`);
});
