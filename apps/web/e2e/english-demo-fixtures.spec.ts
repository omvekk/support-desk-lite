import { expect, test } from "@playwright/test";
import { demoTicketId } from "./demo-fixtures";

const password = "support-demo";
const webhookSubject = "Webhook retries are delivering the same event twice";
const webhookSummary =
  "The staging receiver is seeing the same payment event twice after it returns 503 during a restart.";
const webhookSuggestion =
  "A 5xx response schedules up to three webhook retries with exponential backoff. Compare the event ID and delivery time on both requests; a matching ID means the second call is a retry, not a new event.";

test("language switch leaves stored English demo text unchanged", {
  tag: "@smoke",
}, async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/login");
  await page.locator("#email").fill("chen.mu@supportdesk.example");
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);

  await page.goto(`/desk/tickets/${demoTicketId("webhook-retry-duplicates")}`);
  await expect(
    page.getByRole("heading", { name: webhookSubject }),
  ).toBeVisible();
  await expect(page.getByText(webhookSummary)).toBeVisible();
  await expect(page.getByText(webhookSuggestion)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "AI assistance" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: webhookSubject }),
  ).toBeVisible();
  await expect(page.getByText(webhookSummary)).toBeVisible();
  await expect(page.getByText(webhookSuggestion)).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI 辅助" })).toBeVisible();
  await expect(page.getByRole("button", { name: "切换到英文" })).toBeVisible();
});
