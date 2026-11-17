# Ticket 07 final integrated evidence (ticket-03 scope)

- Revision: 9edae799737be40ceb9b81785fe7c48fec23ca53
- Captured: 2026-11-17T15:12:59.426Z
- Web / API: http://127.0.0.1:3410 / http://127.0.0.1:4410
- Browser: chromium (Playwright bundled); Node v26.13.1
- Build: Next.js production standalone; NEXT_PUBLIC_API_URL inlined at build time
- Locale: cookie support-desk-locale, URL unchanged; timezone UTC
- Data: Playwright global setup demo fixtures (fictional)
- Files: 59; total 3.96 MiB
- Full metadata with SHA-256 and byte sizes: [`manifest.json`](./manifest.json)

| File | Role | Locale | Viewport | State | Note |
| --- | --- | --- | --- | --- | --- |
| `app__en__1440x1000__guest.png` | guest | en | 1440x1000 | redirect | /app redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `app__en__390x844__guest.png` | guest | en | 390x844 | redirect | /app redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `app__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | redirect | /app redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `app__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | redirect | /app redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `desk-drawer-open__en__390x844__admin.png` | admin | en | 390x844 | drawer-open | Narrow workspace: mobile sidebar drawer and backdrop open after the menu button. |
| `desk-drawer-open__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | drawer-open | Narrow workspace: mobile sidebar drawer and backdrop open after the menu button. |
| `desk-logout-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | sign-out-pending | Delayed sign-out request: account card spinner, progress text and disabled button (Ticket 01 gap G3). |
| `desk-overview__en__1440x1000__admin.png` | admin | en | 1440x1000 | populated | Admin desk shell: sidebar navigation, scope tag, language switch, account card. |
| `desk-overview__en__1440x1000__agent.png` | agent | en | 1440x1000 | populated | Agent desk shell: assigned scope labels, knowledge subnav, account card. |
| `desk-overview__en__390x844__admin.png` | admin | en | 390x844 | populated | Admin desk shell: sidebar navigation, scope tag, language switch, account card. |
| `desk-overview__en__390x844__agent.png` | agent | en | 390x844 | populated | Agent desk shell: assigned scope labels, knowledge subnav, account card. |
| `desk-overview__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | populated | Admin desk shell: sidebar navigation, scope tag, language switch, account card. |
| `desk-overview__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | populated | Agent desk shell: assigned scope labels, knowledge subnav, account card. |
| `desk-overview__zh-CN__390x844__admin.png` | admin | zh-CN | 390x844 | populated | Admin desk shell: sidebar navigation, scope tag, language switch, account card. |
| `desk-overview__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | populated | Agent desk shell: assigned scope labels, knowledge subnav, account card. |
| `desk-overview-breakpoint__zh-CN__1023x1000__admin.png` | admin | zh-CN | 1023x1000 | sidebar-drawer-1023px | Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes the known preserved Tailwind/CSS breakpoint mismatch. |
| `desk-overview-breakpoint__zh-CN__1024x1000__admin.png` | admin | zh-CN | 1024x1000 | sidebar-drawer-1024px | Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes the known preserved Tailwind/CSS breakpoint mismatch. |
| `desk-overview-breakpoint__zh-CN__1025x1000__admin.png` | admin | zh-CN | 1025x1000 | sidebar-drawer-1025px | Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes the known preserved Tailwind/CSS breakpoint mismatch. |
| `desk-tickets-breakpoint__zh-CN__619x1000__admin.png` | admin | zh-CN | 619x1000 | toolbar-stack-619px | Desk list controls reflow to a compact toolbar at 620px; the shell topbar keeps its 16px padding from 820px down. |
| `desk-tickets-breakpoint__zh-CN__620x1000__admin.png` | admin | zh-CN | 620x1000 | toolbar-stack-620px | Desk list controls reflow to a compact toolbar at 620px; the shell topbar keeps its 16px padding from 820px down. |
| `desk-tickets-breakpoint__zh-CN__621x1000__admin.png` | admin | zh-CN | 621x1000 | toolbar-stack-621px | Desk list controls reflow to a compact toolbar at 620px; the shell topbar keeps its 16px padding from 820px down. |
| `error__en__1440x1000__guest.png` | guest | en | 1440x1000 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); output and English-only copy are unchanged. |
| `error__en__390x844__guest.png` | guest | en | 390x844 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); output and English-only copy are unchanged. |
| `error__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); output and English-only copy are unchanged. |
| `error__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | thrown-error | Root error boundary rendered by the throwaway throwing route (route removed after capture); output and English-only copy are unchanged. |
| `knowledge-article__en__1440x1000__admin.png` | admin | en | 1440x1000 | published-admin | Knowledge read view with the migrated desk shell and breadcrumb. |
| `knowledge-article__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | published-admin | Knowledge read view with the migrated desk shell and breadcrumb. |
| `knowledge-article-long-breadcrumb__en__1440x1000__admin.png` | admin | en | 1440x1000 | long-title | Real workspace top bar with a 120-char title supplied only in the article-detail response; validates truncation without breaking actions. |
| `knowledge-article-long-breadcrumb__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | long-title | Real workspace top bar with a 120-char title supplied only in the article-detail response; validates truncation without breaking actions. |
| `knowledge-articles__en__1440x1000__admin.png` | admin | en | 1440x1000 | published-filter | Knowledge list with the migrated desk shell and breadcrumb. |
| `knowledge-articles__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | published-filter | Knowledge list with the migrated desk shell and breadcrumb. |
| `loading__en__1440x1000__guest.png` | guest | en | 1440x1000 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); output and English-only copy are unchanged. |
| `loading__en__390x844__guest.png` | guest | en | 390x844 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); output and English-only copy are unchanged. |
| `loading__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); output and English-only copy are unchanged. |
| `loading__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | route-suspended | Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); output and English-only copy are unchanged. |
| `login__en__1440x1000__guest.png` | guest | en | 1440x1000 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login__en__390x844__guest.png` | guest | en | 390x844 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | signed-out | Login page, demo accounts filled but not submitted; language switch selected state visible. |
| `login-breakpoint__zh-CN__1080x1000__guest.png` | guest | zh-CN | 1080x1000 | login-columns-1080px | Login switches from two columns to a single column at 1080px and reduces padding at 620px (inclusive max-width queries). |
| `login-breakpoint__zh-CN__1081x1000__guest.png` | guest | zh-CN | 1081x1000 | login-columns-1081px | Login switches from two columns to a single column at 1080px and reduces padding at 620px (inclusive max-width queries). |
| `login-breakpoint__zh-CN__619x1000__guest.png` | guest | zh-CN | 619x1000 | login-columns-619px | Login switches from two columns to a single column at 1080px and reduces padding at 620px (inclusive max-width queries). |
| `login-breakpoint__zh-CN__620x1000__guest.png` | guest | zh-CN | 620x1000 | login-columns-620px | Login switches from two columns to a single column at 1080px and reduces padding at 620px (inclusive max-width queries). |
| `login-breakpoint__zh-CN__621x1000__guest.png` | guest | zh-CN | 621x1000 | login-columns-621px | Login switches from two columns to a single column at 1080px and reduces padding at 620px (inclusive max-width queries). |
| `not-found__en__1440x1000__guest.png` | guest | en | 1440x1000 | unmatched-url | Root not-found boundary; output and English-only copy are unchanged. |
| `not-found__en__390x844__guest.png` | guest | en | 390x844 | unmatched-url | Root not-found boundary; output and English-only copy are unchanged. |
| `not-found__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | unmatched-url | Root not-found boundary; output and English-only copy are unchanged. |
| `not-found__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | unmatched-url | Root not-found boundary; output and English-only copy are unchanged. |
| `portal-tickets__en__1440x1000__customer.png` | customer | en | 1440x1000 | populated | Customer portal shell and list smoke: top bar, language switch, account avatar, primary link. |
| `portal-tickets__en__390x844__customer.png` | customer | en | 390x844 | populated | Customer portal shell and list smoke: top bar, language switch, account avatar, primary link. |
| `portal-tickets__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | populated | Customer portal shell and list smoke: top bar, language switch, account avatar, primary link. |
| `portal-tickets__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | populated | Customer portal shell and list smoke: top bar, language switch, account avatar, primary link. |
| `portal-tickets-breakpoint__zh-CN__819x1000__customer.png` | customer | zh-CN | 819x1000 | portal-nav-819px | Portal navigation links and user name hide at 820px (inclusive max-width query). |
| `portal-tickets-breakpoint__zh-CN__820x1000__customer.png` | customer | zh-CN | 820x1000 | portal-nav-820px | Portal navigation links and user name hide at 820px (inclusive max-width query). |
| `portal-tickets-breakpoint__zh-CN__821x1000__customer.png` | customer | zh-CN | 821x1000 | portal-nav-821px | Portal navigation links and user name hide at 820px (inclusive max-width query). |
| `root__en__1440x1000__guest.png` | guest | en | 1440x1000 | redirect | / redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `root__en__390x844__guest.png` | guest | en | 390x844 | redirect | / redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `root__zh-CN__1440x1000__guest.png` | guest | zh-CN | 1440x1000 | redirect | / redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
| `root__zh-CN__390x844__guest.png` | guest | zh-CN | 390x844 | redirect | / redirects a signed-out visitor to /login; rendered page is the migrated login surface. |
