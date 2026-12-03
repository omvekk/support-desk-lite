import { expect, type Page } from "@playwright/test";
import { test } from "./created-ticket-cleanup";
import { expectNoHorizontalOverflow } from "./layout-helpers";

async function signInAsCustomer(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill("lin.zhixia@northwind.example");
  await page.locator("#password").fill("support-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets$/);
}

test.describe("Demo Mode ticket creation", () => {
  test.skip(process.env.E2E_BUSINESS_READ_ONLY !== "true");

  test("Customer can open the form from an empty list and prepare a blocked submission", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await signInAsCustomer(page);
    await expect(page.getByText("Demo Mode", { exact: true })).toBeVisible();

    await page.route("**/api/v1/tickets**", async (route) => {
      if (route.request().method() !== "GET") {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const payload = await response.json();
      payload.data.items = [];
      payload.data.counts = {
        all: 0,
        byStatus: {
          open: 0,
          in_progress: 0,
          waiting_customer: 0,
          resolved: 0,
          closed: 0,
        },
      };
      payload.data.pagination = {
        page: 1,
        pageSize: 10,
        totalItems: 0,
        totalPages: 0,
      };
      await route.fulfill({ response, json: payload });
    });
    await page.reload();

    const emptyState = page.locator(".ticket-list-empty");
    await expect(
      emptyState.getByRole("link", { name: "Create ticket" }),
    ).toBeVisible();
    await emptyState.getByRole("link", { name: "Create ticket" }).click();
    await expect(page).toHaveURL(/\/portal\/tickets\/new$/);
    await expect(
      page.getByRole("heading", { name: "Create a ticket" }),
    ).toBeVisible();
    await expect(page.getByLabel("Subject")).toBeEnabled();
    await expect(page.getByLabel("Description")).toBeEnabled();
    await expect(
      page.getByText("Ticket creation is disabled in this deployment."),
    ).toHaveCount(0);

    let createRequests = 0;
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/v1/tickets"
      ) {
        createRequests += 1;
      }
    });

    await page.getByRole("button", { name: "Submit ticket" }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toBeVisible();
    await expect(
      page.getByText("Enter a subject between 4 and 120 characters."),
    ).toHaveCount(0);

    const subject = "A ticket draft in Demo Mode";
    const description =
      "This draft must stay in the form after submission is blocked.";
    await page.getByLabel("Subject").fill(subject);
    await page.getByLabel("Description").fill(description);
    await page.getByRole("button", { name: "Submit ticket" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Subject")).toHaveValue(subject);
    await expect(page.getByLabel("Description")).toHaveValue(description);
    await expect(page).toHaveURL(/\/portal\/tickets\/new$/);
    expect(createRequests).toBe(0);
    await expect(page.getByRole("button", { name: "Creating…" })).toHaveCount(
      0,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator(".workspace-demo-indicator:visible")).toHaveCount(
      1,
    );
    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(
      page.getByRole("banner").locator(".workspace-demo-indicator"),
    ).toHaveText("演示模式");
    await expect(
      page.getByRole("status").filter({ hasText: "演示模式下无法执行此操作" }),
    ).toBeVisible();
    await expect(page.getByLabel("问题标题")).toHaveValue(subject);
    await expect(page.getByLabel("问题描述")).toHaveValue(description);
    await expectNoHorizontalOverflow(page, 390);
  });
});

test.describe("Full-business ticket writes", () => {
  test.skip(process.env.E2E_BUSINESS_READ_ONLY !== "false");

  test("Customer creates a ticket and sends a reply through the usual flow", {
    tag: "@smoke",
  }, async ({ createTicketSubject, page }) => {
    test.setTimeout(60_000);
    await signInAsCustomer(page);
    await expect(page.getByText("Demo Mode", { exact: true })).toHaveCount(0);
    await page
      .getByRole("main")
      .locator(".ticket-list-heading")
      .getByRole("link", { name: "Create ticket" })
      .click();

    const subject = createTicketSubject("Full-business browser ticket");
    const description = "This ticket and its reply should persist normally.";
    await page.getByLabel("Subject").fill(subject);
    await page.getByLabel("Description").fill(description);
    await page.getByRole("button", { name: "Submit ticket" }).click();
    await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { name: subject })).toBeVisible();
    await expect(page.getByText(description, { exact: true })).toBeVisible();

    const reply = "A full-business reply persisted through the normal API.";
    await page.locator("#ticket-public-reply").fill(reply);
    await page.getByRole("button", { name: "Send reply", exact: true }).click();
    await expect(page.getByText(reply, { exact: true })).toBeVisible();
    await expect(page.locator("#ticket-public-reply")).toHaveValue("");
  });
});
