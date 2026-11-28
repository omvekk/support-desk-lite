import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { authFixture, ticketAdminFixture } from "./auth-fixture";
import { demoTicketId } from "./demo-fixtures";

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

test("Admin can create an Agent, retry a duplicate email, and reset the list", async ({
  page,
}) => {
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");
  await expect(page.locator(".agent-account-table")).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill("no-agent-matches-this");
  await page.getByRole("button", { name: "Disabled", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No Agents match these filters" }),
  ).toBeVisible();

  const email = `agent-management-${randomUUID()}@example.test`;
  await page.getByRole("button", { name: "Add Agent" }).click();
  const dialog = page.getByRole("dialog", { name: "Add Agent" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Name")).toBeFocused();
  await dialog.getByRole("button", { name: "Create Agent" }).click();
  await expect(dialog.getByText("Enter a name.")).toBeVisible();
  await expect(dialog.getByText("Enter a valid login email.")).toBeVisible();
  await expect(
    dialog.getByText("Enter an initial password of at least 8 characters."),
  ).toBeVisible();

  await dialog.getByLabel("Name").fill("Newly Added Agent");
  await dialog.getByLabel("Login email").fill(email);
  await dialog.getByLabel("Initial password").fill("initial-agent-password");

  let releaseCreateRequest: (() => void) | undefined;
  let createRequestStarted: (() => void) | undefined;
  const requestStarted = new Promise<void>((resolve) => {
    createRequestStarted = resolve;
  });
  await page.route("**/api/v1/agents**", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    createRequestStarted?.();
    await new Promise<void>((resolve) => {
      releaseCreateRequest = resolve;
    });
    await route.continue();
  });

  const createButton = dialog.getByRole("button", { name: "Create Agent" });
  await createButton.click();
  await requestStarted;
  await expect(
    dialog.getByRole("button", { name: "Creating…" }),
  ).toBeDisabled();
  releaseCreateRequest?.();

  await expect(dialog).toBeHidden();
  await page.unroute("**/api/v1/agents**");
  await expect(search).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "All", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toContainText("Agent created");
  const createdRow = page
    .locator(".agent-account-table .agent-account-row")
    .filter({ hasText: email });
  await expect(createdRow).toBeVisible();
  await expect(createdRow).toHaveClass(/agent-account-created-highlight/);
  await expect(createdRow).toHaveCSS(
    "animation-name",
    "agent-account-highlight",
  );

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await page.getByRole("button", { name: "新增客服" }).click();
  const chineseDialog = page.getByRole("dialog", { name: "新增客服" });
  await expect(chineseDialog).toBeVisible();
  await chineseDialog.getByLabel("姓名").fill("已修正邮箱的客服");
  await chineseDialog.getByLabel("登录邮箱").fill(ticketAdminFixture.email);
  await chineseDialog.getByLabel("初始密码").fill("initial-agent-password");
  await chineseDialog.getByRole("button", { name: "创建客服" }).click();
  await expect(chineseDialog.getByRole("alert")).toHaveText(
    "该登录邮箱已被其他账号使用，请更换邮箱。",
  );

  await chineseDialog
    .getByLabel("登录邮箱")
    .fill(`corrected-${randomUUID()}@example.test`);
  await chineseDialog.getByRole("button", { name: "创建客服" }).click();
  await expect(chineseDialog).toBeHidden();
  await expect(page.getByRole("status")).toContainText("客服已创建");
  await expect(page.locator(".agent-account-table")).toContainText(
    "已修正邮箱的客服",
  );
});

test("Admin can edit Agent details and reset the password with bilingual feedback", async ({
  page,
}) => {
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");

  const originalEmail = `agent-management-edit-${randomUUID()}@example.test`;
  await page.getByRole("button", { name: "Add Agent" }).click();
  const createDialog = page.getByRole("dialog", { name: "Add Agent" });
  await expect(createDialog.getByLabel("Name")).toBeFocused();
  await createDialog.getByLabel("Name").fill("Agent To Edit");
  await createDialog.getByLabel("Login email").fill(originalEmail);
  await createDialog
    .getByLabel("Initial password")
    .fill("agent-management-original-password");
  await createDialog.getByRole("button", { name: "Create Agent" }).click();
  await expect(createDialog).toBeHidden();

  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill(originalEmail);
  const row = page.locator(".agent-account-table .agent-account-row").filter({
    hasText: originalEmail,
  });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Edit Agent To Edit" }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit Agent" });
  await expect(editDialog.getByLabel("Name")).toBeFocused();
  await expect(editDialog.getByLabel("Name")).toHaveValue("Agent To Edit");
  await expect(editDialog.getByLabel("Login email")).toHaveValue(originalEmail);

  const updatedEmail = `agent-management-edited-${randomUUID()}@example.test`;
  await editDialog.getByLabel("Name").fill("Updated Agent Name");
  await editDialog.getByLabel("Login email").fill(updatedEmail);

  await page.route("**/api/v1/agents/*", async (route) => {
    if (route.request().method() !== "PATCH") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Profile update failed",
        },
        meta: { requestId: "agent-management-profile-update-failure" },
      }),
    });
  });
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(editDialog.getByRole("alert")).toContainText(
    "Could not update the Agent. Your input is preserved; try again.",
  );
  await expect(editDialog.getByRole("alert")).not.toContainText("saved");
  await page.unroute("**/api/v1/agents/*");
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(editDialog).toBeHidden();
  const editFeedback = page.getByRole("status");
  await expect(editFeedback).toContainText("Agent updated");
  await expect(editFeedback).toContainText(
    "no longer matches the current filters",
  );
  await expect(
    page.getByRole("heading", { name: "No Agents match these filters" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.getByRole("button", { name: "重置", exact: true }).click();
  await page.getByRole("searchbox", { name: "搜索客服" }).fill(updatedEmail);
  const updatedRow = page
    .locator(".agent-account-table .agent-account-row")
    .filter({ hasText: updatedEmail });
  await expect(updatedRow).toBeVisible();
  await updatedRow
    .getByRole("button", { name: "编辑 Updated Agent Name" })
    .click();
  const chineseEditDialog = page.getByRole("dialog", { name: "编辑客服" });
  await page.route("**/api/v1/agents/*", async (route) => {
    if (route.request().method() !== "PATCH") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Profile update failed",
        },
        meta: { requestId: "agent-management-profile-update-failure-zh" },
      }),
    });
  });
  await chineseEditDialog.getByRole("button", { name: "保存修改" }).click();
  await expect(chineseEditDialog.getByRole("alert")).toContainText(
    "无法更新客服账号。你的输入已保留，请重试。",
  );
  await expect(chineseEditDialog.getByRole("alert")).not.toContainText(
    "已保存",
  );
  await page.unroute("**/api/v1/agents/*");
  await chineseEditDialog.getByRole("button", { name: "取消" }).click();
  await updatedRow
    .getByRole("button", { name: "重置密码 Updated Agent Name" })
    .click();

  const passwordDialog = page.getByRole("dialog", { name: "重置登录密码" });
  const newPassword = passwordDialog.locator("#agent-reset-password");
  await expect(newPassword).toBeFocused();
  await expect(newPassword).toHaveValue("");
  await newPassword.fill("agent-management-replacement-password");
  await passwordDialog
    .getByLabel("确认新密码")
    .fill("agent-management-replacement-password");
  await passwordDialog.getByRole("button", { name: "重置密码" }).click();
  await expect(passwordDialog).toBeHidden();
  const resetFeedback = page.getByRole("status");
  await expect(resetFeedback).toContainText("密码已重置");
  await expect(resetFeedback).toContainText("现有会话已失效");
});

test("Admin can cancel, retry, and complete Agent disablement with a filtered handoff", async ({
  page,
}) => {
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");

  const name = "Agent To Disable";
  const email = `agent-management-disable-${randomUUID()}@example.test`;
  await page.getByRole("button", { name: "Add Agent" }).click();
  const createDialog = page.getByRole("dialog", { name: "Add Agent" });
  await createDialog.getByLabel("Name").fill(name);
  await createDialog.getByLabel("Login email").fill(email);
  await createDialog
    .getByLabel("Initial password")
    .fill("agent-management-disable-password");
  await createDialog.getByRole("button", { name: "Create Agent" }).click();
  await expect(createDialog).toBeHidden();

  const releasedTicketId = demoTicketId("workspace-export");
  await page.goto(`/desk/tickets/${releasedTicketId}`);
  await expect(
    page.getByRole("heading", { name: "导出的活动文件没有包含最后一列" }),
  ).toBeVisible();
  const initialAssignee = page.getByRole("combobox", { name: "Assignee" });
  await initialAssignee.click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(initialAssignee).toContainText(name);
  await page.goto("/desk/agents");

  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill(email);
  await page.getByRole("button", { name: "Active", exact: true }).click();
  const row = page.locator(".agent-account-table .agent-account-row").filter({
    hasText: email,
  });
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: `Disable ${name}` }).click();
  let dialog = page.getByRole("dialog", { name: "Disable agent account" });
  await expect(dialog).toContainText("All of their non-Closed tickets");
  await expect(dialog).toContainText("Closed tickets keep their assignee");
  await expect(dialog).not.toContainText("tickets will be released");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toContainText("Active");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");

  let releaseFailure: (() => void) | undefined;
  let markDisableRequestStarted: (() => void) | undefined;
  const disableRequestStarted = new Promise<void>((resolve) => {
    markDisableRequestStarted = resolve;
  });
  const waitForFailureRelease = new Promise<void>((resolve) => {
    releaseFailure = resolve;
  });
  let disableRequests = 0;
  await page.route("**/api/v1/agents/*/disable", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    disableRequests += 1;
    if (disableRequests > 1) {
      await route.continue();
      return;
    }
    markDisableRequestStarted?.();
    await waitForFailureRelease;
    await route.abort("failed");
  });

  const chineseRow = page
    .locator(".agent-account-table .agent-account-row")
    .filter({ hasText: email });
  await chineseRow.getByRole("button", { name: `禁用 ${name}` }).click();
  dialog = page.getByRole("dialog", { name: "禁用客服账号" });
  const disableButton = dialog.getByRole("button", { name: "确认禁用" });
  await disableButton.click();
  await disableRequestStarted;
  await expect(
    dialog.getByRole("button", { name: "正在禁用…" }),
  ).toBeDisabled();
  releaseFailure?.();
  await expect(dialog.getByRole("alert")).toHaveText(
    "无法确认操作结果。已刷新客服和工单列表，可以安全重试。",
  );
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "确认禁用" }).click();
  await expect(dialog).toBeHidden();
  await page.unroute("**/api/v1/agents/*/disable");
  expect(disableRequests).toBe(2);

  const feedback = page.getByRole("status");
  await expect(feedback).toContainText("客服已禁用");
  await expect(feedback).toContainText("释放了 1 张未关闭工单");
  await expect(feedback).toContainText("已不符合当前筛选条件");
  await expect(page.getByRole("searchbox", { name: "搜索客服" })).toHaveValue(
    email,
  );
  await expect(
    page.getByRole("button", { name: "已启用", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await feedback.getByRole("link", { name: "查看未分配工单" }).click();
  await expect(page).toHaveURL(/\/desk\/tickets\?assigneeId=unassigned$/);
  await expect(page.getByRole("combobox", { name: "负责人" })).toContainText(
    "未分配",
  );

  await page
    .getByRole("link", {
      name: "导出的活动文件没有包含最后一列",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "导出的活动文件没有包含最后一列" }),
  ).toBeVisible();
  await expect(
    page
      .locator(".ticket-timeline .ticket-event")
      .filter({ hasText: `禁用了原负责人 ${name} 的账号` }),
  ).toBeVisible();

  const handoffAssignee = page.getByRole("combobox", { name: "负责人" });
  await handoffAssignee.click();
  await page.getByRole("option", { name: "陈牧", exact: true }).click();
  await expect(handoffAssignee).toContainText("陈牧");
  await handoffAssignee.click();
  await page.getByRole("option", { name: "未分配", exact: true }).click();
  await expect(handoffAssignee).toContainText("未分配");
});

test("Admin can re-enable a Disabled Agent from the filtered list with bilingual feedback", async ({
  page,
}) => {
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");

  const name = "Agent To Re-enable";
  const email = `agent-management-enable-${randomUUID()}@example.test`;
  await page.getByRole("button", { name: "Add Agent" }).click();
  const createDialog = page.getByRole("dialog", { name: "Add Agent" });
  await createDialog.getByLabel("Name").fill(name);
  await createDialog.getByLabel("Login email").fill(email);
  await createDialog
    .getByLabel("Initial password")
    .fill("agent-management-enable-password");
  await createDialog.getByRole("button", { name: "Create Agent" }).click();
  await expect(createDialog).toBeHidden();

  const accountResponse = await page.request.get(
    `${apiOrigin}/api/v1/agents?status=active&search=${encodeURIComponent(email)}`,
  );
  expect(accountResponse.status()).toBe(200);
  const accountPayload = (await accountResponse.json()) as {
    data: {
      items: Array<{ id: string; name: string; email: string; status: string }>;
    };
  };
  const account = accountPayload.data.items[0];
  if (!account)
    throw new Error("The created Agent was not returned by the account list.");
  const disableResponse = await page.request.post(
    `${apiOrigin}/api/v1/agents/${account.id}/disable`,
  );
  expect(disableResponse.status()).toBe(200);

  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill(email);
  await page.getByRole("button", { name: "Disabled", exact: true }).click();
  const row = page.locator(".agent-account-table .agent-account-row").filter({
    hasText: email,
  });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Disabled");

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileCard = page
    .locator(".agent-account-mobile .agent-account-card")
    .filter({
      hasText: email,
    });
  await expect(mobileCard).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  let releaseFailure: (() => void) | undefined;
  let markEnableRequestStarted: (() => void) | undefined;
  const enableRequestStarted = new Promise<void>((resolve) => {
    markEnableRequestStarted = resolve;
  });
  const waitForFailure = new Promise<void>((resolve) => {
    releaseFailure = resolve;
  });
  let releaseSuccess: (() => void) | undefined;
  let markSuccessRequestStarted: (() => void) | undefined;
  const successRequestStarted = new Promise<void>((resolve) => {
    markSuccessRequestStarted = resolve;
  });
  const waitForSuccess = new Promise<void>((resolve) => {
    releaseSuccess = resolve;
  });
  let enableRequests = 0;
  await page.route("**/api/v1/agents/*/enable", async (route) => {
    enableRequests += 1;
    if (enableRequests === 2) {
      markSuccessRequestStarted?.();
      await waitForSuccess;
      await route.continue();
      return;
    }
    if (enableRequests > 2) {
      await route.continue();
      return;
    }
    markEnableRequestStarted?.();
    await waitForFailure;
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Agent enablement failed",
        },
        meta: { requestId: "agent-management-enable-failure" },
      }),
    });
  });

  const enableButton = mobileCard.getByRole("button", {
    name: `Re-enable ${name}`,
  });
  await enableButton.click();
  await enableRequestStarted;
  await expect(enableButton).toBeDisabled();
  await expect(enableButton).toHaveText("Enabling…");
  releaseFailure?.();
  await expect(page.locator(".agent-enable-error")).toContainText(
    "Could not re-enable the Agent. The account remains Disabled. Try again shortly.",
  );
  await expect(mobileCard).toContainText("Disabled");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  const chineseCard = page
    .locator(".agent-account-mobile .agent-account-card")
    .filter({ hasText: email });
  await chineseCard.getByRole("button", { name: `重新启用 ${name}` }).click();
  await successRequestStarted;
  await page.getByRole("button", { name: "全部", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "全部", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  releaseSuccess?.();

  const feedback = page.getByRole("status");
  await expect(feedback).toContainText("客服已重新启用");
  await expect(feedback).toContainText("该客服可以重新登录并接收新工单");
  await expect(feedback).not.toContainText("该客服已不符合当前筛选条件");
  await expect(page.getByRole("searchbox", { name: "搜索客服" })).toHaveValue(
    email,
  );
  await expect(
    page.getByRole("button", { name: "全部", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(chineseCard).toBeVisible();
  await expect(chineseCard).toContainText("已启用");
  const enabledCard = page
    .locator(".agent-account-mobile .agent-account-card")
    .filter({ hasText: email });
  await expect(enabledCard).toBeVisible();
  await expect(enabledCard).toContainText("已启用");

  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("searchbox", { name: "Search Agents" }),
  ).toHaveValue(email);
  await expect(enabledCard).toContainText("Active");
  expect(enableRequests).toBe(2);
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

test("search stays focused while a filtered account request is pending", async ({
  page,
}) => {
  await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
  await page.goto("/desk/agents");
  await expect(page.locator(".agent-account-table")).toBeVisible();

  let releaseRequest: (() => void) | undefined;
  let markRequestStarted: (() => void) | undefined;
  const requestStarted = new Promise<void>((resolve) => {
    markRequestStarted = resolve;
  });
  const waitForRequest = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  let delayed = false;
  await page.route("**/api/v1/agents**", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (!delayed && requestUrl.searchParams.has("search")) {
      delayed = true;
      markRequestStarted?.();
      await waitForRequest;
    }
    await route.continue();
  });

  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill("chen.");
  await requestStarted;
  await expect(search).toBeFocused();
  await search.pressSequentially("mu");
  await expect(search).toHaveValue("chen.mu");
  releaseRequest?.();
  await expect(
    page
      .locator(".agent-account-table")
      .getByText("chen.mu@supportdesk.example", { exact: true }),
  ).toBeVisible();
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
        status: 500,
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

test("Admin in public read-only mode can open and filter the directory page", async ({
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
  const navigationEntry = page.getByRole("link", { name: "Agent management" });
  await expect(navigationEntry).toBeVisible();
  await navigationEntry.click();
  await expect(page).toHaveURL(/\/desk\/agents$/);
  await page.goto("/desk/agents");
  await expect(
    page.getByRole("heading", { name: "Agent management", level: 1 }),
  ).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search Agents" });
  await search.fill("chen.mu@supportdesk.example");
  await page.getByRole("button", { name: "Active", exact: true }).click();
  await expect(
    page
      .locator(".agent-account-table")
      .getByText("chen.mu@supportdesk.example", { exact: true }),
  ).toBeVisible();
});
