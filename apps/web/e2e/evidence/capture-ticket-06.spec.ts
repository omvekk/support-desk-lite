import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { demoKnowledgeArticleId } from "../demo-fixtures";

/**
 * Ticket 06 after-migration evidence for the knowledge surface.
 *
 * Normal `pnpm test:e2e` runs skip this file; it only runs with
 * CAPTURE_EVIDENCE=1. Files mirror the Ticket 01 before names so every
 * same-named pair can be compared with the repository's png-diff helper:
 *
 *   CAPTURE_EVIDENCE=1 TEST_DATABASE_URL=... \
 *     flock /tmp/opencode/web-style-system/e2e.lock -c \
 *     'corepack pnpm exec playwright test e2e/evidence/capture-ticket-06.spec.ts'
 *
 * The production build must have inlined NEXT_PUBLIC_API_URL=http://127.0.0.1:4410.
 */
test.skip(
  process.env.CAPTURE_EVIDENCE !== "1",
  "Evidence capture is opt-in; set CAPTURE_EVIDENCE=1 to run it.",
);

const webOrigin = "http://127.0.0.1:3410";
const apiOrigin = "http://127.0.0.1:4410";
const outputDir = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence",
  process.env.EVIDENCE_OUT ?? "ticket-06/after",
);
const stateDir = "/tmp/opencode/web-style-system/state";
const MANIFEST_JSON = "manifest.json";
const MANIFEST_MD = "manifest.md";

const locales = ["zh-CN", "en"] as const;
const viewports = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
] as const;

type Locale = (typeof locales)[number];
type Role = "agent" | "admin";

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
  agent: { email: "chen.mu@supportdesk.example", password: "support-demo" },
  admin: { email: "su.rui@supportdesk.example", password: "support-demo" },
} as const;

const storageStates: Partial<Record<Role, string>> = {};

/** Replay one real session response per role; Better Auth rate-limits /get-session. */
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
  await expect(page.locator(".login-form")).toBeVisible();
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/, { timeout: 30_000 });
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
  const markdown = `# Ticket 06 after-migration evidence (knowledge surface)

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

test("capture ticket 06 knowledge after evidence", async ({ browser }) => {
  test.setTimeout(40 * 60_000);
  ensureOutputDir();
  mkdirSync(stateDir, { recursive: true });

  const articleId = demoKnowledgeArticleId("csv-utf8-export");
  const archivedArticleId = demoKnowledgeArticleId("legacy-report-migration");

  // One login per role; Better Auth allows three sign-ins per IP per 10s.
  await signInOnce(browser, "agent");
  await new Promise((resolveSleep) => setTimeout(resolveSleep, 10_100));
  await signInOnce(browser, "admin");

  // ---------------------------------------------------------------------
  // Knowledge list: Admin and Agent, zh-CN/en, wide/narrow.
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
      await expect(page.locator("#knowledge-articles-reset")).toBeDisabled();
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
      await expect(page.locator("[id^=knowledge-articles-state-]")).toHaveCount(
        0,
      );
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

  // List transient views (Admin, zh-CN, wide): loading, error, retry, no-match.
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

  // Publication filter: Draft, Archived, Reset enabled.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto("/desk/knowledge/articles");
    await waitForKnowledgeList(page);
    const stateGroup = page.getByRole("group", {
      name: /Publication state|发布状态/,
    });
    await stateGroup.getByRole("button", { name: /Draft|草稿/ }).click();
    await expect(page.locator("#knowledge-articles-reset")).toBeEnabled();
    await capture(page, {
      slug: "knowledge-articles-draft-filter",
      locale,
      role: "admin",
      state: "draft-selected",
      note: "Draft publication state selected; Reset enabled; draft article rows shown.",
    });
    await stateGroup.getByRole("button", { name: /Archived|已归档/ }).click();
    await expect(
      stateGroup.getByRole("button", { name: /Archived|已归档/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#knowledge-articles-reset")).toBeEnabled();
    await capture(page, {
      slug: "knowledge-articles-archived-filter",
      locale,
      role: "admin",
      state: "archived-selected",
      note: "Archived publication state selected; the archived demo article row is shown and Reset stays enabled.",
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Article read (published) for Admin and Agent.
  // ---------------------------------------------------------------------
  for (const [role, state, note] of [
    [
      "admin",
      "published-admin",
      "Admin article read view with Edit action and index status.",
    ],
    [
      "agent",
      "published-agent",
      "Agent article read view without edit/publish actions.",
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
        await page.goto(`/desk/knowledge/articles/${articleId}`);
        await waitForArticle(page);
        await capture(page, {
          slug: "knowledge-article",
          locale,
          role,
          state,
          note,
        });
        await context.close();
      }
    }
  }

  // Long breadcrumb layout probe with a 120-char title in the detail response.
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

  // ---------------------------------------------------------------------
  // Category management (Admin) and Agent forbidden view.
  // ---------------------------------------------------------------------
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

  // ---------------------------------------------------------------------
  // Editor: new and edit, zh-CN/en, wide/narrow.
  // ---------------------------------------------------------------------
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

  // Edit / Preview with unsaved input (shared Tabs migration).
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
    const previewPanel = page.getByRole("tabpanel", {
      name: /Preview|预览/,
    });
    await expect(previewPanel).toBeVisible();
    await expect(previewPanel).toContainText(
      "Unsaved baseline preview paragraph.",
    );
    await capture(page, {
      slug: "knowledge-article-edit-preview",
      locale,
      role: "admin",
      state: "unsaved-preview",
      note: "Preview tab renders the same unsaved content locally without saving or publishing.",
    });
    await context.close();
  }

  // Save feedback: deterministic success and conflict responses, no writes.
  for (const [locale, outcome] of [
    ["zh-CN", "success"],
    ["en", "success"],
    ["zh-CN", "conflict"],
    ["en", "conflict"],
  ] as const) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/knowledge/articles/${articleId}/edit`);
    await waitForEditor(page);
    const marker = `Saved probe ${outcome} ${Date.now()}`;
    await page
      .locator("#kb-body")
      .fill(`${await page.locator("#kb-body").inputValue()}\n\n${marker}`);

    if (outcome === "success") {
      await page.route(
        `**/api/v1/knowledge/articles/${articleId}/draft`,
        async (route) => {
          if (route.request().method() !== "PATCH") {
            await route.continue();
            return;
          }
          const payload = route.request().postDataJSON() as {
            title: string;
            body: string;
            categoryId: string;
            visibility: "public" | "internal";
            expectedEditVersion: number;
          };
          const detail = await page.request.get(
            `${apiOrigin}/api/v1/knowledge/articles/${articleId}?presentation=management`,
          );
          const body = (await detail.json()) as {
            data: { draft: Record<string, unknown>; editVersion: number };
          };
          body.data.draft = {
            title: payload.title,
            body: payload.body,
            categoryId: payload.categoryId,
            visibility: payload.visibility,
          };
          body.data.editVersion = body.data.editVersion + 1;
          await route.fulfill({ json: body });
        },
      );
      await page.getByRole("button", { name: /Save draft|保存草稿/ }).click();
      await expect(
        page.getByText(locale === "zh-CN" ? "已保存" : "All changes saved", {
          exact: true,
        }),
      ).toBeVisible({ timeout: 15_000 });
      await capture(page, {
        slug: "knowledge-article-edit-save-success",
        locale,
        role: "admin",
        state: "save-success",
        note: "PATCH /draft fulfilled locally with the request payload and an incremented editVersion; saved-state feedback without writing demo data.",
      });
    } else {
      await page.route(
        `**/api/v1/knowledge/articles/${articleId}/draft`,
        async (route) => {
          if (route.request().method() !== "PATCH") {
            await route.continue();
            return;
          }
          await route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error: {
                code: "CONFLICT",
                message: "Simulated concurrent save",
              },
              meta: { requestId: "capture-ticket-06-conflict" },
            }),
          });
        },
      );
      await page.getByRole("button", { name: /Save draft|保存草稿/ }).click();
      await expect(
        page.getByText(/Someone else saved this article|文章已在别处更新/),
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("#kb-body")).toHaveValue(
        new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      );
      await capture(page, {
        slug: "knowledge-article-edit-save-conflict",
        locale,
        role: "admin",
        state: "save-conflict",
        note: "409 CONFLICT via page.route; conflict feedback shown and the unsaved editor value retained.",
      });
    }
    await context.close();
  }

  // Archived article is the knowledge read-only state.
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[0],
    );
    await page.goto(`/desk/knowledge/articles/${archivedArticleId}/edit`);
    await waitForEditor(page);
    await expect(page.locator("#kb-title")).toBeDisabled();
    await expect(page.locator("#kb-body")).toBeDisabled();
    await capture(page, {
      slug: "knowledge-article-edit-archived",
      locale,
      role: "admin",
      state: "archived-read-only",
      note: "Archived article: disabled title/body/category/visibility, archive banner, restore-only action.",
    });
    await context.close();
  }

  // Editor column breakpoint ±1px (zh-CN, height 1000).
  for (const width of [921, 920]) {
    const { context, page } = await pageFor(browser, "admin", "zh-CN", {
      width,
      height: 1000,
    });
    await page.goto(`/desk/knowledge/articles/${articleId}/edit`);
    await waitForEditor(page);
    await capture(page, {
      slug: "knowledge-editor-breakpoint",
      locale: "zh-CN",
      role: "admin",
      state: `editor-columns-${width}px`,
      note: "Knowledge editor switches from two columns to one column at 920px.",
      viewport: { width, height: 1000 },
    });
    await context.close();
  }

  // ---------------------------------------------------------------------
  // Shared shell drawer smoke check (same name as the Ticket 01 baseline).
  // ---------------------------------------------------------------------
  for (const locale of locales) {
    const { context, page } = await pageFor(
      browser,
      "admin",
      locale,
      viewports[1],
    );
    await page.goto("/desk/overview");
    await expect(page.locator(".support-overview-main")).toBeVisible({
      timeout: 30_000,
    });
    await page.locator(".desk-menu-button").click();
    await expect(page.locator(".desk-sidebar.is-open")).toBeVisible();
    await capture(page, {
      slug: "desk-drawer-open",
      locale,
      role: "admin",
      state: "drawer-open",
      note: "Narrow workspace drawer smoke check: menu button opens the shared Desk sidebar and scrim.",
    });
    await context.close();
  }

  writeManifests();
});
