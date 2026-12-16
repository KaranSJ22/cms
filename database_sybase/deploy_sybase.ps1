<#
.SYNOPSIS
    Deploys all CMS Sybase ASE 16 schemas and stored procedures in dependency order.

.DESCRIPTION
    Executes the 21 schema scripts (from schema/execution_order.txt), followed by
    all 42 stored procedure scripts in cross-procedure dependency order, and
    finally runs schema/check_counts.sql plus a stored procedure count check.
    Supports running against a Sybase ASE 16 Docker container (via docker exec)
    or a local isql binary.

.EXAMPLE
    .\deploy_sybase.ps1 -Container sybase -User sa -Password "myPassword"

.EXAMPLE
    .\deploy_sybase.ps1 -Container sybase -User sa -Password "" -Server MYSYBASE

.EXAMPLE
    .\deploy_sybase.ps1 -DryRun
#>
[CmdletBinding()]
param(
    [string]$Container = '',
    [string]$Server    = '',
    [string]$User      = 'sa',
    [string]$Password  = '',
    [string]$IsqlPath  = '',
    [switch]$SkipSchemas,
    [switch]$CleanSchemas,
    [switch]$SkipProcedures,
    [switch]$SkipVerify,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$BaseDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Schemas in strict FK dependency order (matches schema/execution_order.txt)
$SchemaFiles = @(
    'schema\00_INIT_DATABASE.sql'
    'schema\COWAA_VEMP_SCHEMA.sql'
    'schema\USER_SCHEMA.sql'
    'schema\COMMON_SCHEMA.sql'
    'schema\CENTER_SCHEMA.sql'
    'schema\CANTEEN_SCHEMA.sql'
    'schema\ROLE_SCHEMA.sql'
    'schema\CANTEENROLE_SCHEMA.sql'
    'schema\USERROLE_SCHEMA.sql'
    'schema\CUSTOMER_SCHEMA.sql'
    'schema\ACCESSKEY_SCHEMA.sql'
    'schema\EMPLOYEES_VISITOR_SCHEMA.sql'
    'schema\HOLIDAY_SCHEMA.sql'
    'schema\KIOSK_SCHEMA.sql'
    'schema\SERVICE_SCHEMA.sql'
    'schema\MENUITEM_PRICE_SCHEMA.sql'
    'schema\MENUTEMPLATE_SCHEMA.sql'
    'schema\DAYSLOT_SCHEMA.sql'
    'schema\DAYMENU_SCHEMA.sql'
    'schema\BOOKING_SCHEMA.sql'
    'schema\WALLET_SCHEMA.sql'
    'schema\OFFICIAL_REQUEST.sql'
)

# 2. Stored procedures in strict cross-procedure dependency order
$ProcedureFiles = @(
    # Tier 1: Common & Auto-Numbering (CMSGENAUTO must load first)
    'procedures\common\write\AUTO_NUMBER_PROCEDURES.sql'
    'procedures\common\write\STATUS_PROCEDURES.sql'
    'procedures\common\write\CUSTOMER_TYPE_PROCEDURES.sql'
    'procedures\common\write\COMMON_WRITE_PROCEDURES.sql'
    'procedures\common\read\COMMON_READ_PROCEDURES.sql'

    # Tier 2: Identity & Roles (ROLE_PROCEDURES defines CMSASSIGNCONSROL/CMSREMOVECONSROL)
    'procedures\identity\write\ROLE_PROCEDURES.sql'
    'procedures\identity\write\USER_PROCEDURES.sql'
    'procedures\identity\write\CUSTOMER_PROCEDURES.sql'
    'procedures\identity\write\EMPLOYEE_PROCEDURES.sql'
    'procedures\identity\write\VISITOR_PROCEDURES.sql'
    'procedures\identity\write\ACCESS_KEY_PROCEDURES.sql'
    'procedures\identity\write\IDENTITY_WRITE_PROCEDURES.sql'
    'procedures\identity\read\IDENTITY_READ_PROCEDURES.sql'

    # Tier 3: Canteen, Menu Items, Templates, Day Slots, Day Menus, Kiosk, Wallet
    'procedures\canteen\write\CENTER_PROCEDURES.sql'
    'procedures\canteen\write\CANTEEN_PROCEDURES.sql'
    'procedures\canteen\write\SERVICE_PROCEDURES.sql'
    'procedures\canteen\write\HOLIDAY_PROCEDURES.sql'
    'procedures\canteen\read\CANTEEN_READ_PROCEDURES.sql'

    'procedures\menuitem\write\MENUITEM_WRITE_PROCEDURES.sql'
    'procedures\menuitem\read\MENUITEM_READ_PROCEDURES.sql'

    'procedures\menutemplate\write\MENUTEMPLATE_WRITE_PROCEDURES.sql'
    'procedures\menutemplate\read\MENUTEMPLATE_READ_PROCEDURES.sql'

    'procedures\dayslot\write\DAYSLOT_WRITE_PROCEDURES.sql'
    'procedures\dayslot\read\DAYSLOT_READ_PROCEDURES.sql'

    'procedures\daymenu\write\DAYMENU_EDIT_PROCEDURES.sql'
    'procedures\daymenu\write\DAYMENU_WORKFLOW_PROCEDURES.sql'
    'procedures\daymenu\write\DAYMENU_TEMPLATE_PROCEDURES.sql'
    'procedures\daymenu\read\DAYMENU_READ_PROCEDURES.sql'

    'procedures\kiosk\write\KIOSK_WRITE_PROCEDURES.sql'
    'procedures\kiosk\read\KIOSK_READ_PROCEDURES.sql'

    'procedures\wallet\write\WALLET_WRITE_PROCEDURES.sql'
    'procedures\wallet\read\WALLET_READ_PROCEDURES.sql'

    # Tier 4: Booking, Official Requests, Reporting
    'procedures\booking\write\BOOKING_CREATE_PROCEDURES.sql'
    'procedures\booking\write\BOOKING_ITEM_PROCEDURES.sql'
    'procedures\booking\write\BOOKING_ADMIN_PROCEDURES.sql'
    'procedures\booking\write\BOOKING_SERVICE_PROCEDURES.sql'
    'procedures\booking\read\BOOKING_READ_PROCEDURES.sql'

    'procedures\officialrequest\write\OFFICIAL_WRITE_PROCEDURES.sql'
    'procedures\officialrequest\read\OFFICIAL_READ_PROCEDURES.sql'

    'procedures\reporting\write\REPORTING_WRITE_PROCEDURES.sql'
    'procedures\reporting\read\REPORTING_READ_PROCEDURES.sql'

    # Tier 5: Read-only dashboard charts
    'procedures\charts\read\BOOKING_CHARTS_READ.sql'
    'procedures\charts\read\MENU_SERVICE_CHARTS_READ.sql'
    'procedures\charts\read\FINANCE_CUSTOMER_CHARTS_READ.sql'
    'procedures\charts\read\OPERATIONS_CHARTS_READ.sql'
)

if (-not $DryRun -and [string]::IsNullOrWhiteSpace($Container)) {
    Write-Host 'Tip: Pass -Container <docker_container_name> to execute inside Sybase Docker, or omit it to use local isql.' -ForegroundColor Yellow
}

$ResolvedDockerIsql = $null
if (-not $DryRun -and -not [string]::IsNullOrWhiteSpace($Container)) {
    if (-not [string]::IsNullOrWhiteSpace($IsqlPath)) {
        $ResolvedDockerIsql = $IsqlPath
    }
    else {
        $probeCmd = 'if [ -f /opt/sybase/SYBASE.sh ]; then . /opt/sybase/SYBASE.sh >/dev/null 2>&1; fi; if command -v isql >/dev/null 2>&1; then command -v isql; elif [ -n "$SYBASE" ] && [ -n "$SYBASE_OCS" ] && [ -x "$SYBASE/$SYBASE_OCS/bin/isql" ]; then echo "$SYBASE/$SYBASE_OCS/bin/isql"; elif [ -x /opt/sybase/OCS-16_0/bin/isql ]; then echo /opt/sybase/OCS-16_0/bin/isql; fi'
        $ResolvedDockerIsql = (& docker exec $Container sh -c $probeCmd | Select-Object -First 1).Trim()
        if ([string]::IsNullOrWhiteSpace($ResolvedDockerIsql)) {
            throw "Could not find isql inside Docker container '$Container'. Specify -IsqlPath explicitly."
        }
    }
    Write-Host "Using container '$Container' with isql: $ResolvedDockerIsql" -ForegroundColor Cyan
}
elseif (-not $DryRun) {
    $ResolvedDockerIsql = if ([string]::IsNullOrWhiteSpace($IsqlPath)) { 'isql' } else { $IsqlPath }
}

function Invoke-SybaseSql {
    param(
        [Parameter(Mandatory = $true)][string]$SqlContent,
        [Parameter(Mandatory = $true)][string]$Label
    )

    # Normalize CRLF -> LF for Linux Docker containers and ensure trailing newline + GO
    $normalized = ($SqlContent -replace "`r`n", "`n").TrimEnd() + "`n"

    if ($DryRun) {
        Write-Host "[DRY-RUN] $Label"
        return
    }

    Write-Host "Running $Label ..." -NoNewline

    $serverArgs = @()
    if (-not [string]::IsNullOrWhiteSpace($Server)) {
        $serverArgs = @('-S', $Server)
    }

    if (-not [string]::IsNullOrWhiteSpace($Container)) {
        $isqlCmd = 'if [ -f /opt/sybase/SYBASE.sh ]; then . /opt/sybase/SYBASE.sh >/dev/null 2>&1; fi; exec "$@"'
        $dockerArgs = @('exec', '-i', $Container, 'sh', '-c', $isqlCmd, 'sh', $ResolvedDockerIsql, '-U', $User, '-P', $Password, '-w', '1000') + $serverArgs
        $output = $normalized | & docker @dockerArgs 2>&1
    }
    else {
        $localArgs = @('-U', $User, '-P', $Password, '-w', '1000') + $serverArgs
        $output = $normalized | & $ResolvedDockerIsql @localArgs 2>&1
    }

    $exitCode = $LASTEXITCODE
    $outputText = ($output | Out-String)

    # Sybase isql returns 0 even on T-SQL errors; detect Severity >= 11 messages
    $errLines = @($output | Where-Object { $_ -match 'Msg\s+\d+,\s+Level\s+(1[1-9]|2[0-5])' -or $_ -match 'CT-LIBRARY error|Open Client Message' })
    if ($exitCode -ne 0 -or $errLines.Count -gt 0) {
        Write-Host ' FAILED' -ForegroundColor Red
        Write-Host $outputText -ForegroundColor Red
        throw "Execution failed in '$Label' (exit=$exitCode)."
    }

    Write-Host ' OK' -ForegroundColor Green
    if ($Label -like '*check_counts*' -or $Label -like '*Procedure Count*') {
        Write-Host $outputText
    }
}

function Invoke-SqlFile {
    param([Parameter(Mandatory = $true)][string]$RelPath)

    $fullPath = Join-Path $BaseDir $RelPath
    if (-not (Test-Path -LiteralPath $fullPath)) {
        throw "Missing SQL file: $fullPath"
    }
    $content = Get-Content -LiteralPath $fullPath -Raw
    if ([string]::IsNullOrWhiteSpace($content)) {
        Write-Host "Skipping empty file: $RelPath" -ForegroundColor DarkGray
        return
    }
    Invoke-SybaseSql -SqlContent $content -Label $RelPath
}

if (-not $SkipSchemas) {
    if ($CleanSchemas) {
        Write-Host "`n=== PRE-CLEAN: DROPPING EXISTING TABLES IN CMS_DB ===" -ForegroundColor Yellow
        $cleanSql = @"
USE CMS_DB
GO
CREATE TABLE #DROP_CMDS (ID INT IDENTITY, CMD VARCHAR(500) NOT NULL)
GO
INSERT INTO #DROP_CMDS (CMD)
SELECT 'ALTER TABLE dbo.' + OBJECT_NAME(tableid) + ' DROP CONSTRAINT ' + OBJECT_NAME(constrid)
FROM dbo.sysreferences
WHERE OBJECT_NAME(tableid) IS NOT NULL AND OBJECT_NAME(constrid) IS NOT NULL
INSERT INTO #DROP_CMDS (CMD)
SELECT 'DROP TABLE dbo.' + name
FROM dbo.sysobjects
WHERE type = 'U' AND uid = USER_ID('dbo')
GO
DECLARE @id INT, @cmd VARCHAR(500)
SELECT @id = MIN(ID) FROM #DROP_CMDS
WHILE @id IS NOT NULL
BEGIN
    SELECT @cmd = CMD FROM #DROP_CMDS WHERE ID = @id
    EXEC (@cmd)
    SELECT @id = MIN(ID) FROM #DROP_CMDS WHERE ID > @id
END
DROP TABLE #DROP_CMDS
GO
"@
        Invoke-SybaseSql -SqlContent $cleanSql -Label 'Clean existing tables and FKs in CMS_DB'
    }

    Write-Host "`n=== PHASE 1: SCHEMAS ($($SchemaFiles.Count) files) ===" -ForegroundColor Yellow
    foreach ($f in $SchemaFiles) {
        Invoke-SqlFile -RelPath $f
    }
}

if (-not $SkipProcedures) {
    Write-Host "`n=== PHASE 2: STORED PROCEDURES ($($ProcedureFiles.Count) files) ===" -ForegroundColor Yellow
    foreach ($f in $ProcedureFiles) {
        Invoke-SqlFile -RelPath $f
    }
}

if (-not $SkipVerify) {
    Write-Host "`n=== PHASE 3: VERIFICATION ===" -ForegroundColor Yellow
    Invoke-SqlFile -RelPath 'schema\check_counts.sql'

    $procCheckSql = @"
USE CMS_DB
GO
PRINT '=== STORED PROCEDURES (EXPECTED: 274) ==='
SELECT COUNT(*) AS proc_count
FROM sysobjects
WHERE type = 'P'
GO
"@
    Invoke-SybaseSql -SqlContent $procCheckSql -Label 'Procedure Count Check'
}

Write-Host "`nDeployment completed successfully." -ForegroundColor Green
