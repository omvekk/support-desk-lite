import { expect, type Page, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./layout-helpers";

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
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test.describe("knowledge article publication-state filter", () => {
  test("admin combines state with search, category, locale and reset", async ({
    browser,
    page,
  }) => {
    test.setTimeout(120_000);
    const token = `KB-STATE-${Date.now()}`;
    const title = `Playwright state draft ${token}`;
    const body = `Draft body ${token}`;

    await signIn(page, demoAdmin.email, demoAdmin.password);
    await page.goto("/desk/knowledge/articles/new");

    await page.getByLabel(/Title|标题/).fill(title);
    await page.locator("#kb-category").click();
    const categoryOption = page.getByRole("option").first();
    const categoryName = (await categoryOption.textContent())?.trim() ?? "";
    expect(categoryName).not.toBe("");
    await categoryOption.click();
    await page.getByLabel(/Body \(Markdown\)|正文/).fill(body);
    await page.getByRole("button", { name: /Save draft|保存草稿/ }).click();
    await expect(page).toHaveURL(
      /\/desk\/knowledge\/articles\/[0-9a-f-]+\/edit$/,
    );

    await page.goto("/desk/knowledge/articles");
    const stateSelect = page.locator("#knowledge-articles-state");
    const search = page.locator("#knowledge-articles-search");
    await expect(stateSelect).toBeVisible();
    await expect(stateSelect).toContainText(/Published|已发布/);
    await expect(stateSelect).toHaveAccessibleName(
      /Publication state|发布状态/,
    );

    await search.fill(token);
    await expect(
      page.getByRole("heading", {
        name: /No matching articles|没有匹配的文章/,
      }),
    ).toBeVisible();

    await stateSelect.click();
    await expect(page.getByRole("option")).toHaveCount(3);
    await expect(page.getByRole("option").nth(0)).toHaveText(
      /Published|已发布/,
    );
    await expect(page.getByRole("option").nth(1)).toHaveText(/Draft|草稿/);
    await expect(page.getByRole("option").nth(2)).toHaveText(/Archived|已归档/);
    await page.getByRole("option", { name: /Draft|草稿/ }).click();

    await expect(page.getByRole("link", { name: title })).toBeVisible();
    await expect(search).toHaveValue(token);
    await expect(stateSelect).toContainText(/Draft|草稿/);

    const categoryFilter = page.getByRole("button", { name: categoryName });
    await categoryFilter.click();
    await expect(categoryFilter).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: title })).toBeVisible();

    await search.fill(`missing-${token}`);
    await expect(
      page.getByRole("heading", {
        name: /No matching articles|没有匹配的文章/,
      }),
    ).toBeVisible();
    await expect(categoryFilter).toHaveAttribute("aria-pressed", "true");
    await expect(stateSelect).toContainText(/Draft|草稿/);

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(search).toHaveValue(`missing-${token}`);
    await expect(stateSelect).toContainText("草稿");
    await expect(categoryFilter).toHaveAttribute("aria-pressed", "true");

    await page.setViewportSize({ width: 420, height: 920 });
    await expect(stateSelect).toBeVisible();
    await expect(stateSelect).toBeEnabled();
    const stateBox = await stateSelect.boundingBox();
    const searchBox = await search.boundingBox();
    expect(stateBox).not.toBeNull();
    expect(searchBox).not.toBeNull();
    if (stateBox && searchBox) {
      expect(
        stateBox.y < searchBox.y ||
          (Math.abs(stateBox.y - searchBox.y) < 4 && stateBox.x < searchBox.x),
      ).toBe(true);
    }
    await expectNoHorizontalOverflow(page, 420);

    await page.getByRole("button", { name: /Reset filters|重置筛选/ }).click();
    await expect(stateSelect).toContainText("已发布");
    await expect(search).toHaveValue("");
    await expect(
      page.getByRole("button", { name: /All categories|全部分类/ }),
    ).toHaveAttribute("aria-pressed", "true");

    await stateSelect.click();
    await page.getByRole("option", { name: /Archived|已归档/ }).click();
    await expect(stateSelect).toContainText("已归档");
    await expect(
      page.getByRole("link", { name: "复制旧项目报表设置" }),
    ).toBeVisible();

    const agentContext = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1440, height: 1000 },
    });
    const agentPage = await agentContext.newPage();
    await signIn(agentPage, demoAgent.email, demoAgent.password);
    await agentPage.goto("/desk/knowledge/articles");
    await expect(agentPage.locator("#knowledge-articles-search")).toBeVisible();
    await expect(agentPage.locator("#knowledge-articles-state")).toHaveCount(0);
    await agentContext.close();
  });
});
