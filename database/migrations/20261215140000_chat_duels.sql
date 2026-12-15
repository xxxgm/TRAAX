-- Direct messages between mutuals, chat streaks, squad streak freezes and 1 vs 1 duels.
CREATE TABLE IF NOT EXISTS dm_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  a_read_at TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
  b_read_at TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
  -- chat streak, days in a row on which both sent a message (Bali time)
  a_day DATE,
  b_day DATE,
  streak INTEGER NOT NULL DEFAULT 0,
  streak_day DATE,
  -- weeks (Monday dates) covered by a squad streak freeze
  freezes DATE[] NOT NULL DEFAULT '{}',
  CHECK (user_a < user_b),
  UNIQUE (user_a, user_b)
);
CREATE INDEX IF NOT EXISTS dm_threads_b_idx ON dm_threads (user_b);

CREATE TABLE IF NOT EXISTS dm_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  sender UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('text', 'photo', 'video', 'voice', 'videonote', 'duel')),
  text TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS dm_messages_thread_idx ON dm_messages (thread_id, created_at);

CREATE TABLE IF NOT EXISTS dm_media (
  message_id UUID PRIMARY KEY REFERENCES dm_messages(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BYTEA NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS dm_media_created_idx ON dm_media (created_at);

CREATE TABLE IF NOT EXISTS duels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenger UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opponent UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  metric TEXT NOT NULL CHECK (metric IN ('sessions', 'km', 'volume', 'minutes')),
  days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 14),
  stake TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'declined', 'done')),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  final_a NUMERIC,
  final_b NUMERIC,
  winner UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS duels_challenger_idx ON duels (challenger);
CREATE INDEX IF NOT EXISTS duels_opponent_idx ON duels (opponent);
