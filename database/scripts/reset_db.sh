#!/usr/bin/env bash
# =============================================================================
# ELAP — Database Reset Script (DEVELOPMENT ONLY)
# Drops all ELAP tables, enums, views, and functions, then re-runs setup.
#
# ⚠️  WARNING: This DESTROYS all data. Never run in production.
#
# Usage:
#   chmod +x scripts/reset_db.sh
#   ./scripts/reset_db.sh
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$DB_DIR/../.env"

if [[ -f "$ENV_FILE" ]]; then
  set -a; source "$ENV_FILE"; set +a
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "❌  DATABASE_URL not set." && exit 1
fi

# Safety guard — refuse to run against a URL that looks like production
if echo "$DATABASE_URL" | grep -qiE '(prod|production|live)'; then
  echo "❌  DATABASE_URL appears to point to a production database."
  echo "    Aborting reset to prevent accidental data loss."
  exit 1
fi

echo ""
echo "⚠️   ELAP Database Reset (DEV ONLY)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔗  Target: ${DATABASE_URL//:*@/:***@}"
echo ""
read -r -p "    Are you sure? This drops ALL ELAP data. [y/N] " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
  echo "    Aborted."
  exit 0
fi

echo ""
echo "🗑️   Dropping all objects..."

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --quiet << 'SQL'
  -- Drop views
  DROP VIEW IF EXISTS v_leave_requests_detail CASCADE;
  DROP VIEW IF EXISTS v_team_attendance      CASCADE;
  DROP VIEW IF EXISTS v_leave_remaining      CASCADE;
  DROP VIEW IF EXISTS v_user_names           CASCADE;

  -- Drop tables (order respects FK dependencies)
  DROP TABLE IF EXISTS audit_logs       CASCADE;
  DROP TABLE IF EXISTS holidays         CASCADE;
  DROP TABLE IF EXISTS leave_policies   CASCADE;
  DROP TABLE IF EXISTS leave_balances   CASCADE;
  DROP TABLE IF EXISTS leave_requests   CASCADE;
  DROP TABLE IF EXISTS attendance       CASCADE;
  DROP TABLE IF EXISTS users            CASCADE;
  DROP TABLE IF EXISTS departments      CASCADE;
  DROP TABLE IF EXISTS schema_migrations CASCADE;

  -- Drop functions
  DROP FUNCTION IF EXISTS fn_set_updated_at()      CASCADE;
  DROP FUNCTION IF EXISTS fn_calc_hours_worked()   CASCADE;
  DROP FUNCTION IF EXISTS fn_check_leave_overlap() CASCADE;
  DROP FUNCTION IF EXISTS fn_audit_immutable()     CASCADE;

  -- Drop enums
  DROP TYPE IF EXISTS user_role         CASCADE;
  DROP TYPE IF EXISTS attendance_status CASCADE;
  DROP TYPE IF EXISTS leave_type        CASCADE;
  DROP TYPE IF EXISTS leave_status      CASCADE;
SQL

echo "  ✅  All objects dropped."
echo ""

# Re-run setup
"$SCRIPT_DIR/setup_db.sh"
