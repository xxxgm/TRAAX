-- When an invite email was last sent, and a short lock while one is on its way.
ALTER TABLE beta_invites ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
ALTER TABLE beta_invites ADD COLUMN IF NOT EXISTS sending_at TIMESTAMPTZ;
