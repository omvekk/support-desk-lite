import { expect, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";
import { expectNoHorizontalOverflow } from "./layout-helpers";

const description =
  "The July billing export fails after I apply the date filter and returns a 504 response.";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function expectMobileSidebarClosed(page: Page) {
  await expect(page.locator(".desk-sidebar")).not.toHaveClass(/is-open/);
  await expect(page.locator(".desk-sidebar-scrim")).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .locator(".desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
}

test("staff detail displays safe AI analysis states in both locales and responsive views", async ({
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
  const subject = createTicketSubject(
    "Ticket 10 browser fixture: asynchronous analysis",
  );
  await page.getByLabel("Subject").fill(subject);
  await page.getByLabel("Description").fill(description);
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId)
    throw new Error("The AI analysis browser fixture ticket id is missing.");
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "AI assistance" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI 辅助" })).toHaveCount(0);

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

  let analysisState = "pending";
  let closed = false;
  const analysisSubmissionId = "123e4567-e89b-42d3-a456-426614174099";
  const results = {
    category: "technical",
    priority: "high",
    summary: "The July billing export fails when a date filter is applied.",
    suggestedReply:
      "Thanks for reporting this. We are investigating the filtered export failure.",
  };
  const buildMockAnalysis = (state: string, now: string) => {
    if (state === "pending") {
      return {
        submissionId: analysisSubmissionId,
        status: "pending",
        createdAt: now,
        startedAt: null,
        finishedAt: null,
        basic: { status: "pending" },
        reply: { status: "not_started" },
      };
    }
    if (state === "processing") {
      return {
        submissionId: analysisSubmissionId,
        status: "processing",
        createdAt: now,
        startedAt: now,
        finishedAt: null,
        basic: { status: "processing" },
        reply: { status: "not_started" },
      };
    }
    if (state === "completed") {
      return {
        submissionId: analysisSubmissionId,
        status: "completed",
        createdAt: now,
        startedAt: now,
        finishedAt: now,
        basic: {
          status: "completed",
          category: results.category,
          priority: results.priority,
          summary: results.summary,
          completedAt: now,
        },
        reply: {
          status: "ready",
          suggestedReply: results.suggestedReply,
        },
      };
    }
    return {
      submissionId: analysisSubmissionId,
      status: "failed",
      createdAt: now,
      startedAt: now,
      finishedAt: now,
      basic: { status: "failed", failureReason: "timed_out" },
      reply: { status: "not_started" },
    };
  };
  await adminPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    const now = "2026-11-03T08:30:00.000Z";
    payload.data.analysis = buildMockAnalysis(analysisState, now);
    if (analysisState === "completed" && !closed) {
      payload.data.ticket.category = results.category;
      payload.data.ticket.priority = results.priority;
    }
    if (closed) {
      payload.data.ticket.status = "closed";
      payload.data.ticket.category = "other";
      payload.data.ticket.priority = "medium";
    }
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });

  await adminPage.goto(`/desk/tickets/${ticketId}`);
  const panel = adminPage.locator(".ticket-analysis-card");
  await expect(adminPage.getByRole("heading", { name: subject })).toBeVisible();
  await expect(panel.getByText("Waiting for the Worker")).toBeVisible();
  await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
  await expect(
    panel.getByText("Analysis runs in the background"),
  ).toBeVisible();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-pending-en-desktop.png",
    fullPage: true,
  });

  analysisState = "processing";
  await adminPage.reload();
  await expect(panel.getByText("Analyzing this ticket…")).toBeVisible();
  await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
  await expect(
    panel.getByText("Reading the subject and original description"),
  ).toBeVisible();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-processing-en-desktop.png",
    fullPage: true,
  });

  analysisState = "completed";
  await adminPage.reload();
  await expect(
    panel.getByText("Category: Technical issue", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText("Priority: High", { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText(results.summary, { exact: true })).toBeVisible();
  await expect(
    panel.getByText(results.suggestedReply, { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText("Never sent automatically")).toBeVisible();
  await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-completed-en-desktop.png",
    fullPage: true,
  });

  const publicReply = adminPage.locator("#ticket-public-reply");
  await expect(publicReply).toHaveValue("");
  await panel.getByRole("button", { name: "Insert into reply" }).click();
  await expect(publicReply).toHaveValue(results.suggestedReply);
  await expect(adminPage.getByRole("dialog")).toHaveCount(0);
  await expect(
    adminPage.getByRole("status").filter({
      hasText: "AI suggestion added to the Public Reply draft.",
    }),
  ).toBeVisible();
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);

  await publicReply.fill("");
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  const internalDraft = "Internal draft stays private while using AI.";
  await adminPage.locator("#ticket-internal-note").fill(internalDraft);
  await panel.getByRole("button", { name: "Insert into reply" }).click();
  await expect(publicReply).toHaveValue(results.suggestedReply);
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();

  const existingReplyDraft = "A reply already being written.";
  await publicReply.fill(existingReplyDraft);
  await panel.getByRole("button", { name: "Insert into reply" }).click();
  const replaceDialog = adminPage.getByRole("dialog", {
    name: "Replace the public reply draft?",
  });
  await expect(replaceDialog).toBeVisible();
  await replaceDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(publicReply).toHaveValue(existingReplyDraft);
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);

  await panel.getByRole("button", { name: "Insert into reply" }).click();
  await expect(replaceDialog).toBeVisible();
  await replaceDialog.getByRole("button", { name: "Replace draft" }).click();
  await expect(publicReply).toHaveValue(results.suggestedReply);
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();

  const replyDraft =
    "Draft remains local while the interface language changes.";
  await publicReply.fill(replyDraft);
  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    adminPage.getByRole("heading", { name: "AI 辅助" }),
  ).toBeVisible();
  await expect(panel.getByText("建议回复")).toBeVisible();
  await expect(panel.getByRole("button", { name: "填入回复" })).toBeVisible();
  await expect(
    panel.getByText(results.suggestedReply, { exact: true }),
  ).toBeVisible();
  await expect(publicReply).toHaveValue(replyDraft);
  await adminPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "公开回复" }).click();

  const chineseExistingDraft = "正在撰写的公开回复。";
  await publicReply.fill(chineseExistingDraft);
  await panel.getByRole("button", { name: "填入回复" }).click();
  const chineseReplaceDialog = adminPage.getByRole("dialog", {
    name: "替换当前公开回复草稿？",
  });
  await expect(chineseReplaceDialog).toBeVisible();
  await expect(
    chineseReplaceDialog.getByText(
      "这会替换当前公开回复草稿，内部备注草稿会保持不变。",
    ),
  ).toBeVisible();
  await chineseReplaceDialog.getByRole("button", { name: "取消" }).click();
  await expect(publicReply).toHaveValue(chineseExistingDraft);
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);

  const refreshConversation = adminPage.locator(".ticket-refresh-button");
  await refreshConversation.click();
  await expect(refreshConversation).toBeEnabled();
  await expect(publicReply).toHaveValue(chineseExistingDraft);
  await adminPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "公开回复" }).click();
  await adminPage.waitForTimeout(16_000);
  await expect(publicReply).toHaveValue(chineseExistingDraft);
  await adminPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "公开回复" }).click();

  await adminPage.setViewportSize({ width: 1440, height: 1000 });
  await expectNoHorizontalOverflow(adminPage, 1440);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-completed-zh-desktop.png",
    fullPage: true,
  });
  await adminPage.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(adminPage, 390);
  await expectMobileSidebarClosed(adminPage);
  await publicReply.fill("");
  await panel.getByRole("button", { name: "填入回复" }).click();
  await expect(publicReply).toHaveValue(results.suggestedReply);
  await expect(publicReply).toBeInViewport();
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-completed-zh-narrow.png",
    fullPage: true,
  });
  await adminPage.getByRole("button", { name: "切换到英文" }).click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "en");
  await expectNoHorizontalOverflow(adminPage, 390);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-completed-en-narrow.png",
    fullPage: true,
  });
  await adminPage.setViewportSize({ width: 1440, height: 1000 });

  const reviewedReply = `Reviewed: ${results.suggestedReply}`;
  await publicReply.fill(reviewedReply);
  const replyMessagesUrl = `**/api/v1/tickets/${ticketId}/messages`;
  await adminPage.route(replyMessagesUrl, async (route) => {
    if (route.request().method() === "POST") {
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await adminPage
    .getByRole("button", { name: "Send reply", exact: true })
    .click();
  await expect(
    adminPage
      .getByRole("alert")
      .filter({ hasText: /Could not reach the server/ }),
  ).toBeVisible();
  await expect(publicReply).toHaveValue(reviewedReply);
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();
  await adminPage.unroute(replyMessagesUrl);
  await adminPage
    .getByRole("button", { name: "Send reply", exact: true })
    .click();
  await expect(
    adminPage.locator(".ticket-message__text").filter({
      hasText: reviewedReply,
    }),
  ).toBeVisible();
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(2);
  await expect(publicReply).toHaveValue("");
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();

  analysisState = "failed";
  await adminPage.reload();
  await expect(
    panel.getByText("Analysis could not be completed"),
  ).toBeVisible();
  await expect(panel.getByText("the analysis request timed out")).toBeVisible();
  const retryButton = panel.getByTestId("retry-analysis");
  await expect(retryButton).toBeVisible();
  await expect(panel.getByText(/provider|private/i)).toHaveCount(0);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-failed-en-desktop.png",
    fullPage: true,
  });
  await adminPage.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(adminPage, 390);
  await expectMobileSidebarClosed(adminPage);
  await panel.scrollIntoViewIfNeeded();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-failed-en-narrow.png",
    fullPage: false,
  });
  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(panel.getByTestId("retry-analysis")).toHaveText("重新分析");
  await expectNoHorizontalOverflow(adminPage, 390);
  await expectMobileSidebarClosed(adminPage);
  await panel.scrollIntoViewIfNeeded();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-failed-zh-narrow.png",
    fullPage: false,
  });
  await adminPage.getByRole("button", { name: "切换到英文" }).click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "en");
  await adminPage.setViewportSize({ width: 1440, height: 1000 });

  const retryPublicDraft = "A bilingual draft stays while analysis is retried.";
  const retryInternalDraft = "重试时内部备注草稿仍会保留。";
  await publicReply.fill(retryPublicDraft);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await adminPage.locator("#ticket-internal-note").fill(retryInternalDraft);
  await adminPage.getByRole("tab", { name: "Public reply" }).click();
  let retryRequests = 0;
  await adminPage.route(
    `**/api/v1/tickets/${ticketId}/analysis-submissions`,
    async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      retryRequests += 1;
      analysisState = "pending";
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            ticketId,
            submissionId: "123e4567-e89b-42d3-a456-426614174001",
            status: "pending",
            failureReason: null,
            createdAt: "2026-11-03T08:30:00.000Z",
          },
          meta: { requestId: "ticket-12-playwright-request" },
        }),
      });
      setTimeout(() => {
        analysisState = "processing";
      }, 4_000);
    },
  );
  await retryButton.click();
  await expect(retryButton).toBeDisabled();
  await expect(panel.getByText("Waiting for the Worker")).toBeVisible();
  expect(retryRequests).toBe(1);
  await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
  await expect(publicReply).toHaveValue(retryPublicDraft);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    retryInternalDraft,
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-retry-pending-en-desktop.png",
    fullPage: true,
  });
  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(panel.getByText("等待 Worker 处理")).toBeVisible();
  await expect(publicReply).toHaveValue(retryPublicDraft);
  await adminPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    retryInternalDraft,
  );
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-retry-pending-zh-desktop.png",
    fullPage: true,
  });
  await expect(panel.getByText("正在分析这张工单…")).toBeVisible({
    timeout: 7_000,
  });
  await adminPage.getByRole("tab", { name: "公开回复" }).click();
  await expect(publicReply).toHaveValue(retryPublicDraft);
  await adminPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(adminPage.locator("#ticket-internal-note")).toHaveValue(
    retryInternalDraft,
  );
  await adminPage.getByRole("tab", { name: "公开回复" }).click();
  await adminPage.getByRole("button", { name: "切换到英文" }).click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "en");
  await adminPage.unroute(`**/api/v1/tickets/${ticketId}/analysis-submissions`);

  analysisState = "failed";
  await adminPage.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.businessWritesAllowed = false;
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await adminPage.reload();
  await expect(adminPage.getByText("Demo Mode", { exact: true })).toHaveCount(
    1,
  );
  await expect(panel.getByText("Read-only deployment")).toHaveCount(0);
  const demoRetryButton = panel.getByTestId("retry-analysis");
  await expect(demoRetryButton).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Insert into reply" }),
  ).toHaveCount(0);
  let demoRetryRequests = 0;
  adminPage.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().includes(`/api/v1/tickets/${ticketId}/analysis-submissions`)
    ) {
      demoRetryRequests += 1;
    }
  });
  await demoRetryButton.click();
  await expect(
    panel.getByText("This action is unavailable in demo mode.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(demoRetryButton).toBeEnabled();
  await expect(panel.getByText("Waiting for the Worker")).toHaveCount(0);
  expect(demoRetryRequests).toBe(0);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-demo-mode-en-desktop.png",
    fullPage: true,
  });
  await adminPage.unroute("**/api/v1/me");

  closed = true;
  await adminPage.reload();
  await expect(adminPage.locator(".ticket-status")).toHaveText(/Closed/);
  await expect(panel.getByText("Ticket closed", { exact: true })).toBeVisible();
  await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
  await expect(
    panel.getByRole("button", { name: "Insert into reply" }),
  ).toHaveCount(0);
  const officialFields = adminPage.locator(".ticket-properties");
  await expect(
    officialFields
      .locator("dt")
      .filter({ hasText: "Category" })
      .locator("xpath=following-sibling::dd"),
  ).toContainText("Other");
  await expect(
    officialFields
      .locator("dt")
      .filter({ hasText: "Priority" })
      .locator("xpath=following-sibling::dd"),
  ).toContainText("Medium");
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-closed-en-desktop.png",
    fullPage: true,
  });

  await adminContext.close();
});
