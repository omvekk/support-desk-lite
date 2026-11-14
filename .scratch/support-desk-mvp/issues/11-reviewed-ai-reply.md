# 11: Insert, review, and manually send AI reply suggestions

**What to build:** Authorized staff insert an AI suggested reply into the Public Reply composer, explicitly confirm replacement of nonempty content, review and edit it, and send through the normal authorized reply operation. Internal drafts remain untouched.

**Priority:** P0

**Blocked by:** [10: Asynchronous AI analysis after ticket creation](10-asynchronous-ai-analysis.md).

**Status:** resolved

**Source:** [Final Spec](../spec.md), AI Suggestion, Manual Confirmation, independent drafts, and the approved insertion-confirmation interaction.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [AI insertion and public/internal composer](../../../prototypes/desk-ticket-detail.html) and [read-only detail](../../../prototypes/desk-ticket-detail.html?mode=readonly). Exercise empty insertion, replacement confirmation/cancel, and independent Internal Note drafts; preserve original generated text.

- [x] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [x] Consume the existing typed latest-analysis API and normal Public Reply operation; do not introduce a separate AI-send endpoint or bypass Hono authorization. Maintain shared schemas, runtime response validation, and relevant OpenAPI/error examples if API behavior changes.
- [x] Only current Assignee/Admin with current ticket access may obtain/use the suggestion. Reuse CASL declarative rules plus server-side Drizzle scope and execution-time checks; stale pages after reassignment cannot read or send. Customer responses remain free of AI and Internal Note information.
- [x] Insert only into Public Reply. Empty public drafts accept the suggestion directly; nonempty drafts require explicit replacement confirmation. Canceling leaves the public draft unchanged, and insertion never changes the Internal Note draft or sends a message.
- [x] Staff manually review and edit in the composer before explicitly sending. Sending follows existing atomic public-message/state rules, preserves original authorship/content, and clears only the successfully sent draft. Closed tickets remain read-only; no automatic sending or AI-driven lifecycle/assignment change is permitted.
- [x] Both drafts remain independent page-local React/form state and survive polling, query refresh, language switching, failed sending, and canceled replacement. TanStack Query holds saved server data only; use React Hook Form with the Zod resolver where the composer warrants it, without a global draft store or persistent drafts.
- [x] Localize panel actions, confirmation text, validation and feedback with next-intl, keeping the five state labels shared. Do not translate the generated suggestion/summary on insertion, select locale-specific saved variants, or invoke AI when UI language changes.
- [x] Public read-only deployment shows scoped seeded AI results while hiding/disabling unavailable actions with explanation. Any direct send attempt is rejected by the same server write restriction and cannot trigger writes, enqueueing, or model calls.
- [x] Vitest verifies relevant API role/Closed/read-only enforcement and deterministic application behavior. Playwright verifies empty insertion, nonempty replacement/confirmation/cancel, independent internal draft preservation, actual bilingual switching/RSC refresh, and explicit normal sending. Do not duplicate the complete lifecycle matrix in browser tests.
- [x] Run repository lint/typecheck/test/build and required migration/image checks for actual changes, fix introduced failures, and report existing lint separately. Do not introduce draft version history or an extra AI workflow.

## Comments

- Added a localized insert action to the completed Staff AI panel and routed the suggestion through page-local state into the existing Public Reply form. Empty drafts accept it immediately; nonempty drafts open an explicit replacement dialog. Cancel preserves the Public Reply draft, and neither action touches Internal Note or sends a message.
- Manual send still uses the existing Public Reply mutation. Success clears only that form; request failure preserves both drafts. The suggestion text remains unchanged across locale changes. No API, contract, schema, database, or AI workflow changes were needed.
- Browser comparison covered completed and read-only prototypes against production in Chinese and English at desktop and narrow widths. The prototype JavaScript replaces nonempty content without confirmation; Final Spec requires confirmation, so the production dialog follows the Spec. Production narrow layout returns focus to the Public Reply editor without horizontal overflow.
- Verification: targeted Biome checks and `corepack pnpm typecheck` passed; production `corepack pnpm build` passed; Playwright AI detail flow passed with insertion, cancellation/replacement, both drafts across locale/RSC refresh/manual refresh/15-second polling/failure/success, read-only and Closed action visibility, and narrow viewport. Fresh test Compose API integration suite passed 136/136. The root `corepack pnpm test` run with integration env passed contracts/web and 135/136 API tests twice; the sole failure was Ticket 10's 15-second stalled-job integration timeout, which passed on isolated rerun and in the full API-only run. The root test command without `TEST_*` passed (68 API, 23 contracts, 18 Web; API integration skipped by config). `corepack pnpm lint` reports the existing baseline (62 errors, 200 warnings, 60 infos); changed files pass Biome. No migration or image build applied.
