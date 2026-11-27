import { expect, type Page, test } from "@playwright/test";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(demoAdmin.email);
  await page.locator("#password").fill(demoAdmin.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test("a failed index poll cannot replace an Admin's published article", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/desk/knowledge/articles");

  const articleLink = page.getByRole("list").getByRole("link").first();
  await expect(articleLink).toBeVisible();
  const articlePath = await articleLink.getAttribute("href");
  if (!articlePath)
    throw new Error("Published article link is missing its path");
  const articleId = articlePath.match(
    /\/desk\/knowledge\/articles\/([^/]+)/,
  )?.[1];
  if (!articleId) throw new Error("Published article link is missing its ID");

  let detailRequests = 0;
  await page.route(
    `**/api/v1/knowledge/articles/${articleId}`,
    async (route) => {
      detailRequests += 1;
      if (detailRequests === 1) {
        const response = await route.fetch();
        const body = (await response.json()) as {
          data: { indexing: { status: string } };
        };
        body.data.indexing.status = "processing";
        await route.fulfill({ response, json: body });
        return;
      }

      const requestId = "knowledge-read-index-poll-failure";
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

  await page.goto(articlePath);
  const publishedArticle = page.locator("main article");
  await expect(publishedArticle).toBeVisible();
  const title = await publishedArticle.locator("h1").textContent();
  expect(title).toBeTruthy();

  await page.waitForTimeout(3_500);

  await expect(publishedArticle).toBeVisible();
  await expect(publishedArticle.locator("h1")).toHaveText(title ?? "");
  expect(detailRequests).toBe(1);
});
