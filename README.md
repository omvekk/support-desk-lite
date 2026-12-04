# Support Desk Lite

[中文](README.zh-CN.md)

A small support desk for customers and staff. The web app, Hono API, and BullMQ worker run as separate processes. Shared request and response schemas live in `packages/contracts`. Only the API talks to PostgreSQL.

Sample data is fictional and includes both Chinese and English tickets, public replies, internal notes, and knowledge articles. Switching the interface language changes labels and controls. It leaves ticket text, knowledge text, and preset AI text in the language they were written.

## Online demo

Sign in at <https://support-demo.omvekk.com/login>. The public demo keeps business writes and live AI execution limited: creating or changing tickets, agents, knowledge, and provider settings is rejected, and the worker does not call a provider. Sign-in, sign-out, and authorized reads stay available, including the preset AI summaries and reply suggestions stored with the sample tickets.

Use password `support-demo` for every public account:

| Role     | Name       | Email                            |
| -------- | ---------- | -------------------------------- |
| Admin    | 苏芮       | `su.rui@supportdesk.example`     |
| Agent    | 陈牧       | `chen.mu@supportdesk.example`    |
| Agent    | 许知远     | `xu.zhiyuan@supportdesk.example` |
| Customer | 林知夏     | `lin.zhixia@northwind.example`   |
| Customer | Bob Harper | `bob.harper@northwind.example`   |

Customers land on `/portal/tickets` and see only their own tickets and public messages. Agents land on `/desk/overview` and see tickets assigned to them, plus published knowledge. Admins can also read unassigned tickets. A private isolation customer is not listed here and is not part of the public sign-in cards.

## Local quick start

Install Node.js `>=26.13.0 <27`, then run:

```sh
npm install --global corepack@0.36.0
corepack enable
corepack pnpm install --frozen-lockfile
cp -n .env.example .env
docker compose -f compose.dev.yaml up -d
cp -n apps/api/.env.example apps/api/.env.local
cp -n apps/web/.env.example apps/web/.env.local
```

`cp -n` does not replace an existing env file. The root `.env` is only for local PostgreSQL and Redis in `compose.dev.yaml`. The API reads `apps/api/.env.local`. The web app reads `apps/web/.env.local`. Those templates set `BUSINESS_READ_ONLY=false`, so local ticket and knowledge writes work. A writable API refuses to start until `AI_PROVIDER_ENCRYPTION_KEY` is set. Replace `BETTER_AUTH_SECRET`, and set that key, before you rely on the local API. Run this once for each value:

```sh
openssl rand -base64 32
```

Put the two values in `apps/api/.env.local`. Do not put secrets in `NEXT_PUBLIC_*`. The worker is not required for sign-in. Apply migrations, build the API and its workspace dependencies, then seed. `seed:demo` runs `node dist/demo/seed-cli.js`, so a source-only checkout cannot seed until that build exists. The seed writes directly to `DATABASE_URL`. It does not need Redis, the worker, or a live AI provider, and running it again keeps existing rows while inserting any new fixture keys once.

```sh
corepack pnpm --filter @repo/db db:migrate
corepack pnpm exec turbo run build --filter=@repo/api
corepack pnpm --filter @repo/api seed:demo
corepack pnpm dev
```

Open <http://localhost:3000/login> and sign in with one of the public accounts above. The web app is at <http://localhost:3000> and the API is at <http://localhost:4000>. `GET /health` does not check the database. After sign-in, the customer list and the staff list both show the original Chinese tickets and the added English tickets. Published knowledge is under `/desk/knowledge/articles` for agents and admins.

Stop the local databases without deleting their volumes:

```sh
docker compose -f compose.dev.yaml down
```

## Architecture and layout

- `apps/web`: Next.js App Router, client ticket and knowledge flows, and the Hono RPC client.
- `apps/api`: Hono HTTP routes, Better Auth, authorization, and the separate BullMQ worker entry.
- `packages/contracts`: Zod schemas and types shared by the API and web app.
- `packages/db`: Drizzle schema, the database client, and migrations. Drizzle stays on `1.0.0-rc.5`.
- PostgreSQL and Redis for local development come from `compose.dev.yaml` and are bound to loopback.

Product behavior is defined in the feature specs under `.scratch/`. Engineering boundaries are in [architecture](docs/architecture.md), [environment](docs/environment.md), [glossary](GLOSSARY.md), and [ADRs](docs/adr/). Page structure and visual details are in [DESIGN.md](DESIGN.md).

## Tests and deployment

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

Run Vitest before Playwright. Both use the isolated database from `compose.test.yaml`. Playwright reads `TEST_DATABASE_URL`, and its global setup seeds that database. The browser bundle bakes in `NEXT_PUBLIC_API_URL` at build time. A quick-start build reads `apps/web/.env.local` and embeds `http://localhost:4000`. Playwright's API listens on `http://127.0.0.1:4410`. Setting the variable only for the test process does not replace the address already in the bundle, so rebuild with the isolated origin and install Chromium before Playwright. The commands below clear any previous test volume, run Vitest, rebuild for that origin, install Chromium, run Playwright, and remove the volume. If Playwright has already seeded the database, run `corepack pnpm test:services:down` and `corepack pnpm test:services:up` again before `corepack pnpm test`.

```sh
corepack pnpm test:services:down
corepack pnpm test:services:up
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  corepack pnpm test
NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm build
corepack pnpm --filter @repo/web exec playwright install --with-deps chromium
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  TEST_REDIS_URL=redis://127.0.0.1:56379/0 \
  corepack pnpm --filter @repo/web test:e2e
corepack pnpm test:services:down
```

`corepack pnpm build` also produces the API `dist` tree that `seed:demo` needs. Pull-request CI runs the smoke browser tests. A push to `main` runs the full browser suite, then publishes the API, web, and migration images. Copy `IMAGE_TAG` from that Release summary into Coolify. The public demo stays on `BUSINESS_READ_ONLY=true`. Deployment steps, migrations, and the one-off demo seed are in [deployment](docs/deployment.md) and [CI/CD](docs/cicd-overview.md).

Local image builds, from the repository root:

```sh
docker build -f apps/api/Dockerfile --target runner -t support-desk-lite-api .
docker build -f apps/api/Dockerfile --target maintenance -t support-desk-lite-migrate .
docker build -f apps/web/Dockerfile --target runner --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 -t support-desk-lite-web .
```

## Going further

The worker and a real provider are not required to sign in or read the sample tickets and knowledge.

`corepack pnpm dev` in the quick start already runs the API and the web app. Leave those processes running. Starting either one again uses the same ports. The worker must use the same `AI_PROVIDER_ENCRYPTION_KEY` as the writable API. Open another terminal and run:

```sh
corepack pnpm --filter @repo/api dev:worker
```

Analysis and knowledge indexing use the provider configuration an admin saves in the AI assistant screens. Provider API keys are entered there and are not echoed back. `OPENDESIGN_*` and `QWEN_EMBEDDING_*` belong only to the explicit developer CLIs `verify:opendesign` and `verify:knowledge`. They are not worker runtime settings and they are not in `apps/api/.env.example`. See [environment](docs/environment.md).
