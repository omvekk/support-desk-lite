import { expect, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

test("status select reopens a ticket and only sends a reply intent for waiting or resolved", {
  tag: "@smoke",
}, async ({ createTicketSubject, browser, page }) => {
  test.setTimeout(150_000);
  // Let the shared production Better Auth per-IP sign-in window reset.
  await page.waitForTimeout(10_000);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.goto("/portal/tickets/new");
  await page
    .getByLabel("Subject")
    .fill(createTicketSubject("Ticket 05 status intent"));
  await page
    .getByLabel("Description")
    .fill("This browser journey checks status intents and reopening.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("The status intent ticket id is missing.");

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

  let statusWrites = 0;
  await adminPage.route(
    `**/api/v1/tickets/${ticketId}/status`,
    async (route) => {
      if (route.request().method() === "PATCH") statusWrites += 1;
      await route.continue();
    },
  );

  await adminPage.goto(`/desk/tickets/${ticketId}`);
  await expect(adminPage.getByRole("heading", { level: 1 })).toBeVisible();

  // Clipboard fallback still reports failure when the browser rejects writes.
  await adminPage.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => Promise.reject(new Error("blocked")) },
    });
  });
  await adminPage.getByRole("button", { name: "Copy link" }).click();
  await expect(
    adminPage.getByRole("button", { name: "Could not copy link" }),
  ).toBeVisible();

  const status = adminPage.getByRole("combobox", { name: "Status" });
  const publicReply = adminPage.locator("#ticket-public-reply");

  // Reopening writes immediately.
  await status.click();
  await adminPage.getByRole("option", { name: "In Progress" }).click();
  await expect.poll(() => statusWrites, { timeout: 10_000 }).toBe(1);
  await expect(
    adminPage.locator(".ticket-detail-head .ticket-status"),
  ).toHaveText(/In Progress/);

  // Waiting Customer only prepares a reply intent; no status request.
  await status.click();
  await adminPage.getByRole("option", { name: "Waiting Customer" }).click();
  await expect(
    adminPage.getByRole("tab", { name: "Public reply" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(publicReply).toBeFocused();
  await expect(
    adminPage.getByRole("status").filter({
      hasText: "Send a public reply to change the ticket to Waiting Customer.",
    }),
  ).toBeVisible();
  await expect(
    adminPage.locator(".ticket-detail-head .ticket-status"),
  ).toHaveText(/In Progress/);

  await status.click();
  await adminPage.getByRole("option", { name: "Resolved" }).click();
  await expect(
    adminPage.getByRole("status").filter({
      hasText: "Send a public reply to change the ticket to Resolved.",
    }),
  ).toBeVisible();
  expect(statusWrites).toBe(1);
  await expect(publicReply).toHaveValue("");

  const sendMenuToggle = adminPage.getByRole("button", {
    name: "Send reply and change status",
  });
  await sendMenuToggle.click();
  const sendMenu = adminPage.getByRole("menu", {
    name: "Send reply and change status",
  });
  await expect(sendMenu).toBeVisible();
  const waitingAction = sendMenu.getByRole("menuitem", {
    name: "Send and mark Waiting Customer",
  });
  await waitingAction.click();
  await expect(adminPage.locator("#ticket-public-reply-validation")).toHaveText(
    "Enter a reply between 2 and 4,000 characters.",
  );
  await expect(sendMenu).toBeVisible();

  const draft = "A reply that can be retried after the server recovers.";
  await publicReply.fill(draft);
  await adminPage.getByRole("heading", { level: 1 }).click();
  await expect(sendMenu).toBeHidden();
  await expect(publicReply).toHaveValue(draft);

  await sendMenuToggle.focus();
  await adminPage.keyboard.press("ArrowDown");
  await expect(waitingAction).toBeFocused();
  await adminPage.keyboard.press("Escape");
  await expect(sendMenu).toBeHidden();
  await expect(sendMenuToggle).toBeFocused();
  await expect(publicReply).toHaveValue(draft);

  await sendMenuToggle.click();
  await adminPage.route(
    `**/api/v1/tickets/${ticketId}/messages`,
    async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      const requestId = "ticket-reply-menu-failure";
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        headers: { "X-Request-Id": requestId },
        body: JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Unexpected server failure",
          },
          meta: { requestId },
        }),
      });
    },
  );
  await waitingAction.click();
  await expect(adminPage.locator("#ticket-public-reply-error")).toHaveText(
    "Could not send the reply. Your text is still here; please try again.",
  );
  await expect(sendMenu).toBeVisible();
  await expect(publicReply).toHaveValue(draft);

  await adminPage.unroute(`**/api/v1/tickets/${ticketId}/messages`);
  await waitingAction.click();
  await expect(sendMenu).toBeHidden();
  await expect(publicReply).toHaveValue("");
  await expect(
    adminPage.locator(".ticket-detail-head .ticket-status"),
  ).toHaveText(/Waiting Customer/);
  await expect(
    adminPage.getByText("Your reply was sent.", { exact: true }),
  ).toBeVisible();

  await adminContext.close();
});
