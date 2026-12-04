import { expect, type Page, test } from "@playwright/test";
import { demoKnowledgeArticleId, demoTicketId } from "./demo-fixtures";

const password = "support-demo";
const chineseSubject = "成员邀请邮件一直进入垃圾箱";
const webhookSubject = "Webhook retries are delivering the same event twice";
const invoiceSubject = "Monthly invoice PDF times out after the company rename";
const ssoSubject = "SSO sign-in fails until the metadata URL is refreshed";
const webhookDescription =
  "Our staging receiver returns 503 while it restarts. The same payment.captured event then arrives a second time a few minutes later. Production has not shown this yet.";
const webhookReply =
  "I am comparing the two deliveries against their event IDs and will reply with what the delivery log shows.";
const webhookNote =
  "Ask for both delivery timestamps and the event ID. Do not paste the customer's signing secret into this note.";
const webhookSummary =
  "The staging receiver is seeing the same payment event twice after it returns 503 during a restart.";
const webhookSuggestion =
  "A 5xx response schedules up to three webhook retries with exponential backoff. Compare the event ID and delivery time on both requests; a matching ID means the second call is a retry, not a new event.";
const ssoNote =
  "Visible to staff only. Check whether the metadata URL returns application/samlmetadata+xml before assigning this ticket.";
const ssoSuggestion =
  "Thanks for the report. An admin will check that the metadata URL is reachable and returns a SAML metadata document, then follow up on this ticket.";
const unavailable =
  "This ticket is unavailable or you do not have access to it.";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
}

async function expectTicketUnavailable(page: Page, ticketId: string) {
  await page.goto(`/desk/tickets/${ticketId}`);
  await expect(page.getByRole("heading", { name: unavailable })).toBeVisible();
  await expect(page.getByText(webhookNote)).toHaveCount(0);
  await expect(page.getByText(ssoNote)).toHaveCount(0);
}

test("public demo roles read English and Chinese samples without translating stored text", {
  tag: "@smoke",
}, async ({ browser }) => {
  test.setTimeout(120_000);

  const customerContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const customerPage = await customerContext.newPage();
  await signIn(customerPage, "lin.zhixia@northwind.example");
  await expect(customerPage).toHaveURL(/\/portal\/tickets$/);
  await expect(customerPage.getByText(chineseSubject)).toBeVisible();
  await expect(customerPage.getByText(webhookSubject)).toBeVisible();
  await expect(customerPage.getByText(invoiceSubject)).toBeVisible();
  await expect(customerPage.getByText(ssoSubject)).toBeVisible();

  await customerPage.goto(
    `/portal/tickets/${demoTicketId("webhook-retry-duplicates")}`,
  );
  await expect(
    customerPage.getByRole("heading", { name: webhookSubject }),
  ).toBeVisible();
  await expect(customerPage.getByText(webhookDescription)).toBeVisible();
  await expect(customerPage.getByText(webhookReply)).toBeVisible();
  await expect(customerPage.getByText(webhookNote)).toHaveCount(0);
  await expect(customerPage.getByText(webhookSuggestion)).toHaveCount(0);
  await expect(
    customerPage.getByRole("heading", { name: "AI assistance" }),
  ).toHaveCount(0);

  await customerPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(customerPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    customerPage.getByRole("heading", { name: webhookSubject }),
  ).toBeVisible();
  await expect(customerPage.getByText(webhookDescription)).toBeVisible();
  await expect(customerPage.getByText(webhookReply)).toBeVisible();
  await expect(
    customerPage.getByRole("button", { name: "切换到英文" }),
  ).toBeVisible();

  await customerPage.goto(
    `/desk/knowledge/articles/${demoKnowledgeArticleId("webhook-retry-duplicate-delivery")}`,
  );
  await expect(customerPage).toHaveURL(/\/portal\/tickets$/);
  await expect(
    customerPage.getByText("Webhook retries and duplicate delivery"),
  ).toHaveCount(0);
  await expect(customerPage.getByText("Staff-only checklist")).toHaveCount(0);
  await customerContext.close();

  const chenContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const chenPage = await chenContext.newPage();
  await signIn(chenPage, "chen.mu@supportdesk.example");
  await expect(chenPage).toHaveURL(/\/desk\/overview$/);
  await chenPage.goto("/desk/tickets");
  await expect(chenPage.getByText(webhookSubject)).toBeVisible();
  await expect(chenPage.getByText(invoiceSubject)).toHaveCount(0);
  await expect(chenPage.getByText(ssoSubject)).toHaveCount(0);

  await chenPage.goto(
    `/desk/tickets/${demoTicketId("webhook-retry-duplicates")}`,
  );
  await expect(
    chenPage.getByRole("heading", { name: webhookSubject }),
  ).toBeVisible();
  await expect(chenPage.getByText(webhookNote)).toBeVisible();
  await expect(chenPage.locator(".ticket-internal-tag")).toContainText(
    "Internal note",
  );
  await expect(
    chenPage.getByRole("heading", { name: "AI assistance" }),
  ).toBeVisible();
  await expect(chenPage.getByText(webhookSummary)).toBeVisible();
  await expect(chenPage.getByText(webhookSuggestion)).toBeVisible();
  await chenPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(chenPage.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(chenPage.getByText(webhookSummary)).toBeVisible();
  await expect(chenPage.getByText(webhookSuggestion)).toBeVisible();
  await expect(
    chenPage.getByRole("heading", { name: "AI 辅助" }),
  ).toBeVisible();
  await chenPage.getByRole("button", { name: "切换到英文" }).click();

  await expectTicketUnavailable(chenPage, demoTicketId("invoice-pdf-timeout"));
  await expectTicketUnavailable(chenPage, demoTicketId("sso-metadata-refresh"));

  await chenPage.goto(
    `/desk/knowledge/articles/${demoKnowledgeArticleId("webhook-retry-duplicate-delivery")}`,
  );
  await expect(
    chenPage.getByRole("heading", {
      name: "Webhook retries and duplicate delivery",
    }),
  ).toBeVisible();
  await expect(chenPage.getByText("Public · retrievable")).toBeVisible();
  await expect(chenPage.getByText(/same event ID/)).toBeVisible();
  await expect(chenPage.getByText("Staff-only checklist")).toHaveCount(0);

  await chenPage.goto(
    `/desk/knowledge/articles/${demoKnowledgeArticleId("webhook-retry-operator-notes")}`,
  );
  await expect(
    chenPage.getByRole("heading", {
      name: "Operator notes for webhook retry traces",
    }),
  ).toBeVisible();
  await expect(chenPage.getByText("Internal · agents only")).toBeVisible();
  await expect(
    chenPage.getByText("Do not send this checklist to the customer."),
  ).toBeVisible();
  await chenContext.close();

  const xuContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const xuPage = await xuContext.newPage();
  await signIn(xuPage, "xu.zhiyuan@supportdesk.example");
  await expect(xuPage).toHaveURL(/\/desk\/overview$/);
  await xuPage.goto("/desk/tickets");
  await expect(xuPage.getByText(invoiceSubject)).toBeVisible();
  await expect(xuPage.getByText(webhookSubject)).toHaveCount(0);
  await xuPage.goto(`/desk/tickets/${demoTicketId("invoice-pdf-timeout")}`);
  await expect(
    xuPage.getByRole("heading", { name: invoiceSubject }),
  ).toBeVisible();
  await expect(xuPage.getByText(/regenerated last month's PDF/)).toBeVisible();
  await expectTicketUnavailable(
    xuPage,
    demoTicketId("webhook-retry-duplicates"),
  );
  await xuContext.close();

  const adminContext = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const adminPage = await adminContext.newPage();
  await signIn(adminPage, "su.rui@supportdesk.example");
  await expect(adminPage).toHaveURL(/\/desk\/overview$/);
  await adminPage.goto("/desk/tickets");
  const ssoRow = adminPage
    .locator(".ticket-list-table tbody tr")
    .filter({ hasText: ssoSubject });
  await expect(ssoRow).toHaveCount(1);
  await expect(ssoRow).toContainText("Unassigned");
  await expect(adminPage.getByText(chineseSubject)).toBeVisible();
  await expect(adminPage.getByText(webhookSubject)).toBeVisible();

  await adminPage.goto(`/desk/tickets/${demoTicketId("sso-metadata-refresh")}`);
  await expect(
    adminPage.getByRole("heading", { name: ssoSubject }),
  ).toBeVisible();
  await expect(adminPage.getByText(ssoNote)).toBeVisible();
  await expect(adminPage.getByText(ssoSuggestion)).toBeVisible();
  await expect(adminPage.getByText("samlmetadata")).toBeVisible();

  await adminPage.goto(
    `/desk/knowledge/articles/${demoKnowledgeArticleId("invoice-pdf-after-rename")}`,
  );
  await expect(
    adminPage.getByRole("heading", {
      name: "Invoice PDFs after a billing profile rename",
    }),
  ).toBeVisible();
  await expect(adminPage.getByText("Public · retrievable")).toBeVisible();
  await adminPage.goto(
    `/desk/knowledge/articles/${demoKnowledgeArticleId("webhook-retry-operator-notes")}`,
  );
  await expect(
    adminPage.getByText("Do not send this checklist to the customer."),
  ).toBeVisible();
  await adminContext.close();
});
