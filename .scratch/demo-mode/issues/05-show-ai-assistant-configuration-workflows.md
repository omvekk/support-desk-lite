# 05: Show AI Assistant configuration workflows in Demo Mode

**What to build:** A Demo Admin can browse AI Analysis and Vector Processing settings and explore the eligible provider setup actions through their final submission.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** resolved

**Source:** [Demo Mode Spec](../spec.md#demonstration-data), [Provider prototype references](../spec.md#prototype-references), and [AI Assistant Provider Spec](../../ai-assistant-providers/spec.md).

- [x] Admins can read the existing configuration metadata, defaults, and vector rebuild summary. Agent and Customer access stays forbidden. API keys and ciphertext remain absent from reads.
- [x] Admins can open the eligible add, edit, and set-default flows for both AI Assistant functions. Preserve the default configuration's existing edit restriction. The final action shows localized Demo Mode feedback and preserves inputs or the active dialog.
- [x] Ordinary Seed creates one fictional AI Analysis Provider Configuration using synthetic material. It provides a sample row without becoming a default, survives repeat Seed runs without duplication, and requires no provider call.
- [x] Verify the configuration and activation flows in actual Demo Mode and retain full-business coverage. Block direct Demo writes and verify no configuration, default, queue, rebuild, or provider side effect. Compare both settings references in both languages at desktop and narrow widths.

## Review record

- 2026-11-26: Seed now adds one deterministic, fictional Analysis provider configuration with synthetic key material, leaves the Analysis default unset, and remains idempotent. Demo provider reset preserves this sample for browser acceptance. Provider reads continue to return metadata only. The Admin settings pages keep add/edit/set-default controls available in Demo Mode; localized feedback stops final actions while retaining form values or the vector confirmation dialog. The default configuration remains non-editable.
- Focused PostgreSQL integration passed 11/11 across Seed and provider configuration coverage. It verifies one sample after repeat Seed, no Analysis default, Admin metadata/rebuild reads without API key or ciphertext, Agent/Customer denial, direct Demo create/edit/default blocking, unchanged provider/default state, and no rebuild queue call. Existing writable-mode provider operations remain covered.
- With `E2E_BUSINESS_READ_ONLY=true`, the actual Demo Admin browser journey and supplemental mocked workflow passed 2/2. The real journey logged in as Admin, edited the seeded Analysis sample and tried to set it as default, then checked the Vector rebuild summary and submitted Add once; localized feedback and retained input were visible, with no provider write request. The mock journey covers both functions' add/edit/default forms and the existing default edit restriction. The real Vector flow ran at 390px in Chinese without horizontal overflow.
- Reviewed both mapped HTML references and shared assets in English and Chinese at 1440px desktop and 390px narrow width. Analysis summary cards stack on narrow screens; Vector's summary and provider details reflow below the main content. The controls, default-edit guidance, metadata, and localized labels remain readable across the reviewed variants.
- `corepack pnpm lint` passed with 15 existing warnings; `corepack pnpm typecheck`, Web unit tests (89/89), fixture unit test (1/1), `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`, and `git diff --check` passed. The focused Playwright acceptance passed 2/2 after correcting a strict locator assertion. The full shared-service test suite was not run. No schema, migration, or dependency changes were needed.
- 2026-11-26 follow-up: The supplemental Demo Provider E2E now checks the row's `role="status"` feedback for Set as default. Its targeted rerun passed 1/1, including the subsequent Add/Edit flows, Vector settings journey, unchanged default, and no provider write requests.
