import { type Browser, expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function openAdmin(browser: Browser, ticketId: string, subject: string) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto(`/desk/tickets/${ticketId}`);
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();
  return { context, page };
}

test("staff drafts survive a failed manual detail refresh and recover after retry", async ({
  browser,
  page,
}) => {
  test.setTimeout(120_000);
  await page.waitForTimeout(10_000);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.goto("/portal/tickets/new");
  const subject = `Refresh draft fixture ${Date.now()}`;
  await page.getByLabel("Subject").fill(subject);
  await page
    .getByLabel("Description")
    .fill("Exercise transient refresh failures without losing drafts.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("Missing ticket id");

  const { context: staffContext, page: staffPage } = await openAdmin(
    browser,
    ticketId,
    subject,
  );

  const publicDraft = "Public draft kept through refresh failure.";
  const internalDraft = "Internal draft kept through refresh failure.";
  await staffPage.locator("#ticket-public-reply").fill(publicDraft);
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await staffPage.locator("#ticket-internal-note").fill(internalDraft);
  await staffPage.getByRole("tab", { name: "Public reply" }).click();

  let failDetail = true;
  await staffPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    if (route.request().method() === "GET" && failDetail) {
      failDetail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: { code: "INTERNAL_ERROR", message: "Simulated outage" },
          meta: { requestId: "refresh-draft-e2e" },
        }),
      });
      return;
    }
    await route.continue();
  });

  const staffConversation = staffPage.getByRole("region", {
    name: /Conversation/,
  });
  await staffPage.getByRole("button", { name: "Refresh conversation" }).click();
  await expect(staffConversation.getByRole("alert")).toContainText(
    /last loaded|上次加载/,
  );
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );

  await staffConversation
    .getByRole("alert")
    .getByRole("button", { name: /Try again|重试/ })
    .click();
  await expect(staffConversation.getByRole("alert")).toHaveCount(0);
  await staffContext.close();
});

test("customer public reply draft survives detail refresh failure", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_000);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.goto("/portal/tickets/new");
  const subject = `Customer refresh draft ${Date.now()}`;
  await page.getByLabel("Subject").fill(subject);
  await page.getByLabel("Description").fill("Customer draft retention.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("Missing ticket id");

  const replyDraft = "Customer reply survives refresh outage.";
  await page.locator("#ticket-public-reply").fill(replyDraft);

  let failDetail = true;
  await page.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    if (route.request().method() === "GET" && failDetail) {
      failDetail = false;
      await route.abort();
      return;
    }
    await route.continue();
  });

  const conversation = page.getByRole("region", {
    name: /Public conversation/,
  });
  await page.getByRole("button", { name: "Refresh conversation" }).click();
  await expect(conversation.getByRole("alert")).toBeVisible();
  await expect(page.locator("#ticket-public-reply")).toHaveValue(replyDraft);
});
