import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { demoTicketId } from "../demo-fixtures";

/**
 * Ticket 05 after-migration evidence (creation, detail, conversation, AI,
 * Dialog/Tabs consumers).
 *
 * Normal `pnpm test:e2e` runs skip this file. It only runs when
 * CAPTURE_EVIDENCE=1 is set explicitly. Output goes to
 * `.scratch/web-style-system/evidence/ticket-05/after/` with the baseline
 * naming convention `<route-slug>__<locale>__<width>x<height>__<role>.png`, so
 * `scripts/png-diff.mjs` can pair the files with `evidence/before/`.
 *
 * Run (from apps/web, with isolated test services up and a web build that
 * inlined NEXT_PUBLIC_API_URL=http://127.0.0.1:4410):
 *
 *   CAPTURE_EVIDENCE=1 TEST_DATABASE_URL=postgresql://support_desk_test:...@127.0.0.1:55432/support_desk_test \
 *     flock /tmp/opencode/web-style-system/e2e.lock -c \
 *     'corepack pnpm exec playwright test e2e/evidence/capture-ticket-05.spec.ts'
 *
 * Every pending/error state fulfils the intercepted write with a simulated
 * failure, so no demo ticket, message or field is mutated by this capture.
 */
test.skip(
  process.env.CAPTURE_EVIDENCE !== "1",
  "Evidence capture is opt-in; set CAPTURE_EVIDENCE=1 to run it.",
);

const webOrigin = "http://127.0.0.1:3410";
const outputDir = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence",
  process.env.EVIDENCE_OUT ?? "ticket-05/after",
);
const stateDir = "/tmp/opencode/web-style-system/state-ticket-05";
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

/** Replay one real get-session response per role (Better Auth rate limits). */
const sessionCache = new Map<
  Role,
  { status: number; contentType: string; body: string }
>();

const labels = {
  en: {
    submit: "Submit ticket",
    subject: "Subject",
    description: "Description",
    confirmResolved: "Confirm resolved",
    cancel: "Cancel",
    status: "Status",
    inProgress: "In Progress",
    category: "Category",
    technical: "Technical issue",
    assignee: "Assignee",
    otherAgent: "许知远",
    insertReply: "Insert into reply",
    replaceDraft: "Replace draft",
    retryAnalysis: "Retry analysis",
    publicReply: "Public reply",
    internalNote: "Internal note",
    sendReply: "Send reply",
    confirmField: /^Confirm/,
  },
  "zh-CN": {
    submit: "提交工单",
    subject: "问题标题",
    description: "问题描述",
    confirmResolved: "确认已解决",
    cancel: "取消",
    status: "状态",
    inProgress: "进行中",
    category: "分类",
    technical: "技术故障",
    assignee: "负责人",
    otherAgent: "许知远",
    insertReply: "填入回复",
    replaceDraft: "替换草稿",
    retryAnalysis: "重新分析",
    publicReply: "公开回复",
    internalNote: "内部备注",
    sendReply: "发送回复",
    confirmField: /^确认/,
  },
} as const;

const failureBody = {
  success: false,
  error: { code: "INTERNAL_ERROR", message: "Simulated failure" },
  meta: { requestId: "ticket-05-capture" },
};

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
    data: "Playwright global setup demo fixtures (fictional); AI states are deterministic page.route mocks; every gated write is fulfilled with a simulated failure and never persisted",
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
  const markdown = `# Ticket 05 after-migration evidence (creation, detail, conversation, AI)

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

async function waitForDetail(page: Page) {
  await expect(page.locator(".ticket-detail-head h1")).toBeVisible({
    timeout: 30_000,
  });
}

async function selectOption(page: Page, label: string, optionLabel: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
}

function createGate() {
  let release: () => void = () => {};
  const wait = new Promise<void>((resolveWait) => {
    release = resolveWait;
  });
  return { wait, release: () => release() };
}

const now = "2026-11-03T08:30:00.000Z";
const suggestedReply =
  "Thanks for reporting this. We are investigating the filtered export failure and will update you once the fix is deployed.";
const mockAnalysis = {
  pending: {
    submissionId: "123e4567-e89b-42d3-a456-426614174099",
    status: "pending",
    createdAt: now,
    startedAt: null,
    finishedAt: null,
    basic: { status: "pending" },
    reply: { status: "not_started" },
  },
  processing: {
    submissionId: "123e4567-e89b-42d3-a456-426614174099",
    status: "processing",
    createdAt: now,
    startedAt: now,
    finishedAt: null,
    basic: { status: "processing" },
    reply: { status: "not_started" },
  },
  completed: {
    submissionId: "123e4567-e89b-42d3-a456-426614174099",
    status: "completed",
    createdAt: now,
    startedAt: now,
    finishedAt: now,
    basic: {
      status: "completed",
      category: "technical",
      priority: "high",
      summary: "The July billing export fails when a date filter is applied.",
      completedAt: now,
    },
    reply: { status: "ready", suggestedReply },
  },
  insufficient: {
    submissionId: "123e4567-e89b-42d3-a456-426614174099",
    status: "completed",
    createdAt: now,
    startedAt: now,
    finishedAt: now,
    basic: {
      status: "completed",
      category: "other",
      priority: "medium",
      summary: "Not enough approved knowledge covers this request.",
      completedAt: now,
    },
    reply: { status: "insufficient_knowledge" },
  },
  failed: {
    submissionId: "123e4567-e89b-42d3-a456-426614174099",
    status: "failed",
    createdAt: now,
    startedAt: now,
    finishedAt: now,
    basic: { status: "failed", failureReason: "provider_unavailable" },
    reply: { status: "not_started" },
  },
} as const;

/**
 * Rewrites only the detail GET for the given ticket. Messages, agents and
 * writes keep going to the live API.
 */
async function mockDetail(
  page: Page,
  ticketId: string,
  mutate: (payload: {
    data: {
      analysis: unknown;
      ticket: Record<string, unknown>;
    };
  }) => void,
) {
  const pattern = new RegExp(`/api/v1/tickets/${ticketId}(\\?|$)`);
  await page.route(pattern, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const payload = await response.json();
    mutate(payload);
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
}

test("capture ticket-05 creation, detail, conversation and AI evidence", async ({
  browser,
}) => {
  test.setTimeout(60 * 60_000);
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
  const openOnlyTicketId = demoTicketId("invitation-delivery");

  // ---------------------------------------------------------------------
  // Customer creation: empty form (baseline pairs) plus validation, pending,
  // failed submit and read-only.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "customer",
        locale,
        viewport,
      );
      await page.goto("/portal/tickets/new");
      await expect(page.locator("#ticket-subject")).toBeVisible({
        timeout: 30_000,
      });
      await capture(page, {
        slug: "portal-ticket-new",
        locale,
        role: "customer",
        state: "empty-form",
        note: "Ticket creation form with visible labels and guidance.",
      });

      const l = labels[locale];
      await page.getByRole("button", { name: l.submit }).click();
      await expect(page.locator("#ticket-subject-error")).toBeVisible();
      await capture(page, {
        slug: "portal-ticket-new-validation",
        locale,
        role: "customer",
        state: "validation-errors",
        note: "Both required fields fail client validation; localised field errors stay attached to the inputs.",
      });
      await context.close();
    }
  }

  for (const locale of locales) {
    for (const viewport of viewports) {
      const l = labels[locale];
      const { context, page } = await pageFor(
        browser,
        "customer",
        locale,
        viewport,
      );
      await page.goto("/portal/tickets/new");
      await expect(page.locator("#ticket-subject")).toBeVisible({
        timeout: 30_000,
      });
      const subject = `Ticket 05 capture ${locale}`;
      const description =
        "Pending and failed creation states keep every typed character.";
      await page.getByLabel(l.subject).fill(subject);
      await page.getByLabel(l.description).fill(description);
      const gate = createGate();
      await page.route("**/api/v1/tickets", async (route) => {
        if (route.request().method() !== "POST") {
          await route.continue();
          return;
        }
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      });
      await page.getByRole("button", { name: l.submit }).click();
      const submit = page.getByRole("button", { name: /Creating|正在创建/ });
      await expect(submit).toHaveAttribute("aria-busy", "true");
      await capture(page, {
        slug: "portal-ticket-new-pending",
        locale,
        role: "customer",
        state: "submit-pending",
        note: "Create POST held open: locked fieldset, aria-busy submit button and request spinner.",
      });
      gate.release();
      await expect(
        page.getByRole("alert").filter({ hasText: /still here|仍保留/ }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("#ticket-subject")).toHaveValue(subject);
      await expect(page.locator("#ticket-description")).toHaveValue(
        description,
      );
      await capture(page, {
        slug: "portal-ticket-new-failure",
        locale,
        role: "customer",
        state: "submit-failed-retained",
        note: "Create POST fails with 503: visible role=alert error and both field values retained.",
      });
      await context.close();
    }
  }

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
        .filter({ hasText: /read-only|只读/i })
        .first(),
    ).toBeVisible({ timeout: 30_000 });
    await capture(page, {
      slug: "portal-ticket-new-readonly",
      locale,
      role: "customer",
      state: "BUSINESS_READ_ONLY",
      note: "API /me mocked with businessWritesAllowed=false: read-only banner and disabled write path. No database change.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Customer detail open / closed and the closure dialog (default, pending,
  // error) on a resolved ticket.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const viewport of viewports) {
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
        await capture(page, { slug, locale, role: "customer", state, note });
        await context.close();
      }
    }
  }

  for (const locale of locales) {
    const l = labels[locale];
    for (const viewport of viewports) {
      const { context, page } = await pageFor(
        browser,
        "customer",
        locale,
        viewport,
      );
      await page.goto(`/portal/tickets/${resolvedTicketId}`);
      await waitForDetail(page);
      await page
        .getByRole("button", { name: l.confirmResolved, exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await capture(page, {
        slug: "portal-ticket-detail-close-dialog",
        locale,
        role: "customer",
        state: "dialog",
        note: "Dialog primitive confirmation on a resolved ticket; backdrop and two-button action pair.",
      });

      const gate = createGate();
      await page.route("**/api/v1/tickets/*/close", async (route) => {
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      });
      await dialog
        .getByRole("button", { name: l.confirmResolved, exact: true })
        .click();
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      await expect(
        dialog.getByRole("button", { name: /Closing|正在关闭/ }),
      ).toHaveAttribute("aria-busy", "true");
      await capture(page, {
        slug: "portal-ticket-detail-close-dialog-pending",
        locale,
        role: "customer",
        state: "dialog-pending",
        note: "Close request pending: Escape is ignored, both actions are disabled and the confirm button shows a spinner.",
      });
      gate.release();
      await expect(dialog.getByRole("alert")).toBeVisible({
        timeout: 15_000,
      });
      await capture(page, {
        slug: "portal-ticket-detail-close-dialog-error",
        locale,
        role: "customer",
        state: "dialog-error",
        note: "Close request failed: dialog stays open with a visible role=alert error and re-enabled actions.",
      });
      await page.unroute("**/api/v1/tickets/*/close");
      await dialog.getByRole("button", { name: l.cancel }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await context.close();
    }
  }

  // ---------------------------------------------------------------------
  // Desk detail open (Agent + Admin) and closed (Agent) baseline pairs.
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
      "Agent view of a closed ticket: read-only composer, no tablist, readonly properties.",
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
        await capture(page, { slug, locale, role, state, note });
        await context.close();
      }
    }
  }

  // ---------------------------------------------------------------------
  // Detail initial-load error and retry (baseline pair).
  // ---------------------------------------------------------------------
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
      await route.fulfill({ status: 503, json: failureBody });
    });
    await page.goto(`/desk/tickets/${openTicketId}`);
    await expect(
      page.getByRole("heading", { name: /无法加载|暂时不可用|Temporarily/i }),
    ).toBeVisible({ timeout: 30_000 });
    await capture(page, {
      slug: "desk-ticket-detail-error",
      locale: "zh-CN",
      role: "admin",
      state: "error",
      note: "Initial detail API 503 via page.route; feature error view with retry action.",
    });
    await page.getByRole("button", { name: /Try again|重试/ }).click();
    await waitForDetail(page);
    await capture(page, {
      slug: "desk-ticket-detail-retried",
      locale: "zh-CN",
      role: "admin",
      state: "recovered",
      note: "Detail recovered after retry.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Public Reply / Internal Note drafts on both tabs (baseline pairs).
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const l = labels[locale];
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
    await page.getByRole("tab", { name: l.internalNote }).click();
    await page
      .locator("#ticket-internal-note")
      .fill("Internal-only draft kept independently.");
    await capture(page, {
      slug: "desk-ticket-detail-note-draft",
      locale,
      role: "admin",
      state: "unsent-internal-draft",
      note: "Internal Note tab selected with an unsent internal draft; Public Reply panel stays mounted with its own draft.",
    });
    await page.getByRole("tab", { name: l.publicReply }).click();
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

  // ---------------------------------------------------------------------
  // AI draft replacement dialog: default, cancel keeps draft, confirm
  // replaces only the Public Reply draft.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const l = labels[locale];
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    const reply = page.locator("#ticket-public-reply");
    const existingDraft = "Existing draft to be replaced.";
    await reply.fill(existingDraft);
    const insert = page.getByRole("button", { name: l.insertReply });
    await expect(insert).toBeVisible({ timeout: 30_000 });
    const seededSuggestion = (
      await page
        .locator(".ticket-analysis-reply .ticket-analysis-generated")
        .first()
        .textContent()
    )?.trim();
    if (!seededSuggestion) {
      throw new Error("The seeded AI suggestion is missing.");
    }
    await insert.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await capture(page, {
      slug: "desk-ticket-detail-ai-replace-dialog",
      locale,
      role: "admin",
      state: "dialog",
      note: "AI suggestion insert with an existing Public Reply draft opens the replacement confirmation.",
    });
    const replaceDialog = page.getByRole("dialog");
    await replaceDialog.getByRole("button", { name: l.cancel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(reply).toHaveValue(existingDraft);
    await capture(page, {
      slug: "desk-ticket-detail-ai-replace-cancel",
      locale,
      role: "admin",
      state: "dialog-cancelled",
      note: "Cancelling the replacement keeps the existing Public Reply draft unchanged.",
    });
    await insert.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: l.replaceDraft })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(reply).toHaveValue(seededSuggestion);
    await capture(page, {
      slug: "desk-ticket-detail-ai-replace-confirm",
      locale,
      role: "admin",
      state: "dialog-confirmed",
      note: "Confirming replaces only the Public Reply draft with the AI suggestion.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // AI panel states: pending, processing, insufficient knowledge, failed,
  // manual retry pending and retry error. Deterministic mocked detail reads.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const [state, analysis, note] of [
      [
        "pending",
        mockAnalysis.pending,
        "AI panel waiting for the Worker: pending copy and shimmering skeleton.",
      ],
      [
        "processing",
        mockAnalysis.processing,
        "AI panel processing: spinner, ordered steps and processing copy.",
      ],
      [
        "insufficient",
        mockAnalysis.insufficient,
        "AI panel insufficient knowledge: basic results kept, reply blocked with guidance.",
      ],
      [
        "failed",
        mockAnalysis.failed,
        "AI whole-job failure: error box, failure reason, retry action and footnotes.",
      ],
    ] as const) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewports[0],
      );
      await mockDetail(page, openTicketId, (payload) => {
        payload.data.analysis = analysis;
      });
      await page.goto(`/desk/tickets/${openTicketId}`);
      await waitForDetail(page);
      await expect(page.locator(".ticket-analysis-card")).toBeVisible();
      await capture(page, {
        slug: `desk-ticket-detail-ai-${state}`,
        locale,
        role: "admin",
        state: `ai-${state}`,
        note,
      });
      await context.close();
    }
  }

  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await mockDetail(page, openTicketId, (payload) => {
      payload.data.analysis = mockAnalysis.failed;
    });
    const gate = createGate();
    await page.route(
      `**/api/v1/tickets/${openTicketId}/analysis-submissions`,
      async (route) => {
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      },
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    const retry = page.getByTestId("retry-analysis");
    await expect(retry).toBeVisible({ timeout: 30_000 });
    await retry.click();
    await expect(retry).toBeDisabled();
    await capture(page, {
      slug: "desk-ticket-detail-ai-retry-pending",
      locale,
      role: "admin",
      state: "ai-retry-pending",
      note: "Manual analysis retry held open: disabled action with its own spinner.",
    });
    gate.release();
    await expect(
      page.getByRole("alert").filter({ hasText: /retry|重试|submit|提交/i }),
    ).toBeVisible({ timeout: 15_000 });
    await capture(page, {
      slug: "desk-ticket-detail-ai-retry-error",
      locale,
      role: "admin",
      state: "ai-retry-error",
      note: "Manual analysis retry fails: retry error remains visible next to the failed panel.",
    });
    await page.unroute(
      `**/api/v1/tickets/${openTicketId}/analysis-submissions`,
    );
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Field state variants: manually confirmed and differs-from-AI ("manual").
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    for (const [slug, mutate, note] of [
      [
        "desk-ticket-detail-field-confirmed",
        (payload: {
          data: { analysis: unknown; ticket: Record<string, unknown> };
        }) => {
          payload.data.analysis = mockAnalysis.completed;
          payload.data.ticket.category = "technical";
          payload.data.ticket.priority = "high";
          payload.data.ticket.categoryManuallyConfirmed = true;
          payload.data.ticket.priorityManuallyConfirmed = true;
        },
        "Category and Priority manually confirmed: AI can no longer overwrite them.",
      ],
      [
        "desk-ticket-detail-field-manual",
        (payload: {
          data: { analysis: unknown; ticket: Record<string, unknown> };
        }) => {
          payload.data.analysis = mockAnalysis.completed;
          payload.data.ticket.category = "usage";
          payload.data.ticket.priority = "medium";
          payload.data.ticket.categoryManuallyConfirmed = false;
          payload.data.ticket.priorityManuallyConfirmed = false;
        },
        "Fields differ from the AI suggestion: manual state with explicit confirmation actions.",
      ],
    ] as const) {
      const { context, page } = await pageFor(
        browser,
        "admin",
        locale,
        viewports[0],
      );
      await mockDetail(page, openTicketId, mutate);
      await page.goto(`/desk/tickets/${openTicketId}`);
      await waitForDetail(page);
      await expect(page.locator(".ticket-field-state").first()).toBeVisible();
      await capture(page, {
        slug,
        locale,
        role: "admin",
        state: slug.endsWith("confirmed") ? "field-confirmed" : "field-manual",
        note,
      });
      await context.close();
    }
  }

  // ---------------------------------------------------------------------
  // Field / status / assignment pending + error (gated writes always fail so
  // the demo data stays untouched).
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const l = labels[locale];
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    await selectOption(page, l.category, l.technical);
    const gate = createGate();
    await page.route(
      `**/api/v1/tickets/${openTicketId}/fields`,
      async (route) => {
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      },
    );
    await page
      .locator(".ticket-properties")
      .getByRole("button", { name: l.confirmField })
      .first()
      .click();
    await expect(page.locator(".ticket-field-confirm").first()).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await capture(page, {
      slug: "desk-ticket-detail-field-pending",
      locale,
      role: "admin",
      state: "field-pending",
      note: "Category save pending: select disabled, field state spinner and saving label; the draft selection stays visible.",
    });
    gate.release();
    await expect(page.locator(".ticket-field-error").first()).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-ticket-detail-field-error",
      locale,
      role: "admin",
      state: "field-error",
      note: "Category save fails: visible role=alert field error and the pending selection survives for retry.",
    });
    await page.unroute(`**/api/v1/tickets/${openTicketId}/fields`);
    await context.close();
  }

  for (const locale of locales) {
    const l = labels[locale];
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openOnlyTicketId}`);
    await waitForDetail(page);
    const gate = createGate();
    await page.route(
      `**/api/v1/tickets/${openOnlyTicketId}/status`,
      async (route) => {
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      },
    );
    await selectOption(page, l.status, l.inProgress);
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /Saving status|正在保存状态/ }),
    ).toBeVisible();
    await capture(page, {
      slug: "desk-ticket-detail-status-pending",
      locale,
      role: "admin",
      state: "status-pending",
      note: "Direct status write pending: disabled select and status hint spinner.",
    });
    gate.release();
    await expect(page.locator(".ticket-field-error").first()).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-ticket-detail-status-error",
      locale,
      role: "admin",
      state: "status-error",
      note: "Direct status write fails: visible role=alert error under the status control.",
    });
    await page.unroute(`**/api/v1/tickets/${openOnlyTicketId}/status`);
    await context.close();
  }

  for (const locale of locales) {
    const l = labels[locale];
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    const gate = createGate();
    await page.route(
      `**/api/v1/tickets/${openTicketId}/assignee`,
      async (route) => {
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      },
    );
    await selectOption(page, l.assignee, l.otherAgent);
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /Saving assignment|正在保存分配/ }),
    ).toBeVisible();
    await capture(page, {
      slug: "desk-ticket-detail-assignment-pending",
      locale,
      role: "admin",
      state: "assignment-pending",
      note: "Assignees are being saved: disabled select and assignment hint spinner.",
    });
    gate.release();
    await expect(page.locator(".ticket-field-error").first()).toBeVisible({
      timeout: 15_000,
    });
    await capture(page, {
      slug: "desk-ticket-detail-assignment-error",
      locale,
      role: "admin",
      state: "assignment-error",
      note: "Assignee save fails: visible role=alert error and the previous assignee restored.",
    });
    await page.unroute(`**/api/v1/tickets/${openTicketId}/assignee`);
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Composer send pending (request spinner) with an unsent draft retained.
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const l = labels[locale];
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    const draft = "Draft captured while the reply is being sent.";
    await page.locator("#ticket-public-reply").fill(draft);
    const gate = createGate();
    await page.route(
      `**/api/v1/tickets/${openTicketId}/messages`,
      async (route) => {
        if (route.request().method() !== "POST") {
          await route.continue();
          return;
        }
        await gate.wait;
        await route.fulfill({ status: 503, json: failureBody });
      },
    );
    await page.getByRole("button", { name: l.sendReply, exact: true }).click();
    await expect(
      page.getByRole("button", { name: /Sending|正在发送/, exact: true }),
    ).toHaveAttribute("aria-busy", "true");
    await capture(page, {
      slug: "desk-ticket-detail-send-pending",
      locale,
      role: "admin",
      state: "send-pending",
      note: "Public reply POST pending: spinner and disabled send controls; the draft is untouched.",
    });
    gate.release();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: /reply|回复/i })
        .first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#ticket-public-reply")).toHaveValue(draft);
    await page.unroute(`**/api/v1/tickets/${openTicketId}/messages`);
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Responsive detail breakpoints (inclusive max-width rules).
  // ---------------------------------------------------------------------
  for (const [slug, width] of [
    ["desk-ticket-detail-breakpoint-1240", 1241],
    ["desk-ticket-detail-breakpoint-1240", 1240],
    ["desk-ticket-detail-breakpoint-1120", 1121],
    ["desk-ticket-detail-breakpoint-1120", 1120],
    ["desk-ticket-detail-breakpoint-1024", 1025],
    ["desk-ticket-detail-breakpoint-1024", 1024],
    ["desk-ticket-detail-breakpoint-1024", 1023],
    ["desk-ticket-detail-breakpoint-820", 821],
    ["desk-ticket-detail-breakpoint-820", 820],
    ["desk-ticket-detail-breakpoint-820", 819],
    ["desk-ticket-detail-breakpoint-620", 621],
    ["desk-ticket-detail-breakpoint-620", 620],
    ["desk-ticket-detail-breakpoint-620", 619],
  ] as const) {
    const viewport = { width, height: 1000 };
    const { context, page } = await pageFor(
      browser,
      "admin",
      "zh-CN",
      viewport,
    );
    await page.goto(`/desk/tickets/${openTicketId}`);
    await waitForDetail(page);
    await capture(page, {
      slug,
      locale: "zh-CN",
      role: "admin",
      state: `breakpoint-${width}px`,
      note: "Support detail layout probe around an inclusive max-width breakpoint.",
    });
    await context.close();
  }

  writeManifests();
});
