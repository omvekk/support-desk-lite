import { expect, type Page, test } from "@playwright/test";
import { authFixture } from "./auth-fixture";

function watchHydrationErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /hydration|text content does not match/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    if (/hydration|text content does not match/i.test(error.message)) {
      errors.push(error.message);
    }
  });
  return errors;
}

test("renders the Accept-Language locale in the production response", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "zh-CN" });
  const page = await context.newPage();
  const hydrationErrors = watchHydrationErrors(page);

  const response = await page.goto("/login");
  expect(response?.status()).toBe(200);
  const html = await response?.text();
  expect(html).toContain('<html lang="zh-CN"');
  expect(html).toContain("把每一次求助");
  await expect(page).toHaveTitle("登录 · Support Desk Lite");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator(".login-hero h1")).toContainText("可追踪的进展");
  expect(hydrationErrors).toEqual([]);
  await context.close();
});

test("a saved preference takes precedence over Accept-Language", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "zh-CN" });
  const page = await context.newPage();
  await context.addCookies([
    {
      name: "support-desk-locale",
      value: "en",
      url: "http://127.0.0.1:3410",
    },
  ]);

  await page.goto("/login");

  await expect(page).toHaveTitle("Sign in · Support Desk Lite");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".login-hero h1")).toContainText(
    "trackable progress",
  );
  await context.close();
});

test("an invalid cookie falls back through Accept-Language and English default", async ({
  browser,
}) => {
  const cases = [
    {
      expectedHeading: "可追踪的进展",
      expectedLocale: "zh-CN",
      locale: "zh-TW",
    },
    {
      expectedHeading: "trackable progress",
      expectedLocale: "en",
      locale: "fr-CA",
    },
  ] as const;

  for (const scenario of cases) {
    const context = await browser.newContext({
      locale: scenario.locale,
    });
    const page = await context.newPage();
    await context.addCookies([
      {
        name: "support-desk-locale",
        value: "fr",
        url: "http://127.0.0.1:3410",
      },
    ]);

    const response = await page.goto("/login");
    expect(response?.status()).toBe(200);
    expect(await response?.text()).toContain(
      `<html lang="${scenario.expectedLocale}"`,
    );
    await expect(page.locator("html")).toHaveAttribute(
      "lang",
      scenario.expectedLocale,
    );
    await expect(page.locator(".login-hero h1")).toContainText(
      scenario.expectedHeading,
    );
    await context.close();
  }
});

test("sequential requests with different locales do not share cached language", async ({
  browser,
}) => {
  const chineseContext = await browser.newContext({ locale: "zh-CN" });
  const chinesePage = await chineseContext.newPage();
  const chineseResponse = await chinesePage.goto("/login");
  expect(await chineseResponse?.text()).toContain('<html lang="zh-CN"');
  await expect(chinesePage.locator("html")).toHaveAttribute("lang", "zh-CN");

  const englishContext = await browser.newContext({ locale: "en-US" });
  const englishPage = await englishContext.newPage();
  const englishResponse = await englishPage.goto("/login");
  expect(await englishResponse?.text()).toContain('<html lang="en"');
  await expect(englishPage.locator("html")).toHaveAttribute("lang", "en");
  await expect(englishPage.locator(".login-hero h1")).toContainText(
    "trackable progress",
  );
  await chineseContext.close();
  await englishContext.close();
});

test("switching language keeps the URL and entered login values", async ({
  page,
}) => {
  await page.goto("/login");
  const email = page.locator("#email");
  const password = page.locator("#password");
  await email.fill("draft@example.test");
  await password.fill("unsubmitted-password");
  const originalUrl = page.url();

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();

  await expect(page).toHaveURL(originalUrl);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: "进入 Support Desk Lite" }),
  ).toBeVisible();
  await expect(email).toHaveValue("draft@example.test");
  await expect(password).toHaveValue("unsubmitted-password");
  await expect(page.getByRole("button", { name: "简体中文" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "切换到英文" }),
  ).toHaveAttribute("aria-pressed", "false");
  expect(
    (await page.context().cookies()).find(
      (cookie) => cookie.name === "support-desk-locale",
    )?.value,
  ).toBe("zh-CN");
});

test("signs in, resolves the API current user, and signs out", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#email").fill(authFixture.email);
  await page.locator("#password").fill(authFixture.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/desk\/tickets$/);
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("shows only public demo identities and switches into each role workspace", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");
  const accounts = page.getByRole("region", { name: "Demo accounts" });
  await expect(accounts.getByRole("button")).toHaveCount(4);
  await expect(
    page.getByText("isolation.customer@northwind.example"),
  ).toHaveCount(0);

  await accounts.getByRole("button", { name: /林知夏/ }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await expect(page.getByRole("heading", { name: "My tickets" })).toBeVisible();
  await expect(page.getByText("林知夏", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: "我的工单" })).toBeVisible();
  await page.goto("/login");
  await page
    .getByRole("region", { name: "演示账号" })
    .getByRole("button", { name: /陈牧/ })
    .click();
  await expect(page).toHaveURL(/\/desk\/tickets$/);
  await expect(page.getByRole("heading", { name: "工单" })).toBeVisible();
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await expect(
    page.getByText("Agent · Only tickets assigned to you"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.locator("#desk-sidebar")).toHaveClass(/is-open/);
});

test("keeps two independent local draft states when the locale refreshes", async ({
  page,
}) => {
  await page.goto("/e2e-fixtures/locale-drafts");
  const publicDraft = page.getByTestId("public-reply-draft");
  const internalDraft = page.getByTestId("internal-note-draft");
  await publicDraft.fill("Public reply in progress");
  await internalDraft.fill("Internal note in progress");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();

  await expect(
    page.getByRole("heading", { name: "语言切换草稿验证" }),
  ).toBeVisible();
  await expect(publicDraft).toHaveValue("Public reply in progress");
  await expect(internalDraft).toHaveValue("Internal note in progress");
  await publicDraft.fill("");
  await expect(internalDraft).toHaveValue("Internal note in progress");
});
