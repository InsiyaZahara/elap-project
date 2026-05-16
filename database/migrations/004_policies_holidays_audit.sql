-- =============================================================================
-- Migration 004: Leave policies, holidays, and audit logs
-- Depends on: 003_create_leave_tables.sql
-- =============================================================================

BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '004') THEN
    RAISE NOTICE 'Migration 004 already applied. Skipping.';
    RETURN;
  END IF;
END $$;

-- LEAVE POLICIES
CREATE TABLE leave_policies (
  id             SERIAL      PRIMARY KEY,
  role           user_role   NOT NULL,
  leave_type     leave_type  NOT NULL,
  days_per_year  INT         NOT NULL DEFAULT 0,
  effective_year INT         NOT NULL,
  created_by     INT         REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_policy         UNIQUE (role, leave_type, effective_year),
  CONSTRAINT chk_days_positive CHECK (days_per_year > 0)
);

COMMENT ON TABLE leave_policies IS
  'Admin-defined leave entitlements per role per type per year. '
  'Used to seed leave_balances at year start.';

-- HOLIDAYS
CREATE TABLE holidays (
  id          SERIAL       PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  date        DATE         NOT NULL UNIQUE,
  is_optional BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE holidays IS
  'Public and company holidays excluded from business-day leave calculations.';

-- AUDIT LOGS (append-only — no UPDATE/DELETE triggers)
CREATE TABLE audit_logs (
  id          BIGSERIAL   PRIMARY KEY,
  actor_id    INT         REFERENCES users(id) ON DELETE SET NULL,
  action      VARCHAR(50) NOT NULL,   -- e.g. LEAVE_APPROVED, USER_DEACTIVATED
  entity      VARCHAR(50) NOT NULL,   -- e.g. leave_requests, users
  entity_id   INT,
  old_value   JSONB,
  new_value   JSONB,
  ip_address  INET,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_actor   ON audit_logs(actor_id);
CREATE INDEX idx_audit_entity  ON audit_logs(entity, entity_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- Prevent modification of audit records
CREATE OR REPLACE FUNCTION fn_audit_immutable()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit log records are immutable.' USING ERRCODE = 'P0002';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_no_update
  BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION fn_audit_immutable();

CREATE TRIGGER trg_audit_no_delete
  BEFORE DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION fn_audit_immutable();

-- COMPREHENSIVE TEAM ATTENDANCE VIEW (used by manager dashboard)
CREATE VIEW v_team_attendance AS
  SELECT
    a.id,
    a.date,
    a.check_in,
    a.check_out,
    a.hours_worked,
    a.status,
    u.id           AS user_id,
    u.uuid         AS user_uuid,
    u.first_name || ' ' || u.last_name AS employee_name,
    u.employee_code,
    d.name         AS department_name,
    u.manager_id
  FROM attendance a
  JOIN users u ON u.id = a.user_id
  LEFT JOIN departments d ON d.id = u.department_id;

-- LEAVE REQUESTS DETAIL VIEW (used by manager approval screen)
CREATE VIEW v_leave_requests_detail AS
  SELECT
    lr.id,
    lr.uuid,
    lr.leave_type,
    lr.from_date,
    lr.to_date,
    lr.total_days,
    lr.reason,
    lr.status,
    lr.rejection_reason,
    lr.actioned_at,
    lr.created_at,
    e.id           AS employee_id,
    e.uuid         AS employee_uuid,
    e.first_name || ' ' || e.last_name AS employee_name,
    e.employee_code,
    e.manager_id,
    d.name         AS department_name,
    m.first_name || ' ' || m.last_name AS approver_name
  FROM leave_requests lr
  JOIN users e ON e.id = lr.user_id
  LEFT JOIN departments d ON d.id = e.department_id
  LEFT JOIN users m ON m.id = lr.approver_id;

INSERT INTO schema_migrations (version) VALUES ('004');

COMMIT;
