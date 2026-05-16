-- =============================================================================
-- Employee Leave & Attendance Portal (ELAP)
-- Database Schema — PostgreSQL 15
-- Phase 2 | Version 1.0
-- =============================================================================

-- -----------------------------------------------------------------------------
-- EXTENSIONS
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid(), crypt()
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";  -- query performance insight

-- -----------------------------------------------------------------------------
-- ENUMS
-- Keep domain values in the DB, not just in app code.
-- -----------------------------------------------------------------------------

CREATE TYPE user_role AS ENUM ('employee', 'manager', 'admin');

CREATE TYPE attendance_status AS ENUM (
  'present',      -- checked in (and optionally out)
  'absent',       -- no check-in, no approved leave
  'half_day',     -- worked < 4 hours
  'on_leave',     -- covered by an approved leave request
  'holiday'       -- public/company holiday (future use)
);

CREATE TYPE leave_type AS ENUM (
  'casual',       -- CL: 12 days/year
  'sick',         -- SL: 12 days/year
  'annual'        -- AL: 15 days/year
);

CREATE TYPE leave_status AS ENUM (
  'pending',      -- submitted, awaiting manager action
  'approved',     -- manager approved
  'rejected',     -- manager rejected
  'cancelled'     -- employee cancelled before actioning
);

-- -----------------------------------------------------------------------------
-- TABLE: departments
-- Lookup table — keeps department info normalized.
-- -----------------------------------------------------------------------------
CREATE TABLE departments (
  id          SERIAL        PRIMARY KEY,
  name        VARCHAR(100)  NOT NULL UNIQUE,
  code        VARCHAR(10)   NOT NULL UNIQUE,   -- e.g. 'ENG', 'HR', 'FIN'
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE departments IS 'Organizational departments. Each employee belongs to one department.';

-- -----------------------------------------------------------------------------
-- TABLE: users
-- Core identity table. Stores all system users regardless of role.
-- Self-referencing FK on manager_id allows org hierarchy.
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id                SERIAL          PRIMARY KEY,
  uuid              UUID            NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  first_name        VARCHAR(50)     NOT NULL,
  last_name         VARCHAR(50)     NOT NULL,
  email             VARCHAR(255)    NOT NULL UNIQUE,
  password_hash     TEXT            NOT NULL,
  role              user_role       NOT NULL DEFAULT 'employee',
  department_id     INT             REFERENCES departments(id) ON DELETE SET NULL,
  manager_id        INT             REFERENCES users(id) ON DELETE SET NULL,
  employee_code     VARCHAR(20)     UNIQUE,               -- e.g. 'EMP-0042'
  phone             VARCHAR(20),
  date_of_joining   DATE,
  is_active         BOOLEAN         NOT NULL DEFAULT TRUE,
  must_change_pw    BOOLEAN         NOT NULL DEFAULT TRUE, -- force pw change on first login
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

  -- Managers must themselves be users in this table
  CONSTRAINT chk_no_self_manage CHECK (manager_id IS DISTINCT FROM id)
);

COMMENT ON TABLE users IS 'All system users: employees, managers, and admins.';
COMMENT ON COLUMN users.uuid IS 'Exposed in API responses instead of integer id.';
COMMENT ON COLUMN users.must_change_pw IS 'Set TRUE when Admin creates account; cleared after first login password change.';

-- Generated full-name column (computed, not stored)
-- Use in queries: SELECT full_name FROM users
CREATE OR REPLACE VIEW v_user_names AS
  SELECT id, uuid, first_name || ' ' || last_name AS full_name, email, role, is_active
  FROM users;

-- -----------------------------------------------------------------------------
-- TABLE: attendance
-- One record per employee per calendar date.
-- Unique constraint enforces single check-in per day.
-- -----------------------------------------------------------------------------
CREATE TABLE attendance (
  id              SERIAL            PRIMARY KEY,
  user_id         INT               NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date            DATE              NOT NULL,
  check_in        TIMESTAMPTZ,
  check_out       TIMESTAMPTZ,
  hours_worked    NUMERIC(4, 2),    -- computed: (check_out - check_in) in hours
  status          attendance_status NOT NULL DEFAULT 'absent',
  notes           TEXT,             -- optional manager/admin note
  created_at      TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ       NOT NULL DEFAULT NOW(),

  -- Core business rule: one record per employee per day
  CONSTRAINT uq_attendance_user_date UNIQUE (user_id, date),

  -- Check-out must be after check-in
  CONSTRAINT chk_checkout_after_checkin
    CHECK (check_out IS NULL OR check_in IS NULL OR check_out > check_in),

  -- Hours worked cannot be negative
  CONSTRAINT chk_hours_positive
    CHECK (hours_worked IS NULL OR hours_worked >= 0)
);

COMMENT ON TABLE attendance IS 'Daily attendance records. One row per employee per calendar day.';
COMMENT ON COLUMN attendance.hours_worked IS 'Auto-calculated on check-out. NULL until check-out is recorded.';

-- -----------------------------------------------------------------------------
-- TABLE: leave_requests
-- Each row is one leave application from an employee.
-- -----------------------------------------------------------------------------
CREATE TABLE leave_requests (
  id              SERIAL        PRIMARY KEY,
  uuid            UUID          NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  user_id         INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type      leave_type    NOT NULL,
  from_date       DATE          NOT NULL,
  to_date         DATE          NOT NULL,
  total_days      INT           NOT NULL,  -- business days between from_date and to_date
  reason          TEXT          NOT NULL,
  status          leave_status  NOT NULL DEFAULT 'pending',
  approver_id     INT           REFERENCES users(id) ON DELETE SET NULL,
  rejection_reason TEXT,                   -- mandatory when status = 'rejected'
  actioned_at     TIMESTAMPTZ,             -- when manager approved/rejected
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Dates must be valid
  CONSTRAINT chk_date_range      CHECK (to_date >= from_date),
  CONSTRAINT chk_total_days_pos  CHECK (total_days > 0),

  -- Rejection reason required when rejected
  CONSTRAINT chk_rejection_reason
    CHECK (
      status != 'rejected'
      OR (rejection_reason IS NOT NULL AND length(trim(rejection_reason)) >= 10)
    ),

  -- Employee cannot approve their own leave
  CONSTRAINT chk_no_self_approval CHECK (approver_id IS DISTINCT FROM user_id)
);

COMMENT ON TABLE leave_requests IS 'Leave applications submitted by employees, actioned by managers.';
COMMENT ON COLUMN leave_requests.total_days IS 'Excludes weekends. Calculated in application layer on submit.';
COMMENT ON COLUMN leave_requests.rejection_reason IS 'Mandatory (min 10 chars) when manager rejects.';

-- -----------------------------------------------------------------------------
-- TABLE: leave_balances
-- Tracks remaining leave days per employee per type per year.
-- One row per (user, leave_type, year).
-- -----------------------------------------------------------------------------
CREATE TABLE leave_balances (
  id            SERIAL      PRIMARY KEY,
  user_id       INT         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type    leave_type  NOT NULL,
  year          INT         NOT NULL,
  total_days    INT         NOT NULL DEFAULT 0,  -- entitlement for this year
  used_days     INT         NOT NULL DEFAULT 0,  -- approved leave days consumed
  pending_days  INT         NOT NULL DEFAULT 0,  -- days in pending requests
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- One balance record per user per type per year
  CONSTRAINT uq_leave_balance UNIQUE (user_id, leave_type, year),

  -- Balances cannot go negative
  CONSTRAINT chk_used_days     CHECK (used_days >= 0),
  CONSTRAINT chk_pending_days  CHECK (pending_days >= 0),
  CONSTRAINT chk_total_days    CHECK (total_days >= 0),

  -- Cannot use more than allocated
  CONSTRAINT chk_used_lte_total CHECK (used_days <= total_days)
);

COMMENT ON TABLE leave_balances IS 'Annual leave entitlement and usage per employee per leave type.';

-- Computed remaining balance view
CREATE OR REPLACE VIEW v_leave_remaining AS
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

-- -----------------------------------------------------------------------------
-- TABLE: leave_policies
-- Admin-configurable entitlements per role per leave type.
-- Used when provisioning leave_balances at year start.
-- -----------------------------------------------------------------------------
CREATE TABLE leave_policies (
  id            SERIAL      PRIMARY KEY,
  role          user_role   NOT NULL,
  leave_type    leave_type  NOT NULL,
  days_per_year INT         NOT NULL DEFAULT 0,
  effective_year INT        NOT NULL,
  created_by    INT         REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_policy UNIQUE (role, leave_type, effective_year),
  CONSTRAINT chk_days_positive CHECK (days_per_year > 0)
);

COMMENT ON TABLE leave_policies IS 'Admin-defined leave entitlements per role per type per year.';

-- -----------------------------------------------------------------------------
-- TABLE: holidays
-- Public/company holidays — excluded from leave day calculations.
-- -----------------------------------------------------------------------------
CREATE TABLE holidays (
  id          SERIAL      PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  date        DATE        NOT NULL UNIQUE,
  is_optional BOOLEAN     NOT NULL DEFAULT FALSE,  -- optional holidays (e.g. regional)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE holidays IS 'Company and public holidays excluded from business-day leave counts.';

-- -----------------------------------------------------------------------------
-- TABLE: audit_logs
-- Immutable log of all sensitive actions for compliance.
-- -----------------------------------------------------------------------------
CREATE TABLE audit_logs (
  id          BIGSERIAL   PRIMARY KEY,
  actor_id    INT         REFERENCES users(id) ON DELETE SET NULL,
  action      VARCHAR(50) NOT NULL,   -- e.g. 'LEAVE_APPROVED', 'USER_DEACTIVATED'
  entity      VARCHAR(50) NOT NULL,   -- e.g. 'leave_requests', 'users'
  entity_id   INT,
  old_value   JSONB,
  new_value   JSONB,
  ip_address  INET,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE audit_logs IS 'Immutable audit trail of all sensitive system actions.';

-- =============================================================================
-- INDEXES
-- Covering indexes on the most common query patterns.
-- =============================================================================

-- Users
CREATE INDEX idx_users_email          ON users(email);
CREATE INDEX idx_users_role           ON users(role);
CREATE INDEX idx_users_manager_id     ON users(manager_id);
CREATE INDEX idx_users_department_id  ON users(department_id);
CREATE INDEX idx_users_is_active      ON users(is_active) WHERE is_active = TRUE;

-- Attendance
CREATE INDEX idx_attendance_user_id   ON attendance(user_id);
CREATE INDEX idx_attendance_date      ON attendance(date);
CREATE INDEX idx_attendance_user_date ON attendance(user_id, date DESC);  -- most common filter
CREATE INDEX idx_attendance_status    ON attendance(status);

-- Leave requests
CREATE INDEX idx_leave_user_id        ON leave_requests(user_id);
CREATE INDEX idx_leave_status         ON leave_requests(status);
CREATE INDEX idx_leave_approver_id    ON leave_requests(approver_id);
CREATE INDEX idx_leave_dates          ON leave_requests(from_date, to_date);
CREATE INDEX idx_leave_pending        ON leave_requests(status) WHERE status = 'pending';

-- Leave balances
CREATE INDEX idx_lb_user_year         ON leave_balances(user_id, year);

-- Audit logs
CREATE INDEX idx_audit_actor          ON audit_logs(actor_id);
CREATE INDEX idx_audit_entity         ON audit_logs(entity, entity_id);
CREATE INDEX idx_audit_created        ON audit_logs(created_at DESC);

-- =============================================================================
-- FUNCTIONS & TRIGGERS
-- =============================================================================

-- Auto-update updated_at on any row change
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables with updated_at
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON attendance
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_leave_requests_updated_at
  BEFORE UPDATE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_leave_balances_updated_at
  BEFORE UPDATE ON leave_balances
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- Auto-calculate hours_worked when check_out is recorded
CREATE OR REPLACE FUNCTION fn_calc_hours_worked()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.check_out IS NOT NULL AND NEW.check_in IS NOT NULL THEN
    NEW.hours_worked = ROUND(
      EXTRACT(EPOCH FROM (NEW.check_out - NEW.check_in)) / 3600.0,
      2
    );
    -- Auto-assign status based on hours
    IF NEW.hours_worked >= 8 THEN
      NEW.status = 'present';
    ELSIF NEW.hours_worked >= 4 THEN
      NEW.status = 'half_day';
    ELSE
      NEW.status = 'present';  -- short day still counts as present if checked in
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_attendance_hours
  BEFORE INSERT OR UPDATE ON attendance
  FOR EACH ROW EXECUTE FUNCTION fn_calc_hours_worked();

-- Prevent leave overlap: reject if user already has a non-cancelled request for overlapping dates
CREATE OR REPLACE FUNCTION fn_check_leave_overlap()
RETURNS TRIGGER AS $$
DECLARE
  overlap_count INT;
BEGIN
  SELECT COUNT(*) INTO overlap_count
  FROM leave_requests
  WHERE user_id  = NEW.user_id
    AND id       != NEW.id
    AND status   NOT IN ('cancelled', 'rejected')
    AND from_date <= NEW.to_date
    AND to_date   >= NEW.from_date;

  IF overlap_count > 0 THEN
    RAISE EXCEPTION 'Leave request overlaps with an existing active request for this employee.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_leave_overlap_check
  BEFORE INSERT OR UPDATE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION fn_check_leave_overlap();

-- =============================================================================
-- USEFUL QUERIES (as comments for developer reference)
-- =============================================================================

-- Get all pending leave requests for a manager's direct reports:
-- SELECT lr.*, u.first_name, u.last_name, u.email
-- FROM leave_requests lr
-- JOIN users u ON u.id = lr.user_id
-- WHERE u.manager_id = $1 AND lr.status = 'pending'
-- ORDER BY lr.created_at ASC;

-- Get monthly attendance summary for a user:
-- SELECT date, check_in, check_out, hours_worked, status
-- FROM attendance
-- WHERE user_id = $1
--   AND date >= DATE_TRUNC('month', $2::DATE)
--   AND date <  DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'
-- ORDER BY date;

-- Get remaining leave balance for a user in current year:
-- SELECT leave_type, total_days, used_days, pending_days,
--        (total_days - used_days - pending_days) AS remaining
-- FROM leave_balances
-- WHERE user_id = $1 AND year = EXTRACT(YEAR FROM NOW());

-- Check if a date range overlaps with holidays (for business-day calculation):
-- SELECT COUNT(*) FROM holidays
-- WHERE date BETWEEN $1 AND $2 AND is_optional = FALSE;
