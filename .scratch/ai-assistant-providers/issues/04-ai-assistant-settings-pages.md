# 04: Add the AI Assistant settings pages

**What to build:** Add the Admin-only AI Assistant group to the existing workspace sidebar, with independent analysis and vector provider management pages.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md), [03](03-embedding-activation-and-rebuild.md).

**Status:** ready-for-agent

**Source:** [Admin management and navigation](../spec.md#admin-management-and-navigation), [Vector Processing requirements](../spec.md#vector-processing), and [prototype guidance](../spec.md#prototype-and-ticket-map).

**Required reading:** [Full Feature Spec](../spec.md), [DESIGN.md](../../../DESIGN.md), [architecture](../../../docs/architecture.md), and the [navigation and category rows completion record](../../knowledge-base-rag/issues/14-align-knowledge-breadcrumbs-and-category-rows.md). Open the prototype pages and shared assets named in the feature map before starting.

- [ ] Render `AI 助手` with `AI 分析` and `向量数据处理` in the Admin workspace, including bilingual labels, current-page navigation, and the mobile sidebar drawer.
- [ ] List saved providers and identify the default. Support add/edit and a separate **Set as default** action. Use a write-only API key input and show loading, empty, failure, success, and read-only states through existing workspace components.
- [ ] Confirm Embedding activation before submitting it, with the data and indexing impact visible. Reuse the existing knowledge index states for item feedback and retries.
- [ ] Verify the Admin browser journey, Agent access restriction, and desktop/mobile behavior in both languages. Compare the settings screens with the linked visual references using the existing design system.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
