# 01: Show ticket creation and reply workflows in Demo Mode

**What to build:** Visitors can open the new Ticket form and use the reply composer on eligible Tickets. The shared navigation identifies Demo Mode, and the final submit action explains the restriction while preserving the visitor's input.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Source:** [Demo Mode Spec](../spec.md#interaction-and-feedback), [MVP prototype map](../../support-desk-mvp/spec.md#prototype-and-ticket-map), and [Demo Mode design](../../../DESIGN.md#演示模式交互).

- [ ] Both workspaces display one localized Demo Mode indicator in shared navigation at desktop and narrow widths. Use it in place of redundant Demo notices in the shared shell, Overview, and the Ticket pages covered by this slice.
- [ ] A Customer can reach and fill the new Ticket form from the list, including the empty-state entry, or by direct link. On eligible Tickets, Customers and authorized support staff can prepare Public Replies. Support staff can switch to an independent Internal Note draft and insert an available AI Suggestion into a Public Reply using the usual draft replacement interaction.
- [ ] A click or keyboard submission shows the design's localized, accessible feedback before submit-time validation, including an empty reply. Preserve entered values and drafts. A blocked submission leaves requests, pending indicators, and success feedback untriggered.
- [ ] Verify real Demo Mode browser journeys for empty and populated replies and new Ticket navigation and submission. Compare the mapped prototypes in both languages at desktop and narrow widths. Direct API attempts to create a Ticket, send a Public Reply, or add an Internal Note remain blocked with no business writes or enqueue. Equivalent full-business submissions persist through the usual flow.
