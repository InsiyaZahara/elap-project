-- =============================================================================
-- Migration 002: Create attendance table
-- Depends on: 001_create_departments_users.sql
-- =============================================================================

BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '002') THEN
    RAISE NOTICE 'Migration 002 already applied. Skipping.';
    RETURN;
  END IF;
END $$;

CREATE TYPE attendance_status AS ENUM (
  'present',
  'absent',
  'half_day',
  'on_leave',
  'holiday'
);

CREATE TABLE attendance (
  id              SERIAL            PRIMARY KEY,
  user_id         INT               NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date            DATE              NOT NULL,
  check_in        TIMESTAMPTZ,
  check_out       TIMESTAMPTZ,
  hours_worked    NUMERIC(4, 2),
  status          attendance_status NOT NULL DEFAULT 'absent',
  notes           TEXT,
  created_at      TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ       NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_attendance_user_date UNIQUE (user_id, date),
  CONSTRAINT chk_checkout_after_checkin
    CHECK (check_out IS NULL OR check_in IS NULL OR check_out > check_in),
  CONSTRAINT chk_hours_positive
    CHECK (hours_worked IS NULL OR hours_worked >= 0)
);

-- INDEXES
CREATE INDEX idx_attendance_user_id   ON attendance(user_id);
CREATE INDEX idx_attendance_date      ON attendance(date);
CREATE INDEX idx_attendance_user_date ON attendance(user_id, date DESC);
CREATE INDEX idx_attendance_status    ON attendance(status);

-- TRIGGER: auto-update updated_at
CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON attendance
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- TRIGGER: auto-compute hours_worked and status on check-out
CREATE OR REPLACE FUNCTION fn_calc_hours_worked()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.check_out IS NOT NULL AND NEW.check_in IS NOT NULL THEN
    NEW.hours_worked = ROUND(
      EXTRACT(EPOCH FROM (NEW.check_out - NEW.check_in)) / 3600.0, 2
    );
    IF NEW.hours_worked >= 4 THEN
      NEW.status = 'present';
    ELSE
      NEW.status = 'half_day';
    END IF;
  ELSIF NEW.check_in IS NOT NULL THEN
    NEW.status = 'present';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_attendance_hours
  BEFORE INSERT OR UPDATE ON attendance
  FOR EACH ROW EXECUTE FUNCTION fn_calc_hours_worked();

INSERT INTO schema_migrations (version) VALUES ('002');

COMMIT;
