#!/usr/bin/env bash
# ==============================================================================
# ISRO CMS — Bare-Metal / Native VM Deployment Script for Rocky Linux 8/9 & RHEL
# Deploys: Native Node.js 20 Backend + Native Nginx + MySQL 8 (NO DOCKER)
# ==============================================================================

set -euo pipefail

# Text formatting
BOLD="\033[1m"
GREEN="\033[0;32m"
YELLOW="\033[0;33m"
RED="\033[0;31m"
BLUE="\033[0;34m"
NC="\033[0m"

log_info()    { echo -e "${BLUE}${BOLD}[INFO]${NC}  $1"; }
log_success() { echo -e "${GREEN}${BOLD}[OK]${NC}    $1"; }
log_warn()    { echo -e "${YELLOW}${BOLD}[WARN]${NC}  $1"; }
log_error()   { echo -e "${RED}${BOLD}[ERROR]${NC} $1"; }

# Require root/sudo privilege
if [ "$EUID" -ne 0 ]; then
    log_error "This script must be run as root or with sudo:"
    echo "  sudo ./deploy-rocky.sh"
    exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ==============================================================================
# Operational Subcommands: status, logs, stop, restart, backup
# ==============================================================================
ACTION="${1:-deploy}"

case "$ACTION" in
    status)
        echo -e "${BOLD}--- CMS Backend Service Status ---${NC}"
        systemctl status cms-backend --no-pager || true
        echo -e "\n${BOLD}--- Nginx Reverse Proxy Status ---${NC}"
        systemctl status nginx --no-pager || true
        echo -e "\n${BOLD}--- MySQL Database Status ---${NC}"
        systemctl status mysqld --no-pager || true
        echo -e "\n${BOLD}--- Health Check Endpoint ---${NC}"
        curl -s -i http://127.0.0.1/health || true
        echo ""
        exit 0
        ;;
    logs)
        log_info "Streaming CMS backend logs from journalctl (Ctrl+C to exit)..."
        journalctl -u cms-backend -f
        exit 0
        ;;
    stop|down)
        log_warn "Stopping CMS backend service..."
        systemctl stop cms-backend
        log_success "cms-backend service stopped."
        exit 0
        ;;
    restart)
        log_info "Restarting CMS backend and Nginx..."
        systemctl restart cms-backend
        systemctl reload nginx 2>/dev/null || systemctl restart nginx
        log_success "CMS services restarted."
        exit 0
        ;;
    backup)
        BACKUP_DIR="/opt/cms/backups"
        mkdir -p "$BACKUP_DIR"
        TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
        BACKUP_FILE="$BACKUP_DIR/cms_db_backup_$TIMESTAMP.sql.gz"
        log_info "Creating compressed MySQL database backup..."
        DB_USER="root"
        DB_PASS=""
        DB_NAME="CMS_DB"
        ENV_FILE="/opt/cms/backend/.env"
        [ ! -f "$ENV_FILE" ] && ENV_FILE="$SCRIPT_DIR/backend/.env"
        [ ! -f "$ENV_FILE" ] && ENV_FILE="$SCRIPT_DIR/.env"
        if [ -f "$ENV_FILE" ]; then
            DB_USER=$(grep -E '^DB_USER=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || echo "root")
            DB_PASS=$(grep -E '^DB_PASSWORD=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || echo "")
            DB_NAME=$(grep -E '^DB_NAME=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || echo "CMS_DB")
        fi
        PASS_ARG=""
        [ -n "$DB_PASS" ] && PASS_ARG="-p$DB_PASS"
        mysqldump -u "$DB_USER" $PASS_ARG --single-transaction --routines --triggers --events "$DB_NAME" | gzip > "$BACKUP_FILE"
        log_success "Backup completed: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
        exit 0
        ;;
    deploy|up)
        # Proceed with deployment sequence
        ;;
    *)
        echo "Usage: sudo ./deploy-rocky.sh [deploy|status|logs|restart|stop|backup]"
        exit 1
        ;;
esac

echo -e "\n=================================================================="
echo -e "${BOLD}  ISRO CMS — Native Rocky Linux Bare-Metal Deployment Pipeline   ${NC}"
echo -e "==================================================================\n"

# ==============================================================================
# Phase 1: OS & Dependency Checks
# ==============================================================================
log_info "Step 1/7: Validating Rocky Linux / RHEL environment..."

if [ -f /etc/os-release ]; then
    . /etc/os-release
    log_info "Detected OS: $PRETTY_NAME"
else
    log_warn "Could not verify /etc/os-release. Proceeding assuming  Linux..."
fi

# 1. Install Node.js 20 if missing
if ! command -v node &>/dev/null; then
    log_info "Node.js not detected. Installing Node.js 20 LTS from NodeSource..."
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
    dnf install -y nodejs gcc-c++ make
    log_success "Node.js $(node -v) and npm $(npm -v) installed."
else
    log_success "Node.js is installed: $(node -v)"
fi

# 2. Install Nginx if missing
if ! command -v nginx &>/dev/null; then
    log_info "Nginx not detected. Installing Nginx via dnf..."
    dnf install -y nginx
    systemctl enable nginx
    log_success "Nginx installed."
else
    log_success "Nginx is installed: $(nginx -v 2>&1)"
fi

# 3. Check MySQL service status
if systemctl is-active --quiet mysqld; then
    log_success "MySQL service (mysqld) is running."
elif command -v mysqld &>/dev/null; then
    log_info "Starting MySQL service..."
    systemctl enable --now mysqld
    log_success "MySQL service started."
else
    log_warn "MySQL server is not detected on this machine."
    log_warn "If database is hosted on another server, ensure DB_HOST in backend/.env points to it."
fi

# ==============================================================================
# Phase 2: SELinux & Firewalld Configuration
# ==============================================================================
log_info "Step 2/7: Configuring SELinux and Firewalld..."

# Allow Nginx to connect to network backends (port 8080) under SELinux
if command -v getenforce &>/dev/null && [ "$(getenforce)" = "Enforcing" ]; then
    log_info "SELinux is Enforcing. Enabling httpd_can_network_connect..."
    setsebool -P httpd_can_network_connect 1
    log_success "SELinux configured for reverse-proxy networking."
fi

# Open HTTP port in Firewalld
if command -v firewall-cmd &>/dev/null && systemctl is-active --quiet firewalld; then
    log_info "Opening HTTP and HTTPS services in firewalld..."
    firewall-cmd --permanent --add-service=http 2>/dev/null || true
    firewall-cmd --permanent --add-service=https 2>/dev/null || true
    firewall-cmd --reload
    log_success "Firewalld rules updated."
fi

# ==============================================================================
# Phase 3: Setup Target Directories
# ==============================================================================
log_info "Step 3/7: Creating application directories..."

APP_DIR="/opt/cms"
WEB_DIR="/var/www/cms/frontend"
LOG_DIR="/opt/cms/logs"

mkdir -p "$APP_DIR" "$WEB_DIR" "$LOG_DIR"
chmod 775 "$LOG_DIR"

# Ensure Nginx can read the web directory under SELinux
if command -v chcon &>/dev/null; then
    chcon -R -t httpd_sys_content_t "$WEB_DIR" 2>/dev/null || true
fi

# ==============================================================================
# Phase 4: Build & Deploy Backend Service
# ==============================================================================
log_info "Step 4/7: Preparing backend service at $APP_DIR/backend..."

# Copy backend files to /opt/cms/backend if running from another location
if [ "$SCRIPT_DIR" != "$APP_DIR" ]; then
    mkdir -p "$APP_DIR/backend" "$APP_DIR/database"
    cp -r "$SCRIPT_DIR/backend/." "$APP_DIR/backend/"
    cp -r "$SCRIPT_DIR/database/." "$APP_DIR/database/" 2>/dev/null || true
fi

cd "$APP_DIR/backend"

# Ensure backend .env exists
if [ ! -f ".env" ]; then
    if [ -f "$SCRIPT_DIR/.env" ]; then
        cp "$SCRIPT_DIR/.env" .env
    elif [ -f ".env.example" ]; then
        cp .env.example .env
        log_warn "Created /opt/cms/backend/.env from .env.example. Verify DB credentials inside."
    fi
fi

# Install production dependencies
log_info "Installing backend production npm dependencies..."
npm ci --omit=dev --no-audit

# Optional Database Migration: run if DB is local and active
if systemctl is-active --quiet mysqld; then
    log_info "Checking database initialization..."
    node scripts/run-all-sql.js --if-empty || log_warn "Database initialization skipped or already seeded."
fi

# Deploy systemd service unit
log_info "Configuring systemd service cms-backend..."
cp "$SCRIPT_DIR/deploy/rocky/cms-backend.service" /etc/systemd/system/cms-backend.service
systemctl daemon-reload
systemctl enable cms-backend
systemctl restart cms-backend
log_success "cms-backend service enabled and started."

# ==============================================================================
# Phase 5: Build & Deploy React Frontend
# ==============================================================================
log_info "Step 5/7: Building React frontend bundle..."

cd "$SCRIPT_DIR/frontend/cms-frontend"
npm ci --no-audit
npm run build

log_info "Deploying static assets to $WEB_DIR..."
rm -rf "${WEB_DIR:?}"/*
cp -r dist/* "$WEB_DIR/"

# SELinux context for static files
if command -v chcon &>/dev/null; then
    chcon -R -t httpd_sys_content_t "$WEB_DIR" 2>/dev/null || true
fi
log_success "Frontend assets deployed."

# ==============================================================================
# Phase 6: Deploy Nginx Virtual Host
# ==============================================================================
log_info "Step 6/7: Configuring Nginx reverse proxy..."

cp "$SCRIPT_DIR/deploy/rocky/cms-nginx.conf" /etc/nginx/conf.d/cms.conf

# Test Nginx syntax
if ! nginx -t; then
    log_error "Nginx configuration syntax test failed. Check /etc/nginx/conf.d/cms.conf."
    exit 1
fi

systemctl restart nginx
log_success "Nginx restarted successfully."

# ==============================================================================
# Phase 7: Health Check & Verification
# ==============================================================================
log_info "Step 7/7: Performing system health verification..."

MAX_ATTEMPTS=15
ATTEMPT=0
HEALTH_URL="http://127.0.0.1/health"

echo -n "Polling health ($HEALTH_URL): "
while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$HEALTH_URL" || true)
    if [ "$HTTP_CODE" = "200" ]; then
        echo -e " ${GREEN}ONLINE (HTTP 200)${NC}"
        break
    fi
    echo -n "."
    sleep 2
    ATTEMPT=$((ATTEMPT + 1))
done

if [ $ATTEMPT -ge $MAX_ATTEMPTS ]; then
    echo -e " ${RED}TIMED OUT${NC}"
    log_warn "Backend did not respond with 200 within 30s. Check logs:"
    journalctl -u cms-backend --no-pager -n 20
    exit 1
fi

echo -e "\n=================================================================="
echo -e "${GREEN}${BOLD}  ✓ ISRO CMS NATIVE BARE-METAL DEPLOYMENT COMPLETE!  ${NC}"
echo -e "=================================================================="
echo -e "  • ${BOLD}Application URL:${NC}    http://canteen.isro.local (Port 80)"
echo -e "  • ${BOLD}Health Endpoint:${NC}    http://127.0.0.1/health"
echo -e "  • ${BOLD}API Docs:${NC}           http://127.0.0.1/api-docs"
echo -e "  • ${BOLD}Backend Systemd:${NC}    systemctl status cms-backend"
echo -e "  • ${BOLD}Backend Logs:${NC}       journalctl -u cms-backend -f"
echo -e "  • ${BOLD}File Logs:${NC}          /opt/cms/logs/cms-app.log"
echo -e "  • ${BOLD}Nginx Service:${NC}      systemctl status nginx"
echo -e "------------------------------------------------------------------"
echo -e "  ${BOLD}Operational Shortcuts:${NC}"
echo -e "    sudo ./deploy-rocky.sh status     - Check service & health status"
echo -e "    sudo ./deploy-rocky.sh logs       - Follow real-time backend logs"
echo -e "    sudo ./deploy-rocky.sh backup     - Dump automated database backup"
echo -e "    sudo ./deploy-rocky.sh restart    - Restart CMS services"
echo -e "    sudo ./deploy-rocky.sh stop       - Stop CMS backend"
echo -e "==================================================================\n"
