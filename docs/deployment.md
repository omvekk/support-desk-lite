# Coolify 手动部署

合并到 `main` 之后，GitHub Actions 做质量检查并发布三个 GHCR 镜像。生产部署、数据库迁移、版本切换和回滚都由操作者在 Coolify 里手动完成。

Actions 不登录 VPS，不调用 Coolify API，不修改 Coolify 里的 `IMAGE_TAG`，也不连接生产数据库。不要给仓库配置会自动部署的 GitHub Webhook，不要打开 Coolify 的自动部署。

本文命令对应仓库里的 [compose.coolify.yaml](../compose.coolify.yaml)。PostgreSQL 和 Redis 是 Coolify 里的独立 Database 资源，不在这份 Compose 里。根目录 [compose.yaml](../compose.yaml) 是原来的 1Panel 编排，Coolify 不使用它。变量模板是 [.env.production.example](../.env.production.example)。发布流程见 [CI/CD](cicd-overview.md)，变量契约见 [环境配置](environment.md)。

本文没有在生产 VPS 上执行过。服务器上的项目名、工作目录和 Compose 文件以容器标签为准。已经停止的容器不会出现在 `docker ps` 里，要用 `docker ps -a`。不要猜 Coolify 的配置目录。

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
NEXT_PUBLIC_API_URL=https://support-demo.omvekk.com
```

它必须是非空的 HTTPS origin，不能带用户名、密码、路径、查询、fragment 或末尾斜杠。不要把它存成 Secret。检查工作流里的 `http://127.0.0.1:4410` 只用于 CI 的生产构建和 Playwright，不会进入发布镜像。

这个值在构建 Web 镜像时写入浏览器代码。修改域名后必须重新发布 Web 镜像，再在 Coolify 里换成新的 `IMAGE_TAG`。只改 Coolify 运行环境不会改变已经构建的前端代码。

`WEB_ORIGIN`、`BETTER_AUTH_URL` 和 `NEXT_PUBLIC_API_URL` 必须是同一个生产 origin。

## GHCR 凭据

Actions 使用内置 `GITHUB_TOKEN` 推送镜像，权限是 `contents: read` 和 `packages: write`。不要把 Coolify 的拉取凭据放进 Actions。

Coolify 拉取私有镜像时使用另一份凭据。GitHub 文档说明 GitHub Packages 的注册表认证使用 personal access token (classic)。Container registry 支持按包授权；拉取只需要 `read:packages`，账号还需要对目标包有读取权限。不要勾选 `repo`。创建页面若因为选择 `write:packages` 而自动带上 `repo`，不要用那枚令牌。拉取令牌只保留 `read:packages`。

在 Coolify 中打开主侧栏 **Registries**，或 **Servers → 目标服务器 → Registries**，选择 **Log in**，provider 选 **GHCR**，registry 填 `ghcr.io`，用户名填该 GitHub 账号，密码填上面的令牌。官方文档写明 Coolify 不把令牌存进自己的数据库，Docker 把它写到服务器用户的 `~/.docker/config.json`，内容是编码而不是加密。每个需要拉取镜像的服务器都要登录一次。界面名称以当前 Coolify 版本为准，依据是 2026-11-27 的 Docker Registries 文档。

包默认继承仓库可见性。若仓库或包是私有的，确认这个 GitHub 账号能读取 `support-desk-lite-api`、`support-desk-lite-web` 和 `support-desk-lite-migrate`。公开包可以匿名拉取；私有包不行。

Coolify 的 Registry 登录写进 Coolify 拉镜像时使用的那个 Linux 用户的 `~/.docker/config.json`。SSH 登录 VPS 后执行 `docker pull`、`docker run` 或 `docker compose` 的用户不会自动带上这份认证。root 和普通用户也不共享 `~/.docker/config.json`。

在实际执行这些命令的用户下单独登录。令牌从终端读入，经标准输入交给 Docker，不出现在命令参数、脚本或 Shell 历史里：

```bash
read -rs GHCR_TOKEN
printf '%s' "$GHCR_TOKEN" | docker login ghcr.io --username 'GITHUB_ACCOUNT' --password-stdin
unset GHCR_TOKEN
```

把 `GITHUB_ACCOUNT` 换成拥有这枚 `read:packages` PAT 的 GitHub 账号。`docker login` 的 `--password-stdin` 已在本机的 Docker 29.10.1 帮助里核对过。登录后不要打印 `~/.docker/config.json`，里面有编码后的令牌。

## 三个独立资源

PostgreSQL、Redis 和业务应用各自创建、更新、重启和保存数据。重新部署应用只更换 API、Web、Worker 和 Migration 镜像，不重建数据库容器，也不碰它们的卷。

核对依据是 2026-11-27 的 Coolify 文档（Choose a Database、PostgreSQL、Redis、How databases work、Networking in Coolify、Docker Compose）和 Coolify v4.7.10 的资源实现。原生 Database 资源可以满足镜像、口令、AOF 和私有网络要求。不要改回把数据库写进应用 Compose。

三个资源放在同一台服务器、同一个 destination。标准安装的默认 destination 是 Docker 网络 `coolify`。如果这台服务器另有 destination，以 **Destinations** 页面上的网络名为准。应用 Compose 不写这个名字。

| 资源 | 创建入口 | 镜像 | 持久化 | 公网 |
| --- | --- | --- | --- | --- |
| PostgreSQL | **New Resource > Databases > PostgreSQL** | 启动前改为 `pgvector/pgvector:0.8.7-pg18` | 命名卷，目标路径 `/var/lib/postgresql` | 不发布 |
| Redis | **New Resource > Databases > Redis / Valkey** | 启动前改为 `redis:8.2` | 命名卷，目标路径 `/data`，AOF | 不发布 |
| 应用 | Git Compose，文件 `/compose.coolify.yaml` | GHCR 上的 API、Web、migrate | 无业务卷 | 只通过 Coolify Proxy |

容器内端口保持 Web `3000`、API `4000`、PostgreSQL `5432`、Redis `6379`。不同容器可以使用相同端口。应用 Compose 不写 `ports`。

### PostgreSQL

Coolify 的 Image 字段接受已发布的 PostgreSQL 镜像。创建向导里的 **PGVector 18** 写入的是 `pgvector/pgvector:pg18`，不是本项目要求的 `pgvector/pgvector:0.8.7-pg18`。

卷路径只在资源创建时按当时的镜像标签计算。v4.7.10 用 `:(?:pg)?(\d+)` 取第一段数字当作主版本。标签 `0.8.7-pg18` 会先匹配到 `0`，从而把卷挂到 `/var/lib/postgresql/data`。PostgreSQL 18 的数据目录不在那里。官方文档写明 18 及以后的挂载点是 `/var/lib/postgresql`。

创建顺序：

1. 选择 **PGVector 18**（`pgvector/pgvector:pg18`）。这一步让创建逻辑记下 `/var/lib/postgresql`。不要在创建步骤填 `pgvector/pgvector:0.8.7-pg18`。
2. 打开 **General**，在第一次 **Start** 之前把 **Image** 改成 `pgvector/pgvector:0.8.7-pg18`。
3. **Username** 和 **Initial database** 都填 `support_desk`。密码用 `openssl rand -hex 32`。hex 不会给 URL 带进保留字符。
4. **Public access** 保持 **Private**。**Port mappings** 留空。**SSL** 保持关闭。内部连接不使用公网端口，也不把 Coolify CA 挂进应用容器。
5. 打开 **Persistent Storage**。目标路径必须仍是 `/var/lib/postgresql`。如果是 `/var/lib/postgresql/data`，不要启动，先改回正确路径。
6. **Start**。健康之后从 **General** 复制 **Postgres URL (internal)**。

这个镜像基于官方 PostgreSQL 18，预装 pgvector 0.8.7 的扩展文件。`CREATE EXTENSION vector` 由应用迁移执行，不由镜像入口执行。启动后、迁移前可以在容器里确认扩展文件存在：

```sql
SELECT name, default_version FROM pg_available_extensions WHERE name = 'vector';
```

`default_version` 应为 `0.8.7`。迁移成功后再查 `pg_extension`，确认库里已经启用。

Coolify 对 PostgreSQL 提供计划备份和 **Import backup**。备份使用 `pg_dump --format=custom`。首次部署后配置计划备份，并单独做一次恢复演练。卷和备份不是同一份数据。

### Redis

创建向导里的 Redis 选项是 `redis:8`。**General** 的 Image 字段可以改成其他已发布标签。第一次 **Start** 之前改成 `redis:8.2`。

**Custom Redis / Valkey configuration** 填这三行，不要写 `requirepass`：

```text
appendonly yes
appendfsync everysec
maxmemory-policy noeviction
```

Coolify 在配置文件没有 `requirepass` 时，会用资源里的密码追加 `--requirepass`。密码因此只保存在 Coolify 的凭据和它生成的 URL 里。文件里再写一遍会让健康检查不再使用这份密码。密码用 `openssl rand -hex 32`，或保留 Coolify 生成的密码，不要手写进仓库。

**Public access** 保持 **Private**。**Port mappings** 留空。**SSL** 保持关闭。数据卷目标路径是 `/data`。

Redis、Dragonfly 和 KeyDB 没有 Coolify 的计划备份页。持久化靠 AOF 和这个命名卷。容器重建不会清掉 `/data`。恢复时停止 Redis，用已验证的卷副本换上，或在维护窗口从 AOF 所在卷取回数据；不要用 **Danger Zone > Flush all data**。换镜像或改配置之前先确认 AOF 文件还在卷里。

启动并健康之后，从 **General** 复制 **Redis URL (internal)**。

### 应用

仓库 `omvekk/support-desk-lite` 是私有的。只有应用资源读取 Git。读取仓库和拉取 GHCR 镜像使用两套认证，不能混用。

Git 仓库优先使用只读 Deploy Key。依据是 2026-11-27 的 Coolify「Deploy Keys」和「GitHub Deploy Key」文档。

1. 在 Coolify 打开 **Keys & Tokens > Private Keys**，选择 **New private key**，再选择 **Generate ED25519** 或 **Generate RSA**。保存后编辑名称，复制 **Public key**。
2. 在 GitHub 仓库打开 **Settings → Deploy keys → Add deploy key**。粘贴公钥。**Allow write access** 保持关闭。Coolify 只需要 clone 和 fetch。
3. 使用 SSH 地址 `git@github.com:omvekk/support-desk-lite.git`。Deploy Key 不使用 HTTPS 地址。
4. 在项目里选择 **+ New**，再选择 **Private Repository (with deploy key)**。选中与两个数据库相同的服务器和 destination，以及这把私钥，粘贴 SSH 地址。
5. 在 **General > Build pipeline** 把 **Build strategy** 选为 **Compose**。**Base Directory** 填 `/`。**Docker Compose Location** 填 `/compose.coolify.yaml`。分支选择 `main`。依据是 2026-11-27 的 Docker Compose build pack 文档。
6. 关闭 **Advanced > Deployment > Auto deploy**。不要添加 Git webhook。Deploy Key 文档里的 webhook 只用于自动部署，这里不要配置。
7. 不要打开 **Raw (deploy file as-is)**。Raw 模式不会把 destination 网络加进 Compose。
8. 打开 **Advanced > Docker compose > Predefined network** 的 **Connect to predefined network**。Coolify 会把每个服务再接到所选 destination 网络，同时保留文件里的 `app` 网络。

GitHub App 是另一条官方入口：侧栏 **Sources → New source → GitHub App**，创建资源时选择 **Private Repository (with GitHub App)**。它同时服务于仓库选择和自动部署。若改用这条路径，仍然关闭 Auto Deploy，也不要打开 webhook。

| 资源 | 类型 | 定义 | 自动部署 |
| --- | --- | --- | --- |
| PostgreSQL | Database | 镜像 `pgvector/pgvector:0.8.7-pg18` | 数据库自己的生命周期 |
| Redis | Database | 镜像 `redis:8.2`，自定义配置见上 | 数据库自己的生命周期 |
| 应用 | Git Compose | `compose.coolify.yaml` | 关 |

应用文件包含 `api`、`web`、profile `analysis` 的 `worker`，以及 profile `maintenance` 的 `migrate`。`COMPOSE_PROFILES=analysis` 会启动 Worker，不会启动 migrate。普通 Deploy 不要包含 `maintenance`。

`api`、`web`、`worker` 和 `migrate` 都在 Compose 网络 `app` 上。Web 通过服务名访问 `http://api:4000`，并等待同一项目里的 API 健康检查。数据库不在这个文件里，不能对它们写 `depends_on`。

### 内部网络和连接地址

Database 容器名是资源 UUID。Coolify 生成的 Internal URL 用同一个 UUID 做主机名，端口是容器内的 `5432` 或 `6379`。这个 UUID 在创建资源之后才存在，仓库里不能事先写死。

应用容器只有在 **Connect to predefined network** 打开、并且与数据库选择了同一个 destination 时，才能解析这个 UUID。解析发生在 Docker 网络内部，不经过公网 IP，也不经过宿主机端口。

取得地址的方法：

1. 确认三个资源的 destination 相同。在服务器的 **Destinations** 页面抄下 Docker 网络名。标准安装的默认名是 `coolify`；不要把别的名字猜成这个默认值。
2. 从 PostgreSQL **General** 复制 **Postgres URL (internal)**，原样作为 `DATABASE_URL`。协议是 `postgres://`，API 接受 `postgres` 和 `postgresql`。主机名必须等于该资源 UUID。
3. 从 Redis **General** 复制 **Redis URL (internal)**，原样作为 `REDIS_URL`。Redis 6 及以上的 URL 带用户名 `default`。不要改写成 `redis://:password@redis:6379/0`。
4. 两条 URL 都不要改成服务器公网 IP，不要使用 **Public URL**，也不要出现 `localhost`。
5. 启动后在应用容器里解析主机名，确认它指向数据库容器。镜像里没有 `getent` 时，用下面的 Node 命令，把主机名换成 URL 里的 UUID：

```bash
docker exec <api-container> node -e "require('dns').lookup(process.argv[1], console.log)" <database-uuid>
```

同时用 `docker inspect <database-uuid>` 核对镜像、网络和端口绑定。PostgreSQL 镜像应为 `pgvector/pgvector:0.8.7-pg18`，Redis 镜像应为 `redis:8.2`。`NetworkSettings.Networks` 必须包含第 1 步抄下的 destination 网络。`HostConfig.PortBindings` 应为空。

应用更新、回滚和重启都不改变这两个 UUID。只有删除并重建 Database 资源才会换成新的 UUID 和新的空卷。那时要重新复制 Internal URL。不要删除已有卷来“修正”网络。

## 环境变量

`AI_PROVIDER_ENCRYPTION_KEY` 和 `BETTER_AUTH_SECRET` 用 `openssl rand -base64 32`。数据库口令用 `openssl rand -hex 32`，但应用环境不手写主机名，只粘贴 Internal URL。不要把真实值提交到仓库。

公开 Demo：

```dotenv
GHCR_OWNER=omvekk
IMAGE_TAG=<Release Summary 中的标签>
COMPOSE_PROFILES=analysis
WEB_ORIGIN=https://support-demo.omvekk.com
BETTER_AUTH_URL=https://support-demo.omvekk.com
BETTER_AUTH_SECRET=<至少 32 字符>
DATABASE_URL=<Postgres URL (internal)>
REDIS_URL=<Redis URL (internal)>
BUSINESS_READ_ONLY=true
AI_PROVIDER_ENCRYPTION_KEY=
API_INTERNAL_URL=http://api:4000
```

可写部署把 `BUSINESS_READ_ONLY` 改为 `false`，并填上 `AI_PROVIDER_ENCRYPTION_KEY`。`COMPOSE_PROFILES` 仍是 `analysis`。`WEB_ORIGIN`、`BETTER_AUTH_URL` 和 `NEXT_PUBLIC_API_URL` 改成同一个可写 origin。

`API_INTERNAL_URL` 只给 Web。`DATABASE_URL` 给 API、Worker 和 migrate。加密密钥给 API 与 Worker；只读模式可以留空。不要把 `maintenance` 写进 `COMPOSE_PROFILES`。

API 在 `NODE_ENV=production` 时不读取 `.env.local`。运行配置全部来自 Coolify 注入的环境变量。

## 首次部署

1. 配好仓库变量 `NEXT_PUBLIC_API_URL`，合并到 `main`，等 Release 成功，从 Summary 复制 `IMAGE_TAG` 和三个 digest。
2. 按上一节配好只读 Deploy Key，并在 Coolify 配好 GHCR Registry 登录。
3. 按 [PostgreSQL](#postgresql) 和 [Redis](#redis) 创建两个 Database 资源。确认挂载路径、镜像、私有访问和健康检查。从 **Persistent Storage** 记下卷名。从 **General** 复制两条 Internal URL，并抄下 destination 网络名。
4. 在将要执行 `docker run` 的 Linux 用户下完成 GHCR 登录，再用下面的独立 `docker run` 对空库做第一次迁移。退出码必须是 0。迁移前先确认 `pg_available_extensions` 里有 `vector` `0.8.7`。
5. 正式业务库只运行首位 Admin CLI。演示库只运行 Demo Seed。不要在同一个库上两条都跑。
6. 创建应用资源，打开 **Connect to predefined network**，粘贴 Internal URL，关闭自动部署。配置域名后再 Deploy。
7. 按[启动和验证](#启动和验证)检查。应用 Deploy 不会重跑迁移。

首次部署时应用容器还没启动，所以先用 `docker run` 跑迁移镜像，不要等应用资源的 Compose 项目出现。`--network` 使用第 3 步抄下的 destination 网络名，这样容器才能解析 URL 里的 UUID。

## 迁移

Migration 镜像的默认命令是：

```text
node node_modules/drizzle-kit/bin.cjs migrate --config drizzle.config.ts
```

工作目录 `/repo/packages/db`，用户 `node`。不要改成 `drizzle-kit migrate`。不要在命令行打印 `DATABASE_URL`。下面的命令用 bash 执行。

`IMAGE_TAG` 只能从一次成功的 Release Summary 原样复制。禁止使用 `latest`，也不要使用还含尖括号的示例：

```bash
IMAGE_TAG='sha-<完整 Git SHA>-run-<GitHub Run ID>-<Attempt>'
if [[ -z "${IMAGE_TAG}" || "${IMAGE_TAG}" == latest || "${IMAGE_TAG}" == *'<'* || "${IMAGE_TAG}" == *'>'* ]]; then
  echo 'Copy IMAGE_TAG from the successful Release summary. Do not use latest.' >&2
  exit 1
fi
export IMAGE_TAG
export GHCR_OWNER=omvekk
```

把赋值右侧换成 Summary 里的整段标签，再执行检查。检查失败时后面的迁移不要运行。

首次部署时应用 Compose 项目还不存在，只用 `docker run`。先在同一个 Linux 用户下完成上一节的 `docker login ghcr.io --password-stdin`。`DATABASE_URL` 用 `read -rs` 读入，值是 **Postgres URL (internal)**，不要改主机名。`DESTINATION_NETWORK` 是 Destinations 页面上的网络名：

```bash
read -rs DATABASE_URL
read -r DESTINATION_NETWORK
export DATABASE_URL
set +e
docker run --rm --pull always \
  --network "$DESTINATION_NETWORK" \
  --env DATABASE_URL \
  "ghcr.io/omvekk/support-desk-lite-migrate:${IMAGE_TAG}"
migrate_status=$?
set -e
unset DATABASE_URL
echo "migrate_exit=${migrate_status}"
if [[ "$migrate_status" -ne 0 ]]; then
  exit "$migrate_status"
fi
```

`set +e` 让失败的 `docker run` 把退出码留在 `migrate_status` 里，而不是被外层 `set -e` 吞掉后看起来像成功。成功时退出码是 0，`--rm` 会删除容器。运行期间 root 仍可能通过 `docker inspect` 看到环境变量；不要在容器还在时把 inspect 输出贴到日志或工单里。不要运行不带 `--quiet` 的 `docker compose config`，它会展开密钥。

应用资源已经创建过时，也可以用 Coolify 实际生成的 Compose 文件。容器停止后不会出现在 `docker ps` 中。用 `docker ps -a` 读取 API 容器上的 Compose 标签：

```bash
docker ps -a \
  --filter label=com.docker.compose.service=api \
  --format '{{.ID}} {{.Names}} {{.Status}} {{.Label "com.docker.compose.project"}} {{.Label "com.docker.compose.project.working_dir"}} {{.Label "com.docker.compose.project.config_files"}}'
```

本机用两份 Compose 文件启动过一个随后被停止的容器：`docker ps` 的匹配行数是 0，`docker ps -a` 仍能读到 `com.docker.compose.project`、`project.working_dir` 和 `project.config_files`。`config_files` 是逗号分隔的绝对路径；两份文件时标签里有两项。若列出多个 API 容器，选择属于这个 Coolify 应用的项目，不要选旧的测试项目。不要把标签里的路径改写成猜测的 `/data/coolify/...`。

```bash
PROJECT='从 com.docker.compose.project 复制'
WORKDIR='从 com.docker.compose.project.working_dir 复制'
CONFIG_FILES_RAW='从 com.docker.compose.project.config_files 复制，保留逗号'
IFS=',' read -r -a CONFIG_FILES <<< "$CONFIG_FILES_RAW"
file_args=()
for config_file in "${CONFIG_FILES[@]}"; do
  [[ -n "$config_file" ]] || continue
  file_args+=(--file "$config_file")
done
if [[ "${#file_args[@]}" -eq 0 ]]; then
  echo 'config_files label is empty' >&2
  exit 1
fi
```

Coolify 写在项目目录里的 `.env` 可能还是旧的 `IMAGE_TAG`。上面导出的 Shell 变量会覆盖这个文件，因此迁移用的是 Summary 里的新标签，而 Coolify 里保存的值要等迁移成功后再改。`DATABASE_URL` 继续来自该项目目录的环境文件；只有文件里没有它时，才用 `read -rs DATABASE_URL` 补上，并且不要回显。

应用容器保持停止。然后只运行 migrate：

```bash
set +e
docker compose \
  --project-name "$PROJECT" \
  --project-directory "$WORKDIR" \
  "${file_args[@]}" \
  --profile maintenance \
  run --rm --no-deps migrate
migrate_status=$?
set -e
echo "migrate_exit=${migrate_status}"
if [[ "$migrate_status" -ne 0 ]]; then
  exit "$migrate_status"
fi
```

`--profile maintenance` 只把 `migrate` 纳入这次命令。`--no-deps` 不启动它的依赖。`--rm` 在结束后删除这次运行的容器。本机对一个含有已停止 `api` 和 `maintenance` profile 的 Compose 项目执行过同一组参数：`migrate` 退出码为 0，`api` 仍是 `exited`，没有被拉起。Coolify 没有文档化的按钮来单独运行这个 profile。GitHub Actions 不执行这条命令。

退出码不是 0 时，不要部署新版本。先看该容器日志，再查询 `drizzle.__drizzle_migrations`，确认哪些迁移已经写入，然后再决定重试或按备份恢复。本地 maintenance 镜像曾对临时的 `pgvector/pgvector:0.8.7-pg18-trixie` 空库执行过默认命令：退出码为 0，`vector` 扩展版本是 0.8.7，`drizzle.__drizzle_migrations` 有 15 行。那是同一扩展版本的本地证明，生产 Database 资源使用 `pgvector/pgvector:0.8.7-pg18`。生产库的行数会随以后的迁移增加。这次使用的是本分支构建的本地镜像，不是尚未推送的 GHCR 标签。

升级应用时的顺序是：

1. 停止应用资源里的 API、Web 和 Worker。PostgreSQL 和 Redis 两个 Database 资源继续运行。不要删除它们的卷，也不要重启它们来“配合”应用发布。
2. 确认 API、Web 和 Worker 容器已经停止。destination 网络上还会有 Coolify Proxy 和其他资源，不要要求这张网络只剩下数据库。
3. 备份 PostgreSQL，写到一个新的 dump 文件。
4. 确认该文件存在且非空。
5. 用新版本 migrate 镜像执行迁移。
6. 确认 `migrate_exit=0`。不是 0 就停在这里，不要 Deploy。
7. 在应用资源把 `IMAGE_TAG` 改成这个新标签。不需要为此修改 Git 仓库，也不要改两个 Database 资源。
8. 在应用资源点击 Deploy。
9. 检查应用；可写模式再检查 Worker。

第 2 步确认应用容器已经停止、PostgreSQL 容器仍在运行之后，再做第 3 步和第 4 步。`POSTGRES_CONTAINER` 是 **Postgres URL (internal)** 里的主机名。下面这段核对镜像后把当前库写到一个新的 custom-format dump，并在旁边记下迁移行数。不要覆盖已有 dump。文件缺失、为空或 `pg_dump` 退出码不是 0 时，不要执行迁移：

```bash
read -r POSTGRES_CONTAINER
postgres_image="$(docker inspect -f '{{.Config.Image}}' "$POSTGRES_CONTAINER")"
postgres_state="$(docker inspect -f '{{.State.Running}}' "$POSTGRES_CONTAINER")"
if [[ "$postgres_image" != 'pgvector/pgvector:0.8.7-pg18' || "$postgres_state" != true ]]; then
  printf 'expected running pgvector/pgvector:0.8.7-pg18, got image=%s running=%s\n' "$postgres_image" "$postgres_state" >&2
  exit 1
fi
rolsuper="$(docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d postgres -tAc "SELECT rolsuper FROM pg_roles WHERE rolname = current_user;")"
if [[ "$rolsuper" != t ]]; then
  echo 'POSTGRES_USER must be the superuser created by the image entrypoint.' >&2
  exit 1
fi
umask 077
mkdir -p /var/backups
DUMP="/var/backups/support-desk-pre-migrate-$(date -u +%Y%m%dT%H%M%SZ).dump"
partial="${DUMP}.partial"
set +e
docker exec "$POSTGRES_CONTAINER" pg_dump -U support_desk -d support_desk -Fc > "$partial"
dump_status=$?
set -e
if [[ "$dump_status" -ne 0 || ! -s "$partial" ]]; then
  rm -f "$partial"
  echo "pg_dump failed or the file is empty (exit ${dump_status}). Do not migrate." >&2
  exit 1
fi
if [[ -e "$DUMP" ]]; then
  rm -f "$partial"
  echo "refusing to overwrite ${DUMP}" >&2
  exit 1
fi
mv "$partial" "$DUMP"
migration_rows_at_backup="$(docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d support_desk -tAc 'SELECT count(*) FROM drizzle.__drizzle_migrations;')"
printf '%s\n' "$migration_rows_at_backup" > "${DUMP}.migrations"
echo "upgrade_backup=${DUMP} migration_rows=${migration_rows_at_backup}"
```

记下打印出来的路径。以后若要回到这次迁移前的结构，把该路径用作恢复一节里的 `$DUMP`，不要改这个文件。

## 首位 Admin

只对正式业务库执行。需要交互式 TTY，以及 `BUSINESS_READ_ONLY=false`。命令使用 API runner 镜像，不是 migrate 镜像。工作目录是镜像默认的 `/app`。执行前，当前 Linux 用户要已经完成 `docker login ghcr.io --password-stdin`，并且当前 Shell 已经按[迁移](#迁移)一节导出检查过的 `IMAGE_TAG`。

`DESTINATION_NETWORK` 使用 Destinations 页面上的网络名。`DATABASE_URL` 使用 **Postgres URL (internal)**。

```sh
read -rs DATABASE_URL
read -rs BETTER_AUTH_SECRET
read -r DESTINATION_NETWORK
export DATABASE_URL BETTER_AUTH_SECRET
docker run --rm -it \
  --network "$DESTINATION_NETWORK" \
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

公开 Demo 的 origin 是 `https://support-demo.omvekk.com`。`DESTINATION_NETWORK` 与 `DATABASE_URL` 的取法与首位 Admin 相同。

```sh
read -rs DATABASE_URL
read -rs BETTER_AUTH_SECRET
read -r DESTINATION_NETWORK
export DATABASE_URL BETTER_AUTH_SECRET
docker run --rm \
  --network "$DESTINATION_NETWORK" \
  --env NODE_ENV=production \
  --env BUSINESS_READ_ONLY=false \
  --env DATABASE_URL \
  --env BETTER_AUTH_SECRET \
  --env WEB_ORIGIN=https://support-demo.omvekk.com \
  --env BETTER_AUTH_URL=https://support-demo.omvekk.com \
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

Coolify 默认会去掉配置的路径前缀。`https://support-demo.omvekk.com/api/v1/health` 会变成容器里的 `/v1/health`，API 会返回 404。可写部署把下面的主机换成自己的 origin。

在应用资源打开 **Advanced → Proxy → Path prefixes**，选择 **Keep paths as-is**。这样 `/api/v1/health` 到达 API 时仍是 `/api/v1/health`。选项名称以当前版本为准；Domains 文档使用的就是这个位置和名称。

部署后用浏览器或 `curl` 请求：

```text
https://support-demo.omvekk.com/api/v1/health
https://support-demo.omvekk.com/health
https://support-demo.omvekk.com/login
```

前两个应返回 API 的 JSON，而不是 Web 的 HTML，也不是路径被截短后的 404。`/reference` 只在需要 Scalar 文档时检查。

更具体的路径优先于 `/`。三个 API 路径和 Web 根路径都要保持可用。不要依赖根路径在 API 路由失效时接住 `/api`。

## 启动和验证

| 模式 | 初始化 | 运行的服务 |
| --- | --- | --- |
| 正式业务库 | 首位 Admin CLI | `api`、`web`、`worker`。`COMPOSE_PROFILES=analysis`，`BUSINESS_READ_ONLY=false`。 |
| 可写展示库 | Demo Seed | 同上。启用真实分析前，先在「AI 助手」保存默认 Provider。 |
| 公开只读 Demo | Demo Seed | `api`、`web`，以及读到只读配置后退出的 `worker`。`COMPOSE_PROFILES=analysis`，`BUSINESS_READ_ONLY=true`。 |

`/health` 只说明 API 进程能响应 `{ "status": "ok" }`。它不检查 PostgreSQL、Redis 或迁移是否完成。登录并读取工单，才能确认数据库、Cookie 和 CORS。

Better Auth 按直接连到 API 的 socket peer 分桶限流。反向代理后面，这个 peer 是代理，不是访客 IP。API 会覆盖请求自带的 `X-Forwarded-For`。

客服管理交付前确认生产 API 没有关掉 Better Auth 限流。隔离评审时的临时关闭不能留在交付配置里。

## 公开只读

只读库必须只含虚构数据。应用资源保持：

```dotenv
COMPOSE_PROFILES=analysis
WEB_ORIGIN=https://support-demo.omvekk.com
BETTER_AUTH_URL=https://support-demo.omvekk.com
BUSINESS_READ_ONLY=true
AI_PROVIDER_ENCRYPTION_KEY=
```

`DATABASE_URL` 和 `REDIS_URL` 仍粘贴 Internal URL。Compose 把 `REDIS_URL` 列为必填；只读 API 不会用它建队列。

从可写切到只读时，先停止已经运行的 Worker。只改环境变量不会替换还在跑的旧进程，旧进程里可能仍是 `BUSINESS_READ_ONLY=false`。`PROJECT`、`WORKDIR` 和 `file_args` 用[迁移](#迁移)一节从 `docker ps -a` 标签得到的值。Worker 已经停止时也要查 `docker ps -a`，不能只看 `docker ps`：

```bash
docker compose \
  --project-name "$PROJECT" \
  --project-directory "$WORKDIR" \
  "${file_args[@]}" \
  --profile analysis \
  stop worker
docker compose \
  --project-name "$PROJECT" \
  --project-directory "$WORKDIR" \
  "${file_args[@]}" \
  --profile analysis \
  rm -f worker
```

然后再改环境并 Deploy。若只读环境仍启动了 Worker，进程会在读取数据库和 Redis 之前打印说明并退出，退出码为 0。`restart: on-failure` 不会重启这次退出。

## 镜像回滚

普通回滚只改应用资源的 `IMAGE_TAG`，改回上一个成功 Summary 的标签，然后 Deploy。不要重启 PostgreSQL 或 Redis，也不要把恢复数据库备份当作普通回滚。新版本运行期间写入的数据会在恢复旧备份时丢失。

前提是新旧应用都能在当前数据库结构上运行。迁移应按扩展再收缩的方式编写：先加兼容结构，等旧版本不再部署之后再删除旧结构。

如果新迁移已经让旧镜像无法运行，不要把旧 `IMAGE_TAG` 部署到这个库上。先停止写入，再走数据库恢复。

## 数据库备份与恢复

普通镜像回滚不使用本节。只有旧镜像无法在当前库结构上运行时，才重建数据库。

`pg_restore --clean` 只删除归档里已经有的对象。备份之后新建的表、索引或其他对象会留下来，所以它不能把库恢复到备份时的结构。在临时的 `pgvector/pgvector:0.8.7-pg18-trixie` 上，对已经迁移的库做 `pg_dump -Fc`，再创建 `extra_after_backup`，然后用 `--clean --if-exists --exit-on-error` 灌回同一库：退出码是 0，`extra_after_backup` 仍然存在。生产资源使用 `pgvector/pgvector:0.8.7-pg18`，不要把这次本地证明的 trixie 标签填进 Coolify。

Coolify 的 PostgreSQL **Backups** 页可以另做计划备份。升级前的手工 dump 仍按下面的命令执行，不依赖那一页是否已经配好。Redis 没有对应的计划备份页，见 [Redis 与 BullMQ](#redis-与-bullmq)。

恢复要连到维护库 `postgres`，先把 dump 灌进一个新建的空库，核对之后再改名替换 `support_desk`。这样失败的 `pg_restore` 不会清掉当前库。官方镜像的入口把 `POSTGRES_USER` 创建为 superuser，因此这个用户可以终止连接、删除、创建和重命名数据库，也可以在恢复时创建扩展。本机该镜像里 `SELECT rolsuper FROM pg_roles WHERE rolname = current_user` 的结果是 `t`。容器内本地套接字使用镜像初始化时的 trust，密码不写进命令行。不要改用一个非 superuser 来执行这些语句。

先确认 API、Web 和 Worker 已经停止，PostgreSQL 容器仍在运行。`POSTGRES_CONTAINER` 是 **Postgres URL (internal)** 的主机名。destination 网络上还有其他容器，不要按“网络里只剩数据库”来判断。

```bash
read -r POSTGRES_CONTAINER
postgres_image="$(docker inspect -f '{{.Config.Image}}' "$POSTGRES_CONTAINER")"
postgres_state="$(docker inspect -f '{{.State.Running}}' "$POSTGRES_CONTAINER")"
if [[ "$postgres_image" != 'pgvector/pgvector:0.8.7-pg18' || "$postgres_state" != true ]]; then
  printf 'expected running pgvector/pgvector:0.8.7-pg18, got image=%s running=%s\n' "$postgres_image" "$postgres_state" >&2
  exit 1
fi
rolsuper="$(docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d postgres -tAc "SELECT rolsuper FROM pg_roles WHERE rolname = current_user;")"
if [[ "$rolsuper" != t ]]; then
  echo 'POSTGRES_USER must be the superuser created by the image entrypoint.' >&2
  exit 1
fi
```

写下恢复点，以及从该时点到现在会丢失的写入窗口。记录操作时间、操作者，以及要灌回的历史 dump 路径。把 Coolify 里的 `AI_PROVIDER_ENCRYPTION_KEY` 换成与该 dump 同时期的密钥。密钥和库不匹配时，已保存的 Provider API Key 无法解密。当前没有轮换流程。

先把当前库备份到一个新文件。这个文件不是即将灌回的历史 dump，恢复过程不能截断或覆盖其中任何一个：

```bash
umask 077
mkdir -p /var/backups
CURRENT_BACKUP="/var/backups/support-desk-current-$(date -u +%Y%m%dT%H%M%SZ).dump"
partial="${CURRENT_BACKUP}.partial"
set +e
docker exec "$POSTGRES_CONTAINER" pg_dump -U support_desk -d support_desk -Fc > "$partial"
dump_status=$?
set -e
if [[ "$dump_status" -ne 0 || ! -s "$partial" ]]; then
  rm -f "$partial"
  echo "current backup failed or is empty (exit ${dump_status}). Do not restore." >&2
  exit 1
fi
if [[ -e "$CURRENT_BACKUP" ]]; then
  rm -f "$partial"
  echo "refusing to overwrite ${CURRENT_BACKUP}" >&2
  exit 1
fi
mv "$partial" "$CURRENT_BACKUP"
DUMP='/var/backups/support-desk-<恢复点时间>.dump'
if [[ ! -s "$DUMP" || "$DUMP" == "$CURRENT_BACKUP" ]]; then
  echo 'DUMP must be a different, non-empty historical file' >&2
  exit 1
fi
dump_hash="$(sha256sum "$DUMP" | awk '{print $1}')"
if [[ -s "${DUMP}.migrations" ]]; then
  expected_migration_rows="$(tr -d '[:space:]' < "${DUMP}.migrations")"
else
  echo 'No migration sidecar next to DUMP. The check below still requires vector, tables, and at least one migration row.' >&2
  expected_migration_rows=''
fi
```

`$DUMP` 换成选定的历史文件。用户名和数据库名要与 `POSTGRES_USER`、`POSTGRES_DB` 一致。不要把 dump 放进 Git 仓库。

在空库中恢复。`support_desk_restore` 的 owner 是 `support_desk`：

```bash
docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d postgres -v ON_ERROR_STOP=1 \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'support_desk_restore' AND pid <> pg_backend_pid();" \
  -c 'DROP DATABASE IF EXISTS support_desk_restore;' \
  -c 'CREATE DATABASE support_desk_restore OWNER support_desk;'
set +e
docker exec -i "$POSTGRES_CONTAINER" \
  pg_restore -U support_desk -d support_desk_restore --exit-on-error < "$DUMP"
restore_status=$?
set -e
if [[ "$(sha256sum "$DUMP" | awk '{print $1}')" != "$dump_hash" ]]; then
  echo 'DUMP changed during restore; refusing to continue' >&2
  exit 1
fi
if [[ "$restore_status" -ne 0 ]]; then
  docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d postgres -v ON_ERROR_STOP=1 \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'support_desk_restore' AND pid <> pg_backend_pid();" \
    -c 'DROP DATABASE IF EXISTS support_desk_restore;'
  echo "restore_exit=${restore_status}" >&2
  echo 'support_desk was not replaced. Do not deploy.' >&2
  exit "$restore_status"
fi
```

退出码不是 0 时，当前的 `support_desk` 还在，不要启动 API、Web 或 Worker，也不要在 Coolify 里 Deploy。退出码为 0 后，先核对新建库，再替换名称。`vector` 必须存在，迁移行数必须与该 dump 旁的记录一致，`ticket` 和 `"user"` 必须存在。任一检查失败就删掉 `support_desk_restore` 并停止，不要改名：

```bash
if [[ -s "${DUMP}.migrations" ]]; then
  expected_migration_rows="$(tr -d '[:space:]' < "${DUMP}.migrations")"
else
  expected_migration_rows=''
fi
vector_version="$(docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d support_desk_restore -tAc "SELECT extversion FROM pg_extension WHERE extname = 'vector';")"
migration_rows="$(docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d support_desk_restore -tAc 'SELECT count(*) FROM drizzle.__drizzle_migrations;')"
tables_ok="$(docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d support_desk_restore -tAc "SELECT (to_regclass('public.ticket') IS NOT NULL AND to_regclass('public.\"user\"') IS NOT NULL);")"
printf 'vector=%s migration_rows=%s expected=%s tables_ok=%s\n' "$vector_version" "$migration_rows" "${expected_migration_rows:-unset}" "$tables_ok"
checks_ok=0
if [[ -n "$vector_version" && "$migration_rows" =~ ^[0-9]+$ && "$migration_rows" -ge 1 && "$tables_ok" == t ]]; then
  if [[ -z "$expected_migration_rows" || "$migration_rows" == "$expected_migration_rows" ]]; then
    checks_ok=1
  fi
fi
if [[ "$checks_ok" -ne 1 ]]; then
  docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d postgres -v ON_ERROR_STOP=1 \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'support_desk_restore' AND pid <> pg_backend_pid();" \
    -c 'DROP DATABASE IF EXISTS support_desk_restore;'
  echo 'restored database failed checks. support_desk was not replaced. Do not deploy.' >&2
  exit 1
fi
```

核对通过后，断开两边的连接，把当前库留作恢复前副本，再让恢复出来的库使用 `support_desk` 这个名字。`ALTER DATABASE` 不能放进一个事务；第一条改名成功、第二条失败时，名字 `support_desk` 会暂时空着，恢复结果仍叫 `support_desk_restore`，旧库叫 `${PREVIOUS_DB}`。这时不要 Deploy，先把 `support_desk_restore` 改成 `support_desk`：

```bash
PREVIOUS_DB="support_desk_before_restore_$(date -u +%Y%m%dT%H%M%SZ)"
docker exec "$POSTGRES_CONTAINER" psql -U support_desk -d postgres -v ON_ERROR_STOP=1 \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('support_desk', 'support_desk_restore') AND pid <> pg_backend_pid();" \
  -c "ALTER DATABASE support_desk RENAME TO \"${PREVIOUS_DB}\";" \
  -c 'ALTER DATABASE support_desk_restore RENAME TO support_desk;'
```

第一条改名失败时，当前库仍叫 `support_desk`，恢复结果留在 `support_desk_restore`，不要 Deploy。两条都成功后，对 `support_desk` 再查一次扩展、迁移行数和两张表。备份之后才出现的对象只留在 `${PREVIOUS_DB}` 里，不在新的 `support_desk` 里。应用按恢复点对应的 `IMAGE_TAG` 检查通过之前，不要删除 `${PREVIOUS_DB}`。不要删除 PostgreSQL 或 Redis 的数据卷。应用容器本身不保存业务文件。

这条重建流程已在本机临时库上跑通。迁移后的库有 15 行 `drizzle.__drizzle_migrations`，`vector` 版本是 0.8.7。备份后创建的 `extra_after_backup` 在替换后的 `support_desk` 中消失，`public.ticket` 和 `public."user"` 仍在，原来的库被改名后仍保留这张额外表。把 dump 旁的迁移行数改成 999 后再核对时，检查退出码是 1，`support_desk_restore` 被删除，当前库没有被改名。把一段无效归档灌进 `support_desk_restore` 时，`pg_restore` 退出码是 1，`support_desk` 没有被替换。原始 dump 的 SHA-256 在整个过程中没有变化。证明时备份写到临时目录，其余命令与上面相同。这不是生产库。

## Redis 与 BullMQ

Redis Database 资源使用 `redis:8.2`，自定义配置打开 AOF、`appendfsync everysec` 和 `maxmemory-policy noeviction`。队列键不应被当成缓存丢掉。这些设置在 Redis 资源上，不随应用 Compose 部署改变。

Coolify 不为 Redis 提供计划备份。AOF 写在 `/data` 命名卷里。需要恢复副本时，先停止应用和 Redis，再替换该卷的内容；不要在应用 Deploy 时重建这个卷。**Flush all data** 会清空全部键，不能当作备份。

Worker 在迁移和回滚前应先停止，避免旧代码继续消费队列。未完成的 BullMQ 任务可能依赖某一版应用写入的载荷。当前没有数据库与队列的自动对账。回滚应用镜像后，不要假定 Redis 里的旧任务仍可由另一版本安全重放；先查看队列，必要时在确认业务状态后丢弃无法识别的任务。Redis 数据丢失或进程中断可能留下 pending 或 processing 的分析，需要人工处理。升级 Redis 镜像前先确认 AOF 仍在卷中，并单独验证新镜像能读这份 AOF。不要把 Redis 升级和应用 `IMAGE_TAG` 放在同一次操作里。

`AI_PROVIDER_ENCRYPTION_KEY` 与数据库备份放在一起保管。它不是 Redis 里的数据，但恢复数据库时必须使用同一把密钥。

## 从环境变量 Provider 迁到页面配置

若旧库仍依赖已删除的 `OPENDESIGN_*` 和 `QWEN_EMBEDDING_*` 环境变量，这些值不会被导入数据库。升级时先停止 API、Web 和 Worker，确认没有业务写入，再备份数据库，单独保存新的 `AI_PROVIDER_ENCRYPTION_KEY`，然后执行本次迁移。迁移本身不调用 Provider。

启动新 API 后，由管理员在「AI 助手」重新录入分析与 Embedding 配置并设为默认。Key 保存后不可回显。首次受管重建完成前，旧的知识分块不参与检索。确认新 Worker 使用数据库里的默认配置之后，再在服务商侧吊销旧 Key。

## 保留的 compose.yaml

[compose.yaml](../compose.yaml) 继续描述 1Panel 编排：镜像变量是 `API_IMAGE` 和 `WEB_IMAGE`，外部网络是 `SYSTEM_NETWORK`，并通过 `API_HOST_PORT`、`WEB_HOST_PORT` 绑定宿主机回环端口。那份文件没有 PostgreSQL、Redis 或 migrate 服务。新的生产路径不要改它，也不要把它交给 Coolify。
