# 工程规则

## 开发前上下文

- 实现或评审 Support Desk Lite 时，先读取当前[票据](.scratch/support-desk-mvp/issues/)、其前置票据的完成记录、[Final Spec](.scratch/support-desk-mvp/spec.md)、[架构说明](docs/architecture.md)、[领域词汇](GLOSSARY.md)和相关 [ADR](docs/adr/)。票据是交付切片，不能替代完整 Spec。
- 涉及页面、文案或交互时，必须读取 [DESIGN.md](DESIGN.md#当前原型与验收)和当前票据的原型映射，查看对应 HTML、共享样式和交互脚本。在浏览器中对照已覆盖的场景，原型缺失的状态用正式应用的测试环境验收。
- 产品范围和业务规则以 Final Spec 为准；工程边界以本文件、架构和 ADR 为准；视觉与交互细节以 DESIGN.md 为准，HTML 原型提供具体参考。原型的演示数据、URL 参数和存储方式不覆盖正式方案。发现冲突时明确指出并按上述职责处理，不能凭原型扩大业务范围或自行重新设计。

## 目录边界

- `apps/web` 负责 Next.js 页面和浏览器交互；`apps/api` 负责 Hono HTTP 路由、校验、错误和服务端数据访问。
- `apps/api/src` 的目录划分遵循[架构说明](docs/architecture.md)：入口模块保留在根层，其他模块按明确职责归组，避免把语义不明的 `lib/` 用作默认收纳目录。业务 HTTP 路由按模块归属：`tickets/`、`agents/`、`analysis/`、`overview/` 拥有各自的子路由、路由契约、OpenAPI 元数据和 handler；`auth/` 负责当前身份与 Better Auth 入口，`health/` 负责探活；`app.ts` 只负责初始化、全局中间件、错误处理、显式组合和 OpenAPI 文档/参考入口。
- `apps/web/src` 业务代码按 `features/auth`、`features/tickets`、`features/agents`、`features/overview` 归组：每个 feature 拥有自己的请求、查询、缓存键与失效策略、交互 Schema 和业务视图。通用 HTTP 传输/响应解码留在 `lib/api/`，通用 UI 基础组件留在 `components/ui/`，工作台导航与共享外壳留在 `components/`；页面只负责路由与 Server/Client 边界。
- `packages/contracts` 只放 API 与客户端之间共享的 Zod Schema、DTO 和推导类型；Web 专用表单或路由搜索 Schema 放在 `apps/web`。`packages/db` 只放 Drizzle Schema、数据库客户端及迁移配置。
- PostgreSQL 只能由 API 运行时访问。Web 页面和浏览器模块不得导入 `@repo/db`、数据库驱动或连接配置。
- 新增客户端时复用 Hono API 与 `packages/contracts`；按实际需要新增 `apps/`，不预建小程序或微服务。

## 类型和调用

- 在 `packages/contracts` 中定义 API 与客户端共同使用的请求、响应 Schema，并通过 `z.infer` 导出对应类型；只用于 Web 本地交互的表单和路由搜索 Schema 放在 `apps/web`。
- 业务路由契约和 handler 定义在所属模块的子路由中，由 `apps/api/src/app.ts` 使用 OpenAPI 感知的 `OpenAPIHono.route()` 显式组合；不要把具体业务 handler 重新集中到 `app.ts`，也不要在 OpenAPI 路由与根应用之间插入丢失注册信息的普通 Hono 层。每个业务子路由必须自行配置现有 `apiValidationHook`，不能依赖根应用的默认 hook 传递到子路由。
- 各模块以挂载前缀组织路径：`app.ts` 将子路由挂到 `/api/v1`，子路由只声明该前缀之后的路径；挂载前缀与子路由路径共同决定唯一有效 URL，不得重复注册同一 operation。全局中间件（request ID、CORS、错误边界、Better Auth allowlist）保留在根应用，路由级认证/授权/只读中间件留在所属子路由并保持顺序与作用范围。
- Web 通过 `import type` 从 `@repo/api/rpc` 获取完整组合后的 Hono RPC 路由类型，再用 Hono 客户端发请求。组合过程必须保留请求/参数/响应推导，不得用宽泛返回类型、cast 或 `any` 抹除子路由类型；全局错误处理不会自动扩展每条路由的 RPC 错误联合类型，错误契约仍需逐路由显式声明。
- 服务端秘密只在 API 环境读取。`NEXT_PUBLIC_*` 变量是公开值，不得放入密钥、连接串或令牌。
- API 负责身份认证和业务授权；前端路由守卫只提供导航体验。

## 依赖和架构

- 使用 Node 26 LTS 和 Corepack；Node 25 及更高版本需从 npm 单独安装 Corepack。通过根目录 `packageManager` 固定 pnpm 版本与完整性摘要。提交 `pnpm-lock.yaml`，升级依赖时验证 peer 依赖、Node 要求和 workspace 构建。
- pnpm 12 的项目设置写入 `pnpm-workspace.yaml`；`.npmrc` 仅用于认证和 registry 配置。保留一天的依赖发布等待策略，只有确需立即跟随最新稳定版的依赖才加入 `minimumReleaseAgeExclude`，并记住例外按包名应用于所有版本。
- 仅在确认依赖构建脚本的必要性后，才通过 `allowBuilds` 授权；依赖附带的 Agent Skills 默认不审批。
- Drizzle ORM 保持 `1.0.0-rc.5`，除非任务明确批准修改该决策；Drizzle Kit 必须与其 peer 兼容。
- 新依赖应有当前代码中的明确用途，并通过实际类型检查或最小运行示例验证兼容性。
- 保持模块边界清楚、实现直接。只有具体需求证明必要时，才添加 Repository、Service、Factory、DI、共享 UI 包或其他通用抽象。
- Next.js 页面按实际需求选择服务端组件和客户端组件。

## 修改后的检查

- 客服管理的人工评审、逐票 Review 和自动化验证在隔离 API 上关闭 Better Auth 限流，跳过限流专项测试。功能验收通过后、合并前恢复限流并核对交付配置。见 [客服管理 Spec](.scratch/agent-management/spec.md#review-and-merge-readiness)。
- 运行 `corepack pnpm lint`、`corepack pnpm typecheck`、`corepack pnpm test` 和 `corepack pnpm build`，并修复本次修改引入的问题。
- 修改数据库 Schema 时，运行 `corepack pnpm --filter @repo/db db:generate`；只有配置了目标 PostgreSQL 后才运行迁移。
- 修改 Dockerfile、workspace 依赖或生产启动方式时，分别构建受影响的镜像并验证启动入口。
- 保持 strict TypeScript，不使用 `any` 或关闭检查来绕过边界错误。Biome 是唯一的格式化和代码检查工具。
- 已确认的框架、数据访问和依赖策略只在出现可复现的兼容或产品需求时调整，并同步更新架构文档。

## Agent skills

### Issue tracker

问题和规格文档保存在 `.scratch/<feature>/`。See `docs/agents/issue-tracker.md`.

### Triage labels

使用默认的五个标签：`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`。See `docs/agents/triage-labels.md`.

### Domain docs

Domain docs 使用根目录的 `GLOSSARY.md` 和 `docs/adr/`，布局为 single-context。See `docs/agents/domain.md`.

## 语言规则

- 与用户的需求访谈、问题确认、技术解释、进度报告和 Review 结论默认使用自然的简体中文。
- 代码标识符、文件路径、API 名称、命令及需要精确引用的技术名称保持原样。
- Mattskills 规定的结构化字段、状态值、标签、固定标题和格式约定保持原样。
- 不翻译或修改 Mattskills 原始 SKILL.md 和官方模板；模板允许填写的自由文本可根据项目语言约定编写。
- 由 Mattskills 技能生成的 Spec、Tickets、ADR、Glossary 等项目工件，默认沿用对应技能的输出语言及其模板约定；不因交互语言或仓库其他文档的语言自动翻译、改写或创建双语副本，用户明确指定语言时除外。
