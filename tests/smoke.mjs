// اختبارات سريعة للـ API. شغّل السيرفر الأول، وبعدها: npm test
const BASE = process.env.BASE || 'http://localhost:8788';
let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name} ${extra}`); }
}

async function call(path, { method = 'GET', token, payload } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${BASE}${path}`, {
    method, headers, body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

// أرقام وأسماء ثابتة وواضحة إنها تجربة. لو الحساب موجود من تشغيل قديم، بندخل عليه.
const phoneA = '01000000001';
const phoneB = '01100000002';
const phoneC = '01200000003';

async function registerOrLogin(phone, username) {
  const created = await call('/api/auth', { method: 'POST', payload: { action: 'register', phone, password: 'secret1234', username, emoji: '✨' } });
  if (created.status === 200) return created;
  return call('/api/auth', { method: 'POST', payload: { action: 'login', phone, password: 'secret1234' } });
}

console.log('— قراءة الساحة');
const publicFeed = await call('/api/posts');
check('الساحة بتفتح من غير تسجيل', publicFeed.status === 200);
const phonePattern = /01[0125][0-9]{8}/;
check('مفيش أي رقم تليفون في رد الساحة', !phonePattern.test(JSON.stringify(publicFeed.data)));
check('مفيش أي معرّف مستخدم داخلي في الرد', !JSON.stringify(publicFeed.data).includes('author_id'));

console.log('— التسجيل والدخول');
const regA = await registerOrLogin(phoneA, 'تجربة أ');
check('تسجيل مستخدم جديد', regA.status === 200 && Boolean(regA.data.token), JSON.stringify(regA.data));
const tokenA = regA.data.token;

const dupA = await call('/api/auth', { method: 'POST', payload: { action: 'register', phone: phoneA, password: 'secret1234', username: 'تجربة تانية' } });
check('نفس الرقم ميتسجلش مرتين', dupA.status === 409);

const badPass = await call('/api/auth', { method: 'POST', payload: { action: 'login', phone: phoneA, password: 'wrongpass1' } });
check('باسورد غلط بيترفض', badPass.status === 401);

const shortPass = await call('/api/auth', { method: 'POST', payload: { action: 'register', phone: '01500000009', password: '123' } });
check('باسورد قصير بيترفض', shortPass.status === 400);

console.log('— الكتابة محتاجة توكن');
const anonPost = await call('/api/posts', { method: 'POST', payload: { action: 'create', text: 'من غير توكن' } });
check('البوست من غير توكن مرفوض', anonPost.status === 401);

const madePost = await call('/api/posts', { method: 'POST', token: tokenA, payload: { action: 'create', text: 'أول بوست في الاختبار', emoji: '☕', phase: 'sabah' } });
check('البوست بالتوكن بينشر', madePost.status === 200, JSON.stringify(madePost.data));
const postId = madePost.data.post?.id;

const forged = await call('/api/posts', { method: 'POST', token: 'abc.def.ghi', payload: { action: 'create', text: 'توكن مزور' } });
check('التوكن المزور مرفوض', forged.status === 401);

console.log('— الرياكشن والنقط');
const selfReact = await call('/api/posts', { method: 'POST', token: tokenA, payload: { action: 'react', postId, type: 'heart' } });
check('متقدرش تتفاعل مع بوستك', selfReact.status === 403);

const regB = await registerOrLogin(phoneB, 'تجربة ب');
const tokenB = regB.data.token;
const reactB = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'react', postId, type: 'heart' } });
check('مستخدم تاني بيتفاعل', reactB.status === 200 && reactB.data.counts.hearts === 1, JSON.stringify(reactB.data));

const meA = await call('/api/auth', { token: tokenA });
check('النقط بتتزود لصاحب البوست', meA.data.user?.points === 2, JSON.stringify(meA.data.user));
check('رد المستخدم نفسه مفيهوش رقم تليفون', !phonePattern.test(JSON.stringify(meA.data)));

const pointsInjection = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'create', text: 'محاولة غش', points: 999999, authorPhone: '01000000000' } });
const meB = await call('/api/auth', { token: tokenB });
check('النقط مش بتتقبل من العميل', meB.data.user?.points === 0, JSON.stringify(meB.data.user));

console.log('— البلاغات');
const report = await call('/api/reports', { method: 'POST', token: tokenB, payload: { postId, reason: 'شتيمة' } });
check('البلاغ بيتسجل', report.status === 200);
const feedAfter = await call('/api/posts');
const reported = feedAfter.data.posts.find((post) => post.id === postId);
check('البوست المتبلّغ عنه لسه موجود', Boolean(reported));
check('واتشال من جانب الإعلانات بس', reported?.adsSafe === false);

console.log('— الأدمن');
const adminDenied = await call('/api/admin', { token: tokenB });
check('مستخدم عادي ممنوع من اللوحة', adminDenied.status === 403);

const adminLogin = await call('/api/auth', { method: 'POST', payload: { action: 'login', phone: '01013200000', password: process.env.ADMIN_PASSWORD || 'fadfada-admin-2026' } });
check('دخول الأدمن', adminLogin.status === 200 && adminLogin.data.user?.role === 'admin', JSON.stringify(adminLogin.data));
const adminToken = adminLogin.data.token;

const stats = await call('/api/admin', { token: adminToken });
check('اللوحة بتقرأ من الداتابيز', stats.status === 200 && stats.data.stats.posts > 0, JSON.stringify(stats.data.stats));
check('البلاغات ظاهرة في اللوحة', (stats.data.reports || []).some((item) => item.postId === postId));

const restore = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'restoreAds', postId } });
const afterRestore = await call('/api/posts');
check('الأدمن يقدر يرجّع الإعلانات', restore.status === 200 && afterRestore.data.posts.find((post) => post.id === postId)?.adsSafe === true);

console.log('— صفحة البوست الواحد');
const onePost = await call(`/api/posts?id=${postId}`);
check('البوست الواحد بيتجاب بالـ id', onePost.status === 200 && onePost.data.post?.id === postId);
check('مفيش رقم تليفون في رد البوست الواحد', !phonePattern.test(JSON.stringify(onePost.data)));
const noPost = await call('/api/posts?id=00000000-0000-0000-0000-000000000000');
check('بوست مش موجود بيرجع 404', noPost.status === 404);
const pageOk = await fetch(`${BASE}/p/${postId}`);
const pageHtml = await pageOk.text();
check('صفحة /p/{id} بتفتح', pageOk.status === 200);
check('فيها og:title', /property="og:title"/.test(pageHtml));
check('فيها og:description بنص البوست', /property="og:description" content="[^"]+/.test(pageHtml));
check('فيها og:image و og:url', /property="og:image"/.test(pageHtml) && /property="og:url"/.test(pageHtml));
check('مفيش تكرار لميتا الأوپن جراف', (pageHtml.match(/property="og:title"/g) || []).length === 1);
const pageGone = await fetch(`${BASE}/p/00000000-0000-0000-0000-000000000000`);
const goneHtml = await pageGone.text();
check('صفحة بوست ممسوح بتقول كده بوضوح', pageGone.status === 404 && goneHtml.includes('البوست ده مش موجود'));

console.log('— الترقيم');
const pageOne = await call('/api/posts?limit=2');
check('الصفحة الأولى بترجع الحد المطلوب', pageOne.status === 200 && pageOne.data.posts.length === 2, JSON.stringify(pageOne.data).slice(0, 120));
check('في صفحة تانية', pageOne.data.hasMore === true && Boolean(pageOne.data.nextCursor));
const pageTwo = await call(`/api/posts?limit=2&cursor=${encodeURIComponent(pageOne.data.nextCursor)}`);
const idsOne = new Set(pageOne.data.posts.map((post) => post.id));
check('الصفحة التانية مختلفة عن الأولى', pageTwo.data.posts.every((post) => !idsOne.has(post.id)));
const cursorForged = await call('/api/posts?limit=2&cursor=xxxxxxxx');
check('مؤشر بايظ مبيوقعش السيرفر', cursorForged.status === 200 && Array.isArray(cursorForged.data.posts));
const bigLimit = await call('/api/posts?limit=500');
check('الحد الأقصى للصفحة ٥٠', bigLimit.data.posts.length <= 50);

console.log('— خواطري');
const mineAnon = await call('/api/posts?mine=1');
check('خواطري من غير تسجيل مرفوضة', mineAnon.status === 401);
const mineA = await call('/api/posts?mine=1', { token: tokenA });
check('خواطري بترجع بوستاتي بس', mineA.status === 200 && mineA.data.posts.every((post) => post.isMine), JSON.stringify(mineA.data).slice(0, 120));
check('مفيش رقم تليفون في خواطري', !phonePattern.test(JSON.stringify(mineA.data)));

console.log('— الحذف');
const delOther = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'delete', postId } });
check('متقدرش تمسح بوست غيرك', delOther.status === 403);
const delOwn = await call('/api/posts', { method: 'POST', token: tokenA, payload: { action: 'delete', postId } });
check('صاحب البوست يمسحه', delOwn.status === 200);

console.log('— حدود الكتابة');
const regC = await registerOrLogin(phoneC, 'تجربة ج');
const tokenC = regC.data.token;
let lastStatus = 0;
for (let i = 0; i < 6; i += 1) {
  const attempt = await call('/api/posts', { method: 'POST', token: tokenC, payload: { action: 'create', text: `بوست ${i}` } });
  lastStatus = attempt.status;
}
check('بعد ٥ بوستات في ١٠ دقايق بيترفض', lastStatus === 429, `آخر حالة ${lastStatus}`);

console.log(`\nالنتيجة: ${passed} نجح، ${failed} فشل`);
process.exit(failed ? 1 : 0);
