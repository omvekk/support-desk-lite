# 05: Migrate ticket creation, details, conversation, and AI controls

**What to build:** Tailwind/shadcn versions of current creation and Customer/Support detail workflows, including confirmation dialogs and message tabs without draft or lifecycle regressions.

**Priority:** P0

**Blocked by:** [04: Lists and Overview](04-ticket-lists-and-overview.md). Read Tickets 01–03 evidence and shared-component records too.

**Status:** resolved

**Source:** [Full Spec](../spec.md), original MVP Tickets 03 and 05–12, and [19: Request feedback](../../support-desk-mvp/issues/19-request-action-feedback.md), plus knowledge-reply product rules where the AI panel includes them.

**Required reading:** Full effort Spec and linked engineering/product/design context, predecessor records, original workflow ticket completion records, current detail/conversation/analysis/creation components and their hooks. Inspect portal-ticket-new.html, portal-ticket-detail.html and desk-ticket-detail.html with mapped state scenarios/shared resources. Use Ticket 01 baseline for visual acceptance.

## Acceptance criteria

- [x] Migrate ticket-workflows.css across creation, details, fields/properties, timeline, composers, AI panels, notices, loading/error views and all responsive/state selectors. Remove the stylesheet/imports after every consumer migrates.
- [x] Adopt shared select treatment for detail, then delete ticket-select.css after verifying list and detail imports are gone. No duplicated local select styling system or moved legacy CSS.
- [x] Replace close-ticket and AI-draft-replacement native dialogs/callers with Ticket 02's shadcn primitive. Preserve intent, labels, visible errors, cancellation policies, pending dismissal locks, single-submit behavior, and focus return. Remove obsolete HTMLDialogElement refs/showModal/close coordination where no longer used.
- [x] Replace handwritten Public Reply/Internal Note tabs with shadcn Tabs, preserving independent page-session drafts and values across tab/locale/query refresh/polling. Ensure primitive mounting defaults do not clear drafts. Cancellation keeps Public Reply unchanged; confirmation replaces only the intended Public Reply draft, including existing knowledge-suggestion behavior.
- [x] Preserve creation validation/input retention, title/message contents, role-sensitive timeline and field/action visibility, status transitions, assignment, AI pending/ready/failed/confirmed states, manual retry, request spinners, Closed/read-only restrictions, and current API/query/form boundaries.
- [x] Compare zh-CN/en, Customer/Agent/Admin authorized variants, wide/narrow/breakpoints, long content, loading/error/empty, writes pending/success/failure, full/read-only and Closed. Include keyboard tabs, both dialogs, Escape/backdrop policies, focus return, repeated activation, and unsent-input retention. Use deterministic AI mocks; no live provider calls are needed.
- [x] Run four root checks and focused existing creation/messages/lifecycle/fields/assignment/AI-insertion/refresh-drafts/request-feedback browser regressions as applicable. Keep durable before/after and interaction evidence, update audit.md, and append results/gaps under Comments.

## Comments

- Published on 2026-11-17. This slice owns final deletion of shared ticket-select.css after the last consumer migrates.

## Completion comments

- **Status:** resolved on `style/05-workflows`（worktree `style-05-workflows`，基线 `e604a75` = Tickets 01–04 + 06 合并）。
- **Deletions:** `ticket-workflows.css`（1,593）+ `ticket-select.css`（35）= **1,628 行**；两个文件的 import 全部移除。`globals.css` 删除已无消费者的 `--danger`，保留 token/base/`.request-spinner`，新增本票迁移前计算值的 surface/错误/头像/骨架 token 与 `analysis-shimmer` keyframes（理由见 audit §15.3）。
- **Dialog/Tabs:** 关闭工单与 AI 替换草稿改用 `components/ui/dialog.tsx`（受控 `open`、pending 时 Escape 拒绝、backdrop 永不关闭、`DialogError`/`DialogFooter`、焦点进入/返回）；公开回复/内部备注改用 `Tabs` + `TabsPanel keepMounted`（面板即 RHF form）。`showModal()`/`close()`/dialog ref 同步全部删除；AI 确认框打开期间新增焦点守卫，避免 textarea 抢焦点。
- **Select:** 详情 4 个属性改用 `SelectTrigger variant="field"`；列表/详情 import 与文件删除，无本地 select 样式系统残留。
- **Preserved:** 创建校验/输入保留、标题与消息、角色化时间线与字段/动作可见性、状态转换与分配、AI pending/ready/failed/insufficient/manual retry、请求 spinner、Closed/只读、locale/轮询/刷新草稿、全部 API/query/form/cache 边界。动态 class（priority/analysis status/field state）改为显式映射。
- **Responsive:** inclusive `max-width` 用显式 media 复现；同一属性的多断点覆盖改为区间变体（821–1240、1121–1240、621–1024、821–1120），避免任意 media 生成顺序；1024px 既有 shell 缺陷按验证要求保留。
- **Evidence:** `.scratch/web-style-system/evidence/ticket-05/after/` 共 **105 张 PNG + manifest**（14 MiB）。与基线同名 **40 对**：**34 对 0 像素**；6 对为 composer 回复框圆角与两小段文字的 1 单位抗锯齿残差（79/91/24 px，弹层本身 0），明细见 audit §15.7。新增创建 validation/pending/failure（zh/en × 1440/390）、close dialog pending/error、AI replace cancel/confirm、AI pending/processing/insufficient/failed/retry、field confirmed/manual/pending/error、status/assignment pending/error、send pending 与 1025/1024/1023、821/820/819、621/620/619 探针。
- **Checks:** `lint` 0 error / 15 个既有 warning；`typecheck` 7/7；`test` contracts 33 + web 55 + api 142；`NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 turbo run build --filter=@repo/web --force` 通过。
- **Journeys:** `ticket-creation`、`ticket-detail-lifecycle`、`ticket-detail-messages`、`ticket-detail-refresh-drafts`、`ticket-fields`、`ticket-assignment`、`ticket-ai-analysis`、`ticket-detail-ai-insertion`、`request-action-feedback` **18/18 passed（6.4m，flock）**。
- **Gaps:** 6 对 1 单位 AA 残差逐项记录而非阈值容忍；瞬态写状态证据以 1440 为主（390 覆盖创建 pending/failure 与常规/断点态）；`DialogContent` 保留左上角既有定位；测试库 ticket number sequence 曾重置为 SD-0160 起点以复现基线编号。
