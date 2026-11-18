import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { demoTicketId } from "./demo-fixtures";

const insufficientSubject = "导出的活动文件没有包含最后一列";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

test.describe("knowledge-grounded reply: insufficient knowledge", () => {
  test("staff sees insufficient-knowledge state without a resubmit action", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.waitForTimeout(10_000);

    const ticketId = demoTicketId("workspace-export");
    await signIn(page, ticketAdminFixture.email, ticketAdminFixture.password);
    await expect(page).toHaveURL(/\/desk\/overview$/);
    await page.goto(`/desk/tickets/${ticketId}`);

    const panel = page.locator(".ticket-analysis-card");
    await expect(
      page.getByRole("heading", { name: insufficientSubject }),
    ).toBeVisible();
    await expect(
      panel.getByText(
        /Insufficient knowledge for a reply draft|知识不足，无法生成回复建议/,
      ),
    ).toBeVisible();
    await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
    await expect(
      page.getByText(
        /Review the summary and write the reply manually|请结合摘要手动撰写回复/,
      ),
    ).toBeVisible();
    await expect(
      panel.getByText(/Never sent automatically|不会自动发送/),
    ).toHaveCount(0);
    await expect(
      panel.getByRole("button", { name: /Insert into reply|填入回复/ }),
    ).toHaveCount(0);
  });
});
