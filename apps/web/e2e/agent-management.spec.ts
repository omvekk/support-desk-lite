import { expect, test } from "@playwright/test";
import { authFixture, ticketAdminFixture } from "./auth-fixture";

const apiOrigin = "http://127.0.0.1:4410";

async function signIn(
  page: import("@playwright/test").Page,
  email: string,
  password: string,
) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test("Admin can search and filter Agent accounts in the responsive bilingual workspace", async ({
  browser,
}) => {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);

  const navigationEntry = page.getByRole("link", { name: "Agent management" });
  await expect(navigationEntry).toBeVisible();
  await navigationEntry.click();
  await expect(page).toHaveURL(/\/desk\/agents$/);
  await expect(
    page.getByRole("heading", { name: "Agent management", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Filter Agents by status" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "All", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".agent-account-table")).toBeVisible();
  await expect(page.locator(".agent-account-mobile")).toBeHidden();

  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill("chen.mu");
  await expect(
    page
      .locator(".agent-account-table")
      .getByText("chen.mu@supportdesk.example", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Active", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Active", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await search.fill("no-agent-matches-this");
  await expect(
    page.getByRole("heading", { name: "No Agents match these filters" }),
  ).toBeVisible();
  await search.fill("");
  await expect(
    page
      .locator(".agent-account-table")
      .getByText("chen.mu@supportdesk.example", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Active", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: "客服管理", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "搜索客服" }),
  ).toHaveAttribute("placeholder", "按姓名或登录邮箱搜索");
  await expect(
    page.getByRole("button", { name: "已启用", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { name: "Agent management", level: 1 }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".agent-account-table")).toBeHidden();
  const mobileList = page.locator(".agent-account-mobile");
  await expect(mobileList).toBeVisible();
  const agentCard = mobileList.locator(".agent-account-card").filter({
    hasText: "chen.mu@supportdesk.example",
  });
  await expect(agentCard).toBeVisible();
  await expect(agentCard).toContainText("陈牧");
  await expect(agentCard.locator(".agent-account-actions")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: "客服管理", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "搜索客服" }),
  ).toHaveAttribute("placeholder", "按姓名或登录邮箱搜索");
  await expect(
    page.getByRole("button", { name: "已启用", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { name: "Agent management", level: 1 }),
  ).toBeVisible();
  await context.close();
});

test("an empty Agent directory has a distinct empty state", async ({
  page,
}) => {
  await page.route("**/api/v1/agents**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { items: [] },
        meta: { requestId: "agent-management-empty-directory" },
      }),
    }),
  );
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");
  await expect(
    page.getByRole("heading", { name: "No Agent accounts yet" }),
  ).toBeVisible();
});

test("Agent loading state is localized on desktop and narrow screens", async ({
  browser,
}) => {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.route("**/api/v1/agents**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { items: [] },
        meta: { requestId: "agent-management-loading" },
      }),
    });
  });

  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");
  await expect(page.getByRole("status")).toContainText(
    "Loading Agent accounts…",
  );
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("status")).toContainText("正在加载客服账号…");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("status")).toContainText("正在加载客服账号…");
  await expect(
    page.getByRole("heading", { name: "还没有客服账号" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await context.close();
});

test("Agent list error can be retried and is localized on desktop and narrow screens", async ({
  browser,
}) => {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  let requests = 0;
  await page.route("**/api/v1/agents**", async (route) => {
    requests += 1;
    if (requests === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Agent service is unavailable",
          },
          meta: { requestId: "agent-management-retry" },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { items: [] },
        meta: { requestId: "agent-management-recovered" },
      }),
    });
  });

  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");
  await expect(
    page.getByRole("heading", { name: "Agent accounts could not be loaded" }),
  ).toBeVisible();
  await expect(
    page.locator(".agent-management-error [role=alert]"),
  ).toContainText("The account service could not be reached.");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: "暂时无法读取客服列表" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.locator(".agent-management-error [role=alert]"),
  ).toContainText("无法连接到账号服务。请检查网络后重试。");
  await page.getByRole("button", { name: "重试" }).click();
  await expect(
    page.getByRole("heading", { name: "还没有客服账号" }),
  ).toBeVisible();
  expect(requests).toBe(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await context.close();
});

test("Agent has no Agent Management entry and direct access is denied by the page and API", async ({
  page,
}) => {
  await signIn(page, authFixture.email, authFixture.password);
  await expect(
    page.getByRole("link", { name: "Agent management" }),
  ).toHaveCount(0);

  const apiStatus = await page.evaluate(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/agents`, {
      credentials: "include",
    });
    return response.status;
  }, apiOrigin);
  expect(apiStatus).toBe(403);

  await page.goto("/desk/agents");
  await expect(page).toHaveURL(/\/desk\/agents$/);
  await expect(
    page.getByRole("heading", { name: "Agent management is unavailable" }),
  ).toBeVisible();
});

test("Admin in public read-only mode has no entry and cannot open the directory page", async ({
  page,
}) => {
  await page.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const payload = (await response.json()) as {
      data: { businessWritesAllowed: boolean };
    };
    await route.fulfill({
      response,
      body: JSON.stringify({
        ...payload,
        data: { ...payload.data, businessWritesAllowed: false },
      }),
    });
  });

  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(
    page.getByRole("link", { name: "Agent management" }),
  ).toHaveCount(0);
  await page.goto("/desk/agents");
  await expect(
    page.getByRole("heading", { name: "Agent management is unavailable" }),
  ).toBeVisible();
});
