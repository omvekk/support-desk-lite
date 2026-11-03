FROM node:26-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /repo
RUN npm install --global corepack@0.36.0 && corepack enable

FROM base AS build
COPY . .
# Runtime packages include optional native accelerators with JavaScript fallbacks.
RUN pnpm install --frozen-lockfile --ignore-scripts
RUN pnpm exec turbo run build --filter=@repo/api...
RUN pnpm --filter @repo/api --prod deploy /prod/api --ignore-scripts

FROM node:26-bookworm-slim AS runner
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4000
WORKDIR /app
COPY --from=build /prod/api ./
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
