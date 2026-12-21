-- فضفضة — المخطط. لا يوجد جدول سحب: النقط مكانة فقط.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  emoji TEXT DEFAULT '✨',
  password_hash TEXT NOT NULL,
  points INTEGER DEFAULT 0,
  role TEXT DEFAULT 'user',
  created_at INTEGER NOT NULL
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
  question_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_posts_ts ON posts(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  reporter_id TEXT,
  reason TEXT,
  created_at INTEGER NOT NULL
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
  ('q-08', 'إيه أول حاجة هتعملها لما الدنيا تبقى أحسن؟', 8, 0),
  ('q-09', 'إيه الكلمة اللي نفسك تسمعها من حد معين؟', 9, 0),
  ('q-10', 'إيه اللي خلاك تكبر قبل وقتك؟', 10, 0);
