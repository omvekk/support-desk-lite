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

残差说明：

- 登录 620px（zh）9 px、详情 1025px 256 px 均为字号抗锯齿（最大通道差 1–2，bbox 落在文本/徽标字形），与既有 AA 残差同类。
- 退出登录提交中最初有 127 px 差异，原因是请求 spinner 的旋转相位；改用 `reducedMotion: "reduce"`（基线本身尊重该偏好）后为 0。该状态属于动态区域，后续采集应始终禁用动画。
- 知识库搜索框的差异是**唯一有意保留的全站变更**，见下节。

## 关于深色系统偏好的全站变更（明示确认项）

冻结基线从未定义深色主题（`DESIGN.md`：本轮确认浅色主题）。shadcn `base-nova` 组件自带 `dark:` 工具类，Tailwind v4 的 `dark:` 默认跟随 `prefers-color-scheme`，于是深色系统下会出现非设计态：

- 工单下拉框背景 `oklab(… / 0.3)`、状态标签 hover `oklab(… / 0.5)`（用户验收时报告为“浅粉底”）；
- 知识库搜索框在基线中是 `oklab(… / 0.3)`（同一来源的 `dark:bg-input/30`），浅色模式下为透明。

迁移把 `dark:` 绑定到 `.dark` 类（代码中不存在），因此**浅色模式逐像素不变**（本目录浅色对照为 0），深色系统下所有控件统一回到浅色设计：知识库搜索框由半透明变为透明、工单控件不再变灰/变粉。

这是有意的产品级修正，不是迁移回归：深色系统下的旧表现来自框架兜底而非设计。若后续需要保留深色系统下的旧表现，应作为独立主题任务设计，而不是恢复 `prefers-color-scheme` 兜底。

## 复现

```bash
# before
git worktree add /tmp/opencode/baseline d554e88
cd /tmp/opencode/baseline
corepack pnpm install --prefer-offline
corepack pnpm --filter @repo/contracts build
corepack pnpm --filter @repo/db build
NEXT_PUBLIC_API_URL=http://localhost:4001 corepack pnpm --filter @repo/web build
PORT=3401 HOSTNAME=127.0.0.1 API_INTERNAL_URL=http://localhost:4001 corepack pnpm --filter @repo/web start
# after：同一命令在当前分支执行，截图写入 after/
```

对比命令：

```bash
node .scratch/web-style-system/scripts/png-diff.mjs before/<file>.png after/<file>.png
# 输出包含 exactDifferingPixels / overTolerancePixels / maxChannelDelta；
# 即使使用 --tolerance，也会同时保留精确计数。
```
