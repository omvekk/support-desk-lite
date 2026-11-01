# API 开发

复制 .env.example 为 .env.local，启动 `compose.dev.yaml` 中的 PostgreSQL，执行根目录 corepack pnpm dev 或 corepack pnpm --filter @repo/api dev。
固定应用路径加载，不依赖 cwd；生产仅接受进程环境。WEB_ORIGIN、BETTER_AUTH_URL、BETTER_AUTH_SECRET 和 DATABASE_URL 必填。
构建后使用 corepack pnpm --filter @repo/api start。
Better Auth 的 Drizzle 表结构由 `packages/db` 管理；首次启动前应用生成的迁移。
参见 [配置契约](../../docs/environment.md)。
