# Ticket 05 after-migration evidence (creation, detail, conversation, AI)

- Revision: e604a7570812e4073be2f2bab67dd022cb127038
- Captured: 2026-11-17T14:52:20.802Z
- Web: http://127.0.0.1:3410
- Browser: chromium (Playwright bundled); Node v26.13.1
- Build: Next.js production standalone; NEXT_PUBLIC_API_URL inlined at build time
- Locale: cookie support-desk-locale, URL unchanged; timezone UTC
- Data: Playwright global setup demo fixtures (fictional); AI states are deterministic page.route mocks; every gated write is fulfilled with a simulated failure and never persisted
- Files: 105; total 13.15 MiB
- Full metadata with SHA-256 and byte sizes: [`manifest.json`](./manifest.json)

| File | Role | Locale | Viewport | State | Note |
| --- | --- | --- | --- | --- | --- |
| `desk-ticket-detail-ai-failed__en__1440x1000__admin.png` | admin | en | 1440x1000 | ai-failed | AI whole-job failure: error box, failure reason, retry action and footnotes. |
| `desk-ticket-detail-ai-failed__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | ai-failed | AI whole-job failure: error box, failure reason, retry action and footnotes. |
| `desk-ticket-detail-ai-insufficient__en__1440x1000__admin.png` | admin | en | 1440x1000 | ai-insufficient | AI panel insufficient knowledge: basic results kept, reply blocked with guidance. |
| `desk-ticket-detail-ai-insufficient__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | ai-insufficient | AI panel insufficient knowledge: basic results kept, reply blocked with guidance. |
| `desk-ticket-detail-ai-pending__en__1440x1000__admin.png` | admin | en | 1440x1000 | ai-pending | AI panel waiting for the Worker: pending copy and shimmering skeleton. |
| `desk-ticket-detail-ai-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | ai-pending | AI panel waiting for the Worker: pending copy and shimmering skeleton. |
| `desk-ticket-detail-ai-processing__en__1440x1000__admin.png` | admin | en | 1440x1000 | ai-processing | AI panel processing: spinner, ordered steps and processing copy. |
| `desk-ticket-detail-ai-processing__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | ai-processing | AI panel processing: spinner, ordered steps and processing copy. |
| `desk-ticket-detail-ai-replace-cancel__en__1440x1000__admin.png` | admin | en | 1440x1000 | dialog-cancelled | Cancelling the replacement keeps the existing Public Reply draft unchanged. |
| `desk-ticket-detail-ai-replace-cancel__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | dialog-cancelled | Cancelling the replacement keeps the existing Public Reply draft unchanged. |
| `desk-ticket-detail-ai-replace-confirm__en__1440x1000__admin.png` | admin | en | 1440x1000 | dialog-confirmed | Confirming replaces only the Public Reply draft with the AI suggestion. |
| `desk-ticket-detail-ai-replace-confirm__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | dialog-confirmed | Confirming replaces only the Public Reply draft with the AI suggestion. |
| `desk-ticket-detail-ai-replace-dialog__en__1440x1000__admin.png` | admin | en | 1440x1000 | dialog | AI suggestion insert with an existing Public Reply draft opens the replacement confirmation. |
| `desk-ticket-detail-ai-replace-dialog__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | dialog | AI suggestion insert with an existing Public Reply draft opens the replacement confirmation. |
| `desk-ticket-detail-ai-retry-error__en__1440x1000__admin.png` | admin | en | 1440x1000 | ai-retry-error | Manual analysis retry fails: retry error remains visible next to the failed panel. |
| `desk-ticket-detail-ai-retry-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | ai-retry-error | Manual analysis retry fails: retry error remains visible next to the failed panel. |
| `desk-ticket-detail-ai-retry-pending__en__1440x1000__admin.png` | admin | en | 1440x1000 | ai-retry-pending | Manual analysis retry held open: disabled action with its own spinner. |
| `desk-ticket-detail-ai-retry-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | ai-retry-pending | Manual analysis retry held open: disabled action with its own spinner. |
| `desk-ticket-detail-assignment-error__en__1440x1000__admin.png` | admin | en | 1440x1000 | assignment-error | Assignee save fails: visible role=alert error and the previous assignee restored. |
| `desk-ticket-detail-assignment-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | assignment-error | Assignee save fails: visible role=alert error and the previous assignee restored. |
| `desk-ticket-detail-assignment-pending__en__1440x1000__admin.png` | admin | en | 1440x1000 | assignment-pending | Assignees are being saved: disabled select and assignment hint spinner. |
| `desk-ticket-detail-assignment-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | assignment-pending | Assignees are being saved: disabled select and assignment hint spinner. |
| `desk-ticket-detail-breakpoint-1024__zh-CN__1023x1000__admin.png` | admin | zh-CN | 1023x1000 | breakpoint-1023px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-1024__zh-CN__1024x1000__admin.png` | admin | zh-CN | 1024x1000 | breakpoint-1024px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-1024__zh-CN__1025x1000__admin.png` | admin | zh-CN | 1025x1000 | breakpoint-1025px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-1120__zh-CN__1120x1000__admin.png` | admin | zh-CN | 1120x1000 | breakpoint-1120px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-1120__zh-CN__1121x1000__admin.png` | admin | zh-CN | 1121x1000 | breakpoint-1121px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-1240__zh-CN__1240x1000__admin.png` | admin | zh-CN | 1240x1000 | breakpoint-1240px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-1240__zh-CN__1241x1000__admin.png` | admin | zh-CN | 1241x1000 | breakpoint-1241px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-620__zh-CN__619x1000__admin.png` | admin | zh-CN | 619x1000 | breakpoint-619px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-620__zh-CN__620x1000__admin.png` | admin | zh-CN | 620x1000 | breakpoint-620px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-620__zh-CN__621x1000__admin.png` | admin | zh-CN | 621x1000 | breakpoint-621px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-820__zh-CN__819x1000__admin.png` | admin | zh-CN | 819x1000 | breakpoint-819px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-820__zh-CN__820x1000__admin.png` | admin | zh-CN | 820x1000 | breakpoint-820px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-breakpoint-820__zh-CN__821x1000__admin.png` | admin | zh-CN | 821x1000 | breakpoint-821px | Support detail layout probe around an inclusive max-width breakpoint. |
| `desk-ticket-detail-closed__en__1440x1000__agent.png` | agent | en | 1440x1000 | closed-readonly | Agent view of a closed ticket: read-only composer, no tablist, readonly properties. |
| `desk-ticket-detail-closed__en__390x844__agent.png` | agent | en | 390x844 | closed-readonly | Agent view of a closed ticket: read-only composer, no tablist, readonly properties. |
| `desk-ticket-detail-closed__zh-CN__1440x1000__agent.png` | agent | zh-CN | 1440x1000 | closed-readonly | Agent view of a closed ticket: read-only composer, no tablist, readonly properties. |
| `desk-ticket-detail-closed__zh-CN__390x844__agent.png` | agent | zh-CN | 390x844 | closed-readonly | Agent view of a closed ticket: read-only composer, no tablist, readonly properties. |
| `desk-ticket-detail-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | error | Initial detail API 503 via page.route; feature error view with retry action. |
| `desk-ticket-detail-field-confirmed__en__1440x1000__admin.png` | admin | en | 1440x1000 | field-confirmed | Category and Priority manually confirmed: AI can no longer overwrite them. |
| `desk-ticket-detail-field-confirmed__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | field-confirmed | Category and Priority manually confirmed: AI can no longer overwrite them. |
| `desk-ticket-detail-field-error__en__1440x1000__admin.png` | admin | en | 1440x1000 | field-error | Category save fails: visible role=alert field error and the pending selection survives for retry. |
| `desk-ticket-detail-field-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | field-error | Category save fails: visible role=alert field error and the pending selection survives for retry. |
| `desk-ticket-detail-field-manual__en__1440x1000__admin.png` | admin | en | 1440x1000 | field-manual | Fields differ from the AI suggestion: manual state with explicit confirmation actions. |
| `desk-ticket-detail-field-manual__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | field-manual | Fields differ from the AI suggestion: manual state with explicit confirmation actions. |
| `desk-ticket-detail-field-pending__en__1440x1000__admin.png` | admin | en | 1440x1000 | field-pending | Category save pending: select disabled, field state spinner and saving label; the draft selection stays visible. |
| `desk-ticket-detail-field-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | field-pending | Category save pending: select disabled, field state spinner and saving label; the draft selection stays visible. |
| `desk-ticket-detail-note-draft__en__1440x1000__admin.png` | admin | en | 1440x1000 | unsent-internal-draft | Internal Note tab selected with an unsent internal draft; Public Reply panel stays mounted with its own draft. |
| `desk-ticket-detail-note-draft__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | unsent-internal-draft | Internal Note tab selected with an unsent internal draft; Public Reply panel stays mounted with its own draft. |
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
| `desk-ticket-detail-retried__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | recovered | Detail recovered after retry. |
| `desk-ticket-detail-send-pending__en__1440x1000__admin.png` | admin | en | 1440x1000 | send-pending | Public reply POST pending: spinner and disabled send controls; the draft is untouched. |
| `desk-ticket-detail-send-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | send-pending | Public reply POST pending: spinner and disabled send controls; the draft is untouched. |
| `desk-ticket-detail-status-error__en__1440x1000__admin.png` | admin | en | 1440x1000 | status-error | Direct status write fails: visible role=alert error under the status control. |
| `desk-ticket-detail-status-error__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | status-error | Direct status write fails: visible role=alert error under the status control. |
| `desk-ticket-detail-status-pending__en__1440x1000__admin.png` | admin | en | 1440x1000 | status-pending | Direct status write pending: disabled select and status hint spinner. |
| `desk-ticket-detail-status-pending__zh-CN__1440x1000__admin.png` | admin | zh-CN | 1440x1000 | status-pending | Direct status write pending: disabled select and status hint spinner. |
| `portal-ticket-detail-close-dialog__en__1440x1000__customer.png` | customer | en | 1440x1000 | dialog | Dialog primitive confirmation on a resolved ticket; backdrop and two-button action pair. |
| `portal-ticket-detail-close-dialog__en__390x844__customer.png` | customer | en | 390x844 | dialog | Dialog primitive confirmation on a resolved ticket; backdrop and two-button action pair. |
| `portal-ticket-detail-close-dialog__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | dialog | Dialog primitive confirmation on a resolved ticket; backdrop and two-button action pair. |
| `portal-ticket-detail-close-dialog__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | dialog | Dialog primitive confirmation on a resolved ticket; backdrop and two-button action pair. |
| `portal-ticket-detail-close-dialog-error__en__1440x1000__customer.png` | customer | en | 1440x1000 | dialog-error | Close request failed: dialog stays open with a visible role=alert error and re-enabled actions. |
| `portal-ticket-detail-close-dialog-error__en__390x844__customer.png` | customer | en | 390x844 | dialog-error | Close request failed: dialog stays open with a visible role=alert error and re-enabled actions. |
| `portal-ticket-detail-close-dialog-error__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | dialog-error | Close request failed: dialog stays open with a visible role=alert error and re-enabled actions. |
| `portal-ticket-detail-close-dialog-error__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | dialog-error | Close request failed: dialog stays open with a visible role=alert error and re-enabled actions. |
| `portal-ticket-detail-close-dialog-pending__en__1440x1000__customer.png` | customer | en | 1440x1000 | dialog-pending | Close request pending: Escape is ignored, both actions are disabled and the confirm button shows a spinner. |
| `portal-ticket-detail-close-dialog-pending__en__390x844__customer.png` | customer | en | 390x844 | dialog-pending | Close request pending: Escape is ignored, both actions are disabled and the confirm button shows a spinner. |
| `portal-ticket-detail-close-dialog-pending__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | dialog-pending | Close request pending: Escape is ignored, both actions are disabled and the confirm button shows a spinner. |
| `portal-ticket-detail-close-dialog-pending__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | dialog-pending | Close request pending: Escape is ignored, both actions are disabled and the confirm button shows a spinner. |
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
| `portal-ticket-new-failure__en__1440x1000__customer.png` | customer | en | 1440x1000 | submit-failed-retained | Create POST fails with 503: visible role=alert error and both field values retained. |
| `portal-ticket-new-failure__en__390x844__customer.png` | customer | en | 390x844 | submit-failed-retained | Create POST fails with 503: visible role=alert error and both field values retained. |
| `portal-ticket-new-failure__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | submit-failed-retained | Create POST fails with 503: visible role=alert error and both field values retained. |
| `portal-ticket-new-failure__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | submit-failed-retained | Create POST fails with 503: visible role=alert error and both field values retained. |
| `portal-ticket-new-pending__en__1440x1000__customer.png` | customer | en | 1440x1000 | submit-pending | Create POST held open: locked fieldset, aria-busy submit button and request spinner. |
| `portal-ticket-new-pending__en__390x844__customer.png` | customer | en | 390x844 | submit-pending | Create POST held open: locked fieldset, aria-busy submit button and request spinner. |
| `portal-ticket-new-pending__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | submit-pending | Create POST held open: locked fieldset, aria-busy submit button and request spinner. |
| `portal-ticket-new-pending__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | submit-pending | Create POST held open: locked fieldset, aria-busy submit button and request spinner. |
| `portal-ticket-new-readonly__en__1440x1000__customer.png` | customer | en | 1440x1000 | BUSINESS_READ_ONLY | API /me mocked with businessWritesAllowed=false: read-only banner and disabled write path. No database change. |
| `portal-ticket-new-readonly__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | BUSINESS_READ_ONLY | API /me mocked with businessWritesAllowed=false: read-only banner and disabled write path. No database change. |
| `portal-ticket-new-validation__en__1440x1000__customer.png` | customer | en | 1440x1000 | validation-errors | Both required fields fail client validation; localised field errors stay attached to the inputs. |
| `portal-ticket-new-validation__en__390x844__customer.png` | customer | en | 390x844 | validation-errors | Both required fields fail client validation; localised field errors stay attached to the inputs. |
| `portal-ticket-new-validation__zh-CN__1440x1000__customer.png` | customer | zh-CN | 1440x1000 | validation-errors | Both required fields fail client validation; localised field errors stay attached to the inputs. |
| `portal-ticket-new-validation__zh-CN__390x844__customer.png` | customer | zh-CN | 390x844 | validation-errors | Both required fields fail client validation; localised field errors stay attached to the inputs. |
