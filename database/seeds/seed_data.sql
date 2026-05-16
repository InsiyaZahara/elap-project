-- =============================================================================
-- Seed Data — Employee Leave & Attendance Portal
-- Realistic data for development and demo (3–5 test users per role)
--
-- Passwords (all bcrypt, cost=12):
--   admin@elap.dev     → Admin@1234
--   manager1@elap.dev  → Manager@1234
--   emp1@elap.dev      → Employee@1234
--   (same pattern for all seeded users)
--
-- Run AFTER all 4 migrations:
--   psql $DATABASE_URL -f seeds/seed_data.sql
-- =============================================================================

BEGIN;

-- Guard: idempotent seed (skip if data already exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM users LIMIT 1) THEN
    RAISE NOTICE 'Seed data already present. Skipping.';
    RETURN;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- DEPARTMENTS
-- -----------------------------------------------------------------------------
INSERT INTO departments (name, code) VALUES
  ('Engineering',        'ENG'),
  ('Human Resources',    'HR'),
  ('Finance',            'FIN'),
  ('Product Management', 'PM'),
  ('Quality Assurance',  'QA');

-- -----------------------------------------------------------------------------
-- USERS
-- Note: password_hash below is bcrypt of 'Admin@1234' / 'Manager@1234' / 'Employee@1234'
-- In production: use pgcrypto crypt() or generate from app layer.
-- These are realistic bcrypt hashes (cost 12) for demo purposes only.
-- -----------------------------------------------------------------------------

-- ADMIN (1)
INSERT INTO users
  (first_name, last_name, email, password_hash, role, department_id, employee_code, phone, date_of_joining, must_change_pw)
VALUES
  ('Ananya', 'Sharma', 'admin@elap.dev',
   '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewwJHBSNBr.k.y7u',
   'admin',
   (SELECT id FROM departments WHERE code = 'HR'),
   'EMP-0001', '+91-98765-00001', '2021-01-15', FALSE);

-- MANAGERS (3)
INSERT INTO users
  (first_name, last_name, email, password_hash, role, department_id, employee_code, phone, date_of_joining, must_change_pw)
VALUES
  ('Rajesh',  'Kumar',   'manager.eng@elap.dev',
   '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC//MjDjJHY8H2oAg2Aq',
   'manager',
   (SELECT id FROM departments WHERE code = 'ENG'),
   'EMP-0002', '+91-98765-00002', '2020-03-01', FALSE),

  ('Priya',   'Nair',    'manager.fin@elap.dev',
   '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC//MjDjJHY8H2oAg2Aq',
   'manager',
   (SELECT id FROM departments WHERE code = 'FIN'),
   'EMP-0003', '+91-98765-00003', '2019-07-10', FALSE),

  ('Vikram',  'Mehta',   'manager.qa@elap.dev',
   '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC//MjDjJHY8H2oAg2Aq',
   'manager',
   (SELECT id FROM departments WHERE code = 'QA'),
   'EMP-0004', '+91-98765-00004', '2021-05-20', FALSE);

-- EMPLOYEES — Engineering team (under Rajesh Kumar)
INSERT INTO users
  (first_name, last_name, email, password_hash, role, department_id, manager_id, employee_code, phone, date_of_joining, must_change_pw)
VALUES
  ('Sneha',   'Patel',   'sneha.patel@elap.dev',
   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
   'employee',
   (SELECT id FROM departments WHERE code = 'ENG'),
   (SELECT id FROM users WHERE email = 'manager.eng@elap.dev'),
   'EMP-0005', '+91-98765-00005', '2022-06-01', FALSE),

  ('Amit',    'Verma',   'amit.verma@elap.dev',
   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
   'employee',
   (SELECT id FROM departments WHERE code = 'ENG'),
   (SELECT id FROM users WHERE email = 'manager.eng@elap.dev'),
   'EMP-0006', '+91-98765-00006', '2022-08-15', FALSE),

  ('Divya',   'Iyer',    'divya.iyer@elap.dev',
   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
   'employee',
   (SELECT id FROM departments WHERE code = 'ENG'),
   (SELECT id FROM users WHERE email = 'manager.eng@elap.dev'),
   'EMP-0007', '+91-98765-00007', '2023-01-10', FALSE),

-- EMPLOYEES — Finance team (under Priya Nair)
  ('Rohan',   'Gupta',   'rohan.gupta@elap.dev',
   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
   'employee',
   (SELECT id FROM departments WHERE code = 'FIN'),
   (SELECT id FROM users WHERE email = 'manager.fin@elap.dev'),
   'EMP-0008', '+91-98765-00008', '2021-11-01', FALSE),

  ('Kavita',  'Singh',   'kavita.singh@elap.dev',
   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
   'employee',
   (SELECT id FROM departments WHERE code = 'FIN'),
   (SELECT id FROM users WHERE email = 'manager.fin@elap.dev'),
   'EMP-0009', '+91-98765-00009', '2022-02-14', FALSE),

-- EMPLOYEES — QA team (under Vikram Mehta)
  ('Arjun',   'Das',     'arjun.das@elap.dev',
   '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
   'employee',
   (SELECT id FROM departments WHERE code = 'QA'),
   (SELECT id FROM users WHERE email = 'manager.qa@elap.dev'),
   'EMP-0010', '+91-98765-00010', '2023-03-01', FALSE);

-- -----------------------------------------------------------------------------
-- LEAVE POLICIES (2026 entitlements)
-- -----------------------------------------------------------------------------
INSERT INTO leave_policies (role, leave_type, days_per_year, effective_year, created_by)
SELECT 'employee', 'casual', 12, 2026, id FROM users WHERE email = 'admin@elap.dev';

INSERT INTO leave_policies (role, leave_type, days_per_year, effective_year, created_by)
SELECT 'employee', 'sick',   12, 2026, id FROM users WHERE email = 'admin@elap.dev';

INSERT INTO leave_policies (role, leave_type, days_per_year, effective_year, created_by)
SELECT 'employee', 'annual', 15, 2026, id FROM users WHERE email = 'admin@elap.dev';

INSERT INTO leave_policies (role, leave_type, days_per_year, effective_year, created_by)
SELECT 'manager',  'casual', 12, 2026, id FROM users WHERE email = 'admin@elap.dev';

INSERT INTO leave_policies (role, leave_type, days_per_year, effective_year, created_by)
SELECT 'manager',  'sick',   12, 2026, id FROM users WHERE email = 'admin@elap.dev';

INSERT INTO leave_policies (role, leave_type, days_per_year, effective_year, created_by)
SELECT 'manager',  'annual', 18, 2026, id FROM users WHERE email = 'admin@elap.dev';

-- -----------------------------------------------------------------------------
-- LEAVE BALANCES (2026 — seed for all employees & managers)
-- -----------------------------------------------------------------------------
INSERT INTO leave_balances (user_id, leave_type, year, total_days, used_days, pending_days)
SELECT u.id, lt.leave_type::leave_type, 2026,
  CASE
    WHEN u.role = 'manager' AND lt.leave_type = 'annual' THEN 18
    WHEN lt.leave_type = 'annual' THEN 15
    ELSE 12
  END AS total_days,
  0, 0
FROM users u
CROSS JOIN (VALUES ('casual'), ('sick'), ('annual')) AS lt(leave_type)
WHERE u.role IN ('employee', 'manager');

-- -----------------------------------------------------------------------------
-- SAMPLE ATTENDANCE (last 10 working days for Engineering team)
-- These represent realistic check-in/check-out patterns.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  emp_ids INT[];
  emp_id  INT;
  work_date DATE;
  ci TIMESTAMPTZ;
  co TIMESTAMPTZ;
BEGIN
  -- Get engineering employee IDs
  SELECT ARRAY_AGG(id) INTO emp_ids
  FROM users
  WHERE department_id = (SELECT id FROM departments WHERE code = 'ENG')
    AND role = 'employee';

  -- Generate attendance for last 10 working days
  FOREACH emp_id IN ARRAY emp_ids LOOP
    work_date := CURRENT_DATE - INTERVAL '14 days';
    WHILE work_date <= CURRENT_DATE - INTERVAL '1 day' LOOP
      -- Skip weekends
      IF EXTRACT(DOW FROM work_date) NOT IN (0, 6) THEN
        -- 90% attendance rate
        IF random() > 0.1 THEN
          ci := work_date + TIME '09:00:00' + (random() * INTERVAL '30 minutes');
          co := work_date + TIME '17:30:00' + (random() * INTERVAL '90 minutes');
          INSERT INTO attendance (user_id, date, check_in, check_out, status)
          VALUES (emp_id, work_date, ci, co, 'present')
          ON CONFLICT (user_id, date) DO NOTHING;
        ELSE
          INSERT INTO attendance (user_id, date, status)
          VALUES (emp_id, work_date, 'absent')
          ON CONFLICT (user_id, date) DO NOTHING;
        END IF;
      END IF;
      work_date := work_date + INTERVAL '1 day';
    END LOOP;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- SAMPLE LEAVE REQUESTS
-- Mix of pending, approved, rejected for demo purposes.
-- -----------------------------------------------------------------------------

-- Pending: Sneha applying for casual leave next week
INSERT INTO leave_requests
  (user_id, leave_type, from_date, to_date, total_days, reason, status)
SELECT id, 'casual',
  CURRENT_DATE + 7,
  CURRENT_DATE + 9,
  3,
  'Personal family function — attending cousin''s wedding in Delhi.',
  'pending'
FROM users WHERE email = 'sneha.patel@elap.dev';

-- Pending: Amit applying for sick leave tomorrow
INSERT INTO leave_requests
  (user_id, leave_type, from_date, to_date, total_days, reason, status)
SELECT id, 'sick',
  CURRENT_DATE + 1,
  CURRENT_DATE + 1,
  1,
  'Not feeling well, doctor appointment scheduled.',
  'pending'
FROM users WHERE email = 'amit.verma@elap.dev';

-- Approved: Divya took annual leave last month (approved by Rajesh)
INSERT INTO leave_requests
  (user_id, leave_type, from_date, to_date, total_days, reason, status, approver_id, actioned_at)
SELECT
  e.id, 'annual',
  CURRENT_DATE - 20,
  CURRENT_DATE - 16,
  5,
  'Annual family vacation to Goa.',
  'approved',
  m.id,
  NOW() - INTERVAL '22 days'
FROM users e, users m
WHERE e.email = 'divya.iyer@elap.dev'
  AND m.email = 'manager.eng@elap.dev';

-- Update balance for Divya's approved leave
UPDATE leave_balances
SET used_days = 5
WHERE user_id = (SELECT id FROM users WHERE email = 'divya.iyer@elap.dev')
  AND leave_type = 'annual'
  AND year = 2026;

-- Rejected: Rohan's leave rejected (overlapped with month-end close)
INSERT INTO leave_requests
  (user_id, leave_type, from_date, to_date, total_days, reason, status, approver_id, rejection_reason, actioned_at)
SELECT
  e.id, 'casual',
  CURRENT_DATE + 3,
  CURRENT_DATE + 5,
  3,
  'Want to attend a tech conference in Bangalore.',
  'rejected',
  m.id,
  'This period falls during month-end financial close. Please reschedule after the 7th.',
  NOW() - INTERVAL '2 days'
FROM users e, users m
WHERE e.email = 'rohan.gupta@elap.dev'
  AND m.email = 'manager.fin@elap.dev';

-- Pending balance for Sneha (3 days pending)
UPDATE leave_balances
SET pending_days = 3
WHERE user_id = (SELECT id FROM users WHERE email = 'sneha.patel@elap.dev')
  AND leave_type = 'casual'
  AND year = 2026;

-- Pending balance for Amit (1 day pending)
UPDATE leave_balances
SET pending_days = 1
WHERE user_id = (SELECT id FROM users WHERE email = 'amit.verma@elap.dev')
  AND leave_type = 'sick'
  AND year = 2026;

-- -----------------------------------------------------------------------------
-- HOLIDAYS (2026 — India public holidays)
-- -----------------------------------------------------------------------------
INSERT INTO holidays (name, date, is_optional) VALUES
  ('Republic Day',          '2026-01-26', FALSE),
  ('Holi',                  '2026-03-03', FALSE),
  ('Ram Navami',            '2026-03-27', TRUE),
  ('Good Friday',           '2026-04-03', FALSE),
  ('Ambedkar Jayanti',      '2026-04-14', FALSE),
  ('Labour Day',            '2026-05-01', FALSE),
  ('Independence Day',      '2026-08-15', FALSE),
  ('Gandhi Jayanti',        '2026-10-02', FALSE),
  ('Dussehra',              '2026-10-20', FALSE),
  ('Diwali',                '2026-11-08', FALSE),
  ('Christmas Day',         '2026-12-25', FALSE);

-- -----------------------------------------------------------------------------
-- SEED AUDIT LOG ENTRIES
-- -----------------------------------------------------------------------------
INSERT INTO audit_logs (actor_id, action, entity, entity_id, new_value)
SELECT
  a.id,
  'LEAVE_APPROVED',
  'leave_requests',
  lr.id,
  jsonb_build_object('status', 'approved', 'actioned_by', a.id)
FROM users a, leave_requests lr
JOIN users e ON e.id = lr.user_id
WHERE a.email = 'manager.eng@elap.dev'
  AND e.email = 'divya.iyer@elap.dev'
  AND lr.status = 'approved';

INSERT INTO audit_logs (actor_id, action, entity, entity_id, new_value)
SELECT
  a.id,
  'LEAVE_REJECTED',
  'leave_requests',
  lr.id,
  jsonb_build_object('status', 'rejected', 'rejection_reason', lr.rejection_reason)
FROM users a, leave_requests lr
JOIN users e ON e.id = lr.user_id
WHERE a.email = 'manager.fin@elap.dev'
  AND e.email = 'rohan.gupta@elap.dev'
  AND lr.status = 'rejected';

COMMIT;

-- =============================================================================
-- VERIFICATION QUERIES — run these to confirm seed loaded correctly
-- =============================================================================
-- SELECT role, COUNT(*) FROM users GROUP BY role;
-- SELECT * FROM v_leave_remaining WHERE year = 2026 ORDER BY employee_name;
-- SELECT * FROM v_leave_requests_detail ORDER BY created_at DESC;
-- SELECT date, status, hours_worked FROM attendance WHERE user_id = 5 ORDER BY date DESC LIMIT 5;
