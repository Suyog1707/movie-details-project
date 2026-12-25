# The party server, the database gateway and the table setup, each as one file.
# deploy/compose.yaml builds it and chooses which one to run.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# esbuild comes with tsx. pg-native, bufferutil and utf-8-validate are optional extras we do not use.
RUN npx esbuild party=realtime/index.ts gateway=gateway/index.ts db-setup=scripts/db-setup.ts \
  --bundle --platform=node --target=node24 --format=esm --outdir=out --out-extension:.js=.mjs --log-level=error \
  --external:pg-native --external:bufferutil --external:utf-8-validate \
  --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/out ./
COPY drizzle ./drizzle
USER node
