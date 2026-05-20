# Git — AutoCRM

Guia para versionamento, branches e integração com GitHub/GitLab.

## Estado atual do repositório

| Item | Valor |
|------|--------|
| Branch padrão | `main` (produção / releases) |
| Branch de integração | `develop` (features em andamento) |
| CI | `.github/workflows/ci.yml` — roda em push/PR para `main` e `develop` |
| Remoto | Ainda não configurado — ver [Conectar remoto](#conectar-remoto) |

## Modelo de branches

```
main      ─── releases estáveis, hotfixes urgentes
  ↑
develop   ─── integração diária (features, refactors)
  ↑
feature/* ─── uma branch por tarefa (ex.: feature/campaign-google-sync)
fix/*     ─── correções pontuais (ex.: fix/lead-webhook-dedup)
```

**Fluxo recomendado**

1. Criar branch a partir de `develop`: `git checkout develop && git pull && git checkout -b feature/nome-curto`
2. Commits pequenos e descritivos na feature branch.
3. Abrir PR para `develop` → CI deve passar.
4. Quando o sprint/release estiver pronto: PR `develop` → `main`.

**Hotfix em produção:** branch `fix/*` a partir de `main` → PR para `main` → depois merge `main` em `develop`.

## Mensagens de commit

Use prefixos convencionais (em português ou inglês, mas consistente no repo):

| Prefixo | Uso |
|---------|-----|
| `feat:` | Nova funcionalidade |
| `fix:` | Correção de bug |
| `chore:` | Tooling, deps, git, CI |
| `docs:` | Só documentação |
| `refactor:` | Refatoração sem mudança de comportamento |
| `test:` | Testes |
| `perf:` | Performance |

Exemplos:

```text
feat: sincronizar insights Meta Ads na listagem de campanhas
fix: deduplicar lead por telefone no webhook META_ADS
chore: atualizar dependências do workspace api
docs: documentar fluxo de webhook em INTEGRATIONS.md
```

## O que nunca commitar

- `.env`, `.env.local`, credenciais e tokens reais
- `node_modules/`, `dist/`, `.turbo/`
- `uploads/` locais, `docker-data/`, `.local-services/`

O `.gitignore` já cobre esses casos. Use sempre `.env.example` como referência.

## Conectar remoto

### GitHub (exemplo)

1. Crie um repositório **vazio** no GitHub (sem README inicial, para evitar conflito).
2. No PowerShell, na raiz do projeto:

```powershell
.\scripts\git-remote.ps1 -RemoteUrl "https://github.com/SEU_USUARIO/autocrm.git"
git push -u origin main
git push -u origin develop
```

3. No GitHub: **Settings → Branches** → default branch `main`; opcional: proteger `main` exigindo PR + CI verde.

### SSH

```powershell
.\scripts\git-remote.ps1 -RemoteUrl "git@github.com:SEU_USUARIO/autocrm.git"
```

## Comandos do dia a dia

```powershell
# Status e histórico recente
git status
git log --oneline -15

# Nova feature
git checkout develop
git pull origin develop   # após remoto configurado
git checkout -b feature/minha-tarefa

# Enviar branch
git push -u origin feature/minha-tarefa

# Atualizar feature com develop
git checkout feature/minha-tarefa
git merge develop
# ou: git rebase develop
```

## CI local (antes do push)

Equivalente ao que o GitHub Actions executa:

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm db:generate
# Requer Postgres + Redis (Docker ou pnpm services:start)
corepack pnpm db:migrate:deploy
corepack pnpm --filter @autocrm/api exec tsc --noEmit
corepack pnpm --filter @autocrm/web exec tsc --noEmit
corepack pnpm --filter @autocrm/api test
corepack pnpm --filter @autocrm/api build
corepack pnpm --filter @autocrm/web build
```

## Próximos passos sugeridos do projeto (tracking via Git)

| Prioridade | Tarefa | Branch sugerida |
|------------|--------|-----------------|
| 1 | Upload de fotos de veículos (web + R2) | `feature/vehicle-photo-upload` |
| 2 | Google Ads OAuth + sync real | `feature/google-ads-sync` |
| 3 | E-mail reset com Resend (remover devToken) | `feature/auth-email-resend` |
| 4 | CRUD usuários na Settings | `feature/settings-users-crud` |
| 5 | Workers BullMQ (follow-up, ai-score) | `feature/bullmq-workers` |
| 6 | Testes web + cobertura API | `test/web-and-coverage` |
| 7 | Validar simulação/pgvector com DB real | `chore/learning-e2e-validation` |

Abra issues no GitHub vinculadas a essas branches quando o remoto estiver ativo.

## Referências

- [README.md](../README.md) — setup do monorepo
- [TECHNICAL.md](./TECHNICAL.md) — arquitetura
- [INTEGRATIONS.md](./INTEGRATIONS.md) — webhooks e n8n
