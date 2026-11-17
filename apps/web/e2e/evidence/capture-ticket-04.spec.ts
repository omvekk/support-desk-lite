import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";

/**
 * Ticket 04 after-migration evidence (customer/support ticket lists + Overview).
 *
 * Normal `pnpm test:e2e` runs skip this file. It only runs when
 * CAPTURE_EVIDENCE=1 is set explicitly. Output goes to
 * `.scratch/web-style-system/evidence/ticket-04/after/` with the baseline
 * naming convention `<route-slug>__<locale>__<width>x<height>__<role>.png`, so
 * `scripts/png-diff.mjs` can pair the files with `evidence/before/`.
 *
 * Run (from apps/web, with the isolated test services up and a web build that
 * inlined NEXT_PUBLIC_API_URL=http://127.0.0.1:4410):
 *
 *   CAPTURE_EVIDENCE=1 TEST_DATABASE_URL=postgresql://support_desk_test:...@127.0.0.1:55432/support_desk_test \
 *     flock /tmp/opencode/web-style-system/e2e.lock -c \
 *     'corepack pnpm exec playwright test e2e/evidence/capture-ticket-04.spec.ts'
 */
test.skip(
  process.env.CAPTURE_EVIDENCE !== "1",
  "Evidence capture is opt-in; set CAPTURE_EVIDENCE=1 to run it.",
);

const webOrigin = "http://127.0.0.1:3410";
const outputDir = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence",
  process.env.EVIDENCE_OUT ?? "ticket-04/after",
);
const stateDir = "/tmp/opencode/web-style-system/state-ticket-04";
const MANIFEST_JSON = "manifest.json";
const MANIFEST_MD = "manifest.md";

const locales = ["zh-CN", "en"] as const;
const viewports = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
] as const;

type Locale = (typeof locales)[number];
type Role = "customer" | "agent" | "admin";

type Entry = {
  file: string;
  routeSlug: string;
  route: string;
  locale: Locale;
  viewport: string;
  role: Role;
  state: string;
  note: string;
  bytes: number;
  sha256: string;
};

const entries: Entry[] = [];

const demoAccounts: Record<Role, { email: string; password: string }> = {
  customer: { email: "lin.zhixia@northwind.example", password: "support-demo" },
  agent: { email: "chen.mu@supportdesk.example", password: "support-demo" },
  admin: { email: "su.rui@supportdesk.example", password: "support-demo" },
};

const storageStates: Partial<Record<Role, string>> = {};

/**
 * Better Auth rate-limits `/get-session`. Cache one real response per role and
 * replay it; business API calls (including `/api/v1/me`) stay live.
 */
const sessionCache = new Map<
  Role,
  { status: number; contentType: string; body: string }
>();

function ensureOutputDir() {
  mkdirSync(outputDir, { recursive: true });
}

function readRevision(): string {
  try {
    return execSync("git rev-parse HEAD", {
      cwd: resolve(process.cwd(), "../.."),
      encoding: "utf8",
    }).trim();
  } catch {
    return process.env.CAPTURE_REVISION ?? "unknown";
  }
}

async function signInOnce(
  browser: import("@playwright/test").Browser,
  role: Role,
) {
  const context = await browser.newContext({
    viewport: viewports[0],
    locale: "en-US",
    timezoneId: "UTC",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const account = demoAccounts[role];
  await page.goto("/login");
  await expect(page.locator(".login-form")).toBeVisible({ timeout: 30_000 });
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$|\/portal\/tickets$/, {
    timeout: 30_000,
  });
  const statePath = join(stateDir, `${role}.json`);
  await context.storageState({ path: statePath });
  storageStates[role] = statePath;
  await context.close();
}

async function pageFor(
  browser: import("@playwright/test").Browser,
  role: Role,
  locale: Locale,
  viewport: { width: number; height: number },
) {
  const context = await browser.newContext({
    storageState: storageStates[role],
    locale: locale === "zh-CN" ? "zh-CN" : "en-US",
    timezoneId: "UTC",
    reducedMotion: "reduce",
    viewport,
  });
  await context.addCookies([
    { name: "support-desk-locale", value: locale, url: webOrigin },
  ]);
  await context.route("**/api/auth/get-session*", async (route) => {
    const cached = sessionCache.get(role);
    if (cached) {
      await route.fulfill({
        status: cached.status,
        contentType: cached.contentType,
        body: cached.body,
      });
      return;
    }
    const response = await route.fetch();
    const body = await response.text();
    const entry = {
      status: response.status(),
      contentType: response.headers()["content-type"] ?? "application/json",
      body,
    };
    if (response.status() === 200) sessionCache.set(role, entry);
    await route.fulfill(entry);
  });
  const page = await context.newPage();
  return { context, page };
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
}

async function capture(
  page: Page,
  options: {
    slug: string;
    locale: Locale;
    role: Role;
    state: string;
    note: string;
    viewport?: { width: number; height: number };
  },
) {
  ensureOutputDir();
  const viewport = options.viewport ?? page.viewportSize() ?? viewports[0];
  const filename = `${options.slug}__${options.locale}__${viewport.width}x${viewport.height}__${options.role}.png`;
  const path = join(outputDir, filename);
  await settle(page);
  await page.screenshot({ path, animations: "disabled", caret: "hide" });
  const size = statSync(path).size;
  entries.push({
    file: filename,
    routeSlug: options.slug,
    route: new URL(page.url()).pathname,
    locale: options.locale,
    viewport: `${viewport.width}x${viewport.height}`,
    role: options.role,
    state: options.state,
    note: options.note,
    bytes: size,
    sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
  });
}

function writeManifests() {
  ensureOutputDir();
  const manifest = {
    capturedAt: new Date().toISOString(),
    revision: readRevision(),
    webOrigin,
    browser: "chromium (Playwright bundled)",
    node: process.version,
    buildMode:
      "Next.js production standalone; NEXT_PUBLIC_API_URL inlined at build time",
    localeMechanism: "cookie support-desk-locale, URL unchanged",
    timezone: "UTC",
    reducedMotion: "reduce",
    data: "Playwright global setup demo fixtures (fictional)",
    entries: [...entries].sort((a, b) => a.file.localeCompare(b.file)),
  };
  writeFileSync(
    join(outputDir, MANIFEST_JSON),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  const rows = manifest.entries
    .map(
      (entry) =>
        `| \`${entry.file}\` | ${entry.role} | ${entry.locale} | ${entry.viewport} | ${entry.state} | ${entry.note} |`,
    )
    .join("\n");
  const totalBytes = manifest.entries.reduce((sum, e) => sum + e.bytes, 0);
  const markdown = `# Ticket 04 after-migration evidence (ticket lists + Overview)

- Revision: ${manifest.revision}
- Captured: ${manifest.capturedAt}
- Web: ${manifest.webOrigin}
- Browser: ${manifest.browser}; Node ${manifest.node}
- Build: ${manifest.buildMode}
- Locale: ${manifest.localeMechanism}; timezone ${manifest.timezone}
- Data: ${manifest.data}
- Files: ${manifest.entries.length}; total ${(totalBytes / 1024 / 1024).toFixed(2)} MiB
- Full metadata with SHA-256 and byte sizes: [\`${MANIFEST_JSON}\`](./${MANIFEST_JSON})

| File | Role | Locale | Viewport | State | Note |
| --- | --- | --- | --- | --- | --- |
${rows}
`;
  writeFileSync(join(outputDir, MANIFEST_MD), markdown);
}

async function waitForPortalList(page: Page) {
  await expect(page.locator(".ticket-list-portal-row").first()).toBeVisible({
    timeout: 30_000,
  });
}

async function waitForDeskList(page: Page) {
  await expect(page.locator(".ticket-list-table")).toBeVisible({
    timeout: 30_000,
  });
}

async function waitForOverview(page: Page) {
  await expect(page.locator(".support-overview-main")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator(".support-overview-count-grid")).toBeVisible({
    timeout: 30_000,
  });
}

test("capture ticket-04 list and overview evidence", async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  ensureOutputDir();
  mkdirSync(stateDir, { recursive: true });

  // One login per role. Better Auth allows three sign-ins per IP per 10s.
  await signInOnce(browser, "customer");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "agent");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "admin");

  // ---------------------------------------------------------------------
  // Authorized list variants: portal (customer) and desk (agent + admin).
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "customer",
        locale,
        viewport,
      );
      await page.goto("/portal/tickets");
      await waitForPortalList(page);
      await capture(page, {
        slug: "portal-tickets",
        locale,
        role: "customer",
        state: "populated",
        note: "Customer portal ticket list: heading, primary link, status filters with counts, search/reset, ticket cards, footer.",
      });
      await context.close();
    }
  }

  for (const role of ["agent", "admin"] as const) {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          role,
          locale,
          viewport,
        );
        await page.goto("/desk/tickets");
        await waitForDeskList(page);
        await capture(page, {
          slug: "desk-tickets",
          locale,
          role,
          state: "populated",
          note:
            role === "admin"
              ? "Admin list: assignee filter, global scope, fixed table columns and horizontal container scroll."
              : "Agent list: assigned scope, no assignee filter, same table/filter treatment.",
        });
        await context.close();
      }
    }
  }

  // Read-only deployment behaviour on the customer list (no before counterpart).
  {
    const { context, page } = await pageFor(
      browser,
      "customer",
      "zh-CN",
      viewports[0],
    );
    await page.route("**/api/v1/me", async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { data: Record<string, unknown> };
      await route.fulfill({
        response,
        json: {
          ...body,
          data: { ...body.data, businessWritesAllowed: false },
        },
      });
    });
    await page.goto("/portal/tickets");
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /只读|read-only/i })
        .first(),
    ).toBeVisible({ timeout: 30_000 });
    await waitForPortalList(page);
    await capture(page, {
      slug: "portal-tickets-readonly",
      locale: "zh-CN",
      role: "customer",
      state: "BUSINESS_READ_ONLY",
      note: "API /me mocked with businessWritesAllowed=false: read-only banner shown, create link hidden, list readable. No database change.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Deterministic list states (Admin, wide, zh-CN) — same approaches as the
  // Ticket 01 baseline capture.
  // ---------------------------------------------------------------------
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    await page.route("**/api/v1/tickets?*", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      await new Promise((resolveSleep) => setTimeout(resolveSleep, 4_000));
      await route.continue();
    });
    await page.goto("/desk/tickets");
    await expect(page.locator(".ticket-list-spinner")).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-tickets-loading",
      locale: "zh-CN",
      role: "admin",
      state: "loading",
      note: "List query delayed 4s via page.route; real loading state with the shared spinner treatment.",
    });
    await context.close();
  }
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    await page.goto("/desk/tickets");
    await waitForDeskList(page);
    await page
      .locator("#ticket-list-search")
      .fill("no-such-ticket-baseline-probe");
    await expect(
      page.getByRole("heading", {
        name: /No tickets match these filters|没有符合这些筛选条件的工单/,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await capture(page, {
      slug: "desk-tickets-empty",
      locale: "zh-CN",
      role: "admin",
      state: "empty-filter",
      note: "No-match filter state with the search value retained.",
    });
    await context.close();
  }
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    let failList = true;
    await page.route("**/api/v1/tickets?*", async (route) => {
      if (route.request().method() !== "GET" || !failList) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: { code: "INTERNAL_ERROR", message: "Simulated list outage" },
          meta: { requestId: "capture-ticket-04-list-error" },
        }),
      });
    });
    await page.goto("/desk/tickets");
    await expect(page.locator(".ticket-list-state[role=alert]")).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-tickets-error",
      locale: "zh-CN",
      role: "admin",
      state: "error",
      note: "List API 503 via page.route; persistent error card with Retry.",
    });
    failList = false;
    await page.getByRole("button", { name: /Try again|重试/ }).click();
    await waitForDeskList(page);
    await capture(page, {
      slug: "desk-tickets-retried",
      locale: "zh-CN",
      role: "admin",
      state: "recovered",
      note: "Same page after Retry succeeded; filter/query state retained.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Overview (Agent and Admin), wide/narrow, zh/en.
  // ---------------------------------------------------------------------
  for (const role of ["agent", "admin"] as const) {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          role,
          locale,
          viewport,
        );
        await page.goto("/desk/overview");
        await waitForOverview(page);
        await capture(page, {
          slug: "desk-overview",
          locale,
          role,
          state: "populated",
          note:
            role === "admin"
              ? "Admin overview: status count cards and the unassigned queue panel."
              : "Agent overview: status count cards and the recent/high-priority panels.",
        });
        await context.close();
      }
    }
  }

  // Overview loading / error / retry (Admin, wide, zh-CN).
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    await page.route("**/api/v1/overview*", async (route) => {
      await new Promise((resolveSleep) => setTimeout(resolveSleep, 4_000));
      await route.continue();
    });
    await page.goto("/desk/overview");
    await expect(page.locator(".support-overview-message")).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-overview-loading",
      locale: "zh-CN",
      role: "admin",
      state: "loading",
      note: "Overview query delayed 4s via page.route; real loading message.",
    });
    await context.close();
  }
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    let failOverview = true;
    await page.route("**/api/v1/overview*", async (route) => {
      if (!failOverview) return route.continue();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "Simulated overview outage",
          },
          meta: { requestId: "capture-ticket-04-overview-error" },
        }),
      });
    });
    await page.goto("/desk/overview");
    await expect(page.locator(".support-overview-message--error")).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-overview-error",
      locale: "zh-CN",
      role: "admin",
      state: "error",
      note: "Overview API 500 via page.route; persistent error with Retry.",
    });
    failOverview = false;
    await page.getByRole("button", { name: /Try again|重试/ }).click();
    await waitForOverview(page);
    await capture(page, {
      slug: "desk-overview-retried",
      locale: "zh-CN",
      role: "admin",
      state: "recovered",
      note: "Overview recovered after Retry.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Breakpoint probes (zh-CN, height 1000): inclusive max-width boundaries
  // used by the list toolbar/table and the Overview grid.
  // ---------------------------------------------------------------------
  const listProbes = [
    1241, 1240, 1239, 1121, 1120, 1119, 1025, 1024, 1023, 821, 820, 819, 621,
    620, 619,
  ];
  for (const width of listProbes) {
    const { context, page } = await pageFor(browser, "admin", "zh-CN", {
      width,
      height: 1000,
    });
    await page.goto("/desk/tickets");
    await waitForDeskList(page);
    await capture(page, {
      slug: "desk-tickets-breakpoint",
      locale: "zh-CN",
      role: "admin",
      state: `toolbar-stack-${width}px`,
      note: "List filter toolbar/table at ±1px around the preserved breakpoints (1240/1120/1024/820/620); only the 620px rule changes the toolbar, the others pin the preserved shell/table behaviour.",
      viewport: { width, height: 1000 },
    });
    await context.close();
  }

  for (const width of [821, 820, 819]) {
    const { context, page } = await pageFor(browser, "customer", "zh-CN", {
      width,
      height: 1000,
    });
    await page.goto("/portal/tickets");
    await waitForPortalList(page);
    await capture(page, {
      slug: "portal-tickets-breakpoint",
      locale: "zh-CN",
      role: "customer",
      state: `portal-nav-${width}px`,
      note: "Portal navigation and list card at the inclusive 820px boundary.",
      viewport: { width, height: 1000 },
    });
    await context.close();
  }

  for (const width of [1121, 1120, 1119]) {
    const { context, page } = await pageFor(browser, "admin", "zh-CN", {
      width,
      height: 1000,
    });
    await page.goto("/desk/overview");
    await waitForOverview(page);
    await capture(page, {
      slug: "desk-overview-breakpoint",
      locale: "zh-CN",
      role: "admin",
      state: `count-grid-${width}px`,
      note: "Overview status-count grid switches from four to two columns at the inclusive 1120px boundary.",
      viewport: { width, height: 1000 },
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Pagination (last, because it creates fictional extra tickets). The list
  // page size is 10 and the seeded customer scope has 6 tickets, so five new
  // tickets produce a reachable second page. global setup reseeds on the next
  // browser run.
  // ---------------------------------------------------------------------
  {
    const { context, page } = await pageFor(
      browser,
      "customer",
      "zh-CN",
      viewports[0],
    );
    await page.goto("/portal/tickets");
    await waitForPortalList(page);
    const created = await page.evaluate(async (apiUrl) => {
      const statuses: number[] = [];
      for (let index = 1; index <= 5; index += 1) {
        const response = await fetch(`${apiUrl}/api/v1/tickets`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: `Ticket 04 pagination probe ${index}`,
            description:
              "Fictional ticket created only to reach the second list page.",
          }),
        });
        statuses.push(response.status);
      }
      return statuses;
    }, "http://127.0.0.1:4410");
    expect(created).toEqual([201, 201, 201, 201, 201]);
    await page.reload();
    await waitForPortalList(page);
    await capture(page, {
      slug: "portal-tickets-pagination-first",
      locale: "zh-CN",
      role: "customer",
      state: "page-1",
      note: "Customer list first page with two pages after creating five fictional tickets; pagination row visible below the card.",
    });
    await page.getByRole("button", { name: "下一页" }).click();
    await expect(page.locator(".ticket-list-pagination")).toContainText(
      /第 2 页，共 2 页|2 \/ 2/,
    );
    await waitForPortalList(page);
    await capture(page, {
      slug: "portal-tickets-pagination",
      locale: "zh-CN",
      role: "customer",
      state: "page-2",
      note: "Second page: previous enabled, next disabled, range summary updated from the same server pagination.",
    });
    await context.close();
  }
});

test.afterAll(async () => {
  if (process.env.CAPTURE_EVIDENCE !== "1") return;
  if (entries.length === 0) return;
  writeManifests();
});
