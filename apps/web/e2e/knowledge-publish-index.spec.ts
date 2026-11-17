import { expect, type Page, test } from "@playwright/test";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

const demoAgent = {
  email: "chen.mu@supportdesk.example",
  password: "support-demo",
} as const;

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

test.describe("knowledge publication and indexing", () => {
  test("admin publishes public knowledge and staff can read it after indexing", async ({
    browser,
    page,
  }) => {
    test.setTimeout(180_000);
    await page.waitForTimeout(10_000);

    const token = `KB-E2E-${Date.now()}`;
    const title = `Playwright public knowledge ${token}`;
    const body = `## Searchable section\n\nThis article documents ${token} for browser indexing.`;

    await signIn(page, demoAdmin.email, demoAdmin.password);
    await expect(page).toHaveURL(/\/desk\/overview$/);
    await page.goto("/desk/knowledge/articles/new");

    await page.getByLabel(/Title|标题/).fill(title);
    await page.locator("#kb-category").click();
    await page.getByRole("option").first().click();
    await page.getByLabel(/Body \(Markdown\)|正文/).fill(body);
    await page.getByRole("button", { name: /Save draft|保存草稿/ }).click();
    await expect(page).toHaveURL(
      /\/desk\/knowledge\/articles\/[0-9a-f-]+\/edit$/,
    );

    await page
      .getByRole("button", { name: /Publish saved draft|发布已保存草稿/ })
      .click();
    await expect(
      page.getByText(/saved draft was published|已发布已保存的草稿/),
    ).toBeVisible();

    const indexedPattern =
      /indexed for AI retrieval|当前公开版本已可供 AI 检索|The current Public release is indexed/;
    await expect(page.getByText(indexedPattern)).toBeVisible({
      timeout: 90_000,
    });

    const agentContext = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1440, height: 1000 },
    });
    const agentPage = await agentContext.newPage();
    await signIn(agentPage, demoAgent.email, demoAgent.password);
    await expect(agentPage).toHaveURL(/\/desk\/overview$/);
    await agentPage.goto("/desk/knowledge/articles");
    await agentPage.locator("#knowledge-articles-search").fill(token);
    await expect(agentPage.getByRole("link", { name: title })).toBeVisible({
      timeout: 30_000,
    });
    await agentPage.getByRole("link", { name: title }).click();
    await expect(agentPage.getByRole("heading", { name: title })).toBeVisible();
    await expect(
      agentPage.locator("main article p").getByText(token),
    ).toBeVisible();
    await agentContext.close();

    await page.goto("/desk/knowledge/articles");
    await page.locator("#knowledge-articles-search").fill(token);
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  });
});
