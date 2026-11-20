# 04: Add the AI Assistant settings pages

**What to build:** Add the Admin-only AI Assistant group to the existing workspace sidebar, with independent analysis and vector provider management pages.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md), [03](03-embedding-activation-and-rebuild.md).

**Status:** ready-for-agent

**Source:** [Admin management and navigation](../spec.md#admin-management-and-navigation), [Vector Processing requirements](../spec.md#vector-processing), and [prototype guidance](../spec.md#prototype-and-ticket-map).

**Required reading:** [Full Feature Spec](../spec.md), [DESIGN.md](../../../DESIGN.md), [architecture](../../../docs/architecture.md), and the [navigation and category rows completion record](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md). Open the prototype pages and shared assets named in the feature map before starting.

- [ ] Render `AI 助手` with `AI 分析` and `向量数据处理` in the Admin workspace, including bilingual labels, current-page navigation, and the mobile sidebar drawer.
- [ ] List saved Provider Configurations and identify the default. Support add and a separate **Set as default** action. Offer editing only on inactive configurations, explain the default's edit lock, and restore editing of the former default after switching. Keep API keys write-only. Show loading, empty, failure, success, and read-only states through existing workspace components.
- [ ] Provide the optional **Explicitly request 1024 dimensions** control for an Embedding configuration. Require public HTTPS in both forms and align the field guidance with server validation.
- [ ] Confirm Embedding activation with the data and indexing impact visible. Show a rebuild summary and link to the Knowledge list. Use the existing Knowledge workflow for each article's status and retry. Distinguish Public Knowledge indexing inputs from ticket query inputs in the relevant disclosures.
- [ ] Verify the Admin browser journey, Agent access restriction, and desktop/mobile behavior in both languages. Compare the settings screens with the linked visual references using the existing design system.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
- **2026-11-20 prototype review:** Reviewed the OpenDesign draft at 1440px and 390px. The user confirmed the default edit restrictions, summary-only rebuild panel, 1024 dimensions option, and public HTTPS boundary described in the Spec. Apply these decisions to both HTML drafts before visual approval. [AI Analysis](../../../prototypes/ai-analysis-settings.html), [Vector Processing](../../../prototypes/vector-processing-settings.html).
- **OpenDesign follow-up:** For vector activation, show the real zero-article case and completion with failures alongside the rebuilding state. Remove the per-article list and retry buttons from settings and link to Knowledge.
- **Copy and keyboard follow-up:** Describe analysis configuration as applying to later attempts, including retries. Explain when the new key is used and clear the input after a successful save. Clarify the two uses of the Embedding service. Let Enter on Cancel, Close, or the key visibility button activate that control. Keep these behaviors and messages consistent in Chinese and English.
- **Updated default editing decision:** This supersedes the initial review's in-place rename and key rotation. Remove the Edit action from the current default row in both HTML drafts. Explain that Admin must switch to another configuration before editing. Demonstrate that the former default then becomes editable, and that saving it leaves the newly selected default in place.
