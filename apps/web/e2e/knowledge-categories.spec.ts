import { expect, type Page, test } from "@playwright/test";
import { authFixture, ticketAdminFixture } from "./auth-fixture";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

test.describe("knowledge category management", () => {
  test("agent sees a no-management notice", async ({ page }) => {
    await signIn(page, authFixture.email, authFixture.password);
    await page.goto("/desk/knowledge/categories");
    await expect(
      page.getByRole("heading", { name: /Category management|分类管理/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /Only Admins can manage categories|只有 Admin 可以管理分类/,
      }),
    ).toBeVisible();
  });

  test("admin can create and rename a category", async ({ page }) => {
    const categoryName = `E2E Category ${Date.now()}`;
    const renamed = `${categoryName} Renamed`;

    await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
    await page.goto("/desk/knowledge/categories");
    await expect(
      page.getByRole("heading", { name: /Category management|分类管理/ }),
    ).toBeVisible();

    await page.getByLabel(/New category name|新分类名称/).fill(categoryName);
    await page.getByRole("button", { name: /Add category|新增分类/ }).click();
    await expect(page.getByText(categoryName)).toBeVisible();

    const row = page
      .locator(".knowledge-category-row")
      .filter({ hasText: categoryName });
    await row
      .getByRole("button", { name: /Rename|重命名/ })
      .first()
      .click();
    await row.getByLabel(/Category name|分类名称/).fill(renamed);
    await row.getByRole("button", { name: /Save|保存/ }).click();
    await expect(page.getByText(renamed)).toBeVisible();
  });
});
