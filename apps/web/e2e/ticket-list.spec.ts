import { type Browser, expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

const apiOrigin = "http://127.0.0.1:4410";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function openAsAdmin(browser: Browser) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(page).toHaveURL(/\/desk\/tickets$/);
  return { context, page };
}

test("Customer and Admin lists keep their scope, filters, paging, and locale", async ({
  browser,
  page,
}) => {
  test.setTimeout(90_000);
  // The previous production journey authenticates two identities. Let the
  // shared Better Auth per-IP window expire before this test starts.
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);

  await page.getByRole("link", { name: "Create ticket" }).click();
  await page.getByLabel("Subject").fill("Ticket list pagination check");
  await page
    .getByLabel("Description")
    .fill("This ticket verifies list filtering and stable pagination.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  await page.getByRole("link", { name: "Back to my tickets" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets$/);

  const extraSubjects = Array.from(
    { length: 10 },
    (_, index) => `Ticket list overflow ${index + 1}`,
  );
  const writes = await page.evaluate(
    async ({ apiUrl, subjects }) => {
      const statuses: number[] = [];
      for (const subject of subjects) {
        const response = await fetch(`${apiUrl}/api/v1/tickets`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject,
            description:
              "This fixture checks ticket list pagination and counts.",
          }),
        });
        statuses.push(response.status);
      }
      return statuses;
    },
    { apiUrl: apiOrigin, subjects: extraSubjects },
  );
  expect(writes).toEqual(extraSubjects.map(() => 201));
  await page.reload();

  await expect(page.getByRole("heading", { name: "My tickets" })).toBeVisible();
  await expect(page.getByText("Ticket list overflow 10")).toBeVisible();
  await expect(
    page.getByText("Ticket list pagination check"),
  ).not.toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-list-customer-en-desktop.png",
    fullPage: true,
  });

  const openFilter = page.getByRole("button", { name: /^Open\b/ });
  await openFilter.click();
  await expect(openFilter).toHaveAttribute("aria-pressed", "true");
  const nextPage = page.getByRole("button", { name: "Next page" });
  await expect(nextPage).toBeEnabled();
  await nextPage.click();
  await expect(page.getByText("Ticket list pagination check")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Previous page" }),
  ).toBeEnabled();
  await page.screenshot({
    path: "test-results/ticket-list-customer-page-2.png",
    fullPage: true,
  });

  const closedFilter = page.getByRole("button", { name: /^Closed\b/ });
  await closedFilter.click();
  await expect(
    page.getByRole("heading", { name: "No tickets match this status" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: "我的工单" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "没有符合此状态的工单" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /已关闭/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "显示全部工单" }).click();
  await page.getByRole("button", { name: "下一页" }).click();
  await expect(page.getByText("Ticket list pagination check")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "test-results/ticket-list-customer-zh-narrow.png",
    fullPage: true,
  });

  const admin = await openAsAdmin(browser);
  await expect(
    admin.page.getByRole("heading", { name: "Tickets" }),
  ).toBeVisible();
  const firstAdminRow = admin.page
    .locator(".ticket-list-table tbody tr")
    .first();
  await expect(firstAdminRow.locator("td").nth(2)).toContainText("林知夏");
  await expect(firstAdminRow.locator("td").nth(4)).toContainText("Medium");
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-en-desktop.png",
    fullPage: true,
  });
  await admin.page.getByRole("button", { name: "Next page" }).click();
  await expect(
    admin.page.getByText("Ticket list pagination check"),
  ).toBeVisible();
  await admin.page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(admin.page.getByRole("heading", { name: "工单" })).toBeVisible();
  await expect(
    admin.page.getByText("Ticket list pagination check"),
  ).toBeVisible();
  await admin.page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      admin.page
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await admin.page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-zh-narrow.png",
    fullPage: true,
  });
  await admin.context.close();

  const agentContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const agentPage = await agentContext.newPage();
  await signIn(agentPage, "chen.mu@supportdesk.example", "support-demo");
  await expect(agentPage).toHaveURL(/\/desk\/tickets$/);
  await expect(
    agentPage.getByText("Only tickets assigned to you"),
  ).toBeVisible();
  await expect(
    agentPage.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();
  await expect(
    agentPage
      .locator(".ticket-list-table tbody tr")
      .first()
      .locator("td")
      .nth(6),
  ).toContainText("陈牧");
  await agentPage.screenshot({
    path: "test-results/ticket-list-agent-en-desktop.png",
    fullPage: true,
  });
  await agentPage.getByRole("button", { name: /^Waiting Customer\b/ }).click();
  await expect(
    agentPage.getByRole("heading", { name: "No tickets match this status" }),
  ).toBeVisible();
  await agentPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(
    agentPage.getByRole("heading", { name: "没有符合此状态的工单" }),
  ).toBeVisible();
  await agentPage.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      agentPage
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await agentPage.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await agentPage.screenshot({
    path: "test-results/ticket-list-agent-zh-narrow.png",
    fullPage: true,
  });
  await agentContext.close();
});
