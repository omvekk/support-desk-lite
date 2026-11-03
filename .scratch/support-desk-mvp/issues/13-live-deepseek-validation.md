# 13: Independently verify real DeepSeek compatibility

**What to build:** A developer can explicitly run a small compatibility check against the configured official DeepSeek API and obtain evidence that the chosen adapter/model produces the existing business output, independently of deterministic automated tests.

**Priority:** P0

**Blocked by:** [10: Asynchronous AI analysis after ticket creation](10-asynchronous-ai-analysis.md).

**Status:** needs-info

**Source:** [Final Spec](../spec.md), confirmed provider/model, JSON Output, content-language behavior, timeout, and retry boundaries.

**Required reading:** [AGENTS.md](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read the [Spec prototype map and source precedence](../spec.md#prototype-and-ticket-map) before UI work; inspect its linked shared CSS, interaction script, and translation resources as well as the page HTML.

**Design and prototypes:** No new UI or dedicated prototype belongs to this developer-only check. The [existing AI panel](../../../prototypes/desk-ticket-detail.html) supplies product context only; its simulated output is not evidence of live provider compatibility and must not become a new evaluation screen.

- [x] Respect the explicit no-dedicated-prototype boundary above. Verify this developer-only interface or compatibility evidence against its Spec requirements; do not invent an approved product screen or change the existing product layouts to accommodate it.
- [x] Use the actual implemented AI invocation from Ticket 10: official DeepSeek API, configured deepseek-flash initial model, Thinking disabled, AI SDK generateText with Output.object and Zod, the four fixed output fields, 30-second per-call timeout, and SDK maxRetries 0. Do not create a second production provider path.
- [ ] Require an explicitly supplied server-side API key and funded access for this check; obtaining credentials/credit is an external prerequisite, not permission to request secrets in committed artifacts or expose them through Web. Use fictional sample content and record evidence without secrets, raw sensitive diagnostics, or customer data.
- [ ] Run a small representative set of Chinese, English, and common mixed-language original tickets, including technical terms and an explicit reply-language request differing from the original language. Check summary language, suggested-reply language, exact category/priority enums, valid JSON, and the unchanged four-field schema. UI locale is not a model input.
- [ ] Confirm the prompt explicitly requests JSON and gives the required structure example. Actual responses establish provider/adapter compatibility; Zod shape validation alone does not prove natural-language adherence. Do not claim specialized support for other languages.
- [ ] Keep malformed/blank/truncated/schema-invalid response and timeout fault injection deterministic in Ticket 10 tests. Record this live check separately from those tests; do not infer all failure handling is correct from a successful provider response.
- [x] Normal Vitest/Playwright runs remain deterministic and do not require paid provider availability. Live validation runs only explicitly in a local or controlled writable environment, never in public read-only deployment, and does not send customer replies or bypass queue/business protections.
- [ ] Record actual compatible dependency versions and observed output/limitations. If adapter integration fails, make only a necessary adjustment preserving the confirmed provider, initial model, validation, timeout, and retry boundaries; do not add provider fallback, language detection/translation calls, repair loops, tools, or a generic evaluation framework. Report unresolved compatibility failures rather than claiming success.
- [x] Keep API schemas, enum values, role/DTO isolation, next-intl labels, and original-language stored results unchanged. No new public endpoint or UI is needed for this explicit developer verification.
- [x] Run repository checks for any supporting implementation changes and verify ordinary tests remain independent of credentials. Fix introduced failures and report existing lint separately. Evidence must distinguish live checks from mocks and record that no UI language switch generated extra AI work.

## Comments

- Added the developer-only `corepack pnpm --filter @repo/api verify:deepseek --live` command. It requires explicit `--live`, `BUSINESS_READ_ONLY=false`, a server-side `DEEPSEEK_API_KEY`, and the specified `deepseek-flash` model before it creates the production Ticket 10 analyzer. It makes three sequential calls only when explicitly invoked, prints fictional-case output and resolved SDK/Zod versions without secrets, and leaves natural-language adherence for manual review. No UI, endpoint, fallback provider, or response-repair path was added.
- Local checks: changed-file Biome passed; API typecheck/build passed; API tests passed (72 tests, 8 integration suites skipped); CLI safety tests passed (4 tests). The package command was invoked with `--live` and an intentionally empty key under production env and failed before any provider request. No live provider request was made.
- External blocker: user configuration of a local `apps/api/.env.local` key and confirmation of funded DeepSeek access are still required before live validation. No key or provider response is recorded here. This ticket remains unresolved until actual API output, dependency versions, and language-adherence observations are recorded.
