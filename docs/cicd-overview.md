# CI/CD

长期分支只有 `main`。功能分支从 `main` 拉出，通过 Pull Request 合并回 `main`。仓库里没有 `develop` 分支，发布流程也不创建部署分支。

## 检查

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) 在指向 `main` 的 Pull Request 和手动 `workflow_dispatch` 时运行。它调用 [`.github/workflows/ci-checks.yml`](../.github/workflows/ci-checks.yml)，并行执行：

- Biome
- Typecheck
- Vitest，使用 `compose.test.yaml` 的隔离 PostgreSQL 和 Redis
- 生产构建，`NEXT_PUBLIC_API_URL` 固定为 `http://127.0.0.1:4410`，只服务这次检查
- Playwright

这些检查只读取仓库。它们不登录 GHCR，不构建发布镜像，也不部署。

## 镜像发布

[`.github/workflows/release.yml`](../.github/workflows/release.yml) 在 push 到 `main` 时运行。手动触发也只在 `main` 上发布。它先复用同一套检查，全部成功后才构建并推送三个镜像：

- `ghcr.io/<repository_owner>/support-desk-lite-api`
- `ghcr.io/<repository_owner>/support-desk-lite-web`
- `ghcr.io/<repository_owner>/support-desk-lite-migrate`

三个镜像使用同一个标签 `sha-<git-sha>-run-<run-id>-<attempt>`。Worker 使用 API 镜像。发布权限是 `contents: read` 与 `packages: write`，凭据是 `GITHUB_TOKEN`。成功运行的 Summary 写出标签和每个镜像的 digest。

这个工作流不执行数据库迁移，不登录 VPS，不调用 Coolify，也不修改 Coolify 里的 `IMAGE_TAG`。

生产 Web 镜像的 `NEXT_PUBLIC_API_URL` 来自仓库 Variables，必须是不带路径的 HTTPS origin。检查用的 `http://127.0.0.1:4410` 不会进入发布镜像。

## 部署

Coolify 使用两个关闭自动部署的 Compose 资源，分别指向 `compose.coolify.data.yaml` 和 `compose.coolify.yaml`。操作者从 Summary 复制 `IMAGE_TAG`，在 Coolify 中修改后手动 Deploy。步骤见 [部署文档](deployment.md)。
