#!/usr/bin/env bash
# ==============================================================================
# ISRO CMS — Enterprise Automated Deployment Script
# Target OS: Rocky Linux 8/9, RHEL 8/9, CentOS Stream, Ubuntu/Debian
# ==============================================================================

set -euo pipefail

# Text formatting
BOLD="\033[1m"
GREEN="\033[0;32m"
YELLOW="\033[0;33m"
RED="\033[0;31m"
BLUE="\033[0;34m"
NC="\033[0m" # No Color

# Helper logging functions
log_info()    { echo -e "${BLUE}${BOLD}[INFO]${NC}  $1"; }
log_success() { echo -e "${GREEN}${BOLD}[OK]${NC}    $1"; }
log_warn()    { echo -e "${YELLOW}${BOLD}[WARN]${NC}  $1"; }
log_error()   { echo -e "${RED}${BOLD}[ERROR]${NC} $1"; }

# Detect docker compose binary (v2 plugin vs v1 standalone)
if docker compose version &>/dev/null; then
    DOCKER_COMPOSE="docker compose"
elif command -v docker-compose &>/dev/null; then
    DOCKER_COMPOSE="docker-compose"
else
    log_error "Neither 'docker compose' (v2) nor 'docker-compose' (v1) was found."
    log_error "Please install Docker and the Docker Compose plugin before deploying."
    exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ==============================================================================
# Subcommand Handlers: status, logs, down, restart, backup
# ==============================================================================
ACTION="${1:-deploy}"

case "$ACTION" in
    status)
        echo -e "${BOLD}--- Container Status ---${NC}"
        $DOCKER_COMPOSE ps
        echo -e "\n${BOLD}--- Resource Usage ---${NC}"
        docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}" cms_db cms_backend cms_frontend 2>/dev/null || true
        exit 0
        ;;
    logs)
        log_info "Streaming application logs (Ctrl+C to exit)..."
        $DOCKER_COMPOSE logs -f --tail=100
        exit 0
        ;;
    down)
        log_warn "Stopping and tearing down CMS containers..."
        $DOCKER_COMPOSE down
        log_success "All CMS containers stopped."
        exit 0
        ;;
    restart)
        log_info "Restarting CMS stack..."
        $DOCKER_COMPOSE restart
        log_success "CMS stack restarted."
        exit 0
        ;;
    backup)
        BACKUP_DIR="$SCRIPT_DIR/backups"
        mkdir -p "$BACKUP_DIR"
        TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
        BACKUP_FILE="$BACKUP_DIR/cms_db_backup_$TIMESTAMP.sql.gz"
        log_info "Creating compressed MySQL database backup..."
        docker exec -t cms_db mysqldump -u root -pRootPassword@123 --single-transaction --routines --triggers --events CMS_DB | gzip > "$BACKUP_FILE"
        log_success "Backup completed: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
        exit 0
        ;;
    deploy|up)
        # Proceed with full deployment below
        ;;
    *)
        echo "Usage: ./deploy.sh [deploy|status|logs|restart|down|backup]"
        exit 1
        ;;
esac

# ==============================================================================
# Phase 1: Pre-flight Verification
# ==============================================================================
echo -e "\n=================================================================="
echo -e "${BOLD}  ISRO CMS — Enterprise Production Deployment Pipeline  ${NC}"
echo -e "==================================================================\n"

log_info "Step 1/5: Checking deployment prerequisites..."

# 1. Check Docker daemon status
if ! docker info &>/dev/null; then
    log_error "Docker daemon is not running or current user does not have permission to access /var/run/docker.sock"
    log_error "Run: sudo systemctl start docker && sudo usermod -aG docker \$USER"
    exit 1
fi
log_success "Docker daemon is active."

# 2. Check .env configuration file
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        log_warn "No .env file found. Creating from .env.example..."
        cp .env.example .env
        log_success ".env initialized. Review .env to configure DOMAIN_NAME and passwords if needed."
    else
        log_error "Missing .env and .env.example files!"
        exit 1
    fi
fi

# Load variables from .env
set -a
# shellcheck disable=SC1091
source .env
set +a

DOMAIN_NAME="${DOMAIN_NAME:-canteen.isro.local}"
HTTP_PORT="${HTTP_PORT:-80}"
BACKEND_PORT="${BACKEND_PORT:-8080}"

log_info "Target Domain: http://${DOMAIN_NAME}:${HTTP_PORT}"

# 3. Create host directories for persistent logs and database backups
mkdir -p "$SCRIPT_DIR/logs" "$SCRIPT_DIR/backups"
chmod 775 "$SCRIPT_DIR/logs" "$SCRIPT_DIR/backups" || true

# 4. SELinux Check (RHEL / Rocky Linux)
if command -v getenforce &>/dev/null; then
    SELINUX_STATUS=$(getenforce)
    log_info "SELinux status: ${SELINUX_STATUS}"
    if [ "$SELINUX_STATUS" = "Enforcing" ]; then
        log_info "Applying SELinux container volume labels (:z) to logs directory..."
        chcon -Rt svirt_sandbox_file_t "$SCRIPT_DIR/logs" 2>/dev/null || true
    fi
fi

# 5. Check firewalld (RHEL / Rocky Linux)
if command -v firewall-cmd &>/dev/null && systemctl is-active --quiet firewalld; then
    log_info "Firewalld detected and running."
    if ! firewall-cmd --list-ports | grep -q "${HTTP_PORT}/tcp" && ! firewall-cmd --list-services | grep -q "http"; then
        log_warn "Port ${HTTP_PORT} might be blocked by firewalld!"
        log_warn "If users cannot connect, execute on server: sudo firewall-cmd --permanent --add-port=${HTTP_PORT}/tcp && sudo firewall-cmd --reload"
    else
        log_success "Firewalld permits HTTP traffic."
    fi
fi

# ==============================================================================
# Phase 2: Build & Start Containers
# ==============================================================================
log_info "Step 2/5: Building and starting CMS containers..."

# Build images and start in background
$DOCKER_COMPOSE up -d --build

log_success "Docker containers submitted to start."

# ==============================================================================
# Phase 3: Wait for Health & Initialization
# ==============================================================================
log_info "Step 3/5: Waiting for Database initialization and Backend service..."

MAX_ATTEMPTS=30
ATTEMPT=0
HEALTH_URL="http://localhost:${HTTP_PORT}/health"

echo -n "Polling system health ($HEALTH_URL): "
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
    log_warn "Backend did not respond with 200 within 60s. Inspecting recent logs:"
    $DOCKER_COMPOSE logs --tail=30
    log_error "Deployment verification failed. Check the logs above."
    exit 1
fi

# ==============================================================================
# Phase 4: Container Verification Summary
# ==============================================================================
log_info "Step 4/5: Verifying container health..."
$DOCKER_COMPOSE ps

# ==============================================================================
# Phase 5: Success Banner & Runbook Shortcuts
# ==============================================================================
echo -e "\n=================================================================="
echo -e "${GREEN}${BOLD}  ✓ ISRO CMS DEPLOYMENT COMPLETED SUCCESSFULLY!  ${NC}"
echo -e "=================================================================="
echo -e "  • ${BOLD}Application URL:${NC}   http://${DOMAIN_NAME}:${HTTP_PORT}"
echo -e "  • ${BOLD}Health Endpoint:${NC}   http://${DOMAIN_NAME}:${HTTP_PORT}/health"
echo -e "  • ${BOLD}API Docs:${NC}          http://${DOMAIN_NAME}:${HTTP_PORT}/api-docs"
echo -e "  • ${BOLD}Server Logs:${NC}       $SCRIPT_DIR/logs/cms-app.log"
echo -e "------------------------------------------------------------------"
echo -e "  ${BOLD}Operational Shortcuts:${NC}"
echo -e "    ./deploy.sh status     - Check live container memory/CPU"
echo -e "    ./deploy.sh logs       - Follow real-time application logs"
echo -e "    ./deploy.sh backup     - Dump automated database backup"
echo -e "    ./deploy.sh restart    - Restart services"
echo -e "    ./deploy.sh down       - Stop services cleanly"
echo -e "==================================================================\n"
