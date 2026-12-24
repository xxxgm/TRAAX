-- Beta tester form, the invite links sent to the people picked, and the sign up switch.
-- While app_kv.signup is missing or 'invite', a new account needs an unused invite code.
CREATE TABLE IF NOT EXISTS beta_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  reason TEXT NOT NULL,
  used BOOLEAN NOT NULL,
  app TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS beta_applications_created_idx ON beta_applications (created_at DESC);

CREATE TABLE IF NOT EXISTS beta_invites (
  code TEXT PRIMARY KEY,
  application_id UUID UNIQUE REFERENCES beta_applications(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES users(id) ON DELETE SET NULL
);
