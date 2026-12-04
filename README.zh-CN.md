# Support Desk Lite

[English](README.md)

一个面向客户和客服的轻量工单应用。Web、Hono API 和 BullMQ Worker 分进程运行。API 与 Web 共用的请求和响应 Schema 在 `packages/contracts`。只有 API 访问 PostgreSQL。

示例数据是虚构的，同时包含中文和英文工单、公开回复、内部备注和知识文章。切换界面语言只改变标签和控件，工单正文、知识正文和预置 AI 文本保持原来的语言。

## 在线 Demo 与角色体验

在 <https://support-demo.omvekk.com/login> 登录。线上 Demo 限制业务写入和实时 AI 执行：创建或修改工单、客服账号、知识和 Provider 配置会被拒绝，Worker 也不会调用 Provider。登录、退出和已授权的读取仍然可用，包括随示例工单保存的预置 AI 摘要和回复建议。

公开账号的密码都是 `support-demo`：

| 角色     | 姓名       | 邮箱                             |
| -------- | ---------- | -------------------------------- |
| Admin    | 苏芮       | `su.rui@supportdesk.example`     |
| Agent    | 陈牧       | `chen.mu@supportdesk.example`    |
| Agent    | 许知远     | `xu.zhiyuan@supportdesk.example` |
| Customer | 林知夏     | `lin.zhixia@northwind.example`   |
| Customer | Bob Harper | `bob.harper@northwind.example`   |

Customer 进入 `/portal/tickets`，只能看到自己的工单和公开消息。Agent 进入 `/desk/overview`，只能看到分配给自己的工单，并可以阅读已发布的知识。Admin 还可以阅读未分配工单。不公开的隔离 Customer 不在这里列出，也不会出现在公开登录卡片中。

## 本地快速启动

安装 Node.js `>=26.13.0 <27`，然后执行：

```sh
npm install --global corepack@0.36.0
corepack enable
corepack pnpm install --frozen-lockfile
cp -n .env.example .env
docker compose -f compose.dev.yaml up -d
cp -n apps/api/.env.example apps/api/.env.local
cp -n apps/web/.env.example apps/web/.env.local
```

`cp -n` 不会覆盖已经存在的环境文件。根目录 `.env` 只给 `compose.dev.yaml` 的本地 PostgreSQL 和 Redis 使用。API 读取 `apps/api/.env.local`，Web 读取 `apps/web/.env.local`。这两份模板把 `BUSINESS_READ_ONLY` 设为 `false`，因此本地可以写入工单和知识。可写 API 在缺少 `AI_PROVIDER_ENCRYPTION_KEY` 时会拒绝启动。在依赖本地 API 之前，替换 `BETTER_AUTH_SECRET`，并设置这把密钥。每个值各执行一次：

```sh
openssl rand -base64 32
```

把两个值写入 `apps/api/.env.local`。不要把密钥放进 `NEXT_PUBLIC_*`。登录不需要启动 Worker。先迁移，再构建 API 及其工作区依赖，然后写入示例数据。`seed:demo` 执行的是 `node dist/demo/seed-cli.js`，只有源码、还没有这次构建时不能 Seed。Seed 直接写入 `DATABASE_URL`，不需要 Redis、Worker 或在线 AI Provider。再次执行会保留已有记录，并只补上新的 fixture key。

```sh
corepack pnpm --filter @repo/db db:migrate
corepack pnpm exec turbo run build --filter=@repo/api
corepack pnpm --filter @repo/api seed:demo
corepack pnpm dev
```

打开 <http://localhost:3000/login>，用上面的公开账号登录。Web 在 <http://localhost:3000>，API 在 <http://localhost:4000>。`GET /health` 不检查数据库。登录后，客户列表和客服列表都会同时显示原有中文工单和新增英文工单。Agent 和 Admin 在 `/desk/knowledge/articles` 阅读已发布知识。

停止本地数据库时不要删除数据卷：

```sh
docker compose -f compose.dev.yaml down
```

## 架构与目录

- `apps/web`：Next.js App Router、工单和知识的浏览器流程，以及 Hono RPC 客户端。
- `apps/api`：Hono HTTP 路由、Better Auth、授权，以及独立的 BullMQ Worker 入口。
- `packages/contracts`：API 与 Web 共用的 Zod Schema 和类型。
- `packages/db`：Drizzle Schema、数据库客户端和迁移。Drizzle 保持 `1.0.0-rc.5`。
- 本地开发的 PostgreSQL 和 Redis 来自 `compose.dev.yaml`，端口绑定在 loopback。

产品行为以 `.scratch/` 下的功能规格为准。工程边界见[架构说明](docs/architecture.md)、[环境配置](docs/environment.md)、[领域词汇](GLOSSARY.md)和 [ADR](docs/adr/)。页面结构与视觉细节见 [DESIGN.md](DESIGN.md)。

## 测试与部署

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

先跑 Vitest，再跑 Playwright。两者都使用 `compose.test.yaml` 的隔离数据库。Playwright 读取 `TEST_DATABASE_URL`，global setup 会向该库写入示例数据。浏览器包在构建时写入 `NEXT_PUBLIC_API_URL`。快速启动里的构建会读取 `apps/web/.env.local`，把 `http://localhost:4000` 写进包里。Playwright 的 API 监听 `http://127.0.0.1:4410`。只在测试进程上设置这个变量，不会替换已经构建进去的地址，所以跑 Playwright 前要用隔离 origin 重新构建，并安装 Chromium。下面的命令先清空已有测试卷，再跑 Vitest，然后按该 origin 重新构建、安装 Chromium、跑 Playwright，最后移除测试卷。如果 Playwright 已经写入过隔离库，要先执行 `corepack pnpm test:services:down` 和 `corepack pnpm test:services:up`，再执行 `corepack pnpm test`。

```sh
corepack pnpm test:services:down
corepack pnpm test:services:up
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  corepack pnpm test
NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build
corepack pnpm --filter @repo/web exec playwright install --with-deps chromium
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  corepack pnpm --filter @repo/web test:e2e
corepack pnpm test:services:down
```

`corepack pnpm build` 也会生成 `seed:demo` 需要的 API `dist`。Pull Request 的 CI 运行冒烟浏览器用例。推送到 `main` 后会运行完整浏览器用例，再发布 API、Web 和 Migration 三个镜像。把该次 Release Summary 里的 `IMAGE_TAG` 填进 Coolify。公开 Demo 保持 `BUSINESS_READ_ONLY=true`。部署、迁移和一次性 Demo Seed 见[部署文档](docs/deployment.md)和 [CI/CD](docs/cicd-overview.md)。

在仓库根目录可以单独构建镜像：

```sh
docker build -f apps/api/Dockerfile --target runner -t support-desk-lite-api .
docker build -f apps/api/Dockerfile --target maintenance -t support-desk-lite-migrate .
docker build -f apps/web/Dockerfile --target runner --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 -t support-desk-lite-web .
```

## 进阶说明

登录并阅读示例工单和知识时，不需要 Worker，也不需要真实 Provider。

快速启动里的 `corepack pnpm dev` 已经启动 API 和 Web。保留这两个进程。再启动其中任何一个都会占用同一端口。Worker 必须使用与可写 API 相同的 `AI_PROVIDER_ENCRYPTION_KEY`。另开一个终端运行：

```sh
corepack pnpm --filter @repo/api dev:worker
```

工单分析和知识索引使用管理员在「AI 助手」页面保存的 Provider 配置。Provider API Key 只在页面写入，不会回显。`OPENDESIGN_*` 和 `QWEN_EMBEDDING_*` 只属于显式开发者 CLI `verify:opendesign` 和 `verify:knowledge`，不是 Worker 运行时配置，也不在 `apps/api/.env.example` 中。见[环境配置](docs/environment.md)。
