# 架构说明

实施入口为 [AGENTS.md](../AGENTS.md)、[Final Spec](../.scratch/support-desk-mvp/spec.md)与[已发布票据](../.scratch/support-desk-mvp/issues/)。页面与交互按 [DESIGN.md](../DESIGN.md#当前原型与验收)查阅当前 HTML、共享资源和状态验收方式。正式运行边界以本文及对应 Spec 为准。

## 依赖关系

```text
Next.js Web ── HTTP + Hono RPC types ──> Hono API ──> Better Auth / Drizzle ──> PostgreSQL
      └────────── contracts ────────────────┘
```

`apps/web` 使用 Next.js App Router 提供 Server Components 和 Client Components；`apps/api` 是独立 HTTP 后端，负责校验、错误、CORS 和数据库访问。`packages/contracts` 包含共享 Zod Schema 和类型；Web 专用交互 Schema 留在 Web。`packages/db` 提供 Drizzle Schema、数据库客户端和迁移配置，只有 API 运行时访问数据库。

Web 保留脚手架启用的 Cache Components、React Compiler 和 Tailwind CSS。首页的动态 API 请求位于 Suspense 边界内，静态内容可先渲染；请求结果按请求流式返回。

API 在 `apps/api/src/app.ts` 中初始化应用、注册全局中间件与错误处理，并用 OpenAPI 感知的 `OpenAPIHono.route()` 显式组合各业务子路由；`@repo/api/rpc` 导出完整组合后的 `ApiApp` 类型入口。Web 使用 `import type` 和 `hono/client` 的 `hc<ApiApp>` 发起 HTTP 请求，不引入 API 运行时。Better Auth 处理 `/api/auth/*`，Drizzle schema 与迁移位于 `packages/db`。共享 Schema 用于校验业务响应；全局错误响应通过共享错误 Schema 校验，因为 Hono 的全局错误处理不会自动进入每条路由的 RPC 响应联合类型。

API 源码按职责归组：`app.ts`、`server.ts`、`rpc.ts` 和运行时 `env.ts` 保留在 `src/` 根层；`app.ts` 只负责应用初始化、全局中间件、错误处理、子路由组合以及 OpenAPI 文档和 Scalar 参考入口，不定义具体业务 handler。业务子路由由模块拥有：`tickets/` 包含列表、创建、详情、分配、字段、会话与生命周期子路由，`analysis/` 拥有手动分析重提交路由与入队实现，`overview/` 拥有概览路由；`knowledge/` 拥有知识分类等知识域 HTTP 路由；`auth/` 拥有当前身份路由及 Better Auth 入口，`health/` 拥有版本化健康探针和基础设施探活，`providers/` 拥有 AI Assistant 供应商配置、默认项激活、Embedding 重建摘要与出站地址安全边界。Better Auth 配置位于 `auth/`，Hono HTTP 响应与校验辅助模块位于 `http/`，环境解析位于 `config/`。新增目录应对应清晰职责，不使用语义宽泛的 `lib/` 作为通用收纳目录。Ticket 业务实现位于 `tickets/`：完整详情读取负责角色化 DTO、事件与 AI 数据；写命令的预检使用轻量资源读取，只返回工单身份、Customer、Assignee 和生命周期状态。五个 HTTP 写命令预检（Public Reply、Internal Note、状态变更、关闭 Resolved 工单与 AI 重分析）使用该读取器；字段与负责人命令的 handler 不经过预检读取器，而是在自身事务内重新读取、执行 CASL 检查并条件写入。

Web 业务代码按既有功能归组在 `apps/web/src/features/`：`auth/` 负责登录、当前身份查询、账号缓存清理、退出后的角色默认页；`tickets/` 负责工单请求、查询、缓存键与失效策略、交互 Schema 和 Customer/Support 共享的业务视图；`overview/` 负责概览请求与视图；`knowledge/` 负责知识分类的请求、查询、缓存键、交互 Schema 与管理视图；`ai-assistant/` 负责 AI Assistant 供应商与向量设置页面的请求、查询、错误映射、表单 Schema 和业务视图。通用 HTTP 传输、响应解码和错误类型位于 `apps/web/src/lib/api/`，不包含任何业务请求。通用 UI 基础组件位于 `apps/web/src/components/ui/`，工作台导航、语言切换、本地日期和查询 Provider 等共享外壳位于 `apps/web/src/components/`。页面仍只负责路由和 Server/Client 边界，功能代码从 `features/` 导入共享 UI 与基础设施，共享模块不反向依赖具体业务视图。共享工作台外壳可以消费 `features/auth` 的身份基础设施（账号缓存、当前身份查询与 auth client），但不得依赖任何业务视图；feature → shared 仍是方向规则，且不产生循环依赖。

工单缓存键由 `features/tickets/query-keys.ts` 统一提供：列表前缀、按用户与查询参数隔离的列表页、详情、消息和可分配 Agent 均使用命名键；`invalidateTicketLists()` 与 `invalidateTicketData()` 封装写操作后的刷新范围，调用方不再自行拼接前缀或截取位置数组。概览保留既有的 `["tickets", userId, "overview"]` 缓存身份并归 `features/overview` 所有。`features/auth/account-cache.ts` 在登录与退出身份边界清理全部账号相关缓存。

工单详情在 `features/tickets/components/detail/` 内按职责拆分：`ticket-detail-workspace` 只协调详情查询结果、回复/状态 intent、关闭弹窗和 Customer/Support 两种布局；`use-ticket-detail-data` 拥有当前身份、详情/消息/可分配 Agent 查询、时间线合并与手动刷新；`use-ticket-lifecycle-actions` 拥有状态、关闭和 AI 重分析写操作；`use-ticket-field-actions` 拥有分类/优先级/负责人写操作及其 pending 选择；`use-copy-ticket-link` 封装剪贴板回退。头部、时间线、信息属性、字段确认、关闭弹窗和错误视图分别独立，展示组件不持有请求状态。对话组件位于 `components/conversation/`，Public Reply 与 Internal Note 的独立页面本地草稿仍保存在各自表单组件内；AI 面板位于 `components/analysis/`。详情路由继续通过同名 `TicketDetailLoading` 与 `TicketDetailWorkspace` 导入面使用这些模块。

工单列表视图位于 `features/tickets/components/list/`：页面外壳只组合 Customer Portal 与 Support Desk 布局；`use-ticket-list-filters.ts` 拥有编辑值与已应用筛选、300ms 搜索防抖、重置、分页状态及角色投影后的请求参数，`use-ticket-list-result.ts` 拥有列表查询及计数/结果快照；筛选控件、状态计数、表格与门户行、空状态、页脚和分页为独立展示模块。列表快照的 scope key 有意不包含状态（计数额外不包含页码），以在新页面加载或失败时继续显示上一份计数与结果；这些语义属于既有交互契约，不因拆分改变。

## Web 数据与表单方案（已实现）

采用 TanStack Query（`@tanstack/react-query`）管理客户端服务端状态，采用 React Hook Form（`react-hook-form`）和 `@hookform/resolvers/zod` 管理表单。各层职责如下：

| 层                             | 职责                                                                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Server Components              | 页面结构与服务端渲染，按需通过内部地址访问 Hono 完成当前请求的初始读取，传递当前请求的认证上下文；不直接访问数据库或承担业务授权 |
| Hono RPC 与请求封装            | 类型安全的 HTTP 调用、共享响应校验和错误解析；浏览器使用公开 API 地址和既有认证凭据                                              |
| TanStack Query                 | 浏览器内的工单查询、缓存、详情轮询、mutation 状态及操作成功后的数据刷新                                                          |
| React 本地状态                 | 弹窗开关、消息类型等临时交互状态；回复草稿属于页面本地表单状态，不放入服务端数据缓存                                             |
| React Hook Form + Zod Resolver | 表单值、输入校验、字段错误及提交状态；API 请求 Schema 复用 contracts，Web 专用 Schema 留在 Web                                   |

服务端组件与客户端组件按页面实际需求选择，不把全部页面强制改为客户端组件。TanStack Query 补充 Hono RPC 的浏览器数据生命周期管理，不替代 HTTP 传输，也不在 Server Components 中另建一套浏览器查询缓存。所有业务操作仍由 Hono API 验证和执行。

查询缓存按登录用户和查询参数隔离；退出登录或切换账号时清理旧账号业务缓存，防止旧请求完成后将数据重新写入新会话。Public Reply 与 Internal Note 使用独立的页面本地表单状态，轮询及查询刷新不能清空或覆盖草稿，不增加服务端草稿持久化或跨设备同步。写操作成功后刷新相关查询，首版不做复杂乐观更新。

### 登录与退出状态

- 登录页使用明确的检查会话、可填写、提交中、跳转中和会话检查失败状态。选择演示账号只填值；提交中和跳转中禁止重复登录或切换账号。错误密码与网络失败分别提示，保留已填内容。
- 初次进入登录页时检查 Better Auth 会话；已有会话再用 `/api/v1/me` 确认 Active 身份及角色。临时网络失败只提供重试，不自动退出有效会话。服务器明确拒绝的失效身份清理后恢复登录表单。
- 登录提交按“认证 → `/api/v1/me` 身份匹配 → 角色默认页”执行。已认证但身份校验失败时先结束该会话，避免可选账号表单与未清理的认证 Cookie 并存。无法确认会话时保留重试入口。
- 登录或退出成功使用 `window.location.replace` 完整加载目标文档，让身份变更跨越新的页面生命周期，清除 Next.js 页面缓存中上一账号的组件状态。普通工作台导航、语言切换和数据刷新继续沿用现有客户端机制。
- 退出接口成功即完成退出，不再根据随后自动刷新的本地会话快照判定失败。清理账号查询缓存后回登录页，期间保持退出按钮锁定；接口失败才留在工作台显示可重试的退出错误。身份边界直接清理查询缓存，不额外调用 `cancelQueries()` 或等待请求取消；不增加用户确认、取消或额外进入工作台步骤。

确有跨组件客户端状态需求、需要共享 store 时采用 Zustand（`zustand`），不为选型提前安装依赖或建立全局 store。组件内部状态继续留在本地，不在 Zustand 中重复保存 TanStack Query 的服务端数据、Better Auth 会话、React Hook Form 表单值或 next-intl 语言状态；保留既定页面草稿边界，不默认增加持久化。若引入 store，须保证请求与用户隔离，并在实施时验证版本及 React/Next.js 兼容性。

共享 API Schema 保留在 `packages/contracts`，仅用于 Web 交互的 Schema 留在 `apps/web`。不建立通用表单生成器，不强制把简单按钮操作包装成表单；服务端校验继续作为权威边界。Web 交互 Schema 与业务视图一起放在所属 feature 内，例如工单列表筛选 Schema 位于 `apps/web/src/features/tickets/`。

## 界面国际化（next-intl 已选定并实现）

全部 P0 页面提供简体中文 `zh-CN` 与英文 `en`，覆盖登录页、Customer Portal 和 Support Desk。保留 `/login`、`/portal/tickets`、`/desk/tickets` 等既有路由，不增加 `/zh`、`/en` 或其他语言前缀页面；客户端可切换语言，无需重新登录。

语言偏好保存在浏览器 Cookie 中，与 Better Auth 账号无关；切换 Customer、Agent、Admin 身份仍保留当前语言。不增加数据库用户语言字段、跨设备同步或语言偏好 API。首次没有已保存偏好时按浏览器的 `Accept-Language` 偏好匹配中文或英文，中文映射为 `zh-CN`，没有匹配项时默认 `en`；用户手动选择并保存后，以该偏好为准。

翻译范围包括导航、标题、按钮、状态/优先级/分类的显示名称，表单标签、占位符与校验错误，空状态、加载状态、操作反馈、确认弹窗，以及 Demo Mode 标识和受限操作反馈。Web 根据稳定 API 错误码映射用户可读的本地化提示，保持错误契约不变，不依赖翻译任意服务端消息。工单标题和描述、公开回复、内部备注及 AI 生成内容保留原文，不提供自动翻译；API 枚举、数据库值和业务规则不随界面语言改变。中英文共用已确认的 `DESIGN.md` 视觉系统，并适应英文文案长度。

五个工单状态统一由 next-intl 翻译资源管理：Open / 待处理、In Progress / 进行中、Waiting Customer / 待客户回复、Resolved / 已解决、Closed / 已关闭。具体名称已确认，不再由各组件自行调整；列表、详情、筛选项、状态变更记录和状态操作入口复用同一套翻译。历史事件保存原始状态值，展示时按当前 UI Locale 翻译，不保存本地化标签。语言切换同步更新各处状态显示，数据库枚举、API 返回值、业务逻辑和用户原始内容保持不变；Resolved 与 Closed 的业务区别及既有状态流转规则继续生效。完整显示名称表见 Spec。

日期、时间、数字和计数随 UI Locale 格式化：中文使用 `zh-CN`，英文使用 `en`，必要时采用 `en-US` 格式约定。统一使用原生 `Intl.DateTimeFormat`、`Intl.NumberFormat`，不额外引入日期国际化库；语言切换只改变显示格式，不改变实际时间、数值或数据库存储。

PostgreSQL 统一保存 UTC 时间，API 返回 ISO 8601 UTC 时间字符串；前端按浏览器本地时区显示，不固定使用 `Asia/Shanghai`，不根据界面语言推断时区，也不新增数据库用户时区字段或独立时区设置。详情等必要场景提供时区说明。Server Components 的运行时区可能不同于浏览器，不能将服务器默认时区当作用户时区；浏览器本地时间隔离在 `LocalDate` 等客户端组件中，以 hydration-safe 的方式渲染，避免首次服务端与客户端输出不一致。测试覆盖服务端与浏览器时区不同的情况。

采用 next-intl 的无语言路由接入方式，使用请求配置与 Client Provider 支持 Server Components 和 Client Components。保持既有 App Router 页面目录，不引入 `[locale]`、`[lng]` 或任何语言路由 Rewrite，包括浏览器不可见的内部 Rewrite；不同时引入 i18next 集成方案。

保留 Cache Components。服务端根据当前请求的语言 Cookie 决定首屏语言，无 Cookie 时沿用已确认的 `Accept-Language` 回退，再初始化一致的客户端翻译。客户端切换语言保持 URL 不变，并正确更新 Server Components。当前实现通过请求级 Cookie、动态渲染及缓存边界处理语言状态，不直接在根布局中随意读取动态请求数据，也不跨用户共享请求级语言状态。`<html lang>` 在首屏和语言切换后均正确；不假定只在 body 内放 Provider 就能解决根元素语言与动态请求数据的关系。

切换语言仅更新界面语言，不重置未提交的表单或 Public Reply / Internal Note 独立草稿，也不视为账号切换。语言选择不承担认证或业务授权职责。测试覆盖两种语言、首次检测与手动偏好优先级、刷新及身份切换后的语言保留、草稿保留、英文布局以及 Cache Components 下的首屏一致性和请求隔离。

实施必须通过以下十项验收：既有 App Router 目录不变；无 `[locale]`、`[lng]`；无语言路由 Rewrite；保留 Cache Components；Cookie 决定服务端首屏语言；客户端切换时 URL 不变；Server Components 正确更新；`<html lang>` 正确同步；未提交表单及两类消息草稿不丢失；生产构建和浏览器测试通过。不得仅凭开发模式或官方示例认定兼容通过，切换实现不能因 Locale key、组件重挂载或表单 reset 丢弃输入。

next-intl 选型已确认并在无语言路由方式下实现；语言资源、请求配置与 Client Provider 保留在 `apps/web/src/i18n/`，登录、工单和概览视图从同一套消息资源取文案。实施与验收记录见已发布票据；不自建复杂国际化框架。详细范围与验收见 [Spec](../.scratch/support-desk-mvp/spec.md)。

## 测试方案（已实现）

保留 Vitest，负责业务规则、Schema、CASL 授权、API、数据库及队列集成测试。事务、行锁、条件更新及负责人变更后的并发权限使用真实 PostgreSQL 验证；BullMQ 重试与失败处理等队列集成行为使用真实 Redis 和 Worker。Playwright 覆盖登录、创建工单、客服处理、Customer 关闭和公开只读等关键用户操作链路，不在浏览器层重复完整业务规则或权限矩阵。

自动化测试中的外部 AI 调用使用确定性 Mock；OpenDesign Cloud 上配置的 DeepSeek V4.1 Flash 兼容性通过单独显式运行的 live check 验证，不作为每次普通测试的前置条件。Mock 仅替代外部调用，不代替数据库或队列集成验证，也不改变正式业务的 AI 实现。

实施已交付独立 `compose.test.yaml`，由 `scripts/test-services.sh` 启动并清理，提供与开发及 Demo 完全隔离的 PostgreSQL、Redis。测试连接、数据、卷、网络及 Compose 资源独立，若发布端口则避免冲突；等待服务就绪后运行迁移、测试数据准备和测试，并提供清理流程。所有初始化及清理仅针对测试资源，保持既有 Demo Seed 不清空业务数据的约定。首版不引入 Testcontainers。

缓存账号隔离、草稿不受刷新影响、表单校验与错误反馈在合适的测试层验证。依赖具体版本、Zod 4/React/Next.js 兼容性和测试文件组织按当前实现维护。已发布票据定义了测试 Compose 和测试代码的交付，均在真实隔离 PostgreSQL/Redis 上执行。

客服管理评审和测试使用关闭 Better Auth 限流的隔离 API，继续通过真实登录验证凭证、会话和授权。应用层依赖 Better Auth 内建限流，交付时检查启用配置。 [客服管理评审与合并要求](../.scratch/agent-management/spec.md#review-and-merge-readiness)

## 授权方案（已实现）

采用最小化 CASL 方案，在完整业务之外展示声明式授权设计。仅引入 `@casl/ability`；版本经现有 workspace 兼容性验证后固定为 v7。Better Auth 继续负责身份认证、用户角色和账号状态，每个账号只有 Customer、Agent、Admin 中的一个固定角色，不提供自定义角色或权限管理功能。

Hono API 内集中定义带类型约束的 Action、Subject 和资源条件，覆盖不同角色的业务动作、Customer 的工单归属和 Agent 的当前负责人权限。资源级授权基于具体工单数据检查，不能仅检查 Subject 类型。Admin 按明确业务动作授权，不使用宽泛的 `manage all`；只有工单所属 Customer 可以确认关闭等既有规则继续生效。写命令的 HTTP 预检使用轻量工单资源读取，只提前映射缺失、越权、Closed 与只读错误；预检不构成写授权保证，实际写入仍在事务内重新读取、加行锁、条件更新并执行 CASL 检查。

Drizzle 显式实现列表、分页和总数查询的资源范围过滤以及数据库条件更新，保持与 CASL 规则一致；不得先读取全部记录再在内存中过滤。负责人变更、Closed 状态及并发写入的正确性继续由数据库条件更新、事务和业务逻辑保证，在实际写入时校验当前权限与业务状态，不依赖旧页面或过期工单对象。Customer 公开响应与内部备注、AI 数据及内部事件的隔离由服务端查询和 DTO 保证，CASL 字段权限不能替代响应裁剪。

前端可依据 API 返回的允许操作信息控制 UI；该信息仅用于交互展示，Hono API 始终是授权的权威执行点。所需响应 Schema 放入 `packages/contracts`，授权规则保留在 API。首版不引入 `@casl/react`、CASL-Drizzle 适配器、动态权限管理后台、共享权限包或通用 Policy Engine。

自动化测试必须覆盖跨 Customer、跨 Agent 访问，负责人变更后的权限失效和并发写入，角色操作边界，以及数据库查询范围、条件更新与 CASL 规则的一致性；继续验证账号禁用、Closed、公开只读模式和响应数据隔离。既有业务规则与错误语义保持不变。决策理由见 [ADR](adr/0002-api-local-casl-authorization.md)，验收边界见 [Spec](../.scratch/support-desk-mvp/spec.md)。

### 客服管理（Ticket 01：Agent 列表）

Agent 账号目录的 `GET /api/v1/agents` 由 API 的 `agents/` 子路由拥有，使用共享 contracts 定义查询、响应和 OpenAPI Schema。查询由 PostgreSQL 限定 `role = agent`，按姓名或邮箱部分匹配，并组合 `all`、`active`、`disabled` 状态；响应只投影 ID、姓名、登录邮箱和状态，不返回角色、凭证或账号总数。Active Admin 在完整业务和 Demo 两种模式都可读取及筛选目录；Demo 的 `BUSINESS_READ_ONLY` 边界只阻止账号、凭证和状态变更。Agent 与 Customer 仍被拒绝访问。授权以服务端会话和部署配置为准，不接受浏览器传来的角色或模式。

Web 的 `/desk/agents` 页面、导航入口、Hono RPC 请求、账号隔离查询缓存、搜索与状态交互以及列表视图归属 `features/agents/`。共享 Support Desk 外壳在 `/api/v1/me` 确认当前账号为 Active Admin 时显示入口，不依赖 `businessWritesAllowed`；Active Admin 在两种部署模式下都可打开页面并读取目录。`businessWritesAllowed` 只控制账号变更动作在最终交互处的 Demo 反馈，API 仍独立执行每项读写授权及只读写入限制。编辑、停用和重新启用已在同一 `agents/` 与 `features/agents/` 模块实现，见下文 Ticket 03–05。Better Auth 继续负责身份、凭证与会话，并沿用现有公开认证入口 allowlist。 [客服管理 Spec](../.scratch/agent-management/spec.md)

### 客服管理（Ticket 02：创建 Active Agent）

`POST /api/v1/agents` 由 API 的 `agents/` 子路由拥有，请求与无凭证响应使用共享 contracts，并在根 OpenAPI 文档中注册。CASL 明确授予 Admin `create AgentAccount`；路由还检查当前账号为 Active Admin 和服务端 `businessWritesAllowed=true`，忽略客户端身份或部署模式输入。邮箱先按小写做全角色、全状态的重复检查，PostgreSQL 的现有唯一约束是并发创建的最终保障。

用户表 `role`、`banned`、`banReason` 和 `banExpires` 使用 Better Auth Admin 插件的原生字段；`admin`、`agent`、`customer` 的能力由插件 `roles` 配置定义，项目仍将可分配角色限制为固定三种，并由 CASL 决定业务访问。对外账号状态是 `banned` 的业务投影：`false` 显示 Active，`true` 显示 Disabled。

创建过程调用 Better Auth 1.7.14 Admin 的公开 `auth.api.createUser` 服务端方法，角色固定为 Agent。邮箱重复检查覆盖所有角色和状态，PostgreSQL 大小写无关唯一索引处理并发冲突并映射为 `409 CONFLICT`。Auth 实例基于当前 Drizzle transaction 创建，插件用户与 credential account 写入共用该事务。响应和后续 Agent 列表只投影 ID、姓名、登录邮箱与业务状态，不返回初始密码或哈希；Better Auth HTTP allowlist 不增加路由。

Web 的 `features/agents/` 拥有创建请求、表单、字段校验、待处理和错误反馈。创建成功后刷新账号列表、清空关键词、选择 All，并突出显示新 Agent。用创建后的真实 Better Auth 凭证登录可立即获得 Agent 身份；现有 Active Agent 查询使其立刻参与 Admin 手动分配与新工单 Round Robin。凭证由 Admin 在应用外交付。

### 首位 Admin 初始化（Demo Mode Ticket 06）

完整业务部署通过 API runner 的 `node dist/auth/initialize-first-admin-cli.js` 在迁移后、启动应用前创建首位 Admin。命令要求交互终端与显式的 `BUSINESS_READ_ONLY=false`，并在接收密码前拒绝已有 Admin；事务内再次检查已有 Admin 和跨角色、大小写无关的邮箱唯一性。首位账号尚无 Admin 会话，因此 CLI 在 transaction-scoped Better Auth 实例上调用公开的 `auth.api.createUser` 服务端方法，不传入会话 headers；该方法统一创建用户和标准 credential，并与外层事务原子提交。写入失败会回滚账号和凭证。CLI 不新增 Better Auth HTTP 入口，已有登录、退出和 session-check allowlist 保持不变。

### 客服管理（Ticket 03：编辑资料与重置凭证）

`PATCH /api/v1/agents/{agentId}` 与 `POST /api/v1/agents/{agentId}/password` 继续由 `agents/` 子路由拥有。CASL、Active Admin 检查、完整业务模式检查和 Agent 目标角色检查仍在 Hono 业务入口执行。资料更新调用公开 `auth.api.adminUpdateUser`；只改姓名时不撤销会话，邮箱实际变化后在同一 Drizzle transaction 内调用 `auth.api.revokeUserSessions`。密码重置调用 `auth.api.setUserPassword` 并在同一事务内撤销所有会话。大小写无关邮箱重复检查和唯一索引属于 Support Desk 业务约束；任何失败都回滚资料、凭证和会话变化。创建事务、编辑事务和邮箱冲突不再使用登录竞态 advisory lock、独立锁池或退避重试。

Better Auth Admin 插件负责邮箱和密码凭证变更及其服务端会话撤销；姓名-only 更新不调用撤销方法。使用 transaction-scoped Auth 实例，并让该实例的 Drizzle adapter 直接使用外层 Drizzle transaction，因而 Admin 方法的多步 adapter 写入与业务写入共用同一事务。认证只使用 PostgreSQL sessions，未配置二级存储、Cookie 缓存或 session cache。Hono 认证入口仍只公开原有登录、登出和 session-check 路由；插件 HTTP 路由不进入 allowlist。Agent 响应只包含账号 `id`、姓名、登录邮箱和业务 `status`；角色、历史引用及凭证或哈希字段均省略。历史 Ticket Message、Ticket Event 和当前 Assignee 展示仍通过原 user ID 读取当前姓名。

Web 的 `features/agents/` 拥有资料编辑与密码重置请求、各自的交互 Schema 和独立弹窗。账号行与窄屏卡片直接显示 Edit / Reset password 操作。编辑成功后保留 keyword 与 status 筛选；如果新资料不再匹配，成功反馈会说明 Agent 已离开当前结果。姓名-only 编辑不会影响该 Agent 的会话；改邮箱或重置密码后要求重新登录。 [客服管理 Spec](../.scratch/agent-management/spec.md)

### 客服管理（Ticket 04：禁用 Agent 并释放非 Closed 工单）

`POST /api/v1/agents/{agentId}/disable` 由 `agents/` 子路由拥有；共享 contract 与 OpenAPI 记录 `disabled` 状态及本次实际释放数。仅 Active Admin 在允许业务写入的部署中可调用。目标必须是 Agent。Active Agent 的禁用、持久 session 删除、非 Closed 工单取消分配及每张工单的一条内部 `agent_disabled` Ticket Event 在同一 PostgreSQL Drizzle 事务提交；重复请求保持 Disabled 且返回 0，不重复释放或补做历史清理。Release 更新 `supportUpdatedAt` 而保留 `customerUpdatedAt`、状态及工单内容；Closed 负责人和其他 Agent 的分配保持原样。

禁用先在一个 Drizzle transaction 内调用 Admin 插件公开 `auth.api.banUser`，由插件写入原生 `banned` 状态并撤销目标会话；随后 Support Desk 释放非 Closed 工单并写内部事件。事务先锁 `round_robin_state` 单行，与新单 Round Robin 创建串行化且不推进指针；然后以 `FOR NO KEY UPDATE` 锁定目标 User，再按工单 ID 升序锁定该 Agent 当前持有的全部非 Closed 工单。该行锁仍与手动分配使用的 User `FOR SHARE` 互斥，同时兼容备注、公开回复和状态事件写入时对作者外键获取的 `FOR KEY SHARE`。时间戳在取得账号和工单锁之后生成，避免事件时间早于禁用等待期间完成的分配。手动分配先对目标 Active Agent 取 `FOR SHARE`，再锁 Ticket；若分配先取得共享锁，禁用等待它提交后会看见新增负责人并释放工单；若禁用先锁 User，分配会在拿 Ticket 锁之前等待，并在复核状态后被拒绝。字段更新和 AI 分析重试也先锁当前 User，再锁 Ticket，避免与禁用形成反向锁序。工单关闭仍只锁 Ticket；先关闭的工单不再匹配释放条件，先禁用的工单提交后才可被 Customer 关闭。真实 PostgreSQL 控件覆盖这些先后顺序，不加通用重试或新的分配层。没有 Active Agent 时，现有 Customer 创建仍生成 Open/unassigned 工单。

Admin 插件 `banUser` 内部依次更新 `banned` 和删除 sessions；transaction-scoped Auth 确保这两个 adapter 操作与工单释放、内部事件处于同一 Drizzle transaction。无法完成任一步时整体回滚。重复禁用不再次调用插件或复制事件。未来若启用 secondary storage、Cookie cache 或 session cache，须为同一事务增加对应失效机制和回滚测试。Better Auth limiter 由正式配置开启；隔离 API 评审设置按 [客服管理 Spec](../.scratch/agent-management/spec.md#review-and-merge-readiness) 管理。

`agent_disabled` Event 对 Staff DTO 返回 Admin、历史负责人和固定禁用原因，Customer DTO 的事件投影仍只含创建与状态变化。Web `features/agents/` 负责确认、可恢复失败、实际释放数量和当前筛选反馈，并链接到既有 `/desk/tickets?assigneeId=unassigned`；工单页从该查询参数初始化现有 Assignee 筛选，再由原来的手动分配控件接管工单。它不引入自动转派或新的仓储/重派抽象。 [Ticket 04 integration](../apps/api/src/agents/agent-disable.integration.test.ts) · [Agent Management E2E](../apps/web/e2e/agent-management.spec.ts) · [客服管理 Spec](../.scratch/agent-management/spec.md)

### 客服管理（Ticket 05：重新启用 Disabled Agent）

`POST /api/v1/agents/{agentId}/enable` 由 `agents/` 子路由拥有，共享 contract 与 OpenAPI 声明仅返回账号 ID 和 `active` 状态。只有完整业务模式中的 Active Admin 可调用，目标必须是 Agent；重复请求幂等地返回 Active。Disabled → Active 在同一事务内先调用 Admin 插件公开 `auth.api.revokeUserSessions` 清除可能遗留的会话，再调用 `auth.api.unbanUser` 清除原生 ban 状态；已经 Active 的重复请求不撤销当前有效会话。重新启用不创建 session、不访问 Round Robin 状态，也不修改 Ticket 或 Ticket Event。

禁用时已从数据库删除的 sessions 在重新启用后仍不存在；对旧库中禁用但保留未过期 sessions 的账号，重新启用事务也会先撤销遗留会话。Agent 必须使用当前凭证重新登录，旧 Cookie 仍无法认证。现有工单保留当前 Assignee 与历史事件，包括仍未分配或后来已手动转交的工单。手动分配和新工单 Round Robin 沿用查询 `role = agent AND banned = false` 的现有资格规则，重新启用即恢复未来分配资格；重新启用自身不推进 Round Robin pointer。Web `features/agents/` 在 Disabled 行提供重新启用动作，显示待提交和失败反馈；成功后保留 keyword/status 筛选，若账号离开 Disabled 结果则说明原因，并提供显式切换到 Active 筛选的操作。 [Ticket 05 integration](../apps/api/src/agents/agent-enable.integration.test.ts) · [Agent Management E2E](../apps/web/e2e/agent-management.spec.ts) · [客服管理 Spec](../.scratch/agent-management/spec.md)

### 客服管理（Ticket 06：部署模式登录）

两种部署模式共用 `/login` 路由；Web 服务端使用与 API 相同的 `BUSINESS_READ_ONLY` 配置，在认证前决定登录表单：完整业务模式输入为空且不显示 Demo 账号，公开只读 Demo 保留预填账号和选择卡片。公开只读模式的写入限制仍由 API 独立执行。 [客服管理 Spec](../.scratch/agent-management/spec.md)

## AI 调用方案

Worker 的两阶段工单结构化分析采用 Vercel AI SDK Core（`ai`）和 `@ai-sdk/openai-compatible`，只调用 OpenAI-compatible Chat Completions。每次 BullMQ attempt 通过数据库解析器读取当前 AI Analysis 默认配置（`provider_default` join `provider_configuration`），验证 Provider 类型并用共享的服务端密钥 `AI_PROVIDER_ENCRYPTION_KEY` 解密 API Key；同一 attempt 的 basic analysis 与 grounded reply 共用该不可变快照。默认配置变更从下一次 attempt 或下一个任务开始生效，无需重启 Worker。API Key 不向 Web 或浏览器暴露，可写 API/Worker 启动时必须提供同一加密密钥，只读启动可省略。`OPENDESIGN_*` 仅保留给显式 `verify:opendesign` 开发者 CLI，不再是业务 Worker 的运行时依赖；Compose 也不再注入它。

使用 `generateText` + `Output.object` + Zod，basic 阶段生成并校验分类、优先级与问题摘要，grounded reply 阶段在检索到的 Public Knowledge 上生成并校验建议回复。AI SDK OpenAI-compatible provider 将 JSON 输出请求映射到 Chat Completions JSON mode；应用侧仍以 Zod 校验各阶段字段，不假定 Provider 强制 JSON Schema。请求只使用已确认的标准 Chat Completions 字段，不发送 provider-specific reasoning 参数。空白响应、JSON 解析失败、截断及 Zod 校验失败均视为本次分析失败。每次模型调用超时为 30 秒，SDK 显式设置 `maxRetries: 0`；自动重试统一由 BullMQ 以 `attempts: 2`、固定 3000ms backoff 执行。沿用成功 basic 输出复用、最终失败处理与最小幂等规则，不添加输出修复调用循环、聊天、Agent 或工具调用能力。

工单分析只支持 OpenAI-compatible Chat Completions、JSON 输出与应用侧 Zod 校验，不建设 Responses/Messages 原生协议适配、自动选择、回退、负载均衡或通用 Provider 框架。`verify:opendesign --preflight` 继续校验 OpenDesign 开发者端点和模型设置，可在密钥配置前运行，不发送请求，并只报告密钥是否存在；仅显式 `--live` 且密钥已配置时才使用三个虚构样例执行兼容性验证。实际模型调用兼容性和语言遵循情况仍由 Ticket 13 的 live 验证记录；依赖版本与请求映射通过 deterministic tests 和 workspace 类型检查验证。详见 [Spec](../.scratch/support-desk-mvp/spec.md) 与 [Ticket 13](../.scratch/support-desk-mvp/issues/13-live-opendesign-validation.md)。

知识索引 Worker 通过同一 OpenAI-compatible `POST /embeddings` 形态调用管理员选定的默认 Embedding 配置，并要求 1024 维向量；工单分析与知识索引都不再从环境变量读取模型。文档索引与工单查询共用同一激活配置，索引数据按 `embedding_activation` 身份隔离。首次受管激活在后台重建当前已发布 Public 知识；重建期间阅读与关键词搜索保持可用，旧版或旧激活空间的分块不参与检索，因此新检索可能暂时返回 Insufficient Knowledge。`verify:knowledge --preflight` 只在无网络下校验 `QWEN_EMBEDDING_*`/`OPENDESIGN_*` 开发者 CLI 输入并报告密钥是否已配置；`KNOWLEDGE_LIVE_VALIDATION=1` 与 `--live` 才用固定虚构语料测量嵌入批次、检索距离阈值与两阶段结构化输出，证据记录在 [Ticket 10](../.scratch/knowledge-base-rag/issues/10-provider-and-retrieval-validation.md)。

管理员在「AI 助手」管理两类供应商并手动选定各自默认项，AI Analysis 与 Embedding 运行时均已接入业务 Worker。Embedding 激活、向量隔离、失败重试和部署迁移已交付；详见 [AI Assistant Provider Settings Spec](../.scratch/ai-assistant-providers/spec.md) 和[向量启用与索引重建 ADR](adr/0005-rebuild-knowledge-indexes-after-embedding-activation.md)。运行时模板只向 API/Worker 注入共享加密密钥，Provider 端点和写后不可见的密钥保存在 PostgreSQL。公开检索的 `0.45` 余弦距离阈值是暂定默认值，尚待针对当前 `qwen3.7-text-embedding` 单独授权的 live 校准；Knowledge RAG Ticket 10 仍将其记录为等待 live 距离数据。切换其他 Embedding 模型不会自动重算阈值，生产使用前必须单独授权并记录 live 校准证据，代码层没有按模型保证。该限制记录见 [Ticket 05](../.scratch/ai-assistant-providers/issues/05-upgrade-and-acceptance.md)。

### 分析提交归属

AI 分析的任务入队与检测到的入队失败持久化由 `apps/api/src/analysis/` 统一实现。工单创建与手动重新提交只提交已提交的 `ticketId`、`submissionId` 及现有数据库和队列依赖，复用同一实现，不在 HTTP handler 内复制可靠性逻辑。调用方必须先提交业务记录再入队；入队失败时仅把仍为 `pending` 的提交标记为 `failed` / `provider_unavailable`，数据库不可用则保留已提交记录。该边界保持既有队列名称、载荷、重试与保留策略，不引入 outbox、扫描器或额外投递保证。

## 请求地址和部署

Next.js 服务端使用 `API_INTERNAL_URL`，浏览器使用构建时嵌入的 `NEXT_PUBLIC_API_URL`；两者必填，不提供隐式回退。Coolify 生产分成三个资源：PostgreSQL 与 Redis 各是一个 Database 资源，业务应用使用 `compose.coolify.yaml`，只包含 API、Web、Worker 和 Migration。应用容器在 Compose 网络 `app` 上用服务名互访，容器内的 API 地址是 `http://api:4000`。数据库连接使用各自 Database 资源的 Internal URL，主机名是资源 UUID。根 `compose.yaml` 仍是原来的 1Panel 文件，使用 `SYSTEM_NETWORK` 指向的外部网络，不作为 Coolify 路径。Web 不代理 API，也不通过 Next.js Route Handler 实现后端。公开环境变量不得包含密钥，部署时确保 API 的 `WEB_ORIGIN` 与 Web origin 一致。步骤见 [部署文档](deployment.md)。

## API 契约

OpenAPI 生成采用 `@hono/zod-openapi`，交互式 API 文档与接口调试采用 Scalar，不同时接入 `hono-openapi`。业务路由按模块使用 `OpenAPIHono`、`createRoute` 与 `.openapi()` 定义契约和 handler，再由 `apps/api/src/app.ts` 通过 OpenAPI 感知的 `.route('/api/v1', child)` 组合；每个子路由只声明挂载前缀之后的路径，根文档汇总全部子路由注册。`@repo/api/rpc` 继续导出完整组合后的 `ApiApp` 类型，Web 的类型化 Hono 客户端和请求/参数/响应推导保持不变。Scalar 读取根应用生成的 OpenAPI 文档；核心 OpenAPI 为 P0，文档界面的完整打磨仍为 P1。

请求和响应复用 `packages/contracts` 的共享 Zod Schema；路由声明及 OpenAPI 专用元数据留在 API，不在 contracts 中引入 Hono 运行时依赖，也不为文档复制一套数据结构。相关错误响应显式复用共享错误 Schema 声明，不能假定全局错误处理或中间件会自动成为每条路由的文档或 RPC 错误类型。响应运行时校验继续保留，OpenAPI 声明及 handler 类型检查不能替代它。

`GET /health` 是基础设施探活；`GET /api/v1/health` 使用共享查询 Schema 校验并返回统一 envelope。两项探活均不访问数据库。业务 JSON 接口返回 `{ success, data | error, meta }`，HTTP 状态码保留语义；错误包含稳定错误码、公开消息及可选字段问题。Better Auth 端点使用 Cookie 凭据和已配置的 Web origin。

每个业务子路由以 `new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook })` 创建并显式配置共享校验 hook；根应用不能假定默认 hook 会自动传递到已挂载的子路由。`apiValidationHook` 将 Schema 校验失败映射为 `VALIDATION_ERROR` 并附标准化字段问题；OpenAPI 路由的 JSON 解析失败由解析边界记录，并由全局错误边界返回 `400 / INVALID_JSON`，不依赖 Hono 异常文案；可解析但不符合 Schema 的 JSON 返回 `400 / VALIDATION_ERROR`。直接使用 `apiValidator` 的附加路由也保留 `INVALID_JSON` 解析分类。路由级 middleware（认证、资源授权、只读限制）作为 `createRoute().middleware` 与契约一起定义，保持原有顺序和作用范围；全局 request ID、CORS 与错误边界仍由根应用注册并包围所有子路由。每个请求生成服务端 requestId，忽略传入 ID；envelope 的 `meta.requestId` 与 `X-Request-Id` 响应头一致。CORS 中间件包围错误边界，因此错误响应也带有允许来源的 CORS 头，且该响应头对浏览器开放。未知异常返回通用 500 并记录脱敏诊断。详细响应决策见 [ADR](adr/0001-unified-api-response-contract.md)。

OpenAPI 与 Scalar 已实现并接入生产构建；根应用提供 `/api/v1/openapi.json` 与 `/reference`，文档调试继续遵守认证、授权及公开只读模式。业务子路由的契约与 handler 同属模块，OpenAPI 文档、RPC 类型推导、共享 Zod Schema、统一错误与响应辅助函数的兼容性由现有测试和组合后文档断言覆盖。

API 负责身份认证和业务授权，授权按上述最小化 CASL 方案实施；前端守卫只改善导航体验。Better Auth 使用 email/password，Web 客户端通过凭据 CORS 调用 API。未来其他客户端复用 Hono API 和共享契约，不直接访问数据库。

配置生命周期和变量契约见 [环境配置](environment.md)。standalone 必须通过生成的 scripts/start-server.mjs 启动，先校验再导入 Next.js server。instrumentation 作为额外防线，不能代替启动包装脚本。

### 知识文章列表状态筛选（Ticket 12）

[Ticket 12](../.scratch/knowledge-base-rag/issues/12-article-publication-state-filter.md) 落实用户追加的状态筛选；Ticket 13 随后把 Web 控件调整为分类下拉框与状态下按钮组。产品规则见 [Spec](../.scratch/knowledge-base-rag/spec.md#publication-state-filter-follow-up--2026-11-17)。本节记录已实施的接口语义，具体 handler 位于 `apps/api/src/knowledge/`，Web 筛选位于 `apps/web/src/features/knowledge/`。

复用 `GET /api/v1/knowledge/articles`。`packages/contracts` 中的 `knowledgeArticleListQuerySchema` 已有可选 `publicationState: draft | published | archived`，未新增 endpoint、数据库列或迁移；共享搜索参数说明和子路由 OpenAPI 元数据已与新组合语义同步。Web 的筛选 Schema、请求投影、账号隔离缓存键与分页重置留在 `features/knowledge/`；状态控件始终显式传递所选状态，默认 `published`，省略参数的既有调用保留兼容行为。

状态由 `publicationState` 显式决定 SQL 范围和数据投影：`published` 使用完整当前 Published Content 的标题、正文、分类、可见性及摘要；`draft` / `archived` 使用对应状态下保留的已保存 working 字段。状态、关键词、分类、角色范围同时用于行查询与分页总数，搜索匹配与返回展示采用同一套字段；Published 存在未发布 working 变化不使其成为 Draft。保留参数化 `ILIKE`、字面 `%` / `_` / 反斜杠转义以及稳定时间加 ID 排序，不在 Web 或内存中筛完数据库分页结果。未传状态时保持既有语义：无搜索/分类为管理列表，有搜索/分类按 Published 浏览。

Agent 继续只读已发布数据：省略状态或请求 `published` 使用既有员工 DTO，请求 `draft` / `archived` 由 API 返回 `403 FORBIDDEN`；非法枚举值通过现有 validation hook 返回 `400 VALIDATION_ERROR`。Admin 复用管理 DTO，Customer / Disabled 账号维持既有拒绝规则。沿用子路由显式错误契约、统一 envelope/requestId 和 Hono RPC 推导。只读模式允许授权查询，不启动索引或 AI；该变更不涉及分类删除引用计数、RAG 资格、Worker 或持久化模型。

[Ticket 13](../.scratch/knowledge-base-rag/issues/13-swap-knowledge-list-filter-controls.md) 随后调整 Web 控件形态：分类改为搜索框前的下拉框，Admin 状态改为工具栏下方的三按钮组，并增加常驻 Reset。API 参数、授权和查询语义不变。
