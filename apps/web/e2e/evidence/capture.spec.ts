import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { demoKnowledgeArticleId, demoTicketId } from "../demo-fixtures";

/**
 * Ticket 01 pre-migration evidence capture.
 *
 * Normal `pnpm test:e2e` runs skip this file. It only runs when
 * CAPTURE_EVIDENCE=1 is set explicitly. Output goes to the durable,
 * repository-relative evidence folder; the temporary browser storage states
 * live outside the repository because they contain session cookies.
 *
 * Run (from apps/web, with the isolated test services up and a web build that
 * inlined NEXT_PUBLIC_API_URL=http://127.0.0.1:4410):
 *
 *   CAPTURE_EVIDENCE=1 TEST_DATABASE_URL=... \
 *     flock /tmp/opencode/web-style-system/e2e.lock -c \
 *     'corepack pnpm exec playwright test e2e/evidence/capture.spec.ts'
 */
test.skip(
  process.env.CAPTURE_EVIDENCE !== "1",
  "Evidence capture is opt-in; set CAPTURE_EVIDENCE=1 to run it.",
);

const webOrigin = "http://127.0.0.1:3410";
const apiOrigin = "http://127.0.0.1:4410";
/**
 * The output directory is configurable so each migration ticket can capture
 * its own after evidence without overwriting the frozen before set:
 * `EVIDENCE_OUT=ticket-03/after` (relative to the evidence root). The default
 * stays the Ticket 01 pre-migration directory.
 */
const outputDir = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence",
  process.env.EVIDENCE_OUT ?? "before",
);
const evidenceLabel =
  process.env.EVIDENCE_LABEL ?? "Before-migration evidence manifest";
const stateDir = "/tmp/opencode/web-style-system/state";
const MANIFEST_JSON = "manifest.json";
const MANIFEST_MD = "manifest.md";

const locales = ["zh-CN", "en"] as const;
const viewports = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
] as const;

type Locale = (typeof locales)[number];
type Role = "guest" | "customer" | "agent" | "admin";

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

const demoAccounts = {
  customer: { email: "lin.zhixia@northwind.example", password: "support-demo" },
  agent: { email: "chen.mu@supportdesk.example", password: "support-demo" },
  admin: { email: "su.rui@supportdesk.example", password: "support-demo" },
} as const;

const storageStates: Partial<Record<Role, string>> = {};

/**
 * Better Auth rate-limits every endpoint (default 100 requests per rolling
 * 10s window per IP and path). A full route capture mounts the workspace on
 * every page and would otherwise exhaust `/get-session`. Cache one real
 * response per role and replay it for the remaining pages; business API calls
 * (including `/api/v1/me`) still go to the live server.
 */
const sessionCache = new Map<
  Role,
  { status: number; contentType: string; body: string }
>();

const longArticleTitle =
  "Baseline long-title probe — knowledge article title that must truncate inside the workspace top bar without pushing locale or account actions off screen — 基线长标题".slice(
    0,
    120,
  );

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
  role: Exclude<Role, "guest">,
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
  await expect(page.locator(".login-form")).toBeVisible();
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
  await page.screenshot({
    path,
    animations: "disabled",
    caret: "hide",
  });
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
    apiOrigin,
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
  const markdown = `# ${evidenceLabel}

- Revision: ${manifest.revision}
- Captured: ${manifest.capturedAt}
- Web / API: ${webOrigin} / ${apiOrigin}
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

async function waitForLogin(page: Page) {
  await expect(page.locator(".login-form")).toBeVisible({ timeout: 30_000 });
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

async function waitForDetail(page: Page) {
  await expect(page.locator(".ticket-detail-head h1")).toBeVisible({
    timeout: 30_000,
  });
}

async function waitForOverview(page: Page) {
  await expect(page.locator(".support-overview-main")).toBeVisible({
    timeout: 30_000,
  });
}

async function waitForKnowledgeList(page: Page) {
  await expect(page.locator("#knowledge-articles-search")).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.locator("[id^=knowledge-articles-state-]").first(),
  ).toBeVisible({ timeout: 30_000 });
}

async function waitForAgentKnowledgeList(page: Page) {
  await expect(page.locator("#knowledge-articles-search")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator(".desk-breadcrumb")).toBeVisible();
}

async function waitForArticle(page: Page) {
  await expect(page.locator("article h1")).toBeVisible({ timeout: 30_000 });
}

async function waitForCategories(page: Page) {
  await expect(
    page.getByRole("heading", { name: /Category management|分类管理/ }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("input[aria-label]").first()).toBeVisible();
}

async function waitForEditor(page: Page) {
  await expect(page.locator("#kb-title")).toBeVisible({ timeout: 30_000 });
}

test("capture pre-migration baseline evidence", async ({ browser }) => {
  test.skip(
    process.env.CAPTURE_SCOPE === "ticket-03",
    "The ticket-03 scope captures only its own after evidence.",
  );
  test.setTimeout(40 * 60_000);
  ensureOutputDir();
  mkdirSync(stateDir, { recursive: true });

  // One login per role. Better Auth allows three sign-ins per IP per 10s.
  await signInOnce(browser, "customer");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "agent");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "admin");

  const openTicketId = demoTicketId("csv-encoding");
  const closedTicketId = demoTicketId("report-copy");
  const resolvedTicketId = demoTicketId("invoice-address");
  const articleId = demoKnowledgeArticleId("csv-utf8-export");

  // ---------------------------------------------------------------------
  // Entry/login and root redirects (signed out).
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto("/login");
        await waitForLogin(page);
        await capture(page, {
          slug: "login",
          locale,
          role: "guest",
          state: "signed-out",
          note: "Login page, demo accounts filled but not submitted; language switch selected state visible.",
        });
        await context.close();
      }
      for (const [slug, path] of [
        ["root", "/"],
        ["app", "/app"],
      ] as const) {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto(path);
        await expect(page).toHaveURL(/\/login$/);
        await waitForLogin(page);
        await capture(page, {
          slug,
          locale,
          role: "guest",
          state: "redirect",
          note: `${path} redirects a signed-out visitor to /login; rendered page is the shared login surface.`,
        });
        await context.close();
      }
    }
  }

  // Existing-session redirect evidence: hold the Better Auth session check so
  // the real "Checking your session…" state is observable, then record the
  // resulting redirect.
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewport,
      );
      await page.route("**/api/auth/get-session*", async (route) => {
        await new Promise((resolveSleep) => setTimeout(resolveSleep, 3_000));
        await route.fallback();
      });
      await page.goto("/login");
      await expect(page.locator(".login-session-status")).toBeVisible({
        timeout: 15_000,
      });
      await capture(page, {
        slug: "login-session-check",
        locale,
        role: "admin",
        state: "existing-session",
        note: "Signed-in Admin visiting /login: session check state; after the delayed check the page replaces to /desk/overview.",
      });
      await expect(page).toHaveURL(/\/desk\/overview$/, { timeout: 30_000 });
      await context.close();
    }
  }

  // ---------------------------------------------------------------------
  // Customer routes.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      {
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
          note: "Customer ticket list, default scope and status filters.",
        });
        await context.close();
      }
      {
        const { context, page } = await pageFor(
          browser,
          "customer",
          locale,
          viewport,
        );
        await page.goto("/portal/tickets/new");
        await expect(page.locator("#ticket-subject")).toBeVisible();
        await capture(page, {
          slug: "portal-ticket-new",
          locale,
          role: "customer",
          state: "empty-form",
          note: "Ticket creation form with visible labels and guidance.",
        });
        await context.close();
      }
      for (const [slug, ticketId, state, note] of [
        [
          "portal-ticket-detail-open",
          openTicketId,
          "open",
          "Open ticket detail: reply composer, public conversation, customer-readable properties.",
        ],
        [
          "portal-ticket-detail-closed",
          closedTicketId,
          "closed-readonly",
          "Closed ticket detail: read-only composer and closed status; no write controls.",
        ],
      ] as const) {
        const { context, page } = await pageFor(
          browser,
          "customer",
          locale,
          viewport,
        );
        await page.goto(`/portal/tickets/${ticketId}`);
        await waitForDetail(page);
        await capture(page, {
          slug,
          locale,
          role: "customer",
          state,
          note,
        });
        await context.close();
      }
    }
  }

  // Customer close-ticket confirmation dialog (resolved ticket).
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "customer",
      locale,
      viewports[0],
    );
    await page.goto(`/portal/tickets/${resolvedTicketId}`);
    await waitForDetail(page);
    await page
      .getByRole("button", { name: /Confirm resolved|确认已解决/ })
      .click();
    await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible();
    await capture(page, {
      slug: "portal-ticket-detail-close-dialog",
      locale,
      role: "customer",
      state: "dialog",
      note: "Close-ticket confirmation dialog (shared Dialog primitive after Ticket 05); backdrop and two-button action pair.",
    });
    await context.close();
  }

  // Read-only deployment behaviour on a write control.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "customer",
      locale,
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
    await page.goto("/portal/tickets/new");
    await expect(
      page
        .getByRole("status")
        .filter({
          hasText: /read-only|只读/i,
        })
        .first(),
    ).toBeVisible({ timeout: 30_000 });
    await capture(page, {
      slug: "portal-ticket-new-readonly",
      locale,
      role: "customer",
      state: "BUSINESS_READ_ONLY",
      note: "API /me mocked with businessWritesAllowed=false: real read-only banner/disabled write path. No database change.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Desk ticket lists (Agent and Admin).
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
        await page.goto("/desk/tickets");
        await waitForDeskList(page);
        await capture(page, {
          slug: "desk-tickets",
          locale,
          role,
          state: "populated",
          note:
            role === "admin"
              ? "Admin list with assignee filter and global scope."
              : "Agent list scoped to assigned tickets.",
        });
        await context.close();
      }
    }
  }

  // Deterministic transient list states (Admin, wide).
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
      note: "List query delayed 4s via page.route; real loading state.",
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
      note: "No-match filter state with search value retained.",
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
          meta: { requestId: "capture-list-error" },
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
      note: "List API 503 via page.route; persistent error with Retry.",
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
  // Desk ticket details.
  // ---------------------------------------------------------------------
  for (const [role, slug, ticketId, state, note] of [
    [
      "agent",
      "desk-ticket-detail-open",
      openTicketId,
      "open",
      "Agent view of an assigned open ticket: conversation, internal note tab, properties, AI panel.",
    ],
    [
      "agent",
      "desk-ticket-detail-closed",
      closedTicketId,
      "closed-readonly",
      "Agent view of a closed ticket: read-only composer and properties.",
    ],
    [
      "admin",
      "desk-ticket-detail-open",
      openTicketId,
      "open-admin",
      "Admin view of the same open ticket: admin-only assignee control.",
    ],
  ] as const) {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          role,
          locale,
          viewport,
        );
        await page.goto(`/desk/tickets/${ticketId}`);
        await waitForDetail(page);
        await capture(page, {
          slug,
          locale,
          role,
          state,
          note,
        });
        await context.close();
      }
    }
  }

  // Desk detail initial-load error and retry (Admin, wide).
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    let failDetail = true;
    const detailPattern = new RegExp(`/api/v1/tickets/${openTicketId}(\\?|$)`);
    await page.route(detailPattern, async (route) => {
      if (route.request().method() !== "GET" || !failDetail) {
        await route.continue();
        return;
      }
      failDetail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: { code: "INTERNAL_ERROR", message: "Simulated detail outage" },
          meta: { requestId: "capture-detail-error" },
        }),
      });
    });
    await page.goto(`/desk/tickets/${openTicketId}`);
    await expect(
      page.getByRole("heading", {
        name: /Temporarily unavailable|temporarily unavailable|无法加载|暂时不可用/i,
      }),
    ).toBeVisible({ timeout: 30_000 });
    await capture(page, {
      slug: "desk-ticket-detail-error",
      locale: "zh-CN",
      role: "admin",
      state: "error",
      note: "Initial detail API 503 via page.route; feature error view with Try again.",
    });
    await page.getByRole("button", { name: /Try again|重试/ }).click();
    await waitForDetail(page);
    await capture(page, {
      slug: "desk-ticket-detail-retried",
      locale: "zh-CN",
      role: "admin",
      state: "recovered",
      note: "Detail recovered after Try again.",
    });
    await context.close();
  }

  // Public Reply / Internal Note tab switch with independent unsent drafts.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    await page
      .locator("#ticket-public-reply")
      .fill("Customer-facing draft kept while switching tabs.");
    await page.getByRole("tab", { name: /Internal note|内部备注/ }).click();
    await page
      .locator("#ticket-internal-note")
      .fill("Internal-only draft kept independently.");
    await capture(page, {
      slug: "desk-ticket-detail-note-draft",
      locale,
      role: "admin",
      state: "unsent-internal-draft",
      note: "Internal Note tab selected with an unsent internal draft; Public Reply draft remains mounted.",
    });
    await page.getByRole("tab", { name: /Public reply|公开回复/ }).click();
    await expect(page.locator("#ticket-public-reply")).toHaveValue(
      "Customer-facing draft kept while switching tabs.",
    );
    await capture(page, {
      slug: "desk-ticket-detail-reply-draft",
      locale,
      role: "admin",
      state: "unsent-public-draft",
      note: "Public Reply tab restored with its own unsent draft.",
    });
    await context.close();
  }

  // AI draft replacement dialog (csv-encoding has a completed reply suggestion).
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    await page
      .locator("#ticket-public-reply")
      .fill("Existing draft to be replaced.");
    const insert = page.getByRole("button", {
      name: /Insert into reply|填入回复/,
    });
    await expect(insert).toBeVisible({ timeout: 30_000 });
    await insert.click();
    await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible();
    await capture(page, {
      slug: "desk-ticket-detail-ai-replace-dialog",
      locale,
      role: "admin",
      state: "dialog",
      note: "AI suggestion insert with an existing Public Reply draft opens the replace-confirmation dialog (shared Dialog primitive after Ticket 05).",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Overview (Agent and Admin).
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
              ? "Admin overview: global counts and unassigned queue."
              : "Agent overview: assigned counts and recent activity.",
        });
        await context.close();
      }
    }
  }

  // Overview loading / error / retry (Admin, wide) — same shared shell and
  // panel layout for both roles; role data differences are covered above.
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
          meta: { requestId: "capture-overview-error" },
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
  // Knowledge surface (Admin primary, Agent authorized reads).
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewport,
      );
      await page.goto("/desk/knowledge/articles");
      await waitForKnowledgeList(page);
      await capture(page, {
        slug: "knowledge-articles",
        locale,
        role: "admin",
        state: "published-filter",
        note: "Admin publication-state buttons (3 aria-pressed), category select, search, Reset disabled at defaults.",
      });
      await context.close();
    }
  }

  // Knowledge list transient states (Admin, wide).
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    await page.route("**/api/v1/knowledge/articles?*", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      await new Promise((resolveSleep) => setTimeout(resolveSleep, 4_000));
      await route.continue();
    });
    await page.goto("/desk/knowledge/articles");
    await expect(page.getByText(/Loading articles|正在加载文章/)).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "knowledge-articles-loading",
      locale: "zh-CN",
      role: "admin",
      state: "loading",
      note: "Knowledge list query delayed 4s via page.route; real loading state.",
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
    let failKnowledge = true;
    await page.route("**/api/v1/knowledge/articles?*", async (route) => {
      if (route.request().method() !== "GET" || !failKnowledge) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "Simulated knowledge outage",
          },
          meta: { requestId: "capture-knowledge-error" },
        }),
      });
    });
    await page.goto("/desk/knowledge/articles");
    await expect(
      page.getByRole("heading", {
        name: /Knowledge base is temporarily unavailable|知识库暂时无法加载/,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await capture(page, {
      slug: "knowledge-articles-error",
      locale: "zh-CN",
      role: "admin",
      state: "error",
      note: "Knowledge list API 500 via page.route; error card with Retry.",
    });
    failKnowledge = false;
    await page.getByRole("button", { name: /Retry|重试/ }).click();
    await waitForKnowledgeList(page);
    await capture(page, {
      slug: "knowledge-articles-retried",
      locale: "zh-CN",
      role: "admin",
      state: "recovered",
      note: "Knowledge list recovered after Retry; filters preserved.",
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
    await page.goto("/desk/knowledge/articles");
    await waitForKnowledgeList(page);
    await page
      .locator("#knowledge-articles-search")
      .fill("no-such-article-baseline-probe");
    await expect(
      page.getByRole("heading", {
        name: /No matching articles|没有匹配的文章/,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await capture(page, {
      slug: "knowledge-articles-empty",
      locale: "zh-CN",
      role: "admin",
      state: "empty-filter",
      note: "Knowledge list no-match filter state with search value retained.",
    });
    await context.close();
  }

  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "agent",
        locale,
        viewport,
      );
      await page.goto("/desk/knowledge/articles");
      await waitForAgentKnowledgeList(page);
      await capture(page, {
        slug: "knowledge-articles",
        locale,
        role: "agent",
        state: "published-list",
        note: "Agent knowledge list: category/search only, no publication-state buttons.",
      });
      await context.close();
    }
  }

  // Publication filter after switching to Draft: aria-pressed moved, Reset enabled.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto("/desk/knowledge/articles");
    await waitForKnowledgeList(page);
    await page
      .getByRole("group", { name: /Publication state|发布状态/ })
      .getByRole("button", { name: /Draft|草稿/ })
      .click();
    await expect(page.locator("#knowledge-articles-reset")).toBeEnabled();
    await capture(page, {
      slug: "knowledge-articles-draft-filter",
      locale,
      role: "admin",
      state: "draft-selected",
      note: "Draft publication state selected; Reset enabled; draft article rows shown.",
    });
    await context.close();
  }

  for (const [role, slug, state, note] of [
    [
      "admin",
      "knowledge-article",
      "published-admin",
      "Admin article read view with Edit action and index status.",
    ],
    [
      "agent",
      "knowledge-article",
      "published-agent",
      "Agent article read view without edit/publish actions.",
    ],
  ] as const) {
    const roleLocales = locales;
    const roleViewports = viewports;
    for (const locale of roleLocales) {
      for (const viewport of roleViewports) {
        const { context, page } = await pageFor(
          browser,
          role,
          locale,
          viewport,
        );
        await page.goto(`/desk/knowledge/articles/${articleId}`);
        await waitForArticle(page);
        await capture(page, {
          slug,
          locale,
          role,
          state,
          note,
        });
        await context.close();
      }
    }
  }

  // Long breadcrumb layout probe: the real page with a 120-char article title
  // injected into the article-detail response. No content is written.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.route(
      `**/api/v1/knowledge/articles/${articleId}`,
      async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        const body = (await response.json()) as {
          data?: {
            draft?: { title?: string };
            published?: { title?: string };
          };
        };
        if (body.data?.draft) body.data.draft.title = longArticleTitle;
        if (body.data?.published) {
          body.data.published.title = longArticleTitle;
        }
        await route.fulfill({ response, json: body });
      },
    );
    await page.goto(`/desk/knowledge/articles/${articleId}`);
    await waitForArticle(page);
    await expect(
      page.getByRole("navigation", { name: /Breadcrumb|面包屑/ }),
    ).toContainText(longArticleTitle.slice(0, 20));
    await capture(page, {
      slug: "knowledge-article-long-breadcrumb",
      locale,
      role: "admin",
      state: "long-title",
      note: "Real workspace top bar with a 120-char title supplied only in the article-detail response; validates truncation without breaking actions.",
    });
    await context.close();
  }

  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewport,
      );
      await page.goto("/desk/knowledge/categories");
      await waitForCategories(page);
      await capture(page, {
        slug: "knowledge-categories",
        locale,
        role: "admin",
        state: "management",
        note: "Admin category management: add form, rows, rename/delete actions, delete-blocked copy.",
      });
      await context.close();
    }
  }

  // Agent forbidden state for admin-only surfaces.
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "agent",
        locale,
        viewport,
      );
      await page.goto("/desk/knowledge/categories");
      await expect(
        page.getByRole("heading", {
          name: /Only Admins can manage categories|只有 Admin 可以管理分类/,
        }),
      ).toBeVisible({ timeout: 30_000 });
      await capture(page, {
        slug: "knowledge-categories-forbidden",
        locale,
        role: "agent",
        state: "forbidden",
        note: "Agent on an Admin-only route: on-page permission message, no management controls.",
      });
      await context.close();
    }
  }

  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewport,
      );
      await page.goto("/desk/knowledge/articles/new");
      await waitForEditor(page);
      await capture(page, {
        slug: "knowledge-article-new",
        locale,
        role: "admin",
        state: "empty-editor",
        note: "New-article editor: content panel, 300px meta column, publication/index panels.",
      });
      await context.close();
    }
  }

  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewport,
      );
      await page.goto(`/desk/knowledge/articles/${articleId}/edit`);
      await waitForEditor(page);
      await capture(page, {
        slug: "knowledge-article-edit",
        locale,
        role: "admin",
        state: "populated-editor",
        note: "Existing article editor with saved draft/published release and index state.",
      });
      await context.close();
    }
  }

  // Edit / Preview tabs with unsaved input.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/knowledge/articles/${articleId}/edit`);
    await waitForEditor(page);
    const marker = "\n\nUnsaved baseline preview paragraph.";
    await page
      .locator("#kb-body")
      .fill(`${await page.locator("#kb-body").inputValue()}${marker}`);
    await expect(
      page.getByText(/Unsaved changes|有未保存的更改/),
    ).toBeVisible();
    await capture(page, {
      slug: "knowledge-article-edit-unsaved",
      locale,
      role: "admin",
      state: "unsaved-edit",
      note: "Edit tab with local unsaved body change and visible unsaved-status copy; nothing saved.",
    });
    await page.getByRole("tab", { name: /Preview|预览/ }).click();
    await expect(
      page
        .getByRole("tabpanel", { name: /Preview|预览/ })
        .getByText(/Unsaved baseline preview paragraph/),
    ).toBeVisible();
    await capture(page, {
      slug: "knowledge-article-edit-preview",
      locale,
      role: "admin",
      state: "unsaved-preview",
      note: "Preview tab renders the same unsaved content locally without saving or publishing.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Breakpoint ±1px probes (zh-CN, viewport height 1000).
  // ---------------------------------------------------------------------
  const breakpointProbes: Array<{
    role: Exclude<Role, "guest"> | "guest";
    path: string;
    widths: number[];
    slug: string;
    ready: (page: Page) => Promise<void>;
    state: string;
    note: string;
  }> = [
    {
      role: "guest",
      path: "/login",
      widths: [1081, 1080],
      slug: "login-breakpoint",
      ready: waitForLogin,
      state: "login-columns",
      note: "Login switches from two columns to a single column at 1080px.",
    },
    {
      role: "admin",
      path: "/desk/overview",
      widths: [1025, 1024, 1023],
      slug: "desk-overview-breakpoint",
      ready: waitForOverview,
      state: "sidebar-drawer",
      note: "Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes a known Tailwind/CSS breakpoint mismatch.",
    },
    {
      role: "customer",
      path: "/portal/tickets",
      widths: [821, 820],
      slug: "portal-tickets-breakpoint",
      ready: waitForPortalList,
      state: "portal-nav",
      note: "Portal navigation links and user name hide at 820px.",
    },
    {
      role: "admin",
      path: "/desk/tickets",
      widths: [621, 620],
      slug: "desk-tickets-breakpoint",
      ready: waitForDeskList,
      state: "toolbar-stack",
      note: "Desk list controls reflow to a compact toolbar at 620px.",
    },
    {
      role: "admin",
      path: "/desk/tickets/PLACEHOLDER",
      widths: [1241, 1240],
      slug: "desk-ticket-detail-breakpoint-1240",
      ready: waitForDetail,
      state: "support-side-width",
      note: "Support detail side column narrows from 368px to 340px at 1240px.",
    },
    {
      role: "admin",
      path: "/desk/tickets/PLACEHOLDER",
      widths: [1121, 1120],
      slug: "desk-ticket-detail-breakpoint-1120",
      ready: waitForDetail,
      state: "support-side-single",
      note: "Support detail switches to a single column at 1120px.",
    },
    {
      role: "admin",
      path: `/desk/knowledge/articles/${articleId}/edit`,
      widths: [921, 920],
      slug: "knowledge-editor-breakpoint",
      ready: waitForEditor,
      state: "editor-columns",
      note: "Knowledge editor switches from two columns to one at 920px.",
    },
  ];

  for (const probe of breakpointProbes) {
    const path = probe.path.replace("PLACEHOLDER", openTicketId);
    for (const width of probe.widths) {
      const { context, page } = await pageFor(browser, probe.role, "zh-CN", {
        width,
        height: 1000,
      });
      await page.goto(path);
      await probe.ready(page);
      await capture(page, {
        slug: probe.slug,
        locale: "zh-CN",
        role: probe.role,
        state: `${probe.state}-${width}px`,
        note: probe.note,
        viewport: { width, height: 1000 },
      });
      await context.close();
    }
  }

  // ---------------------------------------------------------------------
  // Shared shell: mobile drawer.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[1],
    );
    await page.goto("/desk/overview");
    await waitForOverview(page);
    await page.locator(".desk-menu-button").click();
    await expect(page.locator(".desk-sidebar.is-open")).toBeVisible();
    await capture(page, {
      slug: "desk-drawer-open",
      locale,
      role: "admin",
      state: "drawer-open",
      note: "Narrow workspace: mobile sidebar drawer and backdrop open.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Framework boundaries.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "guest",
        locale,
        viewport,
      );
      await page.goto("/baseline-unmatched-route");
      await expect(
        page.getByRole("heading", { name: /Page not found|页面未找到/ }),
      ).toBeVisible({ timeout: 30_000 });
      await capture(page, {
        slug: "not-found",
        locale,
        role: "guest",
        state: "unmatched-url",
        note: "Root not-found boundary for an unmatched URL; current copy is English-only.",
      });
      await context.close();
    }
  }

  // Error boundary: only reachable while the throwaway probe route exists.
  if (process.env.CAPTURE_ERROR_ROUTE === "1") {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto("/capture-probe-baseline/error");
        await expect(
          page.getByRole("heading", { name: /Something went wrong/ }),
        ).toBeVisible({ timeout: 30_000 });
        await capture(page, {
          slug: "error",
          locale,
          role: "guest",
          state: "thrown-error",
          note: "Root error boundary rendered by the throwaway throwing route (route removed after capture); current copy is English-only.",
        });
        await context.close();
      }
    }
  }

  // Root loading boundary via a throwaway route that suspends on the server.
  if (process.env.CAPTURE_LOADING_ROUTE === "1") {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto("/capture-probe-baseline/slow", {
          waitUntil: "commit",
        });
        await expect(page.getByText("Loading…")).toBeVisible({
          timeout: 10_000,
        });
        await capture(page, {
          slug: "loading",
          locale,
          role: "guest",
          state: "route-suspended",
          note: "Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); current copy is English-only.",
        });
        await context.close();
      }
    }
  }
});

/**
 * Ticket 03 after-migration evidence.
 *
 * Captures the login surface, shared workspace shells, drawer, long
 * breadcrumb, knowledge smoke routes and framework boundaries with the same
 * file naming/viewports/locales as the before set, so `png-diff.mjs` can
 * compare them pairwise. Run with:
 *
 *   CAPTURE_EVIDENCE=1 CAPTURE_SCOPE=ticket-03 \
 *   EVIDENCE_OUT=ticket-03/after EVIDENCE_LABEL="Ticket 03 after-migration evidence" \
 *   test:e2e e2e/evidence/capture.spec.ts
 */
test("capture ticket-03 login and shell evidence", async ({ browser }) => {
  test.skip(
    process.env.CAPTURE_SCOPE !== "ticket-03",
    "Only run when CAPTURE_SCOPE=ticket-03.",
  );
  test.setTimeout(30 * 60_000);
  ensureOutputDir();
  mkdirSync(stateDir, { recursive: true });

  // One login per role. Better Auth allows three sign-ins per IP per 10s.
  await signInOnce(browser, "customer");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "agent");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "admin");

  const articleId = demoKnowledgeArticleId("csv-utf8-export");

  // ---------------------------------------------------------------------
  // Login (signed out) and root redirects.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "guest",
        locale,
        viewport,
      );
      await page.goto("/login");
      await waitForLogin(page);
      await capture(page, {
        slug: "login",
        locale,
        role: "guest",
        state: "signed-out",
        note: "Login page, demo accounts filled but not submitted; language switch selected state visible.",
      });
      await context.close();
    }
  }

  for (const locale of locales) {
    for (const viewport of viewports) {
      for (const [slug, path] of [
        ["root", "/"],
        ["app", "/app"],
      ] as const) {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto(path);
        await expect(page).toHaveURL(/\/login$/);
        await waitForLogin(page);
        await capture(page, {
          slug,
          locale,
          role: "guest",
          state: "redirect",
          note: `${path} redirects a signed-out visitor to /login; rendered page is the migrated login surface.`,
        });
        await context.close();
      }
    }
  }

  // ---------------------------------------------------------------------
  // Portal shell (+ customer list smoke) and Desk shell (Agent/Admin).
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
        note: "Customer portal shell and list smoke: top bar, language switch, account avatar, primary link.",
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
        await page.goto("/desk/overview");
        await waitForOverview(page);
        await capture(page, {
          slug: "desk-overview",
          locale,
          role,
          state: "populated",
          note:
            role === "admin"
              ? "Admin desk shell: sidebar navigation, scope tag, language switch, account card."
              : "Agent desk shell: assigned scope labels, knowledge subnav, account card.",
        });
        await context.close();
      }
    }
  }

  // Mobile drawer open (narrow).
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[1],
    );
    await page.goto("/desk/overview");
    await waitForOverview(page);
    await page.locator(".desk-menu-button").click();
    await expect(page.locator(".desk-sidebar.is-open")).toBeVisible();
    await expect(page.locator(".desk-sidebar-scrim")).toBeVisible();
    await capture(page, {
      slug: "desk-drawer-open",
      locale,
      role: "admin",
      state: "drawer-open",
      note: "Narrow workspace: mobile sidebar drawer and backdrop open after the menu button.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Knowledge smoke (shell + breadcrumbs) and long-title breadcrumb.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto("/desk/knowledge/articles");
    await waitForKnowledgeList(page);
    await capture(page, {
      slug: "knowledge-articles",
      locale,
      role: "admin",
      state: "published-filter",
      note: "Knowledge list with the migrated desk shell and breadcrumb.",
    });
    await context.close();
  }

  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/knowledge/articles/${articleId}`);
    await waitForArticle(page);
    await capture(page, {
      slug: "knowledge-article",
      locale,
      role: "admin",
      state: "published-admin",
      note: "Knowledge read view with the migrated desk shell and breadcrumb.",
    });
    await context.close();
  }

  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.route(
      `**/api/v1/knowledge/articles/${articleId}`,
      async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        const body = (await response.json()) as {
          data?: {
            draft?: { title?: string };
            published?: { title?: string };
          };
        };
        if (body.data?.draft) body.data.draft.title = longArticleTitle;
        if (body.data?.published) {
          body.data.published.title = longArticleTitle;
        }
        await route.fulfill({ response, json: body });
      },
    );
    await page.goto(`/desk/knowledge/articles/${articleId}`);
    await waitForArticle(page);
    await expect(
      page.getByRole("navigation", { name: /Breadcrumb|面包屑/ }),
    ).toContainText(longArticleTitle.slice(0, 20));
    await capture(page, {
      slug: "knowledge-article-long-breadcrumb",
      locale,
      role: "admin",
      state: "long-title",
      note: "Real workspace top bar with a 120-char title supplied only in the article-detail response; validates truncation without breaking actions.",
    });
    await context.close();
  }

  // Logout pending feedback (previously uncaptured; no before counterpart).
  {
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewports[0],
    );
    await page.goto("/desk/overview");
    await waitForOverview(page);
    await page.route("**/api/auth/sign-out", async (route) => {
      await new Promise((resolveSleep) => setTimeout(resolveSleep, 5_000));
      await route.continue();
    });
    await page.getByRole("button", { name: /Sign out|退出登录/ }).click();
    await expect(page.locator(".workspace-action-progress")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Signing out|正在退出/ }),
    ).toBeDisabled();
    await capture(page, {
      slug: "desk-logout-pending",
      locale: "zh-CN",
      role: "admin",
      state: "sign-out-pending",
      note: "Delayed sign-out request: account card spinner, progress text and disabled button (Ticket 01 gap G3).",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Breakpoint probes: inclusive max-width boundaries.
  // ---------------------------------------------------------------------
  const probes: Array<{
    role: Role;
    path: string;
    widths: number[];
    slug: string;
    ready: (page: Page) => Promise<void>;
    state: string;
    note: string;
  }> = [
    {
      role: "guest",
      path: "/login",
      widths: [1081, 1080, 621, 620, 619],
      slug: "login-breakpoint",
      ready: waitForLogin,
      state: "login-columns",
      note: "Login switches from two columns to a single column at 1080px and reduces padding at 620px (inclusive max-width queries).",
    },
    {
      role: "admin",
      path: "/desk/overview",
      widths: [1025, 1024, 1023],
      slug: "desk-overview-breakpoint",
      ready: waitForOverview,
      state: "sidebar-drawer",
      note: "Workspace sidebar switches from grid column to fixed drawer at 1024px; 1024px exposes the known preserved Tailwind/CSS breakpoint mismatch.",
    },
    {
      role: "customer",
      path: "/portal/tickets",
      widths: [821, 820, 819],
      slug: "portal-tickets-breakpoint",
      ready: waitForPortalList,
      state: "portal-nav",
      note: "Portal navigation links and user name hide at 820px (inclusive max-width query).",
    },
    {
      role: "admin",
      path: "/desk/tickets",
      widths: [621, 620, 619],
      slug: "desk-tickets-breakpoint",
      ready: waitForDeskList,
      state: "toolbar-stack",
      note: "Desk list controls reflow to a compact toolbar at 620px; the shell topbar keeps its 16px padding from 820px down.",
    },
  ];

  for (const probe of probes) {
    for (const width of probe.widths) {
      const { context, page } = await pageFor(browser, probe.role, "zh-CN", {
        width,
        height: 1000,
      });
      await page.goto(probe.path);
      await probe.ready(page);
      await capture(page, {
        slug: probe.slug,
        locale: "zh-CN",
        role: probe.role,
        state: `${probe.state}-${width}px`,
        note: probe.note,
        viewport: { width, height: 1000 },
      });
      await context.close();
    }
  }

  // ---------------------------------------------------------------------
  // Framework boundaries.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "guest",
        locale,
        viewport,
      );
      await page.goto("/ticket-03-unmatched-route");
      await expect(
        page.getByRole("heading", { name: /Page not found|页面未找到/ }),
      ).toBeVisible({ timeout: 30_000 });
      await capture(page, {
        slug: "not-found",
        locale,
        role: "guest",
        state: "unmatched-url",
        note: "Root not-found boundary; output and English-only copy are unchanged.",
      });
      await context.close();
    }
  }

  if (process.env.CAPTURE_ERROR_ROUTE === "1") {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto("/capture-probe-baseline/error");
        await expect(
          page.getByRole("heading", { name: /Something went wrong/ }),
        ).toBeVisible({ timeout: 30_000 });
        await capture(page, {
          slug: "error",
          locale,
          role: "guest",
          state: "thrown-error",
          note: "Root error boundary rendered by the throwaway throwing route (route removed after capture); output and English-only copy are unchanged.",
        });
        await context.close();
      }
    }
  }

  if (process.env.CAPTURE_LOADING_ROUTE === "1") {
    for (const locale of locales) {
      for (const viewport of viewports) {
        const { context, page } = await pageFor(
          browser,
          "guest",
          locale,
          viewport,
        );
        await page.goto("/capture-probe-baseline/slow", {
          waitUntil: "commit",
        });
        await expect(page.getByText("Loading…")).toBeVisible({
          timeout: 10_000,
        });
        await capture(page, {
          slug: "loading",
          locale,
          role: "guest",
          state: "route-suspended",
          note: "Root app/loading.tsx fallback while the throwaway slow route suspends (route removed after capture); output and English-only copy are unchanged.",
        });
        await context.close();
      }
    }
  }
});

test.afterAll(async () => {
  if (process.env.CAPTURE_EVIDENCE !== "1") return;
  if (entries.length === 0) return;
  writeManifests();
});
