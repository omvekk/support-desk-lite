# 最终评审补采证据（2026-11-18）

本目录补齐最终评审指出的、此前只有迁移后截图的场景，并为每个批次标注实际版本。所有截图均为 **production 构建**（standalone `next start`），同一 API（`http://localhost:4001`）、同一开发数据库（`corepack pnpm --filter @repo/api seed:demo` 的全新 seed）、`zh-CN`/`en` Cookie 与相同操作序列。

## 版本

| 批次 | 版本 | 说明 |
| --- | --- | --- |
| `before/` | `d554e88` | 冻结基线；`pnpm --filter @repo/web build`（`NEXT_PUBLIC_API_URL=http://localhost:4001`）后 `next start` |
| `after/` | 本目录所在提交（见 `review.md` §1.1） | 当前集成分支生产构建 |

基线截图路径仍是 `.scratch/web-style-system/evidence/before/`（152 张，SHA-256 未变）；本目录只新增此前缺失的场景，不覆盖、不重采已有基线。

## 覆盖与结果

| 场景 | 文件名 | 精确差异像素 | 最大通道差 |
| --- | --- | ---: | ---: |
| 登录页 zh 1440 | `login__zh-CN__1440x1000__guest.png` | 0 | 0 |
| 登录页 619 / 620 / 621px（zh） | `login-breakpoint__zh-CN__{619,620,621}x1000__guest.png` | 0 / 9 / 0 | 0 / 1 / 0 |
| 登录页 620px（en） | `login-breakpoint__en__620x1000__guest.png` | 0 | 0 |
| 退出登录提交中（zh 1440，reduced motion） | `desk-logout-pending__zh-CN__1440x1000__admin.png` | 0 | 0 |
| 工单详情断点 1025 / 1024 / 1023 | `desk-ticket-detail-breakpoint__zh-CN__{1025,1024,1023}x1000__admin.png` | 256 / 0 / 0 | 2 / 0 / 0 |
| 工单详情断点 821 / 820 / 819 | `desk-ticket-detail-breakpoint__zh-CN__{821,820,819}x1000__admin.png` | 0 / 0 / 0 | 0 |
| 工单详情断点 621 / 620 / 619 | `desk-ticket-detail-breakpoint__zh-CN__{621,620,619}x1000__admin.png` | 0 / 0 / 0 | 0 |
| 知识库搜索框（浅色模式） | `desk-knowledge-search-light__zh-CN__1440x1000__admin.png` | 0 | 0 |
| 知识库搜索框（深色系统偏好） | `desk-knowledge-search-dark__zh-CN__1440x1000__admin.png` | 18,628 | 13 |

残差说明（AA 计数每次运行会有 1–2 px 抖动，属字形光栅化，不影响结论）：

- 登录 620px（zh）9 px、详情 1025px 256 px 均为字号抗锯齿（最大通道差 1–2，bbox 落在文本/徽标字形），与既有 AA 残差同类。
- 退出登录提交中最初有 127 px 差异，原因是请求 spinner 的旋转相位；改用 `reducedMotion: "reduce"`（基线本身尊重该偏好）后为 0。该状态属于动态区域，后续采集应始终禁用动画。
- 知识库搜索框的差异是**唯一有意保留的全站变更**，见下节。

## 关于深色系统偏好的全站变更（明示确认项）

冻结基线从未定义深色主题（`DESIGN.md`：本轮确认浅色主题）。shadcn `base-nova` 组件自带 `dark:` 工具类，Tailwind v4 的 `dark:` 默认跟随 `prefers-color-scheme`，于是深色系统下会出现非设计态：

- 工单下拉框背景 `oklab(… / 0.3)`、状态标签 hover `oklab(… / 0.5)`（用户验收时报告为“浅粉底”）；
- 知识库搜索框在基线中是 `oklab(… / 0.3)`（同一来源的 `dark:bg-input/30`），浅色模式下为透明。

迁移把 `dark:` 绑定到 `.dark` 类（代码中不存在），因此**浅色模式逐像素不变**（本目录浅色对照为 0），深色系统下所有控件统一回到浅色设计：知识库搜索框由半透明变为透明、工单控件不再变灰/变粉。

这是有意的产品级修正，不是迁移回归：深色系统下的旧表现来自框架兜底而非设计。若后续需要保留深色系统下的旧表现，应作为独立主题任务设计，而不是恢复 `prefers-color-scheme` 兜底。

## 复现（干净检出，两个指定版本）

本组提交的截图对应：基线 `d554e88`、after 生产代码 `12793c8`。之后只改过采集脚本与文档，生产构建未变。
**不要**把复跑写入本目录的 `before/`、`after/`（它们是提交过的存档）；每次复跑在证据根下新建独立目录，只比较该批次自己的输出。

```bash
# 0. 依赖与构建产物（干净检出；seed 通过 src 运行，但仍需要 contracts/db 的 dist）
cd /path/to/support-desk-lite
corepack pnpm install --prefer-offline
corepack pnpm --filter @repo/contracts build
corepack pnpm --filter @repo/db build

# 1. 每次复跑一个独立输出目录
RUN=final-addendum/rerun-$(date -u +%Y%m%dT%H%M%SZ)

# 2. 全新的隔离数据库（删除旧卷 → 重建并迁移），不要复用持久开发库
corepack pnpm test:services:down
corepack pnpm test:services:up
export TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test
export TEST_REDIS_URL=redis://127.0.0.1:56379/0
export BETTER_AUTH_SECRET=<至少 32 字符的本地测试值；seed 与 API 必须一致，不要提交>
export WEB_ORIGIN=http://localhost:3401
export BETTER_AUTH_URL=http://localhost:4001

# 3. 向新库写入固定演示数据（全新库无需 purge）
DATABASE_URL=$TEST_DATABASE_URL WEB_ORIGIN=$WEB_ORIGIN \
  BETTER_AUTH_URL=$BETTER_AUTH_URL BETTER_AUTH_SECRET=$BETTER_AUTH_SECRET \
  corepack pnpm --filter @repo/api exec tsx src/demo/seed-cli.ts

# 4. 两个版本共用的 API（保持运行，另开终端继续）
cd apps/api
DATABASE_URL=$TEST_DATABASE_URL REDIS_URL=$TEST_REDIS_URL PORT=4001 HOST=127.0.0.1 \
  WEB_ORIGIN=$WEB_ORIGIN BETTER_AUTH_URL=$BETTER_AUTH_URL BETTER_AUTH_SECRET=$BETTER_AUTH_SECRET \
  corepack pnpm exec tsx src/server.ts

# 5. 基线版本 d554e88（production standalone）
cd /path/to/support-desk-lite
git worktree add /tmp/sdl-baseline d554e88
cd /tmp/sdl-baseline
corepack pnpm install --prefer-offline
corepack pnpm --filter @repo/contracts build
corepack pnpm --filter @repo/db build
NEXT_PUBLIC_API_URL=http://localhost:4001 corepack pnpm --filter @repo/web build
PORT=3401 HOSTNAME=127.0.0.1 API_INTERNAL_URL=http://localhost:4001 \
  corepack pnpm --filter @repo/web start

# 6. 采集基线（在持有采集脚本的主检出执行；写入本次 RUN 目录）
cd /path/to/support-desk-lite/apps/web
CAPTURE_EVIDENCE=1 EVIDENCE_OUT=$RUN/before ADDENDUM_ORIGIN=http://localhost:3401 \
  corepack pnpm exec playwright test --config e2e/evidence/addendum.config.ts

# 7. 停止基线；在主检出按同样方式 build/start 当前版本（或指定的 12793c8），再采集
CAPTURE_EVIDENCE=1 EVIDENCE_OUT=$RUN/after ADDENDUM_ORIGIN=http://localhost:3401 \
  corepack pnpm exec playwright test --config e2e/evidence/addendum.config.ts

# 8. 只比较本批次（不要与存档的 before/after 混用）
cd /path/to/support-desk-lite
for f in .scratch/web-style-system/evidence/$RUN/before/*.png; do
  n=$(basename "$f")
  node .scratch/web-style-system/scripts/png-diff.mjs \
    ".scratch/web-style-system/evidence/$RUN/before/$n" \
    ".scratch/web-style-system/evidence/$RUN/after/$n"
done
```

说明：

- **固定工单**：全新 seed 会创建 `recovery-email` 工单，采集脚本按稳定主题「旧邮箱无法收到登录验证码」定位详情（显示编号 `SD-xxxx` 随数据库序列变化，不能作为固定键）。若使用其他数据集，设置 `ADDENDUM_TICKET_ID=<uuid>`，或用 `ADDENDUM_TICKET_SUBJECT` 覆盖主题。
- 采集配置固定 `reducedMotion: "reduce"`；否则退出登录提交中的 spinner 旋转相位会产生非确定性差异。
- 登录限流为每 IP 每 10 秒 3 次；脚本每次运行只登录一次。
- `EVIDENCE_OUT` 必须解析到 `.scratch/web-style-system/evidence/` 之内；`/tmp`、`..` 以及任何指向 `evidence/before/` 的路径（含符号链接）都会被拒绝。
- 每次复跑使用新 `$RUN`，因此不会重写本目录已提交的 34 张 PNG 与两份 `measurements.json`。
- 采集结束可 `corepack pnpm test:services:down` 清理隔离库，并 `git worktree remove /tmp/sdl-baseline`。

## 独立复核批次（与本目录存档分开记录）

2026-11-18 的终审使用**新建隔离 PostgreSQL/Redis** 与独立输出目录，对 `d554e88` 与当前生产构建各采一次，结果：17 对中 14 对逐像素一致；登录 620px 为 9 px / Δ1，详情 1025px 为 42 px / Δ4；知识库深色偏好差异为已接受的全站浅色策略。该批次与本节存档的单侧复采结果**分开**保留，不写入 `before/`、`after/`。原始日志（临时路径）：`/tmp/sdl-third-capture.log`。
