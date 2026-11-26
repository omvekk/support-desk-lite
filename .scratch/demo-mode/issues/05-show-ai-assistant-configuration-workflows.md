# 05: Show AI Assistant configuration workflows in Demo Mode

**What to build:** A Demo Admin can browse AI Analysis and Vector Processing settings and explore the eligible provider setup actions through their final submission.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** ready-for-agent

**Source:** [Demo Mode Spec](../spec.md#demonstration-data), [Provider prototype references](../spec.md#prototype-references), and [AI Assistant Provider Spec](../../ai-assistant-providers/spec.md).

- [ ] Admins can read the existing configuration metadata, defaults, and vector rebuild summary. Agent and Customer access stays forbidden. API keys and ciphertext remain absent from reads.
- [ ] Admins can open the eligible add, edit, and set-default flows for both AI Assistant functions. Preserve the default configuration's existing edit restriction. The final action shows localized Demo Mode feedback and preserves inputs or the active dialog.
- [ ] Ordinary Seed creates one fictional AI Analysis Provider Configuration using synthetic material. It provides a sample row without becoming a default, survives repeat Seed runs without duplication, and requires no provider call.
- [ ] Verify the configuration and activation flows in actual Demo Mode and retain full-business coverage. Block direct Demo writes and verify no configuration, default, queue, rebuild, or provider side effect. Compare both settings references in both languages at desktop and narrow widths.
