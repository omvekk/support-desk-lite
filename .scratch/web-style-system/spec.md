# Web Style System — Audit and Migration Spec

Status: Implemented through Ticket 07 on 2026-11-17; final-review findings (deferred acceptance) were resolved on 2026-11-18 (`review.md` §13.8, `audit.md` §19); the integrated evidence package is in `evidence/final/`, review-fix evidence in `evidence/review-fixes/`, and the handoff summary in `review.md`. An implementation-phase Standards/Spec code review was run afterwards and its findings were resolved (`review.md` §13, `audit.md` §17). The independent final review requested by the user has not happened yet.

Confirmed on: 2026-11-17, through the user's Q1–Q6 answers and subsequent instruction to publish a Spec and tickets for other agents.

## Goal and source authority

Audit the entire production Next.js Web application and migrate noncompliant styles and ordinary UI controls to the existing Tailwind CSS v4 + shadcn/ui Base UI system. Preserve the current application's appearance, responsive layouts, text, routes, and business behavior.

**Explicit migration-specific visual override:** The user confirmed that current pages include intentional adjustments absent from the prototypes. For this effort, the pre-migration rendered application is the visual and interaction baseline. Do not restore older prototype layouts or redesign screens to match them. Read DESIGN.md and mapped prototypes as required context, document discrepancies, and retain current appearance. This override applies only to this migration; it does not revise product behavior, authorization, architecture, or the repository's general design authority.

- [MVP Spec](../support-desk-mvp/spec.md) and [Knowledge Base & RAG Spec](../knowledge-base-rag/spec.md) retain product scope and rules.
- [AGENTS.md](../../AGENTS.md), [Web instructions](../../apps/web/AGENTS.md), [architecture](../../docs/architecture.md), [environment contract](../../docs/environment.md), [GLOSSARY.md](../../GLOSSARY.md), and applicable [ADRs](../../docs/adr/) retain engineering and domain authority.
- [DESIGN.md](../../DESIGN.md) retains Tailwind v4, shadcn/ui Base UI, semantic tokens, Lucide, and accessibility requirements. Current rendered pages govern visual parity for this effort.
- Existing ticket completion records explain delivered adjustments. In particular, retain [login navigation](../support-desk-mvp/issues/18-login-navigation.md), [request feedback](../support-desk-mvp/issues/19-request-action-feedback.md), [knowledge publication filters](../knowledge-base-rag/issues/12-article-publication-state-filter.md), [filter control placement](../knowledge-base-rag/issues/13-swap-knowledge-list-filter-controls.md), and [breadcrumbs/category rows](../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md).
- A ticket is a delivery slice, not a substitute for this full Spec or the source Specs.

## Confirmed decisions

1. Audit all production Web pages, shared shells, and UI components, including knowledge pages and framework loading/error/404 boundaries.
2. Preserve current pages instead of reverting to prototypes. Capture screenshots and interactions before modifying shared primitives or CSS. Record existing defects separately rather than fixing them incidentally.
3. Use Tailwind utilities for layout, color, spacing, typography, responsiveness, and interaction states. Use existing shadcn/ui implementations for ordinary controls and add missing primitives only where an actual current control requires them.
4. Retain justified theme tokens, global base rules, necessary third-party content styling, and unavoidable dynamic numeric styles. Each retained custom CSS item requires a concrete reason. No existing dynamic inline-style or chart requirement has been found.
5. Do not move business CSS into globals.css, a new stylesheet, CSS-in-JS, or an extensive @apply layer to simulate migration.
6. Cover Customer, Agent, Admin, zh-CN/en, desktop/narrow layouts, relevant transient states, and full-business/read-only modes. Remove unused starter.css after confirming no consumer.
7. Publish this Spec and tickets now. Other agents implement assigned tickets; the requesting agent performs final review later. Publishing tickets is not a claim that the implementation or browser audit is complete.

## Initial source inventory

Read-only source inspection at commit `785f2c3e5c037164b476146d56cceb1028a0ccfe` found the following. Line counts are a planning snapshot, not acceptance targets. Ticket 01 must verify current HEAD, ownership, consumers, and rendered behavior before coding starts.

| File under apps/web/src | Approx. lines | Initial disposition / owner |
| --- | ---: | --- |
| features/auth/components/login.css | 635 | Migrate; Ticket 03 |
| components/authenticated-workspace.css | 508 | Migrate shared Portal/Desk shell; Ticket 03 |
| components/language-switch.css | 44 | Migrate shared language control; Ticket 03 |
| features/overview/components/support-overview.css | 495 | Migrate; Ticket 04 |
| features/tickets/components/ticket-list.css | 755 | Migrate; Ticket 04 |
| features/tickets/components/ticket-select.css | 35 | Shared list/detail select treatment; Tickets 02/04/05 |
| features/tickets/components/ticket-workflows.css | 1,593 | Creation/detail/conversation/AI; Ticket 05 |
| app/globals.css | 145 | Keep audited theme/base/necessary shared animation only; Ticket 02 |
| app/starter.css | 65 | No import found; verify and delete; Ticket 03 |

The seven imported business/shell stylesheets total about 4,065 lines. The application already uses Tailwind and seven shadcn primitives: Button, Input, Textarea, Select, Badge, Card, Table. This is a mixed implementation, not a replacement of the whole frontend stack.

Additional findings to verify:

- Native confirmation dialogs: `features/tickets/components/detail/close-ticket-dialog.tsx` and `features/tickets/components/conversation/support-composer-dialog.tsx`. Their callers use imperative dialog refs; migration must update ownership and callers without changing request or draft semantics.
- Handwritten tab interfaces: `features/tickets/components/conversation/support-composer-parts.tsx` and `features/knowledge/components/knowledge-article-editor-workspace.tsx`.
- Knowledge pages are predominantly Tailwind already, but inherit the shared shell and contain controls requiring component review. Do not rewrite compliant components just to produce a diff.
- Root `error.tsx`, `not-found.tsx`, and `loading.tsx` are minimal boundary pages, including existing English-only text. Include them in the audit and preserve their current output; record missing localization separately rather than expanding this migration into a copy/localization project.
- No JSX inline `style=` or chart library/component was found in initial inspection. Do not invent exceptions without an actual use case.

## Scope and route map

| Surface | Production routes / consumers | Migration owner | Prototype context |
| --- | --- | --- | --- |
| Entry/login | /, /app, /login | 03 | login.html |
| Shared shells | AuthenticatedWorkspace, language control, desktop/sidebar/mobile drawer, breadcrumbs | 03 | portal and desk shared resources |
| Customer list | /portal/tickets | 04 | portal-tickets.html |
| Support list | /desk/tickets, Agent/Admin | 04 | desk-tickets.html, role=agent |
| Overview | /desk/overview, Agent/Admin | 04 | The captured Overview remains this migration's baseline. The later [restored prototype](../../prototypes/desk-overview.html) is the current layout reference |
| Creation | /portal/tickets/new | 05 | portal-ticket-new.html |
| Customer detail | /portal/tickets/[ticketId] | 05 | portal-ticket-detail.html |
| Support detail | /desk/tickets/[ticketId] | 05 | desk-ticket-detail.html |
| Knowledge list/read | /desk/knowledge/articles, /desk/knowledge/articles/[articleId] | 06 | knowledge-list.html, knowledge-article.html |
| Knowledge authoring | /desk/knowledge/articles/new, /desk/knowledge/articles/[articleId]/edit | 06 | knowledge-editor.html |
| Knowledge categories | /desk/knowledge/categories | 06 | knowledge-categories.html |
| Framework boundaries | app/loading.tsx, error.tsx, not-found.tsx; feature loading/error views belong to their feature owner | 03 and feature owners | No dedicated approved HTML |

Use the [MVP prototype map](../support-desk-mvp/spec.md#prototype-and-ticket-map) and [knowledge map](../knowledge-base-rag/spec.md#current-prototype-map) for current HTML references and application test scenarios. Inspect their shared resources via [DESIGN.md](../../DESIGN.md#当前原型与验收). This migration's historical captures remain the comparison baseline for its recorded results.

Excluded: migrating prototypes or E2E-only fixture pages; new product functions; visual redesign; fixing pre-existing business, layout, copy, or localization defects; API/contracts/database/worker changes; a new UI package, styling framework, generic component factory, dark theme, or token platform. Existing tests may be updated for legitimate primitive/DOM changes, without weakening behavior assertions or rewriting test fixture styling.

## Audit and baseline contract

Ticket 01 creates `audit.md`, `baseline.md`, and `evidence/before/` within this effort directory before any production styling or primitive change. These are execution deliverables, not completed by this planning snapshot.

- `audit.md`: one row per stylesheet, relevant component/control family, and route surface; record source/consumer paths, compliance finding, migrate/retain/remove decision, reason, ticket owner, and final evidence/status. Inventory inline styles, CSS modules, embedded styles, CSS-in-JS, global selectors, arbitrary values, duplicated token literals, component overrides, native controls, and breakpoint behavior, even when no findings exist.
- `baseline.md`: immutable source commit and any dirty-tree patch identity, runtime/build mode, browser/version, fonts, viewport, locale, role, deployment mode, deterministic fictional data, scenario setup, screenshot paths, and interaction outcomes. Record the actual current breakpoints rather than replacing them with the prototype's values.
- Capture the entire route map in both languages at desktop (1440×1000) and narrow (390×844 or a recorded equivalent such as existing 420px tests). Cover role-specific variants only for authorized roles. Exercise changed breakpoint boundaries at ±1px where styles/behavior switch; reuse common-shell evidence across routes and explicitly map that reuse.
- Capture applicable loading, empty, error/retry, selected/hover/focus, disabled, submitting, success, read-only/Closed, drawer, dialog, and tab states. Include long titles/messages, English wrapping, form values, independent reply/note drafts, and knowledge unsaved input. Use a coverage matrix; do not require irrelevant role × state Cartesian combinations.
- Stabilize data, fonts, time-dependent content, and animations when taking comparison screenshots. Record any narrowly scoped dynamic-region masking and retain evidence of the content/behavior separately. Do not mask the migrated layout or controls.
- Preserve before/after screenshots and manifests at repository-relative paths under `evidence/`, or a durable reviewer-accessible artifact with precise references and retrieval instructions. Do not rely only on ignored test-results, delete the before evidence, or rebaseline after migration. Do not include credentials/secrets or real customer data.
- Missing runtime access or an unobservable scenario is an explicit verification gap. Do not substitute a screenshot of a prototype, a fabricated result, or an unchecked claim. Resolve gaps before declaring migration acceptance complete.
- Record pre-existing defects and current/prototype differences separately. Baseline preservation does not authorize copying business or authorization bugs into new logic; retain business logic and flag conflicts instead.

## Implementation rules

- Keep feature ownership, existing Server/Client boundaries, strict TypeScript, next-intl, query/cache/form behavior, Hono API transport, and all authorization boundaries. Read installed Next.js guidance before modifying framework code.
- Reuse `components/ui` and its current shadcn `base-nova`/Base UI configuration. Match existing product appearance through Tailwind classes and focused variants; importing a shadcn wrapper while leaving the actual ordinary control as a separate handwritten implementation does not satisfy the requirement.
- Add Dialog/Tabs primitives needed by current screens. Standard focus entry/trapping/return and keyboard tab behavior are allowed improvements explicitly accepted by the user. Preserve cancellation, Escape/backdrop policy, pending locks, error placement, draft mounting/retention, and action semantics; defaults from a new primitive must not silently change those contracts.
- Native semantic markup is not automatically a violation: links remain navigation, Markdown tables are content, and an overlay is not necessarily a normal button. Audit each case. Ordinary action buttons and form controls should use the appropriate shadcn primitive; preserve toggle semantics such as aria-pressed rather than converting filters into navigation tabs without reason.
- Use semantic Tailwind token utilities for colors/shadows and existing theme values. For a genuinely missing token, add only the concrete mapping needed to reproduce current appearance. Arbitrary spacing/layout values and responsive variants are acceptable when they preserve current dimensions; repeating hardcoded semantic colors is not.
- Keep Tailwind class names statically discoverable. Use explicit variant maps or existing class composition; do not construct undetectable utility names at runtime. Prefer direct composition and only extract repeated patterns demonstrated by actual consumers.
- Remove obsolete classes/imports only after all consumers migrate. Shared select treatment belongs to Ticket 02; retain its legacy CSS until both list and detail consumers have migrated. Ticket 05 owns final deletion, Ticket 07 verifies it.
- Retained CSS needs a reason in audit.md. Theme variables/@theme, base resets, and the existing shared request-spinner animation with reduced-motion support are eligible. Necessary content-specific styling must be demonstrated; a Tailwind-based Markdown renderer is not to be replaced by a blanket custom stylesheet.
- Do not clear globals.css or indiscriminately replace every native HTML tag. Do not hide page CSS behind @apply, broad descendant selectors, renamed CSS files, or a new abstraction layer. Normal bounded Tailwind state/content variants remain valid.
- Existing dependencies should suffice; no upgrade is required by this Spec. Any genuinely needed dependency follows repository policies, lockfile/peer/build checks, and applicable image verification. Do not run a generator that overwrites customized components without reviewing its changes.

## Verification and completion

Every implementation ticket runs `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`, plus focused existing browser journeys for the touched behavior. Follow the environment contract: isolated services, root tests before seeded E2E, no parallel database/E2E runs against the same test database. Use the configured public API URL for builds. Record commands, actual results, tested revision, limitations, and durable browser evidence in ticket Comments. Historical failures from old tickets are not evidence of current baseline failures.

If checks fail before changes, reproduce and record the baseline failure and prove no introduced regression; never relabel a failing command as passed. Missing required checks/evidence remain visible gaps and prevent an unconditional completion claim. Add targeted behavioral tests only when needed for changed Dialog/Tabs behavior or uncovered regression risks; do not add tests that merely assert utility class strings.

Acceptance requires:

- Every audited production surface has a final disposition and evidence; no migrated business stylesheet remains imported or relocated.
- All seven legacy business/shell stylesheets and unused starter.css are removed after their consumers migrate. globals.css contains only justified theme/base/shared necessities, with every retained custom rule explained.
- Ordinary controls use the required shadcn primitives; specialized/content/native exceptions are reasoned individually. Tailwind owns page layout and states.
- Before/after browser comparison shows current appearance, dimensions, responsive behavior, text, and data unchanged, except agreed standard keyboard/focus behavior. Explain any rendering differences individually; do not accept a broad visual-change threshold that conceals drift. Existing defects remain separately recorded.
- Auth/session navigation, role scope, locale/URL retention, draft preservation, query/filter/pagination behavior, pending locks, permission/read-only restrictions, and knowledge workflows retain their existing contracts.
- Required engineering checks and focused browser regressions are recorded with truthful outcomes; implementation-introduced issues are fixed.
- Ticket 07 produces review.md with exact base/head revisions, changed-path/requirement mapping, consolidated audit, evidence index, check results, exceptions, and remaining risks. This enables a later independent final review; the implementation agent does not claim that review has already happened.

## Tickets and dependency order

| Ticket | Slice | Blocked by |
| --- | --- | --- |
| [01](issues/01-audit-and-baseline.md) | Complete audit and immutable current-page baseline | None |
| [02](issues/02-shared-ui-primitives.md) | Shared primitives, theme audit, select treatment | 01 |
| [03](issues/03-login-shell-and-boundaries.md) | Login, Portal/Desk shell, language control, root boundaries | 02 |
| [04](issues/04-ticket-lists-and-overview.md) | Customer/Support ticket lists and Overview | 03 |
| [05](issues/05-ticket-workflows.md) | Creation, detail, conversation, AI, Dialog/Tabs consumers | 04 |
| [06](issues/06-knowledge-controls.md) | Knowledge controls and shared-shell regression | 03 |
| [07](issues/07-integration-and-review-handoff.md) | Integrated audit closure and final-review handoff | 05, 06 |

All tickets use `Status: ready-for-agent` to indicate specification readiness; their Blocked by links still apply. Read predecessor completion records before starting. Tickets 04 and 06 can proceed independently after 03 if changes to shared UI are coordinated; do not simultaneously alter shared files or run database-backed checks on the same test resources. Stop at the assigned slice; ticket publication does not assign all implementation work to the planning agent.

## Planning verification

Only planning documents changed; no production code changed or browser baseline was captured. All eight Markdown files passed a local-link existence check. Publication checks on 2026-11-17:

- `corepack pnpm lint`: passed, 19 existing source warnings, no fixes applied.
- `corepack pnpm typecheck`: passed, all seven Turbo tasks restored from cache.
- `corepack pnpm test`: passed, five of six Turbo tasks cached. Reported Contracts 33, API 142, Web 55 passing tests; the cached API result includes 19 skipped integration-test files. This is not fresh isolated PostgreSQL/Redis integration verification.
- `corepack pnpm build`: passed; Web production build executed, three prerequisite tasks cached.
- Direct Biome check of `.scratch/web-style-system` processed no files because this documentation path is ignored by the current configuration; no Markdown lint pass is claimed.

These checks do not establish browser/visual parity or replace Ticket 01's fresh audit, baseline, and actual environment check results. No browser E2E or live AI calls were run for this documentation delivery. Final review remains future work requested by the user after implementation.
