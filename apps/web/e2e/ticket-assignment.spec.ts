import { expect, type Page } from "@playwright/test";
import { authFixture, ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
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

test("Admin can transfer an open ticket and the former Agent's next request is denied", async ({
  createTicketSubject,
  browser,
  page,
}) => {
  test.setTimeout(120_000);
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.getByRole("link", { name: "Create ticket" }).click();
  const subject = createTicketSubject(
    "Ticket 08 browser: reassignment access fixture",
  );
  await page.getByLabel("Subject").fill(subject);
  await page
    .getByLabel("Description")
    .fill(
      "This request checks Admin reassignment and former-Agent access revocation.",
    );
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("The assignment E2E ticket ID is missing.");

  const adminContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const adminPage = await adminContext.newPage();
  await signIn(
    adminPage,
    ticketAdminFixture.email,
    ticketAdminFixture.password,
  );
  await expect(adminPage).toHaveURL(/\/desk\/overview$/);
  await adminPage.goto(`/desk/tickets/${ticketId}`);
  await expect(adminPage.getByRole("heading", { name: subject })).toBeVisible();
  const assignee = adminPage.getByRole("combobox", { name: "Assignee" });
  await expect(assignee).toBeEnabled();
  const detailSelectHeights = await Promise.all(
    ["Status", "Category", "Priority"].map((label) =>
      adminPage
        .getByRole("combobox", { name: label })
        .evaluate((element) => element.getBoundingClientRect().height),
    ),
  );
  expect(detailSelectHeights).toEqual([38, 38, 38]);
  const detailSidebar = adminPage.locator(".ticket-detail-side");
  await expect(
    detailSidebar.locator(".ticket-card").first().getByRole("heading", {
      name: "Ticket details",
    }),
  ).toBeVisible();
  await expect(detailSidebar.locator(".ticket-analysis-card")).toBeVisible();
  await expect(
    detailSidebar
      .locator(".ticket-card")
      .first()
      .getByText("Changes save automatically"),
  ).toBeVisible();
  await expect(
    detailSidebar.locator(".ticket-properties > div").nth(5).locator("dt"),
  ).toHaveText("Ticket ID");
  await expect(
    adminPage.locator(".ticket-detail-eyebrow .ticket-priority__bars"),
  ).toBeVisible();
  await expect(
    adminPage.getByRole("link", { name: "Back to my tickets" }),
  ).toHaveCount(0);
  await expect(
    adminPage.getByRole("link", { name: "Reply to customer" }),
  ).toHaveAttribute("href", "#ticket-public-reply");
  await expect(
    adminPage.getByRole("button", { name: "Copy link" }),
  ).toBeVisible();
  await expect(adminPage.locator(".ticket-timeline-visibility")).toContainText(
    "Internal notes are visible to support staff only",
  );
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-en-desktop.png",
    fullPage: true,
  });

  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    adminPage
      .locator(".ticket-detail-side")
      .getByRole("heading", { name: "工单信息" }),
  ).toBeVisible();
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-zh-desktop.png",
    fullPage: true,
  });
  await adminPage.setViewportSize({ width: 390, height: 844 });
  await expectDeskSidebarClosed(adminPage);
  expect(
    await adminPage.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await expect
    .poll(() =>
      adminPage
        .locator(".ticket-timeline-visibility")
        .evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
    )
    .toBe(true);
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-zh-narrow.png",
    fullPage: true,
  });
  await adminPage.getByRole("button", { name: "切换到英文" }).click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "en");
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-en-narrow.png",
    fullPage: true,
  });
  await adminPage.setViewportSize({ width: 1440, height: 1000 });
  await adminPage.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copiedTicketLink = text;
        },
      },
    });
  });
  await adminPage.getByRole("button", { name: "Copy link" }).click();
  await expect(
    adminPage.getByRole("button", { name: "Link copied" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      adminPage.locator("html").getAttribute("data-copied-ticket-link"),
    )
    .toBe(adminPage.url());

  const publicDraft = "Draft kept while the ticket is reassigned.";
  const internalDraft = "Internal draft kept while the ticket is reassigned.";
  await adminPage.locator("#ticket-public-reply").fill(publicDraft);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await adminPage.locator("#ticket-internal-note").fill(internalDraft);
  await adminPage.getByRole("tab", { name: "Public reply" }).click();
  await expect(adminPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );

  await selectOption(adminPage, "Assignee", "Unassigned");
  await expect(assignee).toContainText("Unassigned");
  await expect(adminPage.locator(".ticket-assignee-current")).toHaveCount(0);
  await expect(adminPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-unassigned-en-desktop.png",
    fullPage: true,
  });

  await selectOption(adminPage, "Assignee", authFixture.name);
  await expect(assignee).toContainText(authFixture.name);
  await expect(adminPage.locator(".ticket-assignee-current")).toHaveCount(0);
  await expect(adminPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();

  const agentContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const agentPage = await agentContext.newPage();
  await signIn(agentPage, authFixture.email, authFixture.password);
  await expect(agentPage).toHaveURL(/\/desk\/overview$/);
  await agentPage.goto("/desk/tickets");
  await expect(agentPage).toHaveURL(/\/desk\/tickets$/);
  await expect(agentPage.getByText(subject)).toBeVisible();
  await agentPage.goto(`/desk/tickets/${ticketId}`);
  await expect(agentPage.getByRole("heading", { name: subject })).toBeVisible();
  await expect(
    agentPage.getByRole("combobox", { name: "Assignee" }),
  ).toHaveCount(0);
  await agentPage.screenshot({
    path: "test-results/ticket-assignment-agent-en-desktop.png",
    fullPage: true,
  });
  await agentPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(agentPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(agentPage.getByRole("combobox", { name: "负责人" })).toHaveCount(
    0,
  );
  await agentPage.screenshot({
    path: "test-results/ticket-assignment-agent-zh-desktop.png",
    fullPage: true,
  });
  await agentPage.setViewportSize({ width: 390, height: 844 });
  await expectDeskSidebarClosed(agentPage);
  expect(
    await agentPage.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await agentPage.screenshot({
    path: "test-results/ticket-assignment-agent-zh-narrow.png",
    fullPage: true,
  });
  await agentPage.getByRole("button", { name: "切换到英文" }).click();
  await expect(agentPage.locator("html")).toHaveAttribute("lang", "en");
  await agentPage.screenshot({
    path: "test-results/ticket-assignment-agent-en-narrow.png",
    fullPage: true,
  });

  const formerAgentDeniedDetail = agentPage.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().includes(`/api/v1/tickets/${ticketId}`) &&
      response.status() === 404,
  );
  await selectOption(adminPage, "Assignee", "陈牧");
  await expect(assignee).toContainText("陈牧");
  await expect(adminPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();

  const refreshConversation = agentPage.locator(".ticket-refresh-button");
  if (await refreshConversation.isVisible()) {
    await refreshConversation.click();
  }
  await formerAgentDeniedDetail;
  await expect(
    agentPage.getByRole("alert").getByRole("heading", {
      name: "This ticket is unavailable or you do not have access to it.",
    }),
  ).toBeVisible();
  await agentPage.getByRole("link", { name: "Back to my tickets" }).click();
  await expect(agentPage).toHaveURL(/\/desk\/tickets$/);
  await expect(agentPage.getByText(subject)).toHaveCount(0);
  await agentPage.screenshot({
    path: "test-results/ticket-assignment-former-agent-list-en-desktop.png",
    fullPage: true,
  });

  await adminPage.goto("/desk/tickets");
  const ticketRow = adminPage.locator(".ticket-list-table tbody tr").filter({
    hasText: subject,
  });
  await expect(ticketRow).toBeVisible();
  await expect(ticketRow).toContainText("陈牧");

  await adminPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.ticket.status = "closed";
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await adminPage.goto(`/desk/tickets/${ticketId}`);
  await expect(adminPage.locator(".ticket-status")).toHaveText(/Closed/);
  await expect(
    adminPage.getByRole("combobox", { name: "Assignee" }),
  ).toHaveCount(0);
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-closed-en-desktop.png",
    fullPage: true,
  });
  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator(".ticket-status")).toHaveText(/已关闭/);
  await adminPage.setViewportSize({ width: 390, height: 844 });
  await expectDeskSidebarClosed(adminPage);
  await adminPage.screenshot({
    path: "test-results/ticket-assignment-admin-closed-zh-narrow.png",
    fullPage: true,
  });
  await agentContext.close();
  await adminContext.close();
});
