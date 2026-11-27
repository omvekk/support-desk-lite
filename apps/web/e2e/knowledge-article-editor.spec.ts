import { expect, type Page, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./layout-helpers";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(demoAdmin.email);
  await page.locator("#password").fill(demoAdmin.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test("article editor keeps edits made while a draft save is in flight", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page);
  await page.goto("/desk/knowledge/articles/new");
  await expect(
    page.getByRole("heading", { name: /New article|新建文章/ }),
  ).toBeVisible();

  const title = page.getByLabel(/Title|标题/);
  const body = page.getByLabel(/Body \(Markdown\)|正文/);
  const submittedTitle = `Pending save ${Date.now()}`;
  const continuedTitle = `${submittedTitle} continued`;
  await title.fill(submittedTitle);
  await body.fill("Draft body entered before save.");
  await page.locator("#kb-category").click();
  await page.getByRole("option").first().click();

  let resolveRequestReached: (() => void) | undefined;
  const requestReached = new Promise<void>((resolve) => {
    resolveRequestReached = resolve;
  });
  let releaseRequest: (() => void) | undefined;
  const requestGate = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  await page.route("**/api/v1/knowledge/articles", async (route) => {
    if (route.request().method() === "POST") {
      resolveRequestReached?.();
      await requestGate;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: /Save draft|保存草稿/ }).click();
  await requestReached;
  await title.fill(continuedTitle);
  releaseRequest?.();

  await expect(title).toHaveValue(continuedTitle);
  await expect(
    page.getByRole("button", { name: /Save draft|保存草稿/ }),
  ).toBeEnabled();
  await expect(page).toHaveURL(/\/desk\/knowledge\/articles\/new$/);
  await page.unroute("**/api/v1/knowledge/articles");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByLabel("标题")).toHaveValue(continuedTitle);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(page, 390);
});
