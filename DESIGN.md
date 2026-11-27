# Support Desk Lite 视觉设计规范

本文件维护全产品共享的视觉与交互原则，是已确认视觉设计的权威规范。业务范围以 [Final Spec](.scratch/support-desk-mvp/spec.md)及对应功能的 [Knowledge Base & RAG Spec](.scratch/knowledge-base-rag/spec.md)、[Agent Management Spec](.scratch/agent-management/spec.md) 为准。工程边界遵循 [AGENTS.md](AGENTS.md)和[架构说明](docs/architecture.md)，领域用语遵循 [GLOSSARY.md](GLOSSARY.md)。页面参考、共享资源和验收方式见[当前原型与验收](#当前原型与验收)。

## 样式与组件基础

- Tailwind CSS v4 是项目统一的 CSS 样式技术方案，正式 Next.js 页面与独立 HTML 原型均采用；页面布局使用 Tailwind CSS v4。
- shadcn/ui 是正式 Next.js Web 应用默认的通用 UI 基础组件方案。Button、Input、Textarea、Select、Dialog、Tabs、Badge、Table、Card、Dropdown Menu 等常规组件默认采用其已有实现，避免重复开发。
- 工单时间线、AI 分析面板、工单信息区等业务专属组件按实际需求组合 Tailwind CSS 与 shadcn/ui，不要求所有 React 组件都来自 shadcn/ui。
- shadcn/ui 是组件实现方案，不锁定默认视觉风格；组件外观依据用户确认后的规范调整。不提前建立独立共享 UI 包或复杂组件抽象体系。
- 独立 HTML 原型参考 shadcn/ui 的组件结构、视觉状态与交互习惯，不要求安装或运行真实 React 组件。考虑后续转换为 shadcn/ui React 组件的可行性，同时保留正常视觉探索空间；不为原型修改 Next.js 依赖或构建配置，正式 React 实现由后续 Codex 接手。
- Lucide 是默认图标体系，保持线条、尺寸与文字对齐方式一致，不随意混用图标库；正式 React 实现按需使用 lucide-react。
- 独立 HTML 原型仅加载 Tailwind CSS v4 浏览器版，不安装或运行 React 版 shadcn/ui、Base UI 或 Lucide。正式 Next.js 应用采用 shadcn/ui 的 Base UI 组件方案，并按页面实际使用的组件引入依赖。

## 主题与视觉层级

- 优先使用语义化 CSS 变量及 Tailwind 主题机制管理设计 Token，兼容 `apps/web/src/app/globals.css` 中的变量及 `@theme inline` 映射方式，避免各页面重复硬编码配色；不提前建立复杂 Token 系统或通用样式框架。
- 现有 `--background`、`--foreground` 和字体变量是技术起点。需要时按实际组件补充表面、边框、强调、反馈和焦点等语义变量，不预建完整 token 库。
- Starter 的 `starter.css`、默认颜色和页面装饰不是产品视觉约束；正式设计可替换其表现，不叠加另一套互相竞争的全局样式。
- 通过文字层级、留白、分组和对齐建立阅读顺序；强调色用于关键动作与信息，避免所有面板同时抢占注意力。
- 状态、优先级和系统反馈使用一致的语义表达。颜色必须与文字或图标配合，不以颜色作为唯一判断依据。
- 本轮确认浅色主题；深色侧栏仅属于工作台导航，不构成完整双主题产品。

## 两个界面的共同语言

- Customer Portal 与 Support Desk 采用相同的 Tailwind CSS v4 和 shadcn/ui 技术基础，共享字体层级、配色语义、组件形态、图标和反馈方式，不分裂成两套视觉系统。
- Customer Portal 采用轻量导航、清晰主线和较舒适的阅读密度，让表单与对话易于理解。
- Support Desk 采用侧边导航和较高的信息密度，优先支持列表扫描、对话处理与辅助信息并读；紧凑不应牺牲文字可读性和操作空间。
- 同一字段、动作或组件在不同页面使用一致的名称和视觉含义；布局可随使用场景调整。

### 双语界面与状态文案

- 原型业务页提供右上角「中 / EN」切换，默认中文，选择保存在浏览器本地。需要直接指定语言时，在具体 HTML 页面使用 `?lang=en` 或 `?lang=zh`。
- 上述默认语言、本地存储和查询参数仅为 HTML 原型评审手段；正式应用的 Cookie、Accept-Language、next-intl、URL 不变和服务端首屏要求以 [Spec](.scratch/support-desk-mvp/spec.md#confirmed-ui-internationalization-scope-and-architecture)为准。下述“沿用行为”指控件视觉与交互，不要求复制原型运行机制。
- 切换只影响界面文案、帮助说明、按钮、提示和系统状态；工单标题、对话、内部备注与 AI 生成内容保持原始语言，不做自动翻译。演示账号姓名保持原文。
- 工单状态在中文界面使用「待处理 / 进行中 / 待客户回复 / 已解决 / 已关闭」，英文界面使用「Open / In Progress / Waiting Customer / Resolved / Closed」；列表筛选、表格徽标、详情状态、状态下拉与状态变更记录一致使用该映射。
- 语言切换沿用页面现有控件形态，包含可见的选中态、键盘焦点与 `aria-pressed`；正式 React 实现沿用相同行为，不改变业务状态值或数据内容。

## 组件与状态反馈

- 按需统一按钮、表单、筛选控件、列表或表格、徽标、消息时间线、面板及必要弹层的表现，先满足现有页面再提炼复用。
- 明确主操作、次操作及危险操作的层级；图标按钮必须有可理解的名称。弹层只用于确实需要聚焦处理的内容。
- 可交互组件覆盖默认、悬停、键盘焦点、选中、禁用、提交中和错误等适用状态，避免布局随状态切换跳动。
- 表单标签持续可见，错误靠近对应字段；保留用户输入，并提供明确的修正提示。
- 加载、空内容、操作成功和失败使用明确且适度的反馈。持续错误或需要用户采取动作的信息不只依赖短暂提示。
- 只读展示与可编辑状态清晰区分。业务状态导致的禁用操作应说明原因。完整业务模式与演示模式保持相同视觉语言，部署模式限制的反馈见[演示模式交互](#演示模式交互)。
- 消息类型和 AI 建议信息以清晰标签、容器层级等方式区分，不只依赖底色；具体可见性和可执行动作由 Spec 决定。

### 登录提交与跳转（2026-11-04 确认）

- `/login` 按服务端 `BUSINESS_READ_ONLY` 配置呈现两种登录方式：完整业务模式的邮箱、密码为空且不显示演示账号；公开只读 Demo 保留预填账号和演示账号卡片。两种模式都通过原有认证提交、会话检查与角色跳转流程，API 继续负责执行公开只读写入边界。文案、双语表单及响应式参考见 [客服管理登录票据](.scratch/agent-management/issues/06-use-deployment-appropriate-sign-in.md) 与其[两种登录原型](prototypes/login-full.html)、[公开 Demo 原型](prototypes/login.html)。
- 演示账号卡片只填充邮箱、密码；点击「登录」才开始认证。切换账号通过工作台退出后重新选择。
- 从提交直到目标页面完成跳转，表单和账号选择保持锁定，显示当前语言的「正在登录…」或跳转反馈。不得在会话刚建立时将表单替换为「进入工作台 / 退出登录」两个按钮，也不得在登录时显示「正在退出」。失败时显示明确错误并恢复可操作的登录状态。
- 已有有效会话访问登录入口时，显示会话检查或跳转反馈并自动进入默认页，不开放账号选择窗口。Agent/Admin 默认进入 `/desk/overview`，Customer 进入 `/portal/tickets`；直接访问有权限的工单列表和详情保留目标。
- 产品规则及验收见 [Spec](.scratch/support-desk-mvp/spec.md#confirmed-login-flow-and-default-landing) 和 [Ticket 18](.scratch/support-desk-mvp/issues/18-login-navigation.md)。沿用现有布局、控件与双语规范，不新增概览视觉方案。
- 登录 HTML 模拟表单提交，员工账号去往[概览](prototypes/desk-overview.html)，客户账号去往[门户工单列表](prototypes/portal-tickets.html)。会话检查、API 错误、角色视图和跳转完成时序在正式应用中验收。

### 演示模式交互

- 客户门户与客服工作台在共享导航显示一个「演示模式」或 `Demo Mode` 标识，窄屏也能找到。业务页面复用既有表单、编辑器和确认弹窗。
- 访客到达最终提交动作时，在当前操作区域或已打开的弹窗内展示「演示模式下无法执行此操作」或 `This action is unavailable in demo mode.`。用可见文字呈现，并让辅助技术感知反馈。保留输入和弹窗，键盘提交与点击一致。即时生效的操作在触发时使用同一提示。
- 已关闭工单等业务状态沿用各自的控件和反馈。角色范围、数据边界和提交规则见 [Demo Mode Spec](.scratch/demo-mode/spec.md)。现有 HTML 用于对照正常操作路径，演示模式的提交反馈在正式应用测试环境中验收。

## 响应式与可访问性

- 宽屏允许信息并列，窄屏按阅读与操作优先级重排或折叠；避免将桌面多栏布局直接等比例压缩。
- 列表和表格在窄屏保持关键信息可读；必要的横向滚动限制在对应容器，避免整个页面溢出。
- 处理长标题、长消息、中英文混排与内容增多的情况；不得用截断隐藏完成当前操作所需的信息。
- 使用语义化结构、关联的表单标签和合理标题层级；所有操作可通过键盘完成，焦点清晰可见。
- 弹层具有合理的焦点进入、关闭与返回行为；动态反馈兼顾辅助技术，不能只通过悬停提供必要信息。
- 以 WCAG AA 对比度为基本目标，操作目标留有足够点击空间；尊重减少动态效果的系统偏好，动画不阻塞操作。

## 已确认视觉系统

用户已于 2026-11-02 确认 P0 HTML 原型。以下内容是已确认的正式设计规范，也是视觉决策的权威来源；具体实现参考与落地边界见本节末尾。

### 字体与排版

- 字体：`Geist` 用于拉丁字符与数字，`Geist Mono` 用于工单号、时间、计数；中文回退顺序为 `PingFang SC`、`Hiragino Sans GB`、`Microsoft YaHei`、`Noto Sans SC`。
- 正文基准 16px / 1.65；页面标题约 22–28px，面板标题 13.5–17px，辅助信息 11.5–13.5px。
- 仅深色侧栏和登录左侧品牌区使用 `-webkit-font-smoothing: antialiased`；其余区域保持默认字体渲染。

### 色彩 Token

- 纸面/表面：`--paper:#f4f6f4`、`--paper-deep:#ecefeb`、`--surface:#ffffff`、`--surface-2:#f7f8f6`、`--surface-3:#eef1ed`。
- 文字：`--ink:#13181b`、`--ink-2:#39454a`、`--muted:#556267`、`--muted-2:#667277`。
- 边框：`--line:#e1e6e1`、`--line-soft:#ebeeea`、`--line-strong:#c9d1cb`。
- 品牌/AI/处理中：`--accent:#0d6b5c`、`--accent-strong:#095547`、`--accent-ink:#084f43`、`--accent-soft:#e7f2ee`、`--accent-line:#c9e2da`。
- 状态语义：Open `#1e4fc2`；In Progress `#0d6b5c`；Waiting Customer `#865a05`；Resolved `#126a42`；Closed `#4d5a60`；错误与 High 优先级 `#a62a1f`。每类状态同时配文字与圆点/形状。
- 上述状态语义色与阴影已映射为 `globals.css` 的 Tailwind 语义 Token：`info`、`success`、`warning`、`danger`、`closed`（各含 `-soft`、`-line`）及 `shadow-1`、`shadow-2`。页面通过 Tailwind 工具类引用，不重复硬编码颜色或阴影值。
- 深色侧栏：`--sidebar:#12181b`、`--sidebar-2:#1b2327`、`--sidebar-ink:#dbe3e5`、`--sidebar-muted:#8d9ba0`、`--sidebar-line:#2b3539`。

### 形状、阴影与动效

- 圆角：`--radius-sm:7px`、`--radius:10px`、`--radius-lg:14px`；徽标为胶囊形，标签与小控件 5–7px。
- 阴影：`--shadow-1: 0 1px 2px rgba(19,24,27,.04), 0 1px 1px rgba(19,24,27,.02)`；`--shadow-2: 0 10px 28px rgba(19,24,27,.07), 0 2px 6px rgba(19,24,27,.04)`。
- 动效：主过渡 160ms，曲线 `cubic-bezier(0.2,0.7,0.3,1)`；尊重 `prefers-reduced-motion`。

### 布局与响应式

- Support Desk：236px 深色侧栏 + 主内容；列表最大宽度 1480px；详情主列 `minmax(0,1fr) 368px`，最大宽度 1480px。
- Customer Portal：导航与主内容容器最大宽度 1080px（含左右各 24px 内边距，内容区最大 1032px）。详情区域整体最大宽度 940px，居中于内容区；详情网格为「主列 + 20px 间距 + 264px 侧栏」，宽屏下主列最大约 656px；1120px 断点下侧栏为 240px（主列约 680px），1024px 以下改为单列。创建页在主内容区内为「主列 + 20px 间距 + 296px 辅助列」。
- 登录：左右双栏，右侧表单卡片最大 392px；1080px 以下折叠为单栏。
- 断点：1240px、1120px、1080px、1024px、820px、620px。工作台在 1024px 以下将侧栏改为抽屉；门户详情在 1024px 以下改为单列、620px 以下侧栏信息块再改为单列；创建页在 1024px 以下改为单列。
- 窄屏按阅读和操作优先级重排，不直接等比压缩桌面多栏。

### 组件与图标

- 图标使用 24×24 viewBox、1.75 描边、圆角线帽的线性图标。HTML 原型由 `icons.js` 生成内联 SVG，正式 React 实现使用 Lucide。
- 按钮、输入框、下拉、弹窗、标签页、徽标、表格、卡片、下拉菜单按 shadcn/ui 的结构与状态实现；原型保持相同形态，不安装 React 依赖。
- 状态、优先级、公开回复/内部备注同时用文字、圆点/形状和颜色表达。Closed 状态保留明确的关闭说明，并按业务规则限制写入。
- AI 建议与正式字段分开呈现；人工确认后的字段显示确认状态，AI 不再覆盖。

### 规范来源与落地边界

视觉与交互细节发生冲突时以 `DESIGN.md` 为准。产品范围、业务规则及正式技术约束分别见 [Final Spec](.scratch/support-desk-mvp/spec.md)、[AGENTS.md](AGENTS.md)、[架构说明](docs/architecture.md)和相关 ADR。

- 正式 Next.js 主题在 `apps/web/src/app/globals.css` 将设计 Token 映射到 Tailwind CSS v4 与 shadcn/ui 的语义变量。页面使用 shadcn/ui 和 Lucide 实现本文的视觉与交互要求。

### 当前原型与验收

- `prototypes/` 中的 HTML 由 OpenDesign 维护，用于参考现有布局和可演示的交互。[演示入口](prototypes/index.html)直接跳转公开只读登录。各业务页见 [MVP 原型映射](.scratch/support-desk-mvp/spec.md#prototype-and-ticket-map)、[知识库原型映射](.scratch/knowledge-base-rag/spec.md#current-prototype-map)和[客服管理原型映射](.scratch/agent-management/spec.md#current-prototype-map)。
- 原型使用 Tailwind CSS v4 浏览器版。共享主题、业务交互、导航外壳、图标和翻译分别见 [theme.css](prototypes/assets/theme.css)、[app.js](prototypes/assets/app.js)、[shell.js](prototypes/assets/shell.js)、[icons.js](prototypes/assets/icons.js)、[i18n.js](prototypes/assets/i18n.js) 和 [i18n-extra.js](prototypes/assets/i18n-extra.js)。
- 在浏览器中用中文、英文及相关桌面和窄屏尺寸对照页面与可演示的交互。现有员工页主要使用固定 Admin 数据，客服管理侧栏入口另有模拟身份和部署模式的走查路径。旧的 `role`、`mode`、`state`、`ai`、`reply`、`index` 和 `id` 参数不会切换场景。真实角色与只读授权、已关闭及 AI、知识索引等状态按票据在正式应用的测试环境验收，可复用 [Web E2E](apps/web/e2e/)。原型使用虚构数据和本地模拟交互，正式业务行为以 Spec 为准。

### 客服管理原型

- [客服管理](prototypes/agent-management.html)沿用工作台侧栏入口，状态筛选使用「全部 / 已启用 / 已禁用」文字标签，关键词可与状态组合。桌面使用表格，窄屏使用单列账号列表，姓名、登录邮箱、状态和操作直接可见。工作台侧栏沿用窄屏抽屉。
- 新增和编辑使用表单弹层，重置密码使用独立弹层。新增成功清空关键词并回到「全部」，突出新账号。编辑、禁用及重新启用保留现有筛选，账号因此离开列表时在操作结果中说明。禁用使用危险操作确认，重新启用从行内触发。
- 禁用确认用于核对当前客服与操作影响。成功后显示实际释放数，入口打开工单列表并选中「未分配」负责人；[工单详情](prototypes/desk-ticket-detail.html)演示对应内部事件。原型的工单样例、`#unassigned` 和本地储存仅供走查，正式应用使用既有工单列表和分配规则。 [交接票据](.scratch/agent-management/issues/04-disable-an-agent-and-release-tickets.md)
- [完整业务登录](prototypes/login-full.html)和[公开只读登录](prototypes/login.html)分别提供两种表单的视觉参考。两页互链用于原型对照；正式应用在同一登录入口按服务端部署模式展示。完整业务登录文案面向所有可登录的账号，沿用现有认证失败反馈。 [登录票据](.scratch/agent-management/issues/06-use-deployment-appropriate-sign-in.md)
- 使用 [客服管理交互脚本](prototypes/assets/agent-management.js)、[客服管理翻译](prototypes/assets/agent-management-i18n.js)和[工单交接脚本](prototypes/assets/agent-handoff.js)定位可演示状态。原型内的模拟说明、演示重置控件与验证样例仅供评审。
- Ticket 01 的正式实现通过 `/desk/agents` 提供完整业务 Admin 的侧栏入口、账号列表、关键词与状态组合筛选、加载/错误/空目录/无匹配反馈；桌面显示表格，窄屏显示单列账号卡片，并为后续账号操作保留 Actions 区域。对照客服管理 HTML 原型检查了中英文桌面与窄屏布局；原型未覆盖的空目录、无匹配、加载和可恢复错误状态由应用测试环境验收。HTTP 授权、响应投影和筛选由 [Agent list integration](apps/api/src/agents/agent-list.integration.test.ts) 验收，Admin/Agent 页面流程由 [Agent Management E2E](apps/web/e2e/agent-management.spec.ts) 验收。
- Ticket 02 在客服管理页标题旁提供「新增客服」按钮，并沿用原型的居中表单弹层、姓名/登录邮箱/初始密码字段、逐字段校验、密码显隐、待提交与可恢复错误反馈。成功后关闭表单、清空关键词并选择「全部」，在账号列表突出新 Agent，并显示可使用初始密码登录的成功反馈。对照客服管理原型脚本的中英文文案和提交反馈；HTTP 通过 [Agent creation integration](apps/api/src/agents/agent-create.integration.test.ts) 验证授权、重复邮箱、事务回滚、实际登录、手动分配与 Round Robin，浏览器通过 [Agent Management E2E](apps/web/e2e/agent-management.spec.ts) 验证待提交、重复邮箱纠正、筛选重置和成功突出显示。
- Ticket 03 在每个账号行与窄屏账号卡片提供独立的「编辑」和「重置密码」操作。编辑弹窗预填姓名与登录邮箱，不展示密码；重置弹窗每次打开都清空新密码和确认字段。姓名-only 更新保留现有会话，改登录邮箱或重置密码会结束目标 Agent 的全部会话。编辑后保留当前 keyword/status 筛选；账号因此不再匹配时，在成功反馈中说明。HTTP 通过 [Agent edit integration](apps/api/src/agents/agent-edit.integration.test.ts) 验证角色/部署边界、全角色重复邮箱保护、Disabled 账号、历史姓名和多会话凭据边界；浏览器通过 [Agent Management E2E](apps/web/e2e/agent-management.spec.ts) 对照中英文编辑、筛选离开结果反馈与重置反馈。
- Ticket 04 在 Active Agent 的桌面账号行和窄屏账号卡片提供危险操作确认。确认说明所有未关闭工单会变为未分配且 Closed 保留原负责人，不展示估算数量；成功反馈显示实际释放数、当前筛选下的结果变化，并链接到既有未分配工单列表。释放事件由客服在工单时间线查看，Admin 可从该列表进入工单并使用既有 Assignee 控件分配给 Active Agent。真实浏览器验收使用 `workspace-export` 工单验证释放 1 张、时间线原因文案和后续手动分配；HTTP 集成覆盖生命周期、sessions、回滚/重试、客户事件投影、零释放、最后一个 Agent 及 RR/手动分配/关闭竞态。原型中的样例数据不改变该业务范围。
- Ticket 05 在 Disabled Agent 的桌面账号行和窄屏账号卡片提供「重新启用」动作，显示提交中状态；失败时账号仍保持可操作，成功反馈说明 Agent 可以重新登录并参与未来分配。重新启用保留关键词和状态筛选；当前 Disabled 结果不再包含该账号时说明原因，并提供切换到 Active 筛选的按钮。HTTP integration 验证旧 session 在重新启用后仍无效、当前凭证重新登录、原工单归属与事件不变、手动和 Round Robin 新分配恢复及指针保持；双语 Playwright 在窄屏验证待提交、失败重试、过滤离开反馈和 Active 结果。
- 用正式应用走查客服管理和两种登录流程前，启动关闭 Better Auth 限流的隔离 API，使用真实账号完成登录。 [隔离评审配置](docs/environment.md#客服管理评审与测试)

## 知识库与 RAG 已确认设计（2026-11-15）

原设计确认涵盖知识列表、文章阅读、Markdown 编辑、文章分类管理和工单知识回复建议。当前页面和状态覆盖见 [Knowledge Base & RAG Spec 原型映射](.scratch/knowledge-base-rag/spec.md#current-prototype-map)。

- 知识库沿用 Support Desk 外壳、字体、配色 Token、图标及控件体系；侧栏在「知识库」下呈现「文章 / 分类管理」二级导航，具体角色可见性遵守 Spec。分类管理指知识文章分类，不扩展工单分类管理。
- 知识页面主容器与工单列表保持一致，最大宽度 1480px，常规内边距为 `26px 28px 56px`；文章阅读卡最大宽度 780px，内边距 `28px 32px`。列表采用内容与元信息分列的卡片行，分类、可见性、发布和索引状态保持文字与语义样式共同表达。
- 知识列表在搜索框之前放置分类下拉，包含「全部分类」和现有分类及数量，Agent 和 Admin 均可见。工具栏下方的发布状态仅对 Admin 展示，包含「已发布 / 草稿 / 已归档」（Published / Draft / Archived）三个选项，默认已发布。工具栏提供常驻「重置」按钮，沿用工单列表页的 outline 样式，有筛选可重置时启用。使用现有 shadcn/ui、Tailwind Token、控件高度、焦点样式和下拉 hover 边框反馈。窄屏换行后保持分类下拉、搜索框和状态按钮组的顺序。当前 HTML 可演示这些筛选控件。筛选组合与重置语义见 [Ticket 12](.scratch/knowledge-base-rag/issues/12-article-publication-state-filter.md) 和 [Ticket 13](.scratch/knowledge-base-rag/issues/13-swap-knowledge-list-filter-controls.md)。
- 知识库页面沿用工作台顶部层级面包屑：文章列表为「知识库 / 文章」，文章阅读为「知识库 / 文章 / 文章标题」，编辑页为「知识库 / 文章 / 文章标题 / 编辑文章」，新建页为「知识库 / 文章 / 新建文章」，分类管理为「知识库 / 分类管理」。父级均可点击返回对应列表或文章，仅当前页使用 `aria-current="page"`；长标题在顶部栏内截断而不是撑破布局。
- 分类管理列表不再使用一个包住全部内容的外层卡片；新增表单、反馈与说明直接位于页面表面。每个分类行采用与文章列表行一致的卡片行样式（14px 圆角、card 背景、边框、阴影和 hover 边框反馈），操作按钮与窄屏单列布局保持可用。
- 编辑页为主编辑区与 300px 辅助列，列间距 16px；920px 以下转为单列。820px 以下主容器内边距为 `20px 16px 44px`，640px 以下阅读卡为 `20px 18px`，列表与分类管理行转为纵向排列；工作台侧栏继续遵守已有窄屏抽屉规则。
- Markdown 阅读正文参考 15px / 1.75，使用清晰的标题、列表、行内代码和代码块层级。编辑采用普通文本区及「编辑 / 预览」标签，保存状态、持续错误、冲突和不可发布原因均需可见，不能仅依靠短暂提示或悬停。
- 「保存草稿」与「发布已保存的草稿」是独立动作；未保存时发布禁用并解释原因。发布反馈与索引状态分别呈现，Internal 的索引不适用状态有明确文字。具体保存、发布、归档及权限行为以 Spec 为准。
- 工单知识回复面板沿用详情页的 AI 分组风格，区分处理中、就绪、知识不足和技术失败。建议区不展示参考文章、原文片段或引用标记。已成功的基础分析结果按 Spec 保留可见。

## 维护责任

- Codex 建立初始规范，记录已确认的技术与样式约束；OpenDesign 负责 UI/UX 设计、HTML 原型及本文件的视觉规范维护，可直接修改本文件。
- 用户确认视觉方案后，OpenDesign 将设计 Token、字体、颜色、间距、圆角、组件样式、布局和交互规则更新为正式规范，并保证与最终确认的 HTML 原型一致。
- OpenDesign 不得擅自修改已确定的技术栈与工程架构约束；视觉方案与工程约束冲突时，先向用户说明，不自行修改工程配置。
- 后续正式开发由 Codex 读取并遵循本文件及已确认的 HTML 原型，不擅自重新设计界面。
