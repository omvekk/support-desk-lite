# Support Desk Lite — AI Assistant Provider Settings

Status: Requirements clarified and implementation tickets published. The user confirmed manual Embedding activation with a background rebuild and the three verification entry points. This delivery covers requirements and engineering documentation only. Implementation and its acceptance checks are a separate delivery.

Baseline: [MVP Spec](../support-desk-mvp/spec.md), [Knowledge Base & RAG Spec](../knowledge-base-rag/spec.md), [engineering rules](../../AGENTS.md), [architecture](../../docs/architecture.md), [environment contract](../../docs/environment.md), [domain glossary](../../GLOSSARY.md), and [visual design](../../DESIGN.md). This follow-up supersedes the fixed runtime provider and model choices upon delivery. It preserves the [two-stage analysis](../../docs/adr/0003-separate-basic-analysis-and-knowledge-replies.md) and [retrieval-time eligibility](../../docs/adr/0004-knowledge-validity-at-retrieval-time.md) decisions.

## Confirmed Requirements

### Admin management and navigation

- Add a Support Desk top-level AI Assistant (`AI 助手`) menu with two children, AI Analysis (`AI 分析`) and Vector Processing (`向量数据处理`). Admins manage the two types independently. Agents and Customers have no navigation or API access to provider settings.
- Each type can hold multiple provider entries. An entry includes a display name, API Base URL, model ID, and API key. Saving an entry leaves the current default in effect. Admin explicitly chooses **Set as default** (`设为默认`). Each type has at most one effective entry, including under concurrent requests. There is no automatic selection, fallback, load balancing, or failover.
- Only the dedicated Admin settings API exposes provider metadata. Keys are write-only in the UI and API, encrypted at rest, and excluded from response bodies, logs, and diagnostics. API and Worker share server-side access to the encryption material. Enforce Admin authorization in Hono and the existing read-only restriction on every write.

### AI Analysis

- Support OpenAI-compatible Chat Completions (`POST /chat/completions`) with JSON output and existing application-side Zod validation. Responses, Anthropic Messages, and provider-specific protocol adapters are out of scope. API compatibility includes accepting the JSON mode used by both analysis stages and returning the expected business shape.
- The Worker reads the selected default at the start of each attempt. Any basic analysis and grounded reply calls in an attempt use that same analysis configuration. Changes apply to later attempts without restarting the Worker. Technical retries keep the existing basic-output reuse behavior.
- Retain queue retry ownership, per-call timeout and sanitized failure handling, input restrictions, content language, manual confirmation and Closed protections, and human review of replies. A missing or unavailable analysis default follows the existing technical failure path. Provider settings never expand ticket or Customer DTOs.

### Vector Processing

- Support multiple text Embedding provider entries and one manually selected default. Query and document embedding use the same active configuration.
- An Admin switch makes the selected provider effective and starts a background rebuild of currently published Public Knowledge. Rebuild uses the existing queue and article indexing states. Display the impact before confirmation, including that the selected provider receives published Public Knowledge for embedding and knowledge coverage can be temporarily reduced. The existing article reading and keyword search paths remain available.
- Distinct activations have separate vector provenance. Even when two models return the same dimension, only complete current Public Knowledge indexes from the active vector space are eligible for new retrieval. Newly rebuilt articles become eligible individually. With a configured provider and no eligible material, keep the existing Insufficient Knowledge behavior. Missing configuration and provider or indexing errors keep the existing technical failure/retry behavior.
- Internal, draft, and archived content remains outside Embedding and retrieval. A superseded job may finish its network call but cannot publish its vectors as current for a newer activation or article release. Previously saved ticket suggestions and the existing retrieval-time boundary for suggestions already in flight remain in effect.
- Setting the current provider as default again is idempotent. Switching back to a previous entry is another manual activation with a rebuild. The existing article index failure and retry controls must cover failed rebuild items.

## Engineering Design

### Persistence and activation

- Persist provider entries and the two default selections in PostgreSQL. Keep the data access and Hono subrouter API-local. Share request and response contracts through `packages/contracts`. The Web feature uses Hono RPC and owns its form and query state.
- Use an activation identity separate from the configured provider name and key. Associate the identity with indexed data and enforce it in the retrieval SQL and in the index completion transaction. Capture a coherent configuration at each job or retrieval boundary. Coordinate activation with article publishing, archiving, retries, and index writes so stale work cannot restore old vectors or leave a current Public release outside the rebuild.
- Record affected releases and new index submissions consistently when switching. Reuse the existing enqueue-after-commit and enqueue-failure behavior so failures are visible and retryable within the current queue reliability boundary. Keep the existing read-only Worker startup guard.
- Suggested settings behavior for implementation: allow editing names and replacing keys with no key echo. Treat changes to the effective Embedding endpoint, model, or vector semantics as a new activation requiring the same explicit confirmation and rebuild. A separate inactive entry is a straightforward way to prepare those changes. Deletion and connection testing are outside this slice.
- Validate provider Base URLs before outbound use and protect API and Worker requests from redirects or resolution into unintended internal destinations. Choose and test the outbound enforcement mechanism during implementation. Keep credential storage, URL safety, and connection diagnostics server-side.

### Embedding compatibility

- Recommended first-release design: support the OpenAI-compatible `POST /embeddings` contract and retain `vector(1024)` storage. Accept models that return 1024 dimensions by default or let the client request 1024 using a supported `dimensions` parameter. This accommodates multiple providers without a storage migration for each new model. Models requiring another dimension or a native protocol need a separate design decision.
- API compatibility covers request and response shape. Model compatibility also depends on supported dimensions, input and batch limits, and relevance on the repository's Chinese, English, and mixed-language corpus. Validate shape and vector values at the provider boundary. Calibrate the retrieval distance threshold for each supported model before production use. A successful request and a matching dimension alone provide no evidence of retrieval quality.
- Alibaba Cloud Model Studio's `qwen3.7-text-embedding` uses 1024 dimensions by default. OpenAI `text-embedding-3` and later models that support the `dimensions` parameter can request 1024. These are candidates for the same protocol and storage path. Actual account, model, and retrieval compatibility require separately authorized validation. [Alibaba Cloud Embedding API](https://www.alibabacloud.com/help/en/model-studio/embedding-interfaces-compatible-with-openai), [OpenAI Embeddings API](https://developers.openai.com/api/reference/resources/embeddings/methods/create), [pgvector](https://github.com/pgvector/pgvector).

### Upgrade path

- The proposed cutover is for Admin to recreate the existing OpenDesign and Qwen entries from the deployment's values and explicitly set each default. The first managed Embedding activation rebuilds legacy indexes, which have no managed activation identity. No credential import or live provider call occurs during schema migration.
- After cutover, the Worker uses the saved defaults for business traffic. Replace runtime `OPENDESIGN_*` and `QWEN_EMBEDDING_*` requirements in the Worker environment and production templates. Document the server-only encryption configuration and any separately invoked developer verification inputs. Preserve existing ticket results, published articles, and account permissions during upgrade.

## Prototype and Ticket Map

The two settings pages have no dedicated approved HTML prototype. Use the existing Knowledge navigation and category management as references for the sidebar hierarchy, list rows, form feedback, and responsive shell. Follow DESIGN.md for shared components and compare both languages at desktop and narrow widths during implementation. [Category management](../../prototypes/knowledge-categories.html), [Knowledge list](../../prototypes/knowledge-list.html), [shared CSS](../../prototypes/assets/app.css), [Knowledge CSS](../../prototypes/assets/knowledge.css), [shared script](../../prototypes/assets/app.js), [Knowledge script](../../prototypes/assets/knowledge.js), [translations](../../prototypes/assets/i18n.js).

Use the existing [Knowledge index failure view](../../prototypes/knowledge-editor.html?index=failed-now) and [ticket insufficient-knowledge view](../../prototypes/desk-ticket-detail.html?reply=insufficient) for reused downstream status feedback. Review the [MVP prototype map](../support-desk-mvp/spec.md#prototype-and-ticket-map) and [Knowledge prototype map](../knowledge-base-rag/spec.md#approved-prototype-map) before implementation.

| Ticket | Blocked by | Status |
| --- | --- | --- |
| [01: Manage provider entries and defaults through the Admin API](issues/01-admin-provider-settings.md) | None | ready-for-agent |
| [02: Run ticket analysis with the selected Chat Completions provider](issues/02-chat-completions-runtime.md) | 01 | ready-for-agent |
| [03: Activate Embedding providers and rebuild Public Knowledge indexes](issues/03-embedding-activation-and-rebuild.md) | 01 | ready-for-agent |
| [04: Add the AI Assistant settings pages](issues/04-ai-assistant-settings-pages.md) | 01, 03 | ready-for-agent |
| [05: Verify upgrade and deployment](issues/05-upgrade-and-acceptance.md) | 02, 03, 04 | ready-for-agent |

## Verification Entry Points

1. **Admin page and API.** Verify role and read-only enforcement, adding two providers of each type, write-only key handling, and the explicit single-default action. Use the browser for navigation, confirmation and feedback, and the API for authority and concurrent writes.
2. **Ticket analysis Worker.** Verify the real Worker entry calls the mock provider through Chat Completions using the current analysis default, reuses the attempt configuration, and preserves the structured-output and two-stage behavior.
3. **Public Knowledge publish and retrieve.** Verify activation and background reindex through the existing workflow. Check that old vectors, in-flight stale jobs, and non-Public releases cannot become eligible, including for two 1024-dimensional providers. Verify current indexing, lookup, and failed-item retry with deterministic Embedding responses.

Ordinary verification uses isolated PostgreSQL/Redis as required by the interface and deterministic provider mocks. Real compatibility, account access, and retrieval relevance are separately authorized live checks. Ticket publication records the acceptance criteria and does not authorize their execution.
