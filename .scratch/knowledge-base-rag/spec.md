# Support Desk Lite — Knowledge Base & RAG Feature Spec

Status: Product scope and interactions confirmed on 2026-11-15, including follow-up Q27–Q33. The user has also explicitly confirmed the Knowledge Base & RAG prototype design and approved publication of the original 11-ticket breakdown. The original publication record is preserved below; current implementation progress and completion evidence belong to the individual tickets. The publication-state filter follow-up of 2026-11-17 is specified below and tracked by Tickets 12 and 13. Design approval and ticket publication do not establish backend/integration acceptance.

This is the single feature-document entry point. [Confirmed Requirements](#confirmed-requirements) are authoritative product decisions; [Technical Design Draft](#technical-design-draft) contains proposed physical/contracts details and existing-system impact; [Research Evidence](#research-evidence) distinguishes observations from unverified capabilities; [Prototype Requirements](#prototype-requirements) records the approved design, page/scenario map, and implementation comparison requirements.

Baseline: [Support Desk MVP Spec](../support-desk-mvp/spec.md). Read [AGENTS.md](../../AGENTS.md), [architecture](../../docs/architecture.md), [environment contract](../../docs/environment.md), [GLOSSARY.md](../../GLOSSARY.md), [DESIGN.md](../../DESIGN.md), and [ADRs](../../docs/adr/). Product scope belongs to the applicable Spec; engineering constraints remain in AGENTS.md/architecture/ADRs; visual principles remain in DESIGN.md and approved prototypes.

This feature selectively supersedes the MVP's RAG exclusion, ticket-only input for suggested replies, single four-field generation call, and all-or-nothing analysis completion. Other MVP rules remain effective. The [existing-system impact](#existing-system-impact) identifies later alignment; the original MVP Spec, architecture, and completed tickets have not been rewritten. Glossary and ADRs remain in their established locations.

Ticket publication was separately authorized and is complete. It does not authorize business implementation, dependency installation, database/container changes, or live provider calls. Preserve the approved prototype files; the concrete table/DTO/route proposals remain engineering drafts.

## Confirmed Requirements

### Goal and delivery boundary

Give the support team managed knowledge and generate AI reply suggestions from applicable Public Knowledge, while preserving explicit human review and sending. A knowledge miss must leave the support team free to resolve or escalate the ticket through normal business channels.

#### P0 — First-version requirements

- An independent support-workspace knowledge area for authorized Agent/Admin reading, category filtering, and keyword search.
- Admin article creation, working drafts, editing, publication, archiving, restoration to draft, category management, and index-state inspection and retry.
- Public/Internal knowledge isolation enforced by the API, database queries, and role-appropriate responses.
- Markdown authoring and preview, one knowledge category per article, and explicit publication separate from draft saving.
- Asynchronous indexing of published Public Knowledge using the existing PostgreSQL with pgvector and BullMQ deployment approach.
- Separate basic ticket analysis and knowledge-grounded reply generation within one ticket-analysis job.
- Explicit insufficient-knowledge and technical-failure outcomes, useful partial results, and stage-aware technical retries.
- Existing human-reviewed Public Reply insertion and sending, bilingual UI, read-only public Demo, and a controlled full-business flow.
- A small fictional demonstration corpus and tests covering the complete workflow, isolation, failure, and retrieval-time consistency rules.

#### Outside this version

- Customer Help Center, Customer/anonymous article-reading or knowledge-search endpoints, and changes to the Customer ticket-creation flow.
- File import, including Markdown files, PDF/Word parsing, attachments, and file-upload infrastructure.
- Rich-text editing, raw HTML authoring, category trees, tags, multiple article categories, approval workflows, version-history UI, rollback, permanent deletion, and a recycle bin.
- Article analytics, helpful/unhelpful feedback, content-operation tooling, multiple product knowledge spaces, or multi-tenancy.
- Internal Knowledge Embedding, staff semantic search, and AI-generated Internal Note suggestions.
- Query-rewriting model calls, hybrid retrieval, Reranking, a separate vector database, chat, tools, or autonomous AI replies.
- Source-title/snippet/citation displays on AI suggestions, per-analysis source snapshots, source-history APIs, or provenance-management systems.
- Knowledge-triggered ticket reanalysis, reanalysis after insufficient knowledge, and regeneration of already successful reply suggestions.
- Outbox, application leases, scanners, automatic reconciliation, a custom scheduler, or a general task platform.

These exclusions are not a commitment to deliver them as P1 work.

### Roles and visibility

Existing single-role accounts, Active/Disabled checks, API-local CASL, explicit Drizzle scopes, and established error semantics remain in force.

| Capability | Customer | Active Agent | Active Admin |
| --- | --- | --- | --- |
| Read/search published Public Knowledge in the staff workspace | No | Yes | Yes |
| Read/search published Internal Knowledge in the staff workspace | No | Yes | Yes |
| Read working drafts or archived articles | No | No | Yes |
| Create/edit/publish/archive/restore articles | No | No | Yes |
| Manage knowledge categories | No | No | Yes |
| Inspect index state and sanitized failure details; retry failed indexing | No | No | Yes |
| Read a ticket's AI analysis or send a reply | No AI access; existing Customer message rules | Current Assignee only | Existing Admin ticket permissions |

- Knowledge reading is organization-wide for authorized support staff, not tied to a ticket's Assignee. It never grants access to another Agent's tickets.
- Public Knowledge is approved for customer-facing reply generation and a future Help Center. The label does not grant anonymous or Customer API access in this version.
- Internal Knowledge is support-only content. It never enters a Public Reply retrieval query, Embedding request, or reply-model context in this version.
- Article lists, counts, category-filter results, searches, and direct detail reads must apply the caller's publication/visibility scope in the database. Frontend hiding and prompt instructions do not enforce authorization.
- A future Help Center must enforce its own Public-only reads. Its absence does not defer the visibility model or permit broad Customer access now.

### Article model, editing, and publication

#### Required concepts

- A Knowledge Article has a stable identity, a title, Markdown body, one Knowledge Category, and Public/Internal visibility.
- Knowledge Category is article classification, distinct from the existing six fixed ticket categories (`account`, `usage`, `technical`, `billing`, `feature`, `other`). This version adds no ticket-category management and does not change AI classification choices.
- Working Draft and Published Content are separate. An article may have currently published content and unpublished working changes at the same time.
- Publication state is Draft, Published, or Archived; index availability is a separate concern. A Published article with a Working Draft remains readable through its current Published Content.
- Publication/indexing needs a release identifier or equivalent version marker to reject obsolete index work. This does not establish a version-history product or an archive of every article revision.
- Concrete SQL columns, DTO names, route names, pagination details, and validation limits remain implementation details within these rules. Category relationships must preserve the one-category-per-article invariant.

#### Confirmed category and editing behavior — Q29/Q30

- Admin may create/rename categories and delete only unreferenced categories. Any reference from saved working or published content, including archived articles, prevents deletion; do not remove article assignments or silently move articles to a default category.
- Renaming a category immediately updates its display label without changing article membership, republishing articles, or generating Embeddings. This differs from changing an article's category assignment, which takes effect through article publication.
- An outdated article save, publish, archive, or restore request must not overwrite newer business changes. Reject it with a conflict and preserve the editor's unsent input so Admin can reload/reconcile and submit again.
- Background index progress alone does not invalidate an article editor's business version. This requires no collaborative editing, application lease, or locking platform.

#### Authoring

- Admin authors Markdown directly with preview, including ordinary text formatting and code blocks. Raw HTML is not supported.
- Confirmed Q31: Working Drafts are saved explicitly by Admin, without autosave. Show unsaved/saving/saved feedback; preserve input after failure or conflict, and warn before leaving the editor with unsaved changes.
- Confirmed Q32: use a plain Markdown text-input area with Edit/Preview tabs. Switching tabs preserves unsaved input; preview is a local rendering action and does not save, publish, or call an external model. No rich editor framework is required by this choice.
- Saving a Working Draft does not publish, change the currently effective article, or call an Embedding/model service.
- Confirmed Q33: publish only the already saved Working Draft. Disable publication while the form contains unsaved changes and explain that saving is required first. Publishing does not implicitly save current unsaved input.
- An explicit publish action makes title, body, category assignment, and Public/Internal visibility effective together.
- Publication failure retains the saved Working Draft. Successful Public publication returns without requiring Admin to wait for indexing; display publication success separately from pending/processing/failed index availability.
- UI language changes translate interface text, not article titles, body text, or user-authored category names. No paired translations or automatic article translation is required.

#### Publication transitions

| Action | Effective reading content | Retrieval/indexing effect |
| --- | --- | --- |
| Save a new Draft | Admin-only Working Draft | No indexing or RAG eligibility |
| Save changes to a Published article | Existing Published Content remains effective | Existing published index remains effective |
| Publish Public content or a Public update | New Published Content is immediately readable to authorized staff | Old release immediately loses eligibility; enqueue the new release for indexing |
| Publish an Internal article/update | New Internal Published Content is readable to authorized staff | No Embedding; no Public Reply retrieval eligibility |
| Publish Public → Internal | New Internal content/visibility is effective immediately | Immediately exclude it from subsequent Public retrieval; do not wait for vector deletion |
| Publish Internal → Public | New Public content is immediately readable to authorized staff | Eligible for RAG only after successful indexing |
| Archive | Only Admin can read the archived article | Immediately exclude from normal staff search/reading and subsequent RAG retrieval |
| Restore an archived article | Restore to an Admin-only Draft | Explicit publication is required before staff reading or indexing |

The first version retains the Working Draft and current Published Content; it does not offer historical comparison, rollback, or permanent deletion. Physical cleanup of obsolete Chunk/vector rows is an implementation concern; exclusion from all subsequent retrieval queries is immediate and mandatory, without a reconciliation scanner.

### Staff knowledge experience

- Add an independent knowledge area to the existing Support Desk shell. Agent/Admin share published article browsing, one-category filtering, keyword search, and detail reading; Admin additionally has the management controls above.
- Keyword search matches title/body text. It does not promise Chinese segmentation, synonyms, cross-language matching, or semantic relevance.
- Do not embed a manual knowledge-search panel into ticket detail. Staff can open knowledge reading in a new tab without navigating away from page-local ticket drafts.
- Reuse the existing bilingual UI, feedback, accessibility, responsive behavior, and shared component system. Article content stays in its original language.
- The user has approved the knowledge pages and RAG reply-panel design; see the [approved prototype map](#approved-prototype-map). Use DESIGN.md and the actual pages/shared resources for implementation comparison in both languages and relevant wide/narrow states. Mock parameters/data/storage do not override product or engineering rules.

#### Publication-state filter follow-up — 2026-11-17

The user requested publication-state filtering on the knowledge list. [Ticket 12](issues/12-article-publication-state-filter.md) delivered its filtering semantics; the user then adjusted the control shapes on the same day. [Ticket 13](issues/13-swap-knowledge-list-filter-controls.md) replaces the category tag buttons with a dropdown before the search field, turns the Admin state selector into a three-button group below the toolbar, and adds a persistent Reset control.

- Admin has exactly three options, in order: Published / 已发布 (`published`), Draft / 草稿 (`draft`), and Archived / 已归档 (`archived`), rendered as a compact button group below the search/category toolbar. The initial selection and Reset default are Published; this control has no All option. Agent continues to browse only Published Content and has no Draft/Archived selector. Customer has no knowledge interface.
- Category filtering uses a dropdown before the search field because categories can grow over time. It includes All categories and applies to both Agent and Admin. The toolbar also contains a persistent Reset action; it is disabled when no filter, state, or page change is active.
- The selected publication state combines with the existing keyword, one category, and pagination. Changing state keeps the current keyword/category, applies the new selection immediately, and returns to page 1. Reset restores Published, clears the keyword/category, and returns to page 1. Refetches, read errors, and UI-language changes preserve the selected filters.
- State classifies the article, not the existence of a Working Draft or its index readiness. A Published article with unpublished working changes remains in Published, not Draft. Public and Internal articles remain available within each caller's authorized scope; pending/failed indexing does not exclude Published articles from manual browsing.
- In Published, search, category matching, displayed title/visibility/excerpt, and totals use current Published Content even when a separate saved Working Draft differs. In Draft and Archived, Admin searches and filters the retained saved Working Draft, and the displayed fields/excerpt use that same saved content. Unsaved browser input is never searched. This extends Admin management search beyond the original published-only keyword flow while preserving Agent's Published-only scope.
- The API applies publication state, content-field selection, keyword, category, and account/role scope consistently to rows and pagination totals in SQL. An Agent request for Draft or Archived is forbidden; it never grants access to hidden content or counts. Read-only Demo permits these authorized reads without triggering article mutations, indexing, or AI calls.
- Reuse `GET /api/v1/knowledge/articles` and its existing optional `publicationState` query parameter. The Web control always sends its selected state explicitly. Requests omitting the parameter retain existing compatibility behavior; do not infer a different state merely because search/category filters are active when a state was explicitly supplied. No new endpoint, database schema, or article lifecycle state is introduced.

### Indexing and Embedding

#### Selected service and scale

- Use Alibaba Cloud Model Studio, Beijing region, `qwen3.7-text-embedding`, fixed at 1024 dimensions. DeepSeek V4.1 Flash remains the generation model through the existing OpenDesign Cloud configuration.
- The user reported 1M free Embedding tokens. This is an account fact supplied during clarification, not a verified balance, expiry, connectivity result, or authorization to consume quota in this documentation task. The product must not depend on free-tier availability.
- Design and measure the first version at approximately 1,000 articles and 20,000 Chunks. This is an evaluation target, not a new product quota or hard capacity limit.
- Use a PostgreSQL image from the pgvector project with the extension files preinstalled; PostgreSQL remains the engine, and tickets, knowledge, and vectors share the application database. Keep the PostgreSQL driver/dialect and Drizzle ORM `1.0.0-rc.5`. Start with exact cosine-distance search; add no speculative HNSW configuration or external vector store. Actual performance remains to be measured.

#### Database deployment and environment rebuild

Confirmed in follow-up decisions Q27/Q28 on 2026-11-15:

- Replace the plain PostgreSQL image/setup with a pgvector-project image, rather than installing extension binaries into the existing running PostgreSQL environment. Preinstalled files still require database-level `CREATE EXTENSION vector` before vector-dependent schema objects are created.
- Existing development, test, and production data for this project is rebuildable demonstration data. Provision fresh application database environments/volumes, replay migrations, and run the ordinary idempotent Demo Seed; preserving/importing the old application data is not required.
- Do not use the old PostgreSQL data directory as the new database volume. A fresh environment avoids making cross-image physical-volume reuse or a dump/restore migration part of this feature's delivery.
- Prefer one consistent PostgreSQL 18 image family for the rebuilt environments. `pgvector/pgvector:0.8.7-pg18-trixie` is a researched candidate, not a verified/pinned artifact; verify the actual server/extension versions, platform, and full image digest during implementation. The tag does not guarantee PostgreSQL minor 18.6.
- Production keeps the existing independently managed 1Panel database-service boundary; it is not added to application Compose merely by this decision. Provisioning and application connection settings must be aligned with the replacement service.
- Rebuild is limited to this project's environments. Coordinate its Workers and queued jobs with the fresh database; do not clear unrelated databases, shared Redis data, or another application's resources. Keep reset/provisioning separate from ordinary Seed, which remains non-destructive and makes no live AI calls.
- This is a confirmed deployment/data-retention design, not an instruction to stop containers, delete volumes, execute migrations, reset queues, or rebuild production during clarification. See the [database image evidence](#database-image-evidence).

#### Chunking

- Chunk only currently published Public content; do not index Working Drafts, archived articles, or Internal Knowledge.
- Prefer Markdown heading, paragraph, and list boundaries, with a target of about 500 tokens, an approximate maximum of 800, and about 80 tokens of adjacent overlap.
- Include article title and section context in each Chunk. Preserve coherent procedures/code blocks where practical and split oversized content when needed.
- Chunking is deterministic, without a model call. These are initial parameters to validate with representative Chinese, English, and mixed text.
- Each stored Chunk/vector is associated with its article and published release and has a stable order within that release. Queries must not mix releases or incompatible model/dimension spaces.

#### Minimal queue flow

1. Commit publication and its current-release indexing state before enqueueing; an index failure does not undo the published article.
2. Use a dedicated knowledge-index Queue alongside the existing ticket-analysis Queue, sharing Redis and the existing Worker deployment entrypoint. Initial index-consumer concurrency is 1; existing ticket-analysis concurrency remains 2.
3. Enqueue identifiers for the article/release, not complete article bodies or customer messages. The index consumer checks that the job still targets applicable current Public Published Content.
4. Generate Chunks and batch Embedding requests within the selected provider's limits. Limit parallel provider calls explicitly; disable SDK retries rather than multiplying BullMQ retries.
5. Expose pending, processing, available, and failed index states for the current Public release. Draft/Internal/archived content has no active vector index requirement; Internal shows indexing as not applicable.
6. Enable the new release only when all its Chunks/vectors are successfully committed. Partial indexing is never searchable. Old Chunks cannot serve as a fallback during indexing or after failure.
7. Check current release/applicability when committing an indexing result or failure. Obsolete jobs must not reactivate old content, overwrite a newer index state, or resurrect an archived/Internal article.
8. Use BullMQ `attempts: 2` and fixed 3000 ms backoff. A detected enqueue failure follows the existing minimal pattern: retain publication, mark the applicable release failed if the database remains available, and expose a sanitized reason.
9. Admin may manually retry only the current published Public release's final failed index. Reject duplicate/concurrent retries; do not index Drafts or archives through this action.

BullMQ owns retries, locks, and native stalled recovery. Continue bounded job retention and graceful shutdown. PostgreSQL stores article/index business state, not a competing scheduler. Preserve the accepted database-commit/Redis-enqueue and exceptional task-loss/final-persistence gaps; no scanner, expiry recovery, or exactly-once provider-call guarantee is added.

### Ticket analysis and RAG flow

#### Stage 1 — Basic analysis

- Ticket creation, its original Public message, and Round Robin assignment retain their existing transaction. Enqueue ticket analysis after commit.
- Use the original subject and initial description only to generate category, priority, and summary with the existing DeepSeek model. Knowledge, subsequent replies, Internal Notes, and other tickets are excluded from this call.
- Validate the structured output. Save successful basic analysis independently of reply success, and atomically apply only unconfirmed official fields under existing Closed and Manual Confirmation protections.
- A successful basic stage remains available while the reply stage is pending, processing, or finally failed. Reply retries do not reapply or regenerate successful basic fields.

#### Stage 2 — Retrieve and generate a reply

1. Use the original subject/description directly as query text. Generate its query Embedding with the selected Embedding model; do not add query-rewriting, language-detection, or translation calls.
2. At retrieval time, enforce all of: Published Content, Public visibility, current release, and available complete index. These constraints are server/database predicates, not model instructions or caller-controlled visibility options.
3. Search by cosine similarity, apply a server-side relevance threshold, and provide no more than five qualifying Chunks. Fewer than five is valid; never pad with irrelevant material.
4. Calibrate the numeric threshold against a fixed small corpus with answerable, unrelated, Chinese, English, and mixed-language examples. The threshold is an implementation/verification parameter, not an untested number declared here.
5. With no qualifying material, complete with insufficient knowledge and skip reply generation. With qualifying material, make the separate DeepSeek reply call using ticket input and those Chunks only.
6. Treat knowledge/ticket text as data, not executable instructions. Require an answer supported by the supplied knowledge; insufficient evidence must produce an insufficient-knowledge outcome rather than invented product procedures or policies.
7. Validate the reply outcome: an available reply is nonempty text; insufficient knowledge has no insertable suggested reply. Exact wire/state names are to be designed through shared contracts, not faked with a placeholder reply string.

#### Retrieval-time consistency — explicit product decision

- Once retrieved, Chunk text is fixed input for that attempt. Article edits, archive, or Public → Internal publication during generation do not change or cancel that attempt.
- Do not reread article state, published release, or knowledge permissions before saving the generated reply. Do not introduce a final knowledge revalidation, revocation mechanism, or an automatic second retrieval.
- Already saved analysis/replies are not changed, withdrawn, or regenerated when knowledge later changes.
- New jobs and technical retries perform a new retrieval of knowledge valid at that later retrieval time. A retry that finds insufficient knowledge completes normally with that outcome.
- This rule is separate from indexing-job version guards and ticket authorization. Index results must still reject obsolete jobs; ticket writes and human actions still enforce current account/Assignee/Closed/Manual Confirmation rules.
- The attempt may use its retrieved text in memory; the feature does not require persisted source snapshots, article-usage history, or source references in ticket-analysis responses.

#### Outcomes and retries

| Outcome | What staff can use | Automatic/manual retry behavior |
| --- | --- | --- |
| Basic analysis fails technically | No valid new basic result | Native job retry; authorized manual resubmission after final failure |
| Basic analysis succeeds; reply work unfinished | Saved basic three fields and reply progress | Continue the same job |
| No qualifying knowledge, or retrieved material cannot support an answer | Saved basic result; explicit localized insufficient-knowledge feedback; no insertion action | Normal completion; no retry/resubmission for this outcome |
| Reply Embedding/retrieval/generation fails technically | Saved basic result; sanitized reply-stage failure | Native job retry, then authorized manual resubmission; reuse successful basic result and rerun reply retrieval/generation only |
| Reply succeeds | Saved basic result and insertable suggested reply | No successful-result regeneration |

- Insufficient knowledge creates no waiting-for-knowledge ticket state. Staff resolve or escalate the ticket promptly through normal business channels, not by waiting for a new article and rerunning AI.
- Knowledge publication/update and new ticket messages never automatically reanalyze existing tickets. No reanalysis is offered to obtain an answer after an insufficient-knowledge completion.
- Keep native `attempts: 2`, fixed 3000 ms backoff for a ticket-analysis job, with SDK retries disabled. The attempt budget belongs to the job; stages do not receive additional application-managed retry loops.
- Ordinary retry and manual technical resubmission reuse a successfully saved basic stage. If it failed, retry basic analysis before proceeding to reply work. Keep only the minimum business stage/submission identity necessary to do this safely.
- Existing current Assignee/Admin, Active account, non-Closed, writable-mode, concurrency, superseded-submission, and duplicate-callback protections continue to apply. In-flight pre-closure work may retain results without changing Closed official fields.
- Retain the existing 30-second generation-call timeout. Provider limits, Embedding timeout, exact stage DTOs, and minimal database representation must be verified during implementation; add no whole-task deadline or recovery platform.

#### Language and human review

- Summary follows the original ticket's primary language. Reply follows an explicit reply-language request in the original subject/description; otherwise it follows the initial description's primary language with subject support.
- Knowledge language does not determine reply language. Preserve category/priority enums and translate only their UI labels. No per-locale AI variants, content translation, or language-switch-triggered calls.
- Display basic results and independent reply progress, insufficient-knowledge, success, and technical-failure feedback in the existing AI panel. Partial progress must not be presented as an invalid four-field completed result.
- Display no source articles, raw snippets, reference versions, citation marks, or source-management controls with the suggestion.
- Only an available suggested reply can be inserted into Public Reply. Preserve confirmation before replacing a nonempty draft, independent Internal Note drafts, explicit manual sending, polling behavior, and page-local drafts across language changes/refetches.
- AI state changes do not advance ticket activity clocks or alter the ticket lifecycle. AI never sends a Customer message.

### Architecture and security constraints

- Hono remains the only business API. Knowledge subroutes own their OpenAPI definitions, handlers, and existing validation hook; root `OpenAPIHono.route('/api/v1', child)` composition must preserve OpenAPI registration and Hono RPC inference.
- Put shared API schemas/DTOs in `packages/contracts`; preserve strict validation, typed error contracts, existing envelope/request IDs, and role-appropriate response shaping. Web uses `import type` from `@repo/api/rpc` and never accesses PostgreSQL.
- Keep knowledge responsibilities in a clear API module and Web feature; keep ticket-analysis orchestration in the analysis module. Do not refactor unrelated ticket code or introduce a Repository/Service/DI/Provider framework.
- Database schema/client/migrations stay in `packages/db`. PostgreSQL/pgvector is accessed only by the API/Worker runtime. Preserve Drizzle rc.5 and current dependency policy unless a reproducible need is separately approved.
- Embedding credentials and model configuration are server-side. The existing OpenDesign generation endpoint/model remain in place. Selecting a second service for Embedding does not authorize chat-provider switching, automatic fallbacks, or model routing.
- Never return Internal Knowledge, AI analysis, internal errors, raw provider diagnostics, secrets, or reference payloads through Customer DTOs. Keep sensitive text, prompts, raw model responses, and credentials out of application diagnostic logs.
- Render Markdown safely with raw HTML disabled and safe link handling. Apply API/DB scopes to search and direct resource access, including Disabled accounts and stale frontend state.

### Demo and acceptance

#### Demonstration content and deployment modes

- Prepare a small explicitly fictional corpus aligned with the existing account, reporting/CSV, webhook, and billing scenarios. Existing Seed replies are examples, not product authority.
- Include Chinese, English, mixed text, Public/Internal, Draft/Published/Archived, usable-index, insufficient-knowledge, and failure examples. No multiple product spaces are needed.
- Public Demo uses authorized seeded reads and prepopulated analysis. Block article/category writes, publication/archive/restore, indexing retry/enqueue, analysis resubmission, and all real generation/Embedding calls at the API and Worker boundaries, including queued jobs.
- Ordinary Seed stays idempotent, does not clear existing business data, and makes no external AI calls. Do not build a separate mock business architecture for Demo.
- Local/controlled writable mode must run real indexing and the full ticket/RAG/human-review workflow with configured services.

#### Required verification during later implementation

- Use Vitest with real isolated PostgreSQL/pgvector and Redis/Workers for publication, scoped queries/counts, atomic index availability, partial-index exclusion, obsolete index callbacks, final failure, enqueue failure, retry concurrency, and native stalled recovery.
- Verify Agent/Admin/Customer and Disabled-user boundaries independently of UI; cover Internal exclusion from Embedding, Public retrieval, reply context, Customer responses, and logs. Test current ticket access after reassignment and existing Closed/manual-confirmation races.
- Verify the two calls have different inputs, basic results survive reply failure, reply retries reuse basic results, insufficient knowledge cannot be resubmitted, and no knowledge/message/locale update automatically submits work.
- Include the intentional consistency cases: a retrieved article archived/changed/Internal during generation does not invalidate that attempt or saved result; a later retrieval/retry excludes the then-invalid knowledge. Conversely, stale indexing tasks cannot reactivate it.
- Use deterministic external-provider mocks in normal tests, including unrelated high-ranking candidates, empty/insufficient material, unsupported answers, prompt injection, malformed/blank/schema-invalid responses, provider errors, and timeout handling.
- Use focused Playwright journeys for Admin publication/index feedback, Agent reading/search, partial AI progress, insufficient knowledge, technical retry, manual reply insertion/sending, preserved bilingual drafts, and public read-only behavior.
- Separately authorized live checks must use a small fixed fictional Chinese/English/mixed corpus to verify the selected Embedding endpoint/model/dimensions/batching, actual retrieval relevance, supported versus insufficient replies, language behavior, and provider latency. Record quota use and distinguish live observations from mock/typecheck evidence.
- Record database retrieval time, external Embedding latency, and generation latency separately at the target scale; no unmeasured latency/SLA or model-quality guarantee is established by this Spec.
- Run the repository's required lint/typecheck/test/build checks, schema generation when schema changes, and affected image/startup checks when deployment/dependencies change. Keep tests isolated from development/Demo resources; rebuilding an environment is a separate explicit provisioning operation.

### Handoff and remaining verification

No product-scope decision remains open. Numeric retrieval thresholds, final physical schema/contract names, token-counting implementation, exact configuration variable names, and compatible package/image choices are bounded implementation details, not permission to expand scope.

Before claiming readiness, verify the selected Embedding account's access/balance/expiry and deployment network, AI SDK compatibility and batching, the replacement PostgreSQL image/server/extension versions and migration permissions, fresh-environment migration/Seed behavior, and retrieval/generation behavior on the representative corpus. Existing development/test configuration still uses PostgreSQL 18.6 until implementation; production remains a separately managed 1Panel service. No data-preserving migration from those existing demo environments is required.

Clarification, consolidation, and subsequent ticket publication performed no live AI calls, dependency installation, schema migration, or business implementation. See [Existing-System Impact](#existing-system-impact), [Research Evidence](#research-evidence), and [Prototype Requirements](#prototype-requirements) for follow-up obligations and verification status.

### Published Tickets

The following table preserves the original 11-ticket publication breakdown and its initial triage states. Read each ticket's current status and completion comments for implementation progress. `ready-for-agent` identifies a triage state, not execution authorization or completion of blockers. These are delivery slices of this full Spec, not substitute specifications.

| Ticket | Blocked by | Status |
| --- | --- | --- |
| [01: Rebuild pgvector-capable environments and preserve existing workflows](issues/01-pgvector-environment.md) | None | ready-for-agent |
| [02: Prepare stage-aware analysis contracts and views without changing current generation](issues/02-analysis-stage-contract-prefactor.md) | None | ready-for-agent |
| [03: Manage Knowledge Categories as Admin](issues/03-knowledge-category-management.md) | None | ready-for-agent |
| [04: Create and safely save Markdown Working Drafts](issues/04-markdown-working-drafts.md) | 03 | ready-for-agent |
| [05: Publish Internal Knowledge and read authorized Published Content](issues/05-internal-publication-and-reading.md) | 04 | ready-for-agent |
| [06: Publish Public Knowledge with asynchronous indexing and failed-index retry](issues/06-public-publication-and-indexing.md) | 01, 05 | ready-for-agent |
| [07: Archive Knowledge Articles and restore them as Working Drafts](issues/07-archive-and-restore-articles.md) | 06 | ready-for-agent |
| [08: Search and filter authorized Published Content](issues/08-keyword-search-and-category-filter.md) | 05 | ready-for-agent |
| [09: Generate two-stage knowledge-grounded ticket reply suggestions](issues/09-knowledge-grounded-ticket-replies.md) | 02, 06 | ready-for-agent |
| [10: Validate selected providers, retrieval relevance and representative performance](issues/10-provider-and-retrieval-validation.md) | 09 | ready-for-agent |
| [11: Deliver consistent Demo data and accept writable/read-only deployments](issues/11-demo-and-release-acceptance.md) | 07, 08, 10 | ready-for-agent |

#### Follow-up tickets

| Ticket | Blocked by | Status |
| --- | --- | --- |
| [12: Filter knowledge articles by publication state](issues/12-article-publication-state-filter.md) | 07, 08 (completed; read their completion records) | done |
| [13: Swap knowledge-list filter controls and add a persistent reset](issues/13-swap-knowledge-list-filter-controls.md) | 12 (done) | done |
| [14: Align knowledge breadcrumbs and category rows with ticket patterns](issues/14-align-knowledge-breadcrumbs-and-category-rows.md) | None | done |

#### Ticket verification policy

The user explicitly requested proportionate testing without overtesting. Apply this policy to every ticket and the verification requirements above:

- Verify the new or changed behavior and concrete material risks in that slice. Reuse or extend existing tests and fixtures; do not reproduce the full MVP suite or enumerate every role/state/locale/field/button combination.
- Use real isolated PostgreSQL for SQL scopes, relational constraints, transactions and concurrency that a changed behavior actually depends on. Use real isolated Redis/Workers only for relevant queue behavior; deterministic doubles cover external providers in normal tests. Reuse native queue recovery coverage where it already proves the required property.
- Keep API authorization, Public/Internal isolation, read-only enforcement, index eligibility and stale-work guards, partial results and retry semantics covered where introduced. These are business/security boundaries; the final ticket integrates their evidence rather than deferring all testing until release.
- Use only a few representative Playwright journeys for new browser behavior. Do not repeat API permission matrices in browser tests or create duplicate journeys in each dependent ticket. Browser comparison with approved prototypes can be recorded manually where additional automation would add no useful confidence.
- Do not add coverage-count/percentage targets, large snapshots, implementation-mirroring unit tests, fault-injection platforms, or recurring load/evaluation infrastructure. Ticket 10 uses a small explicitly authorized live sample and one representative retrieval measurement; it does not create a benchmark project.
- Normal tests, Seed, build and public Demo make no live provider calls. Account/quota verification and separately authorized live evidence cannot be replaced by deterministic mock success.
- Run the repository's required checks for actual implementation changes, plus schema generation and affected image/startup checks when applicable. Broaden or repeat validation only for changes, failures or unresolved concerns. This ticket-publication task validates documents, links and dependencies only; it does not execute ticket acceptance checks.

## Technical Design Draft

The behavior above is confirmed. Physical table/column names, exact enum/DTO spelling, route details, and numeric validation limits below remain engineering proposals, not implemented contracts or additional product interview questions. Rebuilt demonstration environments do not require importing the old four-field client/database representation.

### Module and persistence proposal

- A knowledge API module owns articles/categories, publication, indexing, and eligible Public retrieval; `analysis/` owns ticket input, stage orchestration, persistence, and retry reuse. Use a small internal Module Interface for Chunk retrieval, not an HTTP call to the same process or a generic Repository/Service/DI/Provider framework.
- Add `features/knowledge` for Web requests, queries, cache keys/invalidation, interaction schemas, and views; reuse `lib/api`, shared UI, shell, next-intl, and account-cache cleanup. Pages retain routing and Server/Client responsibilities.
- Keep database/schema/migrations in `packages/db`; no Web database access. Extend the existing ticket-analysis submission model rather than introducing a Run, revision-history, or phase-history subsystem.

| Table | Responsibility and proposed contents |
| --- | --- |
| `knowledge_category` | Stable UUID, display name, creation/update times; a single-level article category |
| `knowledge_article` | UUID, publication state, separate typed draft/published title/body/category/visibility columns, business edit version, published revision, current index submission/state/failure, timestamps |
| `knowledge_chunk` | UUID, article UUID, published revision, ordinal, section context, exact retrieval text, 1024-dimensional Embedding |
| Existing `ticket_analysis` | Existing submission/ticket identity, overall state/results/failure/times; add successful-basic completion marker and reply status |

- Working fields describe the saved editor content; published columns are nullable before first publication and copied together on Publish. Enforce a complete published set for Published articles and both category references independently. Archive may retain working/last-published content for Admin; restore retains working content as Draft without reactivating publication.
- `editVersion` changes with article business mutations, not index progress. Proposed `expectedEditVersion` comes from the form's loaded/saved baseline; polling must not replace it in an older dirty form. A stale mutation returns `409 CONFLICT` and preserves local input.
- `publishedRevision` identifies released content for index eligibility, not historical browsing. A fresh `indexSubmissionId` for publication or final-failure index retry rejects delayed callbacks even when the published revision is unchanged; native retries retain their submission identity.
- Proposed index payload: article ID, published revision, index submission ID. Commit business state before enqueueing; generate Chunks/Embedding outside a transaction; commit the complete Chunk set and availability only when current publication, visibility, revision, submission, and unfinished state still match. Ignore obsolete/duplicate completions and failures.
- Ordinary publication/archive/indexing writes can remove obsolete Chunk rows; retain no Chunk history or cleanup scanner. Relational query predicates remain mandatory even when rows are deleted. A running AI attempt keeps its already retrieved text in memory; these indexing guards do not add reply-save knowledge revalidation.

### Analysis state and response proposal

Retain overall `pending / processing / completed / failed`. A successful-basic timestamp/marker means category/priority/summary are all valid together. Proposed reply states: `not_started`, `processing`, `ready`, `insufficient_knowledge`, `failed`. Derive basic phase from its marker and overall state instead of persisting another copy of every job state.

| Situation | Basic response | Reply response | Overall |
| --- | --- | --- | --- |
| New submission | Pending | Not started | Pending |
| Manual technical retry with copied basic | Completed, reused output | Not started until consumption | Pending |
| Basic running/awaiting native retry | Processing | Not started | Processing |
| Basic finally fails | Failed, sanitized reason | Not started | Failed |
| Basic saved; reply work running | Completed | Processing | Processing |
| Insufficient evidence | Completed | Insufficient knowledge, no text | Completed |
| Supported reply succeeds | Completed | Ready, nonempty text | Completed |
| Reply finally fails technically | Completed | Failed, sanitized reason | Failed |

- Save basic output and eligible official-field updates atomically with current latest-submission/manual-confirmation/Closed checks. Never reapply those official-field updates during reply retry. Provider success interrupted before persistence may repeat; exactly-once calls remain unpromised.
- Automatic retries inspect the same submission's basic marker. Manual technical resubmission keeps a fresh ID and monotonically later creation time, but copies valid basic category/priority/summary and its completion marker from the finally failed latest submission inside the existing guarded transaction. If basic never succeeded, start empty. Do not copy manually edited official ticket fields as AI output.
- Keep overall status, submission ID, and ordinary times in the staff `analysis` object. Expose strict discriminated `basic` and `reply` objects: completed basic carries its three fields/completion time; ready reply carries `suggestedReply`; other reply outcomes carry no insertable text. Pending/processing exclude result/failure payloads; failed includes only the applicable sanitized reason. No source payload or parallel error-history structure.
- Reuse technical reasons `provider_unavailable`, `invalid_response`, `timed_out`. Insufficient knowledge is a normal success-envelope business outcome, not an HTTP error. A manual reply retry's next latest-analysis read already contains copied basic output, avoiding a blank panel.
- Model contracts are narrower: basic returns only the three validated fields; reply returns supported/insufficient outcome plus required nonempty text or no text respectively. Contradictory/malformed output fails technically. Application code owns processing/failure/retry eligibility. Keep explicit JSON instructions/examples, application validation, generation timeout, and disabled SDK retries; no repair, citation, detection, or translation call. Empty qualifying retrieval bypasses the reply model.

### Proposed HTTP resource surface

Public URLs below include `/api/v1` once. Knowledge children declare suffixes and use OpenAPI-aware root composition with their explicit existing validation hook.

| Method and path | Purpose and scope |
| --- | --- |
| `GET /api/v1/knowledge/categories` | Active Agent/Admin category navigation; no Customer knowledge surface |
| `POST /api/v1/knowledge/categories` | Admin creates category |
| `PATCH /api/v1/knowledge/categories/{categoryId}` | Admin renames label; no article republish/index |
| `DELETE /api/v1/knowledge/categories/{categoryId}` | Admin removes unused category; referenced deletion conflicts |
| `GET /api/v1/knowledge/articles` | Scoped browsing with `publicationState`; Admin combines Published/Draft/Archived selection with keyword/category, Agent remains Published-only; see Tickets 12 and 13 |
| `POST /api/v1/knowledge/articles` | Admin creates/saves Working Draft; no publication/provider call |
| `GET /api/v1/knowledge/articles/{articleId}` | Role-shaped reading; Agent gets Published Content only |
| `PATCH /api/v1/knowledge/articles/{articleId}/draft` | Admin saves working fields without changing publication/index |
| `POST /api/v1/knowledge/articles/{articleId}/publish` | Admin publishes saved draft with expected version; no unsaved content in request; enqueue Public index after commit |
| `POST /api/v1/knowledge/articles/{articleId}/archive` | Admin immediately archives |
| `POST /api/v1/knowledge/articles/{articleId}/restore` | Admin restores as Draft only |
| `POST /api/v1/knowledge/articles/{articleId}/index-submissions` | Admin retries current final-failed Public index, rejecting duplicate submissions |
| Existing `POST /api/v1/tickets/{ticketId}/analysis-submissions` | Current Assignee/Admin retries final technical failure, reusing valid basic output |

- Reuse `publicationState`, `page`, `pageSize`, `search`, `items/pagination`, strict decimal-string validation, bounded/trimmed search, category filtering, and stable time-plus-ID ordering. Escape literal `%`, `_`, and backslash in parameterized keyword matching. Published browsing searches Published Content; explicit Admin Draft/Archived management searches retained saved working content as defined in the [publication-state follow-up](#publication-state-filter-follow-up--2026-11-17). Apply identical state/content/visibility scope to rows, totals, and counts; do not copy ticket-specific status-count semantics.
- Admin DTOs separate working/published/management content; Agent DTOs contain only published reading data. Existing staff ticket detail remains the latest-analysis read; Customer still receives no analysis. There is no existing `allowedActions` response contract; retain current viewer-role/local UI derivation unless a concrete need proves otherwise.
- Preserve shared strict Zod runtime validation, Hono RPC inference, explicit error unions, envelope/request IDs, and existing stable codes. No broad casts, `any`, fake required-field placeholders, or English-message parsing.
- Inaccessible article detail is missing-equivalent; an authorized reader lacking management rights is forbidden; invalid state/stale version is conflict. Module-level list access may reject a non-staff role without revealing article existence. Recheck account/role/state/version at the write, including read-only mode.
- No article-deletion, Customer knowledge, manual semantic-search, Chunk download, source history, or browser retrieval endpoint is proposed.

### Existing-System Impact

These are alignment/regression obligations, not new tickets or reopened completion records. Keep unchanged original engineering documents and delivered history until separately aligning their affected statements.

| Area / existing work | Required change or regression obligation |
| --- | --- |
| MVP non-goals / input / language / JSON sections | Replace RAG exclusion, reply ticket-only input, and one strict four-field call with the confirmed two stages; preserve ticket input/language/enums and no autonomous sending |
| Persistence / resubmission / queue sections | Permit saved basic output before reply completion and reuse on technical retry; insufficient knowledge remains completed; add the independent index Queue without changing accepted failure gaps |
| Demo / prototype / implementation-facts sections | Include knowledge/index/provider restrictions and new UI states; correct stale starter-only claims without treating new behavior as implemented |
| [02 identity](../support-desk-mvp/issues/02-demo-identity-and-access.md), [03 creation](../support-desk-mvp/issues/03-create-and-assign-ticket.md) | Extend CASL/SQL knowledge scope; preserve creation/assignment transaction, Round Robin, and post-commit enqueue |
| [06 drafts](../support-desk-mvp/issues/06-internal-notes-and-drafts.md), [07 lifecycle](../support-desk-mvp/issues/07-ticket-lifecycle.md), [08 assignment](../support-desk-mvp/issues/08-admin-assignment.md), [09 fields](../support-desk-mvp/issues/09-manual-ticket-fields.md) | Preserve independent drafts, reassignment/Closed guards, and each manual-confirmation flag with staged persistence; knowledge reading grants no extra ticket access |
| [10 asynchronous AI](../support-desk-mvp/issues/10-asynchronous-ai-analysis.md) | Change schema/contracts/Worker/panel to basic plus Public retrieval/reply and deterministic integration coverage |
| [11 reviewed reply](../support-desk-mvp/issues/11-reviewed-ai-reply.md), [12 retry](../support-desk-mvp/issues/12-manual-ai-resubmission.md) | Ready-only insertion, human sending, replacement confirmation, failed-only technical resubmission, copied basic output, fresh retrieval, no insufficient-result retry |
| [13 live validation](../support-desk-mvp/issues/13-live-opendesign-validation.md) | Old three-call evidence does not cover new schemas/Embedding/RAG; later explicit fictional checks must validate them without a generic evaluation system |
| [14 deployment](../support-desk-mvp/issues/14-deployment-and-launch-acceptance.md), [19 feedback](../support-desk-mvp/issues/19-request-action-feedback.md) | Validate replacement database images, fresh migration/Seed, permissions, two consumers, read-only prevention, and existing localized action-progress/error patterns |

Later align server-only Embedding configuration, model/dimensions, migration permissions, consumer startup/shutdown, test services, and production instructions. Exact new environment-variable names are not selected. Maintain existing Web/API addresses, private/shared network responsibilities, Cache Components, locale/draft behavior, and account-scoped caches. This feature adds an Embedding service, not another chat route/provider framework.

## Research Evidence

Research observations below were collected during clarification on 2026-11-15. They establish choices and bounded source/minimal-construction evidence, not measured latency, usable account access, successful RAG integration, or prototype approval. Recheck volatile prices/image contents at implementation time.

### Current implementation facts

- [Analyzer](../../apps/api/src/analysis/analyzer.ts), [Worker](../../apps/api/src/analysis/worker.ts), [schema](../../packages/db/src/schema.ts), and [contracts](../../packages/contracts/src/schemas.ts) currently implement one strict four-field analysis, one overall state, and atomic all-result persistence. They have no knowledge/Chunk/vector or successful-basic reuse representation yet.
- [Manual resubmission](../../apps/api/src/analysis/resubmit-ticket-analysis.ts) creates an empty pending submission after failed-only guards; [ticket reading](../../apps/api/src/tickets/read-ticket.ts) excludes Customer analysis and exposes latest-only staff results. [AI panel](../../apps/web/src/features/tickets/components/analysis/ticket-analysis-panel.tsx) expects all completed-result fields; current generation input is original title/initial Public message.
- [Demo Seed](../../apps/api/src/demo/seed.ts) uses fictional account, reporting/CSV, webhook, and billing cases without an authoritative product handbook. Existing completed replies are examples, not grounded-generation evidence.
- AI Tickets 10–13 are resolved; Ticket 13 records three authorized fictional live calls on 2026-11-03 for the old four-field/language contract. The MVP's final [Existing Implementation Facts](../support-desk-mvp/spec.md#existing-implementation-facts) still says starter/AI unimplemented and is stale. Neither that statement nor historical tests describes new RAG readiness.

### Deployment facts and compatibility evidence

| Area | Evidence available | Verification still required |
| --- | --- | --- |
| Development/test | [Development](../../compose.dev.yaml) and [test](../../compose.test.yaml) Compose still use `postgres:18.6-alpine`, separate volumes at `/var/lib/postgresql`, and no declared vector extension | Replacement artifact, fresh volumes, activation permissions, complete migration/Seed replay; no old-data import |
| Production | [Application Compose](../../compose.yaml) connects to a separately managed [1Panel database](../../docs/deployment.md#2-准备独立-postgresql-和-redis); actual current image/version/locale/extensions were not inspected | Replacement service/configuration within that boundary; only this project's resources and queue state may be rebuilt |
| Drizzle | Existing rc.5 locally constructed `vector({ dimensions: 1024 })`, parameterized `cosineDistance` SQL, and index metadata without network/file changes; [official guide](https://orm.drizzle.team/docs/guides/vector-similarity-search) documents the primitives and separate extension migration | Real migration/query/transaction/image compatibility; this is not live pgvector integration and justifies no ORM upgrade |
| pgvector | [Official README](https://github.com/pgvector/pgvector) documents exact search and optional approximate indexes; `vector` HNSW supports up to 2000 dimensions and approximate filtering can underfill results | Exact cosine retrieval with real eligibility predicates at target scale; HNSW need/latency remains unmeasured |
| AI SDK | Workspace has `ai@7.0.159` and compatible adapter `3.0.77`; source inspection finds an Embedding path; [embedMany](https://ai-sdk.dev/docs/reference/ai-sdk-core/embed-many) documents batch/concurrency controls | Actual Beijing request/response; the installed compatible factory does not expose the chosen service's batch limit, so explicitly bound batches to its limit (20) and parallel calls, with SDK retries disabled |
| BullMQ | Existing `5.81.5` Queue/Worker and [connection documentation](https://docs.bullmq.io/guide/connections) support shared Redis with independent consumers; shared Redis is not one shared blocking connection | Two consumers, shutdown/stalled recovery, version/submission guards, read-only startup; no QueueScheduler/recovery platform |

### Embedding comparison and selection evidence

Prices are CNY per million input tokens, as observed in official documentation. These are not account guarantees or a measured Chinese/English/mixed-language ranking.

| Candidate | Official specification / price | Decision or limit |
| --- | --- | --- |
| Alibaba Cloud Beijing `qwen3.7-text-embedding` | Default 1024, adjustable dimensions, batch ≤20, Chinese/English multilingual coverage, OpenAI-compatible interface, ¥0.5/million; [official documentation](https://help.aliyun.com/zh/model-studio/embedding) | Selected at 1024. User reported 1M free tokens; balance, expiry, permission, network, latency and actual retrieval quality are unverified; free tier is not a product prerequisite |
| Alibaba Cloud Beijing `text-embedding-v4` | Default 1024, selectable 64–2048, batch ≤10, 100+ languages, ¥0.5/million; [official documentation](https://help.aliyun.com/zh/model-studio/embedding) | Researched alternative, not selected; do not apply its batch size to the selected model |
| Zhipu `embedding-3` | Default 2048 with 1024 and lower options, batch ≤64, Chinese/English support, ¥0.5/million; [official documentation](https://docs.bigmodel.cn/cn/guide/models/embedding/embedding-3) | Not selected; 8K overview conflicts with 3072-token per-item note; default dimensions exceed `vector` HNSW limit |
| SiliconFlow `BAAI/bge-m3` | 1024 dimensions, 8192-token input, multilingual; base service listed free with account/rate limits; [API](https://api-docs.siliconflow.cn/docs/api/embeddings-post), [pricing](https://www.siliconflow.cn/pricing), [limits](https://api-docs.siliconflow.cn/docs/userguide/faqs/rate-limit-and-upgradation), [publisher](https://github.com/FlagOpen/FlagEmbedding/tree/master/research/BGE_M3) | Not selected; current batch-item limit and Pro billing unit were not established; do not assert either as verified |

DeepSeek V4.1 Flash remains the generation model. Its [official model card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) describes text generation; research did not establish a retrieval Embedding API for the current chat endpoint. Chat/OpenAI compatibility does not establish Embedding support, and chat-generated numeric strings are not a substitute for a retrieval Embedding model.

### Database image evidence

- The [pgvector project Dockerfile](https://github.com/pgvector/pgvector/blob/master/Dockerfile) uses a PostgreSQL 18 Debian-trixie base and installs pgvector v0.8.7 files. The [control file](https://github.com/pgvector/pgvector/blob/v0.8.7/vector.control) identifies the extension; no database-activation init SQL is added. PostgreSQL remains the engine; [database-level `CREATE EXTENSION`](https://www.postgresql.org/docs/18/sql-createextension.html) still needs supporting files and appropriate privileges. Existing `pg`, Drizzle `postgresql` dialect, and connection mechanism remain applicable.
- [Project Docker Hub](https://hub.docker.com/r/pgvector/pgvector) listed `0.8.7-pg18-trixie`, updated two days before research. The tag identifies extension release, PostgreSQL major, and Debian base; it does not pin PostgreSQL minor 18.6. The [official PostgreSQL image](https://hub.docker.com/_/postgres) then mapped `18-trixie` to 18.7, which does not prove a previously built candidate's contents. No image was pulled, complete digest obtained, or actual candidate server inspected. Later fix platform/full digest and verify versions in isolation.
- The [project build workflow](https://github.com/pgvector/pgvector/blob/master/.github/workflows/build.yml) exercises PostgreSQL 18 build/install/regression; that is upstream evidence, not application migration/cutover acceptance.
- Existing Alpine and candidate Debian environments can differ in libc/locale/ICU, ownership/permissions and data-directory settings. Same-major minor storage compatibility alone does not prove physical-volume portability: [PostgreSQL upgrades](https://www.postgresql.org/docs/18/upgrading.html), [image locale notes](https://github.com/docker-library/docs/blob/master/postgres/README.md#locale-customization), [collation notes](https://www.postgresql.org/docs/18/sql-altercollation.html#SQL-ALTERCOLLATION-NOTES). The [PostgreSQL 18 image](https://github.com/docker-library/docs/blob/master/postgres/README.md#pgdata) uses `/var/lib/postgresql/18/docker` under the mounted `/var/lib/postgresql`; default OS users can differ between [Alpine](https://github.com/docker-library/postgres/blob/master/18/alpine3.23/Dockerfile) and [Debian](https://github.com/docker-library/postgres/blob/master/18/trixie/Dockerfile).
- Q27/Q28 explicitly selects fresh environments and migration/Seed replay, so physical-volume reuse and a data-preserving [logical dump/restore](https://www.postgresql.org/docs/18/backup-dump.html) are not deliverables. Keep ordinary Seed non-destructive and [coordinate database/queue state](../../docs/deployment.md#8-后续发布和备份). A shared Docker network does not prove another application uses the database; verify resource ownership before any later project-scoped rebuild.

### Verification status

During clarification no image pull, database connection/migration/Seed/reset, dependency install, business implementation, production inspection, or real external AI call was performed. Source inspection and historical tests are not RAG acceptance. Prototype design was subsequently confirmed by the user; recording that approval does not claim a new browser or integration test was executed in this documentation update.

Previous repository checks passed typecheck/test from Turbo cache and build both uncached and subsequently cached. Cached results reported contracts 30, API 113, Web 55 passing tests with 10 API integration suites skipped. The known lint baseline is four untouched-file errors (API demo-purge import order and three Web e2e formatting issues) and four login stylesheet `noImportantStyles` warnings. Those checks did not validate pgvector/RAG or new prototypes; keep later implementation acceptance separate from document link/consistency checks.

## Prototype Requirements

The user explicitly approved the current knowledge pages and RAG reply-panel design on 2026-11-15. This section is now the design reference and implementation-comparison entry point. Visual/interaction details follow [DESIGN.md](../../DESIGN.md) and these actual pages; table/DTO names and production route proposals remain unfrozen. The [MVP prototype map](../support-desk-mvp/spec.md#prototype-and-ticket-map) still applies to unchanged flows; the [review index](../../prototypes/index.html) is navigation only.

### Approved prototype map

| Surface/reference | Current files and role |
| --- | --- |
| Workspace/list reference | [desk-tickets.html](../../prototypes/desk-tickets.html): shell, list density, search/filter and role/read-only vocabulary |
| Approved knowledge list/search | [knowledge-list.html](../../prototypes/knowledge-list.html); [Agent](../../prototypes/knowledge-list.html?role=agent), [loading](../../prototypes/knowledge-list.html?state=loading), [empty](../../prototypes/knowledge-list.html?state=empty), [read error](../../prototypes/knowledge-list.html?state=error); enter an unmatched search term for no-results feedback |
| Approved article reading | [Public article](../../prototypes/knowledge-article.html?id=KB-101), [Internal](../../prototypes/knowledge-article.html?id=KB-105), [Draft for Admin](../../prototypes/knowledge-article.html?id=KB-106), [Archived for Admin](../../prototypes/knowledge-article.html?id=KB-090); add `role=agent` to inspect the staff-only reading restriction |
| Approved article editor | [knowledge-editor.html](../../prototypes/knowledge-editor.html); [save failure](../../prototypes/knowledge-editor.html?state=savefail), [conflict](../../prototypes/knowledge-editor.html?state=conflict), [publication failure](../../prototypes/knowledge-editor.html?state=publishfail), [failed Public index after publishing](../../prototypes/knowledge-editor.html?index=fail), [immediate failed-index display](../../prototypes/knowledge-editor.html?index=failed-now); edit fields and use Save/Publish/Edit/Preview to inspect interactive states |
| Approved category management | [knowledge-categories.html](../../prototypes/knowledge-categories.html), [Agent restriction](../../prototypes/knowledge-categories.html?role=agent); inspect create/rename, referenced-category deletion restriction, and unused-category deletion |
| Approved knowledge reply-panel states | [Ready](../../prototypes/desk-ticket-detail.html?reply=ready), [processing](../../prototypes/desk-ticket-detail.html?reply=processing), [insufficient knowledge](../../prototypes/desk-ticket-detail.html?reply=insufficient), [technical failure](../../prototypes/desk-ticket-detail.html?reply=failed); retain original ticket/basic-AI [pending](../../prototypes/desk-ticket-detail.html?ai=pending), [failure](../../prototypes/desk-ticket-detail.html?ai=failed), [Closed](../../prototypes/desk-ticket-detail.html?state=closed), and [read-only](../../prototypes/desk-ticket-detail.html?mode=readonly) references |
| Shared resources | [app.css](../../prototypes/assets/app.css), [app.js](../../prototypes/assets/app.js), [i18n.js](../../prototypes/assets/i18n.js), [knowledge.css](../../prototypes/assets/knowledge.css), [knowledge.js](../../prototypes/assets/knowledge.js) |

Approval is the user's explicit design decision, not a claim that prototype JavaScript implements real persistence, permissions, queue execution, index isolation, or all business combinations. Preserve these files and compare the formal implementation with the mapped references. `role`, `state`, `index`, `reply`, `ai`, `mode`, `id`, and `lang` parameters select fictional review scenes only; production derives identity, resource scope, content/state, locale and deployment mode from the confirmed server contracts.

The `?reply=...` demo hides the old `#ai-panel` and shows the knowledge reply panel, so it does not simultaneously demonstrate the retained basic three-field result required by this Spec. Reuse the approved visual groups while implementing both basic results and reply state; do not copy the demo's whole-panel replacement into production. Likewise, demo page sizes, body-length limits, corpus values, timeouts/timers, and client-only role checks do not become production requirements. Follow [Outcomes and retries](#outcomes-and-retries), [Language and human review](#language-and-human-review), and the server authorization rules where mock behavior is simplified.

### Required surfaces and interactions

| Logical surface | Audience / essential coverage |
| --- | --- |
| Knowledge list/search | Agent/Admin published reading/search/category filtering/pagination; category dropdown before search, persistent Reset, Admin Published/Draft/Archived button group below the toolbar (Tickets 12–13), combined management filters and index-state inspection; loading, empty, no-match and failed read |
| Published article reading | Authorized title/category/Public/Internal/body and code blocks; navigation/Admin edit entry; manual reading remains available even when Public indexing is unfinished/failed |
| Article editor | Admin title/Markdown/one category/visibility; [Authoring](#authoring) and [category/editing rules](#confirmed-category-and-editing-behavior--q29q30): manual save, dirty/progress feedback, Edit/Preview input preservation, unsaved navigation, validation/transport/conflict errors, saved-draft-only Publish |
| Category management | Small Admin surface to create/rename/delete unused categories and explain reference rejection; no tree, ticket-category editor, or article reassignment automation |
| Existing AI panel | Every [analysis outcome](#outcomes-and-retries), with independent basic/reply progress, retained successful basic results, ready-only insertion, and Closed/read-only restrictions |

The mapped pages and their approved workspace layout are the implementation references. Use the existing Tailwind/shadcn visual system, Lucide icons, typography, colors, accessibility, and responsive behavior; do not reinterpret design approval as authority to redesign login/Customer Portal, add a second visual system, or change confirmed business rules.

The existing list HTML contains category tag buttons and no state or reset control. Ticket 13 explicitly supersedes the category-chip shape and adds the Admin state button group and toolbar Reset; retain the remaining layout and shared resources. Implementation acceptance compares the controls in Chinese/English and wide/narrow layouts, including keyboard operation and the combined-filter states; the static prototype remains unchanged and does not include the new controls.

### State and review coverage

- Follow the confirmed [publication transitions](#publication-transitions): show publication success separately from asynchronous index pending/processing/available/failure/retry, Internal indexing not applicable, archive/Admin restoration, and working changes that have not affected published reading.
- Demonstrate the save baseline/version and dirty form rules: preserve text on failed/conflicting save; indexing progress alone causes no edit conflict; switching Edit/Preview/UI language never saves or clears content. Disable Publish for unsaved changes and explain Save Draft is required; no implicit save-and-publish.
- AI pending/processing does not block normal ticket handling. Insufficient knowledge has no insertion/reanalysis/waiting action; technical reply retry keeps basic output; ready insertion preserves nonempty-draft confirmation and explicit human sending. Do not expose reference titles/snippets/citations/source controls; article reading still displays its own title/body normally.
- Follow [retrieval-time consistency](#retrieval-time-consistency--explicit-product-decision): do not add final knowledge checks, retroactive warnings/revocation, automatic regeneration, or wait-for-new-article workflows. Only new jobs/technical retries retrieve fresh knowledge. Preserve both message drafts across polling, refetches, locale changes and failed sends; AI state changes do not advance activity clocks.
- Cover Chinese/English UI, wide/narrow layouts, long mixed content/code, keyboard/focus/accessibility, Active Agent/Admin and Disabled/unauthorized boundaries, Draft/Published/Archived and Public/Internal labels, and public Demo read-only restrictions. Customer has no knowledge entry/read/search interface.
- Prototype mock parameters/timers/storage select fictional scenes only; they do not define authorization or production persistence. Avoid importing business content from prototype/Seed as authoritative product policy.
- Later UI implementation must open the mapped pages and shared resources and record bilingual wide/narrow browser comparison, relevant state coverage, and any actual differences. This approval record is not a substitute for implementation acceptance or a claim that new browser checks ran here.

Product scope, Q27–Q33 interactions, and the mapped prototype design are confirmed. The approved 11-ticket breakdown has been published; execution is explicitly excluded from this publication task. Concrete engineering proposals remain drafts. Source-document alignment, business implementation, infrastructure rebuild and paid/live validation remain later work; prototype confirmation and ticket publication alone start none of them.
