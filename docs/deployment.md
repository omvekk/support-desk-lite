# 使用 1Panel 部署

本文说明本机构建镜像并推送到 Gitea Container Registry，再由 VPS 通过 1Panel 编排拉取运行的发布流程。PostgreSQL 和 Redis 单独部署，应用编排直接使用根目录的 [compose.yaml](../compose.yaml)，不包含这两个服务，也不在 VPS 上构建镜像。

本项目需要三个镜像：API runner、Web runner 和一次性 maintenance。Worker 复用 API runner，通过不同命令启动。本文使用同一 HTTPS 域名 `https://support.example.com`：普通页面转发到 Web，`/api/` 转发到 API。

| 执行位置 | 操作 |
| --- | --- |
| 本地电脑 | 使用源码和 Docker Buildx 构建三个镜像，并推送到 Gitea 镜像仓库。 |
| VPS / 1Panel | 配置镜像标签和运行环境，拉取已发布镜像，通过编排启动服务，并运行一次性迁移容器。 |

VPS 无需克隆源码、安装 Node.js/pnpm 或执行 `docker build`。只需将编排内容和运行环境配置到 1Panel；编排使用 `image:` 拉取镜像，不添加 `build:`。

三个文件的职责如下，配置时按消费位置区分参数：

| 文件 | 职责 |
| --- | --- |
| [compose.yaml](../compose.yaml) | 定义 API、Web、Worker 的镜像、命令、端口、网络和实际注入的环境变量。 |
| [.env.production.example](../.env.production.example) | 编排、容器运行和本机构建参数的填写模板；不会自动加载。 |
| 本文 | 说明模板参数如何用于构建、1Panel 编排、迁移和反向代理，并给出操作顺序。 |

1Panel 编排环境或 CLI 的 `--env-file` 为 `${...}` 提供插值；只有 Compose 的 `environment:` 条目会注入容器。镜像标签、端口、网络和 profile 属于编排参数。`NEXT_PUBLIC_API_URL` 与 `MAINTENANCE_IMAGE` 不由当前 Compose 消费，分别用于本机构建和手动迁移。

## 1. 在本地电脑构建并推送镜像

以下命令全部在本地电脑的本项目根目录执行，替换仓库地址、owner、版本标签和正式域名。三个镜像使用同一次源码发布，每次发布使用新的明确标签。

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

`linux/amd64` 对应 x86_64 VPS；ARM64 VPS 使用 `linux/arm64`。构建上下文必须是仓库根目录的 `.`，不能切到 `apps/api` 或 `apps/web` 内构建。

`NEXT_PUBLIC_API_URL` 是公开来源地址，不加 `/api` 或 `/api/v1`。它在构建时嵌入浏览器代码，修改域名后必须重新构建 Web 镜像；只改 1Panel 运行环境不会生效。构建无需连接 PostgreSQL、Redis 或 AI Provider，不要传入生产密钥或数据库连接串。

VPS 必须能够访问镜像仓库。私有仓库在 1Panel 中配置拉取凭据；通过 SSH 执行 `docker pull` 或 `docker run` 时，也要确保该 Docker 客户端已执行 `docker login gitea.example.com`。

## 2. 准备独立 PostgreSQL 和 Redis

在 1Panel 中部署 PostgreSQL、Redis，准备专用数据库和用户，并将两个容器接入现有外部 Docker 网络，例如 `1panel-network`。该公共网络在 Compose 中叫 `system`，由 `SYSTEM_NETWORK` 指定实际名称。PostgreSQL、Redis 保留原有共享网络，无需加入每个项目的网络。

Knowledge Base / RAG 需要带预装 pgvector 文件的 PostgreSQL 18 镜像（推荐与开发一致的 `pgvector/pgvector:0.8.7-pg18-trixie`；部署前在目标平台核对 `RepoDigests` 与服务器版本）。1Panel 中运行的 Postgres **与本仓库 `compose.dev.yaml` / `compose.test.yaml` 相互独立**：换镜像或新建实例时只影响该应用的 `DATABASE_URL` 指向的库，不要清空其他应用共用的 Redis 或数据库。启 knowledge 功能时，对**选定的新库或经备份后清空回放迁移的库**运行 `MAINTENANCE_IMAGE`（`drizzle-kit migrate`），使 `CREATE EXTENSION vector` 随迁移启用；不要 attach 旧的非 pgvector 数据目录指望就地升级。演示数据仍通过 API runner 的 `seed:demo` 显式、幂等写入，不作为每次部署的强制步骤。可写 API 与 Worker 还必须获得共享的 `AI_PROVIDER_ENCRYPTION_KEY`，否则会在启动时拒绝运行；Provider 端点与密钥由管理员在「AI 助手」页面写入数据库，不再来自 Worker 环境变量。升级已有公开展示库时，按 [3.1 节](#31-从环境变量-provider-升级一次性切换)完成一次性切换；旧版 `OPENDESIGN_*`、`QWEN_EMBEDDING_*` 仅供显式开发者 CLI，`verify:knowledge --preflight` 只校验这些开发者输入，只有显式设置 `KNOWLEDGE_LIVE_VALIDATION=1` 和 `--live` 才会实际调用 Provider。

- `DATABASE_URL` 使用 PostgreSQL 的容器名称或网络别名和容器端口，例如 `postgresql:5432`。
- `REDIS_URL` 使用 Redis 的容器名称或网络别名和容器端口，例如 `redis:6379/0`。API 和 Worker 必须使用相同的数据库与 Redis 地址；为本应用分配独立 Redis 实例或逻辑库。
- 用户名、密码中的保留字符需要 URL 编码。容器内的 `localhost` 指容器自身，不能用于连接这两个外部服务。
- PostgreSQL、Redis 不向公网发布端口。Redis 承载 BullMQ 任务，应配置持久化并使用 `noeviction` 淘汰策略，避免队列键被缓存淘汰。

应用另外使用项目私有的 `app` 网络，连接关系如下：

| 服务 | `app`（项目私有） | `system`（1Panel 公共） |
| --- | --- | --- |
| Web | ✓ | — |
| API | ✓ | ✓ |
| Worker | — | ✓ |
| PostgreSQL、Redis | — | ✓（由 1Panel 管理） |

Web 通过 `app` 访问 `http://api:4000`；API 通过 `system` 访问数据库和 Redis。Worker 直接消费 Redis 队列、读写数据库并调用外部 AI，不通过 API，因此只加入 `system`。

`system` 是已存在的外部网络。`app` 由 Compose 自动创建，实际名称为 `<项目名>_app`，例如 `support-desk-lite-prod_app`；不要为它设置跨项目固定的 `name` 或声明为外部网络。不同部署使用不同项目名，即可隔离各自的 `api` 服务名。Web 不加入 `system`，避免解析到其他项目的同名 API。这里的“私有”指项目独享网络，不设置 `internal: true` 来禁止出网。

## 3. 在 VPS 的 1Panel 创建编排并拉取镜像

从本地仓库将 [compose.yaml](../compose.yaml) 的内容复制到 VPS 的 1Panel 编排项目，固定项目名称，例如 `support-desk-lite-prod`；同机其他部署使用不同项目名和宿主机发布端口。1Panel 使用其中的镜像地址拉取本地已构建并推送的版本。按 [.env.production.example](../.env.production.example) 第 1–3 组填写编排环境；第 4 组仅用于本机 Web 镜像构建，不需要填入编排。手动迁移镜像的构建标签 `MAINTENANCE_IMAGE` 在第 1 节单独设置，不放入环境变量模板。原来使用 `DOCKER_NETWORK` 的部署需将该参数改名为 `SYSTEM_NETWORK`，值仍可使用 `1panel-network`；`app` 不需要额外环境变量。下面是完整业务模式的全部 14 项编排参数，值与模板一致：

```dotenv
# 编排控制参数，不注入应用进程
API_IMAGE=gitea.example.com/owner/support-desk-lite-api:release-tag
WEB_IMAGE=gitea.example.com/owner/support-desk-lite-web:release-tag
COMPOSE_PROFILES=analysis
SYSTEM_NETWORK=1panel-network
API_HOST_PORT=127.0.0.1:4000
WEB_HOST_PORT=127.0.0.1:3000

# Web 运行环境
API_INTERNAL_URL=http://api:4000

# API 运行环境；其中数据库、Redis、只读开关和加密密钥也注入 Worker
WEB_ORIGIN=https://support.example.com
BETTER_AUTH_URL=https://support.example.com
BETTER_AUTH_SECRET=replace-with-at-least-32-random-characters
DATABASE_URL=postgresql://support_desk:replace-with-url-encoded-password@postgresql:5432/support_desk
REDIS_URL=redis://:replace-with-url-encoded-password@redis:6379/0
BUSINESS_READ_ONLY=false
# Generate once with: openssl rand -base64 32
# Required for writable API/Worker; may be empty for public read-only mode.
AI_PROVIDER_ENCRYPTION_KEY=replace-with-base64-32-byte-key
```

AI Provider 的 Base URL、模型 ID 与 API Key 不再出现在编排参数中。迁移后由管理员在「AI 助手」页面录入，密钥写后不可见。

下表覆盖当前部署与构建使用的全部 16 项参数及其在当前 Compose 中的对应关系：

| 参数 | 消费位置 | 填写规则 |
| --- | --- | --- |
| `API_IMAGE` | `api.image`、`worker.image`；本机构建标签 | 必填，API runner 的完整镜像标签；Worker 复用它。 |
| `WEB_IMAGE` | `web.image`；本机构建标签 | 必填，Web runner 的完整镜像标签。 |
| `COMPOSE_PROFILES` | Compose 服务选择 | 生产模板默认 `analysis`；可写展示库可清空以只运行 API/Web；公开只读必须留空，不注入容器。 |
| `SYSTEM_NETWORK` | `networks.system.name` | 必填，现有 1Panel 公共网络，PostgreSQL、Redis 已加入；仅 API、Worker 接入。 |
| `API_HOST_PORT` | `api.ports` | 必填，模板为 `127.0.0.1:4000`，Compose 追加 `:4000`。 |
| `WEB_HOST_PORT` | `web.ports` | 必填，模板为 `127.0.0.1:3000`，Compose 追加 `:3000`。 |
| `API_INTERNAL_URL` | Web 环境 | 必填，保持 `http://api:4000`，通过项目 `app` 网络解析；改宿主机发布端口不改变此内部地址。 |
| `WEB_ORIGIN` | API 环境 | 必填，浏览器访问 Web 的 HTTPS 来源，用于凭据 CORS。 |
| `BETTER_AUTH_URL` | API 环境 | 必填，对外 API 来源；本文同域名方案与 `WEB_ORIGIN` 相同，不加路径。 |
| `BETTER_AUTH_SECRET` | API 环境 | 必填，至少 32 字符的稳定随机密钥，可用 `openssl rand -base64 32` 生成；升级保持不变。 |
| `DATABASE_URL` | API、Worker 环境；手动迁移和 Seed | 必填，使用 PostgreSQL 网络别名和容器端口；各处必须指向同一目标库。 |
| `REDIS_URL` | API、Worker 环境 | 当前 Compose 始终必填，包括只读部署；使用 Redis 网络别名和容器端口。 |
| `BUSINESS_READ_ONLY` | API、Web、Worker 环境 | 必填；`false` 允许业务写入并显示空白登录表单，`true` 限制 API 为登录、退出和授权读取，并显示公开 Demo 登录卡片。 |
| `AI_PROVIDER_ENCRYPTION_KEY` | API、Worker 环境 | 可写启动必填；只读模式可空；`openssl rand -base64 32` 生成的固定值，API 与 Worker 必须一致。 |
| `NEXT_PUBLIC_API_URL` | 本机 Web Docker build arg | Compose 不读取；按第 1 节显式传入，改变后须重建 Web 镜像。 |
| `MAINTENANCE_IMAGE` | 本机构建标签、1Panel 手动迁移镜像选择 | Compose 不读取；与 API/Web 使用同一 release 源码构建。 |

Compose 对除 `AI_PROVIDER_ENCRYPTION_KEY` 以外的应用必填参数使用 `${VAR:?...}` 拒绝缺失或空值；加密密钥使用空值回退，方便只读部署省略。**编排解析成功不代表可写 Worker 配置有效**，可写 API/Worker 启动时仍会校验加密密钥。Provider 端点、模型和密钥由 Admin 在正式页面写入数据库；不要把它们加入 Compose 环境或镜像构建参数。

API 的监听地址和容器端口由 Compose 固定为 `HOST=0.0.0.0`、`PORT=4000`；Web 镜像固定监听 `0.0.0.0:3000`。宿主机发布端口只影响反向代理目标；如果修改它们，第 5 节代理目标也要同步修改。模板使用回环地址，要求代理能访问宿主机回环网络；裸端口会绑定所有接口。

Redis 未启用认证时，将 `REDIS_URL` 改为 `redis://redis:6379/0`；启用认证时替换并 URL 编码示例密码。

`NEXT_PUBLIC_API_URL` 只供本机构建，`MAINTENANCE_IMAGE` 只供一次性迁移使用；当前 Compose 不读取这两个变量。Web 运行时只需要内部 API 地址，数据库、Redis 和认证密钥留在 API/Worker。

生产模板默认设置 `COMPOSE_PROFILES=analysis`，因此原样使用模板会在可写模式中选中 `worker`。正式业务库通常需要分析与知识索引；可写展示库若暂时只运行 API/Web，应将 profile 清空。公开只读 Demo 必须清空该值。

先保存配置，完成下一节迁移后再启动业务服务。如果 1Panel 保存编排时已经自动启动，请先停止 `web`、`api`、`worker`，直到迁移和首次数据初始化完成。不要启动尚未迁移的新版本服务。

### 3.1 从环境变量 Provider 升级（一次性切换）

旧部署的 `OPENDESIGN_*` 与 `QWEN_EMBEDDING_*` 不会被导入数据库。升级不会调用任何 Provider，也不会改写工单、分析结果、已发布文章、已有知识分块、已保存建议或账号权限；新增的三张 Provider/activation 表和三个 activation 列都是增量变更。切换期间请保持旧 Worker 停止，避免它继续消费队列。

1. **准备。**记录当前 API/Web/Worker 镜像标签，备份 PostgreSQL 与应用配置；生成并单独保存 `AI_PROVIDER_ENCRYPTION_KEY`（`openssl rand -base64 32`）。该密钥与数据库一起备份，丢失后已保存的 Provider Key 无法解密。离线记录旧 Provider 的 Base URL、模型 ID 和 Key，不要写入日志或工单。
2. **冻结。**停止 Worker，然后停止 API/Web 的业务写入；确认旧 Worker 容器已退出。不要在旧 Worker 仍消费队列时执行迁移或移除环境变量。
3. **迁移。**按第 4 节用本次 release 的 maintenance 镜像迁移，只注入 `DATABASE_URL`，确认退出码为 `0`。迁移期间和迁移后都不要调用 Provider。
4. **更新编排。**从 1Panel 环境移除六项 `OPENDESIGN_*`、`QWEN_EMBEDDING_*`，加入共享的 `AI_PROVIDER_ENCRYPTION_KEY`，把镜像标签更新到本次 release；先不启动 Worker。
5. **启动 API/Web。**确认 `/health`、登录、工单列表、已发布知识文章和原有权限正常。此时管理员可打开「AI 助手」，普通 Agent 不应看到该导航或 API 数据。
6. **首次 Admin 配置。**进入「AI 助手 → AI 分析」，用旧值新建一个分析配置并显式「设为默认」；进入「AI 助手 → 向量数据处理」，用旧值新建 Embedding 配置（如需要显式请求 1024 维），保存后显式「设为默认」并确认重建。Key 是只写字段，保存后不能查看；没有凭据导入功能，也不会有迁移时或保存时的真实 Provider 调用。若只想先恢复分析，可暂不启用 Embedding。
7. **首次受管重建。**确认已发布 Public 知识进入后台重建；设置页显示当前重建状态与完成/失败计数，文章级状态和失败重试仍在 Knowledge 列表。重建期间阅读与关键词搜索保持可用，但新建检索可能暂时返回「知识不足」；旧版没有 activation 身份的分块在首次受管重建完成前永远不参与检索。文章重建完成则逐篇恢复检索资格。
8. **恢复 Worker。**设置 `COMPOSE_PROFILES=analysis`、`BUSINESS_READ_ONLY=false` 并启动 Worker；用一个测试工单确认后续分析走新默认配置，再发布或重试一篇 Public 知识确认向量索引可用。最后才在服务商侧吊销旧 Key。

全新安装没有 Provider 行：完成迁移后，先按第 4 节选择并完成数据库初始化——真实业务库运行首位 Admin CLI，可写展示库和公开 Demo 运行 Demo Seed；然后再启动 API/Web 并验证健康、登录和授权读取。AI 分析与发布索引会按缺少默认配置的技术失败路径显示可重试状态。若保留生产模板的 `analysis` profile，Worker 可以启动且不会因缺少默认项发起 Provider 调用；不需要 Worker 时清空 profile。随后按第 6 节配置默认项并触发首次重建。公开只读部署只运行 API/Web，见第 7 节。

## 4. 执行迁移并按部署模式初始化

首次部署先迁移数据库，再按数据库用途选择一种初始化路径：正式业务库运行首位 Admin CLI；可写展示库和公开演示库运行 Demo Seed。不要在同一个展示库先运行 Admin CLI 再运行 Demo Seed。初始化边界见 [Demo Mode Spec](../.scratch/demo-mode/spec.md#first-admin-initialization)。

首次部署必须迁移数据库；后续发布在启动新版本前应用该版本已有迁移。迁移前备份目标数据库，并停止应用与 Worker，避免迁移期间继续写入。从旧版环境变量 Provider 升级时，必须先停止并移除旧 Worker 再迁移或移除 `OPENDESIGN_*`、`QWEN_EMBEDDING_*`；只删除 Compose profile 不会终止已运行的旧进程。

这里的“一次性容器”表示只执行一次迁移任务、完成后退出的普通容器，不是 1Panel 的编排类型或名为“一次性容器”的菜单项。按 [1Panel 容器文档](https://1panel-dev.github.io/docs/v2/user_manual/containers/container/)，应进入 **容器列表 → 创建容器**，不是编排创建页面。先在镜像管理中拉取本次 maintenance 镜像，再创建普通容器：

1. 名称可填写 `support-desk-migrate-release-tag`，镜像使用本次发布的 `gitea.example.com/owner/support-desk-lite-api:release-tag-maintenance`。
2. 网络选择 `SYSTEM_NETWORK` 指向的公共网络（模板为 `1panel-network`），不发布端口，重启策略选择 `no`（不自动重启）。
3. 仅注入目标库的 `DATABASE_URL`，保留镜像默认命令。
4. 创建并启动后，在容器列表查看日志和容器详情。迁移完成后显示已退出是正常现象；确认退出码为 `0`，再删除该容器。失败时保持应用停止，修复后重试。

如果 1Panel 要求手动填写启动配置，按以下字段填写；`Command` 必须使用完整命令，不能只填 `drizzle-kit migrate`：

| 1Panel 字段 | 值 |
| --- | --- |
| Command | `node node_modules/drizzle-kit/bin.cjs migrate --config drizzle.config.ts` |
| Entrypoint | `docker-entrypoint.sh`（镜像默认值） |
| 工作目录 | `/repo/packages/db` |
| 用户 | `node` |
| 控制台交互 | 伪终端 `-t`、标准输入 `-i` 均不勾选 |

完整命令与 maintenance 镜像的默认 `CMD` 一致：

```sh
node node_modules/drizzle-kit/bin.cjs migrate --config drizzle.config.ts
```

只填 `drizzle-kit migrate` 时，入口脚本会将其交给 Node 执行，导致 `Cannot find module '/repo/packages/db/drizzle-kit'`，迁移不会运行。上述完整命令只应用镜像中已有的 SQL 迁移，不生成迁移或执行 schema push。当前 Compose 没有 maintenance 服务，迁移通过上述一次性容器执行。

### 正式业务库：初始化首位 Admin

仅为存放真实业务数据的正式业务库执行此初始化。数据库迁移后、启动 `api`/`web`（以及启用分析功能时的 `worker`）前，使用本次 API runner 镜像运行一次交互式初始化。命令连接的 `DATABASE_URL` 必须与刚迁移的目标库和后续 API 完全一致，并设置 `BUSINESS_READ_ONLY=false`。这条路径不运行 Demo Seed。

在 1Panel 通过 **容器列表 → 创建容器** 创建普通的一次性容器：

1. 镜像使用本次发布的 API runner，例如 `gitea.example.com/owner/support-desk-lite-api:release-tag`；选择与 PostgreSQL 相连的 `SYSTEM_NETWORK`，不发布端口，重启策略选择 `no`。
2. 命令填写 `node dist/auth/initialize-first-admin-cli.js`，工作目录使用镜像默认值 `/app`，入口使用镜像默认值，用户使用 `node`。
3. 注入后续 API 使用的 `DATABASE_URL`、`WEB_ORIGIN`、`BETTER_AUTH_URL`、`BETTER_AUTH_SECRET`，并显式设置 `BUSINESS_READ_ONLY=false`。不要把密码放在命令或环境变量中；API runner 的其他可选环境变量不需要为这条命令配置。
4. 在控制台交互中同时启用标准输入 `-i` 和伪终端 `-t`。启动后按提示输入登录邮箱、密码和密码确认；密码不会回显。成功后确认退出码为 `0`，删除一次性容器，再启动应用服务。失败时命令会给出不含密码的原因，不会留下半个账号。

也可在本地 API 包先构建，再从 API 包运行同一命令：

```sh
corepack pnpm --filter @repo/api build
corepack pnpm --filter @repo/api initialize:admin
```

如果数据库里已有任意 Admin（包括 Disabled Admin），命令会说明初始化已完成并保留现有数据。它只接受交互终端；Demo Mode 和非交互执行都会拒绝。初始化后的 Admin 使用普通登录页登录。

### 可写展示库与公开演示库：准备演示数据

可写展示库和公开演示库在迁移后均通过 Demo Seed 创建预设虚构账号、工单、知识库和 Provider 样例。不要先运行首位 Admin CLI；Seed 会建立演示用 Admin，公开环境通过演示登录卡进入。可写展示库按完整业务模式启动，公开演示库按[只读模式](#7-公开只读部署)启动。

通过 **容器列表 → 创建容器** 创建一个普通容器，使用本次 API runner 镜像，不自动重启，只接入 `system` 公共网络，将命令覆盖为：

```sh
node dist/demo/seed-cli.js
```

为 Seed 容器提供与 API 相同的 `DATABASE_URL`、`WEB_ORIGIN`、`BETTER_AUTH_URL`、`BETTER_AUTH_SECRET` 和 `BUSINESS_READ_ONLY`，以满足 API 环境校验。Seed 是离线初始化，不需要 `REDIS_URL`、Redis 或运行中的 Worker。它不调用在线 AI，`AI_PROVIDER_ENCRYPTION_KEY` 可省略；若提供该密钥，演示 Provider 配置会使用部署密钥加密，否则使用文档化的 demo-only 测试密钥。确认退出码为 `0` 后删除容器。

Seed 创建预设虚构账号、工单，以及覆盖草稿/发布/归档、公开/内部与索引状态的演示知识条目；仅为固定 Demo activation 的公开检索样例写入确定性分块向量，不调用在线 Embedding 或生成。检测到已有管理员选择的默认项或 activation 时，Seed 跳过演示知识索引初始化，保留现有指针、提交和索引；管理员激活后由现有业务流程重建知识索引。重复执行不会清空现有业务数据或重复插入 fixture。它不是自定义生产账号管理工具；当前产品使用预设账号且不开放注册，不要将演示账号当作私有生产身份方案。Seed 是操作者显式执行的数据库维护操作，不会因 `BUSINESS_READ_ONLY=true` 自动禁止，因此不要将它配置成每次启动任务。

完整业务部署中的 Active Admin 登录后，可在「客服管理」创建 Active Agent，填写姓名、登录邮箱和初始密码。创建不需要运行 Demo Seed，也不会开启公开注册；新账号立即可以登录并参与手动分配和新工单 Round Robin。Admin 通过应用外的受控渠道把初始凭证交给 Agent。公开只读 Demo 保留一次性 Demo Seed 和演示登录卡；Active Admin 仍可进入「客服管理」读取和筛选 Agent 目录，Agent 与 Customer 不可访问，账号新增、编辑、凭证和状态变更会在 Web 与 API 写入边界被阻止。

## 5. 配置 OpenResty 反向代理

在 1Panel 中为 `support.example.com` 创建网站，启用 HTTPS，将默认反向代理目标设置为 `http://127.0.0.1:3000`。再为同一网站增加 API 路径代理：

| 外部路径 | 代理目标 | 用途 |
| --- | --- | --- |
| `/` | `http://127.0.0.1:3000` | Next.js 页面和静态资源。 |
| `/api/` | `http://127.0.0.1:4000`，保留原路径 | Better Auth `/api/auth/*`、业务 API `/api/v1/*` 和 OpenAPI。 |
| `/health` | `http://127.0.0.1:4000`，保留原路径 | 可选的 API 存活探针。 |
| `/reference` | `http://127.0.0.1:4000`，保留原路径 | 可选的 Scalar 文档入口。 |

API 的 Nginx/OpenResty location 核心配置如下，可合并到网站配置中；不要重复添加已有的同名 location：

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

`proxy_pass` 的目标末尾不要加 `/`，以保留 `/api/` 前缀；否则认证和业务路由会返回 404。Web 默认代理也应保留 Host 并转发 HTTPS 协议。

上面的回环地址要求 OpenResty 能访问宿主机回环网络。若你的 OpenResty 使用隔离的 bridge 网络，应将它加入本项目的 `app` 网络（例如 `support-desk-lite-prod_app`），并将目标改为应用容器在该网络中可解析且唯一的名称及容器端口。若代理同时加入多个项目网络，不要使用可能重复的 `api` / `web` 短名称，应使用完整容器名（例如 `support-desk-lite-prod-api-1`，以实际名称为准）或唯一网络别名；容器内的 `127.0.0.1` 不能访问其他容器。

确认公网域名与构建时的 `NEXT_PUBLIC_API_URL`、运行时的 `WEB_ORIGIN`、`BETTER_AUTH_URL` 完全一致。使用同一域名可以沿用当前认证 Cookie 方案。当前 API 登录限流按直接连接的代理地址分桶，不会因设置 `X-Forwarded-For` 自动变成按访客 IP 限流，详见[环境配置契约](environment.md)。

## 6. 启动和验证

客服管理交付应在合并前确认完整业务和公开只读 Demo 的 API 都启用了 Better Auth 限流。检查交付配置已移除隔离评审时的临时关闭设置。 [客服管理评审与合并要求](../.scratch/agent-management/spec.md#review-and-merge-readiness)

完成迁移和对应模式的初始化后，按以下清单启动常驻服务：

| 部署模式 | 初始化 | 启动服务 |
| --- | --- | --- |
| 正式业务库（真实业务数据） | 首位 Admin CLI | `api`、`web`；生产模板默认设置 `COMPOSE_PROFILES=analysis`，因此也会启动 `worker`。 |
| 可写展示库（虚构演示数据） | Demo Seed；不运行首位 Admin CLI | `api`、`web`；生产模板默认同样会选中 `worker`。若暂不运行 Worker，设置 `COMPOSE_PROFILES=`；启用实际分析或索引前配置真实 Provider。 |
| 公开只读 Demo（虚构演示数据） | Demo Seed；不运行首位 Admin CLI | 仅 `api`、`web`；设置 `BUSINESS_READ_ONLY=true` 并清空 `COMPOSE_PROFILES`，不启动 `worker`。 |

在 1Panel 部署编排后，确认表中对应服务运行且 API 健康检查通过。当前 Compose 未配置自动重启策略；如需要进程退出或 VPS 重启后自动恢复，可在 1Panel 编排中为该模式实际启用的常驻服务添加 `restart: unless-stopped`。

如果通过 SSH 管理同一个项目，进入 1Panel 实际编排目录，使用相同项目名称和环境文件：

```sh
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env config --quiet
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env pull
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env up -d
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env ps
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env logs --tail=100 api web
```

仅在启用了 `analysis` profile 的模式中，再将 `worker` 加到 `logs` 命令查看日志。

替换实际项目名称和文件路径。1Panel 网页配置不会自动导出到 SSH Shell；若使用自己的环境文件，将它放在仓库之外、限制读取权限，并填入与 1Panel 一致的值。`config --quiet` 仅检查解析，不输出完整密钥配置。

检查 `https://support.example.com/login`、`/api/v1/health`、`/api/v1/openapi.json`；配置了可选文档代理时再检查 `/reference`。健康接口不检查 PostgreSQL 或 Redis，仍需实际登录并读取工单来确认数据库、认证、CORS 和 Cookie 正常。完整业务模式用测试工单验证创建、客服回复和 Customer 关闭。只有在启用了 `analysis` Worker 并配置了对应的真实 Analysis 与 Embedding Provider 时，才要求进一步验证 Worker 分析完成及公开知识文章索引进入 available；真实 AI 分析与 Embedding 会消耗账户额度。

## 7. 公开只读部署

公开演示连接只含虚构业务数据的数据库。如果原完整业务环境包含真实数据，公开前先将 `DATABASE_URL` 指向演示数据库。数据展示和客服目录的后续规则见 [Demo Mode Spec](../.scratch/demo-mode/spec.md)。

公开演示在迁移后通过 Demo Seed 准备虚构数据，使用相同镜像和编排，将编排环境调整如下，清空 `COMPOSE_PROFILES`，保持 `BUSINESS_READ_ONLY=true`，并移除已废弃的 `OPENDESIGN_*`、`QWEN_EMBEDDING_*`。公开演示只启动 API 和 Web，不运行首位 Admin CLI 或 Worker。`AI_PROVIDER_ENCRYPTION_KEY` 可留空或删除；只读 API 不会访问 Provider。其他镜像、端口、网络、数据库、认证和 Web 参数保持有效：

```dotenv
COMPOSE_PROFILES=
BUSINESS_READ_ONLY=true
AI_PROVIDER_ENCRYPTION_KEY=
```

当前 Compose 仍要求填写 `REDIS_URL`，即使只读 API 不会使用队列。

从完整业务切换为只读时，先显式停止并移除旧 Worker，再重新创建 Web/API。仅删除 `analysis` profile 不保证已经运行的 Worker 停止；旧 Worker 仍可能持有 `BUSINESS_READ_ONLY=false` 的进程环境。可在原项目环境仍启用 `analysis` 时执行：

```sh
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env --profile analysis stop worker
docker compose --project-name support-desk-lite-prod --env-file /path/to/1panel-project.env --profile analysis rm -f worker
```

然后更新 1Panel 环境并重新部署。只读模式允许登录、退出、切换账号和授权读取，业务写入由 API 拒绝；预置 AI 结果仍可按权限展示。若以只读环境误启动 Worker，它会在解析数据库/Redis 配置、读取加密密钥或创建 Provider 之前安全退出并返回 0，不发起任何 AI 调用。

## 8. 后续发布和备份

后续发布先在本地电脑构建并推送三个新标签。然后在 VPS 上按顺序操作：备份数据库 → 停止 Web/API（启用分析 profile 时也停止 Worker）→ 拉取新 maintenance 镜像并迁移 → 更新 `API_IMAGE`、`WEB_IMAGE` → 拉取并重新创建当前模式需要的服务 → 验证登录、工单和相应的分析/知识库流程。迁移失败时不要启动新版本。保留上一版本标签；数据库迁移可能不向后兼容，不能仅回退镜像就认定完成回滚。

由 1Panel 管理 PostgreSQL 一致性备份和 Redis 持久化数据备份，并单独保存受访问控制的部署配置、`BETTER_AUTH_SECRET`、`AI_PROVIDER_ENCRYPTION_KEY` 与必要凭据。`AI_PROVIDER_ENCRYPTION_KEY` 必须与数据库备份配套保存；丢失后数据库中的 Provider API Key 无法解密。当前没有密钥轮换流程，升级或迁移时应保持同一密钥。应用容器不保存附件或业务文件，替换它们不会替代或清空外部数据库。不要删除 PostgreSQL/Redis 的持久卷。

Redis 中存在待执行任务，恢复时应协调 PostgreSQL 和 Redis 的状态。当前 MVP 不提供数据库与队列的自动对账；Redis 丢失或进程中断可能留下 pending/processing 分析，需要人工排查，具体边界见 [Final Spec](../.scratch/support-desk-mvp/spec.md#confirmed-ai-queue-reliability-boundary)。每次发布记录镜像标签、迁移退出码、验证结果及备份位置。
