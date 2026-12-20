-- Web Push for the rest timer, videos on feed posts, and post edits.
CREATE TABLE IF NOT EXISTS app_kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS push_subs_user_idx ON push_subs (user_id);

-- One pending "rest is over" push per user. A newer timer replaces the token, so an old one never fires.
CREATE TABLE IF NOT EXISTS rest_push (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  fire_at TIMESTAMPTZ NOT NULL,
  token TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_video (
  post_id UUID PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT FALSE,
  poster BYTEA,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS post_video_chunks (
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  data BYTEA NOT NULL,
  PRIMARY KEY (post_id, idx)
);
