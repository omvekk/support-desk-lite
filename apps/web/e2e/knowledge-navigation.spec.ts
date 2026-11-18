import { expect, type Page, test } from "@playwright/test";
import { demoKnowledgeArticleId } from "./demo-fixtures";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

const articleTitle = "CSV 导出与 Excel 中文列名";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(demoAdmin.email);
  await page.locator("#password").fill(demoAdmin.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test.describe("knowledge navigation", () => {
  test("breadcrumbs link back through knowledge levels", async ({ page }) => {
    const articleId = demoKnowledgeArticleId("csv-utf8-export");

    await signIn(page);
    await page.goto("/desk/knowledge/articles");

    const breadcrumb = page.getByRole("navigation", {
      name: /Breadcrumb|面包屑/,
    });
    await expect(
      breadcrumb.getByRole("link", { name: /Knowledge|知识库/ }),
    ).toBeVisible();
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(
      /Articles|文章/,
    );

    await page.goto(`/desk/knowledge/articles/${articleId}/edit`);
    await expect(
      breadcrumb.getByRole("link", { name: articleTitle }),
    ).toBeVisible();
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(
      /Edit article|编辑文章/,
    );

    await breadcrumb.getByRole("link", { name: articleTitle }).click();
    await expect(page).toHaveURL(
      new RegExp(`/desk/knowledge/articles/${articleId}$`),
    );
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(
      articleTitle,
    );

    await breadcrumb.getByRole("link", { name: /Articles|文章/ }).click();
    await expect(page).toHaveURL(/\/desk\/knowledge\/articles$/);

    await page.goto("/desk/knowledge/categories");
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(
      /Categories|分类管理/,
    );
    await breadcrumb.getByRole("link", { name: /Knowledge|知识库/ }).click();
    await expect(page).toHaveURL(/\/desk\/knowledge\/articles$/);
  });
});
