-- فضفضة — المخطط. لا يوجد جدول سحب: النقط مكانة فقط.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  emoji TEXT DEFAULT '✨',
  password_hash TEXT NOT NULL,
  points INTEGER DEFAULT 0,
  role TEXT DEFAULT 'user',
  created_at INTEGER NOT NULL,
  banned INTEGER DEFAULT 0,
  banned_at INTEGER
);

-- سجل إنشاء الحسابات بالـ IP: بديل رقم التليفون في منع الحسابات المتعددة.
CREATE TABLE IF NOT EXISTS signup_ips (
  ip TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_signup_ips ON signup_ips(ip, created_at);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT,
  text TEXT NOT NULL,
  phase TEXT,
  likes INTEGER DEFAULT 0,
  hearts INTEGER DEFAULT 0,
  coffees INTEGER DEFAULT 0,
  liked_by TEXT DEFAULT '[]',
  hearted_by TEXT DEFAULT '[]',
  coffeed_by TEXT DEFAULT '[]',
  timestamp INTEGER NOT NULL,
  is_sehhar INTEGER DEFAULT 0,
  ads_safe INTEGER DEFAULT 1,
  expires_at INTEGER,
  question_id TEXT,
  hidden INTEGER DEFAULT 0,
  hidden_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_posts_ts ON posts(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  reporter_id TEXT,
  reason TEXT,
  created_at INTEGER NOT NULL,
  seen_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_reports_post ON reports(post_id);

CREATE TABLE IF NOT EXISTS ads (
  slot TEXT PRIMARY KEY,
  enabled INTEGER DEFAULT 0,
  html TEXT,
  updated_at INTEGER
);

-- رد واحد قصير على كل بوست. مفيش رد على رد.
CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_replies_post ON replies(post_id);

-- أسئلة الليلة: شخصية وعاطفية، مفيش سياسة ولا دين ولا رأي في حد.
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  position INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- قائمة البداية. الأدمن يقدر يعدّلها من اللوحة.
INSERT OR IGNORE INTO questions (id, text, position, created_at) VALUES
  ('q-01', 'إيه الحاجة اللي نفسك تقولها لحد ومش قادر؟', 1, 0),
  ('q-02', 'آخر مرة حسيت إنك مبسوط بجد كانت إمتى؟', 2, 0),
  ('q-03', 'إيه اللي مضايقك ومحدش يعرفه؟', 3, 0),
  ('q-04', 'مين الشخص اللي وحشتك وانت مش قادر تكلمه؟', 4, 0),
  ('q-05', 'إيه الحلم اللي سيبته ومش ناسيه؟', 5, 0),
  ('q-06', 'لو ترجع بالزمن يوم واحد، تختار أنهي يوم؟', 6, 0),
  ('q-07', 'إيه أكتر حاجة بتخاف منها وانت لوحدك؟', 7, 0),
  ('q-08', 'إيه الحاجة الصغيرة اللي بتحسّن يومك وسبتها من زمان؟', 8, 0),
  ('q-09', 'إيه الكلمة اللي نفسك تسمعها من حد معين؟', 9, 0),
  ('q-10', 'إيه الحاجة اللي اتعلّمت تعملها لوحدك وانت صغير؟', 10, 0);

-- سجل التفاعلات: كل تفاعل جديد بيتسجل بوقته، عشان الرسم البياني اليومي.
CREATE TABLE IF NOT EXISTS reactions_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reactions_log_created ON reactions_log (created_at);

-- الدفعة التانية من أسئلة الليلة.
INSERT OR IGNORE INTO questions (id, text, position, created_at) VALUES
  ('q-11', 'مين اللي بيجيلك في بالك وانت سايق أو قبل ما تنام؟', 11, 0),
  ('q-12', 'إيه الحاجة اللي كنت بتحبها وسبتها، ومحدش سألك عنها من ساعتها؟', 12, 0),
  ('q-13', 'إيه أصغر حاجة عملتلك فرحة الأسبوع ده؟', 13, 0),
  ('q-14', 'لو تقدر تمحي يوم من حياتك، هتمحي أنهي يوم؟', 14, 0),
  ('q-15', 'إيه اللي بتخفيه لما حد يسألك «إنت عامل إيه؟»', 15, 0),
  ('q-16', 'مين اللي نفسك تسامحه ومش عارف تبدأ منين؟', 16, 0),
  ('q-17', 'مين الشخص اللي علمك حاجة من غير ما يتكلم؟', 17, 0),
  ('q-18', 'إيه الكلمة اللي لحد دلوقتي بتوجعك؟', 18, 0),
  ('q-19', 'لو ترجع بالزمن سنة، هتقول لنفسك إيه؟', 19, 0),
  ('q-20', 'إيه اللي بيخليك تحس إنك لوحدك وسط الناس؟', 20, 0),
  ('q-21', 'مين اللي نفسك تشكره و عمرك ما قلتهوله؟', 21, 0),
  ('q-22', 'إيه الحاجة اللي بتعملها وانت عارف إنها غلط ومش قادر تبطّلها؟', 22, 0),
  ('q-23', 'إيه اللي نفسك الناس تفهمه عنك ومش قادر تشرحه؟', 23, 0),
  ('q-24', 'مين اللي بقى بعيد ومش عارف إيه اللي حصل بينكم؟', 24, 0),
  ('q-25', 'إيه القرار اللي محيّرك ومحدش عارف إنك بتفكر فيه؟', 25, 0),
  ('q-26', 'إيه أحسن حاجة حصلتلك و محدش عرف بيها؟', 26, 0),
  ('q-27', 'إمتى آخر مرة قلت لحد إنك تعبان، من غير ما تلف وتدور؟', 27, 0),
  ('q-28', 'إيه الحاجة اللي بتعملها عشان ترضي حد و انت تعبان منها؟', 28, 0),
  ('q-29', 'مين اللي نفسك ترجع تكلمه بعد سنين؟', 29, 0),
  ('q-30', 'إيه اللي كنت عايز تقوله لبابا أو مامتك و مغلقتش؟', 30, 0),
  ('q-31', 'إيه الحاجة اللي بقيت تعملها غير زمان عشان حاجة وجعتك؟', 31, 0),
  ('q-32', 'إيه اللي بتحبه في نفسك و محدش شايفه؟', 32, 0),
  ('q-33', 'إيه الحاجة اللي بتعملها كل يوم وبتقول بعدها يا ريتني ما عملتهاش؟', 33, 0),
  ('q-34', 'مين الشخص اللي بيطمنك من غير كلام؟', 34, 0),
  ('q-35', 'إيه الحكاية اللي بتعيدها على نفسك وانت صاحي بالليل؟', 35, 0),
  ('q-36', 'مين اللي نفسك تعتذرله و مش عارف تبدأ إزاي؟', 36, 0),
  ('q-37', 'إيه اللي خلاك آخر مرة عيّطت؟', 37, 0);
