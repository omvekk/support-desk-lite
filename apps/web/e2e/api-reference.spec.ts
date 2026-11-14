import { expect, test } from "@playwright/test";
import { currentUserSuccessResponseSchema } from "@repo/contracts";
import { ticketAdminFixture } from "./auth-fixture";

const apiOrigin = "http://127.0.0.1:4410";

test("Scalar renders its generated reference and performs a safe read with the active session", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.waitForTimeout(10_000);
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);

  const referenceResponse = await page.goto(`${apiOrigin}/reference`);
  expect(referenceResponse?.status()).toBe(200);
  await expect(page).toHaveTitle("Support Desk Lite API reference");
  await expect(
    page.getByRole("heading", { name: "Check the business API version" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/api-reference.png",
    fullPage: true,
  });

  await page.getByText("Identity", { exact: true }).first().click();
  await page
    .getByText("Get the current authenticated user", { exact: true })
    .first()
    .click();
  const safeReadResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/me") &&
      response.request().method() === "GET",
  );
  await page
    .getByRole("button", { name: "Test Request (get /api/v1/me)" })
    .click();
  await page
    .getByRole("button", { name: "Send get request to /api/v1/me" })
    .click();
  const safeReadResponse = await safeReadResponsePromise;
  expect(safeReadResponse.status()).toBe(200);
  const currentUser = currentUserSuccessResponseSchema.parse(
    await safeReadResponse.json(),
  );
  expect(currentUser.data.role).toBe("admin");
  expect(currentUser.data.businessWritesAllowed).toBe(true);
});
