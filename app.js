// نسخة التطبيق: 3.13.0 — بتتحدّث مع CHANGELOG-ar.md
// فضفضة — الواجهة. كل نص جاي من المستخدم بيتحط في الصفحة بعد تهريب.
const $ = (id) => document.getElementById(id);
const TOKEN_KEY = 'fadfada_token';
const PHASES = {
  sabah: { label: 'فضفضة' }, gad: { label: 'وقت الجد' },
  rawaqan: { label: 'وقت الروقان' }, sehhar: { label: 'سهرة السهرانين' },
};
const EMOJIS = ['✨', '🌙', '☕', '🌿', '🔥', '💜', '🌌'];
const REASONS = ['مضايق', 'شتيمة', 'تهديد', 'كلام سياسي', 'محتوى غير لائق'];
const RANKS = [
  { min: 10000, title: 'أسطورة الساحة' }, { min: 2000, title: 'عمدة الساحة' },
  { min: 500, title: 'حكيم الساحة' }, { min: 100, title: 'فضفضي' }, { min: 0, title: 'سهران جديد' },
];


// أيقونات SVG مدمجة: مش معتمدة على خط إيموجي في الجهاز، وبتطلع زي ما هي على أي أندرويد.
const ICONS = {
  heartOutline: '<path d="M12 20.3l-1.4-1.3C6 14.9 3.5 12.6 3.5 9.7A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 8.5 2.3c0 2.9-2.5 5.2-7.1 9.3z"/>',
  heart: '<path d="M12 20.3l-1.4-1.3C6 14.9 3.5 12.6 3.5 9.7A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 8.5 2.3c0 2.9-2.5 5.2-7.1 9.3z" fill="currentColor"/>',
  cup: '<path d="M5 8h9v5.5A4.5 4.5 0 0 1 9.5 18A4.5 4.5 0 0 1 5 13.5V8z"/><path d="M14 9.5h1.8a2.2 2.2 0 0 1 0 4.4H14"/><path d="M7.6 4.6c0 .8-.8.8-.8 1.6M10.6 4.6c0 .8-.8.8-.8 1.6"/>',
  share: '<path d="M12 15V4"/><path d="M8 8l4-4 4 4"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>',
  flag: '<path d="M6 3v18"/><path d="M6 4h11l-2.2 4L17 12H6z"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 12.5h9L17.5 7"/>',
  send: '<path d="M4.5 12L20 4l-5.5 16-3.2-6.6z"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"/>',
  people: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c0-3 2.5-4.5 5.5-4.5s5.5 1.5 5.5 4.5"/><circle cx="17" cy="10" r="2.3"/><path d="M15.5 14.6c2.3.2 4.5 1.4 4.5 4.4"/>',
  shield: '<path d="M12 3l7.5 3v6c0 4.2-3.1 7.3-7.5 9-4.4-1.7-7.5-4.8-7.5-9V6z"/>',
  star: '<path d="M12 4l2.3 5 5.2.6-3.9 3.6 1.1 5.3L12 15.9 7.3 18.5l1.1-5.3L4.5 9.6 9.7 9z"/>',
  coin: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/>',
};

function icon(name) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

const state = {
  user: null, token: localStorage.getItem(TOKEN_KEY) || '',
  posts: [], myPosts: [], people: [], ads: {}, tab: 'wall',
  emoji: '✨', regEmoji: '✨', mode: 'login', busy: false,
  singleId: null, single: null, singleMissing: false, singleExpired: false,
  cursor: null, hasMore: false, loading: true, loadingMore: false,
  pendingPosts: [], question: null, draft: '', writingAsGuest: false,
  adminSection: 'users', adminQuery: '', adminPostQuery: '', adminQuestionQuery: '',
};

// لينك البوست الواحد: /p/{id}
function singleIdFromPath() {
  const hit = location.pathname.match(/^\/p\/([^/?#]+)\/?$/);
  return hit ? decodeURIComponent(hit[1]) : null;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function rankFor(points) {
  return RANKS.find((rank) => (Number(points) || 0) >= rank.min) || RANKS[RANKS.length - 1];
}

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add('hidden'), 2600);
}

async function api(path, { method = 'GET', payload } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch {
    throw new Error('لا يوجد اتصال بالشبكة. حاول مجددًا عند عودتها.');
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && state.token) {
    state.user = null;
    state.token = '';
    localStorage.removeItem(TOKEN_KEY);
    $('guestBar').classList.remove('hidden');
    $('composer').classList.add('hidden');
    openLogin();
    throw new Error('انتهت الجلسة، سجّل الدخول من جديد.');
  }
  if (!response.ok) {
    const problem = new Error(data.error || 'حدث خطأ، حاول مجددًا.');
    problem.status = response.status;
    if (Array.isArray(data.suggestions)) problem.suggestions = data.suggestions;
    if (data.expired) problem.expired = true;
    throw problem;
  }
  return data;
}

/* ---------- الوقت والمرحلة ---------- */
function cairoNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = parts.find((part) => part.type === 'minute')?.value || '00';
  return { hour, label: `${String(hour).padStart(2, '0')}:${minute}` };
}

function phaseFor(hour) {
  if (hour >= 8 && hour <= 11) return 'sabah';
  if (hour >= 12 && hour <= 15) return 'gad';
  if (hour >= 16 && hour <= 23) return 'rawaqan';
  return 'sehhar';
}

function tickClock() {
  const { hour, label } = cairoNow();
  const phase = phaseFor(hour);
  document.body.dataset.phase = phase;
  $('phaseLabel').textContent = PHASES[phase].label;
  $('timeLabel').textContent = label;
  $('modalPhase').textContent = PHASES[phase].label;
  $('modalTime').textContent = label;
}

/* ---------- التسجيل ---------- */
function setMode(mode) {
  state.mode = mode;
  const register = mode === 'register';
  $('tabLogin').classList.toggle('active', !register);
  $('tabRegister').classList.toggle('active', register);
  $('regEmojis').classList.toggle('hidden', !register);
  $('nameInput').placeholder = register ? 'اسمك في الساحة' : 'اسمك';
  $('suggestRow').classList.add('hidden');
  $('authSubmit').textContent = register ? 'أنشئ حساب' : 'دخول';
  $('passwordInput').autocomplete = register ? 'new-password' : 'current-password';
  $('loginError').classList.add('hidden');
}

function buildEmojiPickers() {
  const row = (container, onPick) => {
    container.innerHTML = EMOJIS.map((emoji) => (
      `<button type="button" data-emoji="${esc(emoji)}" aria-pressed="false">${esc(emoji)}</button>`
    )).join('');
    container.querySelectorAll('button').forEach((button) => {
      button.addEventListener('click', () => {
        container.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', 'false'));
        button.setAttribute('aria-pressed', 'true');
        onPick(button.dataset.emoji);
      });
    });
    container.querySelector('button')?.setAttribute('aria-pressed', 'true');
  };
  row($('emojis'), (emoji) => { state.emoji = emoji; });
  row($('regEmojis'), (emoji) => { state.regEmoji = emoji; });
}

async function submitAuth(event) {
  event.preventDefault();
  if (state.busy) return;
  const username = $('nameInput').value.trim();
  const password = $('passwordInput').value;
  const error = $('loginError');
  error.classList.add('hidden');
  state.busy = true;
  $('authSubmit').disabled = true;
  try {
    const payload = state.mode === 'register'
      ? { action: 'register', username, password, emoji: state.regEmoji }
      : { action: 'login', username, password };
    const data = await api('/api/auth', { method: 'POST', payload });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN_KEY, data.token);
    closeLogin();
    await refreshAll();
    toast(`أهلًا بك يا ${data.user.username}`);
    if (state.draft) await publishDraft();
  } catch (err) {
    error.textContent = err.message;
    error.classList.remove('hidden');
    showSuggestions(err.suggestions);
  } finally {
    state.busy = false;
    $('authSubmit').disabled = false;
  }
}

// بدائل الاسم لو متاخد: المستخدم يختار منها، مش إحنا نغيّر اسمه.
function showSuggestions(list) {
  const row = $('suggestRow');
  if (!Array.isArray(list) || !list.length) { row.classList.add('hidden'); return; }
  row.innerHTML = `<span class="suggest-label">أسماء متاحة:</span>${list.map((name) => (
    `<button type="button" class="suggest-chip" data-suggest="${esc(name)}">${esc(name)}</button>`
  )).join('')}`;
  row.classList.remove('hidden');
}

function openLogin() { $('login').classList.remove('hidden'); }
function closeLogin() { $('login').classList.add('hidden'); }

function logout() {
  state.user = null;
  state.writingAsGuest = false;
  state.draft = '';
  state.token = '';
  localStorage.removeItem(TOKEN_KEY);
  state.posts = [];
  state.myPosts = [];
  state.cursor = null;
  state.hasMore = false;
  renderFeed();
  renderMine();
  openLogin();
}

/* ---------- الساحة ---------- */
function adBlock(slot) {
  const html = state.ads[slot];
  if (!html) return '';
  return `<div class="ad-slot" data-slot="${esc(slot)}">${html}</div>`;
}

// أدوات العدد: العربية بتغيّر صيغة الكلمة والفعل مع العدد.
const AR_NUM = (n) => Number(n).toLocaleString('en-US');
function unitFor(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${AR_NUM(n)} ${few}`;
  return `${AR_NUM(n)} ${many}`;
}
// ١–١٠ مؤنث: «تبقّت»، وأكثر من ١٠: «يتبقّى».
function verbFor(n) { return n >= 1 && n <= 10 ? 'تبقّت' : 'يتبقّى'; }

// الوقت لوحده بيضيّع: منشور من الأمس يبدو كأنه اليوم.
function timeLabel(timestamp) {
  const date = new Date(timestamp);
  const clock = date.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });
  const day = date.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', timeZone: 'Africa/Cairo' });
  const today = new Date().toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', timeZone: 'Africa/Cairo' });
  return day === today ? clock : `${day} • ${clock}`;
}

// عدّاد سهرة السهرانين: البوست مؤقت، وبيبان فاضل له قد إيه.
function expiryText(expiresAt) {
  const left = Number(expiresAt) - Date.now();
  if (left <= 0) return '';
  if (left >= 3600000) {
    const hours = Math.ceil(left / 3600000);
    return `${verbFor(hours)} ${unitFor(hours, 'ساعة', 'ساعتان', 'ساعات', 'ساعة')} ويختفي`;
  }
  const mins = Math.max(1, Math.round(left / 60000));
  return `${verbFor(mins)} ${unitFor(mins, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')} ويختفي`;
}

function tickExpiry() {
  const now = Date.now();
  let removed = false;
  document.querySelectorAll('[data-expiry]').forEach((el) => {
    const at = Number(el.dataset.expiry);
    if (!at) return;
    if (at - now <= 0) {
      el.closest('.post')?.remove();
      removed = true;
      return;
    }
    el.textContent = expiryText(at);
    el.classList.toggle('soon', at - now < 2 * 3600000);
  });
  if (removed) {
    state.posts = state.posts.filter((post) => !post.expiresAt || Number(post.expiresAt) > now);
    state.myPosts = state.myPosts.filter((post) => !post.expiresAt || Number(post.expiresAt) > now);
  }
}

// رد واحد قصير على كل بوست: مفيش رد على رد، ومفيش محادثة.
function repliesBlock(post) {
  const replies = post.replies || [];
  const mine = replies.find((reply) => reply.isMine);
  const canWrite = state.user && !mine;
  const items = replies.map((reply) => `<div class="reply">
      <span class="reply-ava">${esc(reply.emoji || '✨')}</span>
      <div class="reply-body"><b>${esc(reply.author)}</b> ${esc(reply.text)}</div>
      ${reply.canDelete ? `<button class="mini" data-del-reply="${esc(reply.id)}" data-reply-post="${esc(post.id)}" aria-label="احذف الرد" type="button">${icon('trash')}</button>` : ''}
    </div>`).join('');
  const form = canWrite
    ? `<div class="reply-form">
        <input id="reply-${esc(post.id)}" maxlength="60" placeholder="رد واحد فقط، 60 حرفًا" aria-label="ردك">
        <button class="mini" data-send-reply="${esc(post.id)}" type="button">${icon('send')}</button>
      </div>`
    : '';
  if (!items && !form) return '';
  return `<div class="replies" data-replies="${esc(post.id)}">${items}${form}</div>`;
}

function refreshCard(postId) {
  const post = state.posts.find((item) => item.id === postId)
    || state.myPosts.find((item) => item.id === postId)
    || (state.single && state.single.id === postId ? state.single : null);
  const card = document.querySelector(`[data-post-id="${postId}"]`);
  if (!post || !card) return;
  card.outerHTML = postCard(post);
}

function postCard(post, withPageAd = false) {
  const counts = [
    ['like', 'heartOutline', post.likes, 'إعجاب'], ['heart', 'heart', post.hearts, 'قلب'], ['coffee', 'cup', post.coffees, 'قهوة'],
  ].map(([type, glyph, value, label]) => (
    `<button class="chip" data-react="${esc(type)}" data-post="${esc(post.id)}" aria-pressed="${post.mine[type] ? 'true' : 'false'}" aria-label="${esc(label)}: ${esc(value)}">${icon(glyph)} ${esc(value)}</button>`
  )).join('');

  const report = post.isMine ? '' : `<button class="chip ghost" data-report="${esc(post.id)}" aria-label="بلاغ">${icon('flag')} بلاغ</button>`;
  const remove = post.isMine ? `<button class="chip ghost" data-delete="${esc(post.id)}" aria-label="احذف المنشور">${icon('trash')}</button>` : '';
  const time = timeLabel(post.timestamp);
  const expiry = post.expiresAt
    ? `<div class="expiry${Number(post.expiresAt) - Date.now() < 2 * 3600000 ? ' soon' : ''}" data-expiry="${esc(post.expiresAt)}">${esc(expiryText(post.expiresAt))}</div>`
    : '';

  return `<article class="post${post.highlighted ? ' highlight' : ''}" data-post-id="${esc(post.id)}">
    <div class="ava">${esc(post.emoji)}</div>
    <div class="body">
      <div class="head">
        <span class="name">${esc(post.author)}</span>
        <span class="rank">${icon('star')} ${esc(post.rank.title)}</span>
        <span class="at">${esc(time)}</span>
      </div>
      <div class="text">${esc(post.text)}</div>${expiry}
      <div class="actions">${counts}<button class="chip ghost" data-share="${esc(post.id)}" aria-label="شارك المنشور">${icon('share')} مشاركة</button>${report}${remove}</div>
      <div class="felt${post.felt ? '' : ' hidden'}" data-felt="${esc(post.id)}">${esc(feltText(post.felt))}</div>
      ${withPageAd ? adBlock('post_page') : ''}
      ${repliesBlock(post)}
    </div>
  </article>`;
}

const GLYPH = { like: 'heartOutline', heart: 'heart', coffee: 'cup' };

// سطر واحد بيقول للكاتب إنه مش لوحده.
function feltText(count) {
  if (!count) return '';
  if (count === 1) return 'شعر بذلك شخص واحد';
  if (count === 2) return 'شعر بذلك شخصان';
  return `شعر بذلك ${unitFor(count, '', '', 'أشخاص', 'شخصًا')}`;
}

// بنحدّث أزرار التفاعل في مكانها بدل ما نعيد رسم الساحة كلها.
function patchReactions(post) {
  const article = document.querySelector(`[data-post-id="${post.id}"]`);
  if (!article) return;
  article.querySelectorAll('[data-react]').forEach((button) => {
    const type = button.dataset.react;
    const value = type === 'like' ? post.likes : type === 'heart' ? post.hearts : post.coffees;
    button.setAttribute('aria-pressed', post.mine[type] ? 'true' : 'false');
    button.innerHTML = `${icon(GLYPH[type])} ${esc(value)}`;
  });
  const felt = article.querySelector('[data-felt]');
  if (felt) {
    felt.textContent = feltText(post.felt);
    felt.classList.toggle('hidden', !post.felt);
  }
}

// سؤال الليلة: بيتحط أعلى الساحة، والبوسطات اللي بترد عليه بتظهر تحته في مكان بارز.
function renderQuestion(question, answers, hideEmptyLine = false) {
  const box = $('questionBox');
  // الكارت بتاع السؤال بيخص الساحة بس — مش يظهر فوق لوحة الإدارة.
  if (!question || state.tab !== 'wall' || state.singleId) {
    box.classList.add('hidden');
    if (!question) box.innerHTML = '';
    return;
  }
  box.innerHTML = `<div class="q-head">
      <span class="q-label">سؤال الليلة</span>
      <div class="q-text">${esc(question.text)}</div>
    </div>
    <div class="q-answers">${answers.length
      ? answers.map(postCard).join('')
      : (hideEmptyLine ? '' : '<div class="q-empty">لم يكتب أحد عنه بعد. ابدأ أنت.</div>')}</div>`;
  box.classList.remove('hidden');
}

function renderFeed() {
  const feed = $('feed');
  if (state.singleId) {
    $('questionBox').classList.add('hidden');
    if (state.singleExpired) {
      feed.innerHTML = `<div class="card single-missing dawn">
        <div class="dawn-moon">🌙</div>
        <h3>اختفى هذا الكلام مع الفجر</h3>
        <p class="small">في فضفضة، يختفي كلام الليل مع الصباح.</p>
        <a class="file-button" href="/">عُد إلى الساحة</a></div>`;
      return;
    }
    if (state.singleMissing) {
      feed.innerHTML = `<div class="card single-missing"><h3>هذا المنشور غير موجود</h3>
        <p class="small">ربما حذفه صاحبه، أو أن الرابط غير صحيح.</p>
        <a class="file-button" href="/">عُد إلى الساحة</a></div>`;
      return;
    }
    if (state.single) {
      feed.innerHTML = `<a class="back-home" href="/">${icon('home')} الساحة</a>${postCard(state.single, true)}`;
      return;
    }
    feed.innerHTML = '<div class="empty">جارٍ تحميل المنشور..</div>';
    return;
  }
  if (!state.posts.length && !state.question) {
    feed.innerHTML = state.loading
      ? skeleton() + skeleton() + skeleton()
      : emptyWallBlock();
    syncInstallBar();
    return;
  }
  const question = state.question;
  const wallEmpty = !state.posts.length;
  const answers = question ? state.posts.filter((post) => post.questionId === question.id) : [];
  const rest = question ? state.posts.filter((post) => post.questionId !== question.id) : state.posts;
  renderQuestion(question, answers, wallEmpty);

  let html = '';
  rest.forEach((post, index) => {
    html += postCard(post);
    // الإعلان بيتحط بس بين بوستين مش متبلّغ عنهم.
    const next = rest[index + 1];
    if ((index + 1) % 5 === 0 && next && post.adsSafe && next.adsSafe) {
      html += adBlock('feed_every_5');
    }
  });
  if (state.hasMore) {
    html += `<div class="more-wrap"><button class="more-btn" data-more="1" type="button"${state.loadingMore ? ' disabled' : ''}>${state.loadingMore ? 'جارٍ التحميل..' : 'المزيد'}</button></div>`;
  }
  feed.innerHTML = wallEmpty ? emptyWallBlock() + html : html;
  syncInstallBar();
}

// كام ساعة فاضلة لحد ٨ الصبح بتوقيت القاهرة — وقت ما الكلام بيختفي.
function msToDawn() {
  const now = new Date();
  const cairo = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
  const target = new Date(cairo);
  target.setHours(8, 0, 0, 0);
  if (cairo >= target) target.setDate(target.getDate() + 1);
  return target - cairo;
}

function dawnCountText() {
  const left = Math.max(0, msToDawn());
  const hours = Math.floor(left / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  if (hours === 0 && minutes < 2) return 'سيختفي الكلام كلّه بعد قليل.';
  if (hours === 0) {
    return `${verbFor(minutes)} ${unitFor(minutes, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')} ويختفي الكلام.`;
  }
  const h = `${verbFor(hours)} ${unitFor(hours, 'ساعة', 'ساعتان', 'ساعات', 'ساعة')}`;
  if (minutes === 0) return `${h} ويختفي الكلام.`;
  return `${h} و${unitFor(minutes, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')} ويختفي الكلام.`;
}

// الساحة وهي فاضية: بنشرح الفكرة ونفتح الكتابة، ومش بنسيب فراغ ميّت.
function emptyWallBlock() {
  // الزرار للزوار بس — المسجل عنده خانة الكتابة فوق أصلاً.
  const writeBtn = state.user ? '' : '<button class="write-now" data-write-now="1" type="button">اكتب الآن</button>';
  return `<div class="empty-state">
      <p class="empty-pitch">اكتب ما في داخلك. لا اسم، لا أحد سيعرف، والصباح يمحوه وحده.</p>
      ${writeBtn}
      <p class="dawn-note"><span class="dawn-ico">🌙</span> <span id="dawnCount">${esc(dawnCountText())}</span></p>
    </div>`;
}

function wallLooksEmpty() {
  return !state.singleId && state.tab === 'wall' && !state.posts.length;
}

// شريط التثبيت بيختفي والساحة فاضية — الزائر الجديد عنده حاجة واحدة يعملها.
function syncInstallBar() {
  const bar = $('installBar');
  if (!bar) return;
  const dismissed = Boolean(localStorage.getItem('install_dismissed'));
  if (wallLooksEmpty() || dismissed || standalone()) { bar.classList.add('hidden'); return; }
  if (installPrompt || isIOSSafari) bar.classList.remove('hidden');
}

function wallIsEmpty() {
  return !state.singleId && state.tab === 'wall' && !state.posts.length && !state.loading;
}

function skeleton() {
  return `<div class="sk-post" aria-hidden="true"><div class="sk-ava"></div><div class="sk-body">
    <div class="sk-line w40"></div><div class="sk-line"></div><div class="sk-line w70"></div>
    <div class="sk-chips"><span class="sk-chip"></span><span class="sk-chip"></span><span class="sk-chip"></span></div>
  </div></div>`;
}

async function loadPosts() {
  if (state.singleId) return loadSinglePost();
  if (!state.posts.length) { state.loading = true; renderFeed(); }
  try {
    const data = await api('/api/posts?limit=20');
    state.posts = data.posts || [];
    state.question = data.question || null;
    state.hasMore = Boolean(data.hasMore);
    state.cursor = data.nextCursor || null;
  } catch {
    state.posts = [];
    state.hasMore = false;
    state.cursor = null;
    toast('تعذّر الوصول إلى الخادم.');
  }
  state.loading = false;
  renderFeed();
}

async function loadMore() {
  if (state.loadingMore || !state.cursor) return;
  state.loadingMore = true;
  renderFeed();
  try {
    const data = await api(`/api/posts?limit=20&cursor=${encodeURIComponent(state.cursor)}`);
    if (data.question) state.question = data.question;
    const known = new Set(state.posts.map((post) => post.id));
    state.posts = [...state.posts, ...(data.posts || []).filter((post) => !known.has(post.id))];
    state.hasMore = Boolean(data.hasMore);
    state.cursor = data.nextCursor || null;
  } catch (err) {
    toast(err.message);
  }
  state.loadingMore = false;
  renderFeed();
}

/* ---------- التحديث التلقائي ---------- */
let lastAutoCheck = 0;

function hideNewPill() { $('newPill').classList.add('hidden'); }

function showNewPill(count) {
  const pill = $('newPill');
  pill.textContent = count === 1 ? 'منشور جديد ↑' : `${count} منشورات جديدة ↑`;
  pill.classList.remove('hidden');
}

function applyPending() {
  if (!state.pendingPosts.length) return;
  state.posts = [...state.pendingPosts, ...state.posts];
  state.pendingPosts = [];
  hideNewPill();
  renderFeed();
}

// كل دقيقة (أو أول ما الصفحة ترجع للواجهة) بنسأل: في جديد؟
async function autoRefresh() {
  if (document.visibilityState !== 'visible') return;
  if (state.singleId || state.tab !== 'wall' || state.busy) return;
  if (Date.now() - lastAutoCheck < 45000) return;
  lastAutoCheck = Date.now();
  try {
    const data = await api('/api/posts?limit=20');
    const known = new Set(state.posts.map((post) => post.id));
    const fresh = (data.posts || []).filter((post) => !known.has(post.id));
    if (!fresh.length) return;
    state.pendingPosts = fresh;
    if (window.scrollY < 240) applyPending();
    else showNewPill(fresh.length);
    if (state.user?.role === 'admin') refreshAdminBadge();
  } catch {
    /* الشبكة وقعت: نسكت لحد المرة الجاية */
  }
}

async function loadSinglePost() {
  try {
    const data = await api(`/api/posts?id=${encodeURIComponent(state.singleId)}`);
    if (!data.post) throw new Error('غير موجود.');
    state.single = data.post;
    state.singleMissing = false;
    state.singleExpired = false;
    state.posts = [data.post];
  } catch (err) {
    state.single = null;
    state.singleExpired = Boolean(err.expired);
    state.singleMissing = !err.expired;
    state.posts = [];
  }
  renderFeed();
}

async function loadAds() {
  try {
    const data = await api('/api/ads');
    state.ads = data.slots || {};
  } catch {
    state.ads = {};
  }
  $('adTop').classList.toggle('hidden', !state.ads.top_feed);
  if (state.ads.top_feed) $('adTop').innerHTML = state.ads.top_feed;
}

// عدّاد الحروف: بيبان بس لما تكتب، وبيلوّن لو قربت من الحد.
function updateCount() {
  const input = $('postText');
  const left = 180 - input.value.length;
  const el = $('charCount');
  if (!el) return;
  el.textContent = input.value.length ? String(Math.max(0, left)) : '';
  el.classList.toggle('warn', left <= 20);
}

// «اكتب الآن»: بيفتح الكتابة للزائر كمان، من غير ما نطلب منه حساب الأول.
function startWriting() {
  if (!state.user) state.writingAsGuest = true;
  $('composer').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const input = $('postText');
  setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { input.focus(); } }, 250);
}

// الكلام اللي الزائر كتبه قبل ما يعمل حساب: بيتنشر أول ما يدخل.
async function publishDraft() {
  const text = state.draft;
  state.draft = '';
  $('draftHint')?.classList.add('hidden');
  if (!text) return;
  try {
    await api('/api/posts', {
      method: 'POST',
      payload: { action: 'create', text, emoji: state.emoji, phase: phaseFor(cairoNow().hour) },
    });
    $('postText').value = '';
    updateCount();
    await loadPosts();
    await refreshMe();
    await loadMyPosts();
    toast('نُشر نصّك');
  } catch (err) {
    state.draft = text;
    $('postText').value = text;
    updateCount();
    toast(err.message);
  }
}

async function createPost(event) {
  event.preventDefault();
  const input = $('postText');
  const text = input.value.trim();
  if (!text) return;
  if (!state.user) {
    // بنسيب كلامه زي ما هو ونطلب الحساب بعد الكتابة، مش قبلها.
    state.draft = text;
    state.writingAsGuest = true;
    $('draftHint')?.classList.remove('hidden');
    openLogin();
    return;
  }
  input.value = '';
  updateCount();
  try {
    await api('/api/posts', {
      method: 'POST',
      payload: { action: 'create', text, emoji: state.emoji, phase: phaseFor(cairoNow().hour) },
    });
    await loadPosts();
    await refreshMe();
    await loadMyPosts();
  } catch (err) {
    toast(err.message);
    input.value = text;
    updateCount();
  }
}

async function react(postId, type) {
  if (!state.user) { openLogin(); return; }
  try {
    const data = await api('/api/posts', { method: 'POST', payload: { action: 'react', postId, type } });
    const post = state.posts.find((item) => item.id === postId);
    if (post && data.counts) {
      post.likes = data.counts.likes;
      post.hearts = data.counts.hearts;
      post.coffees = data.counts.coffees;
      post.mine[type] = data.active;
      if (typeof data.felt === 'number') post.felt = data.felt;
      patchReactions(post);
    }
  } catch (err) {
    toast(err.message);
  }
}

function openReport(postId) {
  const post = state.posts.find((item) => item.id === postId);
  const menu = document.createElement('div');
  menu.className = 'card';
  menu.innerHTML = `<h3>لماذا تُبلّغ؟</h3><div class="list">${REASONS.map((reason) => (
    `<button class="mini" data-reason="${esc(reason)}">${esc(reason)}</button>`
  )).join('')}</div><p class="small">سيبقى المنشور كما هو. التغيير الوحيد أن الإعلانات لن تظهر بجانبه.</p>`;
  const article = document.querySelector(`[data-post-id="${postId}"]`);
  if (!article) return;
  article.querySelector('.body').appendChild(menu);
  menu.querySelectorAll('[data-reason]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api('/api/reports', { method: 'POST', payload: { postId, reason: button.dataset.reason } });
        if (post) post.adsSafe = false;
        renderFeed();
        toast('أُزيل من جانب الإعلانات وبقي كما هو');
      } catch (err) {
        toast(err.message);
      }
    });
  });
}

// تأكيد جوّه الكارت بدل نافذة المتصفح: نافذة confirm بتتقفل أو تتمنع في متصفحات فيسبوك وانستجرام.
function askDelete(postId) {
  document.querySelectorAll('.confirm-row').forEach((row) => row.remove());
  const inside = document.querySelector(`[data-post-id="${postId}"] .body`);
  const row = document.createElement('div');
  row.className = 'confirm-row';
  row.innerHTML = `<span>أتحذف المنشور؟</span>
    <button class="mini danger" data-confirm="${esc(postId)}" type="button">امسح</button>
    <button class="mini" data-cancel="1" type="button">إلغاء</button>`;
  if (inside) {
    inside.appendChild(row);
    return;
  }
  const button = document.querySelector(`[data-delete="${postId}"]`);
  const mineRow = button?.closest('.row');
  if (mineRow) mineRow.insertAdjacentElement('afterend', row);
}

async function removePost(postId) {
  document.querySelectorAll('.confirm-row').forEach((row) => row.remove());
  try {
    await api('/api/posts', { method: 'POST', payload: { action: 'delete', postId } });
    state.posts = state.posts.filter((post) => post.id !== postId);
    state.myPosts = state.myPosts.filter((post) => post.id !== postId);
    renderFeed();
    renderMine();
  } catch (err) {
    toast(err.message);
  }
}

async function sendReply(postId) {
  const input = document.getElementById(`reply-${postId}`);
  const text = (input?.value || '').trim();
  if (!text) return;
  if (!state.user) { openLogin(); return; }
  try {
    const data = await api('/api/replies', { method: 'POST', payload: { action: 'create', postId, text } });
    const post = state.posts.find((item) => item.id === postId) || state.myPosts.find((item) => item.id === postId);
    if (post) {
      post.replies = [...(post.replies || []), data.reply];
      refreshCard(postId);
    }
    toast('حُفظ ردّك');
  } catch (err) {
    toast(err.message);
  }
}

async function deleteReply(replyId, postId) {
  try {
    await api('/api/replies', { method: 'POST', payload: { action: 'delete', replyId } });
    const post = state.posts.find((item) => item.id === postId) || state.myPosts.find((item) => item.id === postId);
    if (post) {
      post.replies = (post.replies || []).filter((reply) => reply.id !== replyId);
      refreshCard(postId);
    }
    toast('حُذف الرد');
  } catch (err) {
    toast(err.message);
  }
}

async function sharePost(postId) {
  const post = state.posts.find((item) => item.id === postId);
  const url = `${location.origin}/p/${encodeURIComponent(postId)}`;
  const text = post ? post.text : 'من فضفضة';
  if (navigator.share) {
    try {
      await navigator.share({ title: 'فضفضة', text, url });
      return;
    } catch { /* المستخدم قفل الشير */ }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('نُسخ رابط المنشور');
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank');
  }
}

/* ---------- خواطري ---------- */
function renderMine() {
  const panel = $('mine');
  if (!state.user) {
    panel.innerHTML = '<div class="card">سجّل باسمك لترى خواطرك.</div>';
    return;
  }
  const points = state.user.points || 0;
  const rank = rankFor(points);
  const next = [...RANKS].reverse().find((item) => item.min > points);
  const target = next ? next.min : points;
  const percent = next ? Math.min(100, Math.round((points / target) * 100)) : 100;
  const mine = state.myPosts;

  panel.innerHTML = `
    <div class="card">
      <div class="mine-head">
        <div class="ava">${esc(state.user.emoji)}</div>
        <div class="grow">
          <div><b>${esc(state.user.username)}</b></div>
          <div class="small">${esc(rank.title)} • عضو في فضفضة</div>
        </div>
        <button class="mini" id="logoutBtn" type="button">خروج</button>
      </div>
      <div class="points">${icon('coin')} ${esc(points.toLocaleString('en-US'))} نقطة</div>
      <div class="bar"><span style="width:${percent}%"></span></div>
      <div class="small">${next ? `يتبقّى ${esc((next.min - points).toLocaleString('en-US'))} نقطة للوصول إلى ${esc(next.title)}` : 'بلغت أعلى مكانة'}</div>
      <p class="small">النقاط مكانة لا مال. لا سحب ولا تحويل.</p>
    </div>
    <div class="card">
      <h3>خواطري (${esc(mine.length)})</h3>
      <div class="list">${mine.length ? mine.map((post) => (
        `<div class="row"><div class="grow"><div class="txt">${esc(post.text)}</div></div>
         <button class="mini" data-delete="${esc(post.id)}" aria-label="احذف المنشور">${icon('trash')}</button></div>`
      )).join('') : '<div class="small">لا شيء بعد.</div>'}</div>
    </div>`;
  $('logoutBtn')?.addEventListener('click', logout);
}

async function loadMyPosts() {
  if (!state.user) { state.myPosts = []; return; }
  try {
    const data = await api('/api/posts?mine=1');
    state.myPosts = data.posts || [];
  } catch {
    state.myPosts = [];
  }
  renderMine();
}

async function refreshMe() {
  if (!state.user) return;
  try {
    const data = await api('/api/auth');
    state.user = data.user;
    renderMine();
  } catch {
    /* الجلسة انتهت */
  }
}

/* ---------- الناس ---------- */
async function renderPeople() {
  const panel = $('people');
  if (!state.user) {
    panel.innerHTML = '<div class="card">سجّل لترى الناس.</div>';
    return;
  }
  try {
    const data = await api('/api/users');
    state.people = data.people || [];
  } catch {
    state.people = [];
  }
  panel.innerHTML = `<div class="card"><h3>الناس (${esc(state.people.length)})</h3><div class="list">${state.people.length
    ? state.people.map((person) => (
      `<div class="row"><span>${esc(person.emoji)}</span><div class="grow"><b>${esc(person.username)}</b>
       <div class="small">${esc(person.rank)}</div></div><span class="small">${esc(person.points.toLocaleString('en-US'))}</span></div>`
    )).join('')
    : '<div class="small">لا يوجد أحد بعد.</div>'}</div></div>`;
}

/* ---------- لوحة الأدمن ---------- */
// اللوحة بتستخدم أرقام عادية (1، 2، 0) — «١» و«٠» بيتلخبطوا في الحجم الصغير.
const arabicDigits = (value) => String(value);

// عدّاد البلاغات الجديدة: بيبان على تاب «لوحة» نفسه عشان مفيش شغل يعدي من غير ما حد يشوفه.
function setAdminBadge(count) {
  const badge = $('adminBadge');
  if (!badge) return;
  if (!count) {
    badge.classList.add('hidden');
    badge.textContent = '';
    return;
  }
  badge.textContent = arabicDigits(count);
  badge.classList.remove('hidden');
}

async function refreshAdminBadge() {
  if (state.user?.role !== 'admin') { setAdminBadge(0); return; }
  try {
    const data = await api('/api/admin?badge=1');
    setAdminBadge(data.newReports || 0);
  } catch {
    /* مش مشكلة: العدّاد هيظهر مع أول فتح للوحة */
  }
}
let searchTimer = null;

const ADMIN_SECTIONS = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'users', label: 'المستخدمين' },
  { key: 'posts', label: 'المنشورات' },
  { key: 'reports', label: 'البلاغات' },
  { key: 'questions', label: 'الأسئلة' },
  { key: 'ads', label: 'الإعلانات' },
];

function adminNav(active) {
  return `<div class="admin-nav">${ADMIN_SECTIONS.map((section) => (
    `<button class="admin-tab${section.key === active ? ' active' : ''}" data-admin-section="${section.key}" type="button">${esc(section.label)}</button>`
  )).join('')}</div>`;
}

function adminStatsCard(stats) {
  return `<div class="card">
      <div class="stats">
        <div class="stat"><b>${esc(arabicDigits(stats.posts))}</b><span>منشور</span></div>
        <div class="stat"><b>${esc(arabicDigits(stats.users))}</b><span>مستخدم</span></div>
        <div class="stat"><b>${esc(arabicDigits(stats.flagged))}</b><span>متبلّغ عنه</span></div>
      </div>
      <p class="small">هذه الأرقام من قاعدة البيانات مباشرة.</p>
    </div>`;
}

function adminOverviewCard(overview) {
  const days = overview?.days || [];
  const totals = overview?.totals || {};
  const max = Math.max(1, ...days.map((day) => Math.max(day.posts, day.users, day.replies, day.reactions)));
  const bars = days.map((day) => `<div class="chart-day">
      <div class="chart-bars">
        <span class="bar posts" style="height:${Math.round((day.posts / max) * 100)}%" title="منشورات: ${day.posts}"></span>
        <span class="bar users" style="height:${Math.round((day.users / max) * 100)}%" title="مستخدمين: ${day.users}"></span>
        <span class="bar replies" style="height:${Math.round((day.replies / max) * 100)}%" title="ردود: ${day.replies}"></span>
        <span class="bar reactions" style="height:${Math.round(((day.reactions || 0) / max) * 100)}%" title="تفاعلات: ${day.reactions || 0}"></span>
      </div>
      <span class="chart-label">${esc(day.label)}</span>
    </div>`).join('');

  return `<div class="card">
      <h3>آخر ٧ أيام</h3>
      <div class="chart">${bars}</div>
      <div class="chart-legend">
        <span><i class="dot posts"></i> منشورات</span>
        <span><i class="dot users"></i> مستخدمين جداد</span>
        <span><i class="dot replies"></i> ردود</span>
        <span><i class="dot reactions"></i> تفاعلات</span>
      </div>
    </div>
    <div class="card">
      <h3>الإجمالي</h3>
      <div class="stats stats-4">
        <div class="stat"><b>${esc(arabicDigits(totals.posts || 0))}</b><span>منشور</span></div>
        <div class="stat"><b>${esc(arabicDigits(totals.users || 0))}</b><span>مستخدم</span></div>
        <div class="stat"><b>${esc(arabicDigits(totals.reactions || 0))}</b><span>تفاعل</span></div>
        <div class="stat"><b>${esc(arabicDigits(totals.replies || 0))}</b><span>رد</span></div>
      </div>
      <p class="small">تُحتسب التفاعلات في الرسم من سجل التفاعلات الذي بدأ في 21 ديسمبر 2026 — والتفاعلات الأقدم غير مسجّلة بالتاريخ، لذا قد يكون رقم «تفاعل» الإجمالي أكبر من مجموع الأعمدة.</p>
    </div>`;
}

function adminUsersCard(users, query) {
  const list = users || [];
  return `<div class="card">
      <h3>المستخدمين (${esc(arabicDigits(list.length))})</h3>
      <input id="userSearch" class="search" placeholder="ابحث بالاسم" value="${esc(query || '')}" autocomplete="off">
      <div class="list">${list.length ? list.map((user) => {
        const isAdmin = user.role === 'admin';
        const joined = new Date(user.createdAt).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' });
        return `<div class="row user-row">
          <span class="user-ava">${esc(user.emoji || '✨')}</span>
          <div class="grow">
            <b>${esc(user.username)}</b>
            ${isAdmin ? '<span class="tag">أدمن</span>' : ''}
            ${user.banned ? '<span class="tag danger">محظور</span>' : ''}
            <div class="small">${esc(arabicDigits(user.points))} نقطة • ${esc(arabicDigits(user.posts))} منشور • ${esc(arabicDigits(user.replies))} رد • من ${esc(joined)}</div>
          </div>
          <div class="user-actions">
            ${isAdmin ? '' : `<button class="mini" data-user-action="${user.banned ? 'unbanUser' : 'banUser'}" data-user-id="${esc(user.id)}" data-user-name="${esc(user.username)}" type="button">${user.banned ? 'رفع الحظر' : 'حظر'}</button>`}
            ${isAdmin ? '' : `<button class="mini" data-user-action="makeAdmin" data-user-id="${esc(user.id)}" data-user-name="${esc(user.username)}" type="button">أدمن</button>`}
            ${isAdmin ? '' : `<button class="mini danger" data-user-action="deleteUser" data-user-id="${esc(user.id)}" data-user-name="${esc(user.username)}" type="button">مسح</button>`}
          </div>
        </div>`;
      }).join('') : '<div class="small">لا يوجد مستخدمون بهذا الاسم.</div>'}</div>
    </div>`;
}

// البوستات: الإخفاء حاجة والمسح حاجة تانية — والكلام مكتوب على الزرار نفسه.
function adminPostsCard(posts, query) {
  const list = posts || [];
  return `<div class="card">
      <h3>المنشورات (${esc(arabicDigits(list.length))})</h3>
      <input id="postSearch" class="search" placeholder="ابحث في النص أو اسم الكاتب" value="${esc(query || '')}" autocomplete="off">
      <div class="list">${list.length ? list.map((post) => {
        const when = new Date(post.timestamp).toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        return `<div class="row post-row">
          <div class="grow">
            <div class="txt">${esc(post.text)}</div>
            <div class="small">${esc(post.author)} • ${esc(when)} • ${esc(arabicDigits(post.likes))} إعجاب • ${esc(arabicDigits(post.hearts))} قلب • ${esc(arabicDigits(post.coffees))} قهوة • ${esc(arabicDigits(post.replies))} رد</div>
            <div class="post-tags">
              ${post.hidden ? '<span class="tag danger">مخفي من الساحة</span>' : ''}
              ${post.adsSafe ? '' : '<span class="tag danger">مُبلَّغ عنه — بلا إعلانات</span>'}
              ${post.expiresAt ? '<span class="tag">سهرة السهرانين</span>' : ''}
            </div>
          </div>
          <div class="user-actions">
            <button class="mini" data-post-action="${post.hidden ? 'unhidePost' : 'hidePost'}" data-post-id="${esc(post.id)}" type="button">${post.hidden ? 'أعِده إلى الساحة' : 'أخفِه من الساحة'}</button>
            ${post.adsSafe ? '' : `<button class="mini" data-post-action="restoreAds" data-post-id="${esc(post.id)}" type="button">أعِد الإعلانات</button>`}
            <button class="mini" data-post-replies="${esc(post.id)}" type="button">شوف الردود</button>
            <button class="mini danger" data-post-action="deletePost" data-post-id="${esc(post.id)}" type="button">احذف نهائيًا</button>
          </div>
          <div class="post-replies hidden" id="replies-${esc(post.id)}"></div>
        </div>`;
      }).join('') : '<div class="small">لا توجد منشورات بهذا البحث.</div>'}</div>
    </div>`;
}

function adminReportsCard(data) {
  return `<div class="card">
      <h3>البلاغات (${esc(arabicDigits(data.reports.length))})${data.stats.newReports ? ` <span class="new-chip">${esc(arabicDigits(data.stats.newReports))} جديد</span>` : ''}</h3>
      <div class="list">${data.reports.length ? data.reports.map((report) => (
        `<div class="row${report.seenAt ? '' : ' fresh'}"><div class="grow"><div class="txt">${esc(report.text || '(حُذف المنشور)')}</div>
         <div class="small">${esc(report.author || '')} • ${esc(report.reason)}</div></div>
         ${report.seenAt ? '' : `<button class="mini" data-seen-report="${esc(report.id)}" type="button">تم</button>`}
         <button class="mini" data-restore="${esc(report.postId)}" type="button">أعِد الإعلانات</button>
         <button class="mini" data-admin-delete="${esc(report.postId)}" type="button">امسح</button></div>`
      )).join('') : '<div class="small">لا توجد بلاغات.</div>'}</div>
    </div>`;
}

function adminQuestionsCard(data, query) {
  const questions = data.questions || [];
  const tonight = data.tonight;
  return `<div class="card">
      <h3>أسئلة الليلة</h3>
      ${tonight ? `<p class="small">سؤال الليلة: <b>${esc(tonight.text)}</b></p>` : '<p class="small">لا توجد أسئلة.</p>'}
      <input id="questionSearch" type="search" placeholder="ابحث في الأسئلة" value="${esc(query || '')}" />
      <p class="small">${esc(arabicDigits(questions.length))} سؤال${query ? ` (من ${esc(arabicDigits(data.total || 0))})` : ''} — السؤال يتغيّر كل ليلة الساعة 9 مساءً بالترتيب.</p>
      <div class="admin-list">
        ${questions.map((question) => `<div class="row">
          <span class="small" style="opacity:.5">${esc(arabicDigits(question.position || 0))}</span>
          <span style="flex:1">${esc(question.text)}</span>
          ${tonight && tonight.id === question.id ? '<span class="tag">الليلة</span>' : ''}
          <button class="mini danger" data-del-question="${esc(question.id)}" type="button">امسح</button>
        </div>`).join('') || '<p class="small">لا توجد نتائج لهذا البحث.</p>'}
      </div>
      <div style="display:flex;gap:6px;margin-top:8px">
        <input id="newQuestion" placeholder="سؤال جديد" style="flex:1" />
        <button class="mini" data-add-question="1" type="button">ضيف</button>
      </div>
      <p class="small">اجعلها شخصية وعاطفية — لا سياسة ولا دين ولا رأي في أحد. الحذف يزيل سؤالًا واحدًا فقط.</p>
    </div>`;
}

const AD_SLOTS = [
  { key: 'top_feed', label: 'أعلى الساحة' },
  { key: 'feed_every_5', label: 'وسط الساحة (كل 5 منشورات)' },
  { key: 'login_banner', label: 'شاشة الدخول' },
  { key: 'post_page', label: 'صفحة المنشور (تحت المنشور وفوق الردود)' },
];

function adminAdsCard() {
  return `<div class="card">
      <h3>مساحات الإعلانات</h3>
      <p class="small">لكل مساحة كودها الخاص. «حفظ وتشغيل» يحفظ الكود ويُظهره، و«إيقاف» يوقفه دون حذف الكود.</p>
      ${AD_SLOTS.map((slot) => {
        const code = state.ads[slot.key] || '';
        const on = Boolean(code.trim());
        return `
        <div class="row" style="flex-direction:column;align-items:stretch">
          <div style="display:flex;align-items:center;gap:6px">
            <b class="small" style="flex:1">${esc(slot.label)}</b>
            <span class="tag">${on ? 'شغال' : 'متوقف'}</span>
          </div>
          <textarea data-ad-html="${esc(slot.key)}" placeholder="كود الإعلان هنا">${esc(code)}</textarea>
          <div style="display:flex;gap:6px;margin-top:6px">
            <button class="mini" data-ad-save="${esc(slot.key)}" data-enabled="1" type="button">حفظ وتشغيل</button>
            <button class="mini" data-ad-save="${esc(slot.key)}" data-enabled="0" type="button">إيقاف</button>
          </div>
        </div>`;
      }).join('')}
      <p class="small">مساحة «صفحة المنشور» تظهر لكل من يفتح رابط المشاركة، مسجّلين وزوارًا.</p>
    </div>`;
}

async function adminPostAction(action, postId) {
  if (!postId) return;
  if (action === 'deletePost') {
    document.querySelectorAll('.confirm-row').forEach((row) => row.remove());
    const row = document.querySelector(`[data-post-id="${postId}"]`)?.closest('.row');
    if (!row) return;
    const confirm = document.createElement('div');
    confirm.className = 'confirm-row';
    confirm.innerHTML = `<span>أيُحذف المنشور نهائيًا؟ لن يعود مرة أخرى.</span>
      <button class="mini danger" data-confirm-post="1" data-post-id="${esc(postId)}" type="button">احذف نهائيًا</button>
      <button class="mini" data-cancel-post="1" type="button">إلغاء</button>`;
    row.insertAdjacentElement('afterend', confirm);
    return;
  }
  const messages = { hidePost: 'أُخفي من الساحة', unhidePost: 'عاد إلى الساحة', restoreAds: 'أُعيدت الإعلانات' };
  try {
    await api('/api/admin', { method: 'POST', payload: { action, postId } });
    toast(messages[action] || 'تم');
    await renderAdmin();
    await loadPosts();
  } catch (err) {
    toast(err.message);
  }
}

async function togglePostReplies(postId) {
  const box = document.getElementById(`replies-${postId}`);
  if (!box) return;
  if (!box.classList.contains('hidden')) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  box.textContent = 'جارٍ التحميل..';
  try {
    const data = await api(`/api/admin?section=replies&postId=${encodeURIComponent(postId)}`);
    const replies = data.replies || [];
    box.innerHTML = replies.length
      ? replies.map((reply) => `<div class="reply"><span class="reply-ava">${esc(reply.emoji || '✨')}</span><div class="reply-body"><b>${esc(reply.author)}</b> ${esc(reply.text)}</div></div>`).join('')
      : '<div class="small">لا توجد ردود على هذا المنشور.</div>';
  } catch (err) {
    box.textContent = err.message;
  }
}

// الحظر والترقية فوريين، والمسح بيسأل جوّه الكارت الأول.
async function adminUserAction(action, userId, name) {
  if (!userId) return;
  if (action === 'deleteUser') {
    document.querySelectorAll('.confirm-row').forEach((row) => row.remove());
    const row = document.querySelector(`[data-user-id="${userId}"]`)?.closest('.row');
    if (!row) return;
    const confirm = document.createElement('div');
    confirm.className = 'confirm-row';
    confirm.innerHTML = `<span>تمسح حساب «${esc(name || '')}» وكل منشوراته وردوده؟</span>
      <button class="mini danger" data-confirm-user="deleteUser" data-user-id="${esc(userId)}" type="button">امسح</button>
      <button class="mini" data-cancel-user="1" type="button">إلغاء</button>`;
    row.insertAdjacentElement('afterend', confirm);
    return;
  }
  const messages = { banUser: 'اتحظر', unbanUser: 'رُفع الحظر', makeAdmin: 'أصبح أدمن' };
  try {
    await api('/api/admin', { method: 'POST', payload: { action, userId } });
    toast(messages[action] || 'تم');
    await renderAdmin();
    refreshAdminBadge();
  } catch (err) {
    toast(err.message);
  }
}

async function renderAdmin() {
  const panel = $('admin');
  if (state.user?.role !== 'admin') {
    panel.innerHTML = '<div class="card">غير مسموح.</div>';
    return;
  }
  const section = state.adminSection || 'users';
  let data;
  try {
    data = await api('/api/admin');
  } catch (err) {
    panel.innerHTML = `<div class="card">${esc(err.message)}</div>`;
    return;
  }

  let body = '';
  if (section === 'users') {
    let users = [];
    try {
      const list = await api(`/api/admin?section=users&q=${encodeURIComponent(state.adminQuery || '')}`);
      users = list.users || [];
    } catch (err) {
      toast(err.message);
    }
    body = adminStatsCard(data.stats) + adminUsersCard(users, state.adminQuery || '');
  } else if (section === 'posts') {
    let posts = [];
    try {
      const list = await api(`/api/admin?section=posts&q=${encodeURIComponent(state.adminPostQuery || '')}`);
      posts = list.posts || [];
    } catch (err) {
      toast(err.message);
    }
    body = adminPostsCard(posts, state.adminPostQuery || '');
  } else if (section === 'reports') {
    body = adminReportsCard(data);
  } else if (section === 'questions') {
    let questions = { questions: data.questions || [], total: (data.questions || []).length, tonight: null };
    try {
      questions = await api(`/api/admin?section=questions&q=${encodeURIComponent(state.adminQuestionQuery || '')}`);
    } catch (err) {
      toast(err.message);
    }
    body = adminQuestionsCard(questions, state.adminQuestionQuery || '');
  } else if (section === 'ads') {
    body = adminAdsCard();
  } else {
    let overview = null;
    try {
      overview = await api('/api/admin?section=overview');
    } catch (err) {
      toast(err.message);
    }
    body = overview ? adminOverviewCard(overview) + adminReportsCard(data) : adminStatsCard(data.stats);
  }

  panel.innerHTML = adminNav(section) + body;
}

/* ---------- النسخة الجديدة ---------- */
// بنعرض شريط صغير بس، ومبنعملش reload لوحدنا — ممكن يكون حد بيكتب خاطرة دلوقتي.
function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return;
  const bar = $('updateBar');
  const hadController = Boolean(navigator.serviceWorker.controller);
  let offered = false;

  const offer = () => {
    if (!hadController || offered) return;
    offered = true;
    bar.classList.remove('hidden');
    document.body.classList.add('update-open');
  };

  navigator.serviceWorker.addEventListener('controllerchange', offer);

  navigator.serviceWorker.register('/sw.js').then((registration) => {
    registration.addEventListener('updatefound', () => {
      const fresh = registration.installing;
      if (!fresh) return;
      fresh.addEventListener('statechange', () => {
        if (fresh.state === 'activated') offer();
      });
    });
    // بنسأل عن نسخة جديدة كل ١٥ دقيقة، وعند رجوع التطبيق للشاشة.
    setInterval(() => registration.update().catch(() => {}), 15 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  }).catch(() => {});

  $('updateNow').addEventListener('click', () => location.reload());
  $('updateLater').addEventListener('click', () => {
    bar.classList.add('hidden');
    document.body.classList.remove('update-open');
  });
}

/* ---------- التثبيت على الشاشة ---------- */
let installPrompt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function hideInstall() {
  $('installBar').classList.add('hidden');
}

// سفاري آيفون مش بيدعم beforeinstallprompt، فالزرار مبيظهرش عليه أبداً.
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isIOSSafari = isIOS && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(navigator.userAgent);

function showIosHint() {
  if (!isIOSSafari || standalone() || localStorage.getItem('install_dismissed')) return;
  const bar = $('installBar');
  bar.querySelector('.install-txt').textContent = 'اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»';
  $('installBtn').classList.add('hidden');
  bar.classList.add('ios');
  syncInstallBar();
}

function setupInstall() {
  if (standalone()) return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    syncInstallBar();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    hideInstall();
    toast('تم التثبيت على الشاشة');
  });
  $('installBtn').addEventListener('click', async () => {
    if (!installPrompt) { hideInstall(); return; }
    installPrompt.prompt();
    try { await installPrompt.userChoice; } catch { /* اتقفل */ }
    installPrompt = null;
    hideInstall();
  });
  $('installNo').addEventListener('click', () => {
    localStorage.setItem('install_dismissed', '1');
    hideInstall();
  });
  showIosHint();
}

/* ---------- التنقل ---------- */
function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.tab').forEach((button) => {
    const on = button.dataset.tab === tab;
    button.classList.toggle('active', on);
    if (on) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('feed').classList.toggle('hidden', tab !== 'wall');
  $('composer').classList.toggle('hidden', tab !== 'wall' || (!state.user && !state.writingAsGuest) || Boolean(state.singleId));
  $('guestBar').classList.toggle('hidden', tab !== 'wall' || Boolean(state.user) || Boolean(state.singleId));
  $('adTop').classList.toggle('hidden', tab !== 'wall' || !state.ads.top_feed);
  $('questionBox').classList.toggle('hidden', tab !== 'wall' || !state.question);
  $('mine').classList.toggle('hidden', tab !== 'mine');
  $('people').classList.toggle('hidden', tab !== 'people');
  $('admin').classList.toggle('hidden', tab !== 'admin');
  if (tab === 'mine') { renderMine(); loadMyPosts(); }
  if (tab !== 'wall') hideNewPill();
  if (tab === 'people') renderPeople();
  if (tab === 'admin') { renderAdmin(); refreshAdminBadge(); }
}

/* ---------- تشغيل ---------- */
function bindEvents() {
  $('authForm').addEventListener('submit', submitAuth);
  $('tabLogin').addEventListener('click', () => setMode('login'));
  $('tabRegister').addEventListener('click', () => setMode('register'));
  $('composer').addEventListener('submit', createPost);
  $('whoBtn').addEventListener('click', () => { if (state.user) switchTab('mine'); else openLogin(); });

  document.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });

  document.addEventListener('click', async (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.writeNow) startWriting();
    else if (target.dataset.react) await react(target.dataset.post, target.dataset.react);
    else if (target.dataset.report) openReport(target.dataset.report);
    else if (target.dataset.delete) askDelete(target.dataset.delete);
    else if (target.dataset.confirm) await removePost(target.dataset.confirm);
    else if (target.dataset.cancel) target.closest('.confirm-row')?.remove();
    else if (target.dataset.more) await loadMore();
    else if (target.dataset.sendReply) await sendReply(target.dataset.sendReply);
    else if (target.dataset.delReply) await deleteReply(target.dataset.delReply, target.dataset.replyPost);
    else if (target.dataset.saveQuestions) {
      const texts = document.querySelector('#questionsBox').value
        .split('\n').map((line) => line.trim()).filter(Boolean);
      try {
        await api('/api/admin', { method: 'POST', payload: { action: 'saveQuestions', questions: texts } });
        toast('حُفظت الأسئلة');
        await loadPosts();
        await renderAdmin();
      } catch (err) {
        toast(err.message);
      }
    }
    else if (target.dataset.delQuestion) {
      try {
        await api('/api/admin', { method: 'POST', payload: { action: 'deleteQuestion', questionId: target.dataset.delQuestion } });
        toast('اتمسح');
        await renderAdmin();
      } catch (err) {
        toast(err.message);
      }
    }
    else if (target.dataset.addQuestion) {
      const field = $('newQuestion');
      const text = (field?.value || '').trim();
      if (text.length < 4) { toast('اكتب سؤالًا أطول من ذلك'); return; }
      try {
        await api('/api/admin', { method: 'POST', payload: { action: 'addQuestion', text } });
        toast('اتضاف');
        if (field) field.value = '';
        await renderAdmin();
      } catch (err) {
        toast(err.message);
      }
    }
    else if (target.dataset.suggest) {
      $('nameInput').value = target.dataset.suggest;
      $('suggestRow').classList.add('hidden');
      $('loginError').classList.add('hidden');
    }
    else if (target.dataset.share) sharePost(target.dataset.share);
    else if (target.dataset.postAction) {
      await adminPostAction(target.dataset.postAction, target.dataset.postId);
    } else if (target.dataset.confirmPost) {
      await api('/api/admin', { method: 'POST', payload: { action: 'deletePost', postId: target.dataset.postId } })
        .then(() => { toast('حُذف نهائيًا'); return renderAdmin(); })
        .catch((err) => toast(err.message));
      await loadPosts();
    } else if (target.dataset.cancelPost) {
      target.closest('.confirm-row')?.remove();
    } else if (target.dataset.postReplies) {
      await togglePostReplies(target.dataset.postReplies);
    } else if (target.dataset.adminSection) {
      state.adminSection = target.dataset.adminSection;
      state.adminQuery = '';
      await renderAdmin();
    } else if (target.dataset.userAction) {
      await adminUserAction(target.dataset.userAction, target.dataset.userId, target.dataset.userName);
    } else if (target.dataset.confirmUser) {
      await api('/api/admin', {
        method: 'POST',
        payload: { action: target.dataset.confirmUser, userId: target.dataset.userId },
      }).then(() => {
        toast('حُذف الحساب');
        return renderAdmin();
      }).catch((err) => toast(err.message));
      refreshAdminBadge();
    } else if (target.dataset.cancelUser) {
      target.closest('.confirm-row')?.remove();
    } else if (target.dataset.seenReport) {
      await api('/api/admin', { method: 'POST', payload: { action: 'seenReport', reportId: target.dataset.seenReport } });
      await renderAdmin();
      await refreshAdminBadge();
    } else if (target.dataset.restore) {
      await api('/api/admin', { method: 'POST', payload: { action: 'restoreAds', postId: target.dataset.restore } });
      await renderAdmin();
      toast('أُعيدت الإعلانات جنبه');
    } else if (target.dataset.adminDelete) {
      await api('/api/admin', { method: 'POST', payload: { action: 'deletePost', postId: target.dataset.adminDelete } });
      await loadPosts();
      await renderAdmin();
      toast('اتمسح');
    } else if (target.dataset.adSave) {
      const slot = target.dataset.adSave;
      const html = document.querySelector(`[data-ad-html="${slot}"]`).value;
      await api('/api/ads', { method: 'POST', payload: { slot, html, enabled: target.dataset.enabled === '1' } });
      await loadAds();
      await renderAdmin();
      toast('اتحفظ');
    }
  });
}

async function refreshAll() {
  if (state.token) {
    try {
      const data = await api('/api/auth');
      state.user = data.user;
    } catch {
      state.user = null;
      state.token = '';
      localStorage.removeItem(TOKEN_KEY);
    }
  }
  if (state.user) closeLogin();
  $('guestBar').classList.toggle('hidden', Boolean(state.user) || state.tab !== 'wall' || Boolean(state.singleId));
  $('composer').classList.toggle('hidden', (!state.user && !state.writingAsGuest) || state.tab !== 'wall' || Boolean(state.singleId));
  $('adminTab').classList.toggle('hidden', state.user?.role !== 'admin');
  $('whoBtn').classList.toggle('hidden', !state.user);
  if (state.user) $('whoBtn').textContent = `${state.user.emoji} ${state.user.username}`;
  await loadAds();
  await loadPosts();
  if (state.user) await loadMyPosts(); else renderMine();
  if (state.tab === 'admin') renderAdmin();
  refreshAdminBadge();
  if (state.tab === 'people') renderPeople();
}

async function start() {
  state.singleId = singleIdFromPath();
  buildEmojiPickers();
  bindEvents();
  setupInstall();
  $('guestBtn').addEventListener('click', openLogin);
  $('newPill').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    applyPending();
  });
  $('postText').addEventListener('input', updateCount);
  $('admin').addEventListener('input', (event) => {
    const id = event.target.id;
    if (id !== 'userSearch' && id !== 'postSearch' && id !== 'questionSearch') return;
    if (id === 'userSearch') state.adminQuery = event.target.value.trim();
    else if (id === 'postSearch') state.adminPostQuery = event.target.value.trim();
    else state.adminQuestionQuery = event.target.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      renderAdmin().then(() => {
        const field = $(id);
        if (field) { field.focus(); field.setSelectionRange(field.value.length, field.value.length); }
      });
    }, 350);
  });
  updateCount();
  tickClock();
  setInterval(tickClock, 1000);
  tickExpiry();
  setInterval(tickExpiry, 30000);
  setInterval(autoRefresh, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      lastAutoCheck = 0;
      autoRefresh();
    }
  });
  await refreshAll();
  watchForUpdates();
}

start();
