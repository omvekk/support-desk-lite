# Web Style System 审计（Ticket 01）

- 审计对象：`apps/web` 生产界面（Next.js 16.4.6 / React 19.3.0 / Tailwind CSS v4 / shadcn `base-nova` on Base UI）。
- 源码基线：`d554e8802254655506fa82b4b6c7a02ee4402a57`（`style/web-style-system-integration`），本票分支 `style/01-audit-baseline`；证据采集时工作树仅多出本票新增的 `apps/web/e2e/evidence/capture.spec.ts` 与临时边界探针路由（采集后已删除）。
- 方法：逐个核对样式表行数/导入者/消费者；用源码检索确认内联样式、CSS Modules、`@apply`、CSS-in-JS、`<style>`、`dangerouslySetInnerHTML`、`!` 语法、原生控件、动态类名、断点；再用生产构建在真实浏览器中逐路由截图（见 `baseline.md` 与 `evidence/before/manifest.md`）。
- 视觉基线：**当前渲染页面**，不是 HTML 原型；原型差异只记录，不回退。产品与工程边界分别以 Final Spec、AGENTS.md/架构/ADR/DESIGN.md 为准。
- 最终状态：本文件所有行的“Final status”在 Ticket 01 结束时均为 `pending`；由 Ticket 07 在迁移完成后改为 `retained`/`removed`/`migrated`。

## 1. 结论摘要

| 项 | 结果 |
| --- | --- |
| 计算样式表总行数 | 4,275 行：7 个业务/外壳样式表（4,065 行）+ `globals.css`（145）+ 无消费者的 `starter.css`（65） |
| 业务/外壳 CSS 导入点 | 10 处，全部为组件/页面级 `import "...css"`（见 §2） |
| Tailwind / shadcn 现状 | 混合实现：知识库与部分工单页面以 Tailwind utility 为主；登录、外壳、列表、概览、详情/创建仍有大体量自定义 CSS |
| 零发现机制 | JSX 内联样式 0、CSS Modules 0、`<style>` 0、CSS-in-JS 0、`@apply` 0、`dangerouslySetInnerHTML` 0（§3） |
| 需要迁移的语义化字面量 | 状态/优先级/错误色在 4 个样式表中重复出现，未复用 `--blue/--green/--slate/--amber/--red` token（§4.1） |
| 缺失 token | `--error`、`--danger` 未在 `globals.css` 定义，调用处靠 fallback（§4.2） |
| v3 `!` 前缀 | `authenticated-workspace.tsx:286,295` 用 v3 前缀 `!ml-0` 等；**Ticket 03 实测 v4 仍生成这些 important utility**，基线实际按 30px 高度/0 左外边距/10px 左内边距/13px 字号渲染（§4.3 更正） |
| 原生控件 | 2 个原生 `<dialog>`、2 组手写 tablist、知识列表状态按钮、编辑器可见性 radio、概览重试按钮（§5） |
| 路由 | 15 个生产路由 + `/` `/app` 重定向 + 3 个根边界；`e2e-fixtures/*` 排除（§6） |
| 证据 | 152 张截图（zh-CN/en × 1440×1000/390×844，按角色、状态与断点探针），13.14 MiB，全部可从 manifest 追到 SHA-256 |

## 2. 样式表逐文件清单

| 文件 | 行数 | 导入者 | 消费者 | 合规发现 | 决策 | 具体理由 | Owner | Final status |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- |
| `features/auth/components/login.css` | 635 | `app/login/page.tsx:7` | `app/login/page.tsx`、`features/auth/components/login-form.tsx`、`components/language-switch.tsx`（局部定位） | 83 规则块/46 class；31 hex + 5 rgb；4 个全局 `!important`（reduced-motion）；4 个断点；3 条死规则；对 `<Input>/<Button>` 有 class 覆盖 | **Migrate** | 页面可整体用 Tailwind utility 复现；reserved token 可覆盖状态色；全局 `*` 动画重置应改为局部/`motion-reduce` 变体；死规则删除 | 03 | removed（Ticket 03，见 §12） |
| `components/authenticated-workspace.css` | 508 | `components/authenticated-workspace.tsx:27` | 外壳（Portal/Desk）、`ticket-breadcrumb.tsx`、`knowledge-breadcrumb.tsx`、`ticket-list-workspace.tsx:81` | 70 规则块/46 class；18 hex + 5 rgb；深色侧栏调色板未 token 化；`var(--error, …)` 未定义；2 个断点（1024/820）；被知识库 breadcrumb 复用 | **Migrate** | 外壳是共享视觉核心；Tailwind v4 可表达网格/抽屉/顶栏；`--error` 改为现有 `--red` 或补 token；breadcrumb 归 03，知识库只消费 | 03 | removed（Ticket 03，见 §12） |
| `components/language-switch.css` | 44 | `components/language-switch.tsx:8` | 登录、Portal/Desk 外壳、`e2e-fixtures/locale-drafts` | 5 规则块/2 class；0 hex；固定 28px/22px 高度与 11.5px 字号；`[aria-pressed="true"]` | **Migrate** | 仅两枚 `Button variant="ghost"`，可直接用 Tailwind；保留 `aria-pressed` 与键盘焦点 | 03 | removed（Ticket 03，见 §12） |
| `features/overview/components/support-overview.css` | 495 | `.../support-overview-workspace.tsx:15` | 仅 `support-overview-workspace.tsx` | 71 规则块/44 class；15 hex + 2 rgb；12 个动态状态 class；4 个断点；三份 sr-only 之一；原生重试按钮 | **Migrate** | 概览无独立原型 HTML，但现有布局/计数/面板必须逐像素保留；状态 class 改为静态映射；重试按钮改 `Button` | 04 | removed（Ticket 04，见 §14） |
| `features/tickets/components/ticket-list.css` | 755 | `.../list/ticket-list-workspace.tsx:12` | `list/` 10 个组件 | 119 规则块/65 class；24 hex + 2 rgb；状态色三件套硬编码；`:lang(en)` 改写表格宽度；覆盖 shadcn 内部 `[data-slot]`/`button`；1 个断点 | **Migrate** | 列表是主工作区；静态 variant map + Tailwind 可保留列宽；`ticket-list-sr-only` 合并；`min-width` 与 en 列宽必须保留 | 04 | removed（Ticket 04，见 §14） |
| `features/tickets/components/ticket-select.css` | 35 | `list/ticket-list-workspace.tsx:13`、`detail/ticket-detail-workspace.tsx:34` | 列表筛选 + 4 个详情属性 Select | 5 规则块/1 class；5 个 `[data-slot="select-trigger"]`；38px 高度、15px 字号、焦点环；1 个 hex | **Migrate（02 收口，04/05 消费）** | 先由 Ticket 02 定义共享 Select 尺寸/variant，再删除本文件；在 02 之前保留旧 CSS | 02（04/05 消费） | **removed（Ticket 05，见 §15）**：列表（04）与详情 4 个属性（05）均改用 `SelectTrigger variant="field"`，文件与两处 import 均已删除 |
| `features/tickets/components/ticket-workflows.css` | 1,593 | `ticket-create-workspace.tsx:31`、`detail/ticket-detail-workspace.tsx:33` | 创建页、详情、消息、AI、对话框、属性面板（24 文件） | 238 规则块/138 class；34 hex + 9 rgb；内部说明底色三连/状态色重复；`var(--danger, …)` 未定义；2 个原生 `<dialog>`；手写 tablist；深层 `:not()` 覆盖 shadcn；3 个 `@keyframes`；6 个断点 | **Migrate** | 拆分为创建/详情/消息/AI 的模块内 Tailwind + 少量有理由保留的动效；Dialog/Tabs 改 primitives；保留 pending lock、Escape/backdrop、草稿语义 | 05 | **removed（Ticket 05，见 §15）** |
| `app/globals.css` | 145 | `app/layout.tsx:7` | 全站 | 主题 token、`@theme inline`、base reset、`.request-spinner` 共享动画；`--radius-sm/--radius-lg` 与 Tailwind 默认命名空间同名；无 `main` 规则 | **Retain（审减）** | 保留 token/@theme/base（Tailwind preflight 重复的 `box-sizing` 可删）与 `.request-spinner`（12 文件/15 处 + reduced-motion）；不在这里放业务样式 | 02 | retained（Ticket 02 审减与补映射见 §11.2；Ticket 03/04/05 新增 token 见 §12.2/§14.3/§15.3；05 删除已无消费者的 `--danger`） |
| `app/starter.css` | 65 | **无** | **无** | 未加作用域的元素选择器（`nav/main/h1/p/section/a/button/input`）与 6 个 hex；全仓无 import/require/`@import` | **Remove** | HEAD 确认纯遗留文件；与 token 体系无关，误导入会全局泄漏 | 03 | removed（Ticket 03，见 §12） |

补充核实：

- `starter.css` 在 `apps/web/src`、`next.config.ts`、`components.json` 中 0 引用；`git log -- apps/web/src/app/starter.css` 仅初始脚手架提交。
- 7 个业务/外壳样式表合计 4,065 行；加上 `globals.css` 与 `starter.css` 共 4,275 行，与 Spec 初始快照逐行一致（Spec 所列 `ticket-workflows.css` 1,593 行未漂移）。

## 3. 零发现机制（明确记录）

| 机制 | 检索范围 | 结果 | 决策 |
| --- | --- | ---: | --- |
| JSX 内联 `style=` | `apps/web/src/**/*.tsx,*.ts` | 0 | 无需保留 inline-style 例外；后续新增需在 Ticket 07 说明 |
| `dangerouslySetInnerHTML` | 同上 | 0 | Markdown 由 `react-markdown` 组件映射渲染，不注入原始 HTML |
| `<style>` 标签 / 嵌入式样式 | 同上 | 0 | — |
| `*.module.css` | `apps/web/src` | 0 | 无 CSS Modules |
| CSS-in-JS（`styled.`、`@emotion`、运行时 `css`） | 同上 | 0 | 无 CSS-in-JS |
| `@apply` | 同上 | 0 | 不存在通过 `@apply` 模拟迁移的实现 |
| 图表/画布动态数值样式 | 全仓 | 未发现图表库或 canvas | 不需要动态数值样式例外 |

## 4. Token、重复字面量与语法

### 4.1 重复的语义色字面量（未使用现有 token）

| 语义 | 现有 token | 重复位置 | 决策 |
| --- | --- | --- | --- |
| Open / info 蓝 | `--blue:#1e4fc2` | `support-overview.css:137,305`；`ticket-list.css:336`；`ticket-workflows.css:674` | 改用 `text-info`/`bg-info-soft`/`border-info-line` 等 `@theme` 映射；不再写字面量 |
| Resolved / success 绿 | `--green:#126a42` | `support-overview.css:149,323`；`ticket-list.css:351`；`ticket-workflows.css:692` | 改用 `success*` token |
| Closed / slate | `--slate:#4d5a60` | `support-overview.css:329,350`；`ticket-list.css:356`；`ticket-workflows.css:698` | 改用 `closed*` token |
| 近似重复而非等值 | `--blue-line/--blue-soft` 等 | `#d4e0ff` vs `#d5e0fa`；`#eef3ff` vs `#eaf0fd`；`#c8e1d0` vs `#cbe4d4`；`#eaf5ee` vs `#e8f4ec`；`#dce1e2` vs `#dbe0e2`；`#f0f2f2` vs `#eef1f2` | 迁移时按当前渲染取 token 或最小的新映射；不得顺手改色 |
| 输入边框 hover | `--input-hover:#b5bfb8` | `ticket-select.css:17`、`login.css:268` | 改用 `border-input-hover` |
| Amber 文案 | `--amber:#865a05` | `support-overview.css:15`、`ticket-list.css:7` 的 `#684900` | 现状更深；若保留外观需新增/调整语义 token 或使用最接近的 `warning` 并记录差异 |
| 内部备注底色 | 无对应 token | `#fffdf7`/`#fbfbf9`/`#fbfdfc`（`ticket-workflows.css` 多处） | 新建最小 surface token 或保留局部任意值（需理由） |

Ticket 04 落实：列表/概览的两套状态色按**迁移前真实计算值**新增 `status-open/resolved/closed` 的 soft/line 映射（比 `info/success/closed` 的既有近似色略深/浅，改色会破坏逐像素对比）；`#684900`、`#fbfcfa`、`#fafbf9`、`#aeb9b3`、`#a2ada7`、`#a9b2ae`、`#65747a`、头像双色与 `0 1px 3px rgb(19 24 27/5%)` 同理补最小 token。明细见 §14.3。

### 4.2 缺失/冲突 token

| 项 | 证据 | 影响 | 决策 |
| --- | --- | --- | --- |
| `--error` 未定义 | `authenticated-workspace.css:96` `color: var(--error, #a62a1f)`；`globals.css` 无 `--error` | 实际颜色走 fallback，token 失效率 | **02 implemented**：`globals.css` 增加 `--error: var(--red)`；fallback 与 `--red` 同为 `#a62a1f`，渲染零变化；03 消费 |
| `--danger` 未定义 | `ticket-workflows.css:620` `var(--danger, #a12e2e)` | 同上 | **02 implemented**：增加 `--danger: var(--red)`。旧 fallback `#a12e2e` 与 `--red` `#a62a1f` 相差 (5,4,15) RGB，仅影响 12px 的 `.ticket-field-error` 文本；按 DESIGN.md 的错误红对齐，05 消费 `text-danger` |
| radius 命名空间重叠 | `globals.css:45,47` 定义 `--radius-sm:7px`、`--radius-lg:14px`，与 Tailwind v4 默认主题命名空间同名 | 实测 `:root` 未分层变量覆盖 Tailwind `@layer theme` 值：`rounded-lg`=14px（Button 实渲染 14px）、`rounded-xl`=12px、`rounded-md`=6px、`rounded-[var(--radius)]`=10px | **02 audited，不改映射**：现有 `rounded-lg/sm` 的渲染即基线；新原语显式用 `rounded-[7px]`/`rounded-md`/`rounded-[12px]`，不依赖命名空间（§11.2） |
| CJK 字体栈未进入 `@theme` | `globals.css:108-115` 的 `body` 有中文回退；`@theme` 的 `--font-sans` 只有 Geist | Tailwind `font-sans` 不包含中文回退 | **02 implemented**：`--font-sans` 纳入与 `body` 相同的 CJK 回退；本机字形回退链相同，无渲染变化（§11.2） |
| `button, input { font: inherit }` 未分层 reset（Ticket 02 新发现） | `globals.css` base 区段；Tailwind preflight 已在 `@layer base` 提供同样的 `font: inherit` | 未分层规则优先于 `@layer utilities`，因此按钮/输入框上的 `text-*`、`font-*`、`leading-*` utility 全部失效：Button 的 `text-sm font-medium` 实测渲染 16px/400/24px，知识 editor 两个 tab 的 `text-[13.5px] font-medium` 实测渲染 16px/400 | **02 retained 并文档化**：保留以冻结现有按钮排版；新原语在必须复现旧字号处使用 `!`（Tabs `pill`、Select `field`），或显式钉住当前渲染值（Tabs `segmented`）。删除该 reset 会改变全站按钮字号，属于独立视觉决策，不在本迁移范围内 |

### 4.3 Tailwind 任意值与 `!` 语法

- 任意值：`[a-z0-9:_-]+-[…]` 共 393 处/18 个 `.tsx`，加上 `knowledge-page-classes.ts` 的 7 处共 **400 处/19 文件**（与初始清单一致）。分布最多：知识编辑器 44、知识列表 33、分类管理 30、文章阅读 18、Markdown 预览 13、外壳 9。
- 任意 CSS 变量：24 处，全部是 `[var(--…)]`，无 `[#hex]`。
- 任意目标变体 `[&_…]`：29 处（shadcn 4 文件 21 处；业务 8 处）。
- `!` 强制覆盖：20 行 v4 后缀（如 `text-[13px]!`、`h-[38px]!`）+ 1 个 class 常量（5 处），共 42 处；集中在知识库三文件与 `ticket-list-table.tsx:29`。**v3 前缀 `!ml-0 !h-[30px] !pl-2.5 !text-[13px]` 仍存在于 `authenticated-workspace.tsx:286,295`。**
- 决策：后缀 `!` 的覆盖应在 Ticket 02 通过 primitive 尺寸/variant 消除；v3 前缀由 03 改为有效写法或删除。任意间距/尺寸在保持现状时可以接受，但语义色不得用任意 hex 重复。
- **Ticket 03 更正（实测）**：Tailwind CSS v4.1 仍会生成 v3 前缀 `!` utility（基线构建产物中确有 `\!ml-0{margin-left:0!important}`、`\!h-\[30px\]{height:30px!important}`、`\!pl-2\.5{…!important}`、`\!text-\[13px\]{font-size:13px!important}`），因此原审计“v4 不生成、无效”的结论**不成立**。这四条 important utility 实际覆盖了 `.desk-nav__item--sub` 的 14px 左外边距、36px 高度、24px 左内边距与 0.88rem 字号；迁移按真实渲染复现为 `ml-0 h-[30px] pl-2.5 text-[13px]!`（§12.3），知识库页面据此与基线逐像素一致。

### 4.4 动态类名（迁移风险）

9 处模板字符串生成 CSS class：

- `support-overview-workspace.tsx:42,59,72`：`support-overview-count--${status}`、`support-overview-status--${status}`、`support-overview-priority--${priority}`
- `ticket-list-primitives.tsx:11,49,61`：status/avatar/priority
- `ticket-detail-header.tsx:64`：`ticket-priority--${priority}`
- `ticket-analysis-panel.tsx:106`：`ticket-analysis-status--${state}`
- `ticket-field-state.tsx:102`：`ticket-field-state is-${kind}`

其中唯一已有的静态映射正面样例是 `ticket-detail-format.ts:9-22` 的 `statusClass()`。迁移时必须改成显式 variant map，禁止 `bg-${…}` 这类运行时拼接。

## 5. 组件 / 控件族

| 控件族 | 位置/消费者 | 当前实现与发现 | 决策 | 理由 | Owner | Final status |
| --- | --- | --- | --- | --- | --- | --- |
| Button | 10 个业务文件 + 登录/知识库 | shadcn `Button` 已用于多数动作；但 `.ticket-button`、`.login-submit`、`.ticket-list-filter` 等 class 大幅覆盖高度/颜色；`<Link className="ticket-button">` 复用按钮外观（`ticket-create-workspace.tsx:195`、`ticket-detail-header.tsx:108`） | **Retain primitive + migrate classes** | 保留 Button 语义；链接仍是导航，不改成 Button；尺寸由 variant/size 表达 | 02（基础）、03/04/05/06（页面） | 02 base implemented（默认外观未改）；03 implemented；04 implemented（列表/概览，见 §14）；06 knowledge 页面 retained（动作已全部使用 `Button`/`Link`，零改动，见 §13.2）；**05 implemented**：`ticket-button-classes.ts` 以静态 class 复现 36px/13px/550、30px small、quiet/ink/secondary/primary 与 hover/disabled；`<Link>` 仍是导航（§15.2） |
| Input / Textarea | 登录、创建、列表搜索、两个 composer、知识编辑器 | 已用 shadcn `Input/Textarea`，但 `.login-input`、`.ticket-field input/textarea`、`.ticket-reply-box textarea` 用标签/后代选择器覆盖；`aria-invalid` 用属性选择器 | **Migrate overrides** | 控件本身保留；错误/焦点态用 `aria-invalid:`/`focus-visible:` 变体；标签选择器删除 | 02（基础）、03/04/05/06 | 02 base implemented（默认外观未改）；03 implemented；04 implemented（迁移列表搜索框覆盖，见 §14）；06 knowledge retained（`Input`/`Textarea` 已是共享 primitive，仅页面级尺寸/焦点覆盖，见 §13.2）；**05 implemented**：创建字段保留 39px/190px、7px、13px/1.5、accent focus ring 与 `aria-invalid`；composer 保留 104px 起、13.5px/1.65 与 `field-sizing-content`（§15.2） |
| Select | 列表筛选、详情 4 个属性、知识分类/状态 | 已用 shadcn `Select`；`ticket-select.css` 通过 `[data-slot="select-trigger"]` 覆盖 | **Migrate to shared treatment** | 02 统一高度/字号/焦点环，04/05 删除旧覆盖；知识库已有同尺寸控件，06 对齐 | 02、04、05、06 | 02 implemented（`SelectTrigger variant="field"`）；04 implemented（列表消费，见 §14）；06 knowledge retained（已用共享 `Select`，拒绝 `variant="field"` 的理由见 §13.2）；**05 implemented**：详情 4 个属性均改用 `variant="field"`，`ticket-select.css` 与其两处 import 删除（§15.2） |
| Badge / Table / Card | 列表徽标/表格/卡片 | 使用 shadcn `Badge/Table/Card`，但 `.ticket-list-table` 以 `min-width:946px/1093px` 和固定列宽控制布局；`Card` 被列表/详情包裹 | **Retain + migrate wrappers** | 表格横向滚动和 en/zh 列宽是当前外观；保留 shadcn 结构，列宽用任意值/静态 class | 04/05 | 04 implemented（列表表/徽标/卡片 wrapper，见 §14）；**05 implemented**：详情/创建卡片改用 `ticket-card-classes.ts`（10px、line border、3% shadow），徽标/表格无新增本地实现（§15.2） |
| 原生 `<dialog>`（关闭工单） | `detail/close-ticket-dialog.tsx:28`；调用方 `ticket-detail-workspace.tsx` 用 ref | 原生 dialog + `::backdrop`；pending 时阻止 Escape；无 shadcn Dialog | **Migrate to Dialog primitive** | Spec 允许 focus trap/return 的标准改进；必须保留 pending lock、取消/确认与草稿语义 | 02 提供，05 消费 | 02 implemented（`components/ui/dialog.tsx`，§11.1）；**05 implemented**：受控 `open` + `dismissOnEscape={!isPending}`、backdrop 永不关闭、`DialogError`/`DialogFooter`、成功后 mutation 关闭；ref/showModal/close 全部删除（§15.4） |
| 原生 `<dialog>`（AI 替换草稿） | `conversation/support-composer-dialog.tsx:23` | 同上；Escape 始终取消，确认只替换公开回复草稿 | **Migrate to Dialog primitive** | 同上；保留“内部备注草稿不变”的契约 | 02 提供，05 消费 | 02 implemented；**05 implemented**：`open={pendingSuggestedReply !== null}`，Escape/取消都保留草稿，确认只写 Public Reply；不再用 ref 同步原生 dialog（§15.4） |
| 手写 tablist（公开回复/内部备注） | `conversation/support-composer-parts.tsx:26-55` | `role=tablist` + 两个 `Button role=tab`；无方向键/`tabIndex` 管理；`aria-selected` 由 Button 属性表达 | **Migrate to Tabs primitive** | 现有草稿独立保留行为必须保持；标准键盘行为是已批准改进 | 02 提供，05 消费 | 02 implemented（`components/ui/tabs.tsx` `variant="pill"`，§11.1）；**05 implemented**：`Tabs` + 两个 `TabsPanel keepMounted`（面板即 RHF form），面板在切换/轮询/刷新/语言切换间保留草稿；只读/Closed 仍完全不渲染 tablist；tab 高度按旧真实渲染补 `h-8`（§15.5） |
| 手写 tablist（知识编辑/预览） | `knowledge-article-editor-workspace.tsx:579-605`（迁移前） | 原生 `<button role=tab>`，`aria-selected` 通过任意变体；无方向键 | **Migrate to Tabs primitive** | 预览只本地渲染、不保存；06 负责 | 02 提供，06 消费 | implemented（Ticket 06：`Tabs` + `variant="segmented"` + `TabsPanel keepMounted`，见 §13.2） |
| 知识发布状态筛选 | `knowledge-articles-list-workspace.tsx:255-271` | 3 个原生 `<button>` + `aria-pressed`，按当前状态切换深色样式 | **Retain toggle semantics, migrate to primitive or documented exception** | `aria-pressed` 是筛选按钮，不应改成语义 tab/链接；尽量复用 Button 或保留原生并给出例外理由 | 06 | retained（Ticket 06：保留原生 `aria-pressed` 按钮，拒绝 Button/Tabs 的理由见 §13.2；Published/Draft/Archived 证据齐全） |
| 知识可见性 radio | `knowledge-article-editor-workspace.tsx:720-755` | 原生 `<input type=radio>` + `<label>` + `has-checked:` 卡片样式 | **Assess RadioGroup primitive** | 当前是带说明文字的选择卡片，不是普通单选行；若引入 shadcn RadioGroup，必须保留整卡可点击与说明排版 | 06（02 如需新 primitive） | retained（Ticket 06：保留原生 radio 卡片，拒绝新建 RadioGroup 的理由见 §13.2） |
| 概览重试按钮 | `support-overview-workspace.tsx:229-245` | 原生 `<button class="support-overview-retry">` | **Migrate to Button** | 普通动作按钮，无特殊语义 | 04 | implemented（§14） |
| 工单状态筛选 | `ticket-status-filters.tsx` | 已用 `Button variant="outline"` + `aria-pressed` + 计数 | **Retain** | 已符合 toggle 语义；迁移只改 class | 04 | implemented（§14） |
| Markdown 内容 | `markdown-preview.tsx`、文章阅读 | `react-markdown` + Tailwind 组件映射；无原始 HTML | **Retain** | 内容型标签不是“普通控件”；不需要自定义样式表 | 06 | retained（Ticket 06，零改动；编辑预览与文章阅读证据见 §13.4） |
| 根边界 loading/error/not-found | `app/loading.tsx`、`error.tsx`、`not-found.tsx` | 极简、无 className、英文硬编码；`error.tsx` 用原生 button | **Retain output + style/localize separately** | Ticket 03 只审计；输出逐字节未改（§12.7），英文文案与原生 button 作为既有缺陷保留 | 03 | retained（Ticket 03） |
| 语言开关 | `components/language-switch.tsx` | `fieldset` + 2 个 `Button variant="ghost"` + `aria-pressed`；固定 28/22px | **Migrate CSS** | 保留控件语义、选中态与键盘焦点；不必新建 primitive | 03 | implemented（§12） |
| 共享 spinner | `globals.css:128-145` | `.request-spinner` + `@keyframes` + reduced-motion | **Retain** | 12 文件/15 处复用；是 Spec 明确允许的共享动画 | 02 | retained（无改动） |
| sr-only | 3 份自定义 + Tailwind 原生 | `ticket-list-sr-only`、`support-overview-sr-only`、`ticket-sr-only` | **Remove custom, use `sr-only`** | 功能相同；迁移后统一 | 04/05 | 04 已移除列表/概览两份；**05 removed**：创建/详情/编辑器只用 Tailwind `sr-only`（§15.2） |
| 移动抽屉 | `authenticated-workspace.tsx:237,376-395` + CSS 1024 断点 | 原生 scrim + `Button` 菜单按钮；`is-open` class | **Migrate to utilities + retain behavior** | 保留 `aria-expanded`、Escape/导航关闭、z-index 层级；scrim 的 32px 高度（Button `h-8` 压过 `inset:0`）作为既有渲染保留 | 03 | implemented（§12） |

## 6. 路由面

| 路由 | 文件 / role gate | 渲染与样式来源 | 审计发现 | 决策 | Owner | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | `app/page.tsx` → `redirect("/login")` | 无自有样式 | 仅重定向；未登录落到登录页 | Retain | 03 | `root__*__guest.png`（8 张） |
| `/app` | `app/app/page.tsx` → `redirect("/login")` | 无自有样式 | 同上 | Retain | 03 | `app__*__guest.png`（8 张） |
| `/login` | `app/login/page.tsx`；`LoginForm` 自行检查会话 | `login.css` + `LanguageSwitch` + 根 token | 双列品牌面板/表单；1080/620 断点；会话检查/跳转态；英文长文案；死规则；全局 reduced-motion 选择器 | Migrate（03） | 03 | `login__*`、`login-session-check__*`（12 张） |
| `/portal/tickets` | `app/portal/tickets/page.tsx`；`AuthenticatedWorkspace kind="customer"` | `ticket-list.css` + 外壳 | 客户行卡片、状态筛选、搜索/筛选、分页；窄屏单列；空/错/加载态复用 `TicketListContent` | Migrate（04） | 04 | `portal-tickets__*`（4 张） |
| `/portal/tickets/new` | `app/portal/tickets/new/page.tsx`；customer gate | `ticket-workflows.css` + shadcn 控件 | 主列+296px 辅助列；≤1024 单列；只读 banner；提交锁定 | Migrate（05） | 05 | `portal-ticket-new__*`（4）、`portal-ticket-new-readonly__*`（2） |
| `/portal/tickets/[ticketId]` | `app/portal/tickets/[ticketId]/page.tsx`；customer gate + API 范围 | `ticket-workflows.css` + `ticket-select.css` | 公开会话、resolved 提示、close dialog、closed 只读；940px 容器/264px 侧栏 | Migrate（05） | 05 | open/closed（8）、close-dialog（2） |
| `/desk/tickets` | `app/desk/tickets/page.tsx`；support gate | `ticket-list.css` + `ticket-select.css` + 外壳 | Agent/Admin 范围不同；Admin 额外 assignee 筛选；表格 946/1093px；窄屏工具栏重排 | Migrate（04） | 04 | `desk-tickets__*`（8）、loading/empty/error/retried（4） |
| `/desk/tickets/[ticketId]` | `app/desk/tickets/[ticketId]/page.tsx`；support gate + `ticket-detail-permissions.ts` | `ticket-workflows.css` + `ticket-select.css` + 外壳 | Agent/Admin 权限差异；公开回复/内部备注 tab；AI 面板；原生 dialog；closed 只读；368px 侧栏 | Migrate（05） | 05 | open/closed/admin（12）、drafts（4）、AI dialog（2）、detail error/retried（2） |
| `/desk/overview` | `app/desk/overview/page.tsx`；support gate | `support-overview.css` + 外壳 | 无独立原型；Agent/Admin 面板不同；计数 4→2→1；原生 retry | Migrate（04） | 04 | `desk-overview__*`（8）、loading/error/retried（3） |
| `/desk/knowledge/articles` | `app/desk/knowledge/articles/page.tsx`；support 壳 + 组件内 agent/admin | 纯 Tailwind + 外壳/breadcrumb CSS | Admin 3 个状态按钮 + 分类 Select + 搜索 + Reset；Agent 无状态控件；`!` 覆盖较多 | Migrate（06） | 06 | admin（4）、agent（4）、draft-filter（2）、loading/error/retried/empty（4） |
| `/desk/knowledge/articles/[articleId]` | 同上；admin/agent 可读 | 纯 Tailwind + 共享 breadcrumb | 阅读卡 780px；Admin 显示编辑；索引状态；长标题截断 | Migrate（06） | 06 | admin（4）、agent（4）、long-breadcrumb（2） |
| `/desk/knowledge/articles/new` | 同上；组件内 admin only | 纯 Tailwind + 外壳 | 主编辑区 + 300px 辅助列；920 以下单列；Edit/Preview tab；可见性 radio；发布/索引/归档面板 | Migrate（06） | 06 | `knowledge-article-new__*`（4） |
| `/desk/knowledge/articles/[articleId]/edit` | 同上；admin only | 纯 Tailwind + 外壳 | 同上；未保存状态；发布禁用理由；归档 banner | Migrate（06） | 06 | `knowledge-article-edit__*`（4）、unsaved/preview（4） |
| `/desk/knowledge/categories` | 同上；组件内 admin only | 纯 Tailwind + 外壳 | 增/改/删、引用阻止、窄屏单列；Agent 403 视角 | Migrate（06） | 06 | `knowledge-categories__*`（4）、forbidden（4） |
| `app/loading.tsx` | 根边界 | 无 className | 仅 `Loading…`，英文、无样式 | Retain output | 03 | `loading__*`（4） |
| `app/error.tsx` | 根边界 | 无 className | `Something went wrong` / `Try again`，英文、原生 button | Retain output | 03 | `error__*`（4） |
| `app/not-found.tsx` | 根边界 | 无 className | `Page not found` / `Return home`，英文 | Retain output | 03 | `not-found__*`（4） |
| `/e2e-fixtures/locale-drafts` | `app/e2e-fixtures/**` | 纯 Tailwind + 原生 textarea | Spec 明确排除迁移；运行时 `E2E_ENABLE_FIXTURES` 才 200 | Remove from scope | — | 未截图（排除） |

## 7. 断点与响应式

### 7.1 CSS 断点

| 断点 | 位置 | 切换内容 | 决策 |
| ---: | --- | --- | --- |
| 1240 | `ticket-workflows.css:1505` | 详情主列 padding；support 侧栏 368→340 | 保留为 Tailwind `max-[1240px]:` 或显式 variant |
| 1120 | `ticket-workflows.css:1516`；`support-overview.css:447` | 详情单列/右栏 2 列；概览计数 4→2 | 保留 |
| 1080 | `login.css:591,608` | 登录双列→单列、隐藏品牌面板 | 保留 |
| 1024 | `authenticated-workspace.css:456`；`ticket-workflows.css:1527,1533` | 侧栏→抽屉；portal 详情单列、侧栏取消 sticky | 保留 |
| 820 | `authenticated-workspace.css:484`；`support-overview.css:453`；`ticket-workflows.css:1543` | 隐藏 portal 导航/用户名；overview padding/单列；详情 side 单列 | 保留 |
| 620 | `login.css:615`；`support-overview.css:463`；`ticket-list.css:702`；`ticket-workflows.css:1553` | 登录 padding；概览 1 列；列表工具栏重排；详情紧凑 | 保留 |

### 7.2 TSX 断点

| 断点 | 位置 | 切换内容 |
| ---: | --- | --- |
| 1024（max） | `authenticated-workspace.tsx:308`、`ticket-create-workspace.tsx:107` | 工作台网格降级、创建页单列 |
| 921（min） | `knowledge-article-editor-workspace.tsx:527` | 编辑器双列 |
| 820（max） | 26 处（各页 main padding） | 页面内边距 |
| 640（max） | 12 处（knowledge 列表/分类/文章卡） | 知识库窄屏排版 |
| 620（max） | `authenticated-workspace.tsx:202` | 退出登录文案进入 `sr-only` |

当前断点全集：**620 / 820 / 921(min) / 1024 / 1080 / 1120 / 1240**；没有 768/1280 等标准档位。迁移不得把这些值换成 Tailwind 默认档位。

### 7.3 关键尺寸（迁移必须保持）

| 项 | 当前值 | 来源 |
| --- | --- | --- |
| Desk 主网格 / 侧栏 / 抽屉 | `236px minmax(0,1fr)`；≤1024 时 260px fixed | `authenticated-workspace.tsx:308`、`authenticated-workspace.css:460` |
| Topbar | 56px、blur(10px)、`rgb(244 246 244 / 96%)` | `authenticated-workspace.css:377-389` |
| 列表表格 | zh `min-width:946px`；en `1093px`，fixed layout | `ticket-list.css:374-432` |
| 列表容器 | Customer 1080、Desk 1480 | `ticket-list-workspace.tsx:70,105` |
| 详情容器/侧栏 | support 1480/368→340→单列；portal 940/264→单列 | `ticket-workflows.css:400-413,1149-1152` |
| 创建页 | `minmax(0,1fr) 296px` → 单列 ≤1024 | `ticket-create-workspace.tsx:107` |
| 知识编辑器 | `minmax(0,1fr) 300px`，≥921 | `knowledge-article-editor-workspace.tsx:527` |
| 知识阅读卡 | max 780px；内边距 28/32 | `knowledge-article-read-workspace.tsx:194` |
| 登录网格 | `minmax(0,1.02fr) minmax(420px,0.98fr)`；1080 以下单列 | `login.css:3,9` |

## 8. 死代码 / 惰性类名

| 项 | 证据 | 决策 |
| --- | --- | --- |
| `.login-secondary` | `login.css:345-359`；TSX 0 引用 | Remove（03） |
| `.login-session__identity` | `login.css:407-416`；0 引用 | Remove（03） |
| `.login-demo-accounts__empty` | `login.css:444-454`；0 引用 | Remove（03） |
| `ticket-detail-portal` | `ticket-detail-workspace.tsx:262` 使用；CSS 0 规则 | **Removed（05）**：保留 `max-w-[940px]` 布局，删除无样式 hook |
| `ticket-list-cell-id` | `ticket-list-table.tsx:61` 使用；CSS 0 规则 | Removed（04，连同删除的 `ticket-list.css`） |
| 三份自定义 sr-only | `ticket-list.css:687`、`support-overview.css:437`、`ticket-workflows.css:205` | 列表/概览已换 Tailwind `sr-only`（04）；**05 完成最后一份**（创建页 legend、composer 标签均使用 `sr-only`） |
| `globals.css` 的 `* { box-sizing }` | Tailwind preflight 已包含 | Removed（02；preflight 的 `*, ::before, ::after` 已覆盖） |

## 9. 现有缺陷与原型差异（详见 `baseline.md` §8/§9）

不在本票修复，但迁移不得掩盖：

1. 根 `loading/error/not-found` 仅英文且无样式；`error.tsx` 使用无 className 的原生 button。
2. `--error`、`--danger` 未定义，依赖 fallback（Ticket 02 已在 `globals.css` 补齐映射，见 §4.2；`--danger` 的 fallback 与 `--red` 有微小色差）。
3. ~~`authenticated-workspace.tsx:286,295` 的 v3 `!` 前缀在 Tailwind v4 无效。~~ **Ticket 03 更正：v4 仍生成这些 important utility，基线实际按 30px 高度/0 左外边距/10px 左内边距/13px 字号渲染。**
4. `starter.css` 无消费者。
5. 三份 sr-only、若干死规则/惰性类名。
6. 原生 dialog 与手写 tabs 缺少标准焦点/方向键行为（迁移允许按 Spec 改进）。
7. 多个 `!` 强制覆盖 primitive 尺寸，说明 primitive 与页面需求不匹配。
8. 原始/新增原型差异：原型用 `?lang=`/localStorage，生产用 cookie；原型登录无真实会话检查；知识列表状态按钮/Reset 是生产增量；知识面包屑/分类行为生产增量；AI 面板生产把基础结果与知识回复并列而非原型互斥；详情表格 en/zh 列宽与断点为生产基线。
9. **（Ticket 02 新发现）原生确认对话框固定在视口左上角**：`.ticket-confirm-dialog` 没有定位规则，依赖 UA 的 `dialog { margin: auto }` 居中；Tailwind preflight 的 `* { margin: 0 }` 把它清零，所以两个确认框都在左上角（`evidence/before/portal-ticket-detail-close-dialog__*.png`、`desk-ticket-detail-ai-replace-dialog__*.png` 可证）。新的 Dialog 原语按基线保留左上角定位；居中属于独立产品决策，未在本迁移中修改。
10. **（Ticket 02 新发现）未分层的 `button, input { font: inherit }` 使按钮/输入框上的排版 utility 全部失效**：Button 的 `text-sm font-medium` 实测为 16px/400/24px；知识 editor 的两个 tab 声明 `text-[13.5px] font-medium`，实测为 16px/400。新原语按当前渲染值复现（Tabs `segmented` 不声明字号，沿用 `font: inherit` 得到的 16px/400；最终评审修复见 §17.1 B1），需要 12px/15px 处用 `!`。修复该 reset 会改变全站按钮排版，需独立决策（§17.2 L1）。
11. **（Ticket 02 新发现）`--radius-*` 命名空间实际生效方式**：`:root` 的 `--radius-lg: 14px` 覆盖 Tailwind theme 默认值，`rounded-lg` 真实渲染 14px（Button 实测），`rounded-xl` 12px、`rounded-md` 6px 不受影响。新原语不依赖 `rounded-lg` 表达 7/12px。

## 10. Owner 汇总与关闭条件

| Ticket | 范围 | 审计项 |
| --- | --- | --- |
| 02 | Shared primitives / theme / select treatment | globals token/base/spinner、`ticket-select.css`、`--error/--danger`、radius 命名空间、CJK 字体、Dialog/Tabs/Radio 基础（按需）。**Ticket 02 已完成**：Dialog/Tabs 原语、Select `field` variant、globals 审减与映射；Radio 无当前需求，未新增。 |
| 03 | Login、shell、language、boundaries | `login.css`、`authenticated-workspace.css`、`language-switch.css`、`starter.css`、根边界样式、移动抽屉 |
| 04 | Ticket lists + overview | `ticket-list.css`、`support-overview.css`、列表状态/筛选/分页/表格列宽、概览 retry。**Ticket 04 已完成**：两份样式表删除，证据与逐像素对比见 §14。 |
| 05 | Creation / detail / conversation / AI / Dialog-Tabs 消费 | `ticket-workflows.css`、`ticket-select.css` 消费、两个 dialog、两个 tablist、AI 面板/草稿、详情错误/只读。**Ticket 05 已完成**：两个样式表删除（共 1,628 行），Dialog/Tabs 全部消费共享原语，证据与逐像素对比见 §15。 |
| 06 | Knowledge controls | 知识列表/阅读/编辑/分类、状态按钮、可见性 radio、知识 breadcrumb 回归、`!` 覆盖 |
| 07 | Integrated closure | 复核所有行的 Final status、删除残留导入、汇总 review.md |

关闭条件（Ticket 07 验收）：7 个业务/外壳样式表和 `starter.css` 的导入全部消失；`globals.css` 仅保留经说明的 token/base/spinner；普通控件使用对应 primitive 或有逐项例外；before/after 对比证明外观、尺寸、响应式、文案与数据未变（除已同意的标准键盘/焦点改进）。

## 11. Ticket 02 实施记录（shared primitives / theme / select treatment）

实施于 `style/02-primitives`（2026-11-17）。本票只改动共享层：`components/ui/dialog.tsx`、`components/ui/tabs.tsx`、`components/ui/select.tsx`、`app/globals.css`、E2E fixture/probe 与文档；**没有迁移任何业务页面**（03–06 负责），也没有删除 `ticket-select.css`。

### 11.1 新增原语与组合契约

| 原语 | 组成 | 契约与实现要点 |
| --- | --- | --- |
| Dialog（`components/ui/dialog.tsx`） | `Dialog`（Root 包装）、`DialogTrigger`、`DialogContent`（Portal + Backdrop + Popup）、`DialogTitle`、`DialogDescription`、`DialogError`、`DialogFooter`、`DialogClose` | 受控 `open`/`onOpenChange` 是唯一真相；backdrop 关闭默认关闭（`disablePointerDismissal`），`dismissOnBackdrop` 可显式开启；Escape 默认关闭，`dismissOnEscape={false}` 时在 `onOpenChange` 中以 `eventDetails.cancel()` 拒绝（pending 期间连续 Escape 均无效）；打开时焦点进入弹层、模态焦点陷阱、关闭后返回触发控件；Title 自动写 `aria-labelledby`，Description 可选写 `aria-describedby`；`DialogError` 固定 `role="alert"`；`DialogFooter` 是右对齐动作行。视觉取自 `.ticket-confirm-dialog`：`min(440px, calc(100vw - 2rem))`、22px padding、12px radius、17px/600 标题、13px/1.6 描述、`0 22px 70px rgb(20 32 46/22%)` 阴影、`rgb(14 22 33/48%)` backdrop；弹层不覆盖 `font-size`，因此内部按钮与当前 dialog 一样继承正文 16px；并保留当前左上角定位（缺陷 9） |
| Tabs（`components/ui/tabs.tsx`） | `Tabs`（Root）、`TabsList`、`TabsTab`、`TabsPanel` | Base UI 负责 `aria-controls`/`aria-labelledby`、roving `tabIndex`、方向键/Home/End、Enter/Space 手动激活（`activateOnFocus` 保持默认 false）；`TabsPanel keepMounted` 把未激活面板保留在 DOM（`hidden` + `inert`），因此未发送草稿可跨 tab 存活，且只有激活面板进入可访问树；`variant="pill"` 复现 composer 的 28px/12px/6px 胶囊（`text-xs!`/`font-[550]!`，原因见 §4.2 未分层 reset），`variant="segmented"` 复现知识 editor 的 32px/7px 反色选中（钉住当前渲染的 16px/400，保留全局焦点 outline） |

消费者映射（下游票执行，不在本票改业务代码）：

| 消费者 | 文件 | 迁移方式 |
| --- | --- | --- |
| Ticket 05 关闭工单确认 | `features/tickets/components/detail/close-ticket-dialog.tsx` + `ticket-detail-workspace.tsx` | 用 `Dialog open={...}` 取代 `dialogRef.showModal()`；`dismissOnEscape={!isPending}`；错误用 `DialogError`，动作行用 `DialogFooter`；成功后由 mutation 关 state |
| Ticket 05 AI 替换草稿 | `features/tickets/components/conversation/support-composer-dialog.tsx` + `support-message-composer.tsx` | `open={pendingSuggestedReply !== null}`；Escape/取消都回到 `onCancel`（清 pending，不动草稿） |
| Ticket 05 公开回复/内部备注 | `support-composer-parts.tsx` + `support-message-composer.tsx` | `Tabs` + `TabsList` + 两个 `TabsTab variant="pill"` + `TabsPanel keepMounted`；保留 `#ticket-reply-tab`/`#ticket-note-tab` id 或同步更新 `aria-labelledby`；只读/Closed 分支整体卸载 |
| Ticket 06 知识编辑/预览 | `knowledge-article-editor-workspace.tsx:579-605` | `Tabs` + `TabsTab variant="segmented"` + `TabsPanel keepMounted`；字符计数移出 `TabsList` |
| Ticket 04/05 工单 Select | `ticket-list-controls.tsx`、4 个 `ticket-property-*.tsx` | `<SelectTrigger variant="field">` 取代 `className="ticket-status-select w-full"`；05 在列表/详情都迁移后删除 `ticket-select.css` 与两处 import |
| Ticket 06 知识 Select（可选对齐） | `knowledge-articles-list-workspace.tsx:53`、`knowledge-article-editor-workspace.tsx:697` | 可用 `variant="field"` + 自身宽度/`focus-visible` 覆盖取代重复的 38px/15px 类串 |

### 11.2 `globals.css` 逐条处理

| 规则/变量 | 处理 | 理由 | 可见影响 |
| --- | --- | --- | --- |
| `:root` 产品 token（paper/surface/ink/line/accent/状态色/sidebar/elevation/radius/ease） | 保留 | 现有 Tailwind 语义映射与未迁移 CSS 都依赖 | 无 |
| `--error: var(--red)` | 新增 | `authenticated-workspace.css` 用 `var(--error, #a62a1f)` 静默回退；fallback 与 `--red` 完全一致 | 无（同色） |
| `--danger: var(--red)` | 新增 | `ticket-workflows.css:620` 用 `var(--danger, #a12e2e)`；按 DESIGN.md 的错误红统一到 `--red` | 仅 `.ticket-field-error` 12px 文本由 `#a12e2e` 变为 `#a62a1f`（ΔRGB 5/4/15），05 迁移后改用 `text-danger` |
| `@theme inline` 语义映射 | 保留 | 页面/Tailwind 语义色的唯一来源 | 无 |
| `--font-sans` 增加 CJK 回退 | 修改 | 与 `body` 的字体栈保持一致；避免 `font-sans` 丢失中文回退 | 本机回退链相同（WenQuanYi），无渲染变化 |
| `* { box-sizing: border-box }` | 删除 | Tailwind preflight 已对 `*`/`::before`/`::after` 生效 | 无 |
| `html { scrollbar-gutter: stable }` | 保留 | 页面宽度稳定；弹层滚动锁不引起位移 | 无 |
| `html, body { min-height: 100% }` | 保留 | 页面高度基线 | 无 |
| `body { margin/background/color/font-family }` | 保留 | 主题与字体基线（`margin: 0` 与 preflight 重复但无副作用） | 无 |
| `button, input { font: inherit }` | 保留 | 维持现有按钮排版基线；但它是未分层规则，会让按钮/输入框上的排版 utility 失效（缺陷 10） | 无（本票不改） |
| `button:focus-visible, input:focus-visible` | 保留 | 裸 `<button>`（如知识 tabs）依赖该全局键盘焦点环 | 无 |
| `.request-spinner` + `@keyframes request-spin` + reduced-motion | 保留 | 12 个文件/15 处加载反馈；Spec 明确允许的共享动画 | 无 |
| 业务选择器 / `@apply` | 未新增 | Spec 禁止 | 无 |

### 11.3 Select `variant="field"` 与 `ticket-select.css` 对照（浏览器实测）

`ticket-select.css` 仍在列表/详情 import 中；两者同时存在时旧 CSS 以相同值覆盖，因此过渡期无视觉变化。删除该文件后由 Tailwind variant 接管。

| 属性 | `ticket-select.css` | `variant="field"` 实测 |
| --- | --- | --- |
| 高度 | `min-height: 38px` | 38px |
| padding | `8px 10px` | 8px / 10px |
| 边框 | `1px solid var(--line-strong)` | `rgb(201, 209, 203)` |
| 圆角 | `var(--radius-sm)` = 7px | 7px |
| 背景 / 文字 | `var(--surface)` / `var(--ink)` | `rgb(255,255,255)` / `rgb(19,24,27)` |
| 字号 / 行高 | 15px / normal | 15px / normal（需 `text-[15px]!`、`leading-[normal]!`） |
| hover 边框 | `#b5bfb8` | `rgb(181,191,184)` |
| focus | accent 边框 + 3px 11% accent ring | 3px ring，alpha 0.11，accent 色 |
| disabled | `cursor: wait; opacity: .65` | `cursor: wait`、`opacity: 0.65` |
| 图标 | 14×14、muted | 14×14、muted |
| 弹层内容 | 原语默认：10px 圆角、`shadow-md`、`ring-foreground/10`、`w-(--anchor-width)`、`min-w-36` | 未改动，实测 10px 圆角、非空阴影 |

### 11.4 浏览器验证与证据

- `apps/web/src/app/e2e-fixtures/ui-primitives/`：`E2E_ENABLE_FIXTURES` 运行时门禁的专用 fixture（与既有 `locale-drafts` 同模式，生产环境 404）。
- `apps/web/e2e/evidence/primitives.spec.ts`：默认 `CAPTURE_EVIDENCE!==1` 时 skip；覆盖 Dialog 的焦点进入/陷阱/返回、Escape 与 backdrop 策略、pending 连续 Escape、`role="alert"` 错误、Tabs 的 aria 关系、roving tabIndex、方向键 + 手动激活、`keepMounted` 草稿保留与隐藏面板移出可访问树、两个 tab variant 的实测视觉值、Select field 的尺寸/状态/弹层值。
- 截图（`.scratch/web-style-system/evidence/ticket-02/`）：`dialog-default-en-1440.png`、`dialog-error-en-1440.png`、`tabs-pill-keepmounted-en-1440.png`、`tabs-segmented-selected-en-1440.png`、`select-field-open-en-1440.png`；命令与结果见票据 Completion comments。

## 12. Ticket 03 实施记录（login / 共享外壳 / 语言开关 / 根边界）

实施于 `style/03-shell`（worktree `style-03-shell`，基线 `b55e4ed`，2026-11-17）。本票把登录页、Portal/Desk 共享外壳、语言开关、两条 breadcrumb 和 `.workspace-primary-link` 迁到 Tailwind utility + 既有 shadcn primitive，并删除 4 个样式表；没有改动任何 auth / query / form / 权限逻辑，也没有重做根边界页面。

### 12.1 文件与删除

| 文件 | 处理 |
| --- | --- |
| `apps/web/src/app/login/page.tsx` | 品牌面板、hero、功能列表、登录卡、notice、语言开关定位改为 utility；移除 `login.css` import |
| `apps/web/src/features/auth/components/login-form.tsx` | 表单、会话检查/错误、演示账号卡片改为 utility；演示账号角色色改为静态 `Record<DemoRole, string>` 映射；移除所有动态 class 拼接；逻辑逐行保留 |
| `apps/web/src/components/authenticated-workspace.tsx` | Portal/Desk 外壳、侧栏、抽屉/scrim、topbar、scope tag、账号卡、知识二级导航改为 utility；移除 `authenticated-workspace.css` import |
| `apps/web/src/components/language-switch.tsx` | 28/22px 开关、选中/悬停/焦点改为 utility；`aria-pressed`、cookie 写入与 `router.refresh()` 不变 |
| `apps/web/src/features/tickets/components/ticket-breadcrumb.tsx`、`.../knowledge-breadcrumb.tsx` | 面包屑基础排版/链接/分隔符/当前项改为 utility；`aria-current`、可点击层级、48ch 截断不变 |
| `apps/web/src/features/tickets/components/list/ticket-list-workspace.tsx` | 仅共享外壳类：`.workspace-primary-link`（本票范围内唯一外部消费者）改为 utility；`.portal-head` 补上原 shell 的 flex/wrap/align/gap 布局 utility |
| `apps/web/src/features/tickets/components/ticket-create-workspace.tsx` | 仅 `.portal-sub` 补上原 shell 的 5px 上边距/14px/muted utility（删除样式表后保持创建页标题区一致） |
| 删除 | `features/auth/components/login.css`（635）、`components/authenticated-workspace.css`（508）、`components/language-switch.css`（44）、`app/starter.css`（65）：**共 1,252 行**。`starter.css` 在 HEAD 已确认无消费者。 |
| 保留 | `app/loading.tsx`、`error.tsx`、`not-found.tsx`、`layout.tsx` **零改动**（§12.7）；`globals.css` base 规则全部保留，仅补 token 并删除已无消费者的 `--error` 别名 |

`.portal-head` / `.portal-sub` 由 `ticket-list-workspace.tsx` 与 `ticket-create-workspace.tsx` 消费，属于共享外壳样式而非列表业务样式；删除样式表时必须同时补齐，否则客户列表的“新建工单”会换行、创建页副标题会失去颜色/间距。只补了这两个布局/排版 utility，未改任何列表/详情 CSS 或业务逻辑。Ticket 04 记录已注明。

### 12.2 新增 token（`globals.css` `:root` + `@theme inline`）

所有值均来自迁移前的实际计算样式；成对新增 `--color-*` 映射后以静态 utility 使用（不写 arbitrary hex）。重复的语义色（red/amber/line/accent 等）继续使用既有 token。

| 组 | `:root` 变量 | 值 | 迁移前来源 |
| --- | --- | --- | --- |
| 登录品牌面板 | `--brand-panel` | `#101619` | `.login-brand-panel` 背景 |
| | `--brand-panel-ink` | `#e8efed` | 面板文字/品牌名 |
| | `--brand-panel-title` | `#f5f8f7` | hero 标题 |
| | `--brand-panel-subtle` | `#7f8f94` | 品牌副标题 |
| | `--brand-panel-muted` | `#a7b6b9` | hero 描述 |
| | `--brand-panel-accent` | `#7fd2bf` | hero 强调词 |
| | `--brand-panel-icon` | `#8fd8c8` | 功能图标 |
| | `--brand-panel-heading` | `#dde8e5` | 功能标题 |
| | `--brand-panel-copy` | `#8fa1a5` | 功能说明 |
| | `--brand-panel-footer` | `#84969a` | 页脚说明 |
| | `--brand-panel-dot` | `#4c9a85` | 页脚圆点 |
| 侧栏/顶栏 | `--sidebar-border` | `#0c1113` | 侧栏右边框 |
| | `--sidebar-2` | `#1b2327` | 工作区 chip 背景（DESIGN.md 已列） |
| | `--sidebar-line` | `#2b3539` | chip/demo note/user card 边框（DESIGN.md 已列） |
| | `--sidebar-brand-ink` | `#f4f7f6` | 侧栏品牌文字 |
| | `--sidebar-label` | `#7d8c92` | 导航分组标题 |
| | `--sidebar-link` | `#aebbc0` | 导航项 |
| | `--sidebar-link-strong` | `#bcc9cd` | demo note 强调 |
| | `--sidebar-name` | `#e7eeec` | 账号姓名 |
| | `--sidebar-icon` | `#74cbb6` | 导航图标 |
| | `--sidebar-online` | `#54c9a9` | 工作区在线圆点 |
| | `--sidebar-avatar` / `--sidebar-avatar-ink` | `#253035` / `#d6e2e1` | 深色头像 |
| | `--topbar-surface` | `rgb(244 246 244 / 96%)` | 顶栏半透明背景 |
| | `--drawer-scrim` | `rgb(16 22 25 / 42%)` | 抽屉遮罩 |
| | `--drawer-shadow` | `0 20px 50px rgb(0 0 0 / 24%)` | 抽屉阴影 |
| | `--breadcrumb-separator` | `#a6b1ad` | 面包屑分隔符 |
| 登录控件 | `--login-input-hover` | `#aeb9b2` | 登录输入 hover 边框（与 `--input-hover` `#b5bfb8` **不同**，故未复用） |
| | `--login-submit-hover` | `#263135` | 登录按钮 hover |
| | `--amber-strong` | `#6c4a06` | 登录 notice 文字 |
| 演示账号角色 | `--role-admin` / `-soft` / `-chip` | `#4e5d91` / `#e9ebf5` / `#eef0f7` | 管理员头像/徽标 |
| | `--role-agent` / `-soft` / `-chip` / `-chip-ink` | `#28705e` / `#e3f0eb` / `#e6f2ed` / `#256a58` | 客服头像/徽标 |
| | `--role-customer` / `-soft` / `-chip` / `-chip-ink` | `#865a05` / `#fbf0d8` / `#fbf2dd` / `#805704` | 客户头像/徽标（客户头像也复用于门户顶栏） |

同时新增 `--color-primary-hover: var(--accent-strong)`（主链接 hover）与 `--color-sidebar-muted`、`--color-primary-hover` 等映射。`--error: var(--red)` 在删除 `authenticated-workspace.css` 后已无消费者，按 Ticket 02 注释的约定一并删除；`--danger` 仍由 `ticket-workflows.css` 使用，保留到 Ticket 05。

### 12.3 断点与真实渲染值

- 旧样式表的 `@media (max-width: Npx)` 是**包含**边界；Tailwind v4 的 `max-[Npx]` 是**排除**边界。本票所有由旧 CSS 承担的响应式规则改为显式 `[@media(max-width:Npx)]:` 变体（1024/820/620/1080），因此 1024/820/620/1080 整点行为与基线一致。
- Desk 网格故意保留既有 `max-[1024px]:grid-cols-1`（排除），配合包含边界的抽屉规则，**原样保留 1024px 布局缺陷**：1024 时侧栏 fixed 且移出网格，内容落入 236px 第一列。`desk-overview-breakpoint__zh-CN__{1025,1024,1023}x1000` 三张 after 与 before **逐像素相同**，证明未顺手修复。
- 同样验证 820（`821/820/819`）与 620（`621/620/619`）；登录 1080（`1081/1080`）与 620（`621/620/619`）。新增的 819/619 及登录三档为 after 新证据，无 before 对应图。
- **v3 `!` 前缀更正**：基线中 `!ml-0 !h-[30px] !pl-2.5 !text-[13px]` 实际生效（§4.3 更正）。知识二级导航按真实渲染复现为 `ml-0 h-[30px] pl-2.5 text-[13px]!`；若按原审计“无效”处理，知识库页会横向/纵向偏移 14px/6px，实际上已由像素 diff 捕获并修正。
- 抽屉 scrim 的旧实现是 `Button`（默认 `h-8`）+ `inset:0`，显式 32px 高度压过上下定位，因此**基线遮罩只有顶部 32px 高**；本票保留该真实渲染，不扩大为全屏遮罩（抽屉截图 before/after 逐像素相同）。

### 12.4 静态类名

- 登录演示账号的 `login-demo-account--${role}` 与角色头像/徽标改为显式 `Record<DemoRole, string>` 映射；没有 `bg-${…}` 之类运行时拼接。
- 抽屉打开态只追加固定字符串 `is-open`（测试选择器），视觉由 `[@media(max-width:1024px)]:translate-x-0!` 表达；没有动态 Tailwind 类名。
- 9 处审计动态类名（概览/列表/详情）不在本票范围，未改动。

### 12.5 保留的行为

登录会话检查/重定向、演示账号仅填充、提交与跳转锁、身份校验/失败回退、角色落地、已登录访问 `/login` `/` `/app` 的跳转、账号缓存隔离；Portal/Desk 角色守卫、Agent/Admin 导航可见性、知识二级菜单展开与 active 状态、`aria-expanded`、导航关闭、抽屉 scrim 点击关闭、1024 抽屉切换；语言开关 `aria-pressed`/cookie/URL 不变/本地草稿保留；退出登录 pending 禁用、错误保留与重试、重复点击锁；面包屑 `aria-current`、长标题 48ch 截断。以上由源码逐行保留 + 聚焦浏览器旅程验证（§12.9）。

### 12.6 `globals.css` 改动

保留 `:root` 既有 token、`@theme inline`、`html`/`body`/`button,input{font:inherit}`/全局焦点环/`.request-spinner` 与 reduced-motion；删除已无消费者的 `--error`；新增 §12.2 token 与映射。未添加业务选择器或 `@apply`。登录页原来的全局 `*,*::before,*::after { … !important }` reduced-motion 重置随 `login.css` 删除，改为逐元素 `motion-reduce:transition-none` / `motion-reduce:animate-none`；登录 spinner 仍为 700ms（复用 `request-spin` keyframes），静态帧与基线一致。

### 12.7 根边界审计（未改）

`app/layout.tsx`、`loading.tsx`、`error.tsx`、`not-found.tsx` 未修改：输出、英文文案、原生 `<button>`/`<Link>` 与无样式形态逐字节保持。`error.tsx` 的原生 `<button>` 是**有理由的例外**：换成 shadcn `Button` 会改变冻结基线的尺寸/颜色/字体（全 Spec 的验证条款不允许），且没有业务控件语义需要统一。英文文案与无样式边界是既有本地化/设计缺口，记录于 §9，不在本票翻译或重设计。before/after 的 `loading`/`error`/`not-found` 共 12 张全部逐像素相同。

### 12.8 证据与像素对比

- 目录：`.scratch/web-style-system/evidence/ticket-03/after/`（59 张 PNG，3.96 MiB；`manifest.md`/`manifest.json` 含 SHA-256）。采集使用生产构建 + `CAPTURE_SCOPE=ticket-03 EVIDENCE_OUT=ticket-03/after`，locale/viewport/role 命名与基线一致。
- 53 张同名前缀的 before/after 对全部 `differingPixels = 0`、`differingRatio = 0`、`bbox = null`（`png-diff.mjs`，tolerance 0）。覆盖：登录 zh/en × 1440/390、`/` `/app` 重定向、客户门户列表、Desk Agent/Admin × zh/en × 1440/390、抽屉 zh/en、知识列表/阅读/长面包屑、1080/1024/820/620 断点、根 loading/error/not-found。
- 6 张新证据（无 before）：`desk-logout-pending__zh-CN__1440x1000__admin.png`、`login-breakpoint__zh-CN__{621,620,619}x1000__guest.png`、`portal-tickets-breakpoint__zh-CN__819x1000__customer.png`、`desk-tickets-breakpoint__zh-CN__619x1000__admin.png`。
- 对比过程中发现并修正的真实差异：v3 `!` 前缀实际生效（§12.3）、`text-sidebar-muted` 缺映射、语言开关按钮 line-height 被未分层 reset 压成 1.5、`bg-clip-padding` 与 oklab `white/8` 带来的 1px/1-unit 边缘差、scrim 被误做成全屏。修正后所有可比截图归零；没有采用任何“容忍阈值”。

### 12.9 检查与浏览器旅程

- 根检查（Node v26.13.1 / pnpm 12.15.0）：`lint` 0 error / **15** warnings（删掉 login.css 的 4 条 `!important` 警告后由 19 降至 15）；`typecheck` 7/7；`test` 6/6（Web 15 文件 / 55 测试，API 142 + 19 个集成文件按设计跳过，Contracts 33）；`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` 4/4（不带该变量仍按设计失败）。
- 聚焦浏览器旅程（`flock`，生产构建，服务端 global setup）：`login.spec.ts`、`locale-acceptance.spec.ts`、`request-action-feedback.spec.ts`、`knowledge-navigation.spec.ts` **22/22 passed（3.8m）**。覆盖登录/会话检查/失败重试/退出、双语与本地草稿、请求反馈与重复点击锁、知识面包屑。
- 证据采集本身：`capture.spec.ts` ticket-03 scope 1/1 passed（1.1m）。

### 12.10 剩余缺口与说明

1. 根边界仍为英文、无样式；原生 `error.tsx` 按钮按 §12.7 保留。
2. 1024px 布局缺陷按验证要求原样保留，未修复。
3. 登录 spinner 的动画周期沿用 `request-spin`（900ms keyframe、700ms duration 由 utility 指定）；静态证据无差异。
4. Tailwind `rounded-full` 计算值为 `calc(infinity * 1px)`，与基线 `50%`/`999px` 在等宽高元素上渲染一致；报告已注明。
5. 抽屉打开截图在 before/after 中均按同一时机采集；scrim 32px 高度属于既有渲染，未“修正”。

## 13. Ticket 06 实施记录（knowledge controls 合规 + 外壳回归）

实施于 `style/06-knowledge`（worktree `style-06-knowledge`，基线 `d616126` = Tickets 01–03 合并，2026-11-17）。知识库 7 个组件本来就以 Tailwind utility 为主、没有导入任何业务样式表；本票是控件审计 + 定向迁移，没有重做视觉，也没有改 API/contracts/query/form/权限边界。

### 13.1 变更文件

| 文件 | 处理 |
| --- | --- |
| `apps/web/src/features/knowledge/components/knowledge-article-editor-workspace.tsx` | 用手写 Edit/Preview tablist 切换为共享 `components/ui/tabs.tsx`；`TabsTab variant="segmented"` 复现原 32px/7px/反色选中，`TabsPanel keepMounted` 保留未发送正文；字符计数移到 `TabsList` 外。`tab` state、本地预览、显式保存、保存/冲突/归档/恢复状态、未保存离开确认、发布仅针对已保存内容等逻辑逐行未改。 |
| `apps/web/e2e/evidence/capture-ticket-06.spec.ts` | 新增本票证据采集 spec（`CAPTURE_EVIDENCE=1` 门禁，输出 `evidence/ticket-06/after/`）；未改 `capture.spec.ts`。 |
| `apps/web/e2e/knowledge-publish-index.spec.ts` | 仅收窄一个断言定位：`main article` 内的发表标题与本文明文都包含测试 token，自 `b1dd1db` 起 `getByText(token)` 会命中 2 个元素（strict mode）；改为 `main article p`，断言内容（正文 token 可见）不变，属既有测试缺陷的最小修复。 |
| `apps/web/src/app/globals.css`、其他知识组件、`packages/*` | 未改；没有新增依赖，也没有新增/删除 token。 |

### 13.2 控件决策（采纳 / 拒绝）

| 控件 | 位置 | 决策 | 理由与验证 |
| --- | --- | --- | --- |
| 编辑器 Edit / Preview | `knowledge-article-editor-workspace.tsx` | **采纳 Tabs primitive**（`Tabs` + `TabsList` + 2×`TabsTab variant="segmented"` + 2×`TabsPanel keepMounted`） | 原按钮的实际渲染是 16px/400、32px 高、7px 圆角、选中反色；`segmented` 在 Ticket 02 已按该真实渲染复现。Base UI 提供 `aria-controls`/`aria-labelledby`、roving tabIndex、方向键/Home/End，激活仍为 Enter/Space，不改变 `tab` 语义。`keepMounted` 使未激活面板 `hidden` + `inert`，草稿始终保留且不进入可访问树；字符计数不再位于 tablist 内。48 张同名前缀证据全部像素一致。**最终评审修复：仅 Edit 面板保持挂载，Preview 改为按需挂载（未保存正文由父级 state 保证），见 §17.1 E。** |
| 出版物状态筛选（Published/Draft/Archived） | `knowledge-articles-list-workspace.tsx` | **保留原生 `<button aria-pressed>` + Tailwind**（文档化例外） | 它是工具栏下方的动作筛选，不是导航 tab；改成 `TabsList` 会错误宣告 tablist/tabpanel 语义。改用 `Button` 会引入原生按钮当前没有的 `active:translate-y-px` 按压位移、`outline-none` + ring 焦点替换全局 2px 焦点环、`variant="outline"` 的 hover 底色，以及 `rounded-lg`(14px)/`h-8`/字体 utility 等需逐项 `!` 覆盖的差异；为保持冻结外观反而增加脆弱覆盖。保留原生按钮后 `aria-pressed`、3 个状态顺序、Reset 的 disabled 语义与 Agent 完全不渲染状态控件均不变；证据覆盖 Published 默认（Reset disabled）、Draft、Archived（Reset enabled）。 |
| 可见性 Public / Internal | `knowledge-article-editor-workspace.tsx` | **保留原生 radio + `<label>` 卡片** | 仓库没有 RadioGroup primitive（Ticket 02 明确因无需求未新增）；`@base-ui/react/radio-group` 未封装。当前整卡 `<label>` 点击、`name="visibility"` 组内方向键、`has-checked:` 卡片边框/底色均已符合语义和外观。新建原语会引入新的共享文件/API，且必须复制说明文字排版，超出本票“不改变基线外观”的范围。 |
| 分类/可见性 Select | 列表与编辑器 | **保留现有 shadcn `Select` + 页面类串**（不采用 `variant="field"`） | 两个 Select 已经是共享 primitive。`field` 复现的是 `ticket-select.css` 的过渡/focus/disabled 契约：`transition border-color+box-shadow`、`focus` 11% ring、disabled `wait` + 65% 不透明度；Ticket 13 已确认的知识列表触发器使用 `--surface`、`focus-visible` 10% ring 且无过渡，编辑器归档态使用 `bg-input/50`、`cursor-not-allowed`、50% 不透明度。强行对齐会改变这些已验收状态，故保留现类串并在 §5 行标注 retained。 |
| 列表动作 / 新增 / 重试 / 分页 / 分类管理 | 知识库各页 | **保留既有 `Button` / `Link`** | 已是 shadcn primitive；`knowledgePageMainClass` 统一 `[data-slot=button]:rounded-[7px]`；没有剩余原生普通动作按钮。 |
| Markdown 阅读 / 预览 | `markdown-preview.tsx`、`knowledge-article-read-workspace.tsx` | **零改动，retained** | `react-markdown` + Tailwind 组件映射，无 `dangerouslySetInnerHTML`；内容型标签不是控件。编辑器预览与文章阅读证据逐像素一致。 |
| 面包屑 / 长标题 / 分类行 | `knowledge-breadcrumb.tsx`、列表与分类页 | **零改动，retained** | Ticket 03 已迁移外壳与 breadcrumb 样式；`desk-breadcrumb*` 仅剩无 CSS 消费者的选择器钩子。层级、`aria-current`、48ch 截断、分类卡片行、`hover:border-input` 保持。 |
| 路由 loading / error | `knowledge-article-route-loading.tsx`、列表错误卡 | **零改动，retained** | route fallback 复用同一 `knowledgePageMainClass`（源码级核对）；列表 loading/error/retried/no-match 均进入证据集。Suspense fallback 本身是瞬时 SSR 状态，未单独截图（见 §13.6）。 |

### 13.3 行为保持

- 未保存正文跨 Edit/Preview 切换保留（`values` 在父级 state；Edit 面板保持挂载，Preview 按需挂载后仍从同一 `values.body` 渲染，见 §17.1 E）；预览仍只在本地渲染，不保存、不发布、不调用模型。
- 保存仍为显式动作；成功反馈（`已保存`/`All changes saved`）、409 冲突反馈与编辑内容保留、归档/恢复反馈、索引状态轮询均未改。
- 离开未保存页面仍触发 `beforeunload` 与站内链接 `window.confirm`；键盘切换 tab 不会触发保存/发布。
- 发布仅对已保存草稿可用；未保存时按钮保持禁用并显示原因；Read-only（`businessWritesAllowed=false`）与归档态保持禁用/只读。
- 层级面包屑、长标题截断、分类逐行卡片、Agent 无发布/归档/状态控件、401/403 页面、locale/URL/筛选保留、内容清洗边界均未改。
- 未触碰 Ticket 04 拥有的列表/概览共享文件；没有共享类变更需要协调。

### 13.4 证据与像素对比

- 目录：`.scratch/web-style-system/evidence/ticket-06/after/`，共 **56 张 PNG + `manifest.md`/`manifest.json`**（SHA-256、字节数、route/locale/viewport/role/state/note）。
- 与 Ticket 01 before 同名的 **48 对**全部 `differingPixels = 0`、`differingRatio = 0`、`bbox = null`（`png-diff.mjs`，tolerance 0）。覆盖：Admin/Agent 知识列表与阅读 × zh-CN/en × 1440×1000/390×844、Admin 新建/编辑 × zh/en × 宽/窄、Edit/Preview 未保存、列表 loading/error/retried/no-match、Draft 筛选、长面包屑、分类管理/Agent forbidden、编辑器 921/920 断点、Desk 抽屉。
- 8 张新增证据（before 无对应）：
  - `knowledge-articles-archived-filter__{zh-CN,en}__1440x1000__admin.png`（Archived 选中、Reset enabled）；
  - `knowledge-article-edit-save-success__{zh-CN,en}__1440x1000__admin.png`（PATCH `/draft` 由 `page.route` 用请求体 + `editVersion+1` 本地应答，不写 demo 数据）；
  - `knowledge-article-edit-save-conflict__{zh-CN,en}__1440x1000__admin.png`（409 `CONFLICT`，冲突文案 + 未保存内容保留）；
  - `knowledge-article-edit-archived__{zh-CN,en}__1440x1000__admin.png`（归档只读：标题/正文/分类/可见性禁用，只有 Restore）。
- 采集命令：`CAPTURE_EVIDENCE=1 TEST_DATABASE_URL=… flock /tmp/opencode/web-style-system/e2e.lock -c 'corepack pnpm exec playwright test e2e/evidence/capture-ticket-06.spec.ts'`（生产构建，`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410` 构建期内联）。

### 13.5 检查与浏览器旅程

- 根检查（Node v26.13.1 / pnpm 12.15.0）：`corepack pnpm lint` 0 error / 15 既有 warning；`corepack pnpm typecheck` 7/7；`corepack pnpm test` 6/6（Web 15 文件 / 55 测试；API 142 + 19 个集成文件按设计跳过；Contracts 33）；`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` 4/4。
- 聚焦旅程（均在 `flock` 下、生产构建 + 服务端 global setup）：`knowledge-navigation.spec.ts` 1/1、`knowledge-publication-state.spec.ts` 1/1、`knowledge-categories.spec.ts` 2/2、`knowledge-publish-index.spec.ts` 1/1，全部通过。Better Auth 每 IP 每 10 秒 3 次登录限制意味着多个含登录的 spec 不能无间隔连跑；本次逐条运行，未修改限流配置。
- 未运行 `knowledge-rag-*`：本票不触及检索/Embedding 请求路径，且任务明确不要求 live provider。
- 独立采集运行：capture spec 1/1 passed（约 1.1m），只读/路由拦截，不写 demo 文章内容。

### 13.6 剩余缺口与说明

1. `knowledge-article-route-loading.tsx` 的 Suspense fallback 只在导航挂起瞬间出现；证据以同容器的 loading 组件态和源码一致性核对，未单独抓瞬时帧。
2. `knowledge-publish-index.spec.ts` 的定位歧义是 `b1dd1db` 引入的既有测试问题（发表标题与正文同时含 token），本票只收窄到正文 `<p>`，不改变产品行为；建议后续在测试里使用正文容器或 `exact` 语义。
3. 知识库 Select 触发器仍保留 38px/15px 类串的重复表达；统一到 `field` variant 需要先批准“归档态 disabled 外观/过渡”变化，属于独立视觉决策。
4. 未新增缺失的 `--error`/`--danger` token（Ticket 02 已处理）；知识库没有消费缺失 token 的样式。
5. 原型中的演示 URL/存储/分页与生产合约差异仍按 §9.8 记录，本票未据此扩大范围。

## 14. Ticket 04 实施记录（ticket lists / Overview）

实施于 `style/04-lists`（worktree `style-04-lists`，基线 `d616126`，2026-11-17）。本票把 Customer/Support 工单列表与 Overview 迁到 Tailwind utility + 既有 shadcn primitive，删除 2 个样式表；未改动任何查询、请求、缓存键、筛选/分页/防抖逻辑、权限或 Intl 输出。

### 14.1 文件与删除

| 文件 | 处理 |
| --- | --- |
| `features/tickets/components/ticket-list.css`（755 行） | **删除**；`list/` 下 10 个组件的 class 逐个改写为静态 utility 字符串，保留 `.ticket-list-*` 语义钩子供既有 E2E 使用 |
| `features/overview/components/support-overview.css`（495 行） | **删除**；全部 `support-overview-*` 视图改为静态 utility，保留计数/面板/状态钩子 |
| `features/tickets/components/list/ticket-list-workspace.tsx` | 移除两个 CSS import；只读 banner、标题、Customer 工具栏、Desk 页头改为 utility；保留 Ticket 03 的 `.portal-head`/`.workspace-primary-link` 布局类，`创建工单` 链接按旧 `.ticket-list-heading .workspace-primary-link` 规则复现为 ink 背景 + ink-2 hover |
| `ticket-list-controls.tsx` | 控件布局、搜索框（含焦点环）、重置按钮改为 utility；3 个 Select 改用 `SelectTrigger variant="field"`，移除 `ticket-status-select` |
| `ticket-status-filters.tsx`、`ticket-list-table.tsx`、`ticket-list-portal-list.tsx`、`ticket-list-primitives.tsx`、`ticket-list-footer.tsx`、`ticket-list-pagination.tsx`、`ticket-list-empty.tsx`、`ticket-list-content.tsx` | 同上；状态/头像/优先级改为显式 `Record` 映射；`ticket-list-sr-only`/`support-overview-sr-only` 换 Tailwind `sr-only`；删除惰性 `ticket-list-cell-id` |
| `features/overview/components/support-overview-workspace.tsx` | 移除 CSS import；页面骨架、计数卡、面板、工单行、空/错/加载态改为 utility；原生重试 `<button>` 改 `Button variant="outline"`；三组动态 class 改 `Record` 映射；错误文案补回 `text-danger` |
| `apps/web/e2e/evidence/capture-ticket-04.spec.ts` | 新增本票采集 spec（`CAPTURE_EVIDENCE=1` 门禁，登录一次/角色 + `storageState` + locale cookie，写入 `evidence/ticket-04/after/`） |
| 保留 | `features/tickets/components/ticket-select.css`（列表已不再 import，文件留给 05 删除）；`ticket-workflows.css` 及其 `.ticket-status` 等 05 资产完全未动 |

### 14.2 迁移手法与必须保留的渲染细节

- **状态/优先级色**：列表与概览的圆点/徽标/条块改为静态 map；`in_progress` 在列表用 `text-primary`（`#0d6b5c`），在概览用 `text-accent-foreground`（`--accent-ink` `#084f43`）——两者迁移前本就不同，按真实值分别复现。
- **表宽与列宽**：`min-width: 946px`、`table-layout: fixed`、8 列百分比与 `:lang(en)` 的 1093px/5 个列宽覆写改为 `[:lang(en)_&]:` 变体（生成 `:lang(en) .foo`，仍由 `html[lang]` 命中）。
- **容器内滚动**：表格卡保留 shadcn `Card`（`cn` 合并掉 `rounded-xl`/`ring-1`/`py`），显式 `overflow-x-auto overflow-y-hidden`，表格再包一层 `Table` 的滚动容器；390px 与 619px 证据证明页面本身无横向溢出。
- **断点**：旧 CSS 为 **inclusive** `max-width`；620/820/1120 全部改用 `[@media(max-width:Npx)]:` 变体，不用 Tailwind 的 exclusive `max-[…]`。1240/1024 探针用于锁定既有 shell 行为（含 1024 grid/抽屉错位缺陷），未借机修正。
- **shadcn 覆盖**：`Card`/`Table` 用 `cn` 合并默认 class；Button/Input 的半径、边框、背景按 `cn` 语义覆盖；**`bg-clip-border`** 必须显式补回——shadcn Button 默认 `bg-clip-padding`，会让 1px 圆角边框的底色内缩，导致所有圆角按钮/筛选 chip 的角像素漂移（本票实测并修正）。
- **文本行高**：旧 CSS 多处只声明 `font-size`，行高沿用继承值；因此 footer、分页、空态按钮等改用 `text-[12px]`（而非 `text-xs`，后者会钉死 16px 行高），避免在不同容器（Card `text-sm` vs 门户 section）里出现 1px 文字基线漂移。
- **静态类名**：概览 `support-overview-count--${status}`/`status--${status}`/`priority--${priority}` 与列表的 status/avatar/priority 全部改为 `Record<..., string>`；没有运行时拼接的 Tailwind 类名。
- **`!` 使用**：仅保留复现旧渲染所必需的 3 处——列表筛选 chip 的 `text-[12.5px]!`（未分层 `button{font:inherit}` 压过字号 utility）、错误态重试按钮 `text-[12px]!`、概览重试按钮 `text-[12.5px]! font-medium!`；搜索框另有 `text-[13px]!`（Input）与 `focus:outline-none!`（需压过 `globals.css` 未分层的 `input:focus-visible` outline）。

### 14.3 `globals.css` 新增映射（全部为迁移前计算值）

`--amber-deep:#684900`；`--surface-raised:#fbfcfa`（行/表头 hover 与表头底色）；`--surface-hover:#fafbf9`（表体行 hover）；`--separator-muted:#aeb9b3`；`--ink-faint:#a2ada7`；`--ink-disabled:#a9b2ae`；`--priority-low:#65747a`；`--avatar-customer(-ink):#f2e9de/#69543a`；`--avatar-agent(-ink):#e4ece8/#305c4e`；`--status-open-soft/-line:#eef3ff/#d4e0ff`；`--status-resolved-soft/-line:#eaf5ee/#c8e1d0`；`--status-closed-soft/-line:#f0f2f2/#dce1e2`；`--elevation-3:0 1px 3px rgb(19 24 27/5%)`（`shadow-3`）。另补既有变量的 Tailwind 映射：`--color-line-soft`、`--color-accent-soft`、`--color-accent-line`（此前只能用 `accent`，`accent-line/soft` 无 utility）。不使用 `!` 覆盖这些 token；`ticket-workflows.css`（05）也能复用同一组 `status-*`。

### 14.4 证据与逐像素对比

- 目录：`.scratch/web-style-system/evidence/ticket-04/after/`（51 张 PNG + `manifest.md`/`manifest.json`，4.61 MiB，含 SHA-256）。
- 采集：生产构建 + `CAPTURE_EVIDENCE=1`，同一 spec 内每角色只登录一次（10s 间隔），locale 用 `support-desk-locale` cookie，`TZ=UTC`、`reducedMotion=reduce`、`animations=disabled`、`caret=hide`。
- 覆盖：portal 列表（customer）、desk 列表（agent/admin）、Overview（agent/admin）zh/en × 1440×1000/390×844；列表 loading/empty/error/retried；Overview loading/error/retried；只读列表；分页两页；断点 ±1px：1241/1240/1239、1121/1120/1119、1025/1024/1023、821/820/819、621/620/619。
- 与 before 同名对比 **31 对，31 对逐像素为 0**（tolerance 0）。早期单票构建曾在 `desk-tickets-empty__zh-CN__1440x1000__admin.png` 出现 2 像素（空筛选态搜索框焦点环圆角 AA）；合并 Ticket 06 后按最终提交重新采集，该差异消失，全部对比归零。

| 证据组 | 对比对数 | 结果 |
| --- | ---: | --- |
| `portal-tickets__{zh-CN,en}__{1440x1000,390x844}` | 4 | 全部 0 |
| `desk-tickets__{zh-CN,en}__{1440x1000,390x844}__{agent,admin}` | 8 | 全部 0 |
| `desk-overview__{zh-CN,en}__{1440x1000,390x844}__{agent,admin}` | 8 | 全部 0 |
| 列表 loading/empty/error/retried（zh/admin/1440） | 4 | 全部 0 |
| Overview loading/error/retried（zh/admin/1440） | 3 | 全部 0 |
| 断点探针 `desk-tickets-breakpoint` 621/620、`portal-tickets-breakpoint` 821/820、`desk-overview-breakpoint` 1025/1024/1023 | 7 | 全部 0 |

仅 after 有、baseline 无对应图的 20 张：`desk-tickets-breakpoint` 的 1241/1240/1239、1121/1120/1119、1025/1024/1023、819/820/821、619；`desk-overview-breakpoint` 1121/1120/1119；`portal-tickets-breakpoint` 819；`portal-tickets-readonly`；`portal-tickets-pagination-first`/`portal-tickets-pagination`。这些补齐了本票新增探针与只读/分页态；未重新基线化任何 before 图。

### 14.5 检查与回归

| 命令 | 结果 |
| --- | --- |
| `corepack pnpm lint` | 0 error，15 warnings（与本票无关的既有告警；`noImportantStyles` 未新增） |
| `corepack pnpm typecheck` | 7/7 tasks successful |
| `corepack pnpm test` | contracts 33、web 55、api 142 passed；19 个集成测试文件按设计在未设 `TEST_DATABASE_URL` 时 skip |
| `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm exec turbo run build --force` | 4/4 tasks successful |
| `flock … playwright test e2e/ticket-list.spec.ts ticket-list-columns ticket-list-filter-layout ticket-list-reset support-overview request-action-feedback` | **12 passed**（3.1m），含列表分页/作用域、列宽稳定、筛选布局零位移、防抖/重置、Overview 双语/只读导航、请求反馈 |

### 14.6 明确缺口

- Overview 无独立批准原型，视觉基线仍是 Ticket 01 的生产渲染；本票未借迁移改动任何布局/尺寸。
- hover/focus-visible/pending spinner 帧未逐控件截图（沿用 baseline G1）；搜索框焦点环的 `outline:none` 与单层 3px box-shadow 已由 `ticket-list.spec.ts` 断言。
- 列表/Overview 的 loading/empty/error/retried 仍只在 zh-CN 1440 捕获（与 baseline 一致；状态逻辑与语言/断点无关）。
- 1240/1120/1024 的列表断点探针不改变列表自身样式（本票只改 620/820/1120），这些图锁定的是既有 shell/表格行为，包括 1024 的已知错位缺陷。
- 分页证据在采集末尾创建 5 张虚构工单以产生第二页；下一次浏览器运行由 global setup 重新 purge/seed，不进入仓库数据。

## 15. Ticket 05 实施记录（creation / detail / conversation / AI / Dialog-Tabs）

实施于 `style/05-workflows`（worktree `style-05-workflows`，基线 `e604a75` = Tickets 01–04 + 06 合并，2026-11-17）。本票删除最后两个业务样式表，把创建页、详情、属性、时间线、两个 composer 与 AI 面板迁到 Tailwind，并让两个确认框和公开回复/内部备注切换消费 Ticket 02 的 Dialog/Tabs；未改任何 API、查询键、mutation、权限、草稿语义或状态转换。

### 15.1 文件与删除

| 文件 | 处理 |
| --- | --- |
| `features/tickets/components/ticket-workflows.css`（1,593 行） | **删除**；创建页 + 详情页两处 import 同时移除 |
| `features/tickets/components/ticket-select.css`（35 行） | **删除**；详情 4 个属性 Select 改用 `SelectTrigger variant="field"`，两处 import 移除 |
| `ticket-create-workspace.tsx` | 只读 banner、标题/返回链接、卡片/字段/提示/错误、两侧辅助卡、提交动作改为静态 utility；字段控件复现 39px/190px、7px、13px/1.5、accent focus ring、`aria-invalid` 与 disabled 背景 |
| `ticket-button-classes.ts`（新） | 业务按钮的静态 class：`ticket-button` 36px/13px/550、small 30px/13px/600/14px icon、primary/ink/quiet/secondary 与 hover/disabled；`<Link>` 仍是导航 |
| `ticket-card-classes.ts`（新） | 共享卡片壳、卡头、卡脚、soft tag 与 accent notice（创建页/详情/时间线/AI 共用） |
| `detail/ticket-detail-workspace.tsx` | 布局列宽/间距/内边距、portal 内容宽度、support/portal 断点；关闭工单改为 `closeDialogOpen` state；resolved notice 恢复；删除惰性 `ticket-detail-portal` |
| `detail/ticket-detail-header.tsx` | eyebrow/mono/priority、标题、submeta、客户头像、动作行与状态徽标；`statusClass()` 改为显式 tone map + 共享形状 |
| `detail/ticket-timeline.tsx` | 卡头/刷新按钮、事件行、消息行（staff/customer 两套行高与字号）、内部备注底色、分页/加载/错误态与 ≤620 规则；消息相邻边框按 DOM 顺序显式计算 |
| `detail/ticket-information-panel.tsx` | support 行 88px 标签列、portal 行堆叠、≤1024 两列/≤620 单列、≤1120 右侧卡片两列/≤820 单列、portal sticky 与关闭只读 |
| `detail/ticket-field-state.tsx` | `is-${kind}` 拼接改为显式 tone map；Confirm 文字按钮、spinner、saving 文案保持 |
| `detail/ticket-property-*.tsx`、`ticket-property-metadata.tsx` | Select 改 `field`；hint/error 字号与颜色；负责人头像/未分配色；`ticket-mono` 编号 |
| `detail/ticket-detail-loading.tsx`、`ticket-detail-error.tsx` | 60vh 加载态与 540px 错误卡；retry/back 动作沿用共享按钮 |
| `analysis/ticket-analysis-panel.tsx` | 卡头/状态点、pending 骨架、processing 步骤、失败/知识不足/ready 回复、retry/insert、footer 与 closed/read-only 文案；状态点改显式 map |
| `conversation/support-composer-parts.tsx` | 手写 tablist → `TabsList`/`TabsTab`；send-intent menu/read-only 盒子的静态样式 |
| `conversation/support-message-composer.tsx` | `Tabs` + 两个 `TabsPanel keepMounted`（面板即 RHF form）；删除原生 dialog ref/sync effect；焦点在确认框打开期间留在弹层 |
| `conversation/public-reply-composer.tsx` | 客户公开回复 composer 的全部 `ticket-reply-*` 样式 |
| `composer-classes.ts`（新） | 两个 composer 共享的 strip/box/textarea/foot/hint/count/alert/success 静态 class |
| `detail/close-ticket-dialog.tsx`、`conversation/support-composer-dialog.tsx` | 原生 `<dialog>` → 受控 `Dialog`；见 §15.4 |
| `apps/web/e2e/evidence/capture-ticket-05.spec.ts`（新） | 本票证据采集，输出 `evidence/ticket-05/after/`；未改其他票的 capture spec |

### 15.2 迁移手法与真实渲染值

- **按钮**：旧 `.ticket-button` 在 Button 原语上覆盖 36px `min-height`、13px/550、7px 圆角、12px 横向内边距与 140ms 过渡；本票用共享静态 class 复现。未分层 `button { font: inherit }` 仍会压过字号 utility，因此 13px/550（small 为 13px/600/line-height 1）使用 `!`。small 保留 14px 图标（旧 `.ticket-button--small svg`）。`bg-clip-border` 必须显式补回（Button 默认 `bg-clip-padding` 会让 1px 边框内缩）。
- **链接按钮**：`<Link>` 不经过 Button 的 `cn` 合并，因此 tone 必须自带边框颜色；施工中先出现“取消/回复客户没有边框或背景”，由 `border-transparent` 与 `border-ink` 同类冲突导致。最终 `ink` tone 修正为 `border-foreground bg-foreground`，并让每个 tone 独立声明边框色。
- **状态/优先级**：`statusClass()` 与 priority/analysis dot/field-state 均改为显式 `Record`；没有 `bg-${…}`。状态色复用 Ticket 04 的 `status-open/resolved/closed` 与 `accent/warning` token。
- **卡片与 notice**：10px 圆角、`--line` 边框、`0 1px 2px rgb(16 22 25/3%)` 阴影、48px 卡头、12px 卡脚；resolved notice 与创建页提示共用 `ticket-card-classes.ts`，避免“只有文字没有提示框”。
- **输入框**：Input 原语 `h-8` + 旧 `min-height:39px` 的真实高度是 **39px**（内容 39.5 溢出 0.5px），因此迁移保留了 `min-h-[39px]` 而**不加** `h-auto`；加上 `h-auto` 会变成 39.5px，导致后续所有字段与按钮整体下移 1px。textarea 继续使用 `field-sizing-content` + `min-height:190px/104px`，空值高度与旧实现一致。
- **composer tab 高度**：Ticket 02 的 `pill` variant 表达的是 CSS 的 28px，但旧实现的 tab 是 Button（`h-8`）→ 真实 32px；本票在消费者上补 `h-8`（不改共享原语，保持 Ticket 02 证据有效）。
- **composer 边框**：box 9px、foot 下缘 8px、`focus-within` accent + 3px 9% ring、invalid red + 8% ring；note 变体 amber 边框 + `--surface-note`；不使用本地选择器系统。
- **相邻消息边框**：旧 `.ticket-message + .ticket-message` 会覆盖内部备注的 amber 顶边；迁移按 `timeline[index-1]` 显式计算 `border-t-line-soft` / `border-t-warning-line`，避免依赖生成 CSS 的顺序。
- **动态 class**：audit §4.4 的 3 个 workflow 站点（priority、analysis status、field state）全部改为静态映射；其余状态 class 也保持静态。
- **断点**：所有旧 `max-width` 都是 inclusive。1240/1120/1024/820/620 使用显式 `[@media(max-width:Npx)]`；当同一属性在多个断点都有值时，改用 `min-width + max-width` 区间变体（821–1240、1121–1240、621–1024、821–1120），避免 Tailwind 任意 media 的生成顺序导致 390px 仍套用 1240 的两列网格。1024 的既有 shell 布局缺陷按验证要求保留，1025/1024/1023 三张证据与 before 逐像素一致。

### 15.3 `globals.css`

- 删除已无消费者的 `--danger`（唯一读取者是已删除的 `ticket-workflows.css`；错误色统一走 `text-danger`/`border-danger`）。
- 新增本票迁移前计算值：`--surface-composer #fbfbf9`、`--surface-actions #fdfdfc`、`--surface-note #fffdf7`、`--surface-analysis-reply #fbfdfc`、`--form-alert-line #f0d0cd`、`--form-alert-bg #fdf1f0`、`--analysis-error-bg #fff5f3`、`--analysis-error-ink #7e3a31`、`--placeholder-ink #929d98`、`--input-hover-strong #b6c0b9`、`--avatar-summary(-ink) #edf1f9/#394f76`、`--avatar-message(-ink) #e8efed/#31514a`、`--skeleton-base/shine #edf0ec/#f7f8f6`，并在 `@theme inline` 成对映射。
- 新增 `@keyframes analysis-shimmer`（AI skeleton 的 `background-position` 动效无法用 utility 表达；消费者以 `motion-reduce:animate-none` 关闭）。刷新按钮与 AI 重试 spinner 复用 `request-spin`，不再保留 ticket-workflows 的两套 keyframes。
- 保留既有 token、`button,input{font:inherit}`、全局焦点环、`.request-spinner` 与 reduced-motion；没有新增业务选择器或 `@apply`。

### 15.4 Dialog 契约（两个确认框）

| 契约 | 实现 | 证据/测试 |
| --- | --- | --- |
| 受控 `open` 为唯一真相 | 关闭工单：workspace state + `onTicketClosed` 关闭；AI：`pendingSuggestedReply !== null` | 源码；capture pending/error |
| pending 时 Escape 被拒绝 | `dismissOnEscape={!isPending}`，Base UI `eventDetails.cancel()` | `request-action-feedback.spec.ts` 通过；`close-dialog-pending` |
| backdrop 永不关闭 | Dialog 默认 `disablePointerDismissal` | 同上 |
| 失败后保持打开 + `role="alert"` | `DialogError`；mutation 错误仍在原位置 | `close-dialog-error`、journeys |
| 取消/确认 disabled、确认 `aria-busy` + spinner | 原有 Button 状态与 `request-spinner` 原样 | journeys |
| 单次提交 | mutation 单飞 + disabled；journeys 双击断言 1 个请求 | journeys |
| 焦点进入/返回 | Base UI 模态焦点陷阱；关闭后回到触发控件 | primitives 证据 + 交互检查 |
| 文案/可访问名 | `DialogTitle`/`DialogDescription` 复用原 i18n key；AI 撤销/确认只影响 Public Reply | `ticket-ai-analysis`、`ticket-detail-ai-insertion` 通过 |

补充：AI 建议到达时若已有公开草稿，组件仍先进入“待替换”状态；确认框打开期间新增焦点守卫，避免 `focusReplyAfterSuggestion` 把焦点从弹层抢回 textarea（旧实现依赖 showModal 的同步聚焦顺序）。取消时清除该守卫，使焦点按旧行为回到插入按钮；确认后仍聚焦公开回复草稿。

### 15.5 Tabs 契约（Public Reply / Internal Note）

- `Tabs` 拥有 `mode`；`TabsList` 保留 `aria-label` 与 `ticket-reply-tabs` hook；两个 `TabsTab` 保留 `id="ticket-reply-tab"`/`"ticket-note-tab"`、`ticket-reply-tab` hook 与图标。Base UI 自动写 `aria-controls`/`aria-labelledby`、roving tabIndex、方向键/Home/End（Enter/Space 激活）。
- 两个面板 **保持挂载**（`keepMounted`）且面板本身就是 RHF `<form>`；未激活面板带 `hidden` + `inert`，只在可访问树暴露当前面板。独立草稿、`#ticket-public-reply`/`#ticket-internal-note` id、错误/发送成功提示、`replyRequiredStatus` 聚焦、send-intent menu、知识建议替换行为全部保留。
- Closed/只读分支仍整体返回 `ComposerReadOnly`，不渲染 tablist（既有 `getByRole("tab")` 计数 0 断言通过）。
- 旧 tab 视觉是 32px（Button `h-8`）而非 CSS 的 28px；消费者补 `h-8`，并保持 6px 间距、7px/6px 圆角与选中 `--line-strong` 边框。

### 15.6 断点

- 创建页 `≤1024` 单列；详情 `1240/1120/1024/820/620` 全部按 inclusive 语义复现；portal 属性 `621–1024` 两列、`≤620` 单列；support 侧栏 `821–1120` 两卡并排、`≤820` 单列。
- 1025/1024/1023、821/820/819、621/620/619 与 1241/1240、1121/1120 全部有 after 证据；其中 1241/1240、1121/1120 与 before 同名为 **0 像素**。

### 15.7 证据与逐像素对比

- 目录：`.scratch/web-style-system/evidence/ticket-05/after/`，**105 张 PNG + `manifest.md`/`manifest.json`**（14 MiB，SHA-256、字节数、route/locale/viewport/role/state/note）。
- 采集：生产构建（`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410`）；`CAPTURE_EVIDENCE=1`；`flock` 串行；每个角色一次登录 + `storageState` + `get-session` 回放；`TZ=UTC`、`reducedMotion=reduce`、`animations=disabled`、`caret=hide`。所有 pending/错误写入均以 `page.route` 拦截并最终 `fulfill(503)`，不落库。
- 覆盖：创建（empty/validation/pending/failure/read-only，zh/en × 1440/390）；portal open/closed、close dialog 默认/pending/error（zh/en × 1440/390）；desk open（agent/admin）与 closed（agent）全矩阵；详情初始错误/重试；两个 tab 的未发送草稿；AI replace 默认/取消/确认；AI pending/processing/insufficient/failed/retry pending/retry error；field confirmed/manual/pending/error；status pending/error；assignment pending/error；发送 pending；断点 1241/1240/1121/1120/1025/1024/1023/821/820/819/621/620/619。
- 与 before 同名的 **40 对**：

| 结果 | 对数 | 说明 |
| --- | ---: | --- |
| 完全一致（0 像素） | **34** | 创建（含 validation/read-only）、portal open/closed、desk open/closed 全矩阵、详情 error/retried、全部断点、close dialog 默认、AI replace 默认等 |
| 1 单位抗锯齿残差 | 6 | `desk-ticket-detail-note-draft` 79 px、`reply-draft` 91 px（zh/en）；`desk-ticket-detail-ai-replace-dialog` 24 px（zh/en） |

  6 对的残差全部位于 composer 回复框的圆角与两小段文字（hint 首字、计数数字），每个通道仅差 1–4，几何、颜色、字体与 DOM 均未变化；其余 99.99% 像素为 0。弹层本身（标题、描述、错误、按钮）与 before 逐像素相同。前 4 次采集受测试库演示消息/工单序号漂移影响（`最近更新` 与 `SD-0161`），已通过恢复演示数据与 ticket number sequence（SD-0160 起点，与基线一致）消除；最终证据在干净种子上生成，采集本身不写库。

### 15.8 检查与浏览器旅程

| 命令 | 结果 |
| --- | --- |
| `corepack pnpm lint` | 0 error，15 个既有 warning（本票未新增） |
| `corepack pnpm typecheck` | 7/7 |
| `corepack pnpm test` | contracts 33、web 55、api 142；19 个集成文件按设计 skip |
| `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm exec turbo run build --filter=@repo/web --force` | 通过 |
| 聚焦 journeys（`flock`、生产构建、global setup）：`ticket-creation`、`ticket-detail-lifecycle`、`ticket-detail-messages`、`ticket-detail-refresh-drafts`、`ticket-fields`、`ticket-assignment`、`ticket-ai-analysis`、`ticket-detail-ai-insertion`、`request-action-feedback` | **18/18 passed（6.4m）** |
| 证据采集 | capture spec 1/1 passed（2.1m）；105 张，manifest 与 SHA-256 完整 |

### 15.9 剩余缺口与说明

1. 6 对 1 单位抗锯齿残差见 §15.7；已逐一列出位置与通道差，没有使用容忍阈值或重新基线化。
2. 创建页的 pending/failure 与 field/status/assignment/AI 瞬态只在 1440 宽屏采集（en/zh）；390 的同类瞬态与 1440 共用组件与断点规则，正常路由的 390 全矩阵与详情断点探针已覆盖布局。`portal-ticket-new-pending`/`failure` 另有 390 证据。
3. 1024px 既有 shell 布局缺陷保持原样（1025/1024/1023 证据）。
4. 本票未恢复 demo 数据以外的任何运行环境变更；测试库 ticket number sequence 曾被重置以复现基线编号 SD-0160–SD-0166（见 §15.7）。
5. `DialogContent` 保留既有的左上角定位（Ticket 02 记录的缺陷 9），未在迁移中顺带居中。

## 16. Ticket 07 实施记录（integrated closure / final-review handoff）

实施于 `style/07-integration`（worktree `style-07-integration`），base `9edae79`（Tickets 01–06 合并后的 `style/web-style-system-integration` 尖端），2026-11-17。本票只做集成复核、迁移遗留修复、最终证据与交接文档；没有新增依赖，没有改动 API/contracts/DB/worker，也没有重设计页面。

### 16.1 最终源码复审计（命令与结果）

审计范围：`apps/web/src` 全部生产源码（`app/e2e-fixtures/**` 按 Spec 排除）。

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| CSS 文件总数 | `find apps/web/src -name '*.css' -type f` | **1**：仅 `app/globals.css` |
| 业务 CSS 导入 | `rg -n --glob '*.{ts,tsx}' '\.css"' apps/web/src` | **1**：仅 `app/layout.tsx:7 import "./globals.css"` |
| 7 个旧业务/外壳样式表 + starter | `git ls-files` 过滤 `globals.css`；`git show d554e88:<path> \| wc -l` | 全部**已删除**；基线行数 635 + 508 + 44 + 495 + 755 + 35 + 1,593 + 65 = **4,130**（业务/外壳 4,065 + starter 65） |
| 内联 `style=` | `rg 'style=\{'`、`rg 'style="'` | **0 / 0** |
| `dangerouslySetInnerHTML` | `rg dangerouslySetInnerHTML` | **0** |
| `<style>` / 嵌入式样式 | `rg '<style'` | **0** |
| CSS Modules | `rg '\.module\.css'` | **0** |
| CSS-in-JS | `rg 'styled\.\|@emotion\|makeStyles\|createStyles'` | **0**（仅注释提及历史样式表） |
| `@apply` | `rg '@apply'` | **0** |
| 运行时 Tailwind 拼接 | `rg '(bg\|text\|border\|from\|to\|ring)-\$\{'` | **0** |
| 任意 hex 颜色 | `rg '\[#[0-9a-fA-F]{3,8}\]'` | **0**（alpha/一次性色用 `rgb()` 任意值，见 §16.4） |
| 未加作用域的业务选择器 | 除 `globals.css` 外无 CSS 文件 | **0**；`globals.css` 无业务 class 选择器，`[&_…]`（183 处）均为有界 Tailwind 变体，不是替代选择器层 |
| 无消费者的 `starter.css` | 文件已删除 | **0 引用** |
| relocated/renamed stylesheet | 全树仅 `globals.css` | **无** |

生产原生控件（排除 `app/e2e-fixtures/**`）：

| 位置 | 控件 | 最终处置 | 理由 |
| --- | --- | --- | --- |
| `app/error.tsx:12` | 原生 `<button>` | retained（例外） | 根错误边界保持逐字节输出；替换 `Button` 会改变冻结基线的尺寸/颜色/字体，且无业务语义需求（§12.7、§16.3） |
| `knowledge-articles-list-workspace.tsx:255` | 原生 `<button aria-pressed>` | retained（例外） | Admin 发布状态是动作筛选而非导航 tab；`aria-pressed` 语义与现有外观必须保留（§13.2） |
| `knowledge-article-editor-workspace.tsx:712,734` | 原生 `<input type=radio>` | retained（例外） | 带说明文字的整卡选择，不是普通单选行；仓库无 RadioGroup 原语且不为本迁移新增（§13.2） |
| `app/not-found.tsx` | `<Link>` | retained | 链接仍是导航，不是“手写按钮” |
| `app/loading.tsx` | 无控件 | retained | 纯文本边界 |

其他原生标签（`table/ul/li/article/h1…`）为内容/语义标记，非普通控件。生产代码中**没有**手写 tablist、原生 `<dialog>`、原生 `<select>` 或未封装的普通按钮残留；`role="tablist"` 仅存在于共享 `components/ui/tabs.tsx`。

### 16.2 最终处置总表（route / component family）

所有行的 owner 为 Ticket 02–06；Ticket 07 只复核。证据目录均为 `.scratch/web-style-system/evidence/final/` 下的同名子目录。

| 面 | 最终处置 | 消费实现 | Owner | 证据 |
| --- | --- | --- | --- | --- |
| 登录 / `/` `/app` 重定向 / 会话检查 | migrated | Tailwind utility + 既有 `Input/Button`；`login.css` 删除 | 03 | `main/login*`、`main/root*`、`main/app*`、`main/login-session-check*`、`ticket-03/login*`；18 对逐像素 0 |
| Portal/Desk 共享外壳、语言开关、抽屉、面包屑 | migrated | Tailwind utility；`authenticated-workspace.css`、`language-switch.css` 删除；抽屉保留既有 32px scrim 渲染 | 03 | `main/desk-drawer-open*`、`main/app*`、各 Desk/Knowledge 路由复用；2 对 0 |
| 根边界 loading/error/not-found | retained output | 未改；原生 `button`/`Link` 与英文文案保留 | 03 | `main/loading*`、`main/error*`、`main/not-found*`；12 对 0（含临时探针） |
| Customer 列表 | migrated | Tailwind + `Button/Input/Select(field)`；`ticket-list.css` 删除 | 04 | `main/portal-tickets*`、`ticket-04/portal-tickets*`；6 对 0 |
| Desk 列表 | migrated | 同上；Admin assignee 筛选、分页、列宽保留 | 04 | `main/desk-tickets*`（含 loading/empty/error/retried/620 探针）；14 对 0 |
| Overview | migrated | Tailwind + `Button`；状态/优先级静态映射 | 04 | `main/desk-overview*`（含 states/1025-1023 探针）；14 对 0 |
| Customer 创建 | migrated | Tailwind + 既有 primitives；只读/pending/failure 保留 | 05 | `main/portal-ticket-new*`、`ticket-05/*`；6 对 0 + 8 张 after-only |
| Customer 详情 / 关闭工单 | migrated + approved Dialog | Tailwind；原生 `<dialog>` → `Dialog`；pending/Escape/backdrop 契约保留 | 05 | `main/portal-ticket-detail-*`、`main/...close-dialog*`、`ticket-05/*`；10 对 0 + 8 张 after-only |
| Desk 详情 / 属性 / 时间线 / composer / AI | migrated + approved Dialog/Tabs | Tailwind；`ticket-workflows.css`、`ticket-select.css` 删除；`Select(field)`；Tabs `keepMounted`；AI 面板状态静态映射 | 05 | `main/desk-ticket-detail-*`、`ticket-05/*`；24 对（18 个 0，6 个已记录 AA 残差）+ 65 张 after-only |
| Knowledge 列表 / 阅读 | retained compliant Tailwind | 无需重写；状态筛选/Reset、面包屑、Markdown 保留 | 06 | `main/knowledge-articles*`、`main/knowledge-article*`、`ticket-06/*`；24 对 0 |
| Knowledge 编辑 / 预览 / 分类 | migrated tabs + retained controls | Edit/Preview → `Tabs(segmented)`；radio/Select 保留 | 06 | `main/knowledge-article-new*`、`main/knowledge-article-edit*`、`main/knowledge-editor-breakpoint*`、`main/knowledge-categories*`、`ticket-06/*`；24 对 0 + 8 张 after-only |
| 共享原语 | retained/added | `components/ui` Button/Input/Textarea/Select/Badge/Card/Table 保留；新增 Dialog/Tabs；Select 增 `field` variant | 02 | `ticket-02/` 原语证据 + `primitives.spec.ts`（默认 skip） |

`globals.css` 最终保留内容：`:root` 产品 token（含 03/04/05 逐项追溯的迁移前计算值）、`@theme inline` 语义映射、`html/body` 基础规则、未分层的 `button, input { font: inherit }`（缺陷 10，保留以冻结按钮排版）、全局 `button/input:focus-visible` 焦点环（保留的原生控件依赖）、`.request-spinner` + `request-spin` + reduced-motion、`analysis-shimmer` keyframes（AI 骨架的 `background-position` 动效无法用 utility 表达，消费者 `motion-reduce:animate-none`）。没有业务选择器、`@apply`、后代选择器层或新增样式表。逐条理由见 §11.2，Ticket 03/04/05 的新增 token 见 §12.2/§14.3/§15.3。

### 16.3 明确保留的例外

1. **Admin 发布状态筛选**：原生 `<button aria-pressed>`（`knowledge-articles-list-workspace.tsx`）。保留动作切换语义、顺序、Reset disabled 与 Agent 不可见；转换 Button/Tabs 的拒绝理由与视觉差异见 §13.2。
2. **知识可见性 radio**：原生 `<input type=radio>` + `<label>` 卡片。保留整卡点击、组内方向键与 `has-checked:` 外观；不为本迁移新增 RadioGroup（§13.2）。
3. **根边界原生 button/link**：`error.tsx` 的 `<button>` 与 `not-found.tsx` 的 `<Link>` 保持逐字节输出。英文文案、无样式边界属既有缺陷（§9.1）。
4. **Markdown 渲染器**：`react-markdown` + Tailwind 组件映射，无原始 HTML 注入；内容标签不是普通控件（§13.2）。
5. **`.ticket-*` / `desk-*` / `support-overview-*` hook class names**：保留为 E2E/语义钩子（例如 `.ticket-status`、`.ticket-list-table`、`.ticket-public-reply`、`.desk-menu-button`、`.support-overview-main`），不携带样式；不作为运行时 Tailwind 拼接。本次额外移除了 `support-overview-count--${status}`、`status--${status}`、`priority--${priority}` 三处无消费者的动态修饰类。
6. **链接式按钮**：`<Link className={ticket-button-*}>` 仍是导航（创建页取消、详情回复客户），没有改成 `Button`（§15.2）。

### 16.4 迁移期一次性值（非重复语义色）

最终源码（`apps/web/src`，排除 `app/e2e-fixtures/**`）中**任意 hex 为 0**（`rg '\[#[0-9a-fA-F]{3,8}\]'` 无匹配）。其余任意值只有两类，逐个列出消费者；它们都是复现迁移前计算值的一次性 alpha 色/阴影，不是重复硬编码的语义色：

**A. 带 alpha 的叠加色 / 遮罩（无对应语义 token）**

| 消费者 | 任意值 | 用途 |
| --- | --- | --- |
| `components/authenticated-workspace.tsx:50` | `rgb(255_255_255/7%)` | 深色侧栏图标按钮 hover 背景 |
| `components/authenticated-workspace.tsx:53,56` | `rgb(255_255_255/8%)` | 深色侧栏导航项 `aria-current=page` 背景 |
| `components/authenticated-workspace.tsx:344` | `rgb(255_255_255/10%)` | 知识二级导航左边线 |
| `app/login/page.tsx:39` | `rgb(255_255_255/3.5%)` | 品牌面板网格纹理线 |
| `app/login/page.tsx:80,96,112` | `rgb(255_255_255/8%)`（border）、`rgb(255_255_255/6%)`（bg） | 登录品牌面板 demo 账号卡片 |
| `features/tickets/components/conversation/support-composer-parts.tsx:78` | `rgb(255_255_255/28%)` | 主按钮与发送菜单之间的白色分隔线 |
| `components/ui/dialog.tsx:88` | `rgb(14_22_33/48%)` | Dialog backdrop |

**B. 一次性阴影色（`shadow-[…]` 内的 alpha 阴影，同样无 token）**

| 消费者 | 任意值 |
| --- | --- |
| `components/ui/dialog.tsx:93` | `0 22px 70px rgb(20_32_46/22%)` |
| `features/tickets/components/ticket-card-classes.ts:9` | `0 1px 2px rgb(16_22_25/3%)` |
| `features/tickets/components/conversation/composer-classes.ts:11` | `0 0 0 3px rgb(13_107_92/9%)`、`0 0 0 3px rgb(166_42_31/8%)` |

所有纯色语义/状态色均走 token。`--error`/`--danger` 的历史 fallback 问题已由 02/03/05 收口（`--error` 随消费者删除，`--danger` 由 `text-danger` 取代）。

**最终评审修复进一步移除了三处重复字面量（§17.1）：** 列表卡片阴影 `shadow-[0_1px_3px_rgba(19,24,27,0.05)]` 改用现成 `shadow-3`（`--elevation-3` 即 `0 1px 3px rgb(19 24 27 / 5%)`，计算值相同）；创建/列表/登录的 3px 焦点环改用 `ring-ring/[0.11]`（登录为 `[0.12]`）；登录网格纹理的 mask stop 从 `#000` 改为 `black`（mask 中两者计算值相同）。

### 16.5 集成证据与逐像素对比

- 采集构建：`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410` 的生产构建；采集时临时恢复 Ticket 01 的 `capture-probe-baseline/{error,slow}` 探针以覆盖根边界，采集后删除（不进入提交）。每次运行均以 `flock /tmp/opencode/web-style-system/e2e.lock` 串行。
- 最终证据：`evidence/final/` 共 **423 张 PNG**（42 MiB）+ 5 份 manifest（`main/`、`ticket-03..06/`）+ `diff-summary.tsv` + `residual-deltas.txt` + `checks/`。`main/` 152 张与 before 文件名一一对应；其余目录为各票 after 集在新头版本的复采（新增状态无 before）。
- 对比命令：`node .scratch/web-style-system/scripts/png-diff.mjs <before.png> <after.png>`，tolerance **0**；从未调整 before 或放宽阈值。
- 结果：**324 个同名可对比对**（main 152 + 03 53 + 04 31 + 05 40 + 06 48），其中 **312 对逐像素完全相同**（`differingPixels = 0`、`bbox = null`）；**12 行非零**对应 **6 个唯一文件**（在 `main` 与 `ticket-05` 两次采集中各出现一次，数值一致，见下）。另有 99 张 after-only 证据。
- 首次 `main/` 采集出现 2 对新的 1 单位差异（登录 390 输入框右缘 14 px、知识编辑 unsaved 状态 6×6 区域 13 px）。复采后两对均归零，且同一图在 ticket-03/06 采集中本就为 0，判定为截图光栅化非确定性而非视觉漂移；未采用容忍阈值，未修改 before。
- 6 对残差（tolerance 0）：

| 文件（main 与 ticket-05 各一份，数值相同） | 差异像素 | 最大通道差 | 位置/判读 |
| --- | ---: | ---: | --- |
| `desk-ticket-detail-ai-replace-dialog__{zh-CN,en}__1440x1000__admin.png` | 24 / 24 | 1 | 弹层文字/圆角 AA；几何与颜色不变 |
| `desk-ticket-detail-note-draft__{zh-CN,en}__1440x1000__admin.png` | 79 / 79 | 7（仅 2 个通道采样） | composer hint 首字、计数数字与圆角的字形 AA；其余通道 ≤4 |
| `desk-ticket-detail-reply-draft__{zh-CN,en}__1440x1000__admin.png` | 91 / 91 | 7（仅 2 个通道采样） | 同上；直接与 Ticket 05 原始 after 证据的直方图完全一致 |

（Ticket 05 记录写作“每通道 1–4”；本次精确统计为绝大多数 ≤4、极少数 7。已按实测更正，不改变“字形 AA、无几何/颜色/数据变化”的结论。）

按路线族的 `main` 对比汇总（152 对）：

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

断点：1081/1080、1025/1024/1023、921/920、821/820/819、621/620/619、1241/1240/1239、1121/1120/1119 全部有最终图；其中与 before 同名者 0 像素（1024 既有错位缺陷按原样保留）。可见文本、数据、尺寸与 before 一致。

### 16.6 变更路径分类（`d554e88..` 最终提交）

| 类别 | 路径 | 说明 |
| --- | --- | --- |
| 样式 | `app/globals.css`；删除 `login.css`、`authenticated-workspace.css`、`language-switch.css`、`support-overview.css`、`ticket-list.css`、`ticket-select.css`、`ticket-workflows.css`、`starter.css` | token/base/shared animation 收缩；7 个业务/外壳表 + starter 删除 |
| 共享原语 | `components/ui/dialog.tsx`（新）、`tabs.tsx`（新）、`select.tsx`（field variant） | 按 `base-nova`/Base UI 手写；默认外观未改 |
| 标记/组件 | 55 个 `apps/web/src` 文件（登录、外壳、breadcrumb、列表、概览、创建、详情、时间线、composer、AI、知识编辑器） | className/markup/静态映射；新增 4 个 class 常量文件 |
| 测试/fixture | `apps/web/e2e/evidence/capture*.spec.ts`、`primitives.spec.ts`、`knowledge-publish-index.spec.ts`、`src/app/e2e-fixtures/ui-primitives/**` | 证据采集门禁；本次为最终采集中性化 dialog/tab 定位并支持 `EVIDENCE_OUT`；test-only |
| 文档/证据 | `.scratch/web-style-system/**` | audit/baseline/spec/tickets/review/evidence |

`git diff --name-only d554e88..<final> -- apps/api packages pnpm-lock.yaml` 为**空**：没有 API/contracts/DB/worker/依赖改动。diff 中不存在 query/mutation/cache/authClient/fetch 调用变更；`ticket-detail-permissions.ts`、请求/查询/Schema 文件均未修改。

**唯一行为面变化**（Spec 明确允许）：两个原生 `<dialog>` → 共享 `Dialog`（焦点进入/陷阱/返回、Escape/backdrop/pending 契约保留），两组手写 tablist → 共享 `Tabs`（roving tabIndex/方向键，草稿 `keepMounted`）；无其他 hooks/请求/权限/Schema 行为变化。

### 16.7 检查与全量浏览器套件（最终修订）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| lint | `corepack pnpm lint` | **0 error / 15 既有 warning**；无 `noImportantStyles` 新增 |
| typecheck | `corepack pnpm typecheck` | **7/7 tasks**（web 在最终构建后通过） |
| test | `corepack pnpm test`（另以 `turbo run test --force` 复核） | contracts 7 files/33、web 15 files/55、api 22 files/142 passed；19 个集成文件因未设 `TEST_DATABASE_URL` 按设计 skip |
| build | `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` | **4/4 tasks** |
| 全量 Playwright（一次） | `TEST_DATABASE_URL=… flock … playwright test --config playwright.config.ts` | **44 passed / 5 failed / 9 skipped / 2 did not run**（14.3m）；日志 `final/checks/full-playwright-suite.log.txt` |
| 失败项单独复跑 | 4 个 spec（`knowledge-navigation`、`knowledge-publication-state`、`request-action-feedback`、`support-overview --grep`） | **全部通过**（见 `final/checks/repro-*.log.txt`）；全量运行中的登录限流（3 次/10s/IP）与抽屉 200ms 过渡竞态导致假失败 |
| `api-reference` 单独复跑 | 同上 | **确定性失败**：`/reference` 的 Scalar UI 从**未固定版本的 CDN** 动态加载，当前 CDN 版本的落地页不再直接渲染 operation 标题；`apps/api` 与 lockfile 均未改动，属外部漂移/既有测试问题，不是本迁移引入（详见 review.md） |

9 个 skip 均为 opt-in 证据/primitives spec（`CAPTURE_EVIDENCE !== "1"`）；2 个 did not run 是 `request-action-feedback` 在超时终止 worker 后的同文件后续测试。

跨切片旅程由全量套件覆盖并通过：登录/角色导航/退出（`login`）、Customer 创建/列表/详情/关闭（`ticket-creation`、`ticket-list`、`ticket-detail-lifecycle`）、staff 筛选/详情/回复+备注草稿（`ticket-detail-messages`、`ticket-detail-refresh-drafts`、`ticket-fields`、`locale-acceptance`）、AI 插入（`ticket-ai-analysis`、`ticket-detail-ai-insertion`）、Admin 知识编写/预览与 Agent 阅读（`knowledge-*`）、请求反馈/重复点击锁（`request-action-feedback`）。

### 16.8 Ticket 07 修复项

1. 移除 Overview 三处无消费者的动态修饰类（`support-overview-count--${status}` 等），消除仅存的运行时 class 拼接；像素对比 0 变化。
2. `capture.spec.ts` 的两处 dialog 定位从已删除的 `dialog.ticket-confirm-dialog` 改为 `[data-slot="dialog-content"]`，并把 Preview 断言收窄到可见 `tabpanel`（`keepMounted` 后隐藏面板中的 textarea 文本会被 `getByText().first()` 命中）；仅测试 fixture，不改产品行为。
3. `capture-ticket-04/05/06.spec.ts` 支持 `EVIDENCE_OUT`（默认路径不变），以便最终证据写入 `evidence/final/*`。
4. 无生产逻辑修复需求；未发现迁移引入的布局/交互回归。

### 16.9 既有缺陷与剩余缺口（均不阻断本次迁移结论）

1. 根 `loading/error/not-found` 仍为英文、无样式；`error.tsx` 原生 button 保留（§9.1/§12.7）。
2. 1024px 既有 shell 断点错位（侧栏 fixed、主内容落 236px 列）按验证要求原样保留；1025/1024/1023 证据锁定。
3. 原生确认框固定在视口左上角（缺陷 9）；迁移未居中。
4. 未分层 `button, input { font: inherit }` 使按钮/输入排版 utility 失效，需要 `!` 或显式钉值（缺陷 10）——本迁移保留该基线，属独立决策。
5. hover/focus-visible 没有逐控件截图（沿用 baseline G1）；焦点/键盘契约由 `primitives.spec.ts`（默认 skip）与交互测试覆盖。
6. AI `insufficient_knowledge`/`failed`、field/status/assignment 等瞬态只在 1440 宽屏采集（沿用 G2/G5）；本次在 `ticket-05/` 复采并保留。
7. `api-reference.spec.ts` 的 Scalar CDN 漂移与全量套件的登录限流/抽屉过渡竞态属既有测试/环境问题，未在本迁移中修改；已记录真实失败与单独复跑结果。
8. 用户要求的独立最终评审尚未进行；本文件与 `review.md` 只提供交接证据，不代表评审通过（实施阶段的双轴代码评审与修复见 §17，不等同于该独立评审）。
9. **移动抽屉缺少焦点管理（既有可访问性缺陷，未修复）**：`components/authenticated-workspace.tsx` 的 `<1024px` 抽屉只有 `aria-expanded` 状态，没有焦点进入（打开后把焦点移入侧栏）、焦点陷阱（Tab 会进入被遮挡的主内容）或关闭后的焦点返回；Escape 也不关闭抽屉。该行为与迁移前完全一致（原 `authenticated-workspace.css` + 手写按钮同样没有 focus management），不是本迁移引入的回归。本次修复明确不改变抽屉行为（像素与交互契约冻结），仅在此登记；修复需同时决定 `aria-modal`/`role` 语义、scrim 点击与 Escape 策略，应作为独立可访问性任务。证据：`evidence/review-fixes/desk-drawer-open__*` 与基线逐像素一致。

## 17. 最终评审修复记录（review fixes，2026-11-18）

实施阶段的双轴代码评审（Standards / Spec，按 `code-review` 技能运行）在集成交付（`e7ff80a`）之后提出一组修复项。本节记录逐项处置、验证与保留决策；用户要求的独立最终评审仍未进行。生产实现以 `60aa694`（`fix(web-style): keep the UA dialog scroll box`，父提交 `69f9166`）为准；**`evidence/before/` 未改动**，冻结基线仍是 `d554e88` 的 152 张图。复采证据在 `evidence/review-fixes/`（52 张受影响面 + 全部 144 张的 `diff-summary.tsv` + 原始日志）。

### 17.1 已修复项

| # | 发现 | 处置 | 验证 |
| --- | --- | --- | --- |
| A1 | 列表卡片重复 `shadow-[0_1px_3px_rgba(19,24,27,0.05)]`（`ticket-list-table.tsx`、`ticket-list-portal-list.tsx`） | 改用已有语义 `shadow-3` | `--elevation-3` 就是 `0 1px 3px rgb(19 24 27 / 5%)`；浏览器 computed `box-shadow` 的可见层与旧字面量完全一致（新 utility 只是多了几个透明的 ring/shadow 层）；复采 desk/portal 列表 0 |
| A2 | 11 %（登录 12 %）强调色焦点环字面量（`ticket-create-workspace.tsx`、`ticket-list-controls.tsx`、`login-form.tsx`） | 创建/列表用 `ring-ring/[0.11]`，登录用 `ring-ring/[0.12]` | 在真实 Input/Textarea 上 focus 后 computed ring 为 3px、颜色为 `color-mix(in oklab, #0d6b5c 11%/12%, transparent)`；隔离元素在浅/深背景下截图与旧 `rgba(13,107,92,0.11/0.12)` 的**环像素相同**（12 % 夹具仅有一行 1px 截屏裁剪伪差）。搜索框原有 `focus-visible:ring-0` 会抵消新的 ring，已改为显式 `focus-visible:ring-[3px] focus-visible:ring-ring/[0.11]`，keyboard/mouse focus 均保留 3px 环。唯一可测差异见 §17.3 的 2 像素 AA |
| A3 | 登录网格纹理的 `#000` mask stop | 改为 `black` | mask 渐变中 `black` 与 `#000` 计算值相同；`rg '\[#[0-9a-fA-F]{3,8}\]' apps/web/src` 为 **0**；login 复采 0 |
| B1 | `Tabs` `segmented` 的 `text-base font-normal` 在未分层 `button { font: inherit }` 下失效 | 移除两个死类，并改写文件头注释说明真实来源 | 13px 父级下带/不带这两个类的按钮都是 computed 13px/400；真实知识 tab 为 16px/400（父级 16px）；编辑/预览证据 0 |
| B2 | 登录页注释宣称 Tailwind 没有能穿过 `isolate` 的负 z 伪元素钩子（不实） | 改写为描述实际使用的 `aria-hidden` absolute `-z-10` 层 | 仅注释 |
| B3 | Dialog 注释用已删除的原生 `<dialog>` 解释 `top-0 left-0`，表述混乱 | 改写：preflight 去掉 UA `dialog { margin: auto }`，冻结基线实际把确认框画在左上角；新 popup **刻意复现**该位置，居中属于独立产品决策 | 仅注释；computed `top/left = 0` |
| C | 无消费者的 `DialogTrigger`、`DialogClose` | 删除两个导出/函数及随之无用的引用 | `rg` 0 引用；lint/typecheck 通过 |
| D | `DialogContent` 自创 `max-h-[calc(100dvh_-_2rem)] overflow-y-auto` | **保留滚动盒，但按 UA 值修正**：`max-h-[calc(100dvh_-_38px)] overflow-y-auto`（见下方说明） | computed `max-height: calc(100dvh - 38px)`、`overflow-y: auto`；close dialog 与 AI dialog 复采 0（除既有 AA） |
| E | 知识 Preview 面板 `keepMounted` 无收益，Markdown 每次按键重渲染 | 只移除 Preview 的 `keepMounted`；Edit 保持挂载 | 未保存正文跨 Edit↔Preview 仍保留（`values.body` 在父级 state）；复采 `knowledge-article-edit-unsaved`、`-preview` 0；保存/预览语义未改 |
| F | composer `setMode(value as MessageMode)` 用 cast 绕过类型 | 改为 `isMessageMode(value): value is MessageMode` 运行时收窄 | 行为不变（Tabs 只有 `reply`/`note` 两个值）；typecheck 通过 |
| G | `AuthenticatedWorkspace` 为 `menuOpen` 复制整串 15 个变体 sidebar className | 抽出 base 一次，`cn(base, menuOpen && "is-open …translate-x-0!")` | 保留 `is-open` hook（E2E 依赖 `.desk-sidebar.is-open`）与 `translate-x-0!`；桌面上/抽屉打开复采 0 |
| H | 4 个只有单个消费者的 class 常量 | 内联到唯一消费者：`ticketButtonInkSmallClass`→`ticket-detail-header.tsx`、`ticketCardFootClass`→`ticket-information-panel.tsx`、`noteBoxClass`/`replyStatusHintClass`→`support-message-composer.tsx`；多消费者常量全部保留 | 内联前逐个确认仅 1 处 `.tsx` 消费；`noteBoxClass` 继续用 `cn` 合并（保证 `border-warning-line` 胜过 `border-input`，不依赖样式表顺序）；详情/composer 复采 0（除既有 AA） |
| J | `app/error.tsx` 原生 `<button>` 例外未在票据里写明 | 在 Ticket 03 Completion comment 补一句：边界页以冻结视觉基线优先于 primitive 替换，属已记录例外 | 仅文档 |
| K | `knowledge-publish-index.spec.ts` 把 `main article` 收窄为 `main article p` | **保留收窄并记录为既有测试缺陷** | 原文 `main article` 实测失败：token 同时出现在 `article > h1` 标题与正文 `<p>`，Playwright strict mode 解析到 2 个元素。文章阅读页源码在 `d554e88..HEAD` **零改动**，所以是迁移前就存在的测试歧义，不是样式迁移引入；`main article p` 复跑通过 |

**关于 D 的更正：** 评审认为 `max-h/overflow-y-auto` “不在冻结的 `.ticket-confirm-dialog` 基线里”。实际上迁移前的确认框是模态原生 `<dialog>`，UA 样式表给了 `overflow: auto` 与 `max-height: calc(100% - 38px)`。实测删除 `overflow-y-auto` 会让 close dialog 底部按钮字形产生 56 像素、最大通道差 2 的 AA 变化（强制加回 `overflow-y: auto` 后与 before 逐像素相同，两个 locale 都是 0）。因此本次**只把自创的 `2rem` 改为 UA 的 `38px`**，保留滚动容器，避免改变冻结外观与溢出行为。

### 17.2 保留决策（ACCEPT，不实施）

**L1. `!` important utility 与未分层 reset。** `globals.css` 仍保留未分层的 `button, input { font: inherit }`（缺陷 10），它优先于所有 `@layer utilities`。若现在把它移入 `@layer base`，原本“休眠”的排版 utility 会在**每个** Button/Input/Textarea/Select 消费者上突然生效：Button 基类 `text-sm font-medium`、Input/Textarea `text-base md:text-sm`、Select `text-sm`，以及各页面显式传入的 `text-*`/`font-*`。结果是全站按钮与输入框字号/字重整体改变（当前 16px/400 → 14px/500 等），必须逐路由重新钉住排版、重采全部 324 对证据，并可能改变换行与控件尺寸。冻结期只允许“外观不变”，所以本迁移保留 reset 与必要的 `!`（实例见 §4.3、§16.1）。这是**已知约束**：新组件若声明排版 utility，必须显式 `!` 或继承父级字号。残余重构风险：`!` 分散在迁移后的多个文件中，未来若移除 reset 必须一次性清理，否则会出现 important 与普通 utility 混用；应作为独立的 “typography reset” 任务，附全站证据。

**L2. Token 数量。** `globals.css` 当前 `:root` 有 **119** 条声明、`@theme inline` 有 **117** 条映射。按 `var(--…)` 引用统计：**96 个 token 只被引用一次**（多数是 `@theme inline` 的一次映射，供一个语义 utility）、11 个两处、4 个三处、2 个四处、1 个五处、2 个十三处、1 个十五处。单引用 token（如 `--brand-panel-*`、`--sidebar-*`、`--status-*`、`--avatar-*`、`--analysis-*`）每个都对应迁移前一个不同的计算值；保留为 token 而不是内联，是因为同一值在对应面内被复用、或需要由 `@theme` 生成语义 utility（`bg-*`/`text-*`/`border-*`），内联会把语义色重新写死在 JSX。没有引入 token 平台、主题编辑器、第二套主题或运行时主题切换；`@theme inline` 只是 Tailwind v4 的映射语法。`--paper-deep` 是迁移前就存在的无引用 token（未新增、未删除）；`--radius-lg` 通过 Tailwind 半径命名空间生效，不算普通 `var()` 消费者。

**L3. 证据采集 spec 的脚手架重复。** `capture.spec.ts` 与 `capture-ticket-04/05/06.spec.ts` 各自复制约 180 行同类脚手架（`outputDir`/`readRevision`/`stateDir`、`pageFor`、`signInOnce`、`settle`、`capture`、`writeManifests`、`waitFor*`），差异是各票默认 `stateDir`、`waitFor` 集合与少量 route mock。抽 `e2e/evidence/capture-helpers.ts` 类型上可行，但会同时改动 4 条已验证的采集流水线，并要求重采全部证据才能证明无回归；本次目标是冻结基线，采集脚本回归会直接污染证据。因此**接受这处工具重复**：仅 test-only、opt-in（`CAPTURE_EVIDENCE=1`）、不进入产品行为面。后续若新增第 5 条采集线，应先抽 helper、再用同一 PNG 对比验证旧线不变。本次未扩大重复面。

### 17.3 复采证据、检查与残差

- 复采：`CAPTURE_EVIDENCE=1 EVIDENCE_OUT=/tmp/…/recapture` 在 `60aa694` 的生产构建上运行 `capture.spec.ts`（`flock` 串行，3.1 分钟，144 张）。未启用 `CAPTURE_ERROR_ROUTE`/`CAPTURE_LOADING_ROUTE`，因此 8 张 `error__*`/`loading__*` 未重采；这些边界页本次零改动，`final/main` 证据继续有效。
- 对比：`node .scratch/web-style-system/scripts/png-diff.mjs`（tolerance 0）逐张对比 `evidence/before/`。**144 张中 137 张逐像素相同**；**7 张为 AA-only 残差**：Ticket 07 已记录的 6 张（ai-replace 24 px/Δ1、note-draft 79 px/Δ7、reply-draft 91 px/Δ7，各 zh-CN/en，数值与 §16.5 完全一致），加上 **1 张新的 2 像素残差** `desk-tickets-empty__zh-CN__1440x1000__admin.png`（搜索框清除图标字形，`(1134,153)` 两像素，Δ1/Δ5；3 次独立复跑彼此逐字节相同，出现在 11 % 强调环由单层 shadow 改为 ring 图层栈的同一聚焦输入框状态，属确定性 AA 而非随机漂移，无几何/颜色/文本变化）。未使用容忍阈值，未改动 before。
- 完整结果：`evidence/review-fixes/diff-summary.tsv`（144 行）与 `residual-deltas.txt`（7 张的通道直方图）；受影响面的 52 张 PNG 同目录保存，说明见 `README.md`。
- 检查：`lint` 0 error/15 既有 warning；`typecheck` 7/7；`test` 全绿；`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` 4/4；聚焦 Playwright 9 个 spec 全绿（日志在 `evidence/review-fixes/checks/`）。

## 18. 交互态回归修复（2026-11-18，用户验收反馈）

Ticket 07 的冻结基线覆盖了默认/空/错误/弹层等状态，但 **hover / press / 键盘 focus** 只做了源码核对，没有逐控件截图（§16.9、review §11 G1）。用户在验收时指出四处交互外观问题，本次逐一复现、定位并修复。证据：`evidence/interaction-fix/`。

| # | 用户现象 | 实测根因 | 处置 |
| --- | --- | --- | --- |
| 1 | 工单列表筛选下拉框获取焦点后边框不对 | 迁移用 utility `outline-none` 抵消旧 `.ticket-status-select:focus { outline: none }`，但 `globals.css` 的**未分层** `button:focus-visible { outline: 2px solid … }` 优先于 `@layer utilities`，键盘 focus 时在 3px 强调环外再多一圈 2px outline | `components/ui/select.tsx` 的 `field` variant 补 `focus:outline-none!`；列表与详情共用该 variant |
| 2 | 状态标签点击后/hover 时样式不对 | Tailwind 声明顺序中 `hover:` 晚于 `aria-pressed:`，已选中的 chip 在 hover 时被 `hover:bg-card hover:text-foreground` 覆盖成浅底深字；旧 `.ticket-list-filter[aria-pressed="true"]` 位于 `:hover` 之后，因此旧实现是“选中态优先” | `ticket-status-filters.tsx` 增加 `aria-pressed:hover:border-foreground aria-pressed:hover:bg-foreground aria-pressed:hover:text-white` |
| 3 | 工单详情右侧下拉框 focus 边框不对 | 同 #1（同一 `field` variant） | 同 #1 |
| 4 | 左侧菜单「知识库」hover 效果不对 | ghost `Button` 自带 `hover:bg-muted`；迁移时已用 `hover:bg-transparent` 抵消，实测与基线一致。用户所见来自旧的 `.next` dev 缓存（提供迁移前 CSS、JSX 已是新代码） | 不改代码；补回归断言锁定“hover 背景保持透明” |
| 5 | 中英文切换 hover 到已选中项变白、文字不可见 | 同 #2：`aria-pressed:bg-foreground aria-pressed:text-white` 被后生成的 `hover:bg-muted hover:text-foreground` 覆盖 | `language-switch.tsx` 两个按钮补 `aria-pressed:hover:bg-foreground aria-pressed:hover:text-white` |
| 6 | 工单列表下拉框选中选项、下拉收起后仍是粗边框 | `field` variant 用 `:focus`，Base UI 在关闭弹层后把焦点还给 trigger，3px 强调环常驻；知识库 Select 用 `:focus-visible`，鼠标选择后只留细边框 | `select.tsx` 的 `field` variant 改为 `focus-visible:border-ring` + `focus-visible:ring-[3px] focus-visible:ring-ring/[0.11]`；键盘 focus 仍显示强调环，鼠标选择后与知识库一致（细 `#c9d1cb` 边框、无 ring） |
| 7 | 深色系统的浏览器里，工单下拉框背景半透明、状态标签 hover 呈浅粉底 | shadcn `base-nova` 组件自带 `dark:` 工具类，Tailwind v4 的 `dark:` 默认跟随 `prefers-color-scheme`；迁移前旧 CSS 用不透明 `background: var(--surface)` 覆盖，迁移后这些 `dark:` 生效 | `globals.css` 增加 `@custom-variant dark (&:where(.dark, .dark *));`。产品是浅色专用（DESIGN.md），代码中不存在 `.dark`，因此所有 `dark:` utility 永久失效；无需逐个删除 shadcn 上游类 |

**证据与验证（#1–#5）**：在冻结基线 `d554e88` worktree 与修复后的工作树上，用同一浏览器、视口、真实 API 与同一操作序列采集 7 组裁剪图（语言切换选中/未选中 hover、状态标签选中 hover/点击后、列表与详情下拉框键盘 focus、知识库 hover）。`png-diff.mjs` tolerance 0：**7 组全部 `differingPixels = 0`**。说明见 `evidence/interaction-fix/README.md`。

**新增回归测试**：`apps/web/e2e/ticket-select-focus-state.spec.ts`（生产构建、隔离测试库）断言：
- 已选中语言按钮 hover 后仍为 ink 底/白字，未选中项 hover 为 surface-2 底/ink 字；
- 已选中状态标签 hover 后保持 ink 底/白字，点击另一标签后新选中项在 hover 下同样保持 ink；
- 列表与详情下拉框键盘 focus 时 `outline-style === "none"`、边框为 accent 色；
- 知识库 hover 背景保持 `rgba(0, 0, 0, 0)`。

**#6/#7 验证**：在真实系统深色偏好下（Playwright `colorScheme: "dark"`）实测修复前 `select` 背景为 `oklab(… / 0.3)`、chip hover 为 `/ 0.5` 的半透明灰，修复后均为 `rgb(255, 255, 255)`；鼠标选择后 trigger 的 `box-shadow` 为 `none`、边框为 `rgb(201, 209, 203)`，与知识库 Select 完全一致；键盘 focus 仍为 accent 边框 + 3px 11% 环。截图见 `evidence/interaction-fix/after/dark-scheme-*.png`。回归测试同时断言深色偏好下的不透明背景、鼠标选择后的细边框和键盘 focus 的单环。

**诊断记录（非代码缺陷）**：本地 `next dev` 复用旧 `.next` 缓存时会提供迁移前 CSS，表现为品牌面板消失、多数 hover/focus 失效。`rm -rf apps/web/.next` 后恢复正常，生产构建与全部证据不受影响。该约束应写入本地排障说明；不是 `globals.css` 或组件的回归。

## 19. 终审第二轮修复（2026-11-18，暂缓验收项）

独立评审以 `d554e88..ab5597e` 为范围提出 6 项。逐项处置如下。

| # | 评审项 | 处置 | 证据/验证 |
| --- | --- | --- | --- |
| 1 | [P2] 采集脚本省略 `EVIDENCE_OUT` 时会写回 `evidence/before` | 新增 `apps/web/e2e/evidence/output-dir.ts`：`capture.spec.ts` 的默认目标为 `before` 时强制要求 `EVIDENCE_OUT`；任何解析到 `evidence/before/` 的路径默认拒绝，只有显式 `CONFIRM_BEFORE_OVERWRITE=1`（仅用于有记录的重新基线）才放行；同时禁止写出 evidence 根目录。`capture-ticket-04/05/06` 与 `primitives` 也统一走该函数。非采集模式（`CAPTURE_EVIDENCE!=1`）返回 `/tmp` 占位路径，保证普通 `test:e2e` 不接触证据目录。 | 冻结的 152 张基线 SHA-256 未变；模块在普通套件仍被跳过 |
| 2 | [P2] 重复配色/阴影绕过语义 token | 登录品牌区三处图标容器 → `border-brand-panel-tile-line bg-brand-panel-tile`；侧栏两级导航选中底 → `bg-sidebar-active`；Dialog 阴影 → `shadow-dialog`。`globals.css` 新增 `--brand-panel-tile`(6%)、`--brand-panel-tile-line`(8%)、`--sidebar-active`(8%)、`--elevation-dialog`(0 22px 70px / 22%) 及 `@theme` 映射，数值与迁移前字面量完全一致。 | 实测：tile `rgba(255,255,255,0.06)` / 边框 `0.08`、选中导航 `0.08`；登录页与详情断点补采对照为 0 |
| 3 | [P3] `png-diff.mjs` 在容差下丢失精确计数 | 摘要新增 `exactDifferingPixels` / `exactDifferingRatio` / `maxChannelDelta`，保留 `overTolerancePixels` 与兼容字段 `differingPixels`；diff 图对任何精确差异着色。 | 已知 AA 对：tolerance 255 时仍报告 79 个精确差异像素、最大通道差 7（此前为 0） |
| 4 | [P2] 全局重定义 `dark:` 改变了知识库控件 | **保留全局修正并明示确认**：冻结基线未定义深色主题，`dark:` 是 Tailwind v4 跟随系统偏好的框架兜底，而非设计态。浅色模式下知识库搜索框前后逐像素一致（0 差异）；仅在深色系统偏好下，搜索框由 `oklab(… / 0.3)` 变为透明，与全站其余控件的浅色设计一致。若需深色系统旧表现，应另立主题任务，不能恢复媒体查询兜底。 | `evidence/final-addendum/{before,after}/desk-knowledge-search-{light,dark}*.png`；浅色 0，深色 18,628 px（有意） |
| 5 | [P2] 验收证据未覆盖当前版本；部分场景只有 after | 新补 `evidence/final-addendum/`：登录 619/620/621（zh）与 620（en）、退出登录提交中、工单详情 1025/1024/1023、821/820/819、621/620/619、知识库浅/深色搜索框；before 与 after 同为 production 构建、同一 API/数据/操作序列。`review.md` §1.1 增补证据批次→版本映射。 | 17 对：14 对 0；login 620(zh) 9 px/Δ1、detail 1025 256 px/Δ2 为 AA；logout pending 在 reduced motion 下 0；知识库深色为有意变更 |
| 6 | [P3] 登录页 hover 与光标回归 | 已选演示账号 hover → `hover:border-input! hover:bg-muted!`（旧 `:hover:not(:disabled)` 的更高特异性语义），恢复灰底灰边；演示账号、登录提交、密码显隐补 `cursor-pointer`。 | 实测与基线一致：选中 hover `rgb(247,248,246)` / `rgb(201,209,203)` / `cursor:pointer`；提交与密码按钮 `pointer`；补采登录页 0 差异 |

### 19.1 采集与验证说明

- `before` 与 `after` 都用 **production standalone**，避免 Next dev 指示器/编译差异污染对照；API 使用独立 `4001` 端口与 `WEB_ORIGIN=http://localhost:3401`，开发库经 `db:migrate` + `seed:demo` 重建。
- 退出登录提交中首次采集有 127 px 差异，来源是 spinner 旋转相位；改用 `reducedMotion: "reduce"`（基线同样尊重）后为 0。动态区域不应以静态截图互相比较，后续采集保留该设置。
- 新增回归断言位于 `apps/web/e2e/ticket-select-focus-state.spec.ts`：登录选中账号 `hover` 灰底/灰边与三个按钮的 `pointer` 光标、深色偏好下控件保持浅色、鼠标选择下拉后细边框、键盘 focus 单环、选中标签 hover 保持 ink。

## 20. 终审第三轮修复（2026-11-18）

| # | 评审项 | 处置 | 验证 |
| --- | --- | --- | --- |
| 1 | [P2] 符号链接可绕过冻结基线保护 | `output-dir.ts` 在 `mkdir` **前后**都解析真实路径（对不存在的尾段使用最近存在祖先的 `realpath` 再拼接），并据此判断是否在证据根内、是否落入 `evidence/before/`；显式 `..`、绝对路径、指向 before 的链接、指向根外的链接（含“链接目录/子路径”）全部拒绝 | 临时目录实测：`link-before`、`link-out`、`link-out-dir/nested` 均被拒绝；正常路径通过；符号链接已清理 |
| 2 | [P3] bbox 混用精确/超阈值口径 | `bbox` 只覆盖超阈值像素；新增 `exactBbox` 覆盖任何通道差异；diff 图仍对精确差异着色 | 已知 AA 对 `--tolerance 255`：`overTolerancePixels=0`、`bbox=null`，同时 `exactDifferingPixels=79`、`maxChannelDelta=7`、`exactBbox` 有值 |
| 3 | [P2] 17 对补采无法按交接复跑 | 提交 `apps/web/e2e/evidence/capture-addendum.spec.ts` 与专用 `addendum.config.ts`（不启动普通 E2E webServer、不重播种）；`final-addendum/README.md` 补齐服务、迁移、seed、API 4001、两个版本的构建/启动、两次采集与逐对比对的完整命令；`review-fixes/README.md` 的 `/tmp` 示例改为证据根内的新目录 | 用提交的 spec 对当前版本重新采集到 `verify/`：17 对中 16 对逐像素一致，登录 1440 与详情 1025 为 1–2 px/Δ1 的 AA 抖动；`measurements.json` 统一为新 spec 的输出格式；`verify/` 已删除 |

说明：AA 计数每次运行会有 1–2 px 抖动（字形光栅化），已写入 `final-addendum/README.md`；两轮重算均落在既有 AA 结论内，冻结基线与 `after/` 未重写。

## 21. 终审第四轮修复（交接命令，2026-11-18）

| # | 评审项 | 处置 | 验证 |
| --- | --- | --- | --- |
| 1 | [P2] 文档中的复跑命令会覆盖已提交的补采证据 | `final-addendum/README.md` 的复跑流程改为每次生成独立目录 `final-addendum/rerun-<UTC 时间戳>/{before,after}`，只比较该批次；明确 `before/`、`after/` 是存档、不得重写；`review-fixes/README.md` 仍使用证据根内的新目录。 | 文档不再引用存档目录作为输出；冻结与存档证据未变 |
| 2 | [P2] 干净检出时环境不完整、工单不固定 | README 补齐：先 `install` 与 `contracts`/`db` 构建，再用 `test:services:down`+`up` 新建隔离库、迁移，通过 `tsx src/demo/seed-cli.ts` 写入演示数据（不依赖已经构建的 API dist），API 使用隔离库/Redis 与显式 `BETTER_AUTH_SECRET`；采集脚本不再取“列表第一条”，改为按稳定主题 `旧邮箱无法收到登录验证码`（`recovery-email` fixture）定位详情，支持 `ADDENDUM_TICKET_ID`/`ADDENDUM_TICKET_SUBJECT` 覆盖；测试超时提高到 120s。 | 用更新后的 spec 对当前版本再次采集到独立目录：与已提交 `after/` 相比 **15/17 逐像素一致**，其余为既有 AA（登录 1440 9 px/Δ1、详情 1025 156 px/Δ1）；复采目录已删除 |
| 3 | 独立复核结果需与存档分开 | 新增 `evidence/final-addendum/RERUNS.md`，记录终审使用新建隔离 PG/Redis + 独立输出目录的两版重采结果（14/17 一致；登录 620px 9 px/Δ1；详情 1025px 42 px/Δ4；深色偏好差异为已接受策略），并注明不改动存档与冻结基线。 | 记录与 `README.md` 的单侧复采表分开；原始日志路径标注为临时 |

说明：工单显示编号 `SD-xxxx` 随数据库序列变化，不能作为固定键；已在 README 与脚本注释中说明。两版对照必须在同一数据库状态上采集。

## 22. 终审第五轮修复（采集脚本与交接命令，2026-11-18）

| # | 评审项 | 处置 | 验证 |
| --- | --- | --- | --- |
| 1 | [P2] 采集脚本仍可覆盖存档：注释示例写 `final-addendum/before`，省略 `EVIDENCE_OUT` 默认写 `final-addendum/after` | `resolveEvidenceOut` 现在支持“无默认值”调用：`capture-addendum.spec.ts` 不提供默认目录，缺少 `EVIDENCE_OUT` 直接报错；守卫新增存档目录列表（`final-addendum/before`、`final-addendum/after`），无论显式/默认/符号链接解析后落入都拒绝；脚本头注释改为 `rerun-<timestamp>` 示例。 | 实测：省略 `EVIDENCE_OUT` 拒绝；`final-addendum/before`/`after` 拒绝；指向存档的符号链接拒绝；`final-addendum/rerun-test/before` 允许（测试目录已删除） |
| 2 | [P2] 交接命令无法直接执行：`BETTER_AUTH_SECRET=<…>` 非法、`RUN` 不跨终端 | README 复跑流程改为**同一终端**的完整脚本：用 Node 生成 32 字节十六进制本地密钥；`RUN`/密钥/URL 全部 `export`；API 后台启动并轮询健康检查；基线与当前版本分别构建、启动、采集、结束；最后只比较 `$RUN` 内输出；补充工作树清理与端口占用提示。 | 代码块通过 `bash -n`（exit 0）；命令均为可执行的单 shell 流程，不再依赖“另开终端”继承变量 |
| 3 | 独立复核需继续分开记录 | `RERUNS.md` 追加第四轮复跑（`d554e88` vs `916952c`，14/17 一致，其余 3 对与上轮相同；首次误用 4410 构建的说明）。 | 与存档批次分离；未改动存档与冻结基线 |

## 23. 终审第六轮修复（版本切换与原子输出，2026-11-18）

| # | 评审项 | 处置 | 验证 |
| --- | --- | --- | --- |
| 1 | [P2] 切换版本时 `$!` 只是包装进程，旧 Web 仍占用 3401，after 可能采到基线 | README 的复跑流程改为直接 `exec node .next/standalone/apps/web/scripts/start-server.mjs` 启动，`$!` 即实际监听进程；新增 `start_web`/`stop_web`：启动后轮询 `ss -ltnp 'sport = :3401'` 确认**监听 PID 等于 `$!`**；停止后等待进程退出并轮询端口释放，任一条件不满足即中止，不会继续采集。流程要求 `ss`（iproute2）。 | 实测：启动后端口归属为 `$!`；停止后 `/login` 变为 connection refused；再次启动由新 PID 占有端口。旧版 200/EADDRINUSE 的竞态被关闭 |
| 2 | [P3] 已存在目录中的文件符号链接可沿链接写回存档 | `resolveEvidenceOut(..., { fresh: true })` 对 addendum 采集**独占创建**批次叶目录：目录已存在直接拒绝（`measurements.json` 指向存档的符号链接场景因此不可达）；父目录允许递归创建，随后 `realpath` 复核。 | 实测：预置 `attack-test/measurements.json -> 存档` 被拒绝；全新目录首次允许、第二次拒绝；测试目录已删除 |

## 24. 终审第七轮修复（采集脚本启动，2026-11-18）

| # | 评审项 | 处置 | 验证 |
| --- | --- | --- | --- |
| 1 | [P2] 独占创建在模块顶层，Playwright 发现与 worker 二次加载模块时以“目录已存在”失败 | `resolveEvidenceOut(undefined, { fresh: true })` 移入 `test(...)` 回调，并删除回调内重复的 `mkdirSync`；模块顶层不再触碰文件系统，存档/符号链接保护保持不变。 | 用专用 config 与全新路径执行：测试正常启动并完成 18 个文件（0ms 失败消失）；与存档 `after/` 对比登录 9 px/Δ1（既有 AA）、详情 1024 为 0；测试目录已删除 |
| 2 | 顺带修复 | 采集脚本的 locale Cookie 域改为从 `ADDENDUM_ORIGIN` 推导，不再硬编码 `localhost`，便于 `127.0.0.1` 等来源复跑。 | 以 `ADDENDUM_ORIGIN=http://127.0.0.1:3401` 实测通过 |

说明：该失败只影响重新采集；已归档的两版对照仍有效，存档与冻结基线未改动。
