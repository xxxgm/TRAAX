-- Profile photos. avatar_v is a version stamp (0 means no photo) used for cache busting.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_v INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS user_avatars (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BYTEA NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
