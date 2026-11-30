import { type Browser, expect, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function openAdmin(browser: Browser, ticketId: string) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto(`/desk/tickets/${ticketId}`);
  await expect(
    page.getByRole("heading", { name: /Ticket 09 browser/ }),
  ).toBeVisible();
  return { context, page };
}

async function expectNoHorizontalOverflow(page: Page, width: number) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
}

async function expectDeskSidebarClosed(page: Page) {
  await expect
    .poll(() =>
      page
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
}

async function selectOption(page: Page, label: string, optionLabel: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
}

test("staff can independently confirm ticket fields while drafts survive errors and locale changes", async ({
  createTicketSubject,
  browser,
  page,
}) => {
  test.setTimeout(150_000);
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.goto("/portal/tickets/new");
  const subject = createTicketSubject("Ticket 09 browser field confirmation");
  await page.getByLabel("Subject").fill(subject);
  await page
    .getByLabel("Description")
    .fill("This browser journey confirms category and priority independently.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("The browser-created ticket id is missing.");

  await expect(page.getByRole("combobox", { name: "Category" })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Priority" })).toHaveCount(0);

  const { context, page: staffPage } = await openAdmin(browser, ticketId);
  const category = staffPage.getByRole("combobox", { name: "Category" });
  const priority = staffPage.getByRole("combobox", { name: "Priority" });
  await expect(category).toBeEnabled();
  await expect(priority).toBeEnabled();
  await staffPage.screenshot({
    path: "test-results/ticket-fields-en-desktop.png",
    fullPage: true,
  });

  await staffPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(staffPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(staffPage.getByRole("button", { name: /^确认/ })).toHaveCount(2);
  await staffPage.screenshot({
    path: "test-results/ticket-fields-zh-desktop.png",
    fullPage: true,
  });
  await staffPage.setViewportSize({ width: 390, height: 844 });
  await expectDeskSidebarClosed(staffPage);
  await expectNoHorizontalOverflow(staffPage, 390);
  await staffPage.screenshot({
    path: "test-results/ticket-fields-zh-narrow.png",
    fullPage: true,
  });
  await staffPage.getByRole("button", { name: "切换到英文" }).click();
  await expect(staffPage.locator("html")).toHaveAttribute("lang", "en");
  await expectDeskSidebarClosed(staffPage);
  await expectNoHorizontalOverflow(staffPage, 390);
  await staffPage.screenshot({
    path: "test-results/ticket-fields-en-narrow.png",
    fullPage: true,
  });
  await staffPage.setViewportSize({ width: 1440, height: 1000 });

  await expect
    .poll(async () => (await priority.textContent())?.replace("▼", "") ?? "")
    .toMatch(/^Medium$|^High$/);
  const priorityBeforeConfirm = (
    (await priority.textContent())?.replace("▼", "") ?? ""
  ).trim();

  const publicDraft = "Unsent public reply while confirming fields.";
  const internalDraft = "Unsent internal note while confirming fields.";
  await staffPage.locator("#ticket-public-reply").fill(publicDraft);
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await staffPage.locator("#ticket-internal-note").fill(internalDraft);
  await staffPage.getByRole("tab", { name: "Public reply" }).click();

  let failOnce = true;
  await staffPage.route(
    `**/api/v1/tickets/${ticketId}/fields`,
    async (route) => {
      if (route.request().method() === "PATCH" && failOnce) {
        failOnce = false;
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error: {
              code: "CONFLICT",
              message: "Simulated concurrent change",
            },
            meta: { requestId: "ticket-09-e2e-conflict" },
          }),
        });
        return;
      }
      await route.continue();
    },
  );

  await selectOption(staffPage, "Category", "Billing & payments");
  await staffPage
    .getByRole("button", { name: /^Confirm/ })
    .nth(0)
    .click();
  await expect(
    staffPage
      .getByRole("alert")
      .filter({ hasText: "This ticket changed or is closed" }),
  ).toBeVisible();
  await expect(category).toContainText("Billing & payments");
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await staffPage.getByRole("tab", { name: "Public reply" }).click();

  const categoryUpdate = staffPage.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().endsWith(`/api/v1/tickets/${ticketId}/fields`) &&
      response.status() === 200,
  );
  await staffPage
    .getByRole("button", { name: /^Confirm/ })
    .nth(0)
    .click();
  await categoryUpdate;
  await expect(
    staffPage.getByText("Manually confirmed", { exact: true }),
  ).toBeVisible();
  await expect(
    staffPage.getByText(
      "AI will no longer overwrite this; you can still edit it",
    ),
  ).toBeVisible();
  await expect(priority).toContainText(priorityBeforeConfirm);
  await expect(staffPage.getByRole("button", { name: /^Confirm/ })).toHaveCount(
    1,
  );

  const priorityUpdate = staffPage.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().endsWith(`/api/v1/tickets/${ticketId}/fields`) &&
      response.status() === 200,
  );
  await selectOption(staffPage, "Priority", "High");
  await priority
    .locator("..")
    .getByRole("button", { name: /^Confirm/ })
    .click();
  await priorityUpdate;
  await expect(priority).toContainText("High");
  await expect(staffPage.getByRole("button", { name: /^Confirm/ })).toHaveCount(
    0,
  );
  await selectOption(staffPage, "Category", "Account & login");
  await expect(
    category.locator("..").getByRole("button", { name: /^Confirm/ }),
  ).toBeVisible();
  await expect(
    priority.locator("..").getByRole("button", { name: /^Confirm/ }),
  ).toHaveCount(0);
  await selectOption(staffPage, "Category", "Billing & payments");
  await expect(staffPage.getByRole("button", { name: /^Confirm/ })).toHaveCount(
    0,
  );
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  const refreshedDetail = staffPage.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().endsWith(`/api/v1/tickets/${ticketId}`),
  );
  const refreshedMessages = staffPage.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().includes(`/api/v1/tickets/${ticketId}/messages`),
  );
  await staffPage.getByRole("button", { name: "Refresh conversation" }).click();
  await Promise.all([refreshedDetail, refreshedMessages]);
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await staffPage.getByRole("tab", { name: "Public reply" }).click();
  await staffPage.screenshot({
    path: "test-results/ticket-fields-confirmed-en-desktop.png",
    fullPage: true,
  });
  await staffPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(staffPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await staffPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await staffPage.getByRole("tab", { name: "公开回复" }).click();
  await staffPage.screenshot({
    path: "test-results/ticket-fields-confirmed-zh-desktop.png",
    fullPage: true,
  });

  await staffPage.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.businessWritesAllowed = false;
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await staffPage.reload();
  await expect(staffPage.getByRole("button", { name: /^确认/ })).toHaveCount(0);
  await staffPage.screenshot({
    path: "test-results/ticket-fields-readonly-zh-desktop.png",
    fullPage: true,
  });
  await staffPage.unroute("**/api/v1/me");

  await staffPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.ticket.status = "closed";
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await staffPage.reload();
  await expect(staffPage.locator(".ticket-status")).toHaveText(/已关闭/);
  await expect(staffPage.getByRole("button", { name: /^确认/ })).toHaveCount(0);
  await staffPage.setViewportSize({ width: 390, height: 844 });
  await expectDeskSidebarClosed(staffPage);
  await expectNoHorizontalOverflow(staffPage, 390);
  await staffPage.screenshot({
    path: "test-results/ticket-fields-closed-zh-narrow.png",
    fullPage: true,
  });
  await context.close();
});
