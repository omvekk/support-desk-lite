# 01: Rebuild pgvector-capable environments and preserve existing workflows

**What to build:** A developer can start a fresh PostgreSQL environment with pgvector preinstalled, replay migrations and the ordinary Demo Seed, and use the existing authenticated ticket workflow without importing old demonstration data.

**Priority:** P0

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Source:** [Database deployment and environment rebuild](../spec.md#database-deployment-and-environment-rebuild) and [database image evidence](../spec.md#database-image-evidence).

**Required reading:** [Full Feature Spec](../spec.md), [MVP baseline](../../support-desk-mvp/spec.md), [engineering rules](../../../AGENTS.md), [architecture](../../../docs/architecture.md), [environment contract](../../../docs/environment.md), [DESIGN.md](../../../DESIGN.md), [GLOSSARY.md](../../../GLOSSARY.md), and relevant [ADRs](../../../docs/adr/). Read blockers' completion comments before starting. Follow the [ticket verification policy](../spec.md#ticket-verification-policy); this ticket does not replace the full Spec.

**Design and prototypes:** Infrastructure verification has no new page or dedicated prototype. Existing login/ticket flows supply regression context; do not redesign their UI.

**Existing baseline:** [MVP 14 deployment acceptance](../../support-desk-mvp/issues/14-deployment-and-launch-acceptance.md) and its completion record.

- [ ] Select a compatible preinstalled-pgvector PostgreSQL 18 image, record the real server/extension versions and reproducible artifact/platform choice, and enable vector in the application database with suitable provisioning permissions. Keep the PostgreSQL client/dialect and Drizzle rc.5.
- [ ] Rebuild only this project's explicitly disposable development/test environments using fresh volumes, replay existing migrations, and run the ordinary idempotent Seed. Do not attach old physical data directories, import old demonstration data, or turn Seed into a destructive reset command.
- [ ] Keep isolated test database/Redis resources separate from development and Demo. Coordinate this project's queued work with the fresh database without clearing another application's or a shared Redis service's data.
- [ ] Keep the separately managed 1Panel production-database boundary and document the replacement image/activation and fresh-start procedure; production deployment and full release acceptance belong to 11.
- [ ] Verify vector storage/distance capability through a small isolated database check and confirm a representative existing login/create/read ticket flow still works. Reuse existing regressions rather than introducing a new test harness or a complete browser rerun matrix.
- [ ] Run required repository and affected container/startup checks for the actual configuration changes, record existing unrelated failures separately, and update relevant environment/deployment facts. Make no Embedding or generation calls.

## Comments

- Published from the user-approved 11-ticket breakdown. Implementation has not started; publication does not execute this ticket.
