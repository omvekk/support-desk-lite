# Support Desk Lite Engineering Quality Fixes

Status: ready-for-agent

## Problem Statement

The post-refactor audit found three Medium issues that prevent an unconditional engineering acceptance. A transient detail refresh failure discards unsent Public Reply and Internal Note drafts. The standard root test command fails the native Worker recovery check while a direct API run passes. Production browser regression stops early in several journeys, leaving important assertions unexecuted.

These are inherited issues, not confirmed regressions introduced by the code structure refactor. They now require explicit remediation rather than a continuing inherited-failure waiver. The product scope and delivered module boundaries remain valid.

## Solution

Restore dependable verification through the normal project commands, preserve page-session drafts through temporary detail-read failures, and make the complete production browser regression exercise its intended behavior. Deliver three independently verifiable tickets in the agreed order: Worker verification, draft preservation, then browser regression closure.

## User Stories

1. As a maintainer, I want the standard root test command to execute real Worker recovery verification, so that its result is trustworthy.
2. As a maintainer, I want root and direct API tests to use the same isolated connections, so that changing the command does not change the tested system.
3. As a maintainer, I want early Worker process failure to report its cause and terminate cleanly, so that a setup error is not hidden by cleanup timeouts.
4. As an operator, I want native stalled-job recovery to remain verified, so that test repairs do not weaken queue reliability guarantees.
5. As a Customer, I want an unsent Public Reply to survive a temporary detail refresh failure, so that a network interruption does not lose my work.
6. As an Agent or Admin, I want Public Reply and Internal Note drafts to survive independently, so that failure recovery never mixes their contents.
7. As a support user, I want manual refresh and background polling failures to preserve my current editing session, so that both refresh paths are safe.
8. As a bilingual user, I want draft preservation and recovery feedback in English and Simplified Chinese, so that changing language does not discard input.
9. As a user, I want a failed refresh to show an actionable, localized error while distinguishing previously loaded data from fresh data, so that I can retry knowingly.
10. As a user opening an unavailable Ticket for the first time, I want a usable initial error state, so that retaining cached data does not hide a failed initial load.
11. As a user switching accounts or Tickets, I want the previous editing session to remain isolated, so that draft preservation never transfers content to another identity or resource.
12. As an organization, I want access revocation and authentication failures to remove protected Ticket content, so that a stale cached view does not bypass access controls.
13. As a support user, I want successful sending to clear only its own draft, so that unrelated unsent work remains available.
14. As a support user, I want AI Suggestion insertion to keep replacement confirmation and explicit manual sending, so that failure recovery never overwrites or sends a draft unexpectedly.
15. As a reviewer, I want browser assertions to identify the intended status, time, and AI content, so that ambiguous selectors do not prevent business verification.
16. As a keyboard or narrow-screen user, I want request feedback and recovery to preserve the approved layout and usable focus, so that the fixes remain accessible.
17. As a maintainer, I want browser authentication and fixture failures diagnosed from evidence, so that production security controls are not relaxed to make tests pass.
18. As a reviewer, I want complete fresh integration and browser results with actual counts, so that skipped suites, cached tasks, or earlier failures cannot masquerade as acceptance.

## Implementation Decisions

- Retain the current API, Web feature, shared contract, and database boundaries, frameworks, dependencies, runtime, and deployment modes. No schema, migration, public endpoint, authorization rule, or queue reliability redesign is required.
- Repair the existing test runner configuration and Worker integration lifecycle at their present seams. Establish the actual environment seen by the parent test and spawned Worker before changing it. Keep explicit Redis configuration and the existing supported isolated default consistent across processes; account for relevant environment inputs in task execution and cache identity. Keep environment forwarding narrow rather than broadly disabling runner isolation.
- Handle Worker startup failure, early exit, and normal cleanup without waiting for an already-emitted exit event or leaving processes/connections behind. Keep native stalled recovery, retry, result persistence, and idempotency assertions; a longer timeout alone is not a correction.
- Preserve the last successfully loaded detail and local editor ownership during same-identity, same-Ticket network failures and server errors. Distinguish initial-load failure from background refresh failure. Present localized persistent failure/retry feedback with the established pending and duplicate-action protection.
- The draft guarantee concerns in-page manual refresh and polling, not browser reload persistence. Keep Customer Public Reply and staff Public Reply/Internal Note state page-local, independent, and outside the server-data cache. Retain editing mode and usable focus through transient recovery and locale changes. Add no local storage, server draft persistence, or global draft store.
- Preserve identity-change navigation and account-cache cleanup. Authentication rejection, resource access denial, not-found, and assignment revocation must continue to remove protected content as appropriate. Never carry drafts between identities or different Tickets; cached data is not authorization. Preserve Disabled User, Closed, and public read-only restrictions.
- Preserve existing polling intervals, mutation contracts, affected-query refresh behavior, successful-send draft resets, and AI Suggestion replacement/manual-send semantics. Recovery itself sends no message or AI request. Use focused changes within existing detail, conversation, and authentication responsibilities rather than a new state framework.
- Diagnose each browser failure before selecting a correction. Scope status/time assertions to the intended semantic element; assert AI content within its labeled region while preserving all result checks. Investigate classic-scrollbar versus actual layout overflow using consistent measurements; retain meaningful overflow and progress checks rather than deleting them or adding unexplained tolerance.
- Investigate login failures with authentication responses and server/browser evidence. Select the smallest test-session, scheduling, or fixture correction supported by the cause. Preserve production authentication, account switching, and rate limiting; journeys that test login must still perform real login.
- Keep API and browser runs that share isolated services sequential. Give test-created fixtures a reproducible setup/cleanup lifecycle so repeated runs do not depend on residual Tickets or exhausted sign-in allowance. Preserve the ordinary demo seed's non-destructive semantics. This authorizes focused test lifecycle repairs, not replacement of the test infrastructure.
- Preserve approved visual tokens, layouts, locale preference, browser-local time, and keyboard behavior. Necessary refresh-error/retry copy must be bilingual and follow the existing design. Correct a related runtime defect only when reproducible evidence demonstrates a violation of the existing product/design requirements; unrelated defects require separate scope.
- Preserve historical specs and completed ticket records. Update current operational or architecture documentation only where a delivered correction changes what contributors must do. Use strict TypeScript and Biome without suppressed checks or new abstractions solely for testing.

## Testing Decisions

- Reuse the seams already proposed in this conversation and accepted when the user requested specification and ticket publication: the standard root/direct API commands with real isolated PostgreSQL/Redis/Worker, existing HTTP entrypoints, and production Playwright pages. No new lower-level testing interface is needed.
- Tests assert completed recovery, committed database outcomes, visible drafts, correct identity/resource isolation, actionable feedback, and actual user interactions. They do not assert component counts, private hook arrangements, SQL call counts, or file organization. Prefer red-green verification at these existing seams.
- Start with fresh baseline evidence and inspect the current package scripts. Verify that PostgreSQL and Redis are the isolated test services before any migration, setup, mutation, or cleanup. Use deterministic external AI substitutes and make no paid provider calls.
- For Worker verification, run the existing recovery check and full real integration suites through both root and direct API entrypoints. Exercise the supported explicit Redis setting and omitted-setting/default behavior. Verify startup failure and already-exited child cleanup without weakening the recovered-job and persisted-result assertions. A fresh root run must pass without changing to loose environment mode or bypassing the standard command.
- For drafts, extend existing production detail/conversation journeys. Cover manual refresh and background polling, network failure and HTTP 5xx, retry/recovery, independent staff drafts and Customer Public Reply, language switching during failure, editing mode/focus, and successful submission clearing only its own draft. Establish both preserved text and the resumed rendering of newly fetched data.
- Verify initial-load errors separately. Exercise authentication rejection, forbidden/not-found detail reads, former-Agent access revocation, logout/account switching with outstanding reads, different-Ticket navigation, Closed, and read-only behavior at the existing HTTP/browser seams as appropriate. Do not replicate the complete API permission matrix in browser tests.
- Retain AI insertion/replace/cancel/manual-send regression and existing list, lifecycle, assignment, fields, locale/time, and request-feedback journeys. Browser-test repairs must allow previously blocked downstream assertions to execute, rather than merely moving the point of failure.
- Compare affected pages and recovery feedback with DESIGN and the mapped Customer/Support prototypes in both languages at wide/narrow viewports, including keyboard focus and pending/retry behavior. Existing prototypes supply the visual vocabulary; their mock data and storage do not define runtime behavior. Record scenario coverage and remaining limitations explicitly.
- Each ticket runs the required lint, typecheck, tests, and production build, plus its focused integrations/browser journeys. Record exact commands, connection target identities, test/file counts, passed/failed/skipped totals, cached tasks, and unresolved failures. Historical counts are not fixed quotas. Separate inherited prototype lint diagnostics from introduced diagnostics.
- Final acceptance requires a fresh merged-tree typecheck/build, the complete root test run with all intended real integrations executed, and a complete production browser run with zero failures or skipped intended cases. Repeat the complete browser run after the normal cleanup/setup cycle to prove fixture/authentication independence. A focused rerun does not replace a failed full run. Keep failures visible and work incomplete when these criteria are unmet; no automatic inherited-failure waiver applies to the three remediation targets.

## Out of Scope

- Application implementation in this specification-and-ticket publication turn; implementation starts only in a separately requested execution step.
- New product features, lifecycle or role changes, UI redesign, unrelated copy changes, persistent drafts, cross-device editing, or a different authentication/navigation flow.
- Framework/dependency/runtime upgrades, new dependencies, database changes, deployment redesign, a new test platform, or broad CI/test-infrastructure replacement.
- Production rate-limit removal, authorization bypasses, skipped recovery cases, deleted business assertions, mock PostgreSQL/Redis replacing integration verification, or paid AI calls to obtain a pass.
- Outbox/scanners, custom queue recovery scheduling, provider fallback, stronger delivery guarantees, generic state/service frameworks, and cleanup of unrelated inherited lint or product defects.
- Rewriting the completed refactor specification, its historical delivery records, product rules, or existing ADRs.

## Further Notes

- This spec is subordinate to the [MVP product Spec](../support-desk-mvp/spec.md), [engineering rules](../../AGENTS.md), [architecture](../../docs/architecture.md), [domain glossary](../../GLOSSARY.md), [response-contract ADR](../../docs/adr/0001-unified-api-response-contract.md), and [CASL ADR](../../docs/adr/0002-api-local-casl-authorization.md). UI work additionally reads [DESIGN](../../DESIGN.md), the [prototype map](../support-desk-mvp/spec.md#prototype-and-ticket-map), linked HTML, and shared prototype resources. The [completed refactor Spec](../code-structure-refactor/spec.md) remains the source for the approved structural boundaries.
- Audit snapshot: HEAD `60b03d71a45cd9715b6b1c16927c0676a33efa52`, compared with pre-refactor `59335838667e67c6bbed4b6899c8ba05ccc727e5`, inspected on 2026-11-08. No new Critical/High refactor defect was established. These observations are context for reproduction, not fresh implementation acceptance evidence.
- Worker evidence: the root run executed API 194 passed / 1 failed, contracts 30/30, and Web 51/51, with zero cached tasks and no skipped integration suites. The failed case was native stalled recovery. Direct API execution with explicit test addresses passed 195/195; direct baseline execution passed 176/176. The root task environment listed only the database variable while the spawned recovery process read the Redis variable without the parent's fallback. Confirm this causal path and any cleanup masking before declaring it fixed; a production recovery failure was not established by that timeout.
- Draft evidence: on the production build, staff entered different drafts, switched locale with values retained, then had the detail request aborted during manual refresh. The detail/composer was replaced by an error view; after requests recovered, both drafts were empty. The baseline had the same error branch. The correction now explicitly covers this previously untested failure path.
- Browser evidence: 30 passed / 7 failed / 0 skipped. Failures were duplicate detail-time selection, two 15px scrollbar-width assertions, two sign-ins still at the login page, AI category exact-text mismatch, and duplicate status selection in creation. The delivery record attributed corresponding suites to inherited failures; the audit did not independently rebuild the baseline Web successfully or prove both login failures were rate limiting. Treat those causes as investigation targets. A separate initial 37-case run failed before browser launch because its matching executable was absent; it provides no behavior evidence. Use the browser revision supplied by the installed project Playwright package.
- Lint evidence: both audited HEAD and the exported baseline reported 62 errors, 200 warnings, and 60 infos; typecheck passed 7/7 tasks and production build 4/4 with zero cached tasks. Re-establish these observations before implementation rather than assuming permanence.
- The user requested three bounded remediation tickets after the audit, accepted the proposed test seams and ordered breakdown by requesting `to-spec` and `to-tickets`, and has not requested application implementation. The order is an agreed delivery gate: establish trustworthy integration verification before draft acceptance, then perform browser-suite closure against both completed fixes. It does not imply that the draft logic technically depends on Worker code.
- Published tickets: [01 Worker verification](issues/01-worker-verification.md) → [02 refresh draft preservation](issues/02-refresh-draft-preservation.md) → [03 browser regression](issues/03-browser-regression.md). Each ticket includes its own implementation, regression evidence, and relevant documentation; no separate mechanical-move or test-only follow-up is required to complete it.

## Comments

- 2026-11-08: Synthesized from the audit and approved remediation discussion using `to-spec`. Published with `ready-for-agent`; implementation has not started.
