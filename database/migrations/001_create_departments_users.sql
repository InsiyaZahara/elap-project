-- =============================================================================
-- Migration 001: Create departments and users tables
-- Run: psql $DATABASE_URL -f 001_create_departments_users.sql
-- =============================================================================

BEGIN;

-- Track applied migrations
CREATE TABLE IF NOT EXISTS schema_migrations (
  version     VARCHAR(50) PRIMARY KEY,
  applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Guard: skip if already applied
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '001') THEN
    RAISE NOTICE 'Migration 001 already applied. Skipping.';
    RETURN;
  END IF;
END $$;

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ENUMS
CREATE TYPE user_role AS ENUM ('employee', 'manager', 'admin');

-- DEPARTMENTS
CREATE TABLE departments (
  id          SERIAL        PRIMARY KEY,
  name        VARCHAR(100)  NOT NULL UNIQUE,
  code        VARCHAR(10)   NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- USERS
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
  employee_code     VARCHAR(20)     UNIQUE,
  phone             VARCHAR(20),
  date_of_joining   DATE,
  is_active         BOOLEAN         NOT NULL DEFAULT TRUE,
  must_change_pw    BOOLEAN         NOT NULL DEFAULT TRUE,
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_self_manage CHECK (manager_id IS DISTINCT FROM id)
);

-- INDEXES
CREATE INDEX idx_users_email         ON users(email);
CREATE INDEX idx_users_role          ON users(role);
CREATE INDEX idx_users_manager_id    ON users(manager_id);
CREATE INDEX idx_users_department_id ON users(department_id);
CREATE INDEX idx_users_is_active     ON users(is_active) WHERE is_active = TRUE;

-- AUTO-UPDATED_AT FUNCTION
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- USER NAMES VIEW
CREATE VIEW v_user_names AS
  SELECT id, uuid, first_name || ' ' || last_name AS full_name, email, role, is_active
  FROM users;

INSERT INTO schema_migrations (version) VALUES ('001');

COMMIT;
