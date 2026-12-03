# Coolify 手动部署

合并到 `main` 之后，GitHub Actions 做质量检查并发布三个 GHCR 镜像。生产部署、数据库迁移、版本切换和回滚都由操作者在 Coolify 里手动完成。

Actions 不登录 VPS，不调用 Coolify API，不修改 Coolify 里的 `IMAGE_TAG`，也不连接生产数据库。不要给仓库配置会自动部署的 GitHub Webhook，不要打开 Coolify 的自动部署。

本文命令对应仓库里的 [compose.coolify.data.yaml](../compose.coolify.data.yaml) 和 [compose.coolify.yaml](../compose.coolify.yaml)。根目录 [compose.yaml](../compose.yaml) 是原来的 1Panel 编排，Coolify 不使用它。变量模板是 [.env.production.example](../.env.production.example)。发布流程见 [CI/CD](cicd-overview.md)，变量契约见 [环境配置](environment.md)。

本文没有在生产 VPS 上执行过。在服务器上操作前，先用 Coolify 的 Deployable Compose 和 `docker ps` 核对项目名、工作目录和网络名。

## 镜像

| 镜像 | Dockerfile | Target | 运行方式 |
| --- | --- | --- | --- |
| `ghcr.io/<owner>/support-desk-lite-api` | `apps/api/Dockerfile` | `runner` | API：`node dist/server.js`。Worker 复用此镜像，命令 `node dist/worker.js`。 |
| `ghcr.io/<owner>/support-desk-lite-web` | `apps/web/Dockerfile` | `runner` | `node apps/web/scripts/start-server.mjs`，容器端口 3000。 |
| `ghcr.io/<owner>/support-desk-lite-migrate` | `apps/api/Dockerfile` | `maintenance` | 一次性迁移。工作目录 `/repo/packages/db`，用户 `node`。 |

`<owner>` 是 `github.repository_owner` 的小写形式。当前仓库是 `omvekk`，Coolify 里的 `GHCR_OWNER=omvekk`。

三个镜像使用同一个标签：

```text
sha-<完整 Git SHA>-run-<GitHub Run ID>-<Attempt>
```

同一次提交的再次运行会得到新的 Run ID 或 Attempt，不会覆盖已经推送的标签。不要把 `latest` 或浮动的 `main` 标签用于生产。

成功的 Release 运行会在 Summary 写出 `IMAGE_TAG`、三个镜像的完整引用和 digest。只部署出现在成功 Summary 里的标签。中途失败时，Registry 里可能已经有未写入 Summary 的镜像；不要使用那些标签。

工作流只构建 `linux/amd64`。目标 VPS 需要是 x86_64。

`compose.coolify.yaml` 用 `IMAGE_TAG` 选择标签，不直接引用 digest。digest 用来核对某次发布的内容。回滚时把 `IMAGE_TAG` 改回之前 Summary 里的标签。

## 发布前的仓库变量

在 GitHub 仓库 **Settings → Secrets and variables → Actions → Variables** 添加：

```text
NEXT_PUBLIC_API_URL=https://support.example.com
```

它必须是非空的 HTTPS origin，不能带用户名、密码、路径、查询、fragment 或末尾斜杠。不要把它存成 Secret。检查工作流里的 `http://127.0.0.1:4410` 只用于 CI 的生产构建和 Playwright，不会进入发布镜像。

这个值在构建 Web 镜像时写入浏览器代码。修改域名后必须重新发布 Web 镜像，再在 Coolify 里换成新的 `IMAGE_TAG`。只改 Coolify 运行环境不会改变已经构建的前端代码。

`WEB_ORIGIN`、`BETTER_AUTH_URL` 和 `NEXT_PUBLIC_API_URL` 必须是同一个生产 origin。

## GHCR 凭据

Actions 使用内置 `GITHUB_TOKEN` 推送镜像，权限是 `contents: read` 和 `packages: write`。不要把 Coolify 的拉取凭据放进 Actions。

Coolify 拉取私有镜像时使用另一份凭据。GitHub 文档说明 GitHub Packages 的注册表认证使用 personal access token (classic)。Container registry 支持按包授权；拉取只需要 `read:packages`，账号还需要对目标包有读取权限。不要勾选 `repo`。创建页面若因为选择 `write:packages` 而自动带上 `repo`，不要用那枚令牌。拉取令牌只保留 `read:packages`。

在 Coolify 中打开主侧栏 **Registries**，或 **Servers → 目标服务器 → Registries**，选择 **Log in**，provider 选 **GHCR**，registry 填 `ghcr.io`，用户名填该 GitHub 账号，密码填上面的令牌。官方文档写明 Coolify 不把令牌存进自己的数据库，Docker 把它写到服务器用户的 `~/.docker/config.json`，内容是编码而不是加密。每个需要拉取镜像的服务器都要登录一次。界面名称以当前 Coolify 版本为准，依据是 2026-11-27 的 Docker Registries 文档。

包默认继承仓库可见性。若仓库或包是私有的，确认这个 GitHub 账号能读取 `support-desk-lite-api`、`support-desk-lite-web` 和 `support-desk-lite-migrate`。公开包可以匿名拉取；私有包不行。

## 两个 Compose 资源

在 Coolify 里创建两个 Git-based Docker Compose 应用，不要用一键数据库或一键 Redis。

| 资源 | 仓库 | 分支 | Compose 文件 | 自动部署 |
| --- | --- | --- | --- | --- |
| 数据 | `omvekk/support-desk-lite` | `main` | `compose.coolify.data.yaml` | 关 |
| 应用 | `omvekk/support-desk-lite` | `main` | `compose.coolify.yaml` | 关 |

两个资源都不要配置 GitHub Webhook，也不要另建部署分支。自动部署在应用的 Advanced 设置里，文档称 automatic deployment；界面上也可能写作 Auto Deploy。关闭它。

数据资源负责：

- `pgvector/pgvector:0.8.7-pg18-trixie`
- `redis:8.2-alpine`，AOF，`noeviction`，密码认证
- 命名卷。PostgreSQL 18 的挂载点是 `/var/lib/postgresql`，不是 `/var/lib/postgresql/data`
- 固定网络 `support-desk-data`
- 不发布 PostgreSQL 或 Redis 端口

应用资源负责 `api`、`web`、profile `analysis` 的 `worker`，以及 profile `maintenance` 的 `migrate`。正常 Deploy 不要包含 `maintenance`。应用资源不映射宿主机端口，公网只走 Coolify Proxy。

API 与 Worker 加入网络 `app` 和 `support-desk-data`。Web 只加入 `app`。`migrate` 只加入 `support-desk-data`。跨 Compose 项目不能使用 `depends_on`。Web 可以等待同一项目里的 API 健康检查。容器内地址是 `postgres:5432`、`redis:6379` 和 `http://api:4000`。

Compose 里的卷名 `support-desk-postgres-data` 和 `support-desk-redis-data` 不随 Coolify 的显示名称变化。Coolify 文档说明托管卷还会加上资源标识前缀，`external: true` 的卷才保留原名。这两份 Compose 的卷不是 external，所以服务器上的实际名称可能是 `<资源标识>_support-desk-postgres-data`。这个前缀在同一个数据资源存续期间保持不变；删除并重建资源会换新的标识，并指向另一套空卷。首次部署后打开 **Persistent Storages** 和 Deployable Compose，用 `docker volume ls` 记下真实名称，以后只复用这一套卷。

网络也要核对。数据文件声明 `name: support-desk-data`。部署后执行 `docker network ls`，确认这个名字存在，并且 PostgreSQL 与 Redis 接在上面。如果 Deployable Compose 把网络改成了别的名字，不要部署应用资源，先按该 Coolify 版本修正，使两个项目使用同一个网络。应用文件把 `support-desk-data` 标成 external，Compose 不会在应用项目里创建它。

不要用 **Connect To Predefined Network** 代替 `support-desk-data`。那是 Coolify destination 网络，不能保证另一个 Compose 项目里的服务名 `postgres` 和 `redis` 可解析。

## 环境变量

密码用 `openssl rand -hex 32` 生成。hex 不会引入 URL 保留字符。`AI_PROVIDER_ENCRYPTION_KEY` 和 `BETTER_AUTH_SECRET` 仍用 `openssl rand -base64 32`。不要把真实值提交到仓库。

数据资源：

```dotenv
POSTGRES_DB=support_desk
POSTGRES_USER=support_desk
POSTGRES_PASSWORD=<openssl rand -hex 32>
REDIS_PASSWORD=<openssl rand -hex 32>
```

应用资源在可写模式：

```dotenv
GHCR_OWNER=omvekk
IMAGE_TAG=<Release Summary 中的标签>
COMPOSE_PROFILES=analysis
WEB_ORIGIN=https://support.example.com
BETTER_AUTH_URL=https://support.example.com
BETTER_AUTH_SECRET=<至少 32 字符>
DATABASE_URL=postgresql://support_desk:<同一 POSTGRES_PASSWORD>@postgres:5432/support_desk
REDIS_URL=redis://:<同一 REDIS_PASSWORD>@redis:6379/0
BUSINESS_READ_ONLY=false
AI_PROVIDER_ENCRYPTION_KEY=<openssl rand -base64 32>
API_INTERNAL_URL=http://api:4000
```

`API_INTERNAL_URL` 只给 Web。`DATABASE_URL` 给 API、Worker 和 migrate。加密密钥给 API 与 Worker；只读模式可以留空。不要把 `maintenance` 写进 `COMPOSE_PROFILES`。

API 在 `NODE_ENV=production` 时不读取 `.env.local`。运行配置全部来自 Coolify 注入的环境变量。

## 首次部署

1. 配好仓库变量 `NEXT_PUBLIC_API_URL`，合并到 `main`，等 Release 成功，从 Summary 复制 `IMAGE_TAG` 和三个 digest。
2. 在 Coolify 配好 GHCR 登录。
3. 创建数据资源，填数据段变量，关闭自动部署，然后 Deploy。
4. 确认 PostgreSQL 健康检查通过，Redis 的 `redis-cli ping` 通过，网络名是 `support-desk-data`，并记录真实卷名。
5. 用下面的迁移步骤，以该 `IMAGE_TAG` 的 migrate 镜像对空库执行第一次迁移。退出码必须是 0。
6. 正式业务库只运行首位 Admin CLI。演示库只运行 Demo Seed。不要在同一个库上两条都跑。
7. 创建应用资源，填应用段变量，关闭自动部署。配置域名后再 Deploy。
8. 按[启动和验证](#启动和验证)检查。

首次部署时应用容器还没启动，所以先用 `docker run` 跑迁移镜像，不要等应用资源的 Compose 项目出现。

## 迁移

Migration 镜像的默认命令是：

```text
node node_modules/drizzle-kit/bin.cjs migrate --config drizzle.config.ts
```

工作目录 `/repo/packages/db`，用户 `node`。不要改成 `drizzle-kit migrate`。不要在命令行打印 `DATABASE_URL`。

在 VPS 上准备连接串。下面的 `read -rs` 不回显，也不要再 echo 这个变量：

```sh
read -rs DATABASE_URL
export DATABASE_URL
```

值的形式是 `postgresql://support_desk:<hex-password>@postgres:5432/support_desk`。主机名必须是数据 Compose 里的服务名 `postgres`，因为容器会加入 `support-desk-data`。

然后执行，并把标签换成 Summary 里的值：

```sh
docker run --rm --pull always \
  --network support-desk-data \
  --env DATABASE_URL \
  "ghcr.io/omvekk/support-desk-lite-migrate:${IMAGE_TAG}"
migrate_status=$?
unset DATABASE_URL
echo "migrate_exit=${migrate_status}"
```

`docker run` 的退出码就是迁移退出码。成功时它是 0，容器随后被 `--rm` 删除。运行期间 root 仍可能通过 `docker inspect` 看到环境变量；不要在容器还在时把 inspect 输出贴到日志或工单里。

不要运行不带 `--quiet` 的 `docker compose config`，它会展开密钥。

应用资源已经至少部署过一次时，也可以用 Coolify 实际生成的 Compose 文件。先找到容器：

```sh
docker ps --filter network=support-desk-data \
  --format '{{.Names}} {{.Label "com.docker.compose.project"}} {{.Label "com.docker.compose.project.working_dir"}} {{.Label "com.docker.compose.project.config_files"}}'
```

`com.docker.compose.project.working_dir` 和 `com.docker.compose.project.config_files` 是 Docker Compose 写入的标签。Coolify 的配置目录没有在本文被这台服务器验证过，所以不要猜 `/data/coolify/...`。使用标签里的工作目录、项目名和配置文件。确认该环境里的 `IMAGE_TAG` 已经是准备迁移的标签，但应用容器仍处于停止状态之后：

```sh
docker compose \
  --project-name "$PROJECT" \
  --project-directory "$WORKDIR" \
  --file "$CONFIG_FILE" \
  --profile maintenance \
  run --rm --no-deps migrate
echo "migrate_exit=$?"
```

`--no-deps` 避免 Compose 顺带启动 API。`migrate` 的 `restart` 是 `no`，进程结束后不常驻。

Coolify 没有文档化的按钮来单独运行 `maintenance` profile。上面的服务器命令是实际执行方式。GitHub Actions 不执行这条命令。

退出码不是 0 时，不要部署新版本。先看该容器日志，再查询 `drizzle.__drizzle_migrations`，确认哪些迁移已经写入，然后再决定重试或按备份恢复。本地用同一条镜像命令对临时的 `pgvector/pgvector:0.8.7-pg18-trixie` 空库执行过一次：退出码为 0，`vector` 扩展版本是 0.8.7，迁移表在 `drizzle` schema 下有 15 行。生产库的行数会随以后的迁移增加。

升级时的顺序是：

1. 备份 PostgreSQL。
2. 保持数据资源运行。只停止应用资源里的 API、Web 和 Worker。
3. 用新标签的 migrate 镜像执行迁移。
4. 确认 `migrate_exit=0`。
5. 在 Coolify 把 `IMAGE_TAG` 改成这个新标签。不需要为此修改 Git 仓库。
6. 在应用资源点击 Deploy。
7. 检查应用；可写模式再检查 Worker。

迁移失败就停在第 4 步。

## 首位 Admin

只对正式业务库执行。需要交互式 TTY，以及 `BUSINESS_READ_ONLY=false`。命令使用 API runner 镜像，不是 migrate 镜像。工作目录是镜像默认的 `/app`。

```sh
read -rs DATABASE_URL
read -rs BETTER_AUTH_SECRET
export DATABASE_URL BETTER_AUTH_SECRET
docker run --rm -it \
  --network support-desk-data \
  --env NODE_ENV=production \
  --env BUSINESS_READ_ONLY=false \
  --env DATABASE_URL \
  --env BETTER_AUTH_SECRET \
  --env WEB_ORIGIN=https://support.example.com \
  --env BETTER_AUTH_URL=https://support.example.com \
  "ghcr.io/omvekk/support-desk-lite-api:${IMAGE_TAG}" \
  node dist/auth/initialize-first-admin-cli.js
admin_status=$?
unset DATABASE_URL BETTER_AUTH_SECRET
echo "admin_init_exit=${admin_status}"
```

按提示输入登录邮箱和密码。密码不回显。成功时退出码为 0。数据库里已经有 Admin 时，命令会拒绝初始化并保留现有数据。不要在这条路径之后再跑 Demo Seed。

## Demo Seed

只对演示库执行。不要先创建正式 Admin。Seed 使用 API runner：

```sh
read -rs DATABASE_URL
read -rs BETTER_AUTH_SECRET
export DATABASE_URL BETTER_AUTH_SECRET
docker run --rm \
  --network support-desk-data \
  --env NODE_ENV=production \
  --env BUSINESS_READ_ONLY=false \
  --env DATABASE_URL \
  --env BETTER_AUTH_SECRET \
  --env WEB_ORIGIN=https://support.example.com \
  --env BETTER_AUTH_URL=https://support.example.com \
  "ghcr.io/omvekk/support-desk-lite-api:${IMAGE_TAG}" \
  node dist/demo/seed-cli.js
seed_status=$?
unset DATABASE_URL BETTER_AUTH_SECRET
echo "seed_exit=${seed_status}"
```

Seed 不需要 `REDIS_URL`，也不调用在线 Provider。提供 `AI_PROVIDER_ENCRYPTION_KEY` 时，演示 Provider 配置用这把密钥加密；省略时使用代码里的 demo-only 测试密钥。重复执行不会清空现有业务数据。它不是每次部署的步骤。

可写展示库随后按完整业务模式启动。公开演示库按只读模式启动。

## 域名和路径

应用资源使用同一个域名。在 **Domains** 里为 Compose 的每个对外服务添加一条路由，选择对应的 Service、容器端口和路径。依据是 2026-11-27 的 Coolify Domains 文档。

| 域名路径 | Service | 容器端口 |
| --- | --- | --- |
| `/` | `web` | 3000 |
| `/api` | `api` | 4000 |
| `/health` | `api` | 4000 |
| `/reference` | `api` | 4000 |

Coolify 默认会去掉配置的路径前缀。`https://support.example.com/api/v1/health` 会变成容器里的 `/v1/health`，API 会返回 404。

在应用资源打开 **Advanced → Proxy → Path prefixes**，选择 **Keep paths as-is**。这样 `/api/v1/health` 到达 API 时仍是 `/api/v1/health`。选项名称以当前版本为准；Domains 文档使用的就是这个位置和名称。

部署后用浏览器或 `curl` 请求：

```text
https://support.example.com/api/v1/health
https://support.example.com/health
https://support.example.com/login
```

前两个应返回 API 的 JSON，而不是 Web 的 HTML，也不是路径被截短后的 404。`/reference` 只在需要 Scalar 文档时检查。

更具体的路径优先于 `/`。三个 API 路径和 Web 根路径都要保持可用。不要依赖根路径在 API 路由失效时接住 `/api`。

## 启动和验证

| 模式 | 初始化 | 运行的服务 |
| --- | --- | --- |
| 正式业务库 | 首位 Admin CLI | `api`、`web`、`worker`。`COMPOSE_PROFILES=analysis`，`BUSINESS_READ_ONLY=false`。 |
| 可写展示库 | Demo Seed | 同上。启用真实分析前，先在「AI 助手」保存默认 Provider。 |
| 公开只读 Demo | Demo Seed | 只有 `api` 和 `web`。见下一节。 |

`/health` 只说明 API 进程能响应 `{ "status": "ok" }`。它不检查 PostgreSQL、Redis 或迁移是否完成。登录并读取工单，才能确认数据库、Cookie 和 CORS。

Better Auth 按直接连到 API 的 socket peer 分桶限流。反向代理后面，这个 peer 是代理，不是访客 IP。API 会覆盖请求自带的 `X-Forwarded-For`。

客服管理交付前确认生产 API 没有关掉 Better Auth 限流。隔离评审时的临时关闭不能留在交付配置里。

## 公开只读

只读库必须只含虚构数据。应用资源改为：

```dotenv
COMPOSE_PROFILES=
BUSINESS_READ_ONLY=true
AI_PROVIDER_ENCRYPTION_KEY=
```

`REDIS_URL` 仍要填写，因为 Compose 把它列为必填；只读 API 不会用它建队列。

从可写切到只读时，先停止已经运行的 Worker。只清空 profile 不会停掉旧容器，旧进程里可能仍是 `BUSINESS_READ_ONLY=false`。用上一节找到的项目名和配置文件：

```sh
docker compose \
  --project-name "$PROJECT" \
  --project-directory "$WORKDIR" \
  --file "$CONFIG_FILE" \
  --profile analysis \
  stop worker
docker compose \
  --project-name "$PROJECT" \
  --project-directory "$WORKDIR" \
  --file "$CONFIG_FILE" \
  --profile analysis \
  rm -f worker
```

然后再改环境并 Deploy。若只读环境仍启动了 Worker，进程会在读取数据库和 Redis 之前打印说明并退出，退出码为 0。`restart: on-failure` 不会重启这次退出。

## 镜像回滚

普通回滚只改应用资源的 `IMAGE_TAG`，改回上一个成功 Summary 的标签，然后 Deploy。不要把恢复数据库备份当作普通回滚。新版本运行期间写入的数据会在恢复旧备份时丢失。

前提是新旧应用都能在当前数据库结构上运行。迁移应按扩展再收缩的方式编写：先加兼容结构，等旧版本不再部署之后再删除旧结构。

如果新迁移已经让旧镜像无法运行，不要把旧 `IMAGE_TAG` 部署到这个库上。先停止写入，再走数据库恢复。

## 数据库备份与恢复

升级前备份。在数据网络上找到 PostgreSQL 容器：

```sh
docker ps --filter network=support-desk-data --format '{{.ID}} {{.Names}} {{.Image}}'
```

确认镜像是 `pgvector/pgvector:0.8.7-pg18-trixie` 之后，在服务器上把备份写到受限文件。容器内执行 `pg_dump`，密码不会出现在命令行：

```sh
umask 077
docker exec "$POSTGRES_CONTAINER" \
  pg_dump -U support_desk -d support_desk -Fc \
  > "/var/backups/support-desk-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

用户名和数据库名要与 `POSTGRES_USER`、`POSTGRES_DB` 一致。不要把 dump 放进 Git 仓库。

恢复只在数据库结构无法兼容时进行。恢复前：

1. 停止 API、Web 和 Worker，避免继续写入。保持 PostgreSQL 容器运行。
2. 写下恢复点，以及从该时点到现在会丢失的写入窗口。
3. 先按上面的命令备份当前库，确认 dump 文件非空。
4. 记录操作时间、操作者和将要灌回的 dump 路径。
5. 把 Coolify 里的 `AI_PROVIDER_ENCRYPTION_KEY` 换成与该 dump 同时期的密钥。密钥和库不匹配时，已保存的 Provider API Key 无法解密。当前没有轮换流程。

然后把选定的 custom-format dump 灌回。`$DUMP` 是第 4 步记下的文件。容器内本地连接使用镜像自己的认证，密码不写进命令行：

```sh
docker exec -i "$POSTGRES_CONTAINER" \
  pg_restore -U support_desk -d support_desk --clean --if-exists --exit-on-error \
  < "$DUMP"
restore_status=$?
echo "restore_exit=${restore_status}"
```

`restore_exit` 不是 0 时，不要启动应用。退出码为 0 之后，再确认扩展和迁移表：

```sh
docker exec "$POSTGRES_CONTAINER" \
  psql -U support_desk -d support_desk -v ON_ERROR_STOP=1 \
  -c '\dx vector' \
  -c 'SELECT count(*) FROM drizzle.__drizzle_migrations;'
```

这条 `pg_restore` 形式已在本机临时的 `pgvector/pgvector:0.8.7-pg18-trixie` 库上执行过：先 `pg_dump -Fc`，删掉一张表后再灌回，退出码为 0，行回到库中。那不是生产库，也不是本项目的完整 schema。生产恢复后仍要用上面的查询核对 `vector` 和 `drizzle.__drizzle_migrations`，再按恢复点部署对应的 `IMAGE_TAG`。

不要删除 PostgreSQL 或 Redis 的数据卷。应用容器本身不保存业务文件。

## Redis 与 BullMQ

Redis 打开了 AOF，淘汰策略是 `noeviction`。队列键不应被当成缓存丢掉。

Worker 在迁移和回滚前应先停止，避免旧代码继续消费队列。未完成的 BullMQ 任务可能依赖某一版应用写入的载荷。当前没有数据库与队列的自动对账。回滚应用镜像后，不要假定 Redis 里的旧任务仍可由另一版本安全重放；先查看队列，必要时在确认业务状态后丢弃无法识别的任务。Redis 数据丢失或进程中断可能留下 pending 或 processing 的分析，需要人工处理。

`AI_PROVIDER_ENCRYPTION_KEY` 与数据库备份放在一起保管。它不是 Redis 里的数据，但恢复数据库时必须使用同一把密钥。

## 从环境变量 Provider 迁到页面配置

若旧库仍依赖已删除的 `OPENDESIGN_*` 和 `QWEN_EMBEDDING_*` 环境变量，这些值不会被导入数据库。升级时先停止旧 Worker，备份数据库，单独保存新的 `AI_PROVIDER_ENCRYPTION_KEY`，再执行本次迁移。迁移本身不调用 Provider。

启动新 API 后，由管理员在「AI 助手」重新录入分析与 Embedding 配置并设为默认。Key 保存后不可回显。首次受管重建完成前，旧的知识分块不参与检索。确认新 Worker 使用数据库里的默认配置之后，再在服务商侧吊销旧 Key。

## 保留的 compose.yaml

[compose.yaml](../compose.yaml) 继续描述 1Panel 编排：镜像变量是 `API_IMAGE` 和 `WEB_IMAGE`，外部网络是 `SYSTEM_NETWORK`，并通过 `API_HOST_PORT`、`WEB_HOST_PORT` 绑定宿主机回环端口。那份文件没有 PostgreSQL、Redis 或 migrate 服务。新的生产路径不要改它，也不要把它交给 Coolify。
