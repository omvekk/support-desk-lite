# TypeScript 全栈 Monorepo Starter

使用 Next.js App Router 和独立 Hono API 的 TypeScript 起点。共享契约位于 `packages/contracts`，数据库只由 API 访问。

## Support Desk Lite 开发入口

当前运行代码仍是 starter，产品实施从[工程规则](AGENTS.md)、[Final Spec](.scratch/support-desk-mvp/spec.md)和[已发布票据](.scratch/support-desk-mvp/issues/)进入。页面开发必须结合 [DESIGN.md](DESIGN.md)、[具体页面与票据映射](.scratch/support-desk-mvp/spec.md#prototype-and-ticket-map)以及[原型评审入口](prototypes/index.html)；原型已确认的界面不代表后端业务已经实现。技术边界和运行配置分别见[架构说明](docs/architecture.md)与[环境配置](docs/environment.md)。

## 技术栈和目录

- pnpm workspaces、Turborepo、Node.js 26 LTS
- `apps/web`：Next.js App Router、Cache Components、React Compiler、Tailwind CSS、Hono RPC 客户端
- `apps/api`：Hono、Zod、Better Auth、独立 HTTP 服务
- `packages/contracts`：共享 Zod Schema 和类型
- `packages/db`：PostgreSQL、Drizzle ORM `1.0.0-rc.5`
- TypeScript strict、Biome、Vitest、Docker Compose

## 开发

安装 Node.js `>=26.13.0 <27`，然后执行：

```sh
npm install --global corepack@0.36.0
corepack enable
corepack pnpm install --frozen-lockfile
docker compose -f compose.dev.yaml up -d postgres redis
cp apps/api/.env.example apps/api/.env.local
cp apps/web/.env.example apps/web/.env.local
corepack pnpm --filter @repo/db db:migrate
corepack pnpm dev
# In a second terminal, start the independent AI Worker after setting OPENDESIGN_API_KEY.
corepack pnpm --filter @repo/api dev:worker
```

启动前将 `apps/api/.env.local` 中的 `BETTER_AUTH_SECRET` 换成随机值（可用 `openssl rand -base64 32` 生成），并在同一文件中填写服务端密钥 `OPENDESIGN_API_KEY`。`OPENDESIGN_API_BASE_URL` 与 `OPENDESIGN_MODEL` 使用模板中的 OpenDesign Cloud 账户配置；不要把密钥复制到 Web 环境或聊天中。Web 位于 <http://localhost:3000>，API 位于 <http://localhost:4000>。分别启动可以使用 `corepack pnpm --filter @repo/api dev`、`corepack pnpm --filter @repo/api dev:worker` 和 `corepack pnpm --filter @repo/web dev`；`/app` 提供 email/password 注册、登录和退出示例。API 健康检查不依赖数据库连接。

首页的 Server Component 在 Suspense 边界内请求健康接口；`/app` 提供浏览器交互和 API 契约示例。API 不可用时页面展示错误信息。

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

`docker compose -f compose.dev.yaml up -d` 启动本地 PostgreSQL；API 模板中的连接串指向本地开发数据库。仅 API 可访问数据库。迁移命令：

```sh
corepack pnpm --filter @repo/db db:generate
corepack pnpm --filter @repo/db db:migrate
corepack pnpm --filter @repo/db db:check
```

仅在 `DATABASE_URL` 指向已配置的目标 PostgreSQL 时执行迁移。

## Docker 和部署

从仓库根目录构建并启动 API/Web 容器组。先将 `.env.example` 复制为 `.env`，设置随机认证密钥并将 DATABASE_URL 指向已单独部署且已迁移的 PostgreSQL：

```sh
cp .env.example .env
docker compose up --build
```

Compose 不包含 PostgreSQL。需要完整本地业务栈时，可用 `docker compose -f compose.yaml -f compose.dev.yaml --profile analysis up --build` 同时启动 API、Web、开发数据库、Redis 和独立 Worker；需在 `.env` 中设置 `OPENDESIGN_API_KEY`。只运行本地数据库和 Redis 时，使用 `docker compose -f compose.dev.yaml up -d postgres redis`。

也可单独构建：

```sh
docker build -f apps/api/Dockerfile -t starter-api .
docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 -t starter-web .
```

Compose 中 Next.js 使用 `http://api:4000` 与 API 内部通信，浏览器使用公开的 `http://localhost:4000`。部署到其他域名时，构建 Web 时设置浏览器可访问的 `NEXT_PUBLIC_API_URL`，运行时设置 `API_INTERNAL_URL`、`BETTER_AUTH_URL` 与 API 的 `WEB_ORIGIN`。数据库连接串和认证密钥只提供给 API。详细配置契约见 [环境配置](docs/environment.md)。详细边界、RPC 和响应约定见 [架构说明](docs/architecture.md)。
