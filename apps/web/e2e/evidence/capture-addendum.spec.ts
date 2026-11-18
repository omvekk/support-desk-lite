import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { resolveEvidenceOut } from "./output-dir";

/**
 * Captures the final-review addendum scenarios from ONE revision of the app.
 *
 * The verifier runs it twice, against the frozen baseline build and against the
 * current build, and compares the same-named files with
 * `scripts/png-diff.mjs`. Normal `test:e2e` runs skip this file; it needs an
 * already running app and API, so it uses the dedicated config:
 *
 *   CAPTURE_EVIDENCE=1 EVIDENCE_OUT=final-addendum/rerun-<timestamp>/before \
 *     ADDENDUM_ORIGIN=http://localhost:3401 \
 *     corepack pnpm exec playwright test \
 *       --config e2e/evidence/addendum.config.ts
 *
 * EVIDENCE_OUT is mandatory and must name a NEW directory each run: the
 * committed `final-addendum/before` and `final-addendum/after` batches are
 * archival and rejected, and the leaf is created exclusively so pre-existing
 * file symlinks cannot redirect later writes into the archives.
 *
 * See `evidence/final-addendum/README.md` for the full two-revision recipe.
 */
test.skip(
  process.env.CAPTURE_EVIDENCE !== "1",
  "Addendum capture is opt-in; set CAPTURE_EVIDENCE=1 to run it.",
);

const origin = process.env.ADDENDUM_ORIGIN ?? "http://localhost:3401";
const cookieDomain = new URL(origin).hostname;
const admin = { email: "su.rui@supportdesk.example", password: "support-demo" };
const localeCookie = "support-desk-locale";

type Measurement = {
  background: string;
  border: string;
  color: string;
  cursor: string;
};

test("capture final-review addendum evidence", async ({ browser }) => {
  test.setTimeout(120_000);
  // Resolve and create the batch directory inside the test: Playwright loads
  // this module once for discovery and again in the worker, so a top-level
  // exclusive create would make the second load fail with "already exists".
  // `fresh: true` keeps the archive/file-symlink protection.
  const outputDir = resolveEvidenceOut(undefined, { fresh: true });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: "zh-CN",
    reducedMotion: "reduce",
  });
  await context.addCookies([
    { name: localeCookie, value: "zh-CN", domain: cookieDomain, path: "/" },
  ]);
  const page = await context.newPage();
  const read = (locator: ReturnType<typeof page.locator>) =>
    locator.evaluate((element): Measurement => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        border: style.borderColor,
        color: style.color,
        cursor: style.cursor,
      };
    });

  const measurements: {
    origin: string;
    login?: Record<string, Measurement>;
    knowledge?: Record<string, Measurement>;
  } = { origin };

  await page.goto(`${origin}/login`, { waitUntil: "domcontentloaded" });
  const email = page.locator("input[type=email]");
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (await email.count()) break;
    const retry = page.getByRole("button", { name: /Try again|重试/ });
    if (await retry.count()) await retry.first().click();
    await page.waitForTimeout(500);
  }
  await expect(email).toBeVisible({ timeout: 30_000 });
  await page.emulateMedia({ colorScheme: "light" });

  const selectedDemo = page
    .locator('.login-demo-account[aria-pressed="true"]')
    .first();
  measurements.login = { selectedIdle: await read(selectedDemo) };
  await selectedDemo.hover();
  await page.waitForTimeout(300);
  measurements.login.selectedHover = await read(selectedDemo);
  measurements.login.submit = await read(page.locator('button[type="submit"]'));
  measurements.login.passwordToggle = await read(
    page
      .locator('button[aria-label*="密码"], button[aria-label*="password"]')
      .first(),
  );
  await page.mouse.move(5, 5);
  await page.waitForTimeout(200);
  await page.screenshot({
    path: `${outputDir}/login__zh-CN__1440x1000__guest.png`,
  });

  for (const width of [619, 620, 621]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(250);
    await page.screenshot({
      path: `${outputDir}/login-breakpoint__zh-CN__${width}x1000__guest.png`,
    });
  }

  await page.setViewportSize({ width: 620, height: 1000 });
  await context.clearCookies();
  await context.addCookies([
    { name: localeCookie, value: "en", domain: cookieDomain, path: "/" },
  ]);
  await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `${outputDir}/login-breakpoint__en__620x1000__guest.png`,
  });

  await context.clearCookies();
  await context.addCookies([
    { name: localeCookie, value: "zh-CN", domain: cookieDomain, path: "/" },
  ]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
  await page.locator("#email").fill(admin.email);
  await page.locator("#password").fill(admin.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/desk/overview", { timeout: 60_000 });

  await page.goto(`${origin}/desk/knowledge/articles`, {
    waitUntil: "networkidle",
  });
  const search = page.locator("#knowledge-articles-search");
  measurements.knowledge = { light: await read(search) };
  await page.screenshot({
    path: `${outputDir}/desk-knowledge-search-light__zh-CN__1440x1000__admin.png`,
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(300);
  measurements.knowledge.dark = await read(search);
  await page.screenshot({
    path: `${outputDir}/desk-knowledge-search-dark__zh-CN__1440x1000__admin.png`,
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForTimeout(300);

  await page.goto(`${origin}/desk/tickets`, { waitUntil: "networkidle" });
  // Pin the detail fixture instead of "the first row": the addendum compares
  // two builds over the same seeded ticket. The displayed ticket number depends
  // on the database sequence, so a fresh seed is identified by its stable
  // subject (the `recovery-email` fixture). ADDENDUM_TICKET_ID overrides this
  // for another dataset.
  const ticketId = process.env.ADDENDUM_TICKET_ID;
  if (ticketId) {
    await page.goto(`${origin}/desk/tickets/${ticketId}`, {
      waitUntil: "networkidle",
    });
  } else {
    const fixtureSubject =
      process.env.ADDENDUM_TICKET_SUBJECT ?? "旧邮箱无法收到登录验证码";
    const fixtureRow = page
      .locator('a[href^="/desk/tickets/"]')
      .filter({ hasText: fixtureSubject })
      .first();
    await expect(fixtureRow).toBeVisible({ timeout: 15_000 });
    await fixtureRow.click();
  }
  await page.waitForURL(/\/desk\/tickets\/[^/]+$/);
  await page.waitForLoadState("networkidle");
  for (const width of [1025, 1024, 1023, 821, 820, 819, 621, 620, 619]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(250);
    await page.screenshot({
      path: `${outputDir}/desk-ticket-detail-breakpoint__zh-CN__${width}x1000__admin.png`,
    });
  }

  // Logout pending last: it ends the session when the delayed request settles.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}/desk/overview`, { waitUntil: "networkidle" });
  await page.route("**/sign-out**", async (route) => {
    try {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    } catch {
      // The page may navigate away before the delayed request resumes.
    }
  });
  await page
    .getByRole("button", { name: /退出|Sign out/ })
    .first()
    .click();
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `${outputDir}/desk-logout-pending__zh-CN__1440x1000__admin.png`,
  });

  writeFileSync(
    `${outputDir}/measurements.json`,
    `${JSON.stringify(measurements, null, 2)}\n`,
  );
  await context.close();
});
