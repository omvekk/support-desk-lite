# API 开发

复制 .env.example 为 .env.local，启动 `compose.dev.yaml` 中的 PostgreSQL，执行根目录 corepack pnpm dev 或 corepack pnpm --filter @repo/api dev。
固定应用路径加载，不依赖 cwd；生产仅接受进程环境。WEB_ORIGIN、BETTER_AUTH_URL、BETTER_AUTH_SECRET 和 DATABASE_URL 必填。
构建后使用 corepack pnpm --filter @repo/api start。
Better Auth 的 Drizzle 表结构由 `packages/db` 管理；首次启动前应用生成的迁移。
先用 `corepack pnpm exec turbo run build --filter=@repo/api` 构建 API 及其工作区依赖，再运行 `corepack pnpm --filter @repo/api seed:demo`。它会为当前 `DATABASE_URL` 幂等创建四个公开展示账号、一个不公开的隔离 Customer、覆盖工单状态/分类/优先级/分配/对话/内部备注和已完成 AI 结果的中文与英文虚构工单，以及中文与英文知识库样例。离线分块只为 `indexState` 为 `available` 且提供了内容分段的样例生成；Internal Knowledge 不进入面向客户回复的检索。Seed 是离线初始化，不需要 Redis 或 Worker；确定性演示向量只写入固定 Demo activation，检测到管理员默认项或 activation 时跳过演示索引初始化。Seed 不清空既有数据、不重复创建这些 fixture，也不调用 AI。公开演示账号使用 `support-demo` 密码；隔离账号的密码由服务端 Better Auth secret 派生，不输出在日志或页面中。Seed 不会重置已有账号的 Disabled 状态。完整启动顺序见根目录 README。
登录 API 只开放 `POST /api/auth/sign-in/email`、`GET /api/auth/get-session` 和 `POST /api/auth/sign-out`。Better Auth 的注册、资料、凭证、账户链接和会话管理端点由 `disabledPaths` 与 API HTTP 入口 allowlist 双重拒绝；新增端点时需显式审查，不得默认转发。
参见 [配置契约](../../docs/environment.md)。
