# Multi-stage build tuned for Aliyun 2C2G ECS (Node 24 + built-in node:sqlite + static dist bundles)
FROM node:24-slim AS builder

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json packages/shared/
COPY apps/server/package.json apps/server/tsconfig.json apps/server/tsup.config.ts apps/server/
COPY apps/portal/package.json apps/portal/tsconfig.json apps/portal/vite.config.ts apps/portal/index.html apps/portal/
COPY apps/me/package.json apps/me/tsconfig.json apps/me/vite.config.ts apps/me/index.html apps/me/

RUN pnpm install --frozen-lockfile

COPY packages/shared/src packages/shared/src
COPY apps/server/src apps/server/src
COPY apps/portal/src apps/portal/src
COPY apps/portal/public apps/portal/public
COPY apps/me/src apps/me/src
COPY apps/me/public apps/me/public

RUN pnpm --filter @viikly/shared build \
  && pnpm --filter @viikly/server build \
  && pnpm --filter @viikly/portal build \
  && pnpm --filter @viikly/me build

# Runtime Stage: ultra-lean Node 24 API + synced static assets for Nginx volume sharing
FROM node:24-slim AS runtime

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3100
ENV DATA_DIR=/var/lib/viikly
ENV UPLOAD_DIR=/var/lib/viikly/uploads

WORKDIR /opt/viikly/server

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/server/package.json ./package.json
COPY --from=builder /app/apps/server/dist ./dist
COPY --from=builder /app/apps/server/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist /app/packages/shared/dist
COPY --from=builder /app/apps/portal/dist /opt/viikly/static/portal
COPY --from=builder /app/apps/me/dist /opt/viikly/static/me

RUN mkdir -p /var/lib/viikly/uploads /var/www/viikly/portal /var/www/viikly/me

EXPOSE 3100

# On container start, publish freshly built portal/me static bundles into shared /var/www/viikly volume, then start API
CMD ["sh", "-c", "cp -r /opt/viikly/static/portal/. /var/www/viikly/portal/ && cp -r /opt/viikly/static/me/. /var/www/viikly/me/ && exec node /opt/viikly/server/dist/index.js"]
