# Ticket 04 after-migration evidence (ticket lists + Overview)

- Revision: 9edae799737be40ceb9b81785fe7c48fec23ca53
- Captured: 2026-11-17T15:14:34.549Z
- Web: http://127.0.0.1:3410
- Browser: chromium (Playwright bundled); Node v26.13.1
- Build: Next.js production standalone; NEXT_PUBLIC_API_URL inlined at build time
- Locale: cookie support-desk-locale, URL unchanged; timezone UTC
- Data: Playwright global setup demo fixtures (fictional)
- Files: 51; total 4.61 MiB
- Full metadata with SHA-256 and byte sizes: [`manifest.json`](./manifest.json)

| File | Role | Locale | Viewport | State | Note |
| --- | --- | --- | --- | --- | --- |
| `desk-overview__en__1440x1000__admin.png` | admin | en | 1440x1000 | populated | Admin overview: status count cards and the unassigned queue panel. |
| `desk-overview__en__1440x1000__agent.png` | agent | en | 1440x1000 | populated | Agent overview: status count cards and the recent/high-priority panels. |
| `desk-overview__en__390x844__admin.png` | admin | en | 390x844 | populated | Admin overview: status count cards and the unassigned queue panel. |
| `desk-overview__en__390x844__agent.png` | agent | en | 390x844 | populated | Agent overview: status count cards and the recent/high-priority panels. |
| `desk-overview__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | populated | Admin overview: status count cards and the unassigned queue panel. |
| `desk-overview__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | populated | Agent overview: status count cards and the recent/high-priority panels. |
| `desk-overview__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | populated | Admin overview: status count cards and the unassigned queue panel. |
| `desk-overview__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | populated | Agent overview: status count cards and the recent/high-priority panels. |
| `desk-overview-breakpoint__zh-CN__1119x1000__admin.png` | admin | zh-CN | 1119x1000 | count-grid-1119px | Overview status-count grid switches from four to two columns at the inclusive 1120px boundary. |
| `desk-overview-breakpoint__zh-CN__1120x1000__admin.png` | admin | zh-CN | 1120x1000 | count-grid-1120px | Overview status-count grid switches from four to two columns at the inclusive 1120px boundary. |
| `desk-overview-breakpoint__zh-CN__1121x1000__admin.png` | admin | zh-CN | 1121x1000 | count-grid-1121px | Overview status-count grid switches from four to two columns at the inclusive 1120px boundary. |
| `desk-overview-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | Overview API 500 via page.route; persistent error with Retry. |
| `desk-overview-loading__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | loading | Overview query delayed 4s via page.route; real loading message. |
| `desk-overview-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Overview recovered after Retry. |
| `desk-tickets__en__1440x1000__admin.png` | admin | en | 1440x1000 | populated | Admin list: assignee filter, global scope, fixed table columns and horizontal container scroll. |
| `desk-tickets__en__1440x1000__agent.png` | agent | en | 1440x1000 | populated | Agent list: assigned scope, no assignee filter, same table/filter treatment. |
| `desk-tickets__en__390x844__admin.png` | admin | en | 390x844 | populated | Admin list: assignee filter, global scope, fixed table columns and horizontal container scroll. |
| `desk-tickets__en__390x844__agent.png` | agent | en | 390x844 | populated | Agent list: assigned scope, no assignee filter, same table/filter treatment. |
| `desk-tickets__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | populated | Admin list: assignee filter, global scope, fixed table columns and horizontal container scroll. |
| `desk-tickets__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | populated | Agent list: assigned scope, no assignee filter, same table/filter treatment. |
| `desk-tickets__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | populated | Admin list: assignee filter, global scope, fixed table columns and horizontal container scroll. |
| `desk-tickets__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | populated | Agent list: assigned scope, no assignee filter, same table/filter treatment. |
| `desk-tickets-breakpoint__zh-CN__1023x1000__admin.png` | admin | zh-CN | 1023x1000 | toolbar-stack-1023px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1024x1000__admin.png` | admin | zh-CN | 1024x1000 | toolbar-stack-1024px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1025x1000__admin.png` | admin | zh-CN | 1025x1000 | toolbar-stack-1025px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1119x1000__admin.png` | admin | zh-CN | 1119x1000 | toolbar-stack-1119px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1120x1000__admin.png` | admin | zh-CN | 1120x1000 | toolbar-stack-1120px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1121x1000__admin.png` | admin | zh-CN | 1121x1000 | toolbar-stack-1121px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1239x1000__admin.png` | admin | zh-CN | 1239x1000 | toolbar-stack-1239px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1240x1000__admin.png` | admin | zh-CN | 1240x1000 | toolbar-stack-1240px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__1241x1000__admin.png` | admin | zh-CN | 1241x1000 | toolbar-stack-1241px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__619x1000__admin.png` | admin | zh-CN | 619x1000 | toolbar-stack-619px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__620x1000__admin.png` | admin | zh-CN | 620x1000 | toolbar-stack-620px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__621x1000__admin.png` | admin | zh-CN | 621x1000 | toolbar-stack-621px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__819x1000__admin.png` | admin | zh-CN | 819x1000 | toolbar-stack-819px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__820x1000__admin.png` | admin | zh-CN | 820x1000 | toolbar-stack-820px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-breakpoint__zh-CN__821x1000__admin.png` | admin | zh-CN | 821x1000 | toolbar-stack-821px | List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour. |
| `desk-tickets-empty__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | empty-filter | No-match filter state with the search value retained. |
| `desk-tickets-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | List API 503 via page.route; persistent error card with Retry. |
| `desk-tickets-loading__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | loading | List query delayed 4s via page.route; real loading state with the shared spinner treatment. |
| `desk-tickets-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Same page after Retry succeeded; filter/query state retained. |
| `portal-tickets__en__1440x1000__customer.png` | customer | en | 1440x1000 | populated | Customer portal ticket list: heading, primary link, status filters with counts, search/reset, ticket cards, footer. |
| `portal-tickets__en__390x844__customer.png` | customer | en | 390x844 | populated | Customer portal ticket list: heading, primary link, status filters with counts, search/reset, ticket cards, footer. |
| `portal-tickets__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | populated | Customer portal ticket list: heading, primary link, status filters with counts, search/reset, ticket cards, footer. |
| `portal-tickets__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | populated | Customer portal ticket list: heading, primary link, status filters with counts, search/reset, ticket cards, footer. |
| `portal-tickets-breakpoint__zh-CN__819x1000__customer.png` | customer | zh-CN | 819x1000 | portal-nav-819px | Portal navigation and list card at the inclusive 820px boundary. |
| `portal-tickets-breakpoint__zh-CN__820x1000__customer.png` | customer | zh-CN | 820x1000 | portal-nav-820px | Portal navigation and list card at the inclusive 820px boundary. |
| `portal-tickets-breakpoint__zh-CN__821x1000__customer.png` | customer | zh-CN | 821x1000 | portal-nav-821px | Portal navigation and list card at the inclusive 820px boundary. |
| `portal-tickets-pagination__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | page-2 | Second page: previous enabled, next disabled, range summary updated from the same server pagination. |
| `portal-tickets-pagination-first__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | page-1 | Customer list first page with two pages after creating five fictional tickets; pagination row visible below the card. |
| `portal-tickets-readonly__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | BUSINESS_READ_ONLY | API /me mocked with businessWritesAllowed=false: read-only banner shown, create link hidden, list readable. No database change. |
