# The watch party server as one small file. Build it from the repo root:
#   docker compose -f deploy/compose.yaml build
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# esbuild comes with tsx. mongodb looks for optional extras that are not installed, and works without them.
RUN npx esbuild realtime/index.ts --bundle --platform=node --target=node24 --format=esm \
  --outfile=realtime.mjs --log-level=error \
  --external:@mongodb-js/zstd --external:kerberos --external:@aws-sdk/credential-providers \
  --external:gcp-metadata --external:snappy --external:socks --external:aws4 --external:mongodb-client-encryption \
  --external:bufferutil --external:utf-8-validate \
  --banner:js="import { createRequire } from 'node:module'; import { dirname as __d } from 'node:path'; import { fileURLToPath as __f } from 'node:url'; const require = createRequire(import.meta.url); const __filename = __f(import.meta.url); const __dirname = __d(__filename);"

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/realtime.mjs ./
USER node
EXPOSE 4200
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch('http://localhost:4200/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "realtime.mjs"]
