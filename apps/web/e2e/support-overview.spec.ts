import { expect, type Page, test } from "@playwright/test";
import { authFixture, ticketAdminFixture } from "./auth-fixture";

const adminTicket = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  number: "SD-1042",
  subject: "Export report timeout stays in its original language",
  customerName: "Lin Zhixia",
  status: "open",
  priority: "high",
  updatedAt: "2026-11-03T09:45:00.000Z",
};

const agentTicket = {
  ...adminTicket,
  id: "123e4567-e89b-42d3-a456-426614174001",
  number: "SD-1043",
  subject: "Agent assigned report timeout",
  status: "in_progress",
};

type OverviewRole = "agent" | "admin";
type OverviewMode = "loading" | "populated" | "empty" | "error";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function routeReadOnlyIdentityResponse(page: Page) {
  await page.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      data: Record<string, unknown>;
    };
    await route.fulfill({
      response,
      json: {
        ...body,
        data: { ...body.data, businessWritesAllowed: false },
      },
    });
  });
}

function overviewData(role: OverviewRole, empty = false) {
  const counts = empty
    ? { open: 0, in_progress: 0, waiting_customer: 0, resolved: 0 }
    : { open: 1234, in_progress: 12, waiting_customer: 3, resolved: 4 };
  if (role === "agent") {
    const tickets = empty ? [] : [agentTicket];
    return {
      viewerRole: role,
      counts,
      recentTickets: tickets,
      highPriorityTickets: empty ? [] : [{ ...agentTicket, priority: "high" }],
    };
  }

  return {
    viewerRole: role,
    counts,
    unassignedCount: empty ? 0 : 2,
    unassignedTickets: empty ? [] : [adminTicket],
  };
}

async function mockOverview(page: Page, role: OverviewRole) {
  let mode: OverviewMode = "loading";
  await page.route("**/api/v1/overview", async (route) => {
    if (mode === "loading")
      await new Promise((resolve) => setTimeout(resolve, 700));
    if (mode === "error") {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: { code: "INTERNAL_SERVER_ERROR", message: "Request failed" },
          meta: { requestId: "overview-browser-error" },
        }),
      });
      return;
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: overviewData(role, mode === "empty"),
        meta: { requestId: "overview-browser" },
      }),
    });
  });
  return (nextMode: OverviewMode) => {
    mode = nextMode;
  };
}

test("Admin overview localizes global counts and unassigned tickets in read-only navigation", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await routeReadOnlyIdentityResponse(page);
  const setMode = await mockOverview(page, "admin");
  const businessWrites: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/") && request.method() !== "GET") {
      businessWrites.push(request.method());
    }
  });

  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(page.getByText("Loading overview…")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Unassigned tickets" }),
  ).toBeVisible();
  await expect(page.getByText("1,234", { exact: true })).toBeVisible();
  await expect(page.getByText(adminTicket.subject)).toBeVisible();
  await expect(
    page.getByText("Customer: Lin Zhixia", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".support-overview-ticket").first().locator("time"),
  ).toContainText("Nov 3");
  await expect(page.locator("main").getByRole("button")).toHaveCount(0);
  const modeIndicator = page.locator(".workspace-demo-indicator");
  await expect(modeIndicator).toHaveCount(1);
  await expect(modeIndicator).toHaveText("Demo Mode");
  await expect(page.getByText("Public read-only demo.")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/support-overview-admin-en-desktop.png",
    fullPage: true,
  });

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "工作台概览" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "未分配工单" })).toBeVisible();
  await expect(modeIndicator).toHaveText("演示模式");
  await expect(page.getByText("公开只读演示", { exact: true })).toHaveCount(0);
  await expect(
    page.locator(".support-overview-ticket").first().locator("time"),
  ).toContainText("11月3日");
  await expect(page.getByText(adminTicket.subject)).toBeVisible();
  await page.screenshot({
    path: "test-results/support-overview-admin-zh-desktop.png",
    fullPage: true,
  });

  setMode("empty");
  await page.reload();
  await expect(
    page.getByText("目前没有未分配工单。", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("1,234", { exact: true })).not.toBeVisible();

  setMode("error");
  await page.reload();
  await expect(
    page.locator(".support-overview-message--error [role=alert]"),
  ).toHaveText("无法加载工作台概览，请检查连接后重试。");
  setMode("empty");
  await page.getByRole("button", { name: "重试" }).click();
  await expect(
    page.getByText("目前没有未分配工单。", { exact: true }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const openNavigation = page.getByRole("button", { name: "打开导航" });
  const drawer = page.getByRole("dialog", { name: "工作台导航" });
  await expect(page.locator("#desk-sidebar")).toBeHidden();
  await expect(drawer).toBeHidden();
  await expect(
    page.getByRole("link", { name: "概览", exact: true }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await openNavigation.focus();
  await page.keyboard.press("Enter");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "概览" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const drawerHasFocus = () =>
    drawer.evaluate((element) => element.contains(document.activeElement));
  await expect.poll(drawerHasFocus).toBe(true);
  await drawer.getByRole("button", { name: "退出登录" }).focus();
  await page.keyboard.press("Tab");
  await expect.poll(drawerHasFocus).toBe(true);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(openNavigation).toBeFocused();

  await openNavigation.click();
  await drawer.getByRole("button", { name: "关闭导航" }).click();
  await expect(drawer).toBeHidden();

  await openNavigation.click();
  await expect(drawer).toBeVisible();
  await expect(page.locator(".desk-sidebar-scrim")).toBeVisible();
  await page.mouse.click(380, 24);
  await expect(drawer).toBeHidden();
  await expect(openNavigation).toHaveAttribute("aria-expanded", "false");
  await page.screenshot({
    path: "test-results/support-overview-admin-zh-narrow.png",
    fullPage: true,
  });

  await page.setViewportSize({ width: 1024, height: 844 });
  await expect(openNavigation).toBeVisible();
  await expect(page.locator("#desk-sidebar")).toBeHidden();
  await expect
    .poll(() => page.locator(".desk-topbar").evaluate((bar) => bar.clientWidth))
    .toBeGreaterThan(900);
  await openNavigation.click();
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1025, height: 844 });
  await expect(openNavigation).toBeHidden();
  await expect(drawer).toBeHidden();
  await expect(page.locator("#desk-sidebar")).toBeVisible();

  await page.locator(".support-overview-view-all").click();
  await expect(page).toHaveURL(/\/desk\/tickets$/);
  expect(businessWrites).toEqual([]);
  await expect(page.getByRole("heading", { name: "工单" })).toBeVisible();
});

test("Agent overview shows only its recent and high-priority sections in both locales", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await routeReadOnlyIdentityResponse(page);
  await mockOverview(page, "agent");

  await signIn(page, authFixture.email, authFixture.password);
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(
    page.getByRole("heading", { name: "Recently updated" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "High-priority tickets" }),
  ).toBeVisible();
  await expect(
    page
      .locator(".support-overview-panel")
      .nth(0)
      .getByText(agentTicket.subject, { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator(".support-overview-panel")
      .nth(1)
      .getByText(agentTicket.subject, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Unassigned tickets" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "test-results/support-overview-agent-en-desktop.png",
    fullPage: true,
  });

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.getByRole("heading", { name: "最近更新" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "高优先级工单" }),
  ).toBeVisible();
  const narrowPage = await page.context().newPage();
  try {
    await narrowPage.setViewportSize({ width: 390, height: 844 });
    await routeReadOnlyIdentityResponse(narrowPage);
    await mockOverview(narrowPage, "agent");
    await narrowPage.goto("/desk/overview");
    await expect(narrowPage.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(
      narrowPage.getByRole("heading", { name: "最近更新" }),
    ).toBeVisible();
    await expect
      .poll(() =>
        narrowPage
          .locator("#desk-sidebar")
          .evaluateAll((sidebars) =>
            sidebars.every(
              (sidebar) => sidebar.getBoundingClientRect().right <= 0,
            ),
          ),
      )
      .toBe(true);
    expect(
      await narrowPage.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await narrowPage.screenshot({
      path: "test-results/support-overview-agent-zh-narrow.png",
      fullPage: true,
    });
  } finally {
    await narrowPage.close();
  }
});
