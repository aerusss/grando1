# AutoCRM - integration smoke test (Phase 2)
# Usage: .\scripts\integration-test.ps1 [-BaseUrl http://localhost:3001]

param(
  [string]$BaseUrl = "http://localhost:3001",
  [string]$Email = "admin@demo.com",
  [string]$Password = "Demo@123",
  [string]$TenantSlug = "auto-sucesso"
)

$ErrorActionPreference = "Stop"
$api = "$BaseUrl/api/v1"
$passed = 0
$failed = 0
$results = @()

function Test-Endpoint {
  param(
    [string]$Name,
    [scriptblock]$Call,
    [int[]]$ExpectedStatus = @(200)
  )
  try {
    $r = & $Call
    $code = [int]$r.StatusCode
    if ($ExpectedStatus -contains $code) {
      $script:passed++
      $script:results += "[PASS] $Name ($code)"
    } else {
      $script:failed++
      $script:results += "[FAIL] $Name - expected $($ExpectedStatus -join '|'), got $code"
    }
  } catch {
    $script:failed++
    $script:results += "[FAIL] $Name - $($_.Exception.Message)"
  }
}

Write-Host "AutoCRM integration test -> $BaseUrl" -ForegroundColor Cyan

Test-Endpoint "Health" {
  Invoke-WebRequest -Uri "$BaseUrl/health" -UseBasicParsing
}

$loginBody = @{ email = $Email; password = $Password; tenantSlug = $TenantSlug } | ConvertTo-Json
$login = Invoke-RestMethod -Uri "$api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
$token = $login.data.accessToken
if (-not $token) { throw "Login failed: no accessToken" }
$headers = @{ Authorization = "Bearer $token" }
Write-Host "Logged in as $Email" -ForegroundColor Green

Test-Endpoint "Vehicles list" {
  Invoke-WebRequest -Uri "$api/vehicles?page=1&pageSize=5" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Leads list" {
  Invoke-WebRequest -Uri "$api/leads?page=1&pageSize=5" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Leads funnel stats" {
  Invoke-WebRequest -Uri "$api/leads/stats/funnel" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Leads conversion stats" {
  Invoke-WebRequest -Uri "$api/leads/stats/conversion" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Pipeline leads mode" {
  Invoke-WebRequest -Uri "$api/pipeline?mode=leads" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Pipeline deals mode" {
  Invoke-WebRequest -Uri "$api/pipeline?mode=deals" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Deals list" {
  Invoke-WebRequest -Uri "$api/deals?page=1&pageSize=5" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Finance transactions" {
  Invoke-WebRequest -Uri "$api/finance/transactions?page=1&pageSize=5" -Headers $headers -UseBasicParsing
}

$from = (Get-Date).AddMonths(-3).ToString("yyyy-MM-dd")
$to = (Get-Date).ToString("yyyy-MM-dd")
Test-Endpoint "Finance cashflow" {
  Invoke-WebRequest -Uri "$api/finance/cashflow?from=$from&to=$to" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Finance DRE" {
  Invoke-WebRequest -Uri "$api/finance/dre?year=2026" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Dashboard overview" {
  Invoke-WebRequest -Uri "$api/dashboard/overview" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Campaigns list" {
  Invoke-WebRequest -Uri "$api/campaigns" -Headers $headers -UseBasicParsing
}

Test-Endpoint "Automations list" {
  Invoke-WebRequest -Uri "$api/automations" -Headers $headers -UseBasicParsing
}

$results | ForEach-Object { Write-Host $_ }
Write-Host ""
$color = if ($failed -eq 0) { "Green" } else { "Red" }
Write-Host "Summary: $passed passed, $failed failed" -ForegroundColor $color
if ($failed -gt 0) { exit 1 }
