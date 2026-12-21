// بيت وسّط الصفحة الرئيسية: بيحط عنوان الموقع الحقيقي في ميتا الأوپن جراف.
// نفس المصدر اللي صفحة البوست بتستخدمه، عشان لو جه دومين خاص يتغير من مكان واحد.
import { ogBlock, siteOrigin } from './_lib/site.js';

const TITLE = 'فضفضة — الكلام اللي مش بتقوله لحد';
const DESCRIPTION = 'مساحة مجهولة تكتب فيها اللي جواك، وتقرا اللي ناس تانية كتبته. اقرأ من غير ما تسجل.';

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname !== '/') return next();

  const response = await next();
  const type = response.headers.get('Content-Type') || '';
  if (!type.includes('text/html')) return response;

  const origin = siteOrigin(env, request);
  const meta = ogBlock({ origin, title: TITLE, description: DESCRIPTION, url: `${origin}/` });
  const html = (await response.text()).replace(/<!--og:start-->[\s\S]*?<!--og:end-->/, meta);

  const headers = new Headers(response.headers);
  headers.delete('Content-Length');
  headers.delete('ETag');
  headers.set('Cache-Control', 'public, max-age=60');
  return new Response(html, { status: response.status, headers });
}
