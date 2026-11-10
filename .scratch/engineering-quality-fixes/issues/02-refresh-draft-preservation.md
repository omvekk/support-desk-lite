# 02: Preserve independent drafts through transient detail refresh failures

**What to build:** Customers and authorized staff keep their unsent page-session drafts when manual detail refresh or background polling encounters a temporary network/server failure. They receive localized retry feedback, recover current Ticket data, and retain the existing identity and resource-access boundaries.

**Blocked by:** 01: Restore reliable native Worker recovery verification. This is the agreed delivery gate for trustworthy integration acceptance, not a runtime dependency of draft state on Worker code.

**Status:** resolved

**Source:** [Engineering Quality Fixes Spec](../spec.md), especially User Stories 5–14 and 16, transient-error versus access-rejection decisions, and production browser testing requirements. Read Ticket 01's completion record before starting.

**Required reading:** [MVP product Spec](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [glossary](../../../GLOSSARY.md), [response-contract ADR](../../../docs/adr/0001-unified-api-response-contract.md), [CASL ADR](../../../docs/adr/0002-api-local-casl-authorization.md), and completed [Web ownership](../../code-structure-refactor/issues/04-web-feature-ownership.md) / [detail decomposition](../../code-structure-refactor/issues/05-ticket-detail-decomposition.md) records.

**Design context:** [DESIGN](../../../DESIGN.md), [prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), [shared styles](../../../prototypes/assets/app.css), [interactions](../../../prototypes/assets/app.js), and [translations](../../../prototypes/assets/i18n.js).

**Mapped pages:** [Customer detail](../../../prototypes/portal-ticket-detail.html), [Customer Closed](../../../prototypes/portal-ticket-detail.html?state=closed), [Customer read-only](../../../prototypes/portal-ticket-detail.html?mode=readonly), [staff detail](../../../prototypes/desk-ticket-detail.html), [staff AI pending](../../../prototypes/desk-ticket-detail.html?ai=pending), [staff AI failed](../../../prototypes/desk-ticket-detail.html?ai=failed), [staff Closed](../../../prototypes/desk-ticket-detail.html?state=closed), and [staff read-only](../../../prototypes/desk-ticket-detail.html?mode=readonly). The prototypes provide visual/interaction vocabulary, not a dedicated implementation of network recovery.

- [ ] Reproduce the observed loss through production pages: enter distinct Public Reply/Internal Note drafts, fail a detail refresh, restore requests, and observe the resulting values. Include Customer Public Reply at the corresponding page seam. Establish a failing behavior regression before implementing the correction.
- [ ] Retain the last successful same-identity, same-Ticket detail and local forms through network failures and HTTP 5xx during both manual refresh and background polling. Preserve each unsent value, selected message mode, usable editing focus, and recovery without a browser reload.
- [ ] Provide persistent localized failure and retry feedback in English/Simplified Chinese, clearly distinguish a failed refresh from fresh data, preserve pending/duplicate-action protection, and show newly fetched data after recovery. Preserve a usable initial-load error/retry state when no detail has loaded.
- [ ] Verify switching locale during failure and after recovery retains entered content without mixing Public Reply and Internal Note. Keep drafts page-local and outside query data; add no persistent storage or global draft state framework.
- [ ] Preserve successful-send semantics: sending Public Reply clears only that draft, sending Internal Note clears only that draft, and failed sending preserves the corresponding input. Retain AI Suggestion insert/replace/cancel/focus and explicit manual-send behavior; refresh recovery creates no message or AI request.
- [ ] Verify authentication rejection, forbidden/not-found detail reads, former-Agent access revocation, logout/account switching with outstanding reads, and different-Ticket navigation do not retain protected content or transfer drafts into another scope. Preserve Disabled User, Closed, and read-only behavior using the existing API/browser seams rather than duplicating the complete authorization matrix.
- [ ] Keep existing polling timing, typed API contracts, mutation/cache-refresh policy, feature boundaries, and role-specific presentation. Make focused state/error-rendering changes without relocating business authorization into the browser or introducing a new data/state abstraction.
- [ ] Run focused production browser journeys covering both refresh triggers, both transient failure classes, staff and Customer forms, locale changes, successful recovery, and access rejection. Keep the native Worker/root test acceptance from Ticket 01 passing. Record executed scenario coverage and all outstanding broader-browser failures assigned to Ticket 03.
- [ ] Compare affected English/Chinese wide/narrow detail and feedback states with the mapped references and DESIGN, including keyboard focus, read-only/Closed views, and pending/retry feedback. Run shared lint, typecheck, tests, and production build; record actual counts, cache use, and inherited diagnostics without declaring the complete browser suite green prematurely.
- [ ] Update current architecture/operational descriptions if error-state ownership or contributor guidance changes. Preserve historical tickets and the approved page-session draft boundary; no product-rule or ADR rewrite is required.

## Comments

- 2026-11-08: Published with the approved three-ticket remediation breakdown using `to-tickets`. Scope is specification and ticket publication only; implementation has not started.

## Answer

- `isProtectedDetailReadError` 覆盖 `ApiHttpError` 与非 JSON `ApiResponseError`；详情或消息读取保护失败时卸载编辑器（`ticket-detail-workspace.tsx`）。5xx / 网络仍为临时错误。
- 单元：`ticket-detail-errors.test.ts`（4）。
- E2E **`e2e/ticket-detail-refresh-drafts.spec.ts` 共 7 条用例**（2026-11-10 定向 + 全量 **44/44** 通过）：
  1. 员工手动 detail 503 → 故障期 Customer 侧投递 **唯一 recovery 消息** → 切换语言后双草稿保留 → 重试后 **新消息** 可见且双草稿仍在。
  2. 员工消息 **15s 可见标签轮询** 503 → **编辑器保持焦点** → 故障期 Customer 投递唯一消息 → 重试后新消息 + internal 草稿。
  3. Customer 手动 refresh 保草稿。
  4. 消息 403 卸载内部编辑。
  5. Customer 初次 detail 503 可重试。
  6. **面包屑 + 列表搜索 + 工单链接** 跨工单导航，不转移草稿。
  7. 详情 refresh **在途** 时 sign-out → Customer 重登，**不泄漏** internal 草稿。
- **`request-action-feedback.spec.ts`**：`failedSubmission` 使用语言无关 locator（`form:has(#…)` / `categoryFieldConfirm()`），创建/内部备注/字段确认/公开回复四段窄屏中英文 pending 断言整条通过。
- **未覆盖（未声称完成）**：完整权限矩阵；多标签并行在途请求的每一种组合。
