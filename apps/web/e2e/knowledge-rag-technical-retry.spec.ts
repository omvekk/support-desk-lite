import { expect, type Page, test } from "@playwright/test";
import { demoKnowledgeArticleId, demoTicketId } from "./demo-fixtures";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

const failedReplySubject = "旧邮箱无法收到登录验证码";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

test.describe("knowledge technical failure and retry", () => {
  test("distinguishes knowledge-index and reply-stage failures and supports configured retries", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.waitForTimeout(10_000);

    await signIn(page, demoAdmin.email, demoAdmin.password);
    await expect(page).toHaveURL(/\/desk\/overview$/);

    const failedArticleId = demoKnowledgeArticleId("invitation-deliverability");
    await page.goto(`/desk/knowledge/articles/${failedArticleId}/edit`);
    await expect(page).toHaveURL(/\/edit$/);
    await expect(
      page.getByText(
        /Indexing failed for the current Public release|当前公开版本的索引失败/,
      ),
    ).toBeVisible();
    await expect(
      page.getByText(/provider_unavailable|Technical reason/),
    ).toBeVisible();
    await page.getByRole("button", { name: /Retry indexing|重试索引/ }).click();
    await expect(
      page.getByText(
        /indexed for AI retrieval|当前公开版本已可供 AI 检索|The current Public release is indexed/,
      ),
    ).toBeVisible({ timeout: 90_000 });

    const ticketId = demoTicketId("recovery-email");
    await page.goto(`/desk/tickets/${ticketId}`);
    const panel = page.locator(".ticket-analysis-card");
    await expect(
      page.getByRole("heading", { name: failedReplySubject }),
    ).toBeVisible();
    await expect(panel).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByTestId("retry-analysis")).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      panel.getByText(
        /Reply suggestion could not be completed|无法完成回复建议/,
      ),
    ).toBeVisible();
    await expect(
      panel.getByText(
        /Insufficient knowledge for a reply draft|知识不足，无法生成回复建议/,
      ),
    ).toHaveCount(0);
    const retryButton = panel.getByTestId("retry-analysis");
    await retryButton.click();
    await expect(
      panel.getByText("Deterministic grounded reply.", { exact: true }),
    ).toBeVisible({ timeout: 90_000 });
    await expect(panel.getByTestId("retry-analysis")).toHaveCount(0);
    await expect(
      panel.getByRole("button", { name: /Insert into reply|填入回复/ }),
    ).toBeVisible();
  });
});
