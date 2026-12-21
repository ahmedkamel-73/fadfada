// صفحة البوست الواحد: نفس التطبيق، بس بميتا تاجات بتخص البوست عشان فيسبوك وواتساب.
import { ogBlock, siteOrigin } from '../_lib/site.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function missingPage() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>المنشور غير موجود — فضفضة</title>
<meta name="robots" content="noindex">
<style>
  html,body{margin:0;height:100%}
  body{background:linear-gradient(180deg,#FFF8E7,#FFE7BD);color:#0F172A;
    font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;
    display:flex;align-items:center;justify-content:center;padding:24px}
  .box{max-width:420px;text-align:center;background:#fff;border-radius:24px;padding:32px 24px;
    box-shadow:0 12px 40px rgba(15,23,42,.10)}
  h1{font-size:22px;margin:0 0 10px}
  p{font-size:15px;line-height:1.8;color:#585254;margin:0 0 22px}
  a{display:inline-block;background:#0F172A;color:#FFF8E7;text-decoration:none;
    padding:12px 22px;border-radius:999px;font-weight:600}
</style>
</head>
<body>
  <div class="box">
    <h1>هذا المنشور غير موجود</h1>
    <p>ربما حذفه صاحبه، أو أن الرابط غير صحيح. في الساحة كلام آخر ينتظرك.</p>
    <a href="/">عُد إلى الساحة</a>
  </div>
</body>
</html>`;
}

// صفحة بوست الليل اللي وقته خلص: مش رسالة خطأ، ده اللي حصل فعلاً.
function dawnPage() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>اختفى هذا الكلام مع الفجر — فضفضة</title>
<meta name="robots" content="noindex">
<style>
  html,body{margin:0;height:100%}
  body{background:linear-gradient(180deg,#0F172A,#1E3A5F);color:#FFF8E7;
    font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;
    display:flex;align-items:center;justify-content:center;padding:24px}
  .box{max-width:420px;text-align:center;background:#1E293B;border-radius:24px;padding:34px 24px;
    box-shadow:0 18px 50px rgba(0,0,0,.35)}
  .moon{font-size:34px;line-height:1}
  h1{font-size:21px;margin:14px 0 10px}
  p{font-size:14px;line-height:1.9;color:#CBD5E1;margin:0 0 24px}
  a{display:inline-block;background:#FFD38A;color:#0F172A;text-decoration:none;
    padding:12px 24px;border-radius:999px;font-weight:700;font-size:14px}
</style>
</head>
<body>
  <div class="box">
    <div class="moon">🌙</div>
    <h1>اختفى هذا الكلام مع الفجر</h1>
    <p>في فضفضة، يختفي كلام الليل مع الصباح.</p>
    <a href="/">عُد إلى الساحة</a>
  </div>
</body>
</html>`;
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  const origin = siteOrigin(env, request);
  const id = String(params?.id ?? '').slice(0, 64);

  let post = null;
  try {
    post = await env.DB.prepare(
      'SELECT text, author, timestamp, expires_at, hidden FROM posts WHERE id = ?1',
    ).bind(id).first();
  } catch {
    post = null;
  }

  if (!post || post.hidden) {
    return new Response(missingPage(), {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  // بوست الليل اللي وقته خلص: القارئ يفهم إنه اختفى، مش إن اللينك غلط.
  if (post.expires_at && post.expires_at <= Date.now()) {
    return new Response(dawnPage(), {
      status: 410,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const shell = await env.ASSETS.fetch(new URL('/index.html', url));
  let html = await shell.text();

  const text = String(post.text || '').replace(/\s+/g, ' ').trim();
  const description = text.length > 150 ? `${text.slice(0, 147)}…` : text;
  const title = `${post.author} على فضفضة`;
  const canonical = `${origin}/p/${encodeURIComponent(id)}`;

  const meta = ogBlock({
    origin,
    title,
    description,
    url: canonical,
    canonical,
    type: 'article',
  });

  html = html.replace(/<!--og:start-->[\s\S]*?<!--og:end-->/, meta);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    },
  });
}
