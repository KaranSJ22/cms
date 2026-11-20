# ==============================================================================
# ISRO CMS — Local Windows Deployment & Testing Script (PowerShell)
# ==============================================================================
param (
    [string]$Action = "deploy"
)

$ErrorActionPreference = "Stop"

function Write-Info    { Write-Host "[INFO]  $args" -ForegroundColor Cyan }
function Write-Success { Write-Host "[OK]    $args" -ForegroundColor Green }
function Write-Warning { Write-Host "[WARN]  $args" -ForegroundColor Yellow }
function Write-Error   { Write-Host "[ERROR] $args" -ForegroundColor Red }

# Check for docker compose
$dockerComposeCmd = "docker compose"
try {
    & docker compose version | Out-Null
} catch {
    Write-Error "Docker Desktop is not running or 'docker compose' is not installed."
    exit 1
}

switch ($Action.ToLower()) {
    "status" {
        Write-Host "--- Container Status ---" -ForegroundColor White
        & docker compose ps
        Write-Host "`n--- Resource Usage ---" -ForegroundColor White
        & docker stats --no-stream cms_db cms_backend cms_frontend
        exit 0
    }
    "logs" {
        Write-Info "Streaming application logs (Ctrl+C to exit)..."
        & docker compose logs -f --tail=100
        exit 0
    }
    "down" {
        Write-Warning "Stopping CMS containers..."
        & docker compose down
        Write-Success "All CMS containers stopped."
        exit 0
    }
    "restart" {
        Write-Info "Restarting CMS stack..."
        & docker compose restart
        Write-Success "CMS stack restarted."
        exit 0
    }
    "backup" {
        $backupDir = Join-Path $PSScriptRoot "backups"
        if (!(Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir | Out-Null }
        $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
        $backupFile = Join-Path $backupDir "cms_db_backup_$timestamp.sql"
        Write-Info "Creating MySQL database backup to $backupFile..."
        & docker exec cms_db mysqldump -u root -pRootPassword@123 --single-transaction --routines --triggers --events CMS_DB | Out-File -FilePath $backupFile -Encoding utf8
        Write-Success "Backup completed: $backupFile"
        exit 0
    }
    "deploy" {
        # Proceed with deployment
    }
    default {
        Write-Host "Usage: .\deploy.ps1 [deploy|status|logs|restart|down|backup]"
        exit 1
    }
}

Write-Host "`n==================================================================" -ForegroundColor White
Write-Host "  ISRO CMS — Local Deployment Pipeline (Windows / Docker Desktop)" -ForegroundColor Cyan
Write-Host "==================================================================`n" -ForegroundColor White

# 1. Check .env
$envFile = Join-Path $PSScriptRoot ".env"
$exampleFile = Join-Path $PSScriptRoot ".env.example"

if (!(Test-Path $envFile)) {
    if (Test-Path $exampleFile) {
        Write-Warning ".env file not found. Initializing from .env.example..."
        Copy-Item $exampleFile $envFile
        Write-Success ".env initialized."
    }
}

# 2. Ensure directories exist
$logsDir = Join-Path $PSScriptRoot "logs"
$backupsDir = Join-Path $PSScriptRoot "backups"
if (!(Test-Path $logsDir)) { New-Item -ItemType Directory -Path $logsDir | Out-Null }
if (!(Test-Path $backupsDir)) { New-Item -ItemType Directory -Path $backupsDir | Out-Null }

# 3. Build & Launch Containers
Write-Info "Building and launching CMS Docker containers..."
& docker compose up -d --build

# 4. Polling health check
Write-Info "Waiting for database initialization and backend health..."
$healthUrl = "http://localhost/health"
$maxAttempts = 30
$attempt = 0
$online = $false

while ($attempt -lt $maxAttempts) {
    Start-Sleep -Seconds 2
    $attempt++
    try {
        $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
        if ($response.StatusCode -eq 200) {
            $online = $true
            break
        }
    } catch {
        Write-Host -NoNewline "."
    }
}

Write-Host ""
if ($online) {
    Write-Success "Health check succeeded (HTTP 200)!"
    Write-Host "`n==================================================================" -ForegroundColor Green
    Write-Host "  ✓ ISRO CMS DEPLOYMENT COMPLETED SUCCESSFULLY!" -ForegroundColor Green
    Write-Host "==================================================================" -ForegroundColor Green
    Write-Host "  • Application URL:   http://canteen.isro.local (or http://localhost)"
    Write-Host "  • Health Endpoint:   http://localhost/health"
    Write-Host "  • API Docs:          http://localhost/api-docs"
    Write-Host "  • Server Logs:       .\logs\cms-app.log"
    Write-Host "------------------------------------------------------------------" -ForegroundColor DarkGray
    Write-Host "  Operational Shortcuts:"
    Write-Host "    .\deploy.ps1 status     - Check live container CPU/memory"
    Write-Host "    .\deploy.ps1 logs       - Follow real-time application logs"
    Write-Host "    .\deploy.ps1 backup     - Dump automated database backup"
    Write-Host "    .\deploy.ps1 restart    - Restart services"
    Write-Host "    .\deploy.ps1 down       - Stop services cleanly"
    Write-Host "==================================================================`n" -ForegroundColor Green
} else {
    Write-Warning "Health probe timed out. Inspecting container logs:"
    & docker compose logs --tail=30
    Write-Error "Deployment verification failed."
}
