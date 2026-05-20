<#
.SYNOPSIS
    Manage portable PostgreSQL + Redis instances for AutoCRM dev (no Docker required).

.DESCRIPTION
    Sub-commands:
      start    Start Postgres and Redis in the background.
      stop     Stop both services.
      status   Show running state and ports.
      restart  Stop then start.
      psql     Open psql against the autocrm database.

    The binaries live in `.local-services/` (downloaded once, ignored by git).
    Data directory: `.local-services/pgdata`.

.EXAMPLE
    pwsh ./scripts/local-services.ps1 start
    pwsh ./scripts/local-services.ps1 status
    pwsh ./scripts/local-services.ps1 stop
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet('start', 'stop', 'status', 'restart', 'psql')]
    [string]$Command = 'status'
)

$ErrorActionPreference = 'Stop'

$Root = Resolve-Path "$PSScriptRoot\.."
$PG = "$Root\.local-services\pgsql\bin"
$PGDATA = "$Root\.local-services\pgdata"
$LOGS = "$Root\.local-services\logs"
$REDIS_BIN = "$Root\.local-services\redis\redis-server.exe"
$REDIS_CFG = "$Root\.local-services\redis-local.conf"
$REDIS_CLI = "$Root\.local-services\redis\redis-cli.exe"

function Assert-Installed {
    if (-not (Test-Path "$PG\pg_ctl.exe")) {
        throw "Postgres portable nao encontrado em .local-services\pgsql. Baixe via scripts ou re-rode o bootstrap."
    }
    if (-not (Test-Path $REDIS_BIN)) {
        throw "Redis portable nao encontrado em .local-services\redis. Baixe via scripts ou re-rode o bootstrap."
    }
    New-Item -ItemType Directory -Force -Path $LOGS | Out-Null
}

function Get-PgStatus {
    & "$PG\pg_isready.exe" -h localhost -p 5432 -U autocrm 2>&1 | Out-Null
    return $LASTEXITCODE -eq 0
}

function Get-RedisStatus {
    try {
        $r = & $REDIS_CLI -h 127.0.0.1 -p 6379 PING 2>&1
        return $r -eq 'PONG'
    } catch { return $false }
}

function Start-Pg {
    if (Get-PgStatus) { Write-Host "Postgres ja esta rodando."; return }
    & "$PG\pg_ctl.exe" -D $PGDATA -l "$LOGS\postgres.log" start
    Start-Sleep -Seconds 2
    if (Get-PgStatus) { Write-Host "Postgres OK em localhost:5432" } else { Write-Host "Postgres FALHOU" -ForegroundColor Red }
}

function Stop-Pg {
    if (-not (Get-PgStatus)) { Write-Host "Postgres ja esta parado."; return }
    & "$PG\pg_ctl.exe" -D $PGDATA stop -m fast
}

function Start-Redis {
    if (Get-RedisStatus) { Write-Host "Redis ja esta rodando."; return }
    Start-Process -FilePath $REDIS_BIN -ArgumentList $REDIS_CFG `
        -RedirectStandardOutput "$LOGS\redis.log" `
        -RedirectStandardError "$LOGS\redis.err.log" `
        -WindowStyle Hidden | Out-Null
    Start-Sleep -Seconds 1
    if (Get-RedisStatus) { Write-Host "Redis OK em 127.0.0.1:6379" } else { Write-Host "Redis FALHOU" -ForegroundColor Red }
}

function Stop-Redis {
    if (-not (Get-RedisStatus)) { Write-Host "Redis ja esta parado."; return }
    & $REDIS_CLI -h 127.0.0.1 -p 6379 SHUTDOWN NOSAVE 2>&1 | Out-Null
    Start-Sleep -Milliseconds 500
}

function Show-Status {
    $pg = if (Get-PgStatus) { 'RUNNING' } else { 'STOPPED' }
    $rd = if (Get-RedisStatus) { 'RUNNING' } else { 'STOPPED' }
    Write-Host ""
    Write-Host "  Postgres (localhost:5432) ... $pg"
    Write-Host "  Redis    (127.0.0.1:6379) ... $rd"
    Write-Host ""
}

Assert-Installed

switch ($Command) {
    'start'   { Start-Pg; Start-Redis; Show-Status }
    'stop'    { Stop-Pg;  Stop-Redis;  Show-Status }
    'status'  { Show-Status }
    'restart' { Stop-Pg; Stop-Redis; Start-Pg; Start-Redis; Show-Status }
    'psql'    { & "$PG\psql.exe" -h localhost -U autocrm -d autocrm }
}
