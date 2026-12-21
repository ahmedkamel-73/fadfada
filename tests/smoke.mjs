// اختبارات سريعة للـ API. شغّل السيرفر الأول، وبعدها: npm test
import { createD1 } from '../dev/d1.mjs';

const BASE = process.env.BASE || 'http://localhost:8788';
const DB = createD1(new URL('../dev/fadfada.db', import.meta.url).pathname);
let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name} ${extra}`); }
}

async function call(path, { method = 'GET', token, payload, ip } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (ip) headers['CF-Connecting-IP'] = ip;
  const response = await fetch(`${BASE}${path}`, {
    method, headers, body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

// أسماء تجربة، وكل تشغيل بياخد لاحقة خاصة بيه عشان الأسماء ميتعارضوش.
const run = Date.now().toString(36).slice(-4);
const nameA = `تجربة أ ${run}`;
const nameB = `تجربة ب ${run}`;
const nameC = `تجربة ج ${run}`;
const ip = (n) => `10.${run.length}${n}.${(Date.now() % 200) + n}.${n}`;

async function registerOrLogin(username, address) {
  const created = await call('/api/auth', {
    method: 'POST', ip: address, payload: { action: 'register', username, password: 'secret1234', emoji: '✨' },
  });
  if (created.status === 200) return created;
  return call('/api/auth', { method: 'POST', payload: { action: 'login', username, password: 'secret1234' } });
}

console.log('— قراءة الساحة');
const publicFeed = await call('/api/posts');
check('الساحة بتفتح من غير تسجيل', publicFeed.status === 200);
const phonePattern = /01[0125][0-9]{8}/;
check('مفيش أي رقم تليفون في رد الساحة', !phonePattern.test(JSON.stringify(publicFeed.data)));
check('مفيش أي معرّف مستخدم داخلي في الرد', !JSON.stringify(publicFeed.data).includes('author_id'));

console.log('— التسجيل والدخول');
const regA = await registerOrLogin(nameA, ip(1));
check('تسجيل بالاسم والباسورد', regA.status === 200 && Boolean(regA.data.token), JSON.stringify(regA.data));
const tokenA = regA.data.token;

const dupA = await call('/api/auth', {
  method: 'POST', ip: ip(2), payload: { action: 'register', username: nameA, password: 'secret1234' },
});
check('نفس الاسم ميتسجلش مرتين', dupA.status === 409, JSON.stringify(dupA.data));
check('فيه بدائل متاحة للاسم المتاخد', Array.isArray(dupA.data.suggestions) && dupA.data.suggestions.length > 0, JSON.stringify(dupA.data));
const pick = (dupA.data.suggestions || [])[0];
const takePick = pick
  ? await call('/api/auth', { method: 'POST', ip: ip(3), payload: { action: 'register', username: pick, password: 'secret1234' } })
  : { status: 0 };
check('الاسم المقترح بيشتغل فعلاً', takePick.status === 200, JSON.stringify(takePick.data));

const reserved = await call('/api/auth', {
  method: 'POST', ip: ip(4), payload: { action: 'register', username: 'أدمن', password: 'secret1234' },
});
check('اسم الأدمن محجوز', reserved.status === 409);

const shortName = await call('/api/auth', {
  method: 'POST', ip: ip(5), payload: { action: 'register', username: 'أ', password: 'secret1234' },
});
check('الاسم القصير مرفوض', shortName.status === 400);

const weirdName = await call('/api/auth', {
  method: 'POST', ip: ip(6), payload: { action: 'register', username: 'a@b<script>', password: 'secret1234' },
});
check('الاسم بحروف غريبة مرفوض', weirdName.status === 400);

const badPass = await call('/api/auth', { method: 'POST', payload: { action: 'login', username: nameA, password: 'wrongpass1' } });
check('باسورد غلط بيترفض', badPass.status === 401);
const noUser = await call('/api/auth', { method: 'POST', payload: { action: 'login', username: 'مفيش حد كده', password: 'secret1234' } });
check('اسم مش موجود بيترفض', noUser.status === 401);

const shortPass = await call('/api/auth', {
  method: 'POST', ip: ip(7), payload: { action: 'register', username: `قصير ${run}`, password: '123' },
});
check('باسورد قصير بيترفض', shortPass.status === 400);

const caseName = `Tester${run}`;
await call('/api/auth', { method: 'POST', ip: ip(8), payload: { action: 'register', username: caseName, password: 'secret1234' } });
const caseLogin = await call('/api/auth', { method: 'POST', payload: { action: 'login', username: caseName.toLowerCase(), password: 'secret1234' } });
check('الدخول مش حساس لحالة الحروف', caseLogin.status === 200, JSON.stringify(caseLogin.data));

console.log('— حد الإنشاء من نفس العنوان');
let lastSignup = 0;
const sameIp = `172.${(Date.now() % 250) + 1}.0.9`;
for (let i = 0; i < 4; i += 1) {
  const attempt = await call('/api/auth', {
    method: 'POST', ip: sameIp, payload: { action: 'register', username: `حد ${run} ${i}`, password: 'secret1234' },
  });
  lastSignup = attempt.status;
}
check('بعد ٣ حسابات من نفس الـ IP بيترفض', lastSignup === 429, `آخر حالة ${lastSignup}`);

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

const regB = await registerOrLogin(nameB, ip(9));
const tokenB = regB.data.token;
const reactB = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'react', postId, type: 'heart' } });
check('مستخدم تاني بيتفاعل', reactB.status === 200 && reactB.data.counts.hearts === 1, JSON.stringify(reactB.data));

const meA = await call('/api/auth', { token: tokenA });
check('النقط بتتزود لصاحب البوست', meA.data.user?.points === 2, JSON.stringify(meA.data.user));
check('رد المستخدم نفسه مفيهوش رقم تليفون', !phonePattern.test(JSON.stringify(meA.data)));

const pointsInjection = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'create', text: 'محاولة غش', points: 999999, authorPhone: '01000000000' } });
const meB = await call('/api/auth', { token: tokenB });
check('النقط مش بتتقبل من العميل', meB.data.user?.points === 0, JSON.stringify(meB.data.user));

console.log('— حسوا زي كده');
const feltFeed = await call('/api/posts?limit=50');
const feltPost = feltFeed.data.posts.find((post) => post.id === postId);
check('البوست بيرجع عدد اللي حسوا', typeof feltPost?.felt === 'number', JSON.stringify(feltPost?.felt));
const feltBefore = feltPost?.felt ?? 0;
const secondReact = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'react', postId, type: 'coffee' } });
check('نفس المستخدم بيتحسب مرة واحدة', secondReact.data.felt === feltBefore, `قبل ${feltBefore} بعد ${secondReact.data.felt}`);
const regD = await registerOrLogin(`تجربة د ${run}`, ip(11));
const thirdReact = await call('/api/posts', { method: 'POST', token: regD.data.token, payload: { action: 'react', postId, type: 'like' } });
check('مستخدم جديد بيزود العدد', thirdReact.data.felt === feltBefore + 1, JSON.stringify(thirdReact.data));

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

const adminLogin = await call('/api/auth', { method: 'POST', payload: { action: 'login', username: process.env.ADMIN_NAME || 'أدمن', password: process.env.ADMIN_PASSWORD || 'fadfada-admin-2026' } });
check('دخول الأدمن', adminLogin.status === 200 && adminLogin.data.user?.role === 'admin', JSON.stringify(adminLogin.data));
const adminToken = adminLogin.data.token;

const badgeBefore = await call('/api/admin?badge=1', { token: adminToken });
check('عدّاد البلاغات الجديدة شغال', typeof badgeBefore.data.newReports === 'number' && badgeBefore.data.newReports > 0, JSON.stringify(badgeBefore.data));

const stats = await call('/api/admin', { token: adminToken });
check('اللوحة بتقرأ من الداتابيز', stats.status === 200 && stats.data.stats.posts > 0, JSON.stringify(stats.data.stats));
check('البلاغات ظاهرة في اللوحة', (stats.data.reports || []).some((item) => item.postId === postId));

const reportRow = (stats.data.reports || []).find((item) => item.postId === postId);
check('البلاغ بيرجع بمعرّف وحالة «جديد»', Boolean(reportRow?.id) && reportRow?.seenAt === null, JSON.stringify(reportRow));
const marked = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'seenReport', reportId: reportRow.id } });
check('زر «تم» بيعلّم البلاغ مقروء', marked.status === 200 && typeof marked.data.newReports === 'number', JSON.stringify(marked.data));
const statsAfter = await call('/api/admin', { token: adminToken });
check('البلاغ بقى مقروء بعد «تم»', (statsAfter.data.reports || []).find((item) => item.postId === postId)?.seenAt > 0);
check('مستخدم عادي ميقدرش يعلّم بلاغ', (await call('/api/admin', { method: 'POST', token: tokenB, payload: { action: 'seenReport', reportId: reportRow.id } })).status === 403);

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
check('صفحة بوست ممسوح بتقول كده بوضوح', pageGone.status === 404 && goneHtml.includes('هذا المنشور غير موجود'));

console.log('— عدّاد لمة السهرانين');
const nightPost = await call('/api/posts', { method: 'POST', token: tokenA, payload: { action: 'create', text: 'بوست لمة السهرانين', phase: 'sehhar' } });
check('بوست السهرانين ليه ميعاد', Boolean(nightPost.data.post?.expiresAt), JSON.stringify(nightPost.data).slice(0, 120));
const leftMs = (nightPost.data.post?.expiresAt || 0) - Date.now();
check('الميعاد جوه اليوم', leftMs > 0 && leftMs <= 24 * 60 * 60 * 1000, `فاضل ${Math.round(leftMs / 60000)} دقيقة`);
const dayPost = await call('/api/posts', { method: 'POST', token: tokenA, payload: { action: 'create', text: 'بوست النهار', phase: 'sabah' } });
check('بوست النهار مفيش له ميعاد', dayPost.data.post?.expiresAt === null);

// بوست وقته خلص: لازم يختفي من الساحة ومن صفحته
const meRow = await call('/api/auth', { token: tokenA });
const expiredId = crypto.randomUUID();
DB.prepare(`INSERT INTO posts (id, author_id, author, emoji, text, phase, timestamp, is_sehhar, ads_safe, expires_at)
  VALUES (?1, ?2, ?3, '✨', 'بوست وقته خلص', 'sehhar', ?4, 1, 1, ?5)`)
  .bind(expiredId, meRow.data.user.id, meRow.data.user.username, Date.now() - 120000, Date.now() - 60000).run();
const feedExpired = await call('/api/posts?limit=50');
check('البوست اللي وقته خلص مش في الساحة', !feedExpired.data.posts.some((post) => post.id === expiredId));
const expiredPage = await fetch(`${BASE}/p/` + expiredId);
const expiredHtml = await expiredPage.text();
check('صفحة البوست المنتهي بتقول اختفى مع الفجر', expiredPage.status === 410 && expiredHtml.includes('اختفى هذا الكلام مع الفجر'));
check('وفيها سطر يشرح ليه', expiredHtml.includes('يختفي كلام الليل مع الصباح'));
check('وفيها زرار يرجع للساحة', expiredHtml.includes('عُد إلى الساحة'));
const expiredApi = await call(`/api/posts?id=${expiredId}`);
check('الـ API بيرجع 410 مع سبب واضح', expiredApi.status === 410 && expiredApi.data.expired === true, JSON.stringify(expiredApi.data));

console.log('— سؤال الليلة');
const withQuestion = await call('/api/posts?limit=5');
const question = withQuestion.data.question;
check('الساحة بترجع سؤال الليلة', Boolean(question?.id && question?.text), JSON.stringify(question));
check('السؤال له بداية ونهاية', question?.startsAt > 0 && question?.endsAt > question?.startsAt);
const questionPost = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'create', text: 'ردي على سؤال الليلة' } });
check('البوست بيتسجل كرد على السؤال', questionPost.data.post?.questionId === question?.id, JSON.stringify(questionPost.data.post?.questionId));
const adminQuestions = await call('/api/admin', { token: adminToken });
check('اللوحة بترجع قائمة الأسئلة', Array.isArray(adminQuestions.data.questions) && adminQuestions.data.questions.length > 0);
const newQuestion = `سؤال تجربة ${run}`;
const savedQuestions = await call('/api/admin', {
  method: 'POST', token: adminToken,
  payload: { action: 'saveQuestions', questions: [...adminQuestions.data.questions.map((q) => q.text), newQuestion] },
});
check('الأدمن يقدر يضيف سؤال', savedQuestions.status === 200 && savedQuestions.data.questions.some((q) => q.text === newQuestion), JSON.stringify(savedQuestions.data).slice(0, 150));
const userTriesQuestions = await call('/api/admin', { method: 'POST', token: tokenB, payload: { action: 'saveQuestions', questions: ['سؤال من مستخدم'] } });
check('مستخدم عادي ممنوع يعدّل الأسئلة', userTriesQuestions.status === 403);

console.log('— قسم الأسئلة');
const qSection = await call('/api/admin?section=questions', { token: adminToken });
check('قسم الأسئلة بيرجع القايمة', qSection.status === 200 && Array.isArray(qSection.data.questions) && qSection.data.questions.length > 0);
check('قسم الأسئلة بيقول سؤال الليلة', Boolean(qSection.data.tonight?.id && qSection.data.tonight?.text), JSON.stringify(qSection.data.tonight));
check('سؤال الليلة موجود في القايمة', qSection.data.questions.some((row) => row.id === qSection.data.tonight?.id));
const seedCount = await DB.prepare("SELECT COUNT(*) AS n FROM questions WHERE id LIKE 'q-%'").first();
check('قايمة الأسئلة الأصلية ٣٧ سؤال', seedCount?.n === 37, String(seedCount?.n));
const allTexts = qSection.data.questions.map((row) => row.text.trim());
check('مفيش سؤال مكرر في القايمة', new Set(allTexts).size === allTexts.length, `${new Set(allTexts).size} من ${allTexts.length}`);
const qSearch = await call(`/api/admin?section=questions&q=${encodeURIComponent('مبسوط')}`, { token: adminToken });
check('البحث في الأسئلة بيشتغل', qSearch.status === 200 && qSearch.data.questions.length >= 1 && qSearch.data.questions.length < qSection.data.questions.length, JSON.stringify(qSearch.data.questions.length));
const addedQuestion = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'addQuestion', text: `سؤال إضافة ${run}` } });
check('إضافة سؤال بالـ API', addedQuestion.status === 200);
const dupQuestion = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'addQuestion', text: `سؤال إضافة ${run}` } });
check('السؤال المكرر مرفوض', dupQuestion.status === 400);
const afterAdd = await call('/api/admin?section=questions', { token: adminToken });
const addedRow = afterAdd.data.questions.find((row) => row.text === `سؤال إضافة ${run}`);
check('السؤال الجديد ظهر في القايمة', Boolean(addedRow));
const delQuestion = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'deleteQuestion', questionId: addedRow.id } });
check('مسح سؤال بالـ id', delQuestion.status === 200);
const afterDel = await call('/api/admin?section=questions', { token: adminToken });
check('السؤال الممسوح راح من القايمة', !afterDel.data.questions.some((row) => row.id === addedRow.id));
const delMissing = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'deleteQuestion', questionId: 'مش-موجود' } });
check('مسح سؤال مش موجود بيرجع 404', delMissing.status === 404);
const userQ = await call('/api/admin?section=questions', { token: tokenB });
check('مستخدم عادي ممنوع من قسم الأسئلة', userQ.status === 403);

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

console.log('— الرد الواحد');
const replyText = 'ردي الوحيد على البوست';
const madeReply = await call('/api/replies', { method: 'POST', token: tokenB, payload: { action: 'create', postId, text: replyText } });
check('الرد بيتكتب', madeReply.status === 200 && madeReply.data.reply?.text === replyText, JSON.stringify(madeReply.data));
const replyId = madeReply.data.reply?.id;
const secondReply = await call('/api/replies', { method: 'POST', token: tokenB, payload: { action: 'create', postId, text: 'رد تاني' } });
check('رد واحد بس لكل مستخدم', secondReply.status === 409);
const longReply = await call('/api/replies', { method: 'POST', token: regD.data.token, payload: { action: 'create', postId, text: 'ا'.repeat(61) } });
check('الرد الأطول من ٦٠ حرف مرفوض', longReply.status === 400);
const emptyReply = await call('/api/replies', { method: 'POST', token: regD.data.token, payload: { action: 'create', postId, text: '   ' } });
check('الرد الفاضي مرفوض', emptyReply.status === 400);
const feedWithReply = await call('/api/posts?limit=50');
const replyPost = feedWithReply.data.posts.find((post) => post.id === postId);
check('الرد ظاهر مع البوست في الساحة', (replyPost?.replies || []).some((reply) => reply.id === replyId));
check('الرد فيه اسم صاحبه', (replyPost?.replies || []).every((reply) => !phonePattern.test(JSON.stringify(reply))));
const replyOwnerSees = await call('/api/posts', { method: 'GET', token: tokenA });
const asOwner = await call('/api/posts?limit=50', { token: tokenA });
check('صاحب البوست يقدر يمسح الرد', asOwner.data.posts.find((post) => post.id === postId)?.replies?.[0]?.canDelete === true);
const strangerDelete = await call('/api/replies', { method: 'POST', token: regD.data.token, payload: { action: 'delete', replyId } });
check('غريب ميقدرش يمسح الرد', strangerDelete.status === 403);
const ownerDelete = await call('/api/replies', { method: 'POST', token: tokenA, payload: { action: 'delete', replyId } });
check('صاحب البوست يمسح الرد فعلاً', ownerDelete.status === 200);
const afterDelete = await call('/api/posts?limit=50');
check('الرد اتشال من الساحة', !(afterDelete.data.posts.find((post) => post.id === postId)?.replies || []).length);

console.log('— إدارة المستخدمين');
const regE = await registerOrLogin(`تجربة هـ ${run}`, ip(12));
const regF = await registerOrLogin(`تجربة و ${run}`, ip(13));
const fPost = await call('/api/posts', { method: 'POST', token: regF.data.token, payload: { action: 'create', text: 'بوست صاحبه هيتشال' } });
const fPostId = fPost.data.post.id;
await call('/api/posts', { method: 'POST', token: regE.data.token, payload: { action: 'react', postId: fPostId, type: 'heart' } });

const userList = await call('/api/admin?section=users', { token: adminToken });
const sample = (userList.data.users || []).find((user) => user.id === regE.data.user.id);
check('قايمة المستخدمين فيها الاسم والنقط والتاريخ والبوستات', Boolean(sample) && typeof sample.points === 'number' && Boolean(sample.createdAt) && typeof sample.posts === 'number' && sample.banned === false, JSON.stringify(sample));
const searched = await call(`/api/admin?section=users&q=${encodeURIComponent(`تجربة هـ ${run}`)}`, { token: adminToken });
check('البحث بالاسم بيضيّق القايمة', (searched.data.users || []).length === 1 && searched.data.users[0].id === regE.data.user.id);

const banned = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'banUser', userId: regE.data.user.id } });
check('الحظر بينجح', banned.status === 200 && banned.data.banned === true);
const bannedWrite = await call('/api/posts', { method: 'POST', token: regE.data.token, payload: { action: 'create', text: 'محاولة من محظور' } });
check('المحظور ميقدرش يكتب', bannedWrite.status === 403, JSON.stringify(bannedWrite.data));
const bannedReply = await call('/api/replies', { method: 'POST', token: regE.data.token, payload: { action: 'create', postId: fPostId, text: 'رد من محظور' } });
check('المحظور ميقدرش يرد', bannedReply.status === 403);
const bannedRead = await call('/api/posts?limit=5', { token: regE.data.token });
check('المحظور بيقرا عادي', bannedRead.status === 200 && Array.isArray(bannedRead.data.posts));

await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'unbanUser', userId: regE.data.user.id } });
const afterUnban = await call('/api/posts', { method: 'POST', token: regE.data.token, payload: { action: 'create', text: 'بعد رفع الحظر' } });
check('بعد رفع الحظر بيكتب تاني', afterUnban.status === 200);

const banAdmin = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'banUser', userId: adminLogin.data.user.id } });
check('مفيش حظر لأدمن', banAdmin.status === 403, JSON.stringify(banAdmin.data));
const deleteAdmin = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'deleteUser', userId: adminLogin.data.user.id } });
check('مفيش مسح لأدمن', deleteAdmin.status === 403);

const promoted = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'makeAdmin', userId: regF.data.user.id } });
check('الترقية لأدمن بتشتغل', promoted.status === 200 && promoted.data.role === 'admin');
const fNowAdmin = await call('/api/admin', { token: regF.data.token });
check('المُرقّى بيوصل للوحة فعلاً', fNowAdmin.status === 200 && Boolean(fNowAdmin.data.stats));
const demotedCheck = await call('/api/admin', { method: 'POST', token: regF.data.token, payload: { action: 'banUser', userId: regE.data.user.id } });
check('الأدمن الجديد بيقدر يحظر', demotedCheck.status === 200);
await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'unbanUser', userId: regE.data.user.id } });

const deleted = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'deleteUser', userId: regE.data.user.id } });
check('مسح الحساب بينجح', deleted.status === 200 && deleted.data.deleted === true);
const feedAfterDelete = await call('/api/posts?limit=50');
const fPostAfter = feedAfterDelete.data.posts.find((post) => post.id === fPostId);
check('تفاعل الحساب الممسوح اتشال من البوستات', fPostAfter?.hearts === 0, JSON.stringify({ hearts: fPostAfter?.hearts }));
const usersAfter = await call('/api/admin?section=users', { token: adminToken });
check('الحساب الممسوح مش في القايمة', !(usersAfter.data.users || []).some((user) => user.id === regE.data.user.id));

console.log('— نظرة عامة');
const overview = await call('/api/admin?section=overview', { token: adminToken });
check('نظرة عامة بترجع ٧ أيام', overview.status === 200 && (overview.data.days || []).length === 7, JSON.stringify(overview.data).slice(0, 120));
check('كل يوم فيه بوستات ومستخدمين وردود', (overview.data.days || []).every((day) => typeof day.posts === 'number' && typeof day.users === 'number' && typeof day.replies === 'number'));
const today = (overview.data.days || [])[6];
check('آخر يوم هو النهاردة وفيه بوستات', today?.posts > 0, JSON.stringify(today));
check('الإجماليات موجودة', typeof overview.data.totals?.posts === 'number' && typeof overview.data.totals?.reactions === 'number');
check('كل يوم فيه عدّاد تفاعلات', (overview.data.days || []).every((day) => typeof day.reactions === 'number'));

// التفاعل بيتسجل بوقته، وبيظهر في رسم النهاردة، وبيتشال لما يتشال التفاعل.
const reactPost = await call('/api/posts', { method: 'POST', token: adminToken, payload: { action: 'create', text: 'بوست لاختبار سجل التفاعلات' } });
const reactPostId = reactPost.data.post.id;
const before = (await call('/api/admin?section=overview', { token: adminToken })).data.days[6].reactions;
const addReact = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'react', postId: reactPostId, type: 'like' } });
check('تفاعل جديد ناجح', addReact.status === 200 && addReact.data.active === true, JSON.stringify(addReact.data));
const after = (await call('/api/admin?section=overview', { token: adminToken })).data.days[6].reactions;
check('التفاعل ظهر في رسم النهاردة', after === before + 1, JSON.stringify({ before, after }));
const logged = await DB.prepare('SELECT user_id, post_id, kind FROM reactions_log WHERE post_id = ?1').bind(reactPostId).all();
check('التفاعل متسجل في reactions_log', (logged.results || []).length === 1 && logged.results[0].kind === 'like', JSON.stringify(logged.results));
const undoReact = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'react', postId: reactPostId, type: 'like' } });
check('إلغاء التفاعل ناجح', undoReact.status === 200 && undoReact.data.active === false);
const afterUndo = (await call('/api/admin?section=overview', { token: adminToken })).data.days[6].reactions;
check('السجل رجع زي الأول بعد إلغاء التفاعل', afterUndo === before, JSON.stringify({ before, afterUndo }));

const userOverview = await call('/api/admin?section=overview', { token: tokenB });
check('مستخدم عادي ممنوع من نظرة عامة', userOverview.status === 403);

console.log('— إدارة البوستات');
const postsList = await call('/api/admin?section=posts', { token: adminToken });
check('قايمة البوستات بترجع النص والعدّادات', Array.isArray(postsList.data.posts) && postsList.data.posts.every((post) => typeof post.likes === 'number' && typeof post.replies === 'number'));
const postSearch = await call(`/api/admin?section=posts&q=${encodeURIComponent('بوست النهار')}`, { token: adminToken });
check('البحث في البوستات بيشتغل', postSearch.data.posts.length >= 1 && postSearch.data.posts.every((post) => post.text.includes('بوست النهار') || post.author.includes('بوست النهار')));

const hideTarget = dayPost.data.post.id;
const hidden = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'hidePost', postId: hideTarget } });
check('الإخفاء بينجح', hidden.status === 200 && hidden.data.hidden === true);
const feedPublic = await call('/api/posts?limit=50');
check('البوست المخفي مش في الساحة العامة', !feedPublic.data.posts.some((post) => post.id === hideTarget));
const feedOwner = await call('/api/posts?limit=50', { token: tokenA });
const hiddenForOwner = feedOwner.data.posts.find((post) => post.id === hideTarget);
check('صاحب البوست لسه شايفه', Boolean(hiddenForOwner) && hiddenForOwner.hidden === true);
const mineStill = await call('/api/posts?mine=1', { token: tokenA });
check('ولسه في خواطري', mineStill.data.posts.some((post) => post.id === hideTarget));
const pageHidden = await fetch(`${BASE}/p/` + hideTarget);
check('صفحته بترجع 404 للعامة', pageHidden.status === 404);
const singleHidden = await call(`/api/posts?id=${hideTarget}`, { token: tokenA });
check('الـ API بيرجعها لصاحبها', singleHidden.status === 200 && singleHidden.data.post?.id === hideTarget);

const unhidden = await call('/api/admin', { method: 'POST', token: adminToken, payload: { action: 'unhidePost', postId: hideTarget } });
check('رجّعه للساحة بينجح', unhidden.status === 200 && unhidden.data.hidden === false);
const feedBack = await call('/api/posts?limit=50');
check('البوست رجع يظهر للكل', feedBack.data.posts.some((post) => post.id === hideTarget));

const repliesAdmin = await call(`/api/admin?section=replies&postId=${hideTarget}`, { token: adminToken });
check('الأدمن يشوف ردود البوست', repliesAdmin.status === 200 && Array.isArray(repliesAdmin.data.replies));
const userPostsSection = await call('/api/admin?section=posts', { token: tokenB });
check('مستخدم عادي ممنوع من قسم البوستات', userPostsSection.status === 403);

console.log('— الحذف');
const delOther = await call('/api/posts', { method: 'POST', token: tokenB, payload: { action: 'delete', postId } });
check('متقدرش تمسح بوست غيرك', delOther.status === 403);
const delOwn = await call('/api/posts', { method: 'POST', token: tokenA, payload: { action: 'delete', postId } });
check('صاحب البوست يمسحه', delOwn.status === 200);

console.log('— حدود الكتابة');
const regC = await registerOrLogin(nameC, ip(10));
const tokenC = regC.data.token;
let lastStatus = 0;
for (let i = 0; i < 6; i += 1) {
  const attempt = await call('/api/posts', { method: 'POST', token: tokenC, payload: { action: 'create', text: `بوست ${i}` } });
  lastStatus = attempt.status;
}
check('بعد ٥ بوستات في ١٠ دقايق بيترفض', lastStatus === 429, `آخر حالة ${lastStatus}`);

console.log('— إعلان صفحة البوست الواحد');
const postPageAd = '<div id="ad-post-page">إعلان تجربة</div>';
const savePageAd = await call('/api/ads', { method: 'POST', token: adminToken, payload: { slot: 'post_page', html: postPageAd, enabled: true } });
check('حفظ إعلان صفحة البوست', savePageAd.status === 200, JSON.stringify(savePageAd.data));
const guestAds = await call('/api/ads');
check('الزائر الغريب (من غير توكن) بيشوف إعلان صفحة البوست', String(guestAds.data.slots?.post_page || '').includes('ad-post-page'), JSON.stringify(guestAds.data.slots));
const badSlot = await call('/api/ads', { method: 'POST', token: adminToken, payload: { slot: 'nope', html: 'x', enabled: true } });
check('مساحة إعلان غلط مرفوضة', badSlot.status === 400);
const offPageAd = await call('/api/ads', { method: 'POST', token: adminToken, payload: { slot: 'post_page', html: postPageAd, enabled: false } });
check('إيقاف إعلان صفحة البوست بينجح', offPageAd.status === 200);
const guestAdsOff = await call('/api/ads');
check('الإيقاف بيخلي الكود متشغّلش للزوار', !guestAdsOff.data.slots?.post_page, JSON.stringify(guestAdsOff.data.slots));
const keepCode = await DB.prepare('SELECT html FROM ads WHERE slot = ?1').bind('post_page').first();
check('الإيقاف بيسيب الكود محفوظ', String(keepCode?.html || '').includes('ad-post-page'));

console.log('— كاش الـ service worker');
{
  const { readFile } = await import('node:fs/promises');
  const { computeCacheName } = await import('../scripts/sw-cache.mjs');
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const inFile = sw.match(/const CACHE = '([^']+)'/)?.[1];
  const expected = await computeCacheName();
  check('اسم الكاش مطابق لبصمة الملفات الثابتة (لو غيّرت ملف، شغّل npm run sw)', inFile === expected, `في الملف: ${inFile} — المفروض: ${expected}`);
}

console.log(`\nالنتيجة: ${passed} نجح، ${failed} فشل`);
process.exit(failed ? 1 : 0);
