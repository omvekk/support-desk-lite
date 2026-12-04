import { type Browser, expect, type Page, type Route } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";
import { detailHeadStatus, expectNoHorizontalOverflow } from "./layout-helpers";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function selectOption(page: Page, label: string, optionLabel: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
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
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto(ticketUrl.replace("/portal/tickets/", "/desk/tickets/"));
  return { context, page };
}

test("customer creates a ticket and both roles open its localized responsive details", async ({
  createTicketSubject,
  browser,
  page,
}) => {
  test.setTimeout(150_000);
  // The preceding login journey uses all three production sign-in attempts
  // allowed per IP in ten seconds. Let that real Better Auth window expire
  // before this independent Customer/Admin journey begins.
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page
    .getByRole("main")
    .locator(".ticket-list-heading")
    .getByRole("link", { name: "Create ticket" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Create a ticket" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-create-en-desktop.png",
    fullPage: true,
  });

  const ticketSubject = createTicketSubject(
    "Ticket 06 browser fixture: Export report timeout from browser",
  );
  await page.getByLabel("Subject").fill(ticketSubject);
  await page
    .getByLabel("Description")
    .fill("The report export timed out while preparing the file.");
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: "创建工单" })).toBeVisible();
  await expect(page.locator("#ticket-subject")).toHaveValue(ticketSubject);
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
  const ticketId = new URL(ticketUrl).pathname.match(/([0-9a-f-]+)$/)?.[1];
  if (!ticketId) throw new Error("The browser-created ticket id is missing.");
  await expect(
    page.getByRole("heading", { name: ticketSubject }),
  ).toBeVisible();
  await expect(
    page.getByText("The report export timed out while preparing the file."),
  ).toBeVisible();
  await expect(detailHeadStatus(page)).toHaveText(/Open/);
  await expect(
    page.getByRole("region", { name: /Public conversation/ }),
  ).toBeVisible();
  const customerDetails = page.getByRole("complementary", {
    name: "Ticket details",
  });
  await expect
    .poll(async () =>
      (
        await customerDetails
          .locator("dt", { hasText: "Category" })
          .locator("+ dd")
          .textContent()
      )?.trim(),
    )
    .toMatch(/^Other$|^其他$/);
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
    page.getByRole("heading", { name: ticketSubject }),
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
  const portalDetailGeometry = await page.evaluate(() => {
    const header = document.querySelector(".ticket-detail-head");
    const conversation = document.querySelector(".ticket-timeline-card");
    const information = document.querySelector(
      '.ticket-detail-side--portal[aria-label="工单信息"]',
    );
    if (!header || !conversation || !information) return null;
    return {
      headerBottom: header.getBoundingClientRect().bottom,
      conversationTop: conversation.getBoundingClientRect().top,
      informationTop: information.getBoundingClientRect().top,
      headerWidth: header.getBoundingClientRect().width,
    };
  });
  expect(portalDetailGeometry).not.toBeNull();
  expect(
    Math.abs(
      (portalDetailGeometry?.conversationTop ?? 0) -
        (portalDetailGeometry?.informationTop ?? 0),
    ),
  ).toBeLessThanOrEqual(1);
  expect(
    (portalDetailGeometry?.conversationTop ?? 0) -
      (portalDetailGeometry?.headerBottom ?? 0),
  ).toBeGreaterThanOrEqual(0);
  expect(portalDetailGeometry?.headerWidth ?? 0).toBeGreaterThan(900);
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
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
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

  await page.getByRole("button", { name: "Send reply", exact: true }).click();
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
      name: ticketSubject,
    }),
  ).toBeVisible();
  await expect(
    staff.page.getByText("Ticket created", { exact: true }),
  ).toBeVisible();
  await expect(
    staff.page.getByText(publicReply, { exact: true }),
  ).toBeVisible();
  await expect(staff.page.getByText(/Assigned to/)).toBeVisible();
  const publicDraft = "Draft for the customer, not submitted yet.";
  const internalDraft = "Private investigation draft, not submitted yet.";
  const internalNote = "INTERNAL ONLY: verified the export worker recovered.";
  const staffReplyInput = staff.page.locator("#ticket-public-reply");
  await staffReplyInput.fill(publicDraft);
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  const staffNoteInput = staff.page.locator("#ticket-internal-note");
  await staffNoteInput.fill(internalDraft);
  await staff.page.getByRole("tab", { name: "Public reply" }).click();
  await expect(staffReplyInput).toHaveValue(publicDraft);
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffNoteInput).toHaveValue(internalDraft);
  const staffDetails = staff.page.getByRole("complementary", {
    name: "Ticket details",
  });
  await expect(staffDetails.getByText("Medium", { exact: true })).toBeVisible();
  await expect(staffDetails.getByText("林知夏", { exact: true })).toBeVisible();
  await staff.page.screenshot({
    path: "test-results/ticket-staff-detail-en-desktop.png",
    fullPage: true,
  });
  await staff.page.screenshot({
    path: "test-results/ticket-staff-note-en-desktop.png",
    fullPage: true,
  });
  await staff.page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(staff.page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(staffNoteInput).toHaveValue(internalDraft);
  await staff.page.screenshot({
    path: "test-results/ticket-staff-note-zh-desktop.png",
    fullPage: true,
  });
  await staff.page.getByRole("tab", { name: "公开回复" }).click();
  await expect(staffReplyInput).toHaveValue(publicDraft);
  await staff.page.getByRole("tab", { name: "内部备注" }).click();
  await expect(staffNoteInput).toHaveValue(internalDraft);
  await expect(
    staff.page.getByRole("heading", {
      name: ticketSubject,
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
  await staff.page.screenshot({
    path: "test-results/ticket-staff-note-zh-narrow.png",
    fullPage: true,
  });
  await staff.page.getByRole("button", { name: "切换到英文" }).click();
  await expect(staff.page.locator("html")).toHaveAttribute("lang", "en");
  await expect(staffNoteInput).toHaveValue(internalDraft);
  await staff.page.screenshot({
    path: "test-results/ticket-staff-detail-en-narrow.png",
    fullPage: true,
  });
  await expectNoHorizontalOverflow(staff.page, 390);

  await staff.page.setViewportSize({ width: 1440, height: 1000 });
  await staff.page.screenshot({
    path: "test-results/ticket-staff-note-en-desktop-draft.png",
    fullPage: true,
  });
  let staffMessageGets = 0;
  staff.page.on("response", (response) => {
    if (
      response.request().method() === "GET" &&
      response.url().includes("/api/v1/tickets/") &&
      response.url().includes("/messages")
    ) {
      staffMessageGets += 1;
    }
  });
  const staffRefreshResponse = staff.page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().includes("/api/v1/tickets/") &&
      response.url().includes("/messages"),
  );
  await staff.page
    .getByRole("button", { name: "Refresh conversation" })
    .click();
  await staffRefreshResponse;
  await expect(staffNoteInput).toHaveValue(internalDraft);
  const staffGetsAfterRefresh = staffMessageGets;
  await staff.page.waitForTimeout(15_500);
  await expect
    .poll(() => staffMessageGets, { timeout: 5_000 })
    .toBeGreaterThan(staffGetsAfterRefresh);
  await expect(staffNoteInput).toHaveValue(internalDraft);
  await staff.page.getByRole("tab", { name: "Public reply" }).click();
  await expect(staffReplyInput).toHaveValue(publicDraft);
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffNoteInput).toHaveValue(internalDraft);

  await staffNoteInput.fill(internalNote);
  await staff.page.getByRole("button", { name: "Add internal note" }).click();
  await expect(
    staff.page.locator(".ticket-message--internal .ticket-message__text"),
  ).toHaveText(internalNote);
  await expect(staffNoteInput).toHaveValue("");
  await staff.page.getByRole("tab", { name: "Public reply" }).click();
  await expect(staffReplyInput).toHaveValue(publicDraft);
  await expect(detailHeadStatus(staff.page)).toHaveText(/Open/);

  const secondInternalDraft = "Unsent private follow-up for the support team.";
  const staffPublicReply = "Support confirms the export is available again.";
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await staffNoteInput.fill(secondInternalDraft);
  await staff.page.getByRole("tab", { name: "Public reply" }).click();
  await staffReplyInput.fill(staffPublicReply);
  await staff.page
    .getByRole("button", { name: "Send reply", exact: true })
    .click();
  await expect(
    staff.page.locator(".ticket-message__text").filter({
      hasText: staffPublicReply,
    }),
  ).toHaveText(staffPublicReply);
  await expect(staffReplyInput).toHaveValue("");
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffNoteInput).toHaveValue(secondInternalDraft);

  const customerMessagesResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().includes("/api/v1/tickets/") &&
      response.url().includes("/messages"),
  );
  await page.getByRole("button", { name: "Refresh conversation" }).click();
  const customerPayload = await (await customerMessagesResponse).json();
  const customerPayloadText = JSON.stringify(customerPayload);
  expect(customerPayloadText).not.toContain(internalNote);
  expect(customerPayloadText).not.toContain(secondInternalDraft);
  expect(customerPayloadText).not.toContain('"visibility"');
  await expect(page.locator(".ticket-message--internal")).toHaveCount(0);
  await expect(page.locator("#ticket-public-reply")).toHaveValue("");
  await expect(page.getByText(staffPublicReply, { exact: true })).toBeVisible();

  await staff.page.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.businessWritesAllowed = false;
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await staff.page.reload();
  const demoModeIndicator = staff.page.locator(".workspace-demo-indicator");
  await expect(demoModeIndicator).toHaveCount(1);
  await expect(demoModeIndicator).toHaveText("Demo Mode");
  await expect(
    staff.page.getByText(
      "Replies and internal notes are disabled in this deployment.",
    ),
  ).toHaveCount(0);
  await expect(staff.page.getByRole("tab")).toHaveCount(2);
  const demoBusinessPosts: string[] = [];
  staff.page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.startsWith("/api/v1/tickets/")) {
      demoBusinessPosts.push(path);
    }
  });
  const blockedDemoReply = "A reply prepared for the read-only Demo.";
  await staff.page.getByRole("tab", { name: "Public reply" }).click();
  await staffReplyInput.fill(blockedDemoReply);
  await staff.page
    .getByRole("button", { name: "Send reply", exact: true })
    .click();
  await expect(
    staff.page
      .getByRole("status")
      .filter({ hasText: "This action is unavailable in demo mode." }),
  ).toBeVisible();
  await expect(staffReplyInput).toHaveValue(blockedDemoReply);

  const blockedDemoNote = "An internal note prepared for the read-only Demo.";
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await staffNoteInput.fill(blockedDemoNote);
  await staff.page.getByRole("button", { name: "Add internal note" }).click();
  await expect(
    staff.page
      .getByRole("status")
      .filter({ hasText: "This action is unavailable in demo mode." }),
  ).toBeVisible();
  await expect(staffNoteInput).toHaveValue(blockedDemoNote);
  expect(demoBusinessPosts).toEqual([]);
  await staff.page.unroute("**/api/v1/me");

  await staff.page.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.ticket.status = "closed";
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await staff.page.reload();
  await expect(detailHeadStatus(staff.page)).toHaveText(/Closed/);
  await expect(
    staff.page.getByRole("status").filter({
      hasText: "Closed tickets cannot receive replies or internal notes.",
    }),
  ).toBeVisible();
  await expect(staff.page.getByRole("tab")).toHaveCount(0);

  await staff.page.unroute(`**/api/v1/tickets/${ticketId}`);
  await staff.page.reload();
  await expect(detailHeadStatus(staff.page)).toHaveText(/Open/);
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await staffNoteInput.fill(secondInternalDraft);
  const resolveReply =
    "I replaced the expired invoice link. Please confirm this resolves the issue.";
  await selectOption(staff.page, "Status", "Resolved");
  await expect(
    staff.page.getByRole("tab", { name: "Public reply" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(staff.page.locator("#ticket-public-reply")).toBeFocused();
  await expect(detailHeadStatus(staff.page)).toHaveText(/Open/);
  await expect(
    staff.page.getByRole("status").filter({
      hasText: "Send a public reply to change the ticket to Resolved.",
    }),
  ).toBeVisible();
  const resolveReplyInput = staff.page.locator("#ticket-public-reply");
  await resolveReplyInput.fill(resolveReply);
  let rejectResolveReply = true;
  const rejectResolve = async (route: Route) => {
    if (route.request().method() === "POST" && rejectResolveReply) {
      rejectResolveReply = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Simulated temporary failure",
          },
          meta: { requestId: "ticket-07-e2e-failure" },
        }),
      });
      return;
    }
    await route.continue();
  };
  await staff.page.route(
    `**/api/v1/tickets/${ticketId}/messages**`,
    rejectResolve,
  );
  const replyStatusMenuToggle = staff.page.getByRole("button", {
    name: "Send reply and change status",
  });
  const sendAndResolve = staff.page
    .getByRole("menu", { name: "Send reply and change status" })
    .getByRole("menuitem", { name: "Send and mark Resolved", exact: true });
  await replyStatusMenuToggle.click();
  await staff.page.screenshot({
    path: "test-results/ticket-staff-status-menu-en-desktop.png",
    fullPage: true,
  });
  const staffSidebar = staff.page.locator("#desk-sidebar");
  await staff.page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      staffSidebar.evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  await expectNoHorizontalOverflow(staff.page, 390);
  await staff.page.screenshot({
    path: "test-results/ticket-staff-status-menu-en-narrow.png",
    fullPage: true,
  });
  await staff.page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(staff.page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await staff.page.screenshot({
    path: "test-results/ticket-staff-status-menu-zh-narrow.png",
    fullPage: true,
  });
  await staff.page.setViewportSize({ width: 1440, height: 1000 });
  await expect
    .poll(() =>
      staffSidebar.evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeGreaterThan(0);
  await staff.page.screenshot({
    path: "test-results/ticket-staff-status-menu-zh-desktop.png",
    fullPage: true,
  });
  await staff.page.getByRole("button", { name: "切换到英文" }).click();
  await expect(staff.page.locator("html")).toHaveAttribute("lang", "en");
  await staff.page.setViewportSize({ width: 1440, height: 1000 });
  await replyStatusMenuToggle.click();
  await sendAndResolve.click();
  await expect(
    staff.page.getByRole("alert").filter({
      hasText: "Could not send the reply",
    }),
  ).toBeVisible();
  await expect(resolveReplyInput).toHaveValue(resolveReply);
  await expect(detailHeadStatus(staff.page)).toHaveText(/Open/);
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffNoteInput).toHaveValue(secondInternalDraft);
  await staff.page.getByRole("tab", { name: "Public reply" }).click();
  await expect(resolveReplyInput).toHaveValue(resolveReply);
  await staff.page.unroute(
    `**/api/v1/tickets/${ticketId}/messages**`,
    rejectResolve,
  );
  await replyStatusMenuToggle.click();
  await sendAndResolve.click();
  await expect(detailHeadStatus(staff.page)).toHaveText(/Resolved/);
  await expect(
    staff.page.locator(".ticket-message__text").filter({
      hasText: resolveReply,
    }),
  ).toHaveText(resolveReply);
  await expect(resolveReplyInput).toHaveValue("");
  await staff.page.getByRole("tab", { name: "Internal note" }).click();
  await expect(staffNoteInput).toHaveValue(secondInternalDraft);

  await page.reload();
  await expect(detailHeadStatus(page)).toHaveText(/Resolved/);
  await expect(
    page.getByRole("button", { name: "Confirm resolved" }),
  ).toBeVisible();
  await expect(page.getByText(resolveReply, { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/ticket-customer-resolved-en-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/ticket-customer-resolved-en-narrow.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.screenshot({
    path: "test-results/ticket-customer-resolved-zh-narrow.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/ticket-customer-resolved-zh-desktop.png",
    fullPage: true,
  });
  const closeDialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "确认已解决" }).click();
  await expect(closeDialog).toBeVisible();
  await expect(
    closeDialog.getByRole("heading", { name: "确认问题已解决？" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-customer-close-confirm-zh-desktop.png",
    fullPage: true,
  });
  await closeDialog.getByRole("button", { name: "取消" }).click();
  await expect(closeDialog).toBeHidden();
  await expect(detailHeadStatus(page)).toHaveText(/已解决/);
  await page
    .getByRole("main")
    .getByRole("button", { name: "确认已解决", exact: true })
    .click();
  await expect(closeDialog).toBeVisible();
  await closeDialog
    .getByRole("button", { name: "确认已解决", exact: true })
    .click();
  await expect(detailHeadStatus(page)).toHaveText(/已关闭/);
  await expect(page.getByRole("button", { name: "确认已解决" })).toHaveCount(0);
  await expect(
    page.getByText("已关闭工单无法继续回复。如有新问题，请创建新工单。"),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-customer-closed-zh-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/ticket-customer-closed-zh-narrow.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(detailHeadStatus(page)).toHaveText(/Closed/);
  await page.screenshot({
    path: "test-results/ticket-customer-closed-en-narrow.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/ticket-customer-closed-en-desktop.png",
    fullPage: true,
  });
  await staff.context.close();
});
