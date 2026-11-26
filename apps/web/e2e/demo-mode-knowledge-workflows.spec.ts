import { expect, type Page, test } from "@playwright/test";
import { demoKnowledgeArticleId } from "./demo-fixtures";
import { expectNoHorizontalOverflow } from "./layout-helpers";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

async function signInAsAdmin(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(demoAdmin.email);
  await page.locator("#password").fill(demoAdmin.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

function observeKnowledgeWrites(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      path.startsWith("/api/v1/knowledge/") &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method())
    ) {
      requests.push(`${request.method()} ${path}`);
    }
  });
  return requests;
}

async function expectDemoActionFeedback(page: Page, locale?: "en" | "zh") {
  const pageLocale =
    locale ??
    ((await page.locator("html").getAttribute("lang")) === "zh-CN"
      ? "zh"
      : "en");
  await expect(
    page.getByRole("status").filter({
      hasText:
        pageLocale === "en"
          ? "This action is unavailable in demo mode."
          : "演示模式下无法执行此操作",
    }),
  ).toBeVisible();
}

test.describe("Demo Mode knowledge management", () => {
  test.skip(process.env.E2E_BUSINESS_READ_ONLY !== "true");

  test("Admin can browse and prepare a new article without saving it", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);
    const writes = observeKnowledgeWrites(page);
    let publishedItems: unknown[] = [];
    await page.route("**/api/v1/knowledge/articles**", async (route) => {
      const url = new URL(route.request().url());
      if (
        route.request().method() !== "GET" ||
        url.pathname !== "/api/v1/knowledge/articles"
      ) {
        await route.continue();
        return;
      }

      const response = await route.fetch();
      const payload = await response.json();
      if (
        url.searchParams.get("publicationState") === "published" &&
        !url.searchParams.has("search") &&
        !url.searchParams.has("categoryId")
      ) {
        const pageNumber = Number(url.searchParams.get("page") ?? "1");
        if (pageNumber === 1) publishedItems = payload.data.items;
        payload.data.items =
          pageNumber === 1
            ? publishedItems.slice(0, 1)
            : publishedItems.slice(1, 2);
        payload.data.pagination = {
          page: pageNumber,
          pageSize: 10,
          totalItems: 11,
          totalPages: 2,
        };
      }
      await route.fulfill({ response, json: payload });
    });

    await page.goto("/desk/knowledge/articles");
    await expect(page.locator(".workspace-demo-indicator")).toHaveText(
      /Demo Mode|演示模式/,
    );
    await expect(
      page.getByRole("link", { name: /New article|新建文章/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: /Publication state|发布状态/ }),
    ).toBeVisible();

    await expect(page.getByText(/Page 1 of 2|第 1\/2 页/)).toBeVisible();
    await page.getByRole("button", { name: /Next|下一页/ }).click();
    await expect(page.getByText(/Page 2 of 2|第 2\/2 页/)).toBeVisible();
    await page.getByRole("button", { name: /Previous|上一页/ }).click();
    await expect(page.getByText(/Page 1 of 2|第 1\/2 页/)).toBeVisible();

    await page.getByRole("button", { name: /Draft|草稿/ }).click();
    await expect(
      page.getByRole("link", { name: "活动导出列缺失（草稿）" }),
    ).toBeVisible();
    await page.locator("#knowledge-articles-search").fill("活动导出列缺失");
    await expect(
      page.getByRole("link", { name: "活动导出列缺失（草稿）" }),
    ).toBeVisible();
    await page.locator("#knowledge-articles-category").click();
    await page.getByRole("option", { name: "演示 · 报表与导出" }).click();
    await expect(
      page.getByRole("link", { name: "活动导出列缺失（草稿）" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Reset|重置/ }).click();
    await page.getByRole("link", { name: /New article|新建文章/ }).click();
    await expect(page).toHaveURL(/\/desk\/knowledge\/articles\/new$/);

    const title = page.getByLabel(/Title|标题/);
    const body = page.getByLabel(/Body \(Markdown\)|正文/);
    const save = page.getByRole("button", { name: /Save draft|保存草稿/ });
    await expect(save).toBeEnabled();

    await save.click();
    await expectDemoActionFeedback(page, "en");
    await expect(
      page.getByText("Check the title, category, and body before saving."),
    ).toHaveCount(0);
    expect(writes).toEqual([]);

    const articleTitle = `Demo article draft ${Date.now()}`;
    const markdown = "## Local preview\n\nThis draft remains in the editor.";
    await title.fill(articleTitle);
    await body.fill(markdown);
    await page.getByRole("tab", { name: /Preview|预览/ }).click();
    await expect(
      page.getByText("This draft remains in the editor.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Edit|编辑/ }).click();
    await expect(title).toHaveValue(articleTitle);
    await expect(body).toHaveValue(markdown);

    await save.focus();
    await page.keyboard.press("Enter");
    await expectDemoActionFeedback(page, "en");
    await expect(title).toHaveValue(articleTitle);
    await expect(body).toHaveValue(markdown);

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expectDemoActionFeedback(page, "zh");
    await expect(page.locator("#kb-title")).toHaveValue(articleTitle);
    await expect(page.locator("#kb-body")).toHaveValue(markdown);

    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    expect(writes).toEqual([]);
  });

  test("eligible publication, archive, restore, and index retry stay blocked", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);
    const writes = observeKnowledgeWrites(page);

    await page.goto(
      `/desk/knowledge/articles/${demoKnowledgeArticleId("workspace-export-wip")}/edit`,
    );
    const publish = page.getByRole("button", {
      name: /Publish saved draft|发布已保存的草稿/,
    });
    await expect(publish).toBeEnabled();
    await publish.click();
    await expectDemoActionFeedback(page, "en");
    await expect(publish).toBeEnabled();

    await page.goto(
      `/desk/knowledge/articles/${demoKnowledgeArticleId("csv-utf8-export")}/edit`,
    );
    const archive = page.getByRole("button", { name: /Archive|归档/ });
    await expect(archive).toBeEnabled();
    await archive.click();
    await expectDemoActionFeedback(page, "en");
    await expect(archive).toBeEnabled();

    await page.goto(
      `/desk/knowledge/articles/${demoKnowledgeArticleId("legacy-report-migration")}/edit`,
    );
    const restore = page.getByRole("button", {
      name: /Restore as draft|恢复为草稿/,
    });
    await expect(restore).toBeEnabled();
    await restore.click();
    await expectDemoActionFeedback(page, "en");
    await expect(restore).toBeEnabled();

    await page.goto(
      `/desk/knowledge/articles/${demoKnowledgeArticleId("invitation-deliverability")}/edit`,
    );
    const retry = page.getByRole("button", { name: /Retry index|重试索引/ });
    await expect(retry).toBeEnabled();
    await retry.click();
    await expectDemoActionFeedback(page, "en");
    await expect(retry).toBeEnabled();

    expect(writes).toEqual([]);
  });

  test("Admin can prepare category changes while referenced categories stay protected", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);

    const unreferencedId = "00000000-0000-4000-8000-000000000004";
    const unreferencedName = "Unused Demo Category";
    await page.route("**/api/v1/knowledge/categories**", async (route) => {
      if (route.request().method() !== "GET") {
        await route.abort();
        return;
      }
      const response = await route.fetch();
      const payload = await response.json();
      const firstCategory = payload.data.items[0];
      if (!firstCategory) throw new Error("The demo category list is empty.");
      payload.data.items.push({
        ...firstCategory,
        id: unreferencedId,
        name: unreferencedName,
        referenceCount: 0,
      });
      await route.fulfill({ response, json: payload });
    });
    const writes = observeKnowledgeWrites(page);

    await page.goto("/desk/knowledge/categories");
    await expect(
      page.getByRole("heading", { name: /Category management|分类管理/ }),
    ).toBeVisible();

    const addName = page.getByLabel(/New category name|新分类名称/);
    const add = page.getByRole("button", { name: /Add category|新增分类/ });
    await add.click();
    await expectDemoActionFeedback(page, "en");
    await expect(
      page.getByText("Enter a category name up to 40 characters."),
    ).toHaveCount(0);

    await addName.fill("A category draft retained in Demo Mode");
    await add.focus();
    await page.keyboard.press("Enter");
    await expectDemoActionFeedback(page, "en");
    await expect(addName).toHaveValue("A category draft retained in Demo Mode");

    const referenceRow = page.locator("li").filter({
      hasText: "演示 · 账户与邀请",
    });
    await expect(
      referenceRow.getByRole("button", { name: /Delete|删除/ }),
    ).toBeDisabled();

    const categoryRow = page
      .locator("li")
      .filter({ hasText: unreferencedName });
    const deleteButton = categoryRow.getByRole("button", {
      name: /Delete|删除/,
    });
    await expect(deleteButton).toBeEnabled();
    await deleteButton.click();
    await expect(categoryRow.getByRole("status")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toHaveCount(1);
    await expect(categoryRow).toBeVisible();

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(categoryRow.getByRole("status")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await page
      .getByRole("button", { name: /Switch to English|切换到英文/ })
      .click();
    await expect(categoryRow.getByRole("status")).toHaveText(
      "This action is unavailable in demo mode.",
    );

    const renameRow = page.locator("li").filter({
      hasText: "演示 · 账户与邀请",
    });
    await renameRow.getByRole("button", { name: /Rename|重命名/ }).click();
    const renameName = page.getByLabel("Category name", { exact: true });
    const renameFormRow = page
      .getByRole("listitem")
      .filter({ has: renameName });
    await renameName.fill("Renamed category draft");
    await renameName.press("Enter");
    await expect(renameFormRow.getByRole("status")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toHaveCount(2);
    await expect(renameName).toHaveValue("Renamed category draft");

    await expect(renameFormRow.getByRole("status")).toHaveText(
      "This action is unavailable in demo mode.",
    );

    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Category management|分类管理/ }),
    ).toBeVisible();
    const demoActionFeedbackText =
      /This action is unavailable in demo mode\.|演示模式下无法执行此操作/;
    const clickRenameRow = page.locator("li").filter({
      hasText: "演示 · 账户与邀请",
    });
    await expect(
      clickRenameRow
        .getByRole("status")
        .filter({ hasText: demoActionFeedbackText }),
    ).toHaveCount(0);
    await clickRenameRow.getByRole("button", { name: /Rename|重命名/ }).click();
    const clickRenameName = page.getByLabel("Category name", { exact: true });
    const clickRenameFormRow = page
      .getByRole("listitem")
      .filter({ has: clickRenameName });
    await clickRenameName.fill("Renamed category draft by click");
    await expect(
      clickRenameFormRow.getByRole("status").filter({
        hasText: demoActionFeedbackText,
      }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: /^Save$|^保存$/ }).click();
    await expect(clickRenameFormRow.getByRole("status")).toContainText(
      demoActionFeedbackText,
    );
    await expect(clickRenameName).toHaveValue(
      "Renamed category draft by click",
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    expect(writes).toEqual([]);
  });
});
