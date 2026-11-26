# 04: Show Knowledge Base management workflows in Demo Mode

**What to build:** Demo users can browse the Knowledge Base allowed by their role. Admins can prepare Article and Category changes and see the Demo Mode message at the action that would commit them.

**Blocked by:** [01: Show ticket creation and reply workflows in Demo Mode](01-show-ticket-creation-and-replies.md)

**Status:** resolved

**Source:** [Demo Mode Spec](../spec.md#interaction-and-feedback), [Knowledge Base prototype map](../../knowledge-base-rag/spec.md#current-prototype-map), and [Demo Mode design](../../../DESIGN.md#演示模式交互).

- [x] Admins can open the usual create and edit Article views, prepare a Working Draft, and switch to preview. Search, filters, and pagination work with the existing role-appropriate data, including Admin access to drafts and archived articles and Agent access to published content.
- [x] Show eligible Article save, publish, archive, restore, and index retry actions. Preserve business conditions such as requiring the saved version before publication. Apply localized Demo Mode feedback at submission or immediate activation and preserve entered values and open dialogs.
- [x] Admins can prepare eligible Knowledge Category creation, rename, and deletion through their normal controls. Final actions show the same feedback. The referenced-category deletion rule remains in force.
- [x] Verify representative Article and Category browser flows and direct API write attempts against isolated services. Blocked actions generate no mutations, publication changes, or index jobs. Full-business management remains functional. Compare the mapped Knowledge Base pages in both languages at desktop and narrow widths.

## Review record

- 2026-11-26: Admins retain the normal New Article, save draft, publish, archive, restore, and failed-index retry controls in Demo Mode. The controls continue to follow their existing lifecycle rules, including the saved-version requirement before publication. Demo submissions stop before validation or mutation and show localized accessible feedback in the current action area. Category create, rename, and unreferenced delete remain available through their usual controls; referenced categories remain protected. Blocked actions retain editor values and the inline category editor.
- Focused isolated API integration passed 5/5. All Knowledge category and article write endpoints returned `READ_ONLY_MODE`; serialized category/article snapshots were unchanged before and after the requests, and no index job was enqueued.
- With `E2E_BUSINESS_READ_ONLY=true`, the actual Demo Admin Playwright flows passed 3/3. Coverage includes role-appropriate article list, publication filters, search, category filter, pagination, create/preview/edit retention, and blocked save/publish/archive/restore/index retry/category create/rename/delete submissions. The browser observed no Knowledge write requests. The list pagination response was intercepted to exercise page navigation without altering the seeded records. English desktop interactions and Chinese locale retention at 390px were checked; the editor and category layouts had no horizontal overflow.
- Compared the mapped [Knowledge list](../../../prototypes/knowledge-list.html), [editor](../../../prototypes/knowledge-editor.html), and [category](../../../prototypes/knowledge-categories.html) references plus shared assets with the rendered application and DESIGN.md. The list keeps category before search, the Admin publication group below the toolbar, and Reset in the existing toolbar; the editor preserves its main/side-panel hierarchy and Draft-before-publish condition; category rows preserve the reference explanation and disabled delete state. English/Chinese labels and the tested narrow layout remain legible.
- `corepack pnpm lint` passed with 15 existing warnings; `corepack pnpm typecheck`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build`, Web unit tests (91/91), changed-file Biome, and `git diff --check` passed. The full-business management suite was not rerun; its API behavior and request paths were not changed.
- 2026-11-26 follow-up: Category rename now submits through one handler for both Enter and Save. The Demo Mode E2E verifies Enter feedback, reloads to clear that status, confirms the fresh click path has no status before Save, then checks feedback, retained input, and no Knowledge write request. The targeted category journey passed 1/1; the mapped prototype's Enter behavior was also confirmed in Chromium.
