#!/usr/bin/env bash
# ============================================================
# deploy_sybase.sh
# Runs all CMS Sybase ASE 16 schemas and stored procedures in
# strict dependency order (inside or against an ASE container).
#
# Usage:
#   ./deploy_sybase.sh -U sa -P "your_password" [-S SERVER_NAME]
# ============================================================
set -euo pipefail

BASE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
USER_NAME="${SYBASE_USER:-sa}"
PASSWORD="${SYBASE_PASSWORD:-}"
SERVER_NAME="${DSQUERY:-}"
ISQL_BIN="${ISQL_BIN:-}"
DRY_RUN=0
SKIP_SCHEMAS=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    -U|--user) USER_NAME="$2"; shift 2 ;;
    -P|--password) PASSWORD="$2"; shift 2 ;;
    -S|--server) SERVER_NAME="$2"; shift 2 ;;
    --isql) ISQL_BIN="$2"; shift 2 ;;
    --skip-schemas) SKIP_SCHEMAS=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

if [[ $DRY_RUN -eq 0 && -z "$ISQL_BIN" ]]; then
  if command -v isql >/dev/null 2>&1; then
    ISQL_BIN="$(command -v isql)"
  elif [[ -n "${SYBASE:-}" && -n "${SYBASE_OCS:-}" && -x "$SYBASE/$SYBASE_OCS/bin/isql" ]]; then
    ISQL_BIN="$SYBASE/$SYBASE_OCS/bin/isql"
  elif [[ -x /opt/sybase/OCS-16_0/bin/isql ]]; then
    ISQL_BIN="/opt/sybase/OCS-16_0/bin/isql"
  else
    echo "ERROR: isql not found. Set --isql or run inside the Sybase container." >&2
    exit 1
  fi
fi

SCHEMA_FILES=(
  "schema/00_INIT_DATABASE.sql"
  "schema/COWAA_VEMP_SCHEMA.sql"
  "schema/USER_SCHEMA.sql"
  "schema/COMMON_SCHEMA.sql"
  "schema/CENTER_SCHEMA.sql"
  "schema/CANTEEN_SCHEMA.sql"
  "schema/ROLE_SCHEMA.sql"
  "schema/CANTEENROLE_SCHEMA.sql"
  "schema/USERROLE_SCHEMA.sql"
  "schema/CUSTOMER_SCHEMA.sql"
  "schema/ACCESSKEY_SCHEMA.sql"
  "schema/EMPLOYEES_VISITOR_SCHEMA.sql"
  "schema/HOLIDAY_SCHEMA.sql"
  "schema/KIOSK_SCHEMA.sql"
  "schema/SERVICE_SCHEMA.sql"
  "schema/MENUITEM_PRICE_SCHEMA.sql"
  "schema/MENUTEMPLATE_SCHEMA.sql"
  "schema/DAYSLOT_SCHEMA.sql"
  "schema/DAYMENU_SCHEMA.sql"
  "schema/BOOKING_SCHEMA.sql"
  "schema/WALLET_SCHEMA.sql"
  "schema/OFFICIAL_REQUEST.sql"
)

PROCEDURE_FILES=(
  "procedures/common/write/AUTO_NUMBER_PROCEDURES.sql"
  "procedures/common/write/STATUS_PROCEDURES.sql"
  "procedures/common/write/CUSTOMER_TYPE_PROCEDURES.sql"
  "procedures/common/read/COMMON_READ_PROCEDURES.sql"
  "procedures/identity/write/ROLE_PROCEDURES.sql"
  "procedures/identity/write/USER_PROCEDURES.sql"
  "procedures/identity/write/CUSTOMER_PROCEDURES.sql"
  "procedures/identity/write/EMPLOYEE_PROCEDURES.sql"
  "procedures/identity/write/VISITOR_PROCEDURES.sql"
  "procedures/identity/write/ACCESS_KEY_PROCEDURES.sql"
  "procedures/identity/read/IDENTITY_READ_PROCEDURES.sql"
  "procedures/canteen/write/CENTER_PROCEDURES.sql"
  "procedures/canteen/write/CANTEEN_PROCEDURES.sql"
  "procedures/canteen/write/SERVICE_PROCEDURES.sql"
  "procedures/canteen/write/HOLIDAY_PROCEDURES.sql"
  "procedures/canteen/read/CANTEEN_READ_PROCEDURES.sql"
  "procedures/menuitem/write/MENUITEM_WRITE_PROCEDURES.sql"
  "procedures/menuitem/read/MENUITEM_READ_PROCEDURES.sql"
  "procedures/menutemplate/write/MENUTEMPLATE_WRITE_PROCEDURES.sql"
  "procedures/menutemplate/read/MENUTEMPLATE_READ_PROCEDURES.sql"
  "procedures/dayslot/write/DAYSLOT_WRITE_PROCEDURES.sql"
  "procedures/dayslot/read/DAYSLOT_READ_PROCEDURES.sql"
  "procedures/daymenu/write/DAYMENU_EDIT_PROCEDURES.sql"
  "procedures/daymenu/write/DAYMENU_WORKFLOW_PROCEDURES.sql"
  "procedures/daymenu/write/DAYMENU_TEMPLATE_PROCEDURES.sql"
  "procedures/daymenu/read/DAYMENU_READ_PROCEDURES.sql"
  "procedures/kiosk/write/KIOSK_WRITE_PROCEDURES.sql"
  "procedures/kiosk/read/KIOSK_READ_PROCEDURES.sql"
  "procedures/wallet/write/WALLET_WRITE_PROCEDURES.sql"
  "procedures/wallet/read/WALLET_READ_PROCEDURES.sql"
  "procedures/booking/write/BOOKING_CREATE_PROCEDURES.sql"
  "procedures/booking/write/BOOKING_ITEM_PROCEDURES.sql"
  "procedures/booking/write/BOOKING_ADMIN_PROCEDURES.sql"
  "procedures/booking/write/BOOKING_SERVICE_PROCEDURES.sql"
  "procedures/booking/read/BOOKING_READ_PROCEDURES.sql"
  "procedures/officialrequest/write/OFFICIAL_WRITE_PROCEDURES.sql"
  "procedures/officialrequest/read/OFFICIAL_READ_PROCEDURES.sql"
  "procedures/reporting/write/REPORTING_WRITE_PROCEDURES.sql"
  "procedures/reporting/read/REPORTING_READ_PROCEDURES.sql"
  "procedures/charts/read/BOOKING_CHARTS_READ.sql"
  "procedures/charts/read/MENU_SERVICE_CHARTS_READ.sql"
  "procedures/charts/read/FINANCE_CUSTOMER_CHARTS_READ.sql"
  "procedures/charts/read/OPERATIONS_CHARTS_READ.sql"
)

run_sql() {
  local rel="$1"
  local full="$BASE_DIR/$rel"
  if [[ ! -f "$full" ]]; then
    echo "ERROR: Missing file $full" >&2
    exit 1
  fi
  if [[ $DRY_RUN -eq 1 ]]; then
    echo "[DRY-RUN] $rel"
    return 0
  fi

  local -a args=(-U "$USER_NAME" -P "$PASSWORD" -w 1000)
  if [[ -n "$SERVER_NAME" ]]; then
    args+=(-S "$SERVER_NAME")
  fi

  echo -n "Running $rel ... "
  local out
  out="$(tr -d '\r' < "$full" | "$ISQL_BIN" "${args[@]}" 2>&1)"
  if echo "$out" | grep -Eq 'Msg [0-9]+, Level (1[1-9]|2[0-5])|CT-LIBRARY error|Open Client Message'; then
    echo "FAILED"
    echo "$out" >&2
    exit 1
  fi
  echo "OK"
  if [[ "$rel" == "schema/check_counts.sql" ]]; then
    echo "$out"
  fi
}

if [[ $SKIP_SCHEMAS -eq 0 ]]; then
  echo "=== PHASE 1: SCHEMAS (${#SCHEMA_FILES[@]} files) ==="
  for f in "${SCHEMA_FILES[@]}"; do
    run_sql "$f"
  done
else
  echo "=== PHASE 1: SCHEMAS (skipped via --skip-schemas) ==="
fi

echo "=== PHASE 2: STORED PROCEDURES (${#PROCEDURE_FILES[@]} files) ==="
for f in "${PROCEDURE_FILES[@]}"; do
  run_sql "$f"
done

echo "=== PHASE 3: VERIFICATION ==="
run_sql "schema/check_counts.sql"

if [[ $DRY_RUN -eq 0 ]]; then
  local_args=(-U "$USER_NAME" -P "$PASSWORD" -w 1000)
  if [[ -n "$SERVER_NAME" ]]; then
    local_args+=(-S "$SERVER_NAME")
  fi
  printf "USE cowaa\nGO\nSELECT COUNT(*) AS proc_count FROM sysobjects WHERE type = 'P'\nGO\n" | "$ISQL_BIN" "${local_args[@]}"
fi

echo "Deployment completed successfully."
