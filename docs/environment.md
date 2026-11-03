# 环境配置契约

本文描述当前 starter 的实际配置；产品目标配置与部署模式见 [Final Spec](../.scratch/support-desk-mvp/spec.md)和[架构说明](architecture.md)，由对应[实施票据](../.scratch/support-desk-mvp/issues/)落实。HTML 原型的运行参数仅服务于[界面评审](../prototypes/index.html)，不能作为正式服务端配置或权限来源。

所有 .env.example 都只是模板，不会自动加载。应用实际文件被 Git 和 Docker 忽略。
不将密钥放入 NEXT_PUBLIC_* 或 Docker build args。

| 变量                        | 消费者 / 用途                                                | 必填与默认                                                        | 生效阶段            | 敏感       |
| --------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------- | ------------------- | ---------- |
| NODE_ENV                    | API 加载策略、Node/Next 运行模式                             | API 默认 development；容器 production                             | 进程启动            | 否         |
| PORT                        | API / Web 监听端口                                           | API 4000，Web standalone 3000                                     | 启动                | 否         |
| HOST                        | API 监听地址                                                 | 0.0.0.0                                                           | 启动                | 否         |
| HOSTNAME                    | Next standalone 监听地址                                     | 容器 0.0.0.0；本地按需注入                                        | 启动                | 否         |
| WEB_ORIGIN                  | API CORS 允许来源                                            | 必填，无默认                                                      | 启动                | 否         |
| BETTER_AUTH_URL             | Better Auth API origin                                       | 必填，无默认                                                      | API 启动            | 否         |
| BETTER_AUTH_SECRET          | Better Auth 签名与加密密钥                                   | 必填，至少 32 字符                                                | API 启动            | 是         |
| DATABASE_URL                | Better Auth、Drizzle PostgreSQL 连接                         | 必填，无默认                                                      | API 启动 / 迁移命令 | 是         |
| BUSINESS_READ_ONLY          | API 是否拒绝工单等业务写入                                   | API 默认 false；根 Compose 固定 true；compose.dev.yaml 固定 false | API / Worker 启动   | 否         |
| REDIS_URL                   | 可写 API 的 BullMQ 生产队列与 AI Worker                      | 只读 API 可省略；可写 API / Worker 必填                           | API / Worker 启动   | 含认证时是 |
| OPENDESIGN_API_KEY          | 独立 AI Worker 与显式 `--live` CLI 调用 OpenDesign Cloud API | Worker/`--live` 必填；`--preflight` 可省略；仅服务端读取          | Worker / CLI 启动   | 是         |
| OPENDESIGN_API_BASE_URL     | OpenDesign Cloud Chat Completions Base URL                   | 必填，须为账户控制台的 `https://amr-link.open-design.ai/v1`       | Worker 启动         | 否         |
| OPENDESIGN_MODEL            | OpenDesign Cloud 账户支持的模型 ID                           | 必填，须为 `deepseek-v4.1-flash`；无隐式默认                      | Worker 启动         | 否         |
| API_INTERNAL_URL            | Web Server Component 请求 API                                | 必填，无默认                                                      | dev 启动 / 生产启动 | 内部地址   |
| NEXT_PUBLIC_API_URL         | 浏览器 Hono RPC 地址                                         | 必填，无默认                                                      | dev / build         | 公开       |
| POSTGRES_DB / POSTGRES_USER | 开发 Compose 数据库初始化                                    | compose.dev.yaml 固定为 dev                                       | 数据库初始化        | 否         |
| POSTGRES_PASSWORD           | 开发 Compose 数据库初始化                                    | compose.dev.yaml 固定 dev，仅限本地                               | 数据库初始化        | 是         |

HTTP 地址限定 http/https，不接受凭据、路径（末尾 / 除外）、查询和 fragment。
API PORT 必须为 1–65535 整数。DATABASE_URL 只接受 postgres/postgresql 协议，要求主机和数据库名。
API 启动时会创建惰性 PostgreSQL 连接池供 Better Auth 使用，不代表已检查数据库连通性。
Better Auth 使用 email/password 登录；首次启用前需将 `packages/db/drizzle` 中的迁移应用到目标数据库。
迁移目标应由操作者明确选择，不会自动执行迁移或连接检查。
`BUSINESS_READ_ONLY=true` 时，Hono API 拒绝业务写入并向 `/api/v1/me` 报告只读能力；登录、退出和已授权读取仍可用。
根 `compose.yaml` 将该值固定为 `true`，适合作为公开只读 Demo 部署基线；`compose.dev.yaml` 将 API 与 Worker 覆盖为 `false`，仅用于受控本地完整业务流程。业务写入开关不能从 Web 或 public Compose 环境覆盖。
可写 API 必须配置 `REDIS_URL`；独立 Worker 需要相同的 Redis URL、数据库连接及上述三项 OpenDesign 配置。Worker 在未显式设置 `BUSINESS_READ_ONLY=false` 时安全退出，不会连接 Redis 或创建 AI provider。`OPENDESIGN_API_KEY` 不得进入 Web、浏览器、聊天、仓库或日志。Ticket 13 的 `--preflight` 校验账户端点和模型而不发请求，且只输出密钥是否已配置；`--live` 才要求密钥并执行虚构样例。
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
Web next.config.ts 在 dev/build 校验公开配置，dev 同时校验服务端配置。
服务端模块使用 server-only，惰性解析并缓存配置；首页通过 connection() 延后到真实请求。
生产构建不需要 API_INTERNAL_URL。instrumentation 在服务器初始化时校验。
Next 16.4.3 standalone 的 instrumentation 错误本身不会可靠退出进程，因此
生产 start 和 Docker CMD 使用 scripts/start-server.mjs，先复用 Schema 校验，再导入 server.js。
请勿直接运行生成的 server.js 来绕过入口。

本地生产验证：
```sh
corepack pnpm build
API_INTERNAL_URL=http://localhost:4000 corepack pnpm --filter @repo/web start
node scripts/verify-env.mjs
```

verify-env 要求先构建工作区，使用独立端口 3310/4410；验证空公开变量覆盖本地文件的真实构建负例、
API 负例、standalone 启动负例、首页动态请求和 API 响应/CORS/requestId。

## Docker / Compose

根 `.env` 提供 Compose 的 `NEXT_PUBLIC_API_URL`、`WEB_ORIGIN`、`BETTER_AUTH_URL`、`BETTER_AUTH_SECRET` 和 `DATABASE_URL`；完整业务 Worker 还需要 `OPENDESIGN_API_KEY`、`OPENDESIGN_API_BASE_URL` 和 `OPENDESIGN_MODEL`。Base URL 和模型 ID 从 OpenDesign 控制台提供的账户配置复制；不要为缺省情况编造端点或模型别名。
Compose 要求这些变量显式设置。Web build arg 固定公开地址；同一镜像跨环境复用时
浏览器地址保持构建值，修改容器 environment 无法替换它，需重新构建镜像。
运行环境注入 API_INTERNAL_URL=http://api:4000；内部服务名不会作为浏览器配置。
API 健康检查通过后才启动 Web。公开 Compose 固定 `BUSINESS_READ_ONLY=true`，只把 Web 与 API 端口发布给反向代理；`DATABASE_URL` 指向已迁移且限制应用主机访问的 PostgreSQL。公开配置不给 API 注入 `REDIS_URL`，也不给 Worker 注入数据库、Redis 或 Provider 凭据。Worker 处于 `analysis` profile；手动在该配置下启动会在读取这些值或创建客户端前安全退出，因此 Redis 中的旧队列任务也不会执行。

本地完整业务 Compose 由 `compose.yaml` 与 `compose.dev.yaml` 叠加提供 Web、API、独立 Worker、PostgreSQL 和 Redis。API 与 Worker 在私有 backend 网络访问 PostgreSQL/Redis；Worker 另接只用于外连 OpenDesign Cloud 的 egress 网络。数据库与 Redis 不绑定公网端口；本地开发覆盖仅将其绑定到 `127.0.0.1`。启动命令、数据库迁移和幂等 Seed 操作见根 [README](../README.md)。开发覆盖使用固定本地凭据，不用于公网主机。
生产 Web 与 API 应使用同站点域名；若部署在不同站点，浏览器可能拦截认证 Cookie，需通过同站点反向代理转发 `/api/auth/*`。
Better Auth 的登录速率限制按 Node API 收到的直接 socket peer 分桶；API 会丢弃请求自带的 `X-Forwarded-For` 并用该 peer 覆盖，避免客户端伪造限流身份。若部署在反向代理之后，当前限制会按代理地址分桶；在明确代理地址与可信转发契约之前，不要信任转发头或开放多跳代理链。

## 隔离测试服务

`compose.test.yaml` 使用固定 Compose 项目 `support-desk-lite-test`、独立 PostgreSQL/Redis 卷与网络，并只将服务端口绑定到本机 `127.0.0.1:55432` 和 `127.0.0.1:56379`。启动脚本先等待健康检查，再只对测试数据库应用迁移：

```sh
corepack pnpm test:services:up
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test corepack pnpm --filter @repo/api test
```

集成测试只创建并删除自身的随机认证 fixture，不清空数据库。完成后运行 `corepack pnpm test:services:down`；该命令只针对上述固定项目和 `compose.test.yaml`，并移除其测试卷、网络与容器，不会触及开发或 Demo 服务。
