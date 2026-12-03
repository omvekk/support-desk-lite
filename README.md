# Support Desk Lite

一个中英文支持工单 MVP。Web、Hono API 和 BullMQ Worker 分进程运行；共享 API 契约位于 `packages/contracts`，PostgreSQL 只由 API 访问。

## Support Desk Lite 开发入口

产品范围以[Final Spec](.scratch/support-desk-mvp/spec.md)为准，页面开发须结合 [DESIGN.md](DESIGN.md) 和[具体页面与票据映射](.scratch/support-desk-mvp/spec.md#prototype-and-ticket-map)。工程边界与运行配置分别见[架构说明](docs/architecture.md)和[环境配置](docs/environment.md)。

## 技术栈和目录

- pnpm workspaces、Turborepo、Node.js 26 LTS
- `apps/web`：Next.js App Router、Cache Components、React Compiler、Tailwind CSS、Hono RPC 客户端
- `apps/api`：Hono、Zod、Better Auth、API HTTP 服务和独立 BullMQ Worker
- `packages/contracts`：共享 Zod Schema 和类型
- `packages/db`：PostgreSQL、Drizzle ORM `1.0.0-rc.5`
- TypeScript strict、Biome、Vitest、Docker Compose

## 开发

安装 Node.js `>=26.13.0 <27`，然后执行：

首次启动本地 Compose 前，将 `.env.example` 复制为根 `.env`。如果根 `.env` 已存在，不要覆盖；确认其中的 `POSTGRES_DB`、`POSTGRES_USER`、`POSTGRES_PASSWORD`、`POSTGRES_PORT` 和 `REDIS_PORT` 已配置。API、Web、Worker 的本地环境变量分别由应用目录下的 `.env.local` 提供。

根 `.env` 只配置本地 PostgreSQL、Redis，不会被 API 或 Web 读取。生产运行配置在 Coolify 中填写，参考 `.env.production.example` 和[部署文档](docs/deployment.md)。本地 Docker 镜像构建无需准备 `.env.production`，Web 的公开 API 地址通过构建参数传入。

```sh
npm install --global corepack@0.36.0
corepack enable
corepack pnpm install --frozen-lockfile
cp -n .env.example .env
docker compose -f compose.dev.yaml up -d
cp apps/api/.env.example apps/api/.env.local
cp apps/web/.env.example apps/web/.env.local
corepack pnpm --filter @repo/db db:migrate
corepack pnpm dev
# In a second terminal, start the independent AI Worker after setting AI_PROVIDER_ENCRYPTION_KEY.
corepack pnpm --filter @repo/api dev:worker
```

启动前将 `apps/api/.env.local` 中的 `BETTER_AUTH_SECRET` 换成随机值（可用 `openssl rand -base64 32` 生成），并用同一命令生成 `AI_PROVIDER_ENCRYPTION_KEY`；可写 API 与 Worker 必须共享这个服务端密钥，只读 API 可省略。工单分析与知识索引都使用管理员在「AI 助手」页面保存的默认配置；Provider API Key 只在页面写入、不会回显。`OPENDESIGN_*` 与 `QWEN_EMBEDDING_*` 仅供显式开发者 CLI（`verify:opendesign` / `verify:knowledge`）使用，不是 Worker 运行时配置，也不在 `apps/api/.env.example` 中。不要把密钥放进 Web 环境、浏览器、日志或聊天。完成工作区构建后，运行 `corepack pnpm --filter @repo/api seed:demo` 创建虚构演示账号与工单。Web 位于 <http://localhost:3000>，API 位于 <http://localhost:4000>；本地 API 模板启用业务写入，可分别运行 `corepack pnpm --filter @repo/api dev`、`corepack pnpm --filter @repo/api dev:worker` 和 `corepack pnpm --filter @repo/web dev`。API 基础健康检查不依赖数据库连接。

Customer Portal 使用 `/portal/tickets`，Support Desk 使用 `/desk/tickets`；登录位于 `/login`。API 不可用时页面会显示对应错误反馈。

Next.js 从 `apps/web/.env.local` 读取 Web 配置，API 从 `apps/api/.env.local` 读取配置。`NEXT_PUBLIC_API_URL` 是构建时写入浏览器代码的公开 API 地址；`API_INTERNAL_URL` 和 `BUSINESS_READ_ONLY` 只在 Next.js 服务端使用，前者必须能从 Web 进程访问 API，后者必须与 API 的同名设置一致。修改公开地址后需重新构建 Web。`WEB_ORIGIN` 是 API 允许跨域访问的 Web origin，生产环境按实际地址设置。不要把密钥放入 `NEXT_PUBLIC_*`。

## 检查和生产构建

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

单独构建可使用 `corepack pnpm --filter @repo/api build` 和 `corepack pnpm --filter @repo/web build`；分别通过 `corepack pnpm --filter @repo/api start` 和 `corepack pnpm --filter @repo/web start` 启动构建产物。先构建 workspace 依赖，或使用根目录 `corepack pnpm build`。

独立执行应用检查时，使用 `corepack pnpm exec turbo run typecheck test --filter=@repo/web` 或 `corepack pnpm exec turbo run typecheck test --filter=@repo/api`；Turbo 会先构建所需的工作区依赖。Web 的 standalone 生产进程使用进程环境变量，启动前需提供 `API_INTERNAL_URL`；开发时的 `.env.local` 不会由该入口自动加载。

## 数据库

`compose.dev.yaml` 在受控本地模式只提供 PostgreSQL 和 Redis，端口绑定到 loopback；本机运行的 API 和 Worker 通过 `localhost` 访问这些服务。执行迁移前先应用模板并确认 `apps/api/.env.local` 指向本地实例：

```sh
corepack pnpm --filter @repo/db db:generate
corepack pnpm --filter @repo/db db:migrate
corepack pnpm --filter @repo/db db:check
```

仅在 `DATABASE_URL` 指向已配置的目标 PostgreSQL 时执行迁移。

## Docker 和生产部署

合并到 `main` 后，GitHub Actions 构建 API、Web 和 Migration 三个镜像并推送到 GHCR。Worker 使用 API 镜像。Actions 不构建 PostgreSQL 或 Redis 镜像。Coolify 里 PostgreSQL、Redis 和业务应用是三个独立资源；应用 Compose 关闭自动部署，操作者修改 `IMAGE_TAG` 后手动部署。首次部署、迁移、初始化和回滚见 [部署文档](docs/deployment.md)。

本机开发使用 `compose.dev.yaml` 启动 PostgreSQL 和 Redis。API、Web 和 Worker 通过上面的 pnpm 命令在主机运行。关闭依赖服务时不要附加 `-v`，以保留本地数据卷。

```sh
docker compose -f compose.dev.yaml up -d
docker compose -f compose.dev.yaml down
```

也可单独构建镜像。构建上下文是仓库根目录：

```sh
docker build -f apps/api/Dockerfile --target runner -t support-desk-lite-api .
docker build -f apps/api/Dockerfile --target maintenance -t support-desk-lite-migrate .
docker build -f apps/web/Dockerfile --target runner --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 -t support-desk-lite-web .
```

生产 Web 与 API 使用同一个 HTTPS origin。浏览器地址在构建 Web 镜像时写入，服务端渲染使用 `API_INTERNAL_URL=http://api:4000`。详细配置契约见 [环境配置](docs/environment.md)。
