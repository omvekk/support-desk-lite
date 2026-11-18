# Web 迁移前基线（Ticket 01）

本文件冻结 Web Style System 迁移前的**当前生产界面**。截图和交互结果来自真实 Next.js 生产构建，不是 HTML 原型，也不是手工重绘。迁移后的 Ticket 07 只能以本文件及 `evidence/before/` 为对比基线，不得删除或重新基线化。

## 1. 源码身份与工作树

| 项 | 值 |
| --- | --- |
| 源提交 | `d554e8802254655506fa82b4b6c7a02ee4402a57`（`docs: specify web style audit and migration tickets`） |
| 父分支 | `style/web-style-system-integration` |
| 本票分支 | `style/01-audit-baseline`（从上述提交创建） |
| 工作树 | 采集时生产源码零修改；新增的只有本票未提交的 `apps/web/e2e/evidence/capture.spec.ts` 与两个临时边界探针路由 |
| 临时补丁身份 | `apps/web/src/app/capture-probe-baseline/error/page.tsx`、`.../slow/page.tsx`，仅用于渲染根 `error.tsx`/`loading.tsx`；采集后删除，不进提交 |
| 数据/构建身份 | 同一提交的生产 standalone 构建；`apps/web/.next/BUILD_ID` 随构建生成，非固定值 |
| 采集时 HEAD | `d554e88…`（manifest 的 `revision` 字段） |

`apps/web/e2e/evidence/capture.spec.ts` 默认被 `test.skip(process.env.CAPTURE_EVIDENCE !== "1")` 跳过，正常 `test:e2e` 不受影响。

## 2. 运行环境与构建模式

| 项 | 值 |
| --- | --- |
| Node / pnpm | Node v26.13.1；`corepack pnpm` 12.15.0 |
| Next.js / React | 16.4.6 / 19.3.0；`next-intl` 4.14.9 |
| CSS | Tailwind CSS v4（`@import "tailwindcss"` + `@tailwindcss/turbopack`），无 `tailwind.config.*`/`postcss.config.*` |
| 构建命令 | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` |
| 部署模式 | Next.js production standalone；`apps/web/scripts/start-server.mjs` 启动；`TZ=UTC` |
| Web / API | `http://127.0.0.1:3410` / `http://127.0.0.1:4410` |
| API 模式 | `NODE_ENV=production`，隔离测试 PostgreSQL `127.0.0.1:55432/support_desk_test`，Redis `127.0.0.1:56379/0`，`BETTER_AUTH_URL=http://127.0.0.1:4410`，`WEB_ORIGIN=http://127.0.0.1:3410` |
| 关键构建陷阱 | `NEXT_PUBLIC_API_URL` 在构建期内联；已确认生产 chunk 内是 `127.0.0.1:4410`，`localhost:4000` 出现 0 次 |
| 浏览器 | Playwright 1.64.1 自带 Chromium：Google Chrome for Testing **158.0.8127.18**（headless） |
| 字体 | Geist / Geist Mono 由 `next/font/google` 打包；CJK 回退在本机为 **WenQuanYi Zen Hei**（无 PingFang/Noto Sans CJK）。跨 OS 截图的字形可能有差异，布局以本基线为准 |
| 动画稳定化 | context `reducedMotion: "reduce"` + 截图 `animations: "disabled"`、`caret: "hide"`；服务端 `TZ=UTC` + context `timezoneId=UTC` |

构建自检：

```sh
grep -rl "127.0.0.1:4410" apps/web/.next/static/chunks | head -1   # 有输出
grep -rl "localhost:4000" apps/web/.next/static/chunks | wc -l      # 0
```

## 3. 可复现的虚构数据

Playwright `globalSetup` 每次先 purge demo 工单、seed demo 数据、重置知识索引与 AI 展示字段、清 BullMQ 队列，并启动确定性假 AI Worker。所有内容为虚构演示数据。

### 3.1 身份（密码均为 `support-demo`）

| 角色 | 姓名 | email | userId | 登录后默认页 |
| --- | --- | --- | --- | --- |
| Admin | 苏芮 | `su.rui@supportdesk.example` | `demo-admin` | `/desk/overview` |
| Agent | 陈牧 | `chen.mu@supportdesk.example` | `demo-agent-chen` | `/desk/overview` |
| Agent | 许知远 | `xu.zhiyuan@supportdesk.example` | `demo-agent-xu` | `/desk/overview` |
| Customer | 林知夏 | `lin.zhixia@northwind.example` | `demo-customer-lin` | `/portal/tickets` |
| 隔离 Customer | 周予安 | `isolation.customer@northwind.example`（不在登录页展示） | `demo-customer-isolation` | 仅测试隔离；本票未登录 |

本票实际登录并截图的角色：Guest（未登录）、Customer 林知夏、Agent 陈牧、Admin 苏芮。每个角色只登录一次，`storageState` 持久化到仓库外的 `/tmp/opencode/web-style-system/state/*.json`（含会话 cookie，不提交）。

### 3.2 工单（固定 UUID；时间固定 2026-10-20～26 UTC）

| key | id | 客户 | 负责人 | 状态 | 分类/优先级 | subject |
| --- | --- | --- | --- | --- | --- | --- |
| `invitation-delivery` | `a54b1cfd-89c5-4cf1-aa98-821e4456f046` | 林知夏 | 陈牧 | open | account/low | 成员邀请邮件一直进入垃圾箱 |
| `csv-encoding` | `40b4612e-1423-4c02-8b87-39ffcb070a02` | 林知夏 | 陈牧 | in_progress | usage/medium | CSV 导出后中文列名显示乱码（公开回复+内部备注+AI 建议） |
| `webhook-duplicates` | `ab664e3a-e02a-45a0-9444-7a712e3ee1de` | 林知夏 | 许知远 | waiting_customer | technical/high | 测试环境偶尔收到重复的 webhook |
| `invoice-address` | `3343bad1-6cf1-46d9-88f1-91791da980dc` | 林知夏 | 许知远 | resolved | billing/medium | 如何更新下个月账单上的公司地址？ |
| `report-copy` | `d404a184-5cb8-4a17-ae6a-6bf50c10934a` | 林知夏 | 陈牧 | closed | feature/low | 可以把旧项目的报表复制到新项目吗？ |
| `workspace-export` | `bd48872d-46c1-4c98-bea4-257bbfd69af5` | 林知夏 | 未分配 | open | other/high | 导出的活动文件没有包含最后一列（AI：insufficient_knowledge） |
| `recovery-email` | `f31a0c22-1be1-4938-afad-8e257aa6ff47` | 周予安 | 未分配 | in_progress | account/high | 旧邮箱无法收到登录验证码（AI：failed/provider_unavailable） |

### 3.3 知识文章（固定 UUID）

| key | id | 状态/可见性/索引 | 标题 |
| --- | --- | --- | --- |
| `csv-utf8-export` | `42504db7-397b-48ca-9b53-a639eb48c2e0` | published/public/available | CSV 导出与 Excel 中文列名 |
| `webhook-retries` | `40886cc0-187f-4dea-8154-e6c5ec9df6c1` | published/public/available | Webhook 重试策略 |
| `billing-address` | `200a1a6e-97bd-4ce6-ad5e-ccaf4e99c065` | published/public/available | 更新账单公司地址 |
| `invitation-deliverability` | `8f5730a1-eaf4-4ccb-b2e9-feea21792bf2` | published/public/index **failed** | 成员邀请邮件送达 |
| `internal-escalation-handoff` | `84a8c041-595e-4872-bca3-e0786c318b8f` | published/internal/n-a | 内部升级交接要点 |
| `workspace-export-wip` | `26e361e2-e1b1-493c-bbfa-00f89fbb0864` | draft/public/n-a | 活动导出列缺失（草稿） |
| `legacy-report-migration` | `c9fd188a-0544-489c-9693-4b1a011cfdfb` | archived/public/n-a | 复制旧项目报表设置 |
| `public-reindex-pending` | `81f203ad-471a-4268-9386-c3efca11cd18` | published/public/index **pending** | 恢复邮箱与验证码 |

分类：`accounts` 演示·账户与邀请、`reporting` 演示·报表与导出、`integrations` 演示·集成与 Webhook、`billing` 演示·账单资料。

## 4. 视口、语言与角色

| 维度 | 取值 | 说明 |
| --- | --- | --- |
| 桌面 | 1440×1000 | E2E 既有标准；视口截图，非 fullPage |
| 窄屏 | 390×844 | iPhone 12/13 逻辑尺寸；视口截图 |
| 断点探针 | 1081/1080、1025/1024/1023、921/920、821/820、621/620、1241/1240、1121/1120 | zh-CN，高 1000；见 §6 |
| 语言 | `zh-CN`、`en` | cookie `support-desk-locale`；URL 不变；`<html lang>` 同步 |
| 角色 | guest、customer（林知夏）、agent（陈牧）、admin（苏芮） | 每个角色只登录一次 |
| 时区 | UTC | 固定演示时间 |

语言机制：`apps/web/src/i18n/request.ts` 读取 cookie → `Accept-Language` → 默认 `en`；截图通过 cookie 精确指定，未使用查询参数。

## 5. 覆盖矩阵

图例：`✓` = 已截图（数量）；`N/A` 后附原因；`reuse` = 复用其他切片证据并说明。

### 5.1 路由 × 角色

| 路由面 | Guest | Customer | Agent | Admin |
| --- | --- | --- | --- | --- |
| `/`、`/app` | ✓ (8) 均落到 `/login` | N/A：服务端 `redirect("/login")`；登录后的会话跳转由 `/login` 的共享检查处理，未单独截 customer | 同 customer | ✓：在 `/login` 捕获 existing-session 检查 + 跳转证据，覆盖同一代码路径 |
| `/login`（未登录） | ✓ (4) | N/A：已登录客户被 LoginForm 会话检查跳往 `/portal/tickets`；未单独截 customer，机制与 admin 相同 | N/A：同上，跳 `/desk/overview` | ✓ (4) + existing-session (4) |
| `/portal/tickets` | N/A：重定向到 `/login` | ✓ (4) | N/A：`AuthenticatedWorkspace kind="customer"` 将 staff 重定向到 desk 默认页；API 同样拒绝 | N/A：同 agent |
| `/portal/tickets/new` | N/A：重定向到 `/login` | ✓ (4) + read-only (2) | N/A：staff 被门户壳重定向 | N/A：同上 |
| `/portal/tickets/[id]` open | N/A：重定向到 `/login` | ✓ (4) | N/A：staff 被门户壳重定向 | N/A：同上 |
| `/portal/tickets/[id]` closed | N/A：重定向到 `/login` | ✓ (4) | N/A：同上 | N/A：同上 |
| `/portal/tickets/[id]` resolved + close dialog | N/A：重定向到 `/login` | ✓ (2) | N/A：同上 | N/A：同上 |
| `/desk/tickets` | N/A：重定向到 `/login` | N/A：Support 壳将 customer 重定向到 `/portal/tickets`；API 拒绝 desk 范围 | ✓ (4) | ✓ (4) + 列表状态 (4) |
| `/desk/tickets/[id]` open | N/A：重定向到 `/login` | N/A：Support 壳/API 拒绝 | ✓ (4) + 草稿 (2) + AI dialog (2) + error (2) | ✓ (4) |
| `/desk/tickets/[id]` closed | N/A：重定向到 `/login` | N/A：同上 | ✓ (4) | N/A：closed 只读布局与 Agent 相同；Admin 专属控件只在 open 状态出现，已由 open 切片覆盖 |
| `/desk/overview` | N/A：重定向到 `/login` | N/A：Support 壳重定向到 portal | ✓ (4) | ✓ (4) + loading/error/retried (3) |
| `/desk/knowledge/articles` | N/A：重定向到 `/login` | N/A：support 壳 + 组件双重拒绝 | ✓ (4) | ✓ (4) + filter/loading/error/empty (6) |
| `/desk/knowledge/articles/[id]` | N/A：重定向到 `/login` | N/A：同上 | ✓ (4) | ✓ (4) + long breadcrumb (2) |
| `/desk/knowledge/articles/new` | N/A：重定向到 `/login` | N/A：同上 | N/A：Admin-only；Agent 访问由组件渲染 on-page forbidden，本票在 categories 捕获同一 guard 的 forbidden 形态（未逐页重复） | ✓ (4) |
| `/desk/knowledge/articles/[id]/edit` | N/A：重定向到 `/login` | N/A：同上 | N/A：Admin-only；同 categories forbidden 证据 | ✓ (4) + unsaved/preview (4) |
| `/desk/knowledge/categories` | N/A：重定向到 `/login` | N/A：同上 | ✓ forbidden (4) | ✓ (4) |
| 根 `loading/error/not-found` | ✓ (12) | N/A：边界不按角色渲染，Guest 证据即可 | N/A：同 customer | N/A：同 customer |
| `/e2e-fixtures/locale-drafts` | N/A：Spec 明确排除迁移；运行时 `E2E_ENABLE_FIXTURES` 才可访问 | N/A | N/A | N/A |

### 5.2 状态/切片 × 语言 × 视口

| 切片 | zh 1440 | zh 390 | en 1440 | en 390 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 登录、根重定向、existing-session | ✓ | ✓ | ✓ | ✓ | 全矩阵 |
| Customer 列表/创建/open/closed detail | ✓ | ✓ | ✓ | ✓ | 全矩阵 |
| Desk 列表 Agent/Admin、Overview Agent/Admin | ✓ | ✓ | ✓ | ✓ | 全矩阵 |
| Desk detail Agent open/closed、Admin open | ✓ | ✓ | ✓ | ✓ | 全矩阵 |
| Knowledge list/read/categories Admin；list/read Agent；categories forbidden Agent | ✓ | ✓ | ✓ | ✓ | 全矩阵 |
| Knowledge new/edit（Admin） | ✓ | ✓ | ✓ | ✓ | 全矩阵 |
| 阅读长标题面包屑 | ✓ | N/A：长标题截断由共享 topbar 控制，1024/390 的 shell 行为已在全矩阵路由覆盖；本探针只做 1440 的标题长度压力 | ✓ | N/A：同 zh 390 | 见 gap G4 |
| 列表/概览/知识列表 loading/empty/error/retried | ✓ | N/A：状态组件与断点无关，宽屏先证明状态本身；窄屏正常路由已覆盖布局 | N/A：错误/加载文案与布局不依赖语言；正常路由已覆盖 en | N/A：同 zh 390 | 见 gap G5 |
| 详情 error/retried、草稿 tab、AI dialog、close dialog、read-only、draft 筛选、编辑未保存/预览 | ✓ | N/A：弹层/草稿/筛选状态在宽屏证明；390 的正常路由已覆盖窄屏布局 | 部分：草稿/AI/close/未保存/预览/read-only 有 en；列表状态无 | N/A：同 zh 390 | 见 gap G5 |
| 移动抽屉 | N/A：抽屉只在窄屏出现 | ✓ | N/A：同 zh | ✓ | — |
| 断点探针 | ✓ | N/A：探针本身就是不同宽度，固定高 1000 | N/A：断点是布局行为，与语言无关；路由已有 en 全矩阵 | N/A：同 zh | 见 §6 |

## 6. 断点探针结果（实测）

| 断点 | 截图对 | 结果 |
| --- | --- | --- |
| 1080 | `login-breakpoint__zh-CN__1081x1000__guest.png` / `1080x1000` | 1081 双列（品牌面板可见）；1080 单列、品牌面板隐藏 |
| 1024 | `desk-overview-breakpoint__zh-CN__1025x1000` / `1024x1000` / `1023x1000` | 1025 侧栏为网格列；**1024 出现既有断点错位**：CSS `@media (max-width:1024px)` 把侧栏改为 fixed，但 Tailwind `max-[1024px]:grid-cols-1` 在 1024 不生效，网格仍为 `236px 773px`，主内容被挤进 236px 第一列（`main` 实测 width 236px）；1023 恢复单列全宽 |
| 1120 | `desk-ticket-detail-breakpoint-1120__zh-CN__1121x1000` / `1120x1000` | 1121 主列+右栏；1120 右栏移到下方单列 |
| 1240 | `desk-ticket-detail-breakpoint-1240__zh-CN__1241x1000` / `1240x1000` | 1241 右栏 368px；1240 右栏 340px |
| 820 | `portal-tickets-breakpoint__zh-CN__821x1000` / `820x1000` | 821 显示 Portal 导航链接/用户名；820 隐藏 |
| 620 | `desk-tickets-breakpoint__zh-CN__621x1000` / `620x1000` | 621 工具栏单行；620 紧凑重排 |
| 920 | `knowledge-editor-breakpoint__zh-CN__921x1000` / `920x1000` | 921 编辑主列+300px 辅助列；920 单列 |

1024 缺陷的复现（本次实测，非推测）：

```text
viewport 1024: .grid computed gridTemplateColumns = "236px 773px"
               .desk-sidebar position = fixed, transform = translateX(-102%)
               .support-overview-main width = 236
viewport 1023: grid stays single column; content full width
```

根因是 Tailwind v4 `max-[1024px]` 生成 **exclusive**（`width < 1024px`）媒体查询，而手写 CSS 的 `max-width: 1024px` 是 **inclusive**。该缺陷属于既有实现，本票未修复；Ticket 03/07 必须决定是保留现状还是在迁移中明确修正（修正须单独记录）。

## 7. 交互结果

以下均为真实浏览器操作结果；状态截图见 §9。

| 场景 | 结果 |
| --- | --- |
| 未登录访问 `/`、`/app` | 最终 URL `/login`，渲染登录页 |
| 已登录 Admin 访问 `/login` | 先显示 `login-session-status`（“正在检查登录状态…”/“Checking your session…”），随后 `window.location.replace` 到 `/desk/overview`；期间不显示可交互表单 |
| 登录 | 演示账号卡片只填邮箱/密码；提交后进入 Admin `/desk/overview`、Customer `/portal/tickets`；无二次点击 |
| 语言切换 | 所有路由以 `support-desk-locale` cookie 渲染；`<html lang>` 与可见文案同步；URL 不变 |
| 移动抽屉（390，Admin） | 点击 `.desk-menu-button` 后 `.desk-sidebar.is-open` 可见，scrim 可见；截图成功 |
| Desk 列表加载 | 延迟 `/api/v1/tickets` 后显示 `.ticket-list-spinner` 与“正在加载工单…”；截图 |
| Desk 列表空筛选 | 搜索不存在值后显示 h2“没有符合这些筛选条件的工单”；搜索值保留 |
| Desk 列表错误/重试 | `/api/v1/tickets` 503 后显示 `role="alert"` 错误与“重试”；解除 mock 后点击重试恢复表格，并截图 `desk-tickets-retried` |
| 详情初始错误/重试 | 详情 GET 503 后显示 `ticket-error-card`（“无法加载这张工单，请稍后重试。”）与“重试”；点击后恢复详情 |
| 公开回复/内部备注 tab | 两个 tab 各自保留未发送草稿；切回公开回复后 textarea 值仍为原草稿（截图并断言） |
| AI 建议替换 | 已有公开回复草稿时点击“填入回复”，原生 `<dialog>` 打开“替换当前公开回复草稿？”；取消不清空草稿 |
| 客户关闭工单对话框 | resolved 工单出现“确认已解决”，点击打开原生 `<dialog>`；Escape 在 pending 时被阻止（代码审阅；pending 未截图） |
| 知识发布状态过滤 | 默认 Published，3 个 `aria-pressed` 按钮，Reset 禁用；切 Draft 后 Draft pressed、Reset 可用；截图 |
| 知识编辑未保存/预览 | 修改正文后显示“有未保存的更改”；切 Preview 后本地渲染同一内容；未保存、未发布 |
| 长标题面包屑 | 通过 article-detail 响应注入 120 字符标题，顶部面包屑单行省略且顶部操作仍在；截图 |
| 只读模式 | `/api/v1/me` 返回 `businessWritesAllowed=false` 后，`/portal/tickets/new` 显示只读 banner，`fieldset`/提交按钮 disabled；登录/读取仍可用 |
| Knowledge list 错误/重试 | 503 后显示“知识库暂时无法加载”和重试；恢复后列表返回 |
| Overview 错误/重试 | 500 后显示错误文案与重试；恢复后计数/面板返回 |
| 根 `loading.tsx` | 临时慢路由挂起时显示无样式英文 `Loading…`；截图 |
| 根 `error.tsx` | 临时抛错路由显示英文 `Something went wrong` + `Try again`；截图 |
| 根 `not-found.tsx` | 未匹配 URL 显示英文 `Page not found` + `Return home`；截图 |
| Logout pending | 未截图；可通过延迟 sign-out 请求观察，但不属于本票必拍项（见 G3） |

## 8. 既有缺陷与原型/当前差异

### 8.1 既有缺陷（不在本票修复）

1. **1024px 断点错位**：见 §6；1024 宽度下工作台主内容被挤进 236px 列，1023/1025 正常。
2. 根 `loading.tsx`、`error.tsx`、`not-found.tsx` 仅英文、无任何样式；`error.tsx` 使用无 className 的原生 `<button>`。
3. `--error`（`authenticated-workspace.css:96`）与 `--danger`（`ticket-workflows.css:620`）未在 `globals.css` 定义，实际走 fallback。
4. `authenticated-workspace.tsx:286,295` 的 `!ml-0 !h-[30px] !pl-2.5 !text-[13px]` 是 Tailwind v3 前缀语法，在 v4 下不生成 utility。
5. `app/starter.css` 无任何消费者。
6. 三份自定义 `sr-only`；`login-secondary`、`login-session__identity`、`login-demo-accounts__empty` 死规则；`ticket-detail-portal`、`ticket-list-cell-id` 在 CSS 中无对应规则。
7. 两个原生 `<dialog>` 由 Tailwind preflight 的 `margin:0` 影响，实际渲染在**视口左上角**而非居中（见 close/AI dialog 截图）；同时无标准 focus trap/return。
8. 两组手写 tablist 无方向键/roving tabindex；`aria-selected` 依赖 Button 属性。
9. 多个 `!` 强制覆盖 primitive 尺寸，说明 Button/Input/Select 现有尺寸与页面需求不一致。
10. 根错误边界无返回路径/重试说明；详情错误页顶部面包屑只显示“工单 /”（无标题）。
11. 只读模式下新工单表单仍完整显示字段（disabled），仅顶部 banner 说明；这是现有产品行为，不在本票改变。

### 8.2 当前实现 vs HTML 原型（只记录，不回退）

1. **语言机制**：原型用 `?lang=` + localStorage；生产用 cookie + `Accept-Language`，URL 无 locale 前缀。
2. **登录**：原型只模拟未登录提交与 700ms 延迟，staff 跳到 desk list；生产有真实 Better Auth 会话检查、错误、跳转确认（`/desk/overview`）。
3. **Overview**：没有批准的独立 HTML；生产概览布局是本次基线，不用原型 desk 页面重建。
4. **知识列表筛选**：原型只有分类标签按钮；生产增加分类 Select、Admin 三个发布状态按钮与常驻 Reset（Ticket 12/13 的增量）。
5. **知识面包屑**：原型是简单 breadcrumb；生产是可点击层级、`aria-current` 和长标题截断（Ticket 14 的增量）。
6. **分类行**：原型是外层卡片包裹；生产每行独立卡片行（Ticket 14）。
7. **AI 面板**：原型用互斥的模拟面板；生产同时呈现基础分析结果与知识回复状态（处理中/就绪/知识不足/技术失败）。
8. **只读**：原型用 `?mode=readonly`；生产由服务端 `BUSINESS_READ_ONLY` 与 `/api/v1/me` 能力决定。
9. **根边界**：原型无 loading/error/404 生产边界；生产保留英文极简页。
10. **表格列宽/断点**：`ticket-list.css` 的 zh `946px` / en `1093px` 与 1240/1120/1080/1024/820/620 是生产基线，不是原型值。
11. **Dialog 形态**：原型 `.dialog` 有独立 body/actions 分区与图标；生产 `.ticket-confirm-dialog` 是单块 padding 布局，且当前位置偏左上。

## 9. 证据索引

- 目录：`.scratch/web-style-system/evidence/before/`
- 索引：`manifest.md`（人读表格）、`manifest.json`（机器读：文件名、route、locale、viewport、role、state、bytes、SHA-256、revision）
- 数量/体积：**152 张 PNG，13.14 MiB**；全部文件存在且非空。小于 5KB 的只有两张 390px 的 `loading` 边界图（4,142 B），已人工打开确认可见 `Loading…` 文本，非空白。
- 命名：`<route-slug>__<locale>__<width>x<height>__<role>.png`，例如 `desk-ticket-detail-open__zh-CN__1440x1000__agent.png`。

| 切片 | 文件前缀/示例 | 张数 |
| --- | --- | ---: |
| 登录/根重定向/会话检查 | `login__*`、`root__*`、`app__*`、`login-session-check__*` | 16 |
| Customer 列表/创建/详情 | `portal-tickets__*`、`portal-ticket-new__*`、`portal-ticket-detail-open__*`、`portal-ticket-detail-closed__*` | 16 |
| Customer dialog/read-only | `portal-ticket-detail-close-dialog__*`、`portal-ticket-new-readonly__*` | 4 |
| Desk 列表 | `desk-tickets__*`、`desk-tickets-loading/empty/error/retried__*` | 12 |
| Desk 详情 | `desk-ticket-detail-open/closed__*`、`desk-ticket-detail-error/retried__*`、`...reply-draft/note-draft__*`、`...ai-replace-dialog__*` | 20 |
| Overview | `desk-overview__*`、`desk-overview-loading/error/retried__*` | 11 |
| Knowledge 列表 | `knowledge-articles__*`、`knowledge-articles-draft-filter__*`、`...loading/error/retried/empty__*` | 14 |
| Knowledge 阅读 | `knowledge-article__*`、`knowledge-article-long-breadcrumb__*` | 10 |
| Knowledge 分类 | `knowledge-categories__*`、`knowledge-categories-forbidden__*` | 8 |
| Knowledge 编辑 | `knowledge-article-new__*`、`knowledge-article-edit__*`、`...edit-unsaved__*`、`...edit-preview__*` | 12 |
| 共享外壳 | `desk-drawer-open__*` | 2 |
| 断点探针 | `login-breakpoint__*`、`desk-overview-breakpoint__*`、`portal-tickets-breakpoint__*`、`desk-tickets-breakpoint__*`、`desk-ticket-detail-breakpoint-*`、`knowledge-editor-breakpoint__*` | 15 |
| 根边界 | `loading__*`、`error__*`、`not-found__*` | 12 |

共享证据复用说明：所有 Desk/Knowledge 路由截图都包含同一 Portal/Desk 顶栏、侧栏、语言开关和账户区，因此共享外壳的普通状态以这些路由为准；`desk-drawer-open` 只额外证明抽屉打开态。断点探针只做 zh-CN（布局与语言无关），各路由的 en 全矩阵已证明英文换行与列宽。Customer/Agent/Admin 的只读与权限差异由对应路由的专用切片证明，不做无意义的角色笛卡尔积。

## 10. 复现步骤

前置：Node 26 + Corepack、Docker；测试库/Redis 可用。

```sh
cd /home/fsx/.local/share/opencode/worktree/5178d1/style-01-audit-baseline

# 1. 隔离服务（会删除并重建测试卷）
corepack pnpm test:services:up

# 2. 用公开 API 地址构建（构建期内联，必须）
NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build

# 3. 采集（globalSetup 自动 purge/seed demo；Playwright 启动 3410/4410）
CAPTURE_EVIDENCE=1 \
CAPTURE_ERROR_ROUTE=1 CAPTURE_LOADING_ROUTE=1 \
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
flock /tmp/opencode/web-style-system/e2e.lock -c \
  'corepack pnpm --filter @repo/web test:e2e e2e/evidence/capture.spec.ts'
```

边界截图需要临时探针路由（采集后删除）：

```tsx
// apps/web/src/app/capture-probe-baseline/error/page.tsx
import { connection } from "next/server";
export default async function CaptureErrorProbe(): Promise<never> {
  await connection();
  throw new Error("Intentional Ticket 01 baseline error-boundary probe");
}
```

```tsx
// apps/web/src/app/capture-probe-baseline/slow/page.tsx
export default async function CaptureSlowProbe() {
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 8_000));
  return <main>Slow probe finished.</main>;
}
```

不带 `CAPTURE_ERROR_ROUTE=1`/`CAPTURE_LOADING_ROUTE=1` 时，capture spec 会跳过这两组；其余 140 张可独立重跑。证据文件已提交，不需要再次运行即可评审。

环境注意事项：

- `NEXT_PUBLIC_API_URL` 不是运行时变量；换端口必须重新构建。
- Better Auth 默认每个路径/IP 100 请求/滚动 10s 窗口；capture spec 对 `/api/auth/get-session` 缓存一次真实响应并回放，业务 API（含 `/api/v1/me`）仍走真实服务，避免长采集被 429。
- 所有浏览器运行必须串行（`flock`），global setup 会 purge/reseed 共享测试库。
- 采集后清理 `apps/web/e2e/generated/e2e-worker.pid`（若存在）和临时探针路由。

## 11. 覆盖缺口（明确记录）

| ID | 缺口 | 影响/后续 |
| --- | --- | --- |
| G1 | hover/focus-visible/`:focus` 没有逐控件截图 | 选中态、disabled、pending、dialog、tab 已覆盖；hover/focus 由源码审计 + 现有 E2E 交互断言覆盖。Ticket 02/07 可用同一 spec 增加 `page.hover()`/`focus()` 帧 |
| G2 | AI `insufficient_knowledge`（workspace-export）与 `failed`（recovery-email）面板未截图 | AI 正常完成态与替换 dialog 已覆盖；状态组件由 `ticket-ai-analysis.spec.ts` 行为测试覆盖 |
| G3 | Logout pending 未截图 | 非本票必拍项；可通过延迟 sign-out 请求观察 |
| G4 | 长标题面包屑只在 1440 捕获 | 390 的 topbar 截断已由全矩阵长标题阅读页（实际 demo 标题）与 `knowledge-publication-state.spec.ts` 的 420px 断言覆盖；无 120 字符标题的 390 帧 |
| G5 | 多数 transient 状态只在 zh 宽屏捕获（列表/概览/知识错误、tab 草稿、dialog、draft 筛选、只读） | 状态逻辑与语言/断点无关；正常路由的 zh/en×1440/390 全矩阵已覆盖布局与换行。若评审要求逐状态双语言窄屏，可在同一 spec 扩展 |
| G6 | 根 error/loading 截图依赖已删除的临时探针路由 | 证据已提交；重新采集需按 §10 重新创建探针并重建 |
| G7 | Admin、Agent 的 customer 路由 forbidden 跳转未截图 | 由 `AuthenticatedWorkspace` 与 API 授权测试覆盖；本票只记录代码路径，不声称截过 |
| G8 | 真实 AI 调用/索引 Worker 进度未截图 | 使用确定性假 AI/索引 fixture；与浏览器视觉基线无关 |
