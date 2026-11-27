# Support Desk Lite 实施记录（2026-11-27）

## 基线

- 开始时位于 `develop`，HEAD 为 `0872863`，工作树干净。
- 沿用已确认的 Final Spec、架构、ADR 和原型约定；未改变产品业务规则。

## 第一批：恢复 API 契约

- 在 JSON 解析边界记录真实解析失败，让正式 OpenAPI 路由将损坏 JSON 返回为 `400 / INVALID_JSON`；可解析但 Schema 无效仍返回 `400 / VALIDATION_ERROR` 和规范化字段错误。分类不依赖 Hono 异常文案，也不提前读取请求体。
- 使用 Hono `requestId({ limitLength: 0 })` 忽略来访请求 ID，由服务端生成 ID；响应头和响应体中的 ID 保持一致。
- 更新正式组合路由对损坏 JSON 的契约断言。
- 验收：全套 API 测试通过；覆盖 CORS、请求 ID、认证/授权路径、Schema 错误和解析错误。

## 第二批：复用后端依赖

- 两类 BullMQ 队列与 Worker 共用 Redis URL 配置，传递 `url` 和 `maxRetriesPerRequest: null`，由 BullMQ/ioredis 解析 Redis/Rediss、凭证、库号及 URI 查询参数。
- 三个 analyzer 直接消费 `Output.object()` 已验证的 `result.output`，保留截断拒绝和错误分类。
- Embedding 使用 `wrapEmbeddingModel` 限制每批 20 条，由 `embedMany` 以最多 2 个并发调用处理；保留逐请求超时、关闭 SDK 重试、数量/维度校验和结果顺序。45 条模拟输入验证按 20/20/5 分批并保持输出顺序；并发上限测试通过。
- 公开知识检索改用 Drizzle `cosineDistance()`，保留可见性、发布版本、索引批次、激活版本、阈值、排序、数量限制和入口向量校验。
- 验收：隔离 PostgreSQL/Redis 集成测试通过，包含真实队列 Worker、索引发布与向量检索用例。

## 第三批：复用前端依赖

- 知识文章详情查询仅在管理视图处于索引 `pending` 或 `processing` 时每 3 秒轮询，并保留后台标签页轮询和已有缓存失效。
- 文章编辑器与分类创建/重命名迁移到 React Hook Form + Zod resolver。文章保存成功时推进默认值基准；若用户在请求期间继续输入，保留当前内容和脏状态。
- 新增客服、编辑客服、重置密码和供应商表单通过共享 `DialogContent.initialFocus` 设置焦点，移除延时 `setFocus()`。
- 回复发送菜单迁移到 Base UI Menu。设置 `modal={false}` 允许外点收起，Esc 由组件处理；菜单项选择后保持打开，校验或发送失败可重试，成功后关闭并保留两类发送 intent 的既有行为。
- 验收：浏览器通过 17 项受影响场景：客服管理 11 项、文章编辑中输入 1 项、分类管理 2 项、回复菜单/状态 intent 1 项、文章发布与 Redis 索引 1 项、供应商表单 1 项。覆盖中英文、宽屏/390px 窄屏、初始焦点、草稿保留、外点和 Esc 收起、发送失败重试及成功发送。

## 验证结果

- `corepack pnpm lint`：通过；Biome 输出 15 条既存警告，位于知识检索校准测试和 Provider 验证代码，本次文件无 lint 错误。
- `corepack pnpm typecheck`：通过，7 个任务成功。
- `corepack pnpm test`：通过；contracts 42 项、API 458 项、Web 94 项通过。按 Agent Management Spec 跳过 2 项 Better Auth 限流客户端来源专项测试。
- `corepack pnpm build`（`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410`）：通过，4 个任务成功。
- Playwright 浏览器 E2E 使用隔离 PostgreSQL/Redis 和临时关闭 Better Auth 限流的隔离 API；验收后已移除临时覆盖。最终 API 源码恢复为 `createAuth(database.db, apiEnv)`，交付配置不含限流绕过。
- 浏览器测试暴露并修复了 Base UI Menu 默认 modal 会阻断外点操作的问题；另外更新了两条过期 E2E 文案/种子数据断言，没有改变产品行为。

## 终审修正（2026-11-27）

- Redis URL 先经 WHATWG URL 规范化后交给 BullMQ，并从 URI 查询中移除 `maxRetriesPerRequest`，以保留 BullMQ Worker 的 `null` 重试设置；其他查询参数继续传递。锁定的 ioredis 5.11.1 实测确认大写 `REDISS://` 不启 TLS、查询参数会优先于选项对象；修正后 Rediss、凭证、库号、`connectTimeout` 和 `null` 重试均按预期解析。
- Embedding 模型中间件在每次 SDK batch 返回后立即检查向量数量和维度，错误 batch 会以 `invalid_response` 终止，不再发起后续 batch；`embedMany` 的 20 条上限、2 并发、逐次超时、顺序和关闭重试保留。
- 索引轮询改为编辑器显式启用，管理员阅读页不再在索引待处理时轮询，避免后台请求失败覆盖已加载的 Published Content。
- 新增 Redis URL 与 45 条 Embedding 回归测试，以及阅读页轮询失败浏览器回归。红测分别复现了 TLS/重试覆盖、第三批 503 掩盖首批向量错误、阅读页出现第二次请求；修正后针对测试通过。
- 修正后验收：`corepack pnpm lint`（15 条既存警告，无错误）、`corepack pnpm typecheck`、带隔离 PostgreSQL/Redis 的 `corepack pnpm test`（463 项通过）、`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`（4 个任务通过）。Playwright 阅读页回归与编辑器发布索引流程均通过（2 项）。

## Redis URL 查询参数复核（2026-11-27）

- 锁定的 ioredis 5.11.1 在 Node 26.13.1 上复现 `connectTimeout` 字符串导致的本地 TCP `ERR_INVALID_ARG_TYPE`；同一探针确认 `tls=` 可覆盖 Rediss TLS，`db` 和 `port` 查询项会覆盖原有 DB 0 / 默认端口。
- 查询参数现在仅允许数值 `connectTimeout`（1–2147483647）与 `family`（0、4、6）；两者转成数值连接选项。`maxRetriesPerRequest` 查询值丢弃并保持 BullMQ 的 `null`；`tls`、`db`、`port` 及其他未支持参数拒绝。连接目标仍由 URL protocol、host、port 和路径中的 DB 决定，省略端口/DB 时分别沿用 6379/0。规则记录于 `docs/environment.md`。
- 17 项 Redis URL 测试覆盖允许、拒绝、重复和边界参数。使用锁定版 ioredis 与隔离 Redis 实测 `PING -> PONG`；Rediss TLS、路径 DB、默认端口/DB、超时数值类型、family 和重试设置均符合预期。
- 本轮验收：lint 通过（15 条既存警告）、typecheck 通过、contracts 42 项 / API 474 项 / Web 94 项测试通过、build 4 个任务通过。
- 全量测试首次暴露一条既有 PostgreSQL 集成断言依赖未排序查询的返回顺序；单文件重跑通过后，将断言改为无序集合校验。最终全量 API 474 项通过。

## `ed3580f` 后复核修正（2026-11-27）

- 未知 Redis 查询参数现在返回固定配置错误，只列出由 allowlist 生成的 `connectTimeout` 和 `family`；不会把 URL 解码后的参数名写入启动日志。新增 `%0A` 参数名回归测试，先复现换行回显，再验证固定文案。
- 重提交集成测试保留无序记录校验，并明确断言响应的 `submissionId` 与旧失败记录 ID 不同，防止旧 ID 误通过重复匹配。
- 验收：lint 通过（15 条既存警告）、typecheck 通过（7 个任务）、隔离 PostgreSQL/Redis 全量测试通过（contracts 42、API 475、Web 94），build 通过（4 个任务）。Redis 单测 18 项和重提交集成 11 项也单独通过；隔离服务已清理。
