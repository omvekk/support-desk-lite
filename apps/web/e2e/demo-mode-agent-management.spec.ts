import { expect, test } from "@playwright/test";

async function signInAsDemoAdmin(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.locator("#email").fill("su.rui@supportdesk.example");
  await page.locator("#password").fill("support-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test.describe("Demo Mode Agent management", () => {
  test.skip(process.env.E2E_BUSINESS_READ_ONLY !== "true");

  test("Admin can read and filter Agents and prepare blocked account operations", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await signInAsDemoAdmin(page);
    await expect(
      page.getByRole("link", { name: "Agent management" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Agent management" }).click();
    await expect(page).toHaveURL(/\/desk\/agents$/);
    await expect(
      page.getByRole("banner").getByText("Demo Mode", { exact: true }),
    ).toBeVisible();
    await expect(page.locator(".agent-account-table")).toBeVisible();
    await expect(page.locator(".agent-account-table")).toContainText(
      "demo.disabled-agent@supportdesk.example",
    );

    const search = page.getByRole("searchbox", { name: "Search Agents" });
    await search.fill("disabled-agent");
    await page.getByRole("button", { name: "Disabled", exact: true }).click();
    const disabledRow = page
      .locator(".agent-account-table .agent-account-row")
      .filter({ hasText: "demo.disabled-agent@supportdesk.example" });
    await expect(disabledRow).toBeVisible();
    await expect(disabledRow).toContainText("Disabled");

    const writeRequests: string[] = [];
    page.on("request", (request) => {
      if (
        new URL(request.url()).pathname.startsWith("/api/v1/agents") &&
        request.method() !== "GET"
      ) {
        writeRequests.push(
          `${request.method()} ${new URL(request.url()).pathname}`,
        );
      }
    });

    await page.getByRole("button", { name: "Add Agent" }).click();
    const createDialog = page.getByRole("dialog", { name: "Add Agent" });
    await createDialog.getByLabel("Name").fill("Prepared demo agent");
    await createDialog
      .getByLabel("Login email")
      .fill("prepared-demo-agent@example.test");
    await createDialog
      .getByLabel("Initial password")
      .fill("prepared-demo-password");
    await createDialog.getByRole("button", { name: "Create Agent" }).click();
    await expect(createDialog.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(createDialog).toBeVisible();
    await expect(createDialog.getByLabel("Name")).toHaveValue(
      "Prepared demo agent",
    );
    await createDialog.getByRole("button", { name: "Close" }).click();

    await page.getByRole("button", { name: "All", exact: true }).click();
    await search.fill("chen.mu@supportdesk.example");
    const activeRow = page
      .locator(".agent-account-table .agent-account-row")
      .filter({ hasText: "chen.mu@supportdesk.example" });
    await expect(activeRow).toBeVisible();
    await activeRow.getByRole("button", { name: "Edit 陈牧" }).click();
    const editDialog = page.getByRole("dialog", { name: "Edit Agent" });
    await editDialog.getByLabel("Name").fill("Prepared changed name");
    await editDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(editDialog.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(editDialog.getByLabel("Name")).toHaveValue(
      "Prepared changed name",
    );

    await editDialog.getByRole("button", { name: "Close" }).click();
    await activeRow
      .getByRole("button", { name: "Reset password 陈牧" })
      .click();
    const resetDialog = page.getByRole("dialog", {
      name: "Reset Agent password",
    });
    await resetDialog
      .locator("#agent-reset-password")
      .fill("prepared-new-password");
    await resetDialog
      .getByLabel("Confirm new password")
      .fill("prepared-new-password");
    await resetDialog.getByRole("button", { name: "Reset password" }).click();
    await expect(resetDialog.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(resetDialog.locator("#agent-reset-password")).toHaveValue(
      "prepared-new-password",
    );
    await resetDialog.getByRole("button", { name: "Close" }).click();

    await activeRow.getByRole("button", { name: "Disable 陈牧" }).click();
    const disableDialog = page.getByRole("dialog").filter({
      has: page.getByRole("heading", { name: "Disable agent account" }),
    });
    await disableDialog
      .getByRole("button", { name: "Disable account" })
      .click();
    await expect(disableDialog.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(disableDialog).toBeVisible();
    await disableDialog.getByRole("button", { name: "Cancel" }).click();

    await search.fill("disabled-agent");
    await page.getByRole("button", { name: "Disabled", exact: true }).click();
    const reenableRow = page
      .locator(".agent-account-table .agent-account-row")
      .filter({ hasText: "demo.disabled-agent@supportdesk.example" });
    await expect(reenableRow).toBeVisible();
    await reenableRow.getByRole("button", { name: "Re-enable" }).click();
    await expect(reenableRow.getByRole("status")).toContainText(
      "This action is unavailable in demo mode.",
    );
    await expect(reenableRow).toContainText("Disabled");
    expect(writeRequests).toEqual([]);

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(
      page.getByRole("heading", { name: "客服管理", level: 1 }),
    ).toBeVisible();
    const chineseSearch = page.getByRole("searchbox", { name: "搜索客服" });
    await chineseSearch.fill("");
    await page.getByRole("button", { name: "全部", exact: true }).click();
    await page.getByRole("button", { name: "新增客服" }).click();
    const chineseCreateDialog = page.getByRole("dialog", { name: "新增客服" });
    await chineseCreateDialog.getByRole("button", { name: "创建客服" }).click();
    await expect(chineseCreateDialog.getByRole("alert")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await expect(chineseCreateDialog.getByText("请输入姓名。")).toHaveCount(0);
    await chineseCreateDialog.getByRole("button", { name: "关闭" }).click();

    await page.setViewportSize({ width: 390, height: 844 });
    await chineseSearch.fill("disabled-agent");
    await page.getByRole("button", { name: "已禁用", exact: true }).click();
    await expect(page.locator(".agent-account-table")).toBeHidden();
    const mobileDisabledRow = page
      .locator(".agent-account-mobile .agent-account-card")
      .filter({ hasText: "demo.disabled-agent@supportdesk.example" });
    await expect(mobileDisabledRow).toBeVisible();
    await mobileDisabledRow
      .getByRole("button", { name: "重新启用 沈知遥" })
      .click();
    await expect(mobileDisabledRow.getByRole("status")).toContainText(
      "演示模式下无法执行此操作",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(writeRequests).toEqual([]);
  });

  test("Agent and Customer cannot open Agent management", async ({
    browser,
  }) => {
    const agentContext = await browser.newContext();
    const agentPage = await agentContext.newPage();
    await agentPage.goto("/login");
    await agentPage.locator("#email").fill("chen.mu@supportdesk.example");
    await agentPage.locator("#password").fill("support-demo");
    await agentPage.getByRole("button", { name: "Sign in" }).click();
    await expect(agentPage).toHaveURL(/\/desk\/overview$/);
    await expect(
      agentPage.getByRole("link", { name: "Agent management" }),
    ).toHaveCount(0);
    await agentPage.goto("/desk/agents");
    await expect(
      agentPage.getByRole("heading", {
        name: "Agent management is unavailable",
      }),
    ).toBeVisible();
    await agentContext.close();

    const customerContext = await browser.newContext();
    const customerPage = await customerContext.newPage();
    await customerPage.goto("/login");
    await customerPage.locator("#email").fill("lin.zhixia@northwind.example");
    await customerPage.locator("#password").fill("support-demo");
    await customerPage.getByRole("button", { name: "Sign in" }).click();
    await expect(customerPage).toHaveURL(/\/portal\/tickets$/);
    await customerPage.goto("/desk/agents");
    await expect(customerPage).toHaveURL(/\/portal\/tickets$/);
    await customerContext.close();
  });
});
