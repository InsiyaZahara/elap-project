-- =============================================================================
-- Migration 005: OTP Verifications table
-- Run in psql: psql $DATABASE_URL -f 005_create_otp_verifications.sql
-- =============================================================================

BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '005') THEN
    RAISE NOTICE 'Migration 005 already applied. Skipping.';
    RETURN;
  END IF;
END $$;

CREATE TYPE otp_purpose AS ENUM ('email_verification', 'phone_verification', 'password_reset');

CREATE TABLE otp_verifications (
  id            SERIAL        PRIMARY KEY,
  user_id       INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  otp_code      VARCHAR(6)    NOT NULL,
  purpose       otp_purpose   NOT NULL DEFAULT 'email_verification',
  expires_at    TIMESTAMPTZ   NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  attempts      INT           NOT NULL DEFAULT 0,
  verified_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_attempts CHECK (attempts >= 0)
);

-- Index for fast lookup
CREATE INDEX idx_otp_user_purpose ON otp_verifications(user_id, purpose);
CREATE INDEX idx_otp_expires       ON otp_verifications(expires_at);

-- Add email_verified column to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

-- Mark existing seeded users as already verified
UPDATE users SET email_verified = TRUE WHERE email LIKE '%@elap.dev';

INSERT INTO schema_migrations (version) VALUES ('005');

COMMIT;

-- Verify
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'users' AND column_name IN ('email_verified','phone_verified');
-- SELECT * FROM otp_verifications LIMIT 5;
