# Ticket 06 after-migration evidence (knowledge surface)

- Revision: 9edae799737be40ceb9b81785fe7c48fec23ca53
- Captured: 2026-11-17T15:18:49.166Z
- Web / API: http://127.0.0.1:3410 / http://127.0.0.1:4410
- Browser: chromium (Playwright bundled); Node v26.13.1
- Build: Next.js production standalone; NEXT_PUBLIC_API_URL inlined at build time
- Locale: cookie support-desk-locale, URL unchanged; timezone UTC
- Data: Playwright global setup demo fixtures (fictional)
- Files: 56; total 5.21 MiB
- Full metadata with SHA-256 and byte sizes: [`manifest.json`](./manifest.json)

| File | Role | Locale | Viewport | State | Note |
| --- | --- | --- | --- | --- | --- |
| `desk-drawer-open__en__390x844__admin.png` | admin | en | 390x844 | drawer-open | Narrow workspace drawer smoke check: menu button opens the shared Desk sidebar and scrim. |
| `desk-drawer-open__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | drawer-open | Narrow workspace drawer smoke check: menu button opens the shared Desk sidebar and scrim. |
| `knowledge-article__en__1440x1000__admin.png` | admin | en | 1440x1000 | published-admin | Admin article read view with Edit action and index status. |
| `knowledge-article__en__1440x1000__agent.png` | agent | en | 1440x1000 | published-agent | Agent article read view without edit/publish actions. |
| `knowledge-article__en__390x844__admin.png` | admin | en | 390x844 | published-admin | Admin article read view with Edit action and index status. |
| `knowledge-article__en__390x844__agent.png` | agent | en | 390x844 | published-agent | Agent article read view without edit/publish actions. |
| `knowledge-article__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | published-admin | Admin article read view with Edit action and index status. |
| `knowledge-article__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | published-agent | Agent article read view without edit/publish actions. |
| `knowledge-article__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | published-admin | Admin article read view with Edit action and index status. |
| `knowledge-article__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | published-agent | Agent article read view without edit/publish actions. |
| `knowledge-article-edit__en__1440x1000__admin.png` | admin | en | 1440x1000 | populated-editor | Existing article editor with saved draft/published release and index state. |
| `knowledge-article-edit__en__390x844__admin.png` | admin | en | 390x844 | populated-editor | Existing article editor with saved draft/published release and index state. |
| `knowledge-article-edit__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | populated-editor | Existing article editor with saved draft/published release and index state. |
| `knowledge-article-edit__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | populated-editor | Existing article editor with saved draft/published release and index state. |
| `knowledge-article-edit-archived__en__1440x1000__admin.png` | admin | en | 1440x1000 | archived-read-only | Archived article: disabled title/body/category/visibility, archive banner, restore-only action. |
| `knowledge-article-edit-archived__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | archived-read-only | Archived article: disabled title/body/category/visibility, archive banner, restore-only action. |
| `knowledge-article-edit-preview__en__1440x1000__admin.png` | admin | en | 1440x1000 | unsaved-preview | Preview tab renders the same unsaved content locally without saving or publishing. |
| `knowledge-article-edit-preview__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | unsaved-preview | Preview tab renders the same unsaved content locally without saving or publishing. |
| `knowledge-article-edit-save-conflict__en__1440x1000__admin.png` | admin | en | 1440x1000 | save-conflict | 409 CONFLICT via page.route; conflict feedback shown and the unsaved editor value retained. |
| `knowledge-article-edit-save-conflict__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | save-conflict | 409 CONFLICT via page.route; conflict feedback shown and the unsaved editor value retained. |
| `knowledge-article-edit-save-success__en__1440x1000__admin.png` | admin | en | 1440x1000 | save-success | PATCH /draft fulfilled locally with the request payload and an incremented editVersion; saved-state feedback without writing demo data. |
| `knowledge-article-edit-save-success__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | save-success | PATCH /draft fulfilled locally with the request payload and an incremented editVersion; saved-state feedback without writing demo data. |
| `knowledge-article-edit-unsaved__en__1440x1000__admin.png` | admin | en | 1440x1000 | unsaved-edit | Edit tab with local unsaved body change and visible unsaved-status copy; nothing saved. |
| `knowledge-article-edit-unsaved__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | unsaved-edit | Edit tab with local unsaved body change and visible unsaved-status copy; nothing saved. |
| `knowledge-article-long-breadcrumb__en__1440x1000__admin.png` | admin | en | 1440x1000 | long-title | Real workspace top bar with a 120-char title supplied only in the article-detail response; validates truncation without breaking actions. |
| `knowledge-article-long-breadcrumb__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | long-title | Real workspace top bar with a 120-char title supplied only in the article-detail response; validates truncation without breaking actions. |
| `knowledge-article-new__en__1440x1000__admin.png` | admin | en | 1440x1000 | empty-editor | New-article editor: content panel, 300px meta column, publication/index panels. |
| `knowledge-article-new__en__390x844__admin.png` | admin | en | 390x844 | empty-editor | New-article editor: content panel, 300px meta column, publication/index panels. |
| `knowledge-article-new__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | empty-editor | New-article editor: content panel, 300px meta column, publication/index panels. |
| `knowledge-article-new__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | empty-editor | New-article editor: content panel, 300px meta column, publication/index panels. |
| `knowledge-articles__en__1440x1000__admin.png` | admin | en | 1440x1000 | published-filter | Admin publication-state buttons (3 aria-pressed), category select, search, Reset disabled at defaults. |
| `knowledge-articles__en__1440x1000__agent.png` | agent | en | 1440x1000 | published-list | Agent knowledge list: category/search only, no publication-state buttons. |
| `knowledge-articles__en__390x844__admin.png` | admin | en | 390x844 | published-filter | Admin publication-state buttons (3 aria-pressed), category select, search, Reset disabled at defaults. |
| `knowledge-articles__en__390x844__agent.png` | agent | en | 390x844 | published-list | Agent knowledge list: category/search only, no publication-state buttons. |
| `knowledge-articles__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | published-filter | Admin publication-state buttons (3 aria-pressed), category select, search, Reset disabled at defaults. |
| `knowledge-articles__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | published-list | Agent knowledge list: category/search only, no publication-state buttons. |
| `knowledge-articles__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | published-filter | Admin publication-state buttons (3 aria-pressed), category select, search, Reset disabled at defaults. |
| `knowledge-articles__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | published-list | Agent knowledge list: category/search only, no publication-state buttons. |
| `knowledge-articles-archived-filter__en__1440x1000__admin.png` | admin | en | 1440x1000 | archived-selected | Archived publication state selected; the archived demo article row is shown and Reset stays enabled. |
| `knowledge-articles-archived-filter__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | archived-selected | Archived publication state selected; the archived demo article row is shown and Reset stays enabled. |
| `knowledge-articles-draft-filter__en__1440x1000__admin.png` | admin | en | 1440x1000 | draft-selected | Draft publication state selected; Reset enabled; draft article rows shown. |
| `knowledge-articles-draft-filter__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | draft-selected | Draft publication state selected; Reset enabled; draft article rows shown. |
| `knowledge-articles-empty__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | empty-filter | Knowledge list no-match filter state with search value retained. |
| `knowledge-articles-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | Knowledge list API 500 via page.route; error card with Retry. |
| `knowledge-articles-loading__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | loading | Knowledge list query delayed 4s via page.route; real loading state. |
| `knowledge-articles-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Knowledge list recovered after Retry; filters preserved. |
| `knowledge-categories__en__1440x1000__admin.png` | admin | en | 1440x1000 | management | Admin category management: add form, rows, rename/delete actions, delete-blocked copy. |
| `knowledge-categories__en__390x844__admin.png` | admin | en | 390x844 | management | Admin category management: add form, rows, rename/delete actions, delete-blocked copy. |
| `knowledge-categories__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | management | Admin category management: add form, rows, rename/delete actions, delete-blocked copy. |
| `knowledge-categories__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | management | Admin category management: add form, rows, rename/delete actions, delete-blocked copy. |
| `knowledge-categories-forbidden__en__1440x1000__agent.png` | agent | en | 1440x1000 | forbidden | Agent on an Admin-only route: on-page permission message, no management controls. |
| `knowledge-categories-forbidden__en__390x844__agent.png` | agent | en | 390x844 | forbidden | Agent on an Admin-only route: on-page permission message, no management controls. |
| `knowledge-categories-forbidden__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | forbidden | Agent on an Admin-only route: on-page permission message, no management controls. |
| `knowledge-categories-forbidden__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | forbidden | Agent on an Admin-only route: on-page permission message, no management controls. |
| `knowledge-editor-breakpoint__zh-CN__920x1000__admin.png` | admin | zh-CN | 920x1000 | editor-columns-920px | Knowledge editor switches from two columns to one column at 920px. |
| `knowledge-editor-breakpoint__zh-CN__921x1000__admin.png` | admin | zh-CN | 921x1000 | editor-columns-921px | Knowledge editor switches from two columns to one column at 920px. |
