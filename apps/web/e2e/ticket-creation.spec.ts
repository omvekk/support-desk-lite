import {
  type Browser,
  expect,
  type Page,
  type Route,
  test,
} from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function openAsAdmin(
  browser: Browser,
  ticketUrl: string,
  viewport: { width: number; height: number },
) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport,
  });
  const page = await context.newPage();
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(page).toHaveURL(/\/desk\/tickets$/);
  await page.goto(ticketUrl.replace("/portal/tickets/", "/desk/tickets/"));
  return { context, page };
}

test("customer creates a ticket and both roles open its localized responsive details", async ({
  browser,
  page,
}) => {
  test.setTimeout(90_000);
  // The preceding login journey uses all three production sign-in attempts
  // allowed per IP in ten seconds. Let that real Better Auth window expire
  // before this independent Customer/Admin journey begins.
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.getByRole("link", { name: "Create ticket" }).click();
  await expect(
    page.getByRole("heading", { name: "Create a ticket" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-create-en-desktop.png",
    fullPage: true,
  });

  await page.getByLabel("Subject").fill("Export report timeout from browser");
  await page
    .getByLabel("Description")
    .fill("The report export timed out while preparing the file.");
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: "创建工单" })).toBeVisible();
  await expect(page.locator("#ticket-subject")).toHaveValue(
    "Export report timeout from browser",
  );
  await expect(page.locator("#ticket-description")).toHaveValue(
    "The report export timed out while preparing the file.",
  );
  await page.screenshot({
    path: "test-results/ticket-create-zh-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/ticket-create-zh-narrow.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(
    page.getByRole("heading", { name: "Create a ticket" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-create-en-narrow.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Submit ticket" }).click();

  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketUrl = page.url();
  await expect(
    page.getByRole("heading", { name: "Export report timeout from browser" }),
  ).toBeVisible();
  await expect(
    page.getByText("The report export timed out while preparing the file."),
  ).toBeVisible();
  await expect(page.locator(".ticket-status")).toHaveText(/Open/);
  const customerDetails = page.getByRole("complementary", {
    name: "Ticket details",
  });
  await expect(
    customerDetails.getByText("Other", { exact: true }),
  ).toBeVisible();
  const assignee = customerDetails.locator("dl > div").filter({
    hasText: "Assignee",
  });
  await expect(assignee).not.toContainText("Unassigned");
  await page.screenshot({
    path: "test-results/ticket-customer-detail-en-narrow.png",
    fullPage: true,
  });

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: "Export report timeout from browser" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-customer-detail-zh-narrow.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/ticket-customer-detail-zh-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.screenshot({
    path: "test-results/ticket-customer-detail-en-desktop.png",
    fullPage: true,
  });

  const publicReply =
    "I can now open the invoice link. Please keep this request open.";
  const replyInput = page.locator("#ticket-public-reply");
  await replyInput.fill(publicReply);
  let rejectNextReply = true;
  let messagePageRequests = 0;
  const messagesRoute = "**/api/v1/tickets/*/messages**";
  const routeMessages = async (route: Route) => {
    if (route.request().method() === "GET") messagePageRequests += 1;
    if (route.request().method() === "POST" && rejectNextReply) {
      rejectNextReply = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Simulated temporary failure",
          },
          meta: { requestId: "ticket-05-e2e-failure" },
        }),
      });
      return;
    }
    await route.continue();
  };
  await page.route(messagesRoute, routeMessages);
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not send the reply" }),
  ).toBeVisible();
  await expect(replyInput).toHaveValue(publicReply);

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(replyInput).toHaveValue(publicReply);
  const requestsBeforeRefresh = messagePageRequests;
  await page.getByRole("button", { name: "刷新" }).click();
  await expect
    .poll(() => messagePageRequests, { timeout: 5_000 })
    .toBeGreaterThan(requestsBeforeRefresh);
  await expect(replyInput).toHaveValue(publicReply);
  const requestsAfterRefresh = messagePageRequests;
  await page.waitForTimeout(15_500);
  await expect
    .poll(() => messagePageRequests, { timeout: 5_000 })
    .toBeGreaterThan(requestsAfterRefresh);
  await expect(replyInput).toHaveValue(publicReply);
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(replyInput).toHaveValue(publicReply);
  await page.unroute(messagesRoute, routeMessages);

  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByText(publicReply, { exact: true })).toBeVisible();
  await expect(replyInput).toHaveValue("");
  await expect(
    page.locator(".ticket-message__text").filter({ hasText: publicReply }),
  ).toHaveCount(1);

  const staff = await openAsAdmin(browser, ticketUrl, {
    width: 1440,
    height: 1000,
  });
  await expect(
    staff.page.getByRole("heading", {
      name: "Export report timeout from browser",
    }),
  ).toBeVisible();
  await expect(
    staff.page.getByText("Ticket created", { exact: true }),
  ).toBeVisible();
  await expect(
    staff.page.getByText(publicReply, { exact: true }),
  ).toBeVisible();
  await expect(staff.page.getByText(/Assigned to/)).toBeVisible();
  const staffDetails = staff.page.getByRole("complementary", {
    name: "Ticket details",
  });
  await expect(staffDetails.getByText("Medium", { exact: true })).toBeVisible();
  await expect(staffDetails.getByText("林知夏", { exact: true })).toBeVisible();
  await staff.page.screenshot({
    path: "test-results/ticket-staff-detail-en-desktop.png",
    fullPage: true,
  });
  await staff.page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(staff.page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    staff.page.getByRole("heading", {
      name: "Export report timeout from browser",
    }),
  ).toBeVisible();
  await staff.page.screenshot({
    path: "test-results/ticket-staff-detail-zh-desktop.png",
    fullPage: true,
  });
  await staff.page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      staff.page
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  await staff.page.screenshot({
    path: "test-results/ticket-staff-detail-zh-narrow.png",
    fullPage: true,
  });
  await staff.page.getByRole("button", { name: "切换到英文" }).click();
  await expect(staff.page.locator("html")).toHaveAttribute("lang", "en");
  await staff.page.screenshot({
    path: "test-results/ticket-staff-detail-en-narrow.png",
    fullPage: true,
  });
  expect(
    await staff.page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await staff.context.close();
});
