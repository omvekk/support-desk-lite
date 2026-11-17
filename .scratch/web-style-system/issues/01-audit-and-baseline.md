# 01: Audit production styles and freeze the current-page baseline

**What to build:** A complete actionable audit and durable pre-migration visual/interaction evidence, captured before any shared primitive or styling change.

**Priority:** P0

**Blocked by:** None.

**Status:** ready-for-agent

**Source:** User-confirmed Q1–Q6; [full Spec](../spec.md), especially Audit and baseline contract. The Spec's initial source inventory is preliminary, not the completed audit.

**Required reading:** Full effort Spec, [MVP Spec](../../support-desk-mvp/spec.md), [knowledge Spec](../../knowledge-base-rag/spec.md), [AGENTS.md](../../../AGENTS.md), [Web instructions](../../../apps/web/AGENTS.md), [architecture](../../../docs/architecture.md), [environment](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), applicable [ADRs](../../../docs/adr/), and original delivery/completion records for each audited surface. Read the source Specs' prototype maps and their linked HTML/shared assets. Current production pages, not prototypes, are this migration's visual baseline.

## Acceptance criteria

- [ ] Produce `../audit.md` covering every production route, shared component/control family, stylesheet/import/consumer, custom or inline styling mechanism, token duplication, and responsive behavior. Assign migrate/retain/remove decisions and ownership across Tickets 02–06. Explicitly list zero-findings where appropriate.
- [ ] Confirm the initial CSS inventory and starter.css usage at actual HEAD. Include shadcn overrides, native Dialog/Tabs, Markdown content, loading/error/404, and already-compliant knowledge code. Do not infer compliance from the presence of Tailwind or a shadcn import alone.
- [ ] Produce immutable `../baseline.md` and reviewer-accessible before screenshots according to the full Spec: exact source identity, environment/data, role/locale/mode/viewport/state coverage matrix, breakpoint probes, setup/reproduction instructions, and interaction outcomes. Capture the baseline for all slices now, not after shared components change.
- [ ] Include Customer/Agent/Admin authorized variants, zh-CN/en, wide/narrow, full/read-only, long content, transient states, dialogs/drawer, and draft retention. Document evidence reused for shared surfaces and the rationale for every N/A cell.
- [ ] List existing defects and prototype/current-page differences separately. Record the existing English-only root boundary pages without translating or redesigning them.
- [ ] Establish actual current check results with `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, using isolated services and the environment contract. Store failure details as baseline evidence, not historical assumptions.
- [ ] Preserve artifacts outside disposable test-results, or provide durable artifact retrieval instructions. Block downstream migration until baseline coverage is complete; explicitly report missing environment access or scenarios.
- [ ] No production CSS/component/business implementation changes in this ticket. Append completion/evidence paths and any verification gaps under Comments.

## Comments

- Published on 2026-11-17. This ticket begins execution; this planning session did not capture browser baselines.
