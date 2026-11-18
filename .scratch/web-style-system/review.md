# Web Style System — 迁移交接与最终评审输入（Ticket 07）

> **评审状态（2026-11-18 更新）：实施阶段的双轴代码评审（Standards / Spec）已完成并产出一组修复项；逐项处置、保留决策、复采证据与新修订见 §13。用户要求的独立最终评审仍未进行，本文件不代替该评审。** 本文 §1–§12 保留为 Ticket 07 交接时的状态记录（其“独立最终评审尚未进行”的表述只对应交接当时），补充说明与新证据不删除任何旧内容。

## 1. 修订标识

| 项 | 值 |
| --- | --- |
| 视觉/源码基线 | `d554e8802254655506fa82b4b6c7a02ee4402a57`（`docs: specify web style audit and migration tickets`，即 Ticket 01 冻结的迁移前 HEAD） |
| 集成基础 | `9edae79`（`style/web-style-system-integration` 尖端；Tickets 01–06 合并后） |
| **最终实现 + 证据修订（交接时 head）** | **`e7ff80a4f821958e9f51e1d032ee5bf51402d7bc`**（`test(web-style): close integrated audit and capture final evidence`） |
| **第七轮终审修复后的生产代码 + 证据 head** | **`4f9b96c`**（`fix(web-style): resolve the addendum output directory inside the test`）；生产代码自 `12793c8` 起未变，详见 §13.13 与 `audit.md` §24 |
| 第二轮终审修复 head | `12793c8`（`fix(web-style): address final review findings and refresh evidence`）；详见 §13.8 |
| 第三轮终审修复 head | `4868f2e`（`fix(web-style): harden evidence guard and make addendum reproducible`）；详见 §13.9 |
| 第四轮终审修复 head | `5b292db`（`docs(web-style): make the addendum rerun recipe clean-checkout safe`）；详见 §13.10 |
| 第五轮终审修复 head | `132f907`（`fix(web-style): require explicit addendum output and validate rerun commands`）；详见 §13.11 |
| 第六轮终审修复 head | `9418cf2`（`fix(web-style): make version switching and addendum output safe`）；详见 §13.12 |
| 前一轮评审修复 head | `60aa694`（`fix(web-style): keep the UA dialog scroll box`，父 `69f9166`）；其证据仍在 `evidence/review-fixes/`，仅对应该修订 |
| 评审文档修订 | 本文与 `audit.md`/Ticket 03/Spec 状态所在的后续 docs-only 提交。生产代码与证据以 `12793c8` 为准（此后仅有采集脚本与文档变化）；各历史批次的实际版本见 §1.1。 |
| 基线采集修订 | `d554e88`（冻结）；`evidence/before/` 152 张 SHA-256 未变 |
| 分支 | `style/07-integration`（已包含 `style/web-style-system-integration`；`git merge style/web-style-system-integration` 为 up-to-date） |
| 迁移 diff | `git diff d554e88..4f9b96c`（第七轮终审修复后的生产代码 + 证据；生产代码止于 `12793c8`） |
| 采集时 manifest `revision` | `9edae79`（采集时 git HEAD；工作树另含本票尚未提交的实现修复，该同一工作树随后提交为 `e7ff80a`）。manifest 的 `revision` 字段因此比最终提交早一步，diff 内容不受影响。 |

### 1.1 证据批次 → 版本映射

| 批次 | 版本 | 覆盖 | 说明 |
| --- | --- | --- | --- |
| `evidence/before/` | `d554e88` | 152 张全路由基线 | 冻结；SHA-256 未变，采集脚本已加写保护 |
| `evidence/final/main` | `9edae79`（工作树随后提交为 `e7ff80a`） | 423 张集成终采 | Ticket 07 交接批次；浅色模式 |
| `evidence/review-fixes/` | `60aa694` | 144 张受影响面 + 52 张截图 | 第一轮评审修复批次 |
| `evidence/interaction-fix/` | `0f50034` / `cde601c` | 7 组交互态 before/after + 深色偏好截屏 | 用户验收反馈修复；交互态 7 组均 0 差异 |
| `evidence/final-addendum/` | `d554e88` vs `12793c8` | 17 对补采：登录 619/620/621、退出登录提交中、详情 1025/1024/1023 与 821/820/819、621/620/619、知识库浅/深色 | 存档批次；production 构建；复跑命令、固定工单与独立复核记录见该目录 `README.md`/`RERUNS.md` 与 `diff-summary.tsv` |

变更规模（交接时 `d554e88..e7ff80a`，含证据；第七轮修复后的完整范围以 `d554e88..4f9b96c` 为准）：946 files changed / 20,859 insertions / 4,959 deletions。其中生产前端源码 55 个文件、E2E/证据脚本 6 个文件，其余为 `.scratch` 文档与 PNG 证据；`apps/api`、`packages/*`、`pnpm-lock.yaml` **零改动**。

## 2. Spec 要求 → 票据 → 实现/证据路径

Spec 的验收条款见 `spec.md` §Verification and completion。逐条映射：

| # | 要求（Spec） | 票据 | 主要实现路径 | 证据/记录 |
| --- | --- | --- | --- | --- |
| R1 | 所有生产面有最终处置、有证据；无业务样式表残留/改名 | 01–07 | 7 个业务/外壳 CSS + `starter.css` 删除；仅 `app/globals.css` | `audit.md` §2/§16.1；`evidence/final/main`（全部 152 张） |
| R2 | 普通控件使用对应 shadcn primitive；原生/内容型例外逐项说明 | 02–06 | `components/ui/{button,input,textarea,select,badge,card,table}.tsx` 保留；新增 `dialog.tsx`、`tabs.tsx`；`select.tsx` 增 `field` variant | `audit.md` §5/§11/§16.2/§16.3；`evidence/ticket-02` |
| R3 | Tailwind 负责布局与状态；不以 `@apply`/后代层/新样式表模拟 | 02–06 | 业务组件内的静态 utility/变体；`ticket-*-classes.ts`、`composer-classes.ts` 仅为静态 class 常量 | `audit.md` §16.1（`@apply`=0、嵌套层=0） |
| R4 | 保留当前页面外观、尺寸、断点、文本与数据；差异逐项解释 | 03–07 | 登录/外壳/列表/概览/创建/详情/知识库迁移；断点 inclusive 语义复现 | `audit.md` §16.5；`evidence/final` + `diff-summary.tsv` |
| R5 | 会话/角色/语言/草稿/筛选/分页/权限/只读/知识流程契约不变 | 03–06 | 无 query/mutation/auth/schema 改动；仅 Dialog/Tabs 标准焦点/键盘行为 | `audit.md` §12.5/§13.3/§15.4/§15.5；全量 Playwright |
| R6 | 四个根检查 + 聚焦浏览器回归；如实记录 | 各票 + 07 | 见 §8 | `evidence/final/checks/` |
| R7 | 产出 `review.md`（基线/HEAD、映射、审计、环境、证据索引、检查、缺陷、例外、风险） | 07 | 本文 | 本文 |
| R8 | 保留 before 证据；不把未跑项写成通过；不声称独立评审已完成 | 01/07 | `evidence/before` 未改动；失败/跳过逐项记录 | §5、§8、§9、§10、§11 |

Ticket 级：01 审计/基线；02 共享原语/主题/Select；03 登录/外壳/语言/边界；04 列表/概览；05 创建/详情/会话/AI/Dialog-Tabs；06 知识库控件；07 集成复核/证据/交接。每个票据的完成记录在 `issues/0*.md` 的 Completion comments，细节并入 `audit.md` §11–§16。

## 3. 最终 CSS / 原语审计摘要

复审计对象：`apps/web/src` 全部生产源码（`app/e2e-fixtures/**` 按 Spec 排除）。

| 检查 | 结果 |
| --- | --- |
| CSS 文件 | **1**：`apps/web/src/app/globals.css` |
| CSS 导入 | **1**：`app/layout.tsx:7 import "./globals.css"` |
| 旧样式表 | 7 个业务/外壳（`login` 635、`authenticated-workspace` 508、`language-switch` 44、`support-overview` 495、`ticket-list` 755、`ticket-select` 35、`ticket-workflows` 1,593 行）+ 无消费者 `starter.css` 65 行，**全部删除**（合计 4,130 行） |
| 内联 `style=` / `<style>` / CSS Modules / CSS-in-JS | 0 / 0 / 0 / 0 |
| `dangerouslySetInnerHTML` | 0 |
| `@apply` / 改名样式表 / 后代选择器替代层 | 0 / 无 / 无（183 处 `[&_…]` 都是有界 Tailwind 变体） |
| 任意 hex 颜色 | **0**：`rg '\[#[0-9a-fA-F]{3,8}\]' apps/web/src` 无匹配（2026-11-18 复核；登录网格 mask stop 的 `#000` 已改为 `black`） |
| 残余任意 `rgb()` | **18 个**：14 个 alpha 叠加/遮罩色（深色侧栏 hover/active、知识二级导航边线、登录品牌面板纹理/卡片边框与底色、composer 白色分隔线、Dialog backdrop）+ 4 个一次性阴影色（Dialog 阴影、工单卡阴影、composer 焦点/invalid 环）；逐个消费者见 `audit.md` §16.4。没有语义色以字面量重复 |
| 语义 token 复用 | 列表卡阴影用 `shadow-3`，3px 强调焦点环用 `ring-ring/[0.11]`/`[0.12]`（2026-11-18 修复，见 §13） |
| 运行时 Tailwind 拼接 | 0；所有状态/优先级/头像色均为 `Record<…, string>` 静态映射。本次移除了 Overview 三处无消费者的动态修饰类 |
| 普通控件 | 生产代码中除明确例外外全部使用共享 primitive；无手写 tablist、原生 `<dialog>`、原生 `<select>` 残留 |

`globals.css` 保留内容（每条均有理由，详见 `audit.md` §11.2/§16.2）：`:root` 产品 token 与 03/04/05 新增的最小映射、`@theme inline`、`html/body` 基础规则、未分层的 `button, input { font: inherit }`（冻结既有按钮排版，属已知缺陷 10）、`button/input:focus-visible` 焦点环（保留的原生控件依赖）、`.request-spinner` + `request-spin` + reduced-motion、`analysis-shimmer` keyframes（`background-position` 动效无法用 utility 表达）。没有业务 class 选择器。

**明确例外**（`audit.md` §16.3）：

1. Admin 发布状态筛选：原生 `<button aria-pressed>`（动作筛选语义，非导航 tab）。
2. 知识可见性：原生 `<input type=radio>` + `<label>` 卡片（仓库无 RadioGroup 原语，且不为迁移新增）。
3. 根边界：`error.tsx` 原生 `<button>`、`not-found.tsx` `<Link>`；英文文案/无样式属既有缺陷。
4. Markdown：`react-markdown` + Tailwind 组件映射，内容标签不是控件。
5. `.ticket-*` / `desk-*` / `support-overview-*` hook 类名：无样式，供 E2E/语义定位；不是运行时 Tailwind。
6. 链接式按钮：`<Link className={ticket-button-*}>` 仍是导航。

## 4. 可复现环境与场景

| 项 | 值 |
| --- | --- |
| Node / pnpm | Node v26.13.1；`corepack pnpm` 12.15.0 |
| 框架 | Next.js 16.4.6 / React 19.3.0 / Tailwind CSS v4（无 `tailwind.config.*`/`postcss.config.*`）/ shadcn `base-nova` + Base UI 1.6.0 |
| 构建 | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`（该变量构建期内联） |
| 服务 | 生产 standalone；Web `127.0.0.1:3410`、API `127.0.0.1:4410`；API `NODE_ENV=production` |
| 数据 | 隔离 PostgreSQL `127.0.0.1:55432/support_desk_test`、Redis `127.0.0.1:56379/0`；Playwright `globalSetup` 每次 purge/seed 固定虚构工单、知识文章、AI 分析状态与队列 |
| 角色 | Guest；Customer 林知夏；Agent 陈牧；Admin 苏芮（密码 `support-demo`） |
| 语言 | `zh-CN` / `en`，cookie `support-desk-locale`（URL 不带前缀） |
| 视口 | 1440×1000、390×844；断点探针 1081/1080、1025/1024/1023、921/920、821/820/819、621/620/619、1241/1240/1239、1121/1120/1119 |
| 稳定化 | `TZ=UTC`、context `timezoneId=UTC`、`reducedMotion=reduce`、截图 `animations=disabled`、`caret=hide` |
| 浏览器 | Playwright 1.64.1 Chromium（headless）；字体 Geist/Geist Mono + 本机 CJK 回退 WenQuanYi Zen Hei |
| 串行约束 | 所有浏览器运行使用 `flock /tmp/opencode/web-style-system/e2e.lock`；`workers: 1`；Better Auth 登录限流 3 次/10s/IP |

最终采集命令（在 `apps/web` 下执行；`EVIDENCE_OUT` 相对 `evidence/`）：

```sh
CAPTURE_EVIDENCE=1 CAPTURE_ERROR_ROUTE=1 CAPTURE_LOADING_ROUTE=1 \
EVIDENCE_OUT=final/main EVIDENCE_LABEL="Ticket 07 final integrated evidence (main scope)" \
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
flock /tmp/opencode/web-style-system/e2e.lock -c \
  'corepack pnpm exec playwright test e2e/evidence/capture.spec.ts'

CAPTURE_EVIDENCE=1 CAPTURE_SCOPE=ticket-03 CAPTURE_ERROR_ROUTE=1 CAPTURE_LOADING_ROUTE=1 \
EVIDENCE_OUT=final/ticket-03 ... 'playwright test e2e/evidence/capture.spec.ts'

EVIDENCE_OUT=final/ticket-04 ... 'playwright test e2e/evidence/capture-ticket-04.spec.ts'
EVIDENCE_OUT=final/ticket-05 ... 'playwright test e2e/evidence/capture-ticket-05.spec.ts'
EVIDENCE_OUT=final/ticket-06 ... 'playwright test e2e/evidence/capture-ticket-06.spec.ts'
```

根边界截图需要临时恢复 Ticket 01 的 `app/capture-probe-baseline/{error,slow}` 探针并重新构建；采集后已删除，**不进入提交**（复现步骤与源码见 `baseline.md` §10）。因此最终证据构建包含探针路由，提交的最终构建不含。

## 5. 证据索引

所有证据都在仓库内（`.scratch/` 被 git 跟踪），可按路径直接评审；`before/` 未被删除或重基线化。

| 目录 | 内容 | 数量/体积 | 索引 |
| --- | --- | --- | --- |
| `evidence/before/` | Ticket 01 迁移前基线，全路由/角色/语言/视口/断点 | **152 PNG / 13.14 MiB** | `manifest.md`、`manifest.json`（含 SHA-256、revision `d554e88`） |
| `evidence/ticket-02/` | Dialog/Tabs/Select field 原语 | 5 PNG / 188 KiB | `README.md` |
| `evidence/ticket-03/after/` | 登录/外壳/边界 after | 59 PNG / 4.2 MiB | `manifest.md/json` |
| `evidence/ticket-04/after/` | 列表/概览 after | 51 PNG / 4.8 MiB | `manifest.md/json` |
| `evidence/ticket-05/after/` | 创建/详情/会话/AI after | 105 PNG / 14 MiB | `manifest.md/json` |
| `evidence/ticket-06/after/` | 知识库 after | 56 PNG / 5.4 MiB | `manifest.md/json` |
| **`evidence/final/main/`** | **集成后最终复采，文件名与 before 一一对应** | **152 PNG / 14 MiB** | `manifest.md/json`（SHA-256） |
| `evidence/final/ticket-03/` | 最终头版本的 03 状态集 | 59 PNG | `manifest.md/json` |
| `evidence/final/ticket-04/` | 最终头版本的 04 状态集 | 51 PNG | `manifest.md/json` |
| `evidence/final/ticket-05/` | 最终头版本的 05 状态集 | 105 PNG | `manifest.md/json` |
| `evidence/final/ticket-06/` | 最终头版本的 06 状态集 | 56 PNG | `manifest.md/json` |
| `evidence/final/checks/` | 全量 Playwright 与单 spec 复跑日志（`.log.txt`，避免被 `*.log` 忽略） | 6 files | 直接阅读 |
| `evidence/final/diff-summary.tsv` | 每个 final 文件 vs before 的像素差结果 | 423 行（含 99 行 `NO_BEFORE`） | 见下 |
| `evidence/final/residual-deltas.txt` | 6 对残差的通道差直方图 | 文本 | 见下 |
| `evidence/final/changed-paths.tsv` | `d554e88..e7ff80a` 全部 946 个变更路径及分类 | TSV | §9 |
| `evidence/review-fixes/` | 最终评审修复后的复采：受影响面 52 张 + 144 张的 `diff-summary.tsv` + 残差直方图 + 检查日志 | 52 PNG / 5.2 MiB | `README.md`，见 §13 |

**查看**：任意 PNG 可直接打开。`manifest.md` 是人工表（文件、路由、locale、viewport、role、state、note、字节数、SHA-256）；`manifest.json` 是机器可读版本。

**对比**：

```sh
node .scratch/web-style-system/scripts/png-diff.mjs \
  .scratch/web-style-system/evidence/before/<file>.png \
  .scratch/web-style-system/evidence/final/main/<file>.png
# 可选：--tolerance N（仅用于诊断，不用于接受差异）、--out diff.png、--json out.json
```

`final/*` 与 `ticket-0X/after/*` 的字节可能因 PNG 编码/AA 非确定性不同，评审以**像素**为准；同名 before/after 的像素结果记录在 `diff-summary.tsv`。最终证据为各票 after 在新头版本的**独立复采**，不是复制（仅确定性画面完全相同）。

## 6. 集成浏览器对比结果

- 采集方式：生产构建 + 上述环境，全部在 `flock` 下串行；`main/` 152 张覆盖 before 全部文件名。
- **324 个同名可对比对**（main 152 + 03 53 + 04 31 + 05 40 + 06 48）：**312 对 `differingPixels = 0`、`bbox = null`**；**12 行非零**（6 个唯一文件，在 `main` 与 `ticket-05` 两次采集中各出现一次，数值一致）。

6 个唯一文件的残差如下；差异位于 composer 提示首字、计数数字、按钮文字与圆角的字形抗锯齿：

| 文件 | 差异像素 | 最大通道差 | 直方图要点 |
| --- | ---: | ---: | --- |
| `...ai-replace-dialog__{en,zh-CN}...` | 24 | 1 | 全部 34 个通道采样均为 1 |
| `...note-draft__{en,zh-CN}...` | 79 | 7 | 128 个 delta=1；≤4 为主；仅 2 个通道达 6/7 |
| `...reply-draft__{en,zh-CN}...` | 91 | 7 | 128 个 delta=1；≤4 为主；仅 2 个通道达 6/7 |

几何、颜色、字体、DOM、文本与数据均未变化；弹层标题/描述/错误/按钮与 before 逐像素相同。与 Ticket 05 原始 after 证据的直方图完全一致，证明是稳定残差而非本次漂移。**未放宽阈值、未修改 before。**（Ticket 05 记录写作“每通道 1–4”；实测极少数通道达 7，已在 `audit.md` §16.5 更正。）

按 `main/` 的路线族汇总：

| 路线族 | 对数 | 完全一致 | 残差 |
| --- | ---: | ---: | ---: |
| Login & redirects | 18 | 18 | 0 |
| Framework boundaries | 12 | 12 | 0 |
| Customer list | 6 | 6 | 0 |
| Customer creation | 6 | 6 | 0 |
| Customer detail | 10 | 10 | 0 |
| Desk list | 14 | 14 | 0 |
| Desk overview | 14 | 14 | 0 |
| Desk detail | 24 | 18 | 6 |
| Knowledge list | 14 | 14 | 0 |
| Knowledge read | 10 | 10 | 0 |
| Knowledge editor | 14 | 14 | 0 |
| Knowledge categories | 8 | 8 | 0 |
| Shared shell (drawer) | 2 | 2 | 0 |
| **合计** | **152** | **146** | **6** |

额外 after-only 状态（无 before）：99 张，覆盖发布筛选 Draft/Archived、知识保存成功/409 冲突/归档只读、AI pending/processing/insufficient/failed/retry、字段/状态/分配 pending+error、发送 pending、创建 pending/failure/validation、关闭工单 pending/error、分页、只读、以及全部 ±1px 断点探针。清单见 `diff-summary.tsv` 中 `NO_BEFORE` 行及各 `final/ticket-0X/manifest.md`。

**采集非确定性**：首次 `main/` 运行出现两处新的 1 单位差异（登录 390 输入框右缘 14 px、知识编辑 unsaved 状态 13 px）。同一页面在 `ticket-03`/`ticket-06` 的运行中为 0；复采 `main/` 后两处均归零。判定为截图光栅化非确定性，不修改代码、不调整 before、不使用容忍阈值。最终 `main/` 只保留 §16.5 的 6 对稳定残差。

断点边界：1081/1080、1025/1024/1023、921/920、821/820/819、621/620/619、1241/1240/1239、1121/1120/1119 全部有最终证据；与 before 同名的全部 0 像素（含 1024 既有 shell 错位缺陷，按验证要求保留）。layout、overlay/portal、overflow、英文长文案、长面包屑与知识页均在同一矩阵内。

## 7. 跨切片浏览器旅程

优先使用仓库既有确定性 spec；全量套件一次运行的结果见 §8。覆盖关系：

| 旅程 | Spec | 全量运行结果 |
| --- | --- | --- |
| 登录/会话检查/角色导航/退出 | `login.spec.ts`（13 tests） | 全部 passed |
| Customer 创建 → 列表/详情 → 关闭 | `ticket-creation`、`ticket-list`、`ticket-detail-lifecycle` | 全部 passed |
| staff 筛选/分页/详情/回复+备注 | `ticket-list*`、`ticket-detail-messages`、`ticket-detail-refresh-drafts`、`ticket-fields`、`ticket-assignment` | 全部 passed |
| 草稿跨 locale/轮询/刷新 | `locale-acceptance`、`ticket-detail-refresh-drafts` | 全部 passed |
| AI 分析/插入草稿 | `ticket-ai-analysis`、`ticket-detail-ai-insertion` | 全部 passed |
| Admin 知识编写/预览、Agent 阅读 | `knowledge-navigation`、`knowledge-publication-state`、`knowledge-categories`、`knowledge-publish-index`、`knowledge-rag-*` | 全量中 2 个登录失败，单独复跑 passed；其余 passed |
| 公开只读/写入阻止 | `login`（customer portal）、`support-overview`（read-only）、`ticket-creation`（read-only） | passed（`support-overview` 全量中 1 个失败，单独复跑 passed） |
| 请求反馈/重复点击锁 | `request-action-feedback`（4 tests） | 全量中 1 个超时 + 2 个未运行；单独复跑 4/4 passed |

没有运行 live AI/Embedding provider；使用确定性假 worker 与 `page.route` 构造状态，符合任务边界。

## 8. 检查命令与结果

最终修订 `e7ff80a`，Node v26.13.1 / pnpm 12.15.0：

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| lint | `corepack pnpm lint` | **通过**：0 error，15 个既有 warning（`noNonNullAssertion`×14、`useOptionalChain`×1；无新增 `noImportantStyles`） |
| typecheck | `corepack pnpm typecheck` | **通过**：7/7 tasks |
| test | `corepack pnpm test`（并用 `turbo run test --force` 复核数量） | **通过**：contracts 7 files/33；web 15 files/55；api 22 files/142 passed；**19 个集成测试文件按设计 skip**（未设 `TEST_DATABASE_URL`）。这不是隔离 PostgreSQL/Redis 集成套件的真跑结果。 |
| build | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` | **通过**：4/4 tasks |
| 全量 Playwright（一次） | `TEST_DATABASE_URL=… flock /tmp/opencode/web-style-system/e2e.lock -c 'corepack pnpm exec playwright test --config playwright.config.ts'` | **44 passed / 5 failed / 9 skipped / 2 did not run（14.3m）** |
| 失败项单独复跑 | `knowledge-navigation`、`knowledge-publication-state`、`request-action-feedback`、`support-overview --grep "Admin overview localizes"` | **全部通过** |
| `api-reference` 单独复跑 | `playwright test e2e/api-reference.spec.ts` | **确定性失败**（见下） |

全量套件的 9 个 skip 全是 opt-in 证据/primitives spec（`CAPTURE_EVIDENCE !== "1"`）；2 个 did not run 是 `request-action-feedback` 超时终止 worker 后同文件的后续测试。原始日志：`evidence/final/checks/full-playwright-suite.log.txt`、`repro-*.log.txt`。

失败分析（如实记录，未修改无关测试）：

1. `knowledge-navigation`、`knowledge-publication-state`：登录后仍停在 `/login`。单独复跑通过；全量运行中相邻 spec 连续登录触发 Better Auth **3 次/10s/IP** 限流。既有测试套件特性，不是迁移引入。
2. `request-action-feedback`：等待 “Try again” 按钮超时；单独复跑 4/4 通过。全量中的超时/worker 终止导致后续 2 个测试未运行，属同一 flaky 链。
3. `support-overview`：点击 `.desk-sidebar-scrim` 后 `aria-expanded` 仍为 true。单独复跑通过。既有 32px scrim + 200ms 抽屉过渡的点击竞态（迁移前 CSS 同样为 200ms；Ticket 03 明确保留 32px 真实渲染），不是本次样式漂移。
4. `api-reference`：Scalar 页面加载成功（侧栏可见），但落地页不再直接渲染 “Check the business API version” 标题。`apps/api` 与 lockfile **零改动**；`@scalar/hono-api-reference` 在运行时从**未固定版本的 CDN**（`https://cdn.jsdelivr.net/npm/@scalar/api-reference`）加载 UI，属外部资源漂移/既有测试问题。

## 9. 变更路径分类与业务漂移结论

| 类别 | 路径（摘要） | 判定 |
| --- | --- | --- |
| 样式 | `app/globals.css`（token/theme/base/spinner/shimmer）；删除 8 个旧 CSS | 纯样式 |
| 共享原语 | `components/ui/dialog.tsx`（新）、`tabs.tsx`（新）、`select.tsx`（field variant） | 组件契约；默认外观未改 |
| 组件标记 | 55 个 `apps/web/src` 文件：登录、外壳、breadcrumb、语言开关、列表、概览、创建、详情、时间线、composer、AI、知识编辑器 | className/markup/静态映射 |
| 静态 class 常量 | `ticket-button-classes.ts`、`ticket-card-classes.ts`、`composer-classes.ts` | 纯样式复用 |
| 测试/fixture | `apps/web/e2e/evidence/capture*.spec.ts`（最终采集中性化 locator + `EVIDENCE_OUT`）、`primitives.spec.ts`、`knowledge-publish-index.spec.ts` 的断言收窄、`app/e2e-fixtures/ui-primitives/**` | test-only，不含产品行为 |
| 文档/证据 | `.scratch/web-style-system/**` | 文档/证据 |
| API/contracts/DB/依赖 | **无**（`git diff -- apps/api packages pnpm-lock.yaml` 为空） | — |

**逐路径分类清单**：`evidence/final/changed-paths.tsv`（946 行，列为 `status / category / path`，由 `scripts/classify-changed-paths.sh` 从 `d554e88..e7ff80a` 生成）。分类计数：component-markup 41、shared-primitive 3、style-retained 1、style-removed 8、test-evidence-spec 6、test-fixture 2、evidence-script 1、docs 8、evidence 876。`other` 为 0。

业务漂移核查：diff 中没有任何 `useQuery`/`useMutation`/query key/cache invalidation/`authClient`/`fetch` 调用变化；`ticket-detail-permissions.ts`、请求/查询/Schema 文件未修改；Ticket 05 的 `ticket-detail-format.ts` 只改状态色映射，事件文案函数未变。唯一有意的交互变化是 Spec 明确允许的 Dialog/Tabs 标准焦点/键盘行为：焦点进入/陷阱/返回、方向键/roving tabIndex；Escape/backdrop/pending 锁、取消语义、草稿独立保留、AI 只替换 Public Reply 等契约均由测试与证据验证。

Ticket 07 自身改动：移除 Overview 三处无消费者的动态修饰类（像素 0 变化）；修复 evidence spec 对已删除原生 dialog 与 `keepMounted` 隐藏面板的定位；为 04/05/06 采集 spec 增加可选 `EVIDENCE_OUT`。无其他生产逻辑改动。

## 10. 既有缺陷、例外与残差（保留，不修复）

1. 根 `loading/error/not-found` 仅英文、无样式；`error.tsx` 原生 button（既有缺陷，§9.1/§12.7）。
2. 1024px 既有断点错位（侧栏 fixed 但网格仍 236px 列）；1025/1024/1023 证据锁定，未顺手修复。
3. 原生确认框固定在视口左上角（缺陷 9）；Dialog 原语按基线保留该定位。
4. 未分层 `button, input { font: inherit }` 使按钮/输入排版 utility 失效，需要 `!`/显式钉值（缺陷 10）；保留以冻结基线，属独立决策。
5. 6 对 composer AA 残差（§6）；未用容忍阈值接受，逐项列出并可直接用 `png-diff` 复核。**（2026-11-18：修复后复采仍为同样 6 对，另加 1 对 2 像素的搜索框图标 AA，见 §13.3。）**
6. 既有测试问题：`api-reference` 的外部 Scalar CDN 漂移、全量套件的登录限流/过渡竞态；未修改无关测试。
7. 明确控件例外：发布状态原生长按钮、可见性 radio、根边界 button/Link、Markdown 渲染器、`.ticket-*` 等无样式 hook、链接式按钮（§3）。
8. **（2026-11-18 补充）移动抽屉缺少焦点进入/陷阱/返回，Escape 不关闭**：与迁移前一致，不是本次引入；迁移明确不改抽屉行为，登记为既有可访问性缺陷（`audit.md` §16.9 #9）。

## 11. 风险与验证缺口

1. **用户要求的独立最终评审未进行**；本包只提供可复核材料。**（2026-11-18：实施阶段的双轴代码评审已完成并产出修复项，见 §13；这不等同于用户的独立最终评审。）**
2. 根边界截图依赖已删除的临时探针路由（baseline G6）；重建/复采需按 `baseline.md` §10 恢复探针。提交的最终构建不含探针。
3. hover/focus-visible 未逐控件截图（baseline G1）；键盘/焦点契约由 `primitives.spec.ts`（默认 skip，需 `CAPTURE_EVIDENCE=1`）与交互测试覆盖。
4. AI/状态瞬态主要在 1440 宽屏采集（G2/G5）；`ticket-05/` 已覆盖全部 AI/字段/分配/发送态，窄屏由正常路由矩阵与断点探针覆盖。
5. 全量 Playwright 不是绿色：4 个既有 flaky + 1 个外部 CDN 漂移。单独复跑证明前 4 个与迁移无关；第 5 个所在路径未被本迁移修改。若后续要求“全量绿”，应作为独立测试稳定性任务处理，而不是放宽本迁移断言。
6. 根测试的 19 个 API 集成文件未真跑（无 `TEST_DATABASE_URL`）；这与历史票据一致，不能声称完成了隔离数据库集成验证。
7. 字体/抗锯齿以本机 Chromium + WenQuanYi 回退为准；跨 OS 字形可能有差异。所有对比均在同一环境生成。
8. 采集时 manifest `revision` 为 `9edae79`（见 §1），最终实现提交为 `e7ff80a`；差异仅为本票尚未提交的工作树修复，最终证据与提交树一致（临时探针除外，已在 §4 说明）。

## 12. 给独立评审者的建议步骤

1. `git diff --stat d554e88..e7ff80a` 查看变更面；重点检查 `apps/web/src` 55 个文件与 `globals.css`。
2. 复跑四个根检查（`lint`/`typecheck`/`test`/`build`，build 带 `NEXT_PUBLIC_API_URL`）。
3. 按 `final/diff-summary.tsv` 抽样/全量复核像素对比；对 6 对残差用 `residual-deltas.txt` 与 `png-diff.mjs` 复核，不使用容忍阈值。
4. 在隔离服务上运行 `playwright test --config playwright.config.ts`；若遇登录限流，逐 spec 复跑并对照 `checks/` 日志，不要把未运行项记为通过。
5. 用 `evidence/final/manifest.md` 对照 `evidence/before/manifest.md` 检查每个 before 文件是否有最终对应图。
6. 检查 §10 的例外是否可接受，以及 §11 的缺口是否影响验收。

再次声明（交接时状态）：**用户要求的独立最终评审尚未发生**；Ticket 07 只负责迁移收口与证据交接。实施阶段的双轴代码评审与修复结果见 §13。

## 13. 最终评审修复（review fixes，2026-11-18）

实施阶段的双轴代码评审（Standards / Spec，按 `code-review` 技能运行）在 `e7ff80a` 之后提出 A–M 共 12 组修复项与本组保留决策。逐项处置与判定记录在 `audit.md` §17；本节给出修订标识、证据、检查与结论。**`evidence/before/` 未改动，旧证据与历史全部保留。用户要求的独立最终评审仍未进行。**

### 13.1 新修订

| 项 | 值 |
| --- | --- |
| 生产代码修复 | `60aa694`（`fix(web-style): keep the UA dialog scroll box`），父提交 `69f9166`（`fix(web-style): apply final review findings`） |
| 基线 | 仍是 `d554e88` / `evidence/before/` 的 152 张（未重基线化） |
| 迁移 diff（含修复） | `git diff d554e88..60aa694 -- apps/web` |
| 文档修订 | 本文、`audit.md` §16.4/§16.9/§17、Ticket 03 Completion comment 的后续 docs-only 提交 |

### 13.2 修复摘要（细节见 `audit.md` §17.1）

- **语义字面量（A1/A2/A3）**：列表卡阴影 → `shadow-3`（`--elevation-3` 计算值相同）；创建/列表/登录的 3px 强调焦点环 → `ring-ring/[0.11]`/`[0.12]`；登录 mask stop `#000` → `black`。`apps/web/src` 任意 hex 现为 **0**；剩余 18 个任意 `rgb()` 逐个列在 §3 与 `audit.md` §16.4。
- **注释准确性（B1/B2/B3）**：`Tabs` `segmented` 删除失效的 `text-base font-normal` 并改写排版说明；登录负 z 伪元素的错误说法改为描述实际 absolute 层；Dialog 的 `top-0 left-0` 改为准确说明“preflight 去掉 UA margin:auto，冻结基线实际在左上角，本组件刻意复现”。
- **原语清理（C/D）**：删除无消费者的 `DialogTrigger`/`DialogClose`。Dialog 的滚动盒**没有按评审原意删除**：冻结基线是模态原生 `<dialog>`，UA 提供 `overflow: auto; max-height: calc(100% - 38px)`；删除 `overflow-y-auto` 实测造成 close dialog 56 像素 AA 漂移。最终保留滚动盒，只把自创的 `2rem` 改为 UA 的 `38px`（`audit.md` §17.1 D 有测量与更正）。
- **知识编辑器（E）**：只移除 Preview 的 `keepMounted`，Edit 保持挂载；未保存正文仍由父级 `values.body` 保证，Edit↔Preview 复采 0。
- **类型与重复（F/G/H）**：composer 的 `as MessageMode` 改为运行时收窄；侧栏 className 抽出 base 后用 `cn` 追加 `is-open` + `translate-x-0!`；4 个单消费者 class 常量内联，多消费者常量保留。
- **测试与文档（I/J/K）**：移动抽屉的焦点缺陷登记为既有缺陷（不改行为）；Ticket 03 Completion comment 明确 `error.tsx` 原生 `<button>` 是边界页例外；`knowledge-publish-index.spec.ts` 的 `main article p` 收窄**保留并记录为既有测试缺陷**——`main article` 确实因 token 同时出现在 `h1` 与正文 `<p>` 触发 strict-mode 双匹配，而阅读页源码在 `d554e88..HEAD` 零改动。

### 13.3 复采证据与数字

`evidence/review-fixes/`（`README.md` 为完整索引）：

- 在 `60aa694` 的生产构建（`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410`）上重跑 `capture.spec.ts`，`flock` 串行，3.1 分钟，**144 张**；未启用临时探针，所以 8 张 `error__*`/`loading__*` 未重采（边界页本次零改动，`final/main` 继续有效）。
- 与 `evidence/before/` 逐张 `png-diff.mjs`（tolerance 0）：**137/144 逐像素相同**；**7 张 AA-only 残差** = 已记录的 6 张（ai-replace 24 px/Δ1、note-draft 79 px/Δ7、reply-draft 91 px/Δ7，各 zh-CN/en，数值与 §6 完全一致）+ **1 张新的 2 像素残差** `desk-tickets-empty__zh-CN__1440x1000__admin.png`（搜索框清除图标字形，Δ1/Δ5；3 次独立复跑彼此逐字节相同，出现在 11 % 强调环由单层 shadow 改为 ring 图层栈的同一聚焦输入框状态，属确定性 AA，无几何/颜色/文本变化）。未使用容忍阈值，未改 before。
- 受影响面 52 张（login、portal/desk 列表、知识编辑 new/edit/unsaved/preview、close dialog、AI replace dialog、reply/note 草稿、drawer）保存在 `evidence/review-fixes/`；其余重采文件只在 `diff-summary.tsv` 中记录（全部为 0）。
- 采集前若 demo 行被旧 E2E 改写过，必须先重建 demo 数据（seed 使用 `onConflictDoNothing`，不会覆盖旧行），否则工单号/更新时间会漂移；`evidence/review-fixes/README.md` 记录了重置 SQL 与本次工单号回归（SD-0160…SD-0166）。

### 13.4 检查

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| lint | `corepack pnpm lint` | **通过**：0 error，15 既有 warning（与 §8 相同，无新增） |
| typecheck | `corepack pnpm typecheck` | **通过**：7/7 tasks |
| test | `corepack pnpm test` | **通过**：6/6 tasks（contracts/web/api，19 个集成文件按设计 skip） |
| build | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` | **通过**：4/4 tasks |
| 聚焦浏览器旅程 | `flock … playwright test login locale-acceptance ticket-list ticket-detail-messages ticket-detail-refresh-drafts ticket-ai-analysis ticket-detail-ai-insertion knowledge-navigation knowledge-publish-index` | **30/30 passed（7.1 分钟）**（日志 `evidence/review-fixes/checks/focused-journeys.log.txt`） |
| `knowledge-publish-index` 原 locator | 同上，`main article` 版本 | **确定性失败**：strict mode 双匹配（h1 + p），证明收窄是既有测试缺陷修复而非迁移退化（日志 `checks/knowledge-publish-index-original-locator.log.txt`） |

### 13.5 保留决策（ACCEPT）

- **L1 `!` vs 未分层 reset**：现在把 `button, input { font: inherit }` 分层会激活全站休眠的 `text-*`/`font-*` utility，改变每个 Button/Input/Textarea/Select 的排版，必须逐路由重新钉值并重采全部证据；冻结期只允许外观不变。保留现状并记录为已知约束与残余重构风险（`audit.md` §17.2）。
- **L2 token 数量**：`:root` 119 条声明、`@theme inline` 117 条映射；96 个 token 只被引用一次，每个对应一个迁移前计算值；未引入 token 平台/第二主题。单引用 token 保留是为了避免把语义色重新写死在 JSX（`audit.md` §17.2）。
- **L3 采集 spec 脚手架重复**：`capture.spec.ts` 与 `capture-ticket-04/05/06` 各复制约 180 行同类 helper；抽取可行但会同时改动 4 条已验证的采集线并要求全量重采。接受为 test-only 工具重复，后续新增采集线前先抽 helper（`audit.md` §17.2）。
- **D 的部分更正**：保留 Dialog 滚动盒（UA 基线行为），只修正 max-height 数值；理由与像素测量见 `audit.md` §17.1。

### 13.6 剩余缺口

修复后仍存在的缺口：hover/focus 仅在用户反馈与第二轮终审涉及的语言切换、状态标签、下拉框、登录控件、知识库搜索框上补了脚本/断言，其余控件未逐控件截图（§11 G1 其余部分保留）；根边界探针依赖临时路由；全量套件既有 flaky（登录限流、Scalar CDN）；API 集成套件本轮未重跑；字体/AA 依赖环境；移动抽屉焦点缺陷为既有、未修；`evidence/final-addendum` 的详情 1025 与登录 620(zh) 为 AA 残差；知识库深色偏好差异为明示确认的浅色专用修正。

### 13.7 用户验收后的交互态修复（2026-11-18）

Ticket 07 交接后，用户按页面验收指出下拉框 focus 边框、状态标签 hover/点击、语言切换选中项 hover 的外观问题。详见 `audit.md` §18 与 `evidence/interaction-fix/`。

- **真实回归 2 类**：① 共享 `Select` 的 `field` variant 缺少 `focus:outline-none!`，未分层 `button:focus-visible` 在键盘 focus 时多画一圈 2px outline；② `aria-pressed:` 选中样式被后生成的 `hover:` 覆盖，导致已选中状态标签与语言按钮 hover 时变浅、白字不可见。
- **已修复**：`select.tsx`（field variant）、`ticket-status-filters.tsx`、`language-switch.tsx`；修复后 7 组交互态裁剪图与 `d554e88` 基线逐像素一致（`differingPixels = 0`）。
- **新增守卫**：`apps/web/e2e/ticket-select-focus-state.spec.ts`（计算样式断言，生产构建 + 隔离测试库），防止同一优先级陷阱复发。
- **非代码问题**：用户本轮同时看到的“品牌面板消失 / hover 大面积失效”来自旧 `.next` dev 缓存；清缓存即恢复，不影响生产构建与证据。
- 该修复补充了 §11 G1“hover/focus 未逐控件截图”中本次涉及的控件；其余控件的 hover/focus 仍未逐一截图，缺口保持可见。


### 13.8 第二轮终审（暂缓验收）修复

终审在 `d554e88..ab5597e` 上提出 6 项（Standards 3、Spec 3），逐项处置记录在 `audit.md` §19：

- **证据保护**：`apps/web/e2e/evidence/output-dir.ts` 强制 `EVIDENCE_OUT`（默认目标是 `before` 时）、拒绝写入 `evidence/before/`（除非显式 `CONFIRM_BEFORE_OVERWRITE=1`），并禁止写出证据根；全部采集 spec 统一使用。冻结 152 张 SHA-256 未变。
- **语义 token**：登录品牌图标容器、侧栏选中底、Dialog 阴影迁入 `--brand-panel-tile(-line)`、`--sidebar-active`、`--elevation-dialog`/`shadow-dialog`，计算值与迁移前字面量一致。
- **像素工具**：`png-diff.mjs` 同时输出精确差异、超阈值差异与最大通道差；tolerance 255 下仍报告 79 px/Δ7。
- **深色偏好**：保留全局 `@custom-variant dark`，并明示确认这是浅色专用产品的修正：浅色模式 0 差异；深色系统下知识库搜索框由 `dark:bg-input/30` 的半透明变为透明，与全站其余控件一致。若需深色系统旧表现应另立主题任务。
- **证据覆盖**：新增 `evidence/final-addendum/` 17 对 production 截图，补齐登录 620px、退出登录提交中、详情断点与知识库浅/深色；`before`/`after` 同环境、同数据、同序列。非零项仅为 AA（登录 620 9 px/Δ1、详情 1025 256 px/Δ2）与有意的深色偏好差异。
- **登录回归**：选中演示账号 hover 恢复灰底灰边（`hover:…!` 复现旧 `:hover:not(:disabled)` 特异性），演示账号/提交/密码按钮恢复 `cursor: pointer`；补采登录页 0 差异，回归测试覆盖光标与 hover。
- 复跑：`lint` 0 error/15 既有 warning；`typecheck`；`test`；`build`（`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410`）；`ticket-select-focus-state.spec.ts` 生产构建下通过。

验收状态：本文件不声称暂缓结论已撤销；最终接受仍取决于用户复核。


### 13.9 第三轮终审修复

第三轮复核保留暂缓，提出 3 项（Standards 2、Spec 1）。处置见 `audit.md` §20：

- **符号链接写保护**：`output-dir.ts` 现在对真实路径做校验，并在创建目录后再次校验；指向 `before/`、根外目录以及“链接目录 + 子路径”的输入均被拒绝。冻结 152 张 SHA-256 未变。
- **像素工具口径**：`bbox` 仅描述超阈值像素，新增 `exactBbox`；tolerance 255 下仍输出 79 px、Δ7 与精确 bbox。
- **补采可复现**：新增并提交 `apps/web/e2e/evidence/capture-addendum.spec.ts` + `addendum.config.ts`；`evidence/final-addendum/README.md` 现在包含从零复现两个版本的完整命令（服务、迁移、seed、API、两次构建/启动、两次采集、逐对比对），旧 `review-fixes` 示例已改为证据根内的路径。用提交的 spec 复采得到 16/17 逐像素一致，剩余为 1–2 px/Δ1 的 AA 抖动。

验收状态：本文件仍不声称暂缓结论已撤销；需由用户复核上述三项后决定。


### 13.10 第四轮终审修复（交接命令）

第四轮复核保留暂缓，提出 2 项（Standards 1、Spec 1），处置见 `audit.md` §21：

- **复跑不覆盖存档**：`final-addendum/README.md` 改为每次复跑创建 `final-addendum/rerun-<timestamp>/{before,after}` 独立目录，只比较该批次；存档的 34 张 PNG 与两份测量文件不再被命令写入。
- **干净检出可复现**：补齐依赖安装、`contracts`/`db` 构建、全新隔离库（`test:services:down/up`）、迁移、`tsx src/demo/seed-cli.ts`、隔离 API/Redis 与显式 secret；采集脚本改为按稳定主题（`recovery-email`）定位固定工单，支持 `ADDENDUM_TICKET_ID`/`ADDENDUM_TICKET_SUBJECT`，并延长测试超时。
- **独立复核单独记录**：`evidence/final-addendum/RERUNS.md` 保存终审两版重采结果（14/17 一致；登录 620 9 px/Δ1、详情 1025 42 px/Δ4），与存档的单侧复采表分开。
- 验证：使用更新后的 spec 重采，与存档 `after/` 15/17 逐像素一致，其余为既有 AA（登录 1440 9 px、详情 1025 156 px）；复采目录未入库。

验收状态：仍由用户复核后决定；本文件不声称暂缓已撤销。


### 13.11 第五轮终审修复（交接命令）

第五轮保留暂缓，提出 2 项（Standards 1、Spec 1），处置见 `audit.md` §22：

- **采集脚本写保护补全**：`capture-addendum.spec.ts` 不再有默认输出目录，`EVIDENCE_OUT` 必填；守卫拒绝存档的 `final-addendum/before`、`final-addendum/after`（含符号链接），注释示例改为 `final-addendum/rerun-<timestamp>/…`。
- **交接命令可直接执行**：README 改为同一终端的完整流程——Node 生成合法本地密钥、`RUN` 显式导出、API/两版 Web 后台启动并轮询、两次采集到同一 `$RUN`、只比较该批次、清理；`bash -n` 通过。
- **独立复核记录**：`RERUNS.md` 追加第四轮结果（14/17；其余 3 对与上轮不同批次的结论一致）。

验收状态：仍由用户复核后决定；本文件不声称暂缓已撤销。


### 13.12 第六轮终审修复（版本切换与原子输出）

第六轮保留暂缓，提出 2 项（Spec 1、Standards 1），处置见 `audit.md` §23：

- **版本切换竞态**：README 直接 `exec node …/start-server.mjs`，`$!` 就是监听进程；`start_web` 校验端口归属 PID，`stop_web` 等待进程退出并确认端口释放，失败即中止。实测停止后 `3401` 连接被拒绝，再启动由新 PID 占有，不再出现旧版 200 + 新版 EADDRINUSE。
- **原子输出目录**：addendum 采集使用 `{ fresh: true }` 独占创建批次目录；已存在目录（包括含文件符号链接的目录）直接拒绝，关闭沿链接写回存档的路径。
- README 同步说明 `ss` 依赖与“目录必须不存在”。

验收状态：仍由用户复核后决定；本文件不声称暂缓已撤销。


### 13.13 第七轮终审修复（采集脚本启动）

- **模块顶层副作用**：`resolveEvidenceOut(..., { fresh: true })` 已移入 `test(...)` 回调，并移除回调内重复的 `mkdirSync`。Playwright 发现阶段与 worker 各加载一次模块时不再因“目录已存在”失败；存档与文件符号链接保护不变。
- **验证**：专用 config + 全新路径执行成功（18 个文件），与存档 `after/` 对比登录 9 px/Δ1（既有 AA）、详情 1024 为 0；测试目录已删除。
- **附带**：locale Cookie 域改为从 `ADDENDUM_ORIGIN` 推导，`127.0.0.1` 来源也可复跑。
- 该失败不影响已归档的两版对照；冻结与存档证据未改动。

验收状态：仍由用户复核后决定。
