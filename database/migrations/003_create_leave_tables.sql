-- =============================================================================
-- Migration 003: Create leave_requests and leave_balances tables
-- Depends on: 002_create_attendance.sql
-- =============================================================================

BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '003') THEN
    RAISE NOTICE 'Migration 003 already applied. Skipping.';
    RETURN;
  END IF;
END $$;

CREATE TYPE leave_type AS ENUM ('casual', 'sick', 'annual');

CREATE TYPE leave_status AS ENUM (
  'pending',
  'approved',
  'rejected',
  'cancelled'
);

-- LEAVE REQUESTS
CREATE TABLE leave_requests (
  id               SERIAL        PRIMARY KEY,
  uuid             UUID          NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  user_id          INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type       leave_type    NOT NULL,
  from_date        DATE          NOT NULL,
  to_date          DATE          NOT NULL,
  total_days       INT           NOT NULL,
  reason           TEXT          NOT NULL,
  status           leave_status  NOT NULL DEFAULT 'pending',
  approver_id      INT           REFERENCES users(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  actioned_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_date_range       CHECK (to_date >= from_date),
  CONSTRAINT chk_total_days_pos   CHECK (total_days > 0),
  CONSTRAINT chk_rejection_reason CHECK (
    status != 'rejected'
    OR (rejection_reason IS NOT NULL AND length(trim(rejection_reason)) >= 10)
  ),
  CONSTRAINT chk_no_self_approval CHECK (approver_id IS DISTINCT FROM user_id)
);

-- INDEXES
CREATE INDEX idx_leave_user_id    ON leave_requests(user_id);
CREATE INDEX idx_leave_status     ON leave_requests(status);
CREATE INDEX idx_leave_approver   ON leave_requests(approver_id);
CREATE INDEX idx_leave_dates      ON leave_requests(from_date, to_date);
CREATE INDEX idx_leave_pending    ON leave_requests(status) WHERE status = 'pending';

-- TRIGGER: updated_at
CREATE TRIGGER trg_leave_requests_updated_at
  BEFORE UPDATE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- TRIGGER: block overlapping leave requests
CREATE OR REPLACE FUNCTION fn_check_leave_overlap()
RETURNS TRIGGER AS $$
DECLARE
  overlap_count INT;
BEGIN
  SELECT COUNT(*) INTO overlap_count
  FROM leave_requests
  WHERE user_id   = NEW.user_id
    AND id        != COALESCE(NEW.id, -1)
    AND status    NOT IN ('cancelled', 'rejected')
    AND from_date <= NEW.to_date
    AND to_date   >= NEW.from_date;

  IF overlap_count > 0 THEN
    RAISE EXCEPTION
      'Leave request overlaps with an existing active request for this employee.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_leave_overlap_check
  BEFORE INSERT OR UPDATE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION fn_check_leave_overlap();

-- LEAVE BALANCES
CREATE TABLE leave_balances (
  id            SERIAL      PRIMARY KEY,
  user_id       INT         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type    leave_type  NOT NULL,
  year          INT         NOT NULL,
  total_days    INT         NOT NULL DEFAULT 0,
  used_days     INT         NOT NULL DEFAULT 0,
  pending_days  INT         NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_leave_balance  UNIQUE (user_id, leave_type, year),
  CONSTRAINT chk_used_days     CHECK (used_days >= 0),
  CONSTRAINT chk_pending_days  CHECK (pending_days >= 0),
  CONSTRAINT chk_total_days    CHECK (total_days >= 0),
  CONSTRAINT chk_used_lte_total CHECK (used_days <= total_days)
);

CREATE INDEX idx_lb_user_year ON leave_balances(user_id, year);

CREATE TRIGGER trg_leave_balances_updated_at
  BEFORE UPDATE ON leave_balances
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- VIEW: remaining leave balance
CREATE VIEW v_leave_remaining AS
  SELECT
    lb.user_id,
    u.first_name || ' ' || u.last_name AS employee_name,
    lb.leave_type,
    lb.year,
    lb.total_days,
    lb.used_days,
    lb.pending_days,
    (lb.total_days - lb.used_days - lb.pending_days) AS remaining_days
  FROM leave_balances lb
  JOIN users u ON u.id = lb.user_id;

INSERT INTO schema_migrations (version) VALUES ('003');

COMMIT;
