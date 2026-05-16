# ELAP — Database Layer (Phase 2)

PostgreSQL 15 schema for the **Employee Leave & Attendance Portal**.

---

## Folder Structure

```
database/
├── schema.sql                          # Complete schema (all-in-one reference)
├── er_diagram.dbml                     # Paste at dbdiagram.io to render ER diagram
├── migrations/
│   ├── 001_create_departments_users.sql
│   ├── 002_create_attendance.sql
│   ├── 003_create_leave_tables.sql
│   └── 004_policies_holidays_audit.sql
├── seeds/
│   └── seed_data.sql                   # Sample data for dev / demo
└── scripts/
    ├── setup_db.sh                     # Run all migrations + seed
    └── reset_db.sh                     # Drop everything & re-setup (DEV ONLY)
```

---

## Quick Start

### 1. Create a PostgreSQL database

**Local (psql):**
```bash
createdb elap_db
export DATABASE_URL=postgresql://postgres:password@localhost:5432/elap_db
```

**Neon.tech (recommended for cloud):**
1. Sign up at https://neon.tech (free tier)
2. Create a new project → copy the connection string
3. `export DATABASE_URL=<your-neon-connection-string>`

### 2. Run setup

```bash
chmod +x database/scripts/setup_db.sh
./database/scripts/setup_db.sh
```

This runs all 4 migrations in order, then seeds demo data.

### 3. Verify

```bash
psql $DATABASE_URL -c "SELECT role, COUNT(*) FROM users GROUP BY role;"
psql $DATABASE_URL -c "SELECT * FROM v_leave_remaining WHERE year = 2026;"
```

---

## Test Credentials (after seeding)

| Role     | Email                    | Password       |
|----------|--------------------------|----------------|
| Admin    | admin@elap.dev           | Admin@1234     |
| Manager  | manager.eng@elap.dev     | Manager@1234   |
| Manager  | manager.fin@elap.dev     | Manager@1234   |
| Manager  | manager.qa@elap.dev      | Manager@1234   |
| Employee | sneha.patel@elap.dev     | Employee@1234  |
| Employee | amit.verma@elap.dev      | Employee@1234  |
| Employee | divya.iyer@elap.dev      | Employee@1234  |
| Employee | rohan.gupta@elap.dev     | Employee@1234  |
| Employee | kavita.singh@elap.dev    | Employee@1234  |
| Employee | arjun.das@elap.dev       | Employee@1234  |

---

## Tables Overview

| Table             | Purpose                                            |
|-------------------|----------------------------------------------------|
| `departments`     | Org departments (ENG, HR, FIN, PM, QA)            |
| `users`           | All users — employees, managers, admins            |
| `attendance`      | Daily check-in/out — one row per user per day      |
| `leave_requests`  | Leave applications with approval workflow          |
| `leave_balances`  | Annual leave entitlement & usage per user          |
| `leave_policies`  | Admin-configured entitlements per role/year        |
| `holidays`        | Public holidays excluded from business-day counts  |
| `audit_logs`      | Immutable log of all sensitive actions             |
| `schema_migrations` | Tracks which migrations have been applied        |

---

## Views

| View                      | Used by                             |
|---------------------------|-------------------------------------|
| `v_user_names`            | Quick name lookup across the app    |
| `v_leave_remaining`       | Employee leave balance widget       |
| `v_team_attendance`       | Manager team attendance dashboard   |
| `v_leave_requests_detail` | Manager approval screen             |

---

## Key Constraints & Business Rules

- **One attendance record per user per day** — enforced by `UNIQUE(user_id, date)`
- **Leave overlap blocked** — `fn_check_leave_overlap()` trigger rejects overlapping requests
- **Hours auto-computed** — `fn_calc_hours_worked()` trigger calculates `hours_worked` on check-out
- **Rejection reason mandatory** — DB constraint requires ≥ 10 chars when status = `rejected`
- **Self-approval blocked** — `approver_id` cannot equal `user_id`
- **Audit logs immutable** — UPDATE and DELETE on `audit_logs` raise an exception
- **`updated_at` auto-maintained** — trigger on every mutable table

---

## Reset (Development Only)

```bash
./database/scripts/reset_db.sh
```

⚠️ Drops all tables and re-runs setup. Never run in production.

---

## ER Diagram

Paste `er_diagram.dbml` at **https://dbdiagram.io/d** to render the full entity-relationship diagram with all foreign key relationships visualized.
