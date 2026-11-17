# Ticket 07 final integrated evidence (main scope)

- Revision: 9edae799737be40ceb9b81785fe7c48fec23ca53
- Captured: 2026-11-17T15:25:57.099Z
- Web / API: http://127.0.0.1:3410 / http://127.0.0.1:4410
- Browser: chromium (Playwright bundled); Node v26.13.1
- Build: Next.js production standalone; NEXT_PUBLIC_API_URL inlined at build time
- Locale: cookie support-desk-locale, URL unchanged; timezone UTC
- Data: Playwright global setup demo fixtures (fictional)
- Files: 152; total 13.19 MiB
- Full metadata with SHA-256 and byte sizes: [`manifest.json`](./manifest.json)

| File | Role | Locale | Viewport | State | Note |
| --- | --- | --- | --- | --- | --- |
| `app__en__1440x1000__guest.png` | guest | en | 1440x1000 | redirect | /app redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `app__en__390x844__guest.png` | guest | en | 390x844 | redirect | /app redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `app__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | redirect | /app redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `app__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | redirect | /app redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `desk-drawer-open__en__390x844__admin.png` | admin | en | 390x844 | drawer-open | Narrow workspace: mobile sidebar drawer and backdrop open. |
| `desk-drawer-open__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | drawer-open | Narrow workspace: mobile sidebar drawer and backdrop open. |
| `desk-overview__en__1440x1000__admin.png` | admin | en | 1440x1000 | populated | Admin overview: global counts and unassigned queue. |
| `desk-overview__en__1440x1000__agent.png` | agent | en | 1440x1000 | populated | Agent overview: assigned counts and recent activity. |
| `desk-overview__en__390x844__admin.png` | admin | en | 390x844 | populated | Admin overview: global counts and unassigned queue. |
| `desk-overview__en__390x844__agent.png` | agent | en | 390x844 | populated | Agent overview: assigned counts and recent activity. |
| `desk-overview__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | populated | Admin overview: global counts and unassigned queue. |
| `desk-overview__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | populated | Agent overview: assigned counts and recent activity. |
| `desk-overview__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | populated | Admin overview: global counts and unassigned queue. |
| `desk-overview__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | populated | Agent overview: assigned counts and recent activity. |
| `desk-overview-breakpoint__zh-CN__1023x1000__admin.png` | admin | zh-CN | 1023x1000 | sidebar-drawer-1023px | Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes a known Tailwind/CSS breakpoint mismatch. |
| `desk-overview-breakpoint__zh-CN__1024x1000__admin.png` | admin | zh-CN | 1024x1000 | sidebar-drawer-1024px | Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes a known Tailwind/CSS breakpoint mismatch. |
| `desk-overview-breakpoint__zh-CN__1025x1000__admin.png` | admin | zh-CN | 1025x1000 | sidebar-drawer-1025px | Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes a known Tailwind/CSS breakpoint mismatch. |
| `desk-overview-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | Overview API 500 via page.route; persistent error with Retry. |
| `desk-overview-loading__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | loading | Overview query delayed 4s via page.route; real loading message. |
| `desk-overview-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Overview recovered after Retry. |
| `desk-ticket-detail-ai-replace-dialog__en__1440x1000__admin.png` | admin | en | 1440x1000 | dialog | AI suggestion insert with an existing Public Reply draft opens the replace-confirmation dialog (shared Dialog primitive after Ticket 05). |
| `desk-ticket-detail-ai-replace-dialog__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | dialog | AI suggestion insert with an existing Public Reply draft opens the replace-confirmation dialog (shared Dialog primitive after Ticket 05). |
| `desk-ticket-detail-breakpoint-1120__zh-CN__1120x1000__admin.png` | admin | zh-CN | 1120x1000 | support-side-single-1120px | Support detail switches to a single column at 1120px. |
| `desk-ticket-detail-breakpoint-1120__zh-CN__1121x1000__admin.png` | admin | zh-CN | 1121x1000 | support-side-single-1121px | Support detail switches to a single column at 1120px. |
| `desk-ticket-detail-breakpoint-1240__zh-CN__1240x1000__admin.png` | admin | zh-CN | 1240x1000 | support-side-width-1240px | Support detail side column narrows from 368px to 340px at 1240px. |
| `desk-ticket-detail-breakpoint-1240__zh-CN__1241x1000__admin.png` | admin | zh-CN | 1241x1000 | support-side-width-1241px | Support detail side column narrows from 368px to 340px at 1240px. |
| `desk-ticket-detail-closed__en__1440x1000__agent.png` | agent | en | 1440x1000 | closed-readonly | Agent view of a closed ticket: read-only composer and properties. |
| `desk-ticket-detail-closed__en__390x844__agent.png` | agent | en | 390x844 | closed-readonly | Agent view of a closed ticket: read-only composer and properties. |
| `desk-ticket-detail-closed__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | closed-readonly | Agent view of a closed ticket: read-only composer and properties. |
| `desk-ticket-detail-closed__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | closed-readonly | Agent view of a closed ticket: read-only composer and properties. |
| `desk-ticket-detail-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | Initial detail API 503 via page.route; feature error view with Try again. |
| `desk-ticket-detail-note-draft__en__1440x1000__admin.png` | admin | en | 1440x1000 | unsent-internal-draft | Internal Note tab selected with an unsent internal draft; Public Reply draft remains mounted. |
| `desk-ticket-detail-note-draft__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | unsent-internal-draft | Internal Note tab selected with an unsent internal draft; Public Reply draft remains mounted. |
| `desk-ticket-detail-open__en__1440x1000__admin.png` | admin | en | 1440x1000 | open-admin | Admin view of the same open ticket: admin-only assignee control. |
| `desk-ticket-detail-open__en__1440x1000__agent.png` | agent | en | 1440x1000 | open | Agent view of an assigned open ticket: conversation, internal note tab, properties, AI panel. |
| `desk-ticket-detail-open__en__390x844__admin.png` | admin | en | 390x844 | open-admin | Admin view of the same open ticket: admin-only assignee control. |
| `desk-ticket-detail-open__en__390x844__agent.png` | agent | en | 390x844 | open | Agent view of an assigned open ticket: conversation, internal note tab, properties, AI panel. |
| `desk-ticket-detail-open__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | open-admin | Admin view of the same open ticket: admin-only assignee control. |
| `desk-ticket-detail-open__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | open | Agent view of an assigned open ticket: conversation, internal note tab, properties, AI panel. |
| `desk-ticket-detail-open__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | open-admin | Admin view of the same open ticket: admin-only assignee control. |
| `desk-ticket-detail-open__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | open | Agent view of an assigned open ticket: conversation, internal note tab, properties, AI panel. |
| `desk-ticket-detail-reply-draft__en__1440x1000__admin.png` | admin | en | 1440x1000 | unsent-public-draft | Public Reply tab restored with its own unsent draft. |
| `desk-ticket-detail-reply-draft__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | unsent-public-draft | Public Reply tab restored with its own unsent draft. |
| `desk-ticket-detail-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Detail recovered after Try again. |
| `desk-tickets__en__1440x1000__admin.png` | admin | en | 1440x1000 | populated | Admin list with assignee filter and global scope. |
| `desk-tickets__en__1440x1000__agent.png` | agent | en | 1440x1000 | populated | Agent list scoped to assigned tickets. |
| `desk-tickets__en__390x844__admin.png` | admin | en | 390x844 | populated | Admin list with assignee filter and global scope. |
| `desk-tickets__en__390x844__agent.png` | agent | en | 390x844 | populated | Agent list scoped to assigned tickets. |
| `desk-tickets__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | populated | Admin list with assignee filter and global scope. |
| `desk-tickets__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | populated | Agent list scoped to assigned tickets. |
| `desk-tickets__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | populated | Admin list with assignee filter and global scope. |
| `desk-tickets__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | populated | Agent list scoped to assigned tickets. |
| `desk-tickets-breakpoint__zh-CN__620x1000__admin.png` | admin | zh-CN | 620x1000 | toolbar-stack-620px | Desk list controls reflow to a compact toolbar at 620px. |
| `desk-tickets-breakpoint__zh-CN__621x1000__admin.png` | admin | zh-CN | 621x1000 | toolbar-stack-621px | Desk list controls reflow to a compact toolbar at 620px. |
| `desk-tickets-empty__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | empty-filter | No-match filter state with search value retained. |
| `desk-tickets-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | List API 503 via page.route; persistent error with Retry. |
| `desk-tickets-loading__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | loading | List query delayed 4s via page.route; real loading state. |
| `desk-tickets-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Same page after Retry succeeded; filter/query state retained. |
| `error__en__1440x1000__guest.png` | guest | en | 1440x1000 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); current copy is English-only. |
| `error__en__390x844__guest.png` | guest | en | 390x844 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); current copy is English-only. |
| `error__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); current copy is English-only. |
| `error__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); current copy is English-only. |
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
| `knowledge-article-edit-preview__en__1440x1000__admin.png` | admin | en | 1440x1000 | unsaved-preview | Preview tab renders the same unsaved content locally without saving or publishing. |
| `knowledge-article-edit-preview__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | unsaved-preview | Preview tab renders the same unsaved content locally without saving or publishing. |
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
| `knowledge-editor-breakpoint__zh-CN__920x1000__admin.png` | admin | zh-CN | 920x1000 | editor-columns-920px | Knowledge editor switches from two columns to one at 920px. |
| `knowledge-editor-breakpoint__zh-CN__921x1000__admin.png` | admin | zh-CN | 921x1000 | editor-columns-921px | Knowledge editor switches from two columns to one at 920px. |
| `loading__en__1440x1000__guest.png` | guest | en | 1440x1000 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); current copy is English-only. |
| `loading__en__390x844__guest.png` | guest | en | 390x844 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); current copy is English-only. |
| `loading__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); current copy is English-only. |
| `loading__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); current copy is English-only. |
| `login__en__1440x1000__guest.png` | guest | en | 1440x1000 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login__en__390x844__guest.png` | guest | en | 390x844 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login-breakpoint__zh-CN__1080x1000__guest.png` | guest | zh-CN | 1080x1000 | login-columns-1080px | Login switches from two columns to a single column at 1080px. |
| `login-breakpoint__zh-CN__1081x1000__guest.png` | guest | zh-CN | 1081x1000 | login-columns-1081px | Login switches from two columns to a single column at 1080px. |
| `login-session-check__en__1440x1000__admin.png` | admin | en | 1440x1000 | existing-session | Signed-in Admin visiting /login: session check state; after the delayed check the page replaces to /desk/overview. |
| `login-session-check__en__390x844__admin.png` | admin | en | 390x844 | existing-session | Signed-in Admin visiting /login: session check state; after the delayed check the page replaces to /desk/overview. |
| `login-session-check__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | existing-session | Signed-in Admin visiting /login: session check state; after the delayed check the page replaces to /desk/overview. |
| `login-session-check__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | existing-session | Signed-in Admin visiting /login: session check state; after the delayed check the page replaces to /desk/overview. |
| `not-found__en__1440x1000__guest.png` | guest | en | 1440x1000 | unmatched-url | Root not-found boundary for an unmatched URL; current copy is English-only. |
| `not-found__en__390x844__guest.png` | guest | en | 390x844 | unmatched-url | Root not-found boundary for an unmatched URL; current copy is English-only. |
| `not-found__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | unmatched-url | Root not-found boundary for an unmatched URL; current copy is English-only. |
| `not-found__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | unmatched-url | Root not-found boundary for an unmatched URL; current copy is English-only. |
| `portal-ticket-detail-close-dialog__en__1440x1000__customer.png` | customer | en | 1440x1000 | dialog | Close-ticket confirmation dialog (shared Dialog primitive after Ticket 05); backdrop and two-button action pair. |
| `portal-ticket-detail-close-dialog__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | dialog | Close-ticket confirmation dialog (shared Dialog primitive after Ticket 05); backdrop and two-button action pair. |
| `portal-ticket-detail-closed__en__1440x1000__customer.png` | customer | en | 1440x1000 | closed-readonly | Closed ticket detail: read-only composer and closed status; no write controls. |
| `portal-ticket-detail-closed__en__390x844__customer.png` | customer | en | 390x844 | closed-readonly | Closed ticket detail: read-only composer and closed status; no write controls. |
| `portal-ticket-detail-closed__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | closed-readonly | Closed ticket detail: read-only composer and closed status; no write controls. |
| `portal-ticket-detail-closed__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | closed-readonly | Closed ticket detail: read-only composer and closed status; no write controls. |
| `portal-ticket-detail-open__en__1440x1000__customer.png` | customer | en | 1440x1000 | open | Open ticket detail: reply composer, public conversation, customer-readable properties. |
| `portal-ticket-detail-open__en__390x844__customer.png` | customer | en | 390x844 | open | Open ticket detail: reply composer, public conversation, customer-readable properties. |
| `portal-ticket-detail-open__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | open | Open ticket detail: reply composer, public conversation, customer-readable properties. |
| `portal-ticket-detail-open__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | open | Open ticket detail: reply composer, public conversation, customer-readable properties. |
| `portal-ticket-new__en__1440x1000__customer.png` | customer | en | 1440x1000 | empty-form | Ticket creation form with visible labels and guidance. |
| `portal-ticket-new__en__390x844__customer.png` | customer | en | 390x844 | empty-form | Ticket creation form with visible labels and guidance. |
| `portal-ticket-new__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | empty-form | Ticket creation form with visible labels and guidance. |
| `portal-ticket-new__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | empty-form | Ticket creation form with visible labels and guidance. |
| `portal-ticket-new-readonly__en__1440x1000__customer.png` | customer | en | 1440x1000 | BUSINESS_READ_ONLY | API /me mocked with businessWritesAllowed=false: real read-only banner/disabled write path. No database change. |
| `portal-ticket-new-readonly__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | BUSINESS_READ_ONLY | API /me mocked with businessWritesAllowed=false: real read-only banner/disabled write path. No database change. |
| `portal-tickets__en__1440x1000__customer.png` | customer | en | 1440x1000 | populated | Customer ticket list, default scope and status filters. |
| `portal-tickets__en__390x844__customer.png` | customer | en | 390x844 | populated | Customer ticket list, default scope and status filters. |
| `portal-tickets__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | populated | Customer ticket list, default scope and status filters. |
| `portal-tickets__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | populated | Customer ticket list, default scope and status filters. |
| `portal-tickets-breakpoint__zh-CN__820x1000__customer.png` | customer | zh-CN | 820x1000 | portal-nav-820px | Portal navigation links and user name hide at 820px. |
| `portal-tickets-breakpoint__zh-CN__821x1000__customer.png` | customer | zh-CN | 821x1000 | portal-nav-821px | Portal navigation links and user name hide at 820px. |
| `root__en__1440x1000__guest.png` | guest | en | 1440x1000 | redirect | / redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `root__en__390x844__guest.png` | guest | en | 390x844 | redirect | / redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `root__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | redirect | / redirects a signed-out visitor to /login; rendered page is the shared login surface. |
| `root__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | redirect | / redirects a signed-out visitor to /login; rendered page is the shared login surface. |
