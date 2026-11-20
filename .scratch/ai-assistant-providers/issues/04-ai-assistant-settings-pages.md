# 04: Add the AI Assistant settings pages

**What to build:** Add the Admin-only AI Assistant group to the existing workspace sidebar, with independent analysis and vector provider management pages.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md), [03](03-embedding-activation-and-rebuild.md).

**Status:** resolved

**Source:** [Admin management and navigation](../spec.md#admin-management-and-navigation), [Vector Processing requirements](../spec.md#vector-processing), and [prototype guidance](../spec.md#prototype-and-ticket-map).

**Required reading:** [Full Feature Spec](../spec.md), [DESIGN.md](../../../DESIGN.md), [architecture](../../../docs/architecture.md), and the [navigation and category rows completion record](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md). Open the prototype pages and shared assets named in the feature map before starting.

- [x] Render `AI 助手` with `AI 分析` and `向量数据处理` in the Admin workspace, including bilingual labels, current-page navigation, and the mobile sidebar drawer.
- [x] List saved Provider Configurations and identify the default. Support add and a separate **Set as default** action. Offer editing only on inactive configurations, explain the default's edit lock, and restore editing of the former default after switching. Keep API keys write-only. Show loading, empty, failure, success, and read-only states through existing workspace components.
- [x] Provide the optional **Explicitly request 1024 dimensions** control for an Embedding configuration. Require public HTTPS in both forms and align the field guidance with server validation.
- [x] Confirm Embedding activation with the data and indexing impact visible. Show a rebuild summary and link to the Knowledge list. Use the existing Knowledge workflow for each article's status and retry. Distinguish Public Knowledge indexing inputs from ticket query inputs in the relevant disclosures.
- [x] Verify the Admin browser journey, Agent access restriction, and desktop/mobile behavior in both languages. Compare the settings screens with the linked visual references using the existing design system.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
- **2026-11-20 prototype review:** Reviewed the OpenDesign draft at 1440px and 390px. The user confirmed the default edit restrictions, summary-only rebuild panel, 1024 dimensions option, and public HTTPS boundary described in the Spec. Apply these decisions to both HTML drafts before visual approval. [AI Analysis](../../../prototypes/ai-analysis-settings.html), [Vector Processing](../../../prototypes/vector-processing-settings.html).
- **OpenDesign follow-up:** For vector activation, show the real zero-article case and completion with failures alongside the rebuilding state. Remove the per-article list and retry buttons from settings and link to Knowledge.
- **Copy and keyboard follow-up:** Describe analysis configuration as applying to later attempts, including retries. Explain when the new key is used and clear the input after a successful save. Clarify the two uses of the Embedding service. Let Enter on Cancel, Close, or the key visibility button activate that control. Keep these behaviors and messages consistent in Chinese and English.
- **Updated default editing decision:** This supersedes the initial review's in-place rename and key rotation. Remove the Edit action from the current default row in both HTML drafts. Explain that Admin must switch to another configuration before editing. Demonstrate that the former default then becomes editable, and that saving it leaves the newly selected default in place.

## Completion Record

- Added Admin-only `/desk/ai/analysis` and `/desk/ai/vector` server pages plus `features/ai-assistant/` requests, account-scoped TanStack Query keys/options, Web-only form schema, localized error mapping, and shared provider list/form/switch components. The sidebar gains an Admin-only AI Assistant group after Knowledge with `role="group"`, `aria-label`, deep-link expansion, drawer close on child navigation, corrected Tickets `aria-current`, a dedicated breadcrumb, and a scrollable nav region that keeps the user card fixed.
- Both workspaces read the current role before enabling provider queries. Agents see a localized no-access panel without provider requests; the API still rejects direct access with 403. Read-only Admins keep the list/default while add, edit, and Set as default remain disabled with an explanation.
- Provider rows are cards. The current default has no Edit action and explains the lock; candidates expose Edit and Set as default. Add never activates. Edit supports keep/replace key modes, never prefills or echoes the key, clears it after success, and rejects stale default edits with the localized form-level message while preserving inputs and refetching the list. Analysis copy covers later attempts including technical retries.
- Vector provider forms expose the optional 1024-dimension request with server-aligned HTTPS guidance. Activation is a separate confirmation showing current/target, published Public article count, impact bullets, and an acknowledgment gate; the zero-article variant and pending/error paths are covered. The summary panel renders `not_configured`, `empty`, `rebuilding`, `completed`, and `completed_with_failures` with counts/progress and links to `/desk/knowledge/articles`; no per-article rows or retry controls were added. Copy distinguishes document indexing from ticket query vectors and states that reading/keyword search remain available.
- Playwright now supplies a deterministic `AI_PROVIDER_ENCRYPTION_KEY` to the API, seed, and E2E Worker, resets non-demo provider configurations/defaults during global setup, and terminates the detached Worker process group during teardown so integration tests do not share its queue.
- Verification: `corepack pnpm typecheck` passed; `corepack pnpm lint` passed with 0 errors and 15 pre-existing warnings; Web Vitest passed 81/81 (19 files); `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build` passed; root tests passed 360/361 API tests with only the known pre-existing `demo/seed.integration.test.ts` analysis-status failure after resetting isolated services. Focused Playwright `e2e/ai-assistant-settings.spec.ts` passed 6/6 against the production build with isolated PostgreSQL and the deterministic key, covering desktop/mobile navigation in both locales, breadcrumb/overflow/drawer behavior, add/edit/validation, write-only keys, default lock and stale-lock recovery, former-default editing, dimensions persistence, activation acknowledgement and zero-article variants, every rebuild summary state, Agent denial, and read-only controls.
- Visual review: compared the implementation with both prototypes at 1440px and 390px, including the 600px provider dialog, 620px switch dialog, card rows, dark sidebar, and mobile drawer; no committed screenshot artifacts. Customer direct URLs still follow the shared workspace role boundary and redirect to the Customer portal rather than rendering the Agent no-access panel.
- E2E activation and rebuild states use route mocks for unseeded UI states; provider creation/editing/default activation and stale-lock recovery use the real API. No real AI provider is called.
