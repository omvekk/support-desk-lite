# 07: Close the integrated audit and prepare independent final review

**What to build:** A verified complete migration and a durable evidence package for the user's later independent final review.

**Priority:** P0

**Blocked by:** [05: Ticket workflows](05-ticket-workflows.md) and [06: Knowledge controls](06-knowledge-controls.md). Read all predecessor completion records and verification gaps, not just their status fields.

**Status:** resolved

**Source:** [Full Spec](../spec.md), all acceptance criteria and the user's explicit request for a later final review by the planning agent.

**Required reading:** Full effort Spec and linked engineering/product/design context; audit.md, immutable baseline.md, all before/after artifacts; Tickets 01–06 completion records, diffs, and check results. Read source prototype maps for context without reverting current-page design.

## Acceptance criteria

- [x] Re-audit all production source and routes for business CSS imports, relocated/renamed CSS, CSS modules/in-JS/embedded styles, excessive @apply or descendant-selector replacements, repeated semantic literals, missing shared primitives, and unsupported dynamic class construction. Verify all seven migrated stylesheets and unused starter.css are gone.
- [x] Finalize audit.md with migrate/retain/remove disposition, actual consumer implementation, owner, reason for every retained custom rule/control, and before/after evidence. No route/component family or exception may remain silently unassigned.
- [x] Browser-check integrated current-page parity against the original Ticket 01 baseline across the route/role/language/viewport/mode/state matrix. Review layout and changed breakpoint edges, overlays/portals, focus, overflow, English/long content, and shared-shell effects on already-compliant knowledge pages. Record individual differences and fixes without rebaselining.
- [x] Verify cross-slice journeys: role login/navigation/logout; Customer creation/list/detail/closure; staff filtering/detail/reply/note/AI draft insertion; locale changes with unsent input; Admin knowledge authoring/preview and Agent reading; public read-only visibility and blocked writes. Use existing deterministic tests and isolated services; do not expand into live provider or backend business-rule reimplementation.
- [x] Fix migration-introduced regressions and rerun affected checks. Run the four root checks at the final integrated revision, followed by focused browser regressions under the environment contract. Record failures/skips/gaps truthfully and applicable dependency/image verification if implementation introduced those changes.
- [x] Produce `../review.md` containing exact baseline/head revisions, requirement-to-diff/ticket mapping, final CSS/primitive audit, reproducible scenario/environment details, durable evidence index, check commands/results, existing defects, justified exceptions, and any unresolved risks or verification gaps.
- [x] Preserve all review evidence for the subsequent reviewer. Do not delete original screenshots, report a pending check as passed, or claim that the independent final review has happened. Unresolved migration regressions/missing baseline coverage prevent an unconditional completion claim.

## Comments

- Published on 2026-11-17. This ticket prepares the implementation handoff; the user will request the independent final review separately.
- **Implementation (ticket/07-integration, worktree `style-07-integration`, base `9edae79`):** Re-audited all production source: exactly one CSS file (`app/globals.css`) and one import (`app/layout.tsx`). All seven legacy business/shell stylesheets plus `starter.css` are deleted (4,130 baseline lines). Zero inline styles, CSS modules, `<style>`, CSS-in-JS, `@apply`, arbitrary hex colors, or runtime Tailwind concatenation. Removed the last three dead dynamic modifier classes in Overview. Ordinary controls all use the shared primitives except the documented native exceptions (publication filter, visibility radios, boundary button/link) and the Markdown renderer; `.ticket-*`/`desk-*`/`support-overview-*` names remain style-free hooks. Full results in `audit.md` §16.
- **Evidence:** final integrated production-build capture stored at `.scratch/web-style-system/evidence/final/` — `main/` (152 PNGs mirroring the entire before set), `ticket-03..06/` (59/51/105/56 re-captured states), five manifests with SHA-256, `diff-summary.tsv`, `residual-deltas.txt`, and `checks/` logs. 324 same-named before/after pairs at tolerance 0: 312 identical, 12 non-zero rows covering 6 unique pre-documented composer AA files (each captured twice, 24–91 px, max channel delta 7 on two sampled channels); no rebaselining or widened tolerance. A first `main/` run showed two extra 1-unit rasterization deltas that returned to zero on re-capture; documented in `audit.md` §16.5 and `review.md`.
- **Fix scope:** removed three dead `support-overview-*--${…}` modifiers (pixel-identical); updated evidence specs to locate the shared Dialog (`[data-slot=dialog-content]`) and scope the Preview assertion to the visible tabpanel (`keepMounted`), plus optional `EVIDENCE_OUT`; no product behavior, request, permission, schema or dependency change. Dialog/Tabs focus/keyboard behavior is the only approved interaction change.
- **Checks (final revision `e7ff80a`):** `lint` 0 errors/15 existing warnings; `typecheck` 7/7; `test` contracts 33 + web 55 + api 142 passed (19 integration files skipped); `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` 4/4. Full Playwright suite once under `flock`: 44 passed / 5 failed / 9 skipped / 2 did not run (14.3m). Four failures reproduce as passing when run individually (Better Auth login rate-limit + drawer-transition race); `api-reference.spec.ts` fails deterministically because the untouched API's Scalar UI loads an unpinned CDN bundle whose landing page changed. No API/packages/lockfile changes exist in this diff, so none of the failures are migration-introduced. Logs in `evidence/final/checks/`.
- **Handoff:** `review.md` contains baseline/head revisions, requirement→ticket→path mapping, environment/scenario, evidence index, checks, exceptions, residual differences, and remaining gaps. The independent final review has **not** happened; this ticket only prepares it.


## Comments

- 2026-11-18：独立终审以 `d554e88..ab5597e` 给出暂缓验收（6 项）。修复提交 `12793c8` 已完成：采集脚本写保护、重复配色/阴影 token 化、像素工具精确计数、深色偏好全站修正的明示确认、登录 hover/光标恢复，并补采 `evidence/final-addendum/`（17 对 production 对照）与证据批次→版本映射（`review.md` §1.1/§13.8、`audit.md` §19）。暂缓结论本身仍待用户复核，本票据不为该轮结论背书。
