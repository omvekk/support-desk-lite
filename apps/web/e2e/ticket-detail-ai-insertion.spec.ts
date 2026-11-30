import { expect, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

test("AI suggestions insert into the public draft with a confirmation and manual send", async ({
  createTicketSubject,
  browser,
  page,
}) => {
  test.setTimeout(150_000);
  // Let the shared production Better Auth per-IP sign-in window reset.
  await page.waitForTimeout(10_000);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.goto("/portal/tickets/new");
  await page
    .getByLabel("Subject")
    .fill(createTicketSubject("Ticket 05 AI insertion"));
  await page
    .getByLabel("Description")
    .fill("This browser journey checks AI suggestion insertion.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("The AI insertion ticket id is missing.");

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

  const suggestion = "Here is a reviewed reply draft from the analysis.";
  await adminPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    const now = "2026-11-03T08:30:00.000Z";
    payload.data.analysis = {
      submissionId: "123e4567-e89b-42d3-a456-426614174088",
      status: "completed",
      createdAt: now,
      startedAt: now,
      finishedAt: now,
      basic: {
        status: "completed",
        category: "technical",
        priority: "high",
        summary: "The browser fixture summary.",
        completedAt: now,
      },
      reply: {
        status: "ready",
        suggestedReply: suggestion,
      },
    };
    payload.data.ticket.category = "technical";
    payload.data.ticket.priority = "high";
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });

  await adminPage.goto(`/desk/tickets/${ticketId}`);
  const panel = adminPage.locator(".ticket-analysis-card");
  const reply = adminPage.locator("#ticket-public-reply");
  const note = adminPage.locator("#ticket-internal-note");
  await expect(
    panel.getByRole("button", { name: "Insert into reply" }),
  ).toBeVisible();
  await expect(reply).toHaveValue("");

  await panel.getByRole("button", { name: "Insert into reply" }).click();
  await expect(reply).toHaveValue(suggestion);
  await expect(reply).toBeFocused();
  await expect(reply).toBeInViewport();
  await expect(
    adminPage.getByRole("status").filter({
      hasText: "AI suggestion added to the Public Reply draft.",
    }),
  ).toBeVisible();
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);

  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await note.fill(
    "Independent internal draft while the suggestion is inserted.",
  );
  await panel.getByRole("button", { name: "Insert into reply" }).click();
  const replaceDialog = adminPage.getByRole("dialog", {
    name: "Replace the public reply draft?",
  });
  await expect(replaceDialog).toBeVisible();
  await replaceDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(replaceDialog).toHaveCount(0);
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(note).toHaveValue(
    "Independent internal draft while the suggestion is inserted.",
  );
  await adminPage.getByRole("tab", { name: "Public reply" }).click();
  await expect(reply).toHaveValue(suggestion);

  const existingDraft = "An existing reply draft that needs confirmation.";
  await reply.fill(existingDraft);
  await panel.getByRole("button", { name: "Insert into reply" }).click();
  await replaceDialog.getByRole("button", { name: "Replace draft" }).click();
  await expect(reply).toHaveValue(suggestion);
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(1);

  await adminPage
    .getByRole("button", { name: "Send reply", exact: true })
    .click();
  await expect(
    adminPage.locator(".ticket-message__text").filter({ hasText: suggestion }),
  ).toBeVisible();
  await expect(adminPage.locator(".ticket-message__text")).toHaveCount(2);
  await expect(reply).toHaveValue("");
  await adminPage.getByRole("tab", { name: "Internal note" }).click();
  await expect(note).toHaveValue(
    "Independent internal draft while the suggestion is inserted.",
  );

  await note.fill("Draft kept across locale changes.");
  await adminPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(adminPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await adminPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(note).toHaveValue("Draft kept across locale changes.");
  await adminContext.close();
});
