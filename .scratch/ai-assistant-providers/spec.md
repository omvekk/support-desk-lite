# Support Desk Lite — AI Assistant Provider Settings

Status: Requirements clarified and implementation tickets published. The user confirmed manual Embedding activation with a background rebuild, the three verification entry points, and the four decisions from the OpenDesign prototype review on 2026-11-20. Prototype revisions and production implementation are pending.

Baseline: [MVP Spec](../support-desk-mvp/spec.md), [Knowledge Base & RAG Spec](../knowledge-base-rag/spec.md), [engineering rules](../../AGENTS.md), [architecture](../../docs/architecture.md), [environment contract](../../docs/environment.md), [domain glossary](../../GLOSSARY.md), and [visual design](../../DESIGN.md). This follow-up supersedes the fixed runtime provider and model choices upon delivery. The [Embedding activation ADR](../../docs/adr/0005-rebuild-knowledge-indexes-after-embedding-activation.md) follows the existing [two-stage analysis](../../docs/adr/0003-separate-basic-analysis-and-knowledge-replies.md) and [retrieval-time eligibility](../../docs/adr/0004-knowledge-validity-at-retrieval-time.md) decisions.

## Confirmed Requirements

### Admin management and navigation

- Add a Support Desk top-level AI Assistant (`AI 助手`) menu with two children, AI Analysis (`AI 分析`) and Vector Processing (`向量数据处理`). Admins manage the two types independently. Agents and Customers have no navigation or API access to provider settings.
- Each type can hold multiple Provider Configurations with a display name, API Base URL, model ID, and API key. Admin chooses **Set as default** (`设为默认`) separately from saving. Each type has at most one default in effect, including under concurrent requests. There is no automatic selection, fallback, load balancing, or failover.
- The current default configuration is read-only in both settings pages. Admin must set another configuration of the same type as default before editing the former default, including its display name or API key. Admin can add a candidate when no other configuration exists. Saving changes to an inactive configuration keeps it inactive until Admin explicitly selects it again.
- The first release accepts publicly routable HTTPS Base URLs. Internal gateways and HTTP are outside this release.
- Only the dedicated Admin settings API exposes provider metadata. Keys are write-only in the UI and API, encrypted at rest, and excluded from response bodies, logs, and diagnostics. API and Worker share server-side access to the encryption material. Enforce Admin authorization in Hono and the existing read-only restriction on every write.

### AI Analysis

- Support OpenAI-compatible Chat Completions (`POST /chat/completions`) with JSON output and existing application-side Zod validation. Responses, Anthropic Messages, and provider-specific protocol adapters are out of scope. API compatibility includes accepting the JSON mode used by both analysis stages and returning the expected business shape.
- The Worker reads the selected default at the start of each attempt. Any basic analysis and grounded reply calls in an attempt use that same analysis configuration. Changes apply to later attempts without restarting the Worker. Technical retries keep the existing basic-output reuse behavior.
- Retain queue retry ownership, per-call timeout and sanitized failure handling, input restrictions, content language, manual confirmation and Closed protections, and human review of replies. A missing or unavailable analysis default follows the existing technical failure path. Provider settings never expand ticket or Customer DTOs.

### Vector Processing

- Support multiple text Embedding Provider Configurations with one manually selected default. The first release uses OpenAI-compatible `POST /embeddings` and requires 1024-dimensional vectors. Each configuration offers an **Explicitly request 1024 dimensions** option. By default, omit the `dimensions` parameter and validate the model's returned dimension. When enabled, send `dimensions: 1024` and apply the same response validation.
- Query and document embedding use the same active configuration. Explain the two data uses in the settings page. Indexing sends the applicable Published Content of Public Knowledge to the current Embedding service. Generating a query vector uses the ticket's original subject and initial description. [Query input boundary](../knowledge-base-rag/spec.md#ticket-analysis-and-rag-flow).
- An Admin switch makes the selected provider effective and starts a background rebuild of currently published Public Knowledge. Rebuild uses the existing queue and article indexing states. Display the impact before confirmation, including that the selected provider receives published Public Knowledge for embedding and knowledge coverage can be temporarily reduced. The existing article reading and keyword search paths remain available.
- Distinct activations have separate vector provenance. Even when two models return the same dimension, only complete current Public Knowledge indexes from the active vector space are eligible for new retrieval. Newly rebuilt articles become eligible individually. With a configured provider and no eligible material, keep the existing Insufficient Knowledge behavior. Missing configuration and provider or indexing errors keep the existing technical failure/retry behavior.
- Internal, draft, and archived content remains outside Embedding and retrieval. A superseded job may finish its network call but cannot publish its vectors as current for a newer activation or article release. Previously saved ticket suggestions and the existing retrieval-time boundary for suggestions already in flight remain in effect.
- Setting the current configuration as default again is idempotent. Switching back to a previous configuration is another manual activation with a rebuild. The Vector Processing page shows the current rebuild state and completed and failed article counts, with a link to the Knowledge list. Article-level status and retry stay in the existing Knowledge workflow. Show zero affected articles accurately and distinguish ongoing work from finished work with failures.

## Engineering Design

### Persistence and activation

- Persist provider entries and the two default selections in PostgreSQL. Keep the data access and Hono subrouter API-local. Share request and response contracts through `packages/contracts`. The Web feature uses Hono RPC and owns its form and query state.
- Use an activation identity separate from the configured provider name and key. Associate the identity with indexed data and enforce it in the retrieval SQL and in the index completion transaction. Capture a coherent configuration at each job or retrieval boundary. Coordinate activation with article publishing, archiving, retries, and index writes so stale work cannot restore old vectors or leave a current Public release outside the rebuild.
- Record affected releases and new index submissions consistently when switching. Reuse the existing enqueue-after-commit and enqueue-failure behavior so failures are visible and retryable within the current queue reliability boundary. Keep the existing read-only Worker startup guard.
- Enforce the edit lock in the form and at the server write boundary. Evaluate the current default when applying the write, so a candidate that became default after the form opened is also protected. A replacement key takes effect when later analysis, indexing, or retrieval work loads that configuration after activation. The external provider controls revocation of the previous key. Deletion and connection testing are outside this slice.
- Validate the HTTPS Base URL at the API boundary. Enforce public outbound destinations at runtime for both Worker consumers, including protections against redirects and DNS resolution into non-public networks. Choose and test the enforcement mechanism during implementation. Keep credential storage, URL safety, and connection diagnostics server-side.

### Embedding compatibility

- Keep `vector(1024)` storage and apply the configured dimensions option to both query and document embedding. Models that can only return other dimensions or require a native protocol need a separate design decision.
- API compatibility covers request and response shape. Model compatibility also depends on supported dimensions, input and batch limits, and relevance on the repository's Chinese, English, and mixed-language corpus. Validate shape and vector values at the provider boundary. Calibrate the retrieval distance threshold for each supported model before production use. A successful request and a matching dimension alone provide no evidence of retrieval quality.
- Alibaba Cloud Model Studio's `qwen3.7-text-embedding` uses 1024 dimensions by default. OpenAI `text-embedding-3` and later models that support the `dimensions` parameter can request 1024. These are candidates for the same protocol and storage path. Actual account, model, and retrieval compatibility require separately authorized validation. [Alibaba Cloud Embedding API](https://www.alibabacloud.com/help/en/model-studio/embedding-interfaces-compatible-with-openai), [OpenAI Embeddings API](https://developers.openai.com/api/reference/resources/embeddings/methods/create), [pgvector](https://github.com/pgvector/pgvector).

### Upgrade path

- The proposed cutover is for Admin to recreate the existing OpenDesign and Qwen entries from the deployment's values and explicitly set each default. The first managed Embedding activation rebuilds legacy indexes, which have no managed activation identity. No credential import or live provider call occurs during schema migration.
- After cutover, the Worker uses the saved defaults for business traffic. Replace runtime `OPENDESIGN_*` and `QWEN_EMBEDDING_*` requirements in the Worker environment and production templates. Document the server-only encryption configuration and any separately invoked developer verification inputs. Preserve existing ticket results, published articles, and account permissions during upgrade.

## Prototype and Ticket Map

OpenDesign drafted both settings pages. Use them as layout references with the current sidebar and shared assets. Design acceptance is pending the [prototype review follow-up](issues/04-ai-assistant-settings-pages.md#comments). Compare both languages at desktop and narrow widths. [AI Analysis](../../prototypes/ai-analysis-settings.html), [Vector Processing](../../prototypes/vector-processing-settings.html), [shared resources and verification guidance](../../DESIGN.md#当前原型与验收).

Use the current editor and ticket-detail prototypes for the placement of downstream feedback. Verify index failure/retry and Insufficient Knowledge in the application test environment. [MVP prototype map](../support-desk-mvp/spec.md#prototype-and-ticket-map), [Knowledge prototype map](../knowledge-base-rag/spec.md#current-prototype-map), [technical failure and retry](../../apps/web/e2e/knowledge-rag-technical-retry.spec.ts), [insufficient knowledge](../../apps/web/e2e/knowledge-rag-insufficient.spec.ts).

| Ticket | Blocked by | Status |
| --- | --- | --- |
| [01: Manage provider entries and defaults through the Admin API](issues/01-admin-provider-settings.md) | None | ready-for-agent |
| [02: Run ticket analysis with the selected Chat Completions provider](issues/02-chat-completions-runtime.md) | 01 | ready-for-agent |
| [03: Activate Embedding providers and rebuild Public Knowledge indexes](issues/03-embedding-activation-and-rebuild.md) | 01 | ready-for-agent |
| [04: Add the AI Assistant settings pages](issues/04-ai-assistant-settings-pages.md) | 01, 03 | ready-for-agent |
| [05: Verify upgrade and deployment](issues/05-upgrade-and-acceptance.md) | 02, 03, 04 | ready-for-agent |

## Verification Entry Points

1. **Admin page and API.** Verify role and read-only enforcement, adding two configurations of each type, write-only keys, public HTTPS destinations, and the explicit single-default action. Verify that a default rejects every edit, including when a previously opened edit becomes stale, and that switching away makes the former default editable without reactivating it on save.
2. **Ticket analysis Worker.** Verify the real Worker entry calls the mock provider through Chat Completions using the current analysis default, reuses the attempt configuration, and preserves the structured-output and two-stage behavior.
3. **Public Knowledge publish and retrieve.** Verify both dimensions option values, activation and background reindex through the existing workflow. Check that old vectors, in-flight stale jobs, and non-Public releases cannot become eligible, including for two distinct 1024-dimensional configurations. Verify the rebuild summary, current indexing, lookup, and failed-item retry with deterministic Embedding responses.

Ordinary verification uses isolated PostgreSQL/Redis as required by the interface and deterministic provider mocks. Real compatibility, account access, and retrieval relevance are separately authorized live checks. Ticket publication records the acceptance criteria and does not authorize their execution.
