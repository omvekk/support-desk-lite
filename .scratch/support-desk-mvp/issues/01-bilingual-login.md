# 01: Bilingual login and initial next-intl acceptance

**What to build:** A visitor can sign in and out through the existing Better Auth API and switch the login interface between Simplified Chinese and English without changing the URL, reauthenticating, or losing entered values. Establish the real test services and production-rendering evidence needed by subsequent slices.

**Priority:** P0

**Blocked by:** None (can start immediately).

**Status:** resolved

**Source:** [Final Spec](../spec.md), its ten next-intl acceptance gates, and the confirmed architecture, domain glossary, DESIGN.md, and prototypes. The Spec governs production behavior; prototype query-string language overrides and localStorage are review conveniences only.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** [Login](../../../prototypes/login.html) and its [read-only notice](../../../prototypes/login.html?mode=readonly). Inspect the login form, demo-account area, and the 中 / EN control; language runtime follows the Spec, not prototype query parameters.

- [x] Before implementing UI changes, inspect the linked prototype pages and shared resources. Compare the rendered result in a browser with those pages and DESIGN.md in both languages and relevant desktop/narrow layouts, including the applicable mapped states. Record and resolve differences against the scoped source authorities; tests passing alone do not demonstrate visual/interaction alignment.
- [x] Use next-intl without changing the existing App Router page-directory structure, introducing locale segments, or using external or hidden internal language-routing rewrites. Keep Cache Components and the existing production startup safeguards enabled.
- [x] Resolve initial language from a valid browser language cookie first, then Accept-Language, then English. Support only zh-CN and en. Language preference is browser-local and independent of authentication; switching accounts must preserve it.
- [x] Demonstrate correct initial server-rendered language, matching client initialization, translated Server Component updates after client switching, and correct initial and subsequently synchronized html lang. Place request-dependent work behind appropriate rendering boundaries; do not casually read cookies or headers at the root or cache request language across users.
- [x] Language switching leaves the current URL and entered login values unchanged. Use a minimal test fixture to verify two independent local draft states also survive the chosen refresh/provider mechanism. This validates the mechanism; Ticket 06 and Ticket 14 must recheck actual Public Reply and Internal Note drafts.
- [x] Match the approved login design with the existing Tailwind foundation and the confirmed shadcn/ui and Lucide choices as needed. The top-right 中 / EN control has selected state, keyboard focus, and accurate aria-pressed state. Translate applicable labels, validation, loading, empty/error feedback, and document language.
- [x] Exercise real email/password login, session retrieval, and logout through API-owned Better Auth using controlled test fixtures. Remove public registration from both UI and server. Role/status configuration and complete product demo accounts follow in Ticket 02; do not add account management features.
- [x] Add independent compose.test.yaml with real PostgreSQL and Redis, isolated connections, volumes, networks, Compose resources, and nonconflicting published ports. Wait for readiness; migrations, fixtures, and teardown target test resources only and never clear development or Demo data. Do not introduce Testcontainers.
- [x] Keep Hono RPC as business HTTP transport and the existing authentication client for Better Auth. API/shared schemas remain separate from Web-only interaction schemas. Use local React state for local inputs; use React Hook Form with the Zod resolver where the form warrants it. Do not introduce a global store without a concrete need.
- [x] Add focused Playwright checks for login, language switching, initial language, html lang, state preservation, and absence of hydration errors. Keep deterministic rules and schema tests in Vitest. Run these rendering checks against a production build, not only the development server.
- [x] Authentication session writes remain permitted in public read-only deployment; this ticket does not enable business writes or AI calls. Ticket 03 establishes the uniform business-write restriction.
- [x] Select necessary stable dependencies only during implementation and verify Zod 4, React, Next.js, Node, and peer compatibility. Run repository lint, typecheck, test, and build; fix introduced failures and report existing lint failures separately. Validate affected images and startup entrypoints if dependencies or production startup change. Publishing this ticket does not claim any i18n gate has already passed.

## Comments

Compared the production login against the mapped prototype at 1440×1000 and 390×844 in both zh-CN and en. The desktop split, narrow stacked layout, language control, form, and public notice match DESIGN.md; the prototype's hard-coded demo accounts remain a translated empty state until Ticket 02 configures them. The Test Compose `up` migration and scoped `down` cleanup were exercised.

Verified with `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` (Cache Components and Partial Prefetching enabled), `corepack pnpm typecheck`, `corepack pnpm test`, isolated API auth integration tests (42 passed), and production Playwright E2E (6 passed). Full workspace lint still reports 62 errors and 200 warnings in existing docs/prototype content; scoped Biome on changed paths reports no errors and four reduced-motion `!important` warnings. All Playwright output was removed and its paths are ignored.

This closes Ticket 01's initial locale and login scope; it does not claim that all ten Final Spec i18n gates are complete.

- 2026-11-04 follow-up: [Ticket 18](18-login-navigation.md) records the approved direct-login flow and Agent/Admin Overview default. Its pending implementation supersedes the former login-page account-switch/landing behavior where applicable; this ticket’s completed checklist and verification record remain historical. See the [updated Spec](../spec.md#confirmed-login-flow-and-default-landing).
