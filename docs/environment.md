# 环境配置契约

本文描述当前项目的实际配置。产品目标配置与部署模式见 [Final Spec](../.scratch/support-desk-mvp/spec.md)和[架构说明](architecture.md)，由对应[实施票据](../.scratch/support-desk-mvp/issues/)落实。HTML 原型的演示和验收方式见 [DESIGN.md](../DESIGN.md#当前原型与验收)。

所有 .env.example 都只是模板，不会自动加载。应用实际文件被 Git 和 Docker 忽略。
不将密钥放入 NEXT_PUBLIC_* 或 Docker build args。

| 配置位置 | 职责 |
| --- | --- |
| 根 `.env`（模板 `.env.example`） | 仅供本地 `compose.dev.yaml` 配置 PostgreSQL、Redis 的五项初始化与端口变量。 |
| `apps/api/.env.local`（模板 `apps/api/.env.example`） | 本地 API、Worker 运行时配置；数据库工具也从该文件读取目标连接。开发者验证 CLI 的输入不写入该模板。 |
| `apps/web/.env.local`（模板 `apps/web/.env.example`） | 本地 Web 的公开 API 地址和服务端 API 地址。 |
| 根 `.env.production.example` | Coolify 应用资源的生产参数参考模板。PostgreSQL 与 Redis 在独立 Database 资源里配置，不会自动加载。 |

本地 Docker 镜像构建不需要 `.env.production`，实际环境文件不会进入构建上下文；Web 的 `NEXT_PUBLIC_API_URL` 通过 `--build-arg` 提供。VPS 只拉取镜像并注入运行配置，完整步骤见[部署文档](deployment.md)。

| 变量                          | 消费者 / 用途                                                | 必填与默认                                                    | 生效阶段               | 敏感       |
| ----------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- | ---------------------- | ---------- |
| NODE_ENV                      | API 加载策略、Node/Next 运行模式                             | API 默认 development；容器 production                         | 进程启动               | 否         |
| PORT                          | API / Web 监听端口                                           | API 4000，Web standalone 3000                                 | 启动                   | 否         |
| HOST                          | API 监听地址                                                 | 0.0.0.0                                                       | 启动                   | 否         |
| HOSTNAME                      | Next standalone 监听地址                                     | 容器 0.0.0.0；本地按需注入                                    | 启动                   | 否         |
| WEB_ORIGIN                    | API CORS 允许来源                                            | 必填，无默认                                                  | 启动                   | 否         |
| BETTER_AUTH_URL               | Better Auth API origin                                       | 必填，无默认                                                  | API 启动               | 否         |
| BETTER_AUTH_SECRET            | Better Auth 签名与加密密钥                                   | 必填，至少 32 字符                                            | API 启动               | 是         |
| DATABASE_URL                  | Better Auth、Drizzle PostgreSQL 连接                         | 必填，无默认                                                  | API 启动 / 迁移命令    | 是         |
| BUSINESS_READ_ONLY            | API 是否拒绝工单等业务写入；Web 登录页部署模式                 | API 默认 false；生产 Compose 显式插值并同步传给 Web。公开 Demo 模板为 true，可写部署设为 false | API / Web / Worker 启动 | 否         |
| REDIS_URL                     | 可写 API 的 BullMQ 生产队列与 AI Worker                      | 生产 Compose 必填；本机应用连接 `localhost:6379`              | API / Worker 启动      | 含认证时是 |
| AI_PROVIDER_ENCRYPTION_KEY    | API/Worker 以 AES-256-GCM 加密和解密 Provider API Key        | 可写 API/Worker 必填；只读 API/Worker 可省略；base64 的 32 字节随机值 | API / Worker 启动      | 是         |
| API_INTERNAL_URL              | Web Server Component 请求 API                                | 必填，无默认                                                  | dev 启动 / 生产启动    | 内部地址   |
| NEXT_PUBLIC_API_URL           | 浏览器 Hono RPC 地址                                         | 必填。生产值是 GitHub Actions 仓库 Variable，构建 Web 镜像时注入；不是 Coolify 运行时变量 | dev / image build      | 公开       |
| GHCR_OWNER                    | `compose.coolify.yaml` 的镜像所有者                          | 必填，小写 GitHub 所有者，例如 `omvekk`                       | Compose 解析           | 否         |
| IMAGE_TAG                     | API、Web、Worker、Migration 共用的 GHCR 标签                 | 必填。从成功的 Release Summary 复制，不用 `latest`            | Compose 解析 / 拉取    | 否         |
| API_IMAGE / WEB_IMAGE         | 根 `compose.yaml` 要拉取的镜像标签                           | 只供保留的 1Panel 编排文件使用，Coolify 不读取                | 容器创建 / 拉取        | 否         |
| MAINTENANCE_IMAGE             | 旧 1Panel 文档中的迁移镜像标签                               | Coolify 不读取。迁移镜像由 `IMAGE_TAG` 选择 `support-desk-lite-migrate` | 手动运行               | 否         |
| POSTGRES_DB / POSTGRES_USER   | `compose.dev.yaml` 的数据库初始化；生产对应 Coolify PostgreSQL 的 Initial database 与 Username | 本地从根 `.env` 插值。生产在 Database 资源填写 `support_desk`，不要复用开发口令 | Compose / 数据库初始化 | 否         |
| POSTGRES_PASSWORD             | 本地 Compose 的数据库口令；生产对应 Coolify PostgreSQL Password | 本地从根 `.env` 插值。生产用 `openssl rand -hex 32`，并原样粘贴 **Postgres URL (internal)** | Compose / 数据库初始化 | 是         |
| POSTGRES_PORT / REDIS_PORT    | 本机开发数据库与 Redis 的发布端口                            | 只给 `compose.dev.yaml`，绑定 `127.0.0.1`。Coolify 不映射这些端口 | Compose 解析           | 否         |
| REDIS_PASSWORD                | 生产 Coolify Redis 的 Password                               | Database 资源必填。`openssl rand -hex 32`。应用只粘贴 **Redis URL (internal)**，不要另写一份主机名 | Redis 启动             | 是         |
| SYSTEM_NETWORK                | 根 `compose.yaml` 的外部网络名                               | 只供保留的 1Panel 文件。Coolify 应用 Compose 不读取它           | Compose 解析           | 否         |
| API_HOST_PORT / WEB_HOST_PORT | 根 `compose.yaml` 映射到宿主机的端口                         | 只供保留的 1Panel 文件。Coolify 编排不映射宿主机端口          | Compose 解析           | 否         |
| COMPOSE_PROFILES              | Compose 服务 profile                                         | 公开 Demo 与可写部署都设为 `analysis`。不要写入 `maintenance` | Compose 解析           | 否         |

`REDIS_URL` 使用 `redis://` 或 `rediss://`。路径中的数据库号决定 Redis DB；省略时使用 DB 0。主机端口决定连接端口；省略时使用 6379。TLS 只由 `rediss://` 决定。查询参数仅支持 `connectTimeout`（1–2147483647 毫秒的整数）和 `family`（`0`、`4` 或 `6`），两者会校验后作为数值连接选项传递。其他查询参数（包括 `db`、`port` 和 `tls`）会被拒绝；`maxRetriesPerRequest` 查询值会被丢弃，BullMQ Worker 始终使用 `null`。这样队列升级不会因 URI 查询改变原有数据库、端口或 TLS 目标。

以下变量只属于显式开发者验证 CLI，**不是** API 或 Worker 的运行时配置，不由 `compose.yaml` 注入，也不写入 `apps/api/.env.example`。需要时在命令前显式设置进程环境，例如：

```sh
OPENDESIGN_API_KEY=... OPENDESIGN_API_BASE_URL=https://amr-link.open-design.ai/v1 OPENDESIGN_MODEL=deepseek-v4.1-flash \
  corepack pnpm --filter @repo/api verify:opendesign --preflight
```

| 变量                   | 消费者 / 用途                                  | 必填与默认                                                          | 生效阶段 | 敏感 |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------------------- | -------- | ---- |
| OPENDESIGN_API_KEY     | `verify:opendesign --live` 调用兼容性样例      | 仅 `--live` 必填；`--preflight` 可省略；业务 Worker 不读取           | CLI 启动 | 是   |
| OPENDESIGN_API_BASE_URL | 开发者 CLI 的 Chat Completions Base URL       | 须为账户控制台的 `https://amr-link.open-design.ai/v1`                | CLI 启动 | 否   |
| OPENDESIGN_MODEL       | 开发者 CLI 使用的模型 ID                       | 须为 `deepseek-v4.1-flash`；无隐式默认                              | CLI 启动 | 否   |
| QWEN_EMBEDDING_API_KEY | `verify:knowledge --live` 调用 Embedding 样例  | 仅 `--live` 必填；普通业务和测试不读取                              | CLI 启动 | 是   |
| QWEN_EMBEDDING_BASE_URL | 开发者 CLI 的 OpenAI 兼容 Embedding Base URL  | 默认 `https://dashscope.aliyuncs.com/compatible-mode/v1`            | CLI 启动 | 否   |
| QWEN_EMBEDDING_MODEL   | 开发者 CLI 使用的 Embedding 模型 ID            | 默认 `qwen3.7-text-embedding`；固定 1024 维，仅作兼容性样例         | CLI 启动 | 否   |

HTTP 地址限定 http/https，不接受凭据、路径（末尾 / 除外）、查询和 fragment。
API PORT 必须为 1–65535 整数。DATABASE_URL 只接受 postgres/postgresql 协议，要求主机和数据库名。
API 启动时会创建惰性 PostgreSQL 连接池供 Better Auth 使用，不代表已检查数据库连通性。
Better Auth 使用 email/password 登录；首次启用前需将 `packages/db/drizzle` 中的迁移应用到目标数据库。
迁移目标应由操作者明确选择，不会自动执行迁移或连接检查。
`BUSINESS_READ_ONLY=true` 时，Hono API 拒绝工单、Agent 账号、知识库和 Provider 配置等业务写入（含分析和索引入队），并向 `/api/v1/me` 报告只读能力；登录、退出和已授权读取仍可用。Active Admin 仍可读取和筛选 Agent 目录。Web 使用相同服务端配置，在公开只读 Demo 登录页显示预填凭证和演示账号卡片；设为 `false` 时，登录邮箱和密码为空且不提供 Demo 账号。该值只由 Web 服务端读取，不使用浏览器公开变量、URL 参数或登录者身份推断。
**开发环境 fake-IP 代理提示：** 如果本机使用 Clash/Surge 等 fake-IP 代理，Provider 域名可能被解析到 `198.18.0.0/15`。Worker 的出站防护会将其判为非公网地址并拒绝，表现为 AI 调用或知识索引统一 `provider_unavailable`。请将 Provider 域名配置为 real-IP/直连 DNS，或确认 `getent ahosts <provider-host>` 返回公网地址；不要为了本地开发放宽生产出站防护。

`AI_PROVIDER_ENCRYPTION_KEY` 只通过服务端进程环境读取，不能放入 `NEXT_PUBLIC_*`、浏览器、构建参数、日志或仓库。使用 `openssl rand -base64 32` 生成固定的 base64 编码 32 字节值，并在可写 API 与 Worker 使用同一值；API 与 Worker 共享该密钥以加密/解密 Provider API Key。可写启动必须提供它，只读 API/Worker 可以不提供或传空字符串（生产 Compose 使用 `${AI_PROVIDER_ENCRYPTION_KEY:-}`）；空值会在校验前归一化为未配置；丢失该密钥后已保存的 Provider API Key 无法解密，必须把密钥与数据库一起备份，且当前没有密钥轮换流程。Provider Base URL 必须是公开可路由的 HTTPS 地址，运行时 Worker 还会拒绝解析到私有网络的目标。
`compose.coolify.yaml` 与保留的 `compose.yaml` 都要求显式设置 `BUSINESS_READ_ONLY`，并将同一值注入 API、Web 和 Worker；`.env.production.example` 按公开 Demo 配置为 `true`，可写部署改为 `false`。本机 API 与 Worker 由 pnpm 启动，并从 `apps/api/.env.local` 读取该值；Web 从 `apps/web/.env.local` 读取同名服务端值。`compose.dev.yaml` 不定义应用容器，只提供 PostgreSQL 和 Redis。
**Knowledge Base & RAG 的 Embedding 配置：** [Feature Spec](../.scratch/knowledge-base-rag/spec.md) 以阿里云 Model Studio（北京）的 **qwen3.7-text-embedding**（1024 维）为验证样例；运行时使用管理员在「AI 助手 → 向量数据处理」保存并设为默认的 Provider Configuration，支持 OpenAI 兼容 `POST /embeddings`，模型 ID 由 Admin 填写。首个受管激活会后台重建当前已发布 Public 文章；在此之前，旧版没有 activation 身份的分块永远不参与检索。开发者可用 `KNOWLEDGE_LIVE_VALIDATION=1 corepack pnpm --filter @repo/api verify:knowledge --live` 单独校验 query/文档向量与检索表现；该 CLI 读取 `QWEN_EMBEDDING_*`/`OPENDESIGN_*`，普通业务 Worker 不读取这些变量，也不会在仓库或日志中写入密钥。

可写 API 必须配置 `REDIS_URL`（工单分析与知识索引两条 BullMQ 队列共用同一 Redis）和 `AI_PROVIDER_ENCRYPTION_KEY`。独立 Worker 需要相同的 Redis URL、数据库连接和 `AI_PROVIDER_ENCRYPTION_KEY`，并从数据库读取管理员选定的 Analysis/Embedding 默认项，不再从环境读取 `OPENDESIGN_*`、`QWEN_EMBEDDING_*`。`compose.coolify.yaml` 与 `compose.yaml` 都只向 API 与 Worker 注入加密密钥，不注入 Provider 端点或密钥，模板见 `.env.production.example`。Worker 只在启用 `analysis` profile 时运行，并在 `BUSINESS_READ_ONLY=true` 时于读取配置和连接 Redis/数据库之前安全退出。`OPENDESIGN_API_KEY` 不得进入 Web、浏览器、聊天、仓库或日志。Ticket 13 的 `verify:opendesign --preflight` 校验账户端点和模型而不发请求，且只输出密钥是否已配置；`--live` 才要求密钥并执行虚构样例。知识 RAG Ticket 10 的 `verify:knowledge --preflight` 校验 `QWEN_EMBEDDING_*` 与 OpenDesign 开发者配置；仅在设置 `KNOWLEDGE_LIVE_VALIDATION=1` 且显式 `--live` 时嵌入虚构语料并调用生成模型。
该开关只在服务端读取，浏览器不能覆盖。任何业务写路由都须在认证和资源范围检查后复用 API 的只读写入限制。

## 本地加载

先按根 README 复制两个应用模板。API 的 src/config/load-env.ts 在解析之前，
根据 import.meta.url 加载 apps/api/.env.local，src 和 dist 位置均可解析，与 cwd 无关；
Node 的 loadEnvFile 不覆盖已有进程环境。NODE_ENV=production 时完全跳过文件。
Web 使用 Next 自带加载顺序：进程变量优先，其后 .env.$NODE_ENV.local、
非 test 环境的 .env.local、.env.$NODE_ENV、.env，路径均位于 apps/web。
根目录 .env 仅用于 Compose 插值，不作为 API/Web 文件。

数据库工具从固定的 apps/api/.env.local 获取迁移地址，也可通过进程环境传入 DATABASE_URL。

## 校验时机与运行

API 在 env.ts 中先加载文件再解析，之后创建 Hono 应用、可选连接池，最后监听。
配置错误使用变量名与格式提示，不回显输入值，并以非零状态退出。
Web next.config.ts 在 dev/build 校验公开配置，dev 同时校验服务端配置；Turbo `dev` 将 `BUSINESS_READ_ONLY` 传递给 Web 子进程。
服务端模块使用 server-only，惰性解析并缓存配置；首页通过 connection() 延后到真实请求。
生产构建不需要 API_INTERNAL_URL。instrumentation 在服务器初始化时校验。
Next 16.4.3 standalone 的 instrumentation 错误本身不会可靠退出进程，因此
生产 start 和 Docker CMD 使用 scripts/start-server.mjs，先复用 Schema 校验，再导入 server.js。
请勿直接运行生成的 server.js 来绕过入口。

本地生产验证：
```sh
corepack pnpm build
API_INTERNAL_URL=http://localhost:4000 BUSINESS_READ_ONLY=false corepack pnpm --filter @repo/web start
node scripts/verify-env.mjs
```

Web 启动必须显式设置 `BUSINESS_READ_ONLY`，并与 API 的值一致。verify-env 要求先构建工作区，使用独立端口 3310–3312/4410–4412；验证空公开变量覆盖本地文件的真实构建负例、API 负例、Web 缺少 `API_INTERNAL_URL` 或 `BUSINESS_READ_ONLY` 时的启动拒绝、可写与只读 API/Web 启动、standalone 启动负例、两种服务端渲染登录页和 API 响应/CORS/requestId。

## Docker / Compose

根 `.env` 仅供本地 Compose 插值，并为 `compose.dev.yaml` 提供 `POSTGRES_DB`、`POSTGRES_USER`、`POSTGRES_PASSWORD`、`POSTGRES_PORT` 和 `REDIS_PORT`。Coolify 应用参数清单见根目录 `.env.production.example`；该文件不会自动加载，只填进应用 Compose 资源。PostgreSQL 与 Redis 的镜像、口令和持久化在各自的 Database 资源里设置。

生产镜像由 GitHub Actions 在 `main` 上构建并推送到 GHCR。API 与 Worker 共用 API runner 镜像。Migration 使用 API Dockerfile 的 `maintenance` target，镜像名是 `support-desk-lite-migrate`，与 API、Web 使用同一个 `IMAGE_TAG`。Actions 不构建 PostgreSQL 或 Redis 镜像。Coolify 应用资源只使用 `compose.coolify.yaml`，文件里没有 `build`，也没有数据库服务。根 `compose.yaml` 仍是原来的 1Panel 编排，读取 `API_IMAGE`、`WEB_IMAGE`、`SYSTEM_NETWORK` 和宿主机端口；Coolify 不使用这份文件。

`NEXT_PUBLIC_API_URL` 在构建 Web 镜像时写入浏览器代码。生产值来自 GitHub 仓库 Variables，必须是不带路径的 HTTPS origin。改这个值必须重新构建并发布 Web 镜像，再更新 Coolify 的 `IMAGE_TAG`。Coolify 运行环境不读取它。`API_INTERNAL_URL` 在 Web 容器运行时注入，填 `http://api:4000`。

数据库迁移不在 API、Web 或 Worker 启动时执行，也不由 GitHub Actions 连接生产库。操作者用 `maintenance` profile 运行 `support-desk-lite-migrate`，只注入 `DATABASE_URL`，工作目录是镜像里的 `/repo/packages/db`，命令是 `node node_modules/drizzle-kit/bin.cjs migrate --config drizzle.config.ts`。退出码为 0 之后才部署新的应用镜像。首次演示数据用 API runner 执行 `node dist/demo/seed-cli.js`；正式业务库改用 `node dist/auth/initialize-first-admin-cli.js`。两条初始化不能打在同一个数据库上。Seed 不需要 Redis 或 Worker。具体命令见[部署文档](deployment.md)。

Coolify 把 PostgreSQL 和 Redis 建成两个独立 Database 资源，把 API、Web、Worker 和 Migration 放在 `compose.coolify.yaml`。三个资源使用同一台服务器上的同一个 destination。标准安装的默认 destination 网络名叫 `coolify`；以该服务器 Destinations 页面上的名字为准，应用 Compose 不声明这个名字。应用资源打开 **Connect to predefined network** 后，Coolify 才把应用容器接到这条网络。`DATABASE_URL` 与 `REDIS_URL` 原样粘贴两条 **Internal URL**。主机名是 Database 资源 UUID，也是容器名；不要写成 `postgres`、`redis`、`localhost` 或公网地址。应用 Compose 里的服务用服务名互访，Web 访问 API 仍是 `http://api:4000`。应用不能对另一个资源里的数据库写 `depends_on`。

可写部署设置 `BUSINESS_READ_ONLY=false`、`COMPOSE_PROFILES=analysis`，并提供 `REDIS_URL` 与 `AI_PROVIDER_ENCRYPTION_KEY`。公开只读 Demo 同样保持 `COMPOSE_PROFILES=analysis`，把 `BUSINESS_READ_ONLY` 设为 `true`，加密密钥可以留空。从可写切到只读时，先停止已经在跑的 Worker；只改环境变量不会替换旧进程。只读 Worker 会在连接数据库之前退出且状态码为 0；`compose.coolify.yaml` 对 Worker 使用 `restart: on-failure`，因此这次成功退出不会被重启。

`compose.dev.yaml` 仅定义本机 PostgreSQL 和 Redis。开发库与隔离测试库均使用 [pgvector 项目镜像](https://hub.docker.com/r/pgvector/pgvector) `pgvector/pgvector:0.8.7-pg18-trixie`（本机验收时 `RepoDigests` 为 `pgvector/pgvector@sha256:ab49524d18df7200b74ac9a475e1db6297fc1eb57da4c214c63d10ecc4b754fa`，运行于 `linux/amd64`；镜像内 PostgreSQL 为 18.7，预装扩展文件版本为 0.8.7）。应用侧仍通过既有 `pg` 驱动、Drizzle `postgresql` 方言和 `DATABASE_URL` 连接；`packages/db` 迁移中包含 `CREATE EXTENSION IF NOT EXISTS vector`，首次对空库执行 `db:migrate` 即在应用数据库中启用 vector。Knowledge Base 功能要求在**新的可丢弃卷**上重建本项目的开发/测试 Postgres，再回放迁移；不要用旧物理数据目录挂载，也不要把 Seed 改成破坏性重置。换新卷后按 README 顺序：`compose` 启动 → `db:migrate` → `corepack pnpm exec turbo run build --filter=@repo/api` → `seed:demo`。只执行 `pnpm --filter @repo/api build` 不会先构建 `@repo/contracts` 和 `@repo/db`。

`compose.dev.yaml` 数据库初始化参数及发布端口通过 `${...}` 从根 `.env` 插值，服务只绑定到 `127.0.0.1`；本机 API 和 Worker 使用 `localhost` 连接它们。Web、API、Worker 的启动方式见根 [README](../README.md) 的 pnpm 开发命令。

`compose.coolify.yaml` 与根 `compose.yaml` 都使用 `pull_policy: always` 拉取已发布镜像；镜像构建规则由对应 Dockerfile 定义。Coolify 的迁移、初始化和回滚见[部署文档](deployment.md)。`.env.example` 中的开发凭据仅供本机使用，不得用于公网主机。
生产 Web 与 API 应使用同站点域名；若部署在不同站点，浏览器可能拦截认证 Cookie，需通过同站点反向代理转发 `/api/auth/*`。
Better Auth 的登录速率限制按 Node API 收到的直接 socket peer 分桶；API 会丢弃请求自带的 `X-Forwarded-For` 并用该 peer 覆盖，避免客户端伪造限流身份。若部署在反向代理之后，当前限制会按代理地址分桶；在明确代理地址与可信转发契约之前，不要信任转发头或开放多跳代理链。

## 隔离测试服务

`compose.test.yaml` 使用固定 Compose 项目 `support-desk-lite-test`、独立 PostgreSQL/Redis 卷与网络，并只将服务端口绑定到本机 `127.0.0.1:55432` 和 `127.0.0.1:56379`。启动脚本先等待健康检查，再只对测试数据库应用迁移：

```sh
corepack pnpm test:services:up
```

`TEST_DATABASE_URL` 与可选的 `TEST_REDIS_URL`（省略时 API 集成测试默认 `redis://127.0.0.1:56379/0`）需与 `corepack pnpm test:services:up` 启动的隔离服务一致。根目录 `corepack pnpm test` 通过 Turbo 转发这两项变量，使父进程 Vitest 与 stalled-job 子进程 Worker 使用相同的 Redis。

```sh
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  corepack pnpm test
```

直接运行 API 包时同样可显式设置 `TEST_REDIS_URL`：

```sh
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  corepack pnpm --filter @repo/api test
```

生产 Playwright（`apps/web` 的 `test:e2e`）共用同一隔离库，global setup 会 seed demo 并留下工单；**在同一库上紧接着跑根测试会让部分列表集成测计数失败**。请 **先** 完成 `corepack pnpm test`，**再** 跑 e2e；若已先跑 e2e，执行 `corepack pnpm test:services:down && corepack pnpm test:services:up` 后再跑根测试。API 与 e2e 不要并行占用该库。

集成测试只创建并删除自身的随机认证 fixture，不清空数据库。完成后运行 `corepack pnpm test:services:down`；该命令只针对上述固定项目和 `compose.test.yaml`，并移除其测试卷、网络与容器，不会触及开发或 Demo 服务。

### 客服管理评审与测试

开始人工评审、逐票 Review 或自动化验证前，在隔离 API 启动所用的 Better Auth 实例配置中临时设置 `rateLimit: { enabled: false }`，并启动或重启该 API 使配置生效。完整业务与公开只读两种模式的验证都用这套隔离设置，登录、凭证、会话、账号状态和授权仍走真实流程。跳过限流专项测试及等待限流窗口的步骤。 [客服管理测试决策](../.scratch/agent-management/spec.md#review-and-merge-readiness)

功能验收通过后、合并前移除临时覆盖，核对交付 API 沿用 Better Auth 在生产运行环境启用限流的配置。恢复通过配置检查确认。 [部署验证](deployment.md#启动和验证)
