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

根 `.env` 只配置本地 PostgreSQL、Redis，不会被 API 或 Web 读取。生产运行配置在 VPS 的 1Panel 中填写，参考 `.env.production.example`；本地 Docker 镜像构建无需准备 `.env.production`，Web 的公开 API 地址通过构建参数传入。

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

## Docker 和部署

完整的构建推送、1Panel 编排、迁移、反向代理和更新步骤见 [部署文档](docs/deployment.md)。

镜像在本机通过 Buildx 按目标平台构建并推送到 Gitea Container Registry；VPS 上的 1Panel Compose 只拉取和运行镜像，不需要源码目录或 Dockerfile。API 与 Worker 共用 API 镜像。将 Registry 地址、owner 和版本标签替换为实际值，并将浏览器 API 地址设为线上公开地址：

```sh
API_IMAGE=gitea.example.com/owner/support-desk-lite-api:release-tag
WEB_IMAGE=gitea.example.com/owner/support-desk-lite-web:release-tag
MAINTENANCE_IMAGE=gitea.example.com/owner/support-desk-lite-api:release-tag-maintenance
NEXT_PUBLIC_API_URL=https://support.example.com

docker login gitea.example.com
docker buildx build --platform linux/amd64 --file apps/api/Dockerfile --target runner --tag "$API_IMAGE" --push .
docker buildx build --platform linux/amd64 --file apps/api/Dockerfile --target maintenance --tag "$MAINTENANCE_IMAGE" --push .
docker buildx build --platform linux/amd64 --file apps/web/Dockerfile --target runner --build-arg NEXT_PUBLIC_API_URL="$NEXT_PUBLIC_API_URL" --tag "$WEB_IMAGE" --push .
```

API runner、API maintenance 和 Web runner 使用相同的 release 版本构建；Worker 通过 API 镜像和不同启动命令运行。Web 镜像的 `NEXT_PUBLIC_API_URL` 在本机 build 时写入浏览器代码；更改该地址要重新构建并推送 Web 镜像。根目录 `compose.yaml` 用于通过 1Panel 编排运行预构建的 Web、API 和独立 Worker，不创建 PostgreSQL 或 Redis。请先在 1Panel 部署这两个服务，将它们保留在 `SYSTEM_NETWORK` 指定的公共网络（模板为 `1panel-network`）。API 加入公共 `system` 和项目私有 `app` 网络，Web 仅加入 `app`，Worker 仅加入 `system`；`app` 由 Compose 按项目名自动创建。然后配置 Gitea Registry 拉取凭据，并在编排环境变量中填写 [.env.production.example](.env.production.example) 的 `API_IMAGE`、`WEB_IMAGE` 与运行参数。`MAINTENANCE_IMAGE` 用于手动运行迁移；模板里的 `NEXT_PUBLIC_API_URL` 只供本机 Web 镜像构建，不需填入 1Panel Compose 环境。数据库连接地址使用该网络中的 PostgreSQL 容器别名和容器端口，不使用 `localhost`。`COMPOSE_PROFILES=analysis` 启用 Worker；可写 API 与 Worker 需要共享的 `AI_PROVIDER_ENCRYPTION_KEY`，AI Analysis 与 Embedding 都使用管理员保存的默认配置，不再注入 `OPENDESIGN_*` 或 `QWEN_EMBEDDING_*`；`BUSINESS_READ_ONLY=false` 启用工单业务写入。从旧版环境变量 Provider 升级时，按[部署文档的切换说明](docs/deployment.md#31-从环境变量-provider-升级一次性切换)操作，先停止旧 Worker 并备份数据库与加密密钥。

### 部署前运行数据库迁移

每次发布如包含数据库迁移，先用本次 release 构建并推送的 maintenance 镜像，在 1Panel 的 **容器列表 → 创建容器** 中创建普通容器，仅运行一次迁移任务。这里的“一次性”描述任务用途，不是编排类型：

1. 先拉取 `MAINTENANCE_IMAGE`，创建容器时选择该镜像，网络选择 `1panel-network`，不发布端口，重启策略为 `no`。
2. 设置运行环境变量 `DATABASE_URL`，使用 1Panel PostgreSQL 在该网络中的别名和容器端口。
3. 保持默认启动命令。它会执行 `drizzle-kit migrate`，迁移成功后容器正常退出；确认退出码为 `0` 后删除这个一次性容器。
4. 再将 1Panel Compose 的 `API_IMAGE` 和 `WEB_IMAGE` 更新到本次 release 标签并重新部署应用。

maintenance 镜像不会作为常驻服务加入默认 Compose，也不会在 API 启动时自动迁移。目标库由操作者通过 `DATABASE_URL` 明确选择；该镜像中的迁移文件与其 release 一致。首次部署若需要虚构演示账号、工单与知识库样例，另行使用 API 镜像显式运行 `node dist/demo/seed-cli.js`，并提供 `DATABASE_URL`、`WEB_ORIGIN`、`BETTER_AUTH_URL` 和 `BETTER_AUTH_SECRET`；Seed 是离线初始化，不需要 Redis 或 Worker。Seed 幂等，不会清空数据，不调用在线 Embedding/生成，只为固定 Demo activation 的公开检索预写确定性向量分块；检测到管理员默认项或 activation 时跳过演示索引初始化，保留现有索引。

该文件将镜像名、Web/API 发布端口、网络名、数据库、Redis、认证和 Provider 加密密钥从 Compose 环境插值，并使用 `pull_policy: always` 拉取对应镜像。Provider 端点与密钥由管理员在正式页面写入数据库，不再来自运行时环境变量。镜像构建规则仍由各服务的 Dockerfile 定义。若部署公开只读演示，将 `BUSINESS_READ_ONLY` 设为 `true` 并停用 `analysis` profile；API 会拒绝工单与知识库业务写入及索引入队，Worker 不会运行，`AI_PROVIDER_ENCRYPTION_KEY` 可留空。

本机开发使用 `compose.dev.yaml` 启动 PostgreSQL 和 Redis；API、Web、Worker 分别通过上面的 `pnpm dev` 命令在主机运行。数据库和 Redis 端口只绑定到 `127.0.0.1`，配置值从根 `.env` 插值。

```sh
docker compose -f compose.dev.yaml up -d
```

Compose 不会自动迁移或清空数据；`apps/api/.env.local` 中的 `DATABASE_URL` 应指向 `127.0.0.1` 映射的本地数据库。按上方开发流程运行迁移和幂等 Seed。关闭依赖服务运行 `docker compose -f compose.dev.yaml down`；不要附加 `-v`，以保留本地数据卷。

也可单独构建：

```sh
docker build -f apps/api/Dockerfile -t support-desk-lite-api .
docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 -t support-desk-lite-web .
```

Compose 中 Next.js 通过 `API_INTERNAL_URL` 使用 `http://api:4000` 与 API 内部通信，浏览器使用构建时公开的 `NEXT_PUBLIC_API_URL`。生产 Web 与 API 应通过同站点反向代理提供访问；`BETTER_AUTH_URL`、`WEB_ORIGIN` 与浏览器 API 地址须按该公开 origin 设置。数据库、认证与 Provider 加密密钥只注入 API/Worker 服务端。此说明提供受控 Compose 配置，不代表已发布到 VPS 或外部基础设施。详细配置契约见 [环境配置](docs/environment.md)。详细边界、RPC 和响应约定见 [架构说明](docs/architecture.md)。
