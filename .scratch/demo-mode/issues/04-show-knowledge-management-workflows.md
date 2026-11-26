# 04: Show Knowledge Base management workflows in Demo Mode

**What to build:** Demo users can browse the Knowledge Base allowed by their role. Admins can prepare Article and Category changes and see the Demo Mode message at the action that would commit them.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** ready-for-agent

**Source:** [Demo Mode Spec](../spec.md#interaction-and-feedback), [Knowledge Base prototype map](../../knowledge-base-rag/spec.md#current-prototype-map), and [Demo Mode design](../../../DESIGN.md#演示模式交互).

- [ ] Admins can open the usual create and edit Article views, prepare a Working Draft, and switch to preview. Search, filters, and pagination work with the existing role-appropriate data, including Admin access to drafts and archived articles and Agent access to published content.
- [ ] Show eligible Article save, publish, archive, restore, and index retry actions. Preserve business conditions such as requiring the saved version before publication. Apply localized Demo Mode feedback at submission or immediate activation and preserve entered values and open dialogs.
- [ ] Admins can prepare eligible Knowledge Category creation, rename, and deletion through their normal controls. Final actions show the same feedback. The referenced-category deletion rule remains in force.
- [ ] Verify representative Article and Category browser flows and direct API write attempts against isolated services. Blocked actions generate no mutations, publication changes, or index jobs. Full-business management remains functional. Compare the mapped Knowledge Base pages in both languages at desktop and narrow widths.
