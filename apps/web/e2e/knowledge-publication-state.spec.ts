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
  test("admin combines state with search, category, locale and reset", {
    tag: "@smoke",
  }, async ({ browser, page }) => {
    test.setTimeout(120_000);
    const token = `KB-STATE-${Date.now()}`;
    const title =
      `Playwright ${token} ${"long breadcrumb title ".repeat(6)}`.slice(0, 120);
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

    const editBreadcrumb = page.getByRole("navigation", {
      name: /Breadcrumb|面包屑/,
    });
    await expect(
      editBreadcrumb.getByRole("link", { name: title }),
    ).toBeVisible();
    await page.setViewportSize({ width: 420, height: 920 });
    await expectNoHorizontalOverflow(page, 420);
    await page.setViewportSize({ width: 1280, height: 720 });

    await page.goto("/desk/knowledge/articles");
    const stateGroup = page.getByRole("group", {
      name: /Publication state|发布状态/,
    });
    const publishedState = stateGroup.getByRole("button", {
      name: /Published|已发布/,
    });
    const draftState = stateGroup.getByRole("button", { name: /Draft|草稿/ });
    const archivedState = stateGroup.getByRole("button", {
      name: /Archived|已归档/,
    });
    const search = page.locator("#knowledge-articles-search");
    const categorySelect = page.locator("#knowledge-articles-category");
    const reset = page.locator("#knowledge-articles-reset");

    await expect(stateGroup).toBeVisible();
    await expect(stateGroup.getByRole("button")).toHaveCount(3);
    await expect(stateGroup.getByRole("button").nth(0)).toHaveText(
      /Published|已发布/,
    );
    await expect(stateGroup.getByRole("button").nth(1)).toHaveText(
      /Draft|草稿/,
    );
    await expect(stateGroup.getByRole("button").nth(2)).toHaveText(
      /Archived|已归档/,
    );
    await expect(publishedState).toHaveAttribute("aria-pressed", "true");
    await expect(categorySelect).toContainText(/All categories|全部分类/);
    await expect(reset).toBeDisabled();

    await search.fill(token);
    await expect(
      page.getByRole("heading", {
        name: /No matching articles|没有匹配的文章/,
      }),
    ).toBeVisible();

    await draftState.click();
    await expect(draftState).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: title })).toBeVisible();
    await expect(search).toHaveValue(token);
    await expect(reset).toBeEnabled();

    await categorySelect.click();
    await page.getByRole("option", { name: categoryName }).click();
    await expect(categorySelect).toContainText(categoryName);
    await expect(page.getByRole("link", { name: title })).toBeVisible();

    await search.fill(`missing-${token}`);
    await expect(
      page.getByRole("heading", {
        name: /No matching articles|没有匹配的文章/,
      }),
    ).toBeVisible();
    await expect(categorySelect).toContainText(categoryName);
    await expect(draftState).toHaveAttribute("aria-pressed", "true");

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(search).toHaveValue(`missing-${token}`);
    await expect(draftState).toHaveAttribute("aria-pressed", "true");
    await expect(categorySelect).toContainText(categoryName);

    await page.setViewportSize({ width: 420, height: 920 });
    await expect(categorySelect).toBeVisible();
    await expect(stateGroup).toBeVisible();
    await expect(reset).toBeEnabled();
    const categoryBox = await categorySelect.boundingBox();
    const stateBox = await stateGroup.boundingBox();
    const searchBox = await search.boundingBox();
    expect(categoryBox).not.toBeNull();
    expect(stateBox).not.toBeNull();
    expect(searchBox).not.toBeNull();
    if (categoryBox && stateBox && searchBox) {
      expect(
        categoryBox.y < searchBox.y ||
          (Math.abs(categoryBox.y - searchBox.y) < 4 &&
            categoryBox.x < searchBox.x),
      ).toBe(true);
      expect(stateBox.y).toBeGreaterThan(searchBox.y);
    }
    await expectNoHorizontalOverflow(page, 420);

    await reset.click();
    await expect(publishedState).toHaveAttribute("aria-pressed", "true");
    await expect(search).toHaveValue("");
    await expect(categorySelect).toContainText(/All categories|全部分类/);
    await expect(reset).toBeDisabled();

    await archivedState.click();
    await expect(archivedState).toHaveAttribute("aria-pressed", "true");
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
    await expect(
      agentPage.locator("#knowledge-articles-category"),
    ).toBeVisible();
    await expect(
      agentPage.locator("[id^=knowledge-articles-state-]"),
    ).toHaveCount(0);
    await agentContext.close();
  });
});
