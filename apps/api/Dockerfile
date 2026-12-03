FROM node:26-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /repo
RUN npm install --global corepack@0.36.0 && corepack enable

FROM base AS build
COPY . .
# Runtime packages include optional native accelerators with JavaScript fallbacks.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --ignore-scripts
RUN pnpm exec turbo run build --filter=@repo/api...
RUN pnpm --filter @repo/api --prod deploy /prod/api --ignore-scripts

FROM base AS maintenance
COPY . .
# Drizzle Kit loads drizzle.config.ts with esbuild. esbuild selects its
# platform binary in an install script, so this stage must not use
# --ignore-scripts. The store stays on the cache mount and out of the image.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --filter @repo/db... --no-include-workspace-root \
  && rm -rf /root/.cache/node/corepack
ENV NODE_ENV=production
WORKDIR /repo/packages/db
USER node
CMD ["node", "node_modules/drizzle-kit/bin.cjs", "migrate", "--config", "drizzle.config.ts"]

FROM node:26-bookworm-slim AS runner
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4000
WORKDIR /app
COPY --from=build /prod/api ./
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
