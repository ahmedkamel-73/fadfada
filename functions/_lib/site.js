// عنوان الموقع في مكان واحد: og:url و og:image بيتولدوا من هنا.
// لو المشروع جاله دومين خاص، يتضاف SITE_ORIGIN في إعدادات كلاودفلير وخلاص — مفيش ملف تاني يتعدل.

export const FALLBACK_ORIGIN = 'https://fadfada-9uh.pages.dev';

export function siteOrigin(env, request) {
  const configured = String(env?.SITE_ORIGIN || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  try {
    return new URL(request.url).origin;
  } catch {
    return FALLBACK_ORIGIN;
  }
}

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// بلوك الميتا اللي فيسبوك وواتساب بيقروه. بيتحط مكان الـ<!--og:start-->…<!--og:end--> في index.html.
export function ogBlock({
  origin, title, description, url, image = '/og.png', type = 'website', canonical = '',
}) {
  const fullImage = /^https?:\/\//.test(image) ? image : `${origin}${image}`;
  const lines = [
    '<meta property="og:type" content="' + esc(type) + '">',
    '<meta property="og:site_name" content="فضفضة">',
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:image" content="${esc(fullImage)}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:url" content="${esc(url)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    `<meta name="twitter:image" content="${esc(fullImage)}">`,
  ];
  if (canonical) lines.push(`<link rel="canonical" href="${esc(canonical)}">`);
  return `<!--og:start-->\n${lines.join('\n')}\n<!--og:end-->`;
}
