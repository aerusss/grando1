# =====================================================
# AutoCRM API — multi-stage Dockerfile
# =====================================================

# ---------- base ----------
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@8.15.4 --activate
WORKDIR /app

# ---------- deps ----------
FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* turbo.json tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY packages/database/package.json ./packages/database/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/config/package.json ./packages/config/package.json
RUN pnpm install --frozen-lockfile=false

# ---------- development ----------
FROM deps AS development
COPY . .
RUN cd packages/database && pnpm prisma:generate
EXPOSE 3001
CMD ["pnpm", "--filter", "@autocrm/api", "dev"]

# ---------- builder ----------
FROM deps AS builder
COPY . .
RUN cd packages/database && pnpm prisma:generate
RUN pnpm --filter @autocrm/api build

# ---------- production ----------
FROM node:20-alpine AS production
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@8.15.4 --activate
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml* ./
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api/dist ./apps/api/dist

RUN pnpm install --prod --frozen-lockfile=false
RUN cd packages/database && pnpm prisma:generate

EXPOSE 3001
USER node
CMD ["node", "apps/api/dist/server.js"]
