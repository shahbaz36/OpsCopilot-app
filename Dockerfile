FROM oven/bun:1.3.2-alpine

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN bun install --production

# Copy runtime server and shared contracts
COPY packages/contracts packages/contracts
COPY apps/server apps/server

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["bun", "run", "start"]
