# CI/CD

长期分支只有 `main`。功能分支从 `main` 拉出，通过 Pull Request 合并回 `main`。仓库里没有 `develop` 分支，发布流程也不创建部署分支。

## 检查

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) 在指向 `main` 的 Pull Request 和手动 `workflow_dispatch` 时运行。它调用 [`.github/workflows/ci-checks.yml`](../.github/workflows/ci-checks.yml)，并行执行：

- Biome
- Typecheck
- Vitest，使用 `compose.test.yaml` 的隔离 PostgreSQL 和 Redis
- 生产构建，`NEXT_PUBLIC_API_URL` 固定为 `http://127.0.0.1:4410`，只服务这次检查
- Playwright。PR 只跑带 `@smoke` 的用例。手动运行可以选择 `smoke` 或 `full`，默认 `smoke`

这些检查只读取仓库。它们不登录 GHCR，不构建发布镜像，也不部署。同一个 PR 的新提交会取消该 PR 上还在跑的旧检查。不同 PR 不会互相取消，手动运行也不会被 PR 更新取消。

| 场景 | E2E 模式 |
| --- | --- |
| PR Push | Smoke |
| main 发布 | Full |
| 手动 CI | Smoke / Full 可选 |

Smoke 从现有套件里标出登录、工单创建与回复、列表、状态流转和知识库搜索。它不删除、不改写其余用例。Full 仍是 `test:e2e`，跑全部现有测试，包括没有 `@smoke` 的用例。Full 留在 main 发布门禁里，也可以在手动 CI 里选择。PR 不再每次跑完整套件。

## 镜像发布

[`.github/workflows/release.yml`](../.github/workflows/release.yml) 在 push 到 `main` 时运行。手动触发也只在 `main` 上发布。它调用同一套检查并显式传入 `e2e_mode: full`，不继承 PR 的 smoke 默认值。Biome、Typecheck、Vitest、生产构建和完整 Playwright 都成功后，才构建并推送三个镜像：

- `ghcr.io/<repository_owner>/support-desk-lite-api`
- `ghcr.io/<repository_owner>/support-desk-lite-web`
- `ghcr.io/<repository_owner>/support-desk-lite-migrate`

三个镜像使用同一个标签 `sha-<git-sha>-run-<run-id>-<attempt>`。Worker 使用 API 镜像。发布权限是 `contents: read` 与 `packages: write`，凭据是 `GITHUB_TOKEN`。成功运行的 Summary 写出标签和每个镜像的 digest。

这个工作流不执行数据库迁移，不登录 VPS，不调用 Coolify，也不修改 Coolify 里的 `IMAGE_TAG`。

生产 Web 镜像的 `NEXT_PUBLIC_API_URL` 来自仓库 Variables，必须是不带路径的 HTTPS origin。检查用的 `http://127.0.0.1:4410` 不会进入发布镜像。

## 部署

Coolify 使用三个彼此独立的资源：PostgreSQL Database、Redis Database，以及一个关闭自动部署的 Compose 应用，指向 `compose.coolify.yaml`。Actions 不构建数据库镜像。操作者从 Summary 复制 `IMAGE_TAG`，只在应用资源里修改后手动 Deploy。步骤见 [部署文档](deployment.md)。
