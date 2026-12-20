FROM oven/bun:1.3.2-alpine

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY --chown=bun:bun package.json bun.lock ./
COPY --chown=bun:bun apps/server/package.json apps/server/package.json
COPY --chown=bun:bun apps/web/package.json apps/web/package.json
COPY --chown=bun:bun packages/contracts/package.json packages/contracts/package.json

RUN bun install --frozen-lockfile --production --filter server

# Copy runtime server and shared contracts
COPY --chown=bun:bun packages/contracts packages/contracts
COPY --chown=bun:bun apps/server apps/server

ENV NODE_ENV=production
ENV PORT=8080

USER bun

EXPOSE 8080

CMD ["bun", "run", "apps/server/server.js"]
