import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

const subject = "Ticket 10 browser fixture: asynchronous analysis";
const description =
  "The July billing export fails after I apply the date filter and returns a 504 response.";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function expectNoHorizontalOverflow(page: Page, width: number) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
}

test("staff detail displays safe AI analysis states in both locales and responsive views", async ({
  browser,
  page,
}) => {
  test.setTimeout(150_000);
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.goto("/portal/tickets/new");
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
  await expect(adminPage).toHaveURL(/\/desk\/tickets$/);

  let analysisState = "pending";
  let closed = false;
  const results = {
    category: "technical",
    priority: "high",
    summary: "The July billing export fails when a date filter is applied.",
    suggestedReply:
      "Thanks for reporting this. We are investigating the filtered export failure.",
  };
  await adminPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    const now = "2026-11-03T08:30:00.000Z";
    payload.data.analysis = {
      status: analysisState,
      category: analysisState === "completed" ? results.category : null,
      priority: analysisState === "completed" ? results.priority : null,
      summary: analysisState === "completed" ? results.summary : null,
      suggestedReply:
        analysisState === "completed" ? results.suggestedReply : null,
      failureReason: analysisState === "failed" ? "timed_out" : null,
      createdAt: now,
      startedAt: analysisState === "pending" ? null : now,
      finishedAt:
        analysisState === "completed" || analysisState === "failed"
          ? now
          : null,
    };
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
    panel.getByText("Technical issue", { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText("High", { exact: true })).toBeVisible();
  await expect(panel.getByText(results.summary, { exact: true })).toBeVisible();
  await expect(
    panel.getByText(results.suggestedReply, { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText("Never sent automatically")).toBeVisible();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-completed-en-desktop.png",
    fullPage: true,
  });

  const replyDraft =
    "Draft remains local while the interface language changes.";
  await adminPage.locator("#ticket-public-reply").fill(replyDraft);
  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    adminPage.getByRole("heading", { name: "AI 辅助" }),
  ).toBeVisible();
  await expect(panel.getByText("建议回复")).toBeVisible();
  await expect(
    panel.getByText(results.suggestedReply, { exact: true }),
  ).toBeVisible();
  await expect(adminPage.locator("#ticket-public-reply")).toHaveValue(
    replyDraft,
  );
  await adminPage.locator("#ticket-public-reply").fill("");
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-completed-zh-desktop.png",
    fullPage: true,
  });

  await adminPage.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalOverflow(adminPage, 390);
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

  analysisState = "failed";
  await adminPage.reload();
  await expect(
    panel.getByText("Analysis could not be completed"),
  ).toBeVisible();
  await expect(panel.getByText("the analysis request timed out")).toBeVisible();
  await expect(panel.getByText(/provider|private/i)).toHaveCount(0);
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-failed-en-desktop.png",
    fullPage: true,
  });

  analysisState = "completed";
  await adminPage.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.data.businessWritesAllowed = false;
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });
  await adminPage.reload();
  await expect(
    panel.getByText("This deployment is read-only; replies cannot be sent."),
  ).toBeVisible();
  await adminPage.screenshot({
    path: "test-results/ticket-analysis-readonly-en-desktop.png",
    fullPage: true,
  });
  await adminPage.unroute("**/api/v1/me");

  closed = true;
  await adminPage.reload();
  await expect(adminPage.locator(".ticket-status")).toHaveText(/Closed/);
  await expect(
    panel.getByText("This closed ticket keeps its analysis."),
  ).toBeVisible();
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
