-- فضفضة — المخطط. لا يوجد جدول سحب: النقط مكانة فقط.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  emoji TEXT DEFAULT '✨',
  password_hash TEXT NOT NULL,
  points INTEGER DEFAULT 0,
  role TEXT DEFAULT 'user',
  created_at INTEGER NOT NULL,
  consent_at INTEGER
);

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
  ads_safe INTEGER DEFAULT 1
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
