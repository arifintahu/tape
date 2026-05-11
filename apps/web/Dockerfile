# Tape web — Next.js 14 (App Router). Multi-stage build using the
# `output: "standalone"` tracer so the runtime image only ships the files the
# server actually loads.

ARG NODE_VERSION=20-alpine

# ── deps ──────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS deps
RUN apk add --no-cache libc6-compat \
    && corepack enable \
    && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

# Copy only the manifests so a code-only edit keeps node_modules cached.
COPY package.json pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/
# Optional packages referenced by the workspace — make pnpm aware of them so
# `--filter @tape/web...` resolves but skip their installs since web doesn't
# import them.
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/sdk/package.json ./packages/sdk/
COPY services/listener/package.json ./services/listener/
COPY services/demo/package.json ./services/demo/

RUN pnpm install --filter @tape/web... --no-frozen-lockfile

# ── builder ───────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS builder
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/web/node_modules ./apps/web/node_modules
COPY package.json pnpm-workspace.yaml ./
COPY apps/web ./apps/web

ENV NEXT_TELEMETRY_DISABLED=1
RUN cd apps/web && pnpm build

# ── runtime ───────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# `output: "standalone"` produces a self-contained server bundle.
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

# The standalone output puts server.js inside apps/web because of monorepo paths.
CMD ["node", "apps/web/server.js"]
