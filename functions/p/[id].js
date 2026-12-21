// صفحة البوست الواحد: نفس التطبيق، بس بميتا تاجات بتخص البوست عشان فيسبوك وواتساب.
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function missingPage() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>البوست مش موجود — فضفضة</title>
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
    <h1>البوست ده مش موجود</h1>
    <p>يمكن صاحبه مسحه، أو اللينك غلط. الساحة فيها كلام تاني مستنيك.</p>
    <a href="/">روح للساحة</a>
  </div>
</body>
</html>`;
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  const origin = url.origin;
  const id = String(params?.id ?? '').slice(0, 64);

  let post = null;
  try {
    post = await env.DB.prepare(
      'SELECT text, author, timestamp FROM posts WHERE id = ?1',
    ).bind(id).first();
  } catch {
    post = null;
  }

  if (!post) {
    return new Response(missingPage(), {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const shell = await env.ASSETS.fetch(new URL('/index.html', url));
  let html = await shell.text();

  const text = String(post.text || '').replace(/\s+/g, ' ').trim();
  const description = text.length > 150 ? `${text.slice(0, 147)}…` : text;
  const title = `${post.author} على فضفضة`;
  const canonical = `${origin}/p/${encodeURIComponent(id)}`;

  const meta = `<!--og:start-->
<meta property="og:type" content="article">
<meta property="og:site_name" content="فضفضة">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${origin}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${esc(canonical)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${origin}/og.png">
<link rel="canonical" href="${esc(canonical)}">
<!--og:end-->`;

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
