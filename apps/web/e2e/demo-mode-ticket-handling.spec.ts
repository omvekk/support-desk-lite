import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { demoTicketId } from "./demo-fixtures";
import { expectNoHorizontalOverflow } from "./layout-helpers";

async function signIn(
  page: Page,
  email: string,
  password: string,
  landing: "portal" | "desk",
) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(
    landing === "portal" ? /\/portal\/tickets$/ : /\/desk\/overview$/,
  );
}

async function selectOption(page: Page, label: string, optionLabel: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: optionLabel, exact: true }).click();
}

function observeTicketMutations(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      path.startsWith("/api/v1/tickets/") &&
      request.method() !== "GET" &&
      request.method() !== "OPTIONS"
    ) {
      requests.push(`${request.method()} ${path}`);
    }
  });
  return requests;
}

test.describe("Demo Mode ticket handling", () => {
  test.skip(process.env.E2E_BUSINESS_READ_ONLY !== "true");

  test("Admin can explore ticket controls and blocked actions leave saved state unchanged", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.waitForTimeout(10_000);
    await signIn(
      page,
      ticketAdminFixture.email,
      ticketAdminFixture.password,
      "desk",
    );

    const ticketId = demoTicketId("workspace-export");
    const assigneeOptionsResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === "GET" &&
        url.pathname === `/api/v1/tickets/${ticketId}/assignees`
      );
    });
    const mutations = observeTicketMutations(page);
    await page.goto(`/desk/tickets/${ticketId}`);
    expect((await assigneeOptionsResponse).status()).toBe(200);
    await expect(page.getByText("Demo Mode", { exact: true })).toHaveCount(1);

    const status = page.getByRole("combobox", { name: "Status" });
    const category = page.getByRole("combobox", { name: "Category" });
    const priority = page.getByRole("combobox", { name: "Priority" });
    const assignee = page.getByRole("combobox", { name: "Assignee" });
    await expect(status).toBeEnabled();
    await expect(category).toBeEnabled();
    await expect(priority).toBeEnabled();
    await expect(assignee).toBeEnabled();

    await selectOption(page, "Status", "In Progress");
    await expect(status).toContainText("Open");
    await expect(
      page.getByText("This action is unavailable in demo mode.", {
        exact: true,
      }),
    ).toBeVisible();

    await selectOption(page, "Category", "Technical issue");
    await page.getByRole("button", { name: /Confirm.*category/i }).click();
    await expect(category).toContainText("Technical issue");
    await expect(
      page
        .locator(".ticket-detail-eyebrow")
        .getByText("Other", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("This action is unavailable in demo mode.", {
        exact: true,
      }),
    ).toBeVisible();

    await selectOption(page, "Priority", "Low");
    await page.getByRole("button", { name: /Confirm.*priority/i }).click();
    await expect(priority).toContainText("Low");
    await expect(
      page.locator(".ticket-detail-eyebrow").getByText("High priority", {
        exact: true,
      }),
    ).toBeVisible();

    await selectOption(page, "Assignee", "陈牧");
    await expect(assignee).toContainText("Unassigned");
    await expect(
      page.getByText("This action is unavailable in demo mode.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("Saving status…")).toHaveCount(0);
    await expect(page.getByText("Saving assignment…")).toHaveCount(0);
    await expect(page.getByText("Saving…")).toHaveCount(0);
    expect(mutations).toEqual([]);

    await selectOption(page, "Status", "Waiting Customer");
    await expect(
      page.getByText(
        "Send a public reply to change the ticket to Waiting Customer.",
        { exact: true },
      ),
    ).toBeVisible();
    const replyDraft = "Demo mode preserves this composed reply.";
    const publicReply = page.locator("#ticket-public-reply");
    await publicReply.fill(replyDraft);
    await page
      .getByRole("button", { name: "Send reply and change status" })
      .click();
    await page
      .getByRole("menuitem", { name: "Send and mark Waiting Customer" })
      .click();
    await expect(publicReply).toHaveValue(replyDraft);
    await expect(page.locator(".ticket-detail-head .ticket-status")).toHaveText(
      /Open/,
    );
    await expect(
      page.getByText("This action is unavailable in demo mode.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("Sending…")).toHaveCount(0);
    expect(mutations).toEqual([]);

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");

    const failedTicketId = demoTicketId("recovery-email");
    await page.goto(`/desk/tickets/${failedTicketId}`);
    const analysis = page.locator(".ticket-analysis-card");
    const retry = analysis.getByTestId("retry-analysis");
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(
      analysis.getByText("演示模式下无法执行此操作", { exact: true }),
    ).toBeVisible();
    await expect(retry).toBeEnabled();
    await expect(analysis.getByText("等待 Worker 处理")).toHaveCount(0);
    expect(mutations).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);

    await page.getByRole("button", { name: "切换到英文" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    const closedTicketId = demoTicketId("report-copy");
    await page.goto(`/desk/tickets/${closedTicketId}`);
    await expect(page.locator(".ticket-detail-head .ticket-status")).toHaveText(
      /Closed/,
    );
    for (const label of ["Status", "Category", "Priority", "Assignee"]) {
      await expect(page.getByRole("combobox", { name: label })).toHaveCount(0);
    }
    await expect(page.getByTestId("retry-analysis")).toHaveCount(0);
    expect(mutations).toEqual([]);
  });

  test("Customer can open resolution confirmation but cannot close the ticket", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await signIn(
      page,
      "lin.zhixia@northwind.example",
      "support-demo",
      "portal",
    );

    const ticketId = demoTicketId("invoice-address");
    const mutations = observeTicketMutations(page);
    await page.goto(`/portal/tickets/${ticketId}`);
    await expect(page.locator(".ticket-detail-head .ticket-status")).toHaveText(
      /Resolved/,
    );
    await page.getByRole("button", { name: "Confirm resolved" }).click();

    const dialog = page.getByRole("dialog", {
      name: "Confirm the issue is resolved?",
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Confirm resolved" }).click();
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText("This action is unavailable in demo mode.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Confirm resolved" }),
    ).toBeEnabled();
    await expect(page.locator(".ticket-detail-head .ticket-status")).toHaveText(
      /Resolved/,
    );
    expect(mutations).toEqual([]);

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).not.toBeVisible();
    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "确认已解决" }).click();
    const chineseDialog = page.getByRole("dialog", {
      name: "确认问题已解决？",
    });
    await expect(chineseDialog).toBeVisible();
    await chineseDialog.getByRole("button", { name: "确认已解决" }).click();
    await expect(
      chineseDialog.getByText("演示模式下无法执行此操作", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      chineseDialog.getByRole("button", { name: "确认已解决" }),
    ).toBeEnabled();
    await expect(page.locator(".ticket-detail-head .ticket-status")).toHaveText(
      "已解决",
    );
    await expectNoHorizontalOverflow(page, 390);
    expect(mutations).toEqual([]);
  });
});
