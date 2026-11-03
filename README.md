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

```sh
npm install --global corepack@0.36.0
corepack enable
corepack pnpm install --frozen-lockfile
docker compose -p support-desk-local -f compose.yaml -f compose.dev.yaml up -d postgres redis
cp apps/api/.env.example apps/api/.env.local
cp apps/web/.env.example apps/web/.env.local
corepack pnpm --filter @repo/db db:migrate
corepack pnpm dev
# In a second terminal, start the independent AI Worker after setting OPENDESIGN_API_KEY.
corepack pnpm --filter @repo/api dev:worker
```

启动前将 `apps/api/.env.local` 中的 `BETTER_AUTH_SECRET` 换成随机值（可用 `openssl rand -base64 32` 生成），并填写服务端密钥 `OPENDESIGN_API_KEY`。`OPENDESIGN_API_BASE_URL` 与 `OPENDESIGN_MODEL` 使用模板中的 OpenDesign Cloud 账户配置；不要把密钥放进 Web 环境或聊天中。完成工作区构建后，运行 `corepack pnpm --filter @repo/api seed:demo` 创建虚构演示账号与工单。Web 位于 <http://localhost:3000>，API 位于 <http://localhost:4000>；本地 API 模板启用业务写入，可分别运行 `corepack pnpm --filter @repo/api dev`、`corepack pnpm --filter @repo/api dev:worker` 和 `corepack pnpm --filter @repo/web dev`。API 基础健康检查不依赖数据库连接。

Customer Portal 使用 `/portal/tickets`，Support Desk 使用 `/desk/tickets`；登录位于 `/login`。API 不可用时页面会显示对应错误反馈。

Next.js 从 `apps/web/.env.local` 读取 Web 配置，API 从 `apps/api/.env.local` 读取配置。`NEXT_PUBLIC_API_URL` 是构建时写入浏览器代码的公开 API 地址；`API_INTERNAL_URL` 只在 Next.js 服务端使用，必须能从 Web 进程访问 API。修改公开地址后需重新构建 Web。`WEB_ORIGIN` 是 API 允许跨域访问的 Web origin，生产环境按实际地址设置。不要把密钥放入 `NEXT_PUBLIC_*`。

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

`compose.dev.yaml` 在受控本地模式提供 PostgreSQL 和 Redis，端口只绑定到 loopback；API 模板中的连接串指向该数据库。仅 API/Worker 可通过私有 Docker 网络访问这些服务。执行迁移前先应用模板并确认 `apps/api/.env.local` 指向本地测试实例：

```sh
corepack pnpm --filter @repo/db db:generate
corepack pnpm --filter @repo/db db:migrate
corepack pnpm --filter @repo/db db:check
```

仅在 `DATABASE_URL` 指向已配置的目标 PostgreSQL 时执行迁移。

## Docker 和部署

公开只读 Compose 面向受控的演示部署：Web 和 API 是唯一发布端口，API 固定拒绝业务写入；`DATABASE_URL` 指向已迁移且仅对应用主机开放的 PostgreSQL。先复制 `.env.example`，设置认证密钥和真实数据库地址：

```sh
cp .env.example .env
docker compose -p support-desk-public up --build
```

该模式不向 API 注入 Redis 地址或 Provider 凭据。Worker 只在 `analysis` profile 下单独运行；公开模式手动启动它时会先安全退出，不连接 Redis 或模型服务：

```sh
docker compose -p support-desk-public --profile analysis run --rm worker
```

完整的受控本地业务流程由叠加 `compose.dev.yaml` 启动，它提供独立 Worker、PostgreSQL 和 Redis。数据库与 Redis 只绑定到 `127.0.0.1` 供本机工具访问，并且容器间只位于私有后端网络。此开发配置包含固定的本地开发凭据，不用于公网主机。先在 `.env` 中配置 `OPENDESIGN_API_KEY`，再运行：

```sh
docker compose -p support-desk-full -f compose.yaml -f compose.dev.yaml --profile analysis up --build
```

迁移前需明确设置目标 `DATABASE_URL`。本地完整模式的 API/Worker 使用 `postgres` 与 `redis` 服务名；主机上的迁移工具使用映射到 `127.0.0.1` 的数据库地址。Compose 不会自动迁移或清空数据。服务启动后运行 `docker compose -p support-desk-full exec api node dist/demo/seed-cli.js` 创建或补齐虚构演示账号与工单；Seed 可重复运行，不调用 AI、不清空既有数据。关闭服务分别使用相同 Compose 参数加 `down`；不要附加 `-v`，以保留业务卷。

也可单独构建：

```sh
docker build -f apps/api/Dockerfile -t support-desk-lite-api .
docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 -t support-desk-lite-web .
```

Compose 中 Next.js 使用 `http://api:4000` 与 API 内部通信，浏览器使用构建时公开的 `NEXT_PUBLIC_API_URL`。生产 Web 与 API 应位于同站点；反向代理可将同站点 Web/API 地址分别转发到 Compose 暴露端口。运行时设置 `API_INTERNAL_URL`、`BETTER_AUTH_URL` 与 API 的 `WEB_ORIGIN`。数据库、认证和 Provider 秘密只提供给 API/Worker 服务端。此说明提供受控 Compose 配置，不代表已发布到 VPS 或外部基础设施。详细配置契约见 [环境配置](docs/environment.md)。详细边界、RPC 和响应约定见 [架构说明](docs/architecture.md)。
