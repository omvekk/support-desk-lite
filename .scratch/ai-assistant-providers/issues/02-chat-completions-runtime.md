# 02: Run ticket analysis with the selected Chat Completions provider

**What to build:** Use the saved AI Analysis default in the real analysis Worker while preserving both generation stages and their business rules.

**Priority:** P0

**Blocked by:** [01](01-admin-provider-settings.md).

**Status:** ready-for-agent

**Source:** [AI Analysis requirements](../spec.md#ai-analysis) and [verification entry points](../spec.md#verification-entry-points).

**Required reading:** [Full Feature Spec](../spec.md), [MVP AI behavior](../../support-desk-mvp/spec.md#confirmed-ai-analysis-behavior), [async analysis completion record](../../support-desk-mvp/issues/10-asynchronous-ai-analysis.md), [knowledge-grounded replies completion record](../../knowledge-base-rag/issues/09-knowledge-grounded-ticket-replies.md), and [two-stage analysis ADR](../../../docs/adr/0003-separate-basic-analysis-and-knowledge-replies.md).

- [ ] Load the selected configuration once per attempt and call the configured model through the existing OpenAI-compatible Chat Completions adapter in JSON mode. Preserve request timeout, SDK retry settings, and Zod validation.
- [ ] Apply subsequent default selections to later attempts without restarting the Worker. An edited inactive configuration, including a changed key, is used only after explicit activation. Preserve successful basic output on reply retry and use the existing sanitized failure behavior when configuration is missing or the call fails.
- [ ] Verify at the Worker boundary with mock providers that only Chat Completions is invoked, a running attempt keeps its configuration, and the following attempt sees the explicitly selected default.

## Comments

- Published as an implementation handoff. Acceptance checks are pending.
