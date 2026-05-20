# Configura o remote origin e mostra os próximos comandos de push.
# Uso: .\scripts\git-remote.ps1 -RemoteUrl "https://github.com/usuario/autocrm.git"

param(
    [Parameter(Mandatory = $true)]
    [string] $RemoteUrl,

    [string] $RemoteName = 'origin'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$existing = git remote get-url $RemoteName 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "Remote '$RemoteName' já existe: $existing"
    $answer = Read-Host "Substituir por $RemoteUrl? (s/N)"
    if ($answer -notmatch '^[sS]') {
        Write-Host 'Cancelado.'
        exit 0
    }
    git remote set-url $RemoteName $RemoteUrl
} else {
    git remote add $RemoteName $RemoteUrl
}

Write-Host ""
Write-Host "Remote configurado:" -ForegroundColor Green
git remote -v
Write-Host ""
Write-Host "Próximos passos:" -ForegroundColor Cyan
Write-Host "  git push -u $RemoteName main"
Write-Host "  git push -u $RemoteName develop"
Write-Host ""
Write-Host "Depois, abra PRs de feature/* para develop. Ver docs/GIT.md"
