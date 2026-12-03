import { type Browser, expect, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";

const apiOrigin = "http://127.0.0.1:4410";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function selectOption(page: Page, label: string, optionLabel: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
}

async function selectedOption(page: Page, label: string) {
  return (
    (await page.getByRole("combobox", { name: label }).textContent())?.trim() ??
    ""
  ).replace("▼", "");
}

const chineseCategoryLabels: Record<string, string> = {
  "Account & login": "账户与登录",
  "Product usage": "功能使用",
  "Technical issue": "技术故障",
  "Billing & payments": "账单与支付",
  "Feature request": "功能建议",
  Other: "其他",
};

const chinesePriorityLabels: Record<string, string> = {
  Low: "低",
  Medium: "中",
  High: "高",
};

async function openAsAdmin(browser: Browser) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto("/desk/tickets");
  return { context, page };
}

test("Customer and Admin lists keep their scope, filters, paging, and locale", {
  tag: "@smoke",
}, async ({ createTicketSubject, browser, page }) => {
  test.setTimeout(90_000);
  const pageSubject = createTicketSubject("Ticket list pagination check");
  // The previous production journey authenticates two identities. Let the
  // shared Better Auth per-IP window expire before this test starts.
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await expect(page).toHaveURL(/\/portal\/tickets$/);

  await page.getByRole("link", { name: "Create ticket" }).click();
  await page.getByLabel("Subject").fill(pageSubject);
  await page
    .getByLabel("Description")
    .fill("This ticket verifies list filtering and stable pagination.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  await page.getByRole("link", { name: "Back to my tickets" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets$/);

  const extraSubjects = Array.from({ length: 10 }, (_, index) =>
    createTicketSubject(`Ticket list overflow ${index + 1}`),
  );
  const writes = await page.evaluate(
    async ({ apiUrl, subjects }) => {
      const statuses: number[] = [];
      for (const subject of subjects) {
        const response = await fetch(`${apiUrl}/api/v1/tickets`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject,
            description:
              "This fixture checks ticket list pagination and counts.",
          }),
        });
        statuses.push(response.status);
      }
      return statuses;
    },
    { apiUrl: apiOrigin, subjects: extraSubjects },
  );
  expect(writes).toEqual(extraSubjects.map(() => 201));
  await page.reload();

  await expect(page.getByRole("heading", { name: "My tickets" })).toBeVisible();
  await expect(page.getByLabel("Search tickets")).toBeVisible();
  expect(await page.getByLabel("Category").count()).toBe(0);
  expect(await page.getByLabel("Priority").count()).toBe(0);
  expect(await page.getByLabel("Assignee").count()).toBe(0);
  await expect(page.getByText(extraSubjects[9] ?? "")).toBeVisible();
  await expect(page.getByText(pageSubject)).not.toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-list-customer-en-desktop.png",
    fullPage: true,
  });
  const searchInput = page.getByLabel("Search tickets");
  await searchInput.focus();
  const searchFocusStyles = await searchInput.evaluate((input) => {
    const styles = getComputedStyle(input);
    return {
      outlineStyle: styles.outlineStyle,
      boxShadow: styles.boxShadow,
    };
  });
  expect(searchFocusStyles.outlineStyle).toBe("none");
  expect(searchFocusStyles.boxShadow.match(/0px 0px 0px 3px/g)).toHaveLength(1);
  await page.screenshot({
    path: "test-results/ticket-list-customer-search-focused.png",
    fullPage: true,
  });
  await searchInput.blur();

  const openFilter = page.getByRole("button", { name: /^Open\b/ });
  await openFilter.click();
  await expect(openFilter).toHaveAttribute("aria-pressed", "true");
  const nextPage = page.getByRole("button", { name: "Next page" });
  await expect(nextPage).toBeEnabled();
  await nextPage.click();
  await expect(page.getByText(pageSubject)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Previous page" }),
  ).toBeEnabled();
  await page.getByLabel("Search tickets").fill(pageSubject);
  await expect(page.getByText(pageSubject)).toBeVisible();
  await expect(page.locator(".ticket-list-portal-row")).toHaveCount(1);
  await expect(page.getByLabel("Search tickets")).toHaveValue(pageSubject);
  await page.route("**/api/v1/tickets?*", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.searchParams.get("search") === "preserve input") {
      await route.abort();
      return;
    }
    await route.continue();
  });
  await page.getByLabel("Search tickets").fill("preserve input");
  await expect(page.locator('.ticket-list-state[role="alert"]')).toContainText(
    "Could not load your tickets",
  );
  await expect(page.getByLabel("Search tickets")).toHaveValue("preserve input");
  await page.unroute("**/api/v1/tickets?*");
  await page.getByLabel("Search tickets").fill(pageSubject);
  await expect(page.getByText(pageSubject)).toBeVisible();
  await page.screenshot({
    path: "test-results/ticket-list-customer-page-2.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "test-results/ticket-list-customer-en-narrow.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByLabel("Search tickets").fill("");
  const closedFilter = page.getByRole("button", { name: /^Closed\b/ });
  await closedFilter.click();
  await expect(
    page.getByText("可以把旧项目的报表复制到新项目吗？", { exact: true }),
  ).toBeVisible();
  await expect(closedFilter).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Search tickets").fill(pageSubject);
  await expect(
    page.getByRole("heading", { name: "No tickets match these filters" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: "我的工单" })).toBeVisible();
  await expect(page.getByLabel("搜索工单")).toHaveValue(pageSubject);
  expect(await page.getByLabel("分类").count()).toBe(0);
  expect(await page.getByLabel("优先级").count()).toBe(0);
  expect(await page.getByLabel("负责人").count()).toBe(0);
  const closedFilterZh = page.getByRole("button", { name: /^已关闭/ });
  await closedFilterZh.click();
  await expect(closedFilterZh).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "没有符合这些筛选条件的工单" }),
  ).toBeVisible();
  await expect(page.getByLabel("搜索工单")).toHaveValue(pageSubject);
  await expect(closedFilterZh).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "清除筛选" })).toHaveCount(0);
  await page.getByRole("button", { name: "重置", exact: true }).click();
  await expect(page.getByLabel("搜索工单")).toHaveValue("");
  await expect(page.getByRole("button", { name: "全部" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({
    path: "test-results/ticket-list-customer-zh-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "下一页" }).click();
  await expect(page.getByText(pageSubject)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "test-results/ticket-list-customer-zh-narrow.png",
    fullPage: true,
  });

  const admin = await openAsAdmin(browser);
  await expect(
    admin.page.getByRole("heading", { name: "Tickets" }),
  ).toBeVisible();
  await admin.page.getByLabel("Search tickets").fill("CSV 导出");
  const seededAdminRow = admin.page
    .locator(".ticket-list-table tbody tr")
    .filter({ hasText: "CSV 导出后中文列名显示乱码" });
  await expect(seededAdminRow).toHaveCount(1);
  await expect(seededAdminRow.locator("td").nth(2)).toContainText("林知夏");
  await expect(seededAdminRow.locator("td").nth(4)).toContainText("Medium");
  await admin.page.getByLabel("Search tickets").fill("");
  await expect(admin.page.getByLabel("Search tickets")).toBeVisible();
  await expect(admin.page.getByLabel("Category")).toBeVisible();
  await expect(admin.page.getByLabel("Priority")).toBeVisible();
  const listFilterGeometry = await admin.page.evaluate(() => {
    const category = document
      .querySelector("#ticket-list-category")
      ?.getBoundingClientRect();
    const priority = document
      .querySelector("#ticket-list-priority")
      ?.getBoundingClientRect();
    return category && priority
      ? {
          categoryX: category.x,
          categoryY: category.y,
          categoryWidth: category.width,
          categoryHeight: category.height,
          priorityX: priority.x,
          priorityY: priority.y,
          priorityWidth: priority.width,
          priorityHeight: priority.height,
        }
      : null;
  });
  expect(listFilterGeometry).not.toBeNull();
  expect(listFilterGeometry?.categoryHeight).toBe(
    listFilterGeometry?.priorityHeight,
  );
  expect(listFilterGeometry?.categoryHeight).toBe(38);
  expect(listFilterGeometry?.categoryY).toBe(listFilterGeometry?.priorityY);
  expect(listFilterGeometry?.categoryWidth).toBe(
    listFilterGeometry?.priorityWidth,
  );
  await expect(
    admin.page.getByRole("combobox", { name: "Assignee" }),
  ).toBeVisible();
  await expect(admin.page.getByText("All authorized tickets")).toBeVisible();
  await expect(admin.page.locator(".ticket-list-page-head p")).toHaveCount(0);
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-en-desktop.png",
    fullPage: true,
  });
  await admin.page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      admin.page
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await admin.page
      .locator(".desk-topbar__current")
      .evaluate((title) => title.getBoundingClientRect().height),
  ).toBeLessThanOrEqual(20);
  expect(
    await admin.page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-en-narrow.png",
    fullPage: true,
  });
  await admin.page.setViewportSize({ width: 1440, height: 1000 });
  await admin.page.getByLabel("Search tickets").fill(pageSubject);
  const filteredAdminRow = admin.page
    .locator(".ticket-list-table tbody tr")
    .filter({ hasText: pageSubject });
  await expect(filteredAdminRow).toHaveCount(1);
  const categoryLabel =
    (await filteredAdminRow.locator("td").nth(3).textContent())?.trim() ?? "";
  const priorityLabel =
    (await filteredAdminRow.locator("td").nth(4).textContent())?.trim() ?? "";
  const assigneeCell = filteredAdminRow.locator("td").nth(6);
  const assigneeName =
    (await assigneeCell.locator(".ticket-list-person > span").count()) > 1
      ? ((
          await assigneeCell
            .locator(".ticket-list-person > span")
            .nth(1)
            .textContent()
        )?.trim() ?? "")
      : "Unassigned";
  await selectOption(admin.page, "Category", categoryLabel);
  await selectOption(admin.page, "Priority", priorityLabel);
  await selectOption(admin.page, "Assignee", assigneeName);
  await expect(filteredAdminRow).toHaveCount(1);
  const selectedCategory = await selectedOption(admin.page, "Category");
  const selectedPriority = await selectedOption(admin.page, "Priority");
  const selectedAssignee = await selectedOption(admin.page, "Assignee");
  expect(selectedAssignee).toBe(assigneeName);
  await admin.page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      admin.page
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await admin.page
      .locator(".desk-topbar__current")
      .evaluate((title) => title.getBoundingClientRect().height),
  ).toBeLessThanOrEqual(20);
  expect(
    await admin.page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-filtered-en-narrow.png",
    fullPage: true,
  });
  await admin.page.setViewportSize({ width: 1440, height: 1000 });
  await admin.page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(admin.page.getByRole("heading", { name: "工单" })).toBeVisible();
  await expect(admin.page.getByLabel("搜索工单")).toHaveValue(pageSubject);
  await expect(
    admin.page.getByRole("combobox", { name: "分类" }),
  ).toContainText(chineseCategoryLabels[selectedCategory]);
  await expect(
    admin.page.getByRole("combobox", { name: "优先级" }),
  ).toContainText(chinesePriorityLabels[selectedPriority]);
  await expect(
    admin.page.getByRole("combobox", { name: "负责人" }),
  ).toContainText(
    selectedAssignee === "Unassigned" ? "未分配" : selectedAssignee,
  );
  await expect(admin.page.getByText(pageSubject)).toBeVisible();
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-filtered-zh-desktop.png",
    fullPage: true,
  });
  await admin.page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      admin.page
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await admin.page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await admin.page.screenshot({
    path: "test-results/ticket-list-admin-zh-narrow.png",
    fullPage: true,
  });
  await admin.context.close();

  const agentContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const agentPage = await agentContext.newPage();
  await signIn(agentPage, "chen.mu@supportdesk.example", "support-demo");
  await expect(agentPage).toHaveURL(/\/desk\/overview$/);
  await agentPage.goto("/desk/tickets");
  await expect(agentPage).toHaveURL(/\/desk\/tickets$/);
  await expect(
    agentPage.getByText("Only tickets assigned to you"),
  ).toBeVisible();
  await expect(agentPage.getByText("Only my assigned tickets")).toHaveCount(0);
  await expect(
    agentPage.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();
  await expect(agentPage.getByLabel("Search tickets")).toBeVisible();
  await expect(agentPage.getByLabel("Category")).toBeVisible();
  await expect(agentPage.getByLabel("Priority")).toBeVisible();
  expect(
    await agentPage.getByRole("combobox", { name: "Assignee" }).count(),
  ).toBe(0);
  await expect(
    agentPage
      .locator(".ticket-list-table tbody tr")
      .first()
      .locator("td")
      .nth(6),
  ).toContainText("陈牧");
  await agentPage.screenshot({
    path: "test-results/ticket-list-agent-en-desktop.png",
    fullPage: true,
  });
  await agentPage.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      agentPage
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await agentPage
      .locator(".desk-topbar__current")
      .evaluate((title) => title.getBoundingClientRect().height),
  ).toBeLessThanOrEqual(20);
  expect(
    await agentPage.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await agentPage.screenshot({
    path: "test-results/ticket-list-agent-en-narrow.png",
    fullPage: true,
  });
  await agentPage.setViewportSize({ width: 1440, height: 1000 });
  const agentRow = agentPage.locator(".ticket-list-table tbody tr").first();
  const agentSubject =
    (await agentRow.locator("td").nth(1).textContent())?.trim() ?? "";
  const agentCategory =
    (await agentRow.locator("td").nth(3).textContent())?.trim() ?? "";
  const agentPriority =
    (await agentRow.locator("td").nth(4).textContent())?.trim() ?? "";
  await agentPage.getByLabel("Search tickets").fill(agentSubject);
  await selectOption(agentPage, "Category", agentCategory);
  await selectOption(agentPage, "Priority", agentPriority);
  await expect(
    agentPage
      .locator(".ticket-list-table tbody tr")
      .filter({ hasText: agentSubject }),
  ).toHaveCount(1);
  await agentPage.getByRole("button", { name: /^Waiting Customer\b/ }).click();
  await expect(
    agentPage.getByRole("heading", { name: "No tickets match these filters" }),
  ).toBeVisible();
  await agentPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(
    agentPage.getByRole("heading", { name: "没有符合这些筛选条件的工单" }),
  ).toBeVisible();
  await expect(agentPage.getByLabel("搜索工单")).toHaveValue(agentSubject);
  await expect(agentPage.getByRole("button", { name: "清除筛选" })).toHaveCount(
    0,
  );
  await agentPage.getByRole("button", { name: "重置", exact: true }).click();
  await expect(agentPage.getByLabel("搜索工单")).toHaveValue("");
  await agentPage.screenshot({
    path: "test-results/ticket-list-agent-zh-desktop.png",
    fullPage: true,
  });
  await agentPage.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      agentPage
        .locator("#desk-sidebar")
        .evaluate((sidebar) => sidebar.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  expect(
    await agentPage.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await agentPage.screenshot({
    path: "test-results/ticket-list-agent-zh-narrow.png",
    fullPage: true,
  });
  await agentContext.close();
});
