#!/usr/bin/env bash
# =============================================================================
# ELAP — Database Setup Script
# Runs all migrations in order, then seeds sample data.
#
# Usage:
#   chmod +x scripts/setup_db.sh
#   ./scripts/setup_db.sh                    # uses .env in project root
#   DATABASE_URL=postgres://... ./scripts/setup_db.sh
# =============================================================================

set -euo pipefail

# ── Load .env if present ────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$DB_DIR/../.env"

if [[ -f "$ENV_FILE" ]]; then
  echo "📄  Loading environment from $ENV_FILE"
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

# ── Validate DATABASE_URL ────────────────────────────────────────────────────
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo ""
  echo "❌  Error: DATABASE_URL is not set."
  echo ""
  echo "    Set it in your .env file or export it before running:"
  echo "    export DATABASE_URL=postgresql://user:password@host:5432/elap_db"
  echo ""
  exit 1
fi

echo ""
echo "🗄️   ELAP Database Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔗  Connecting to: ${DATABASE_URL//:*@/:***@}"   # mask password in logs
echo ""

# ── Helper: run a SQL file ───────────────────────────────────────────────────
run_sql() {
  local file="$1"
  local label="$2"
  echo -n "  ▶  $label ... "
  if psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$file" --quiet 2>&1; then
    echo "✅"
  else
    echo "❌  FAILED"
    echo ""
    echo "    Error running: $file"
    echo "    Fix the error above and re-run this script."
    exit 1
  fi
}

# ── Run migrations ───────────────────────────────────────────────────────────
echo "📦  Running migrations..."
run_sql "$DB_DIR/migrations/001_create_departments_users.sql"  "Migration 001 — departments & users"
run_sql "$DB_DIR/migrations/002_create_attendance.sql"          "Migration 002 — attendance"
run_sql "$DB_DIR/migrations/003_create_leave_tables.sql"        "Migration 003 — leave requests & balances"
run_sql "$DB_DIR/migrations/004_policies_holidays_audit.sql"    "Migration 004 — policies, holidays & audit"

echo ""
echo "🌱  Seeding sample data..."
run_sql "$DB_DIR/seeds/seed_data.sql" "Seed — departments, users, leaves, attendance"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅  Database setup complete!"
echo ""
echo "📋  Test credentials:"
echo "    Admin   : admin@elap.dev       / Admin@1234"
echo "    Manager : manager.eng@elap.dev / Manager@1234"
echo "    Employee: sneha.patel@elap.dev / Employee@1234"
echo ""
echo "🔍  Verify with:"
echo "    psql \$DATABASE_URL -c \"SELECT role, COUNT(*) FROM users GROUP BY role;\""
echo "    psql \$DATABASE_URL -c \"SELECT * FROM v_leave_remaining WHERE year = 2026;\""
echo ""
