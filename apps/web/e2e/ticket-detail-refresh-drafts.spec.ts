import { type Browser, expect, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";
import { demoTicketId } from "./demo-fixtures";

async function signIn(
  page: Page,
  email: string,
  password: string,
  expectedPath: RegExp = /\/portal\/tickets$/,
) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(expectedPath);
}

async function postCustomerPublicReply(
  browser: Browser,
  ticketId: string,
  body: string,
) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.waitForTimeout(10_100);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await page.goto(`/portal/tickets/${ticketId}`);
  await page.locator("#ticket-public-reply").fill(body);
  await page.getByRole("button", { name: /Send reply|发送回复/ }).click();
  await expect(
    page.locator(".ticket-message__text").filter({ hasText: body }).first(),
  ).toBeVisible();
  await context.close();
}

async function openAdmin(browser: Browser, ticketId: string, subject: string) {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.waitForTimeout(10_100);
  await signIn(
    page,
    ticketAdminFixture.email,
    ticketAdminFixture.password,
    /\/desk\/overview$/,
  );
  await page.goto(`/desk/tickets/${ticketId}`);
  await expect(page.getByRole("heading", { name: subject })).toBeVisible({
    timeout: 15_000,
  });
  return { context, page };
}

test("staff drafts survive a failed manual detail refresh and recover after retry", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const subject = "CSV 导出后中文列名显示乱码";
  const ticketId = demoTicketId("csv-encoding");

  const { context: staffContext, page: staffPage } = await openAdmin(
    browser,
    ticketId,
    subject,
  );

  const publicDraft = "Public draft kept through refresh failure.";
  const internalDraft = "Internal draft kept through refresh failure.";
  const recoveryMarker = `E2E detail-recovery ${Date.now()}`;
  await staffPage.locator("#ticket-public-reply").fill(publicDraft);
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await staffPage.locator("#ticket-internal-note").fill(internalDraft);
  await staffPage.getByRole("tab", { name: "Public reply" }).click();

  let failDetail = true;
  await staffPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    if (route.request().method() === "GET" && failDetail) {
      failDetail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: { code: "INTERNAL_ERROR", message: "Simulated outage" },
          meta: { requestId: "refresh-draft-e2e" },
        }),
      });
      return;
    }
    await route.continue();
  });

  const staffConversation = staffPage.getByRole("region", {
    name: /Conversation|会话/,
  });
  await staffPage.getByRole("button", { name: "Refresh conversation" }).click();
  await expect(staffConversation.getByRole("alert")).toContainText(
    /last loaded|上次加载/,
  );
  await postCustomerPublicReply(browser, ticketId, recoveryMarker);
  await staffPage
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await staffPage.getByRole("tab", { name: "公开回复" }).click();
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await staffPage.getByRole("tab", { name: "内部备注" }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );

  await staffPage
    .getByRole("button", { name: /Try again|重试/, exact: true })
    .click();
  await expect(
    staffPage.getByRole("alert").filter({ hasText: /last loaded|上次加载/ }),
  ).toHaveCount(0);
  await expect(
    staffPage
      .locator(".ticket-message__text")
      .filter({ hasText: recoveryMarker })
      .first(),
  ).toBeVisible();
  await staffPage.getByRole("tab", { name: /Public reply|公开回复/ }).click();
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await staffPage.getByRole("tab", { name: /Internal note|内部备注/ }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await staffContext.close();
});

test("staff drafts survive a failed background messages poll", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const subject = "CSV 导出后中文列名显示乱码";
  const ticketId = demoTicketId("csv-encoding");
  const { context: staffContext, page: staffPage } = await openAdmin(
    browser,
    ticketId,
    subject,
  );

  const publicDraft = "Polling public draft.";
  const internalDraft = "Polling internal draft.";
  const recoveryMarker = `E2E poll-recovery ${Date.now()}`;
  await staffPage.locator("#ticket-public-reply").fill(publicDraft);
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await staffPage.locator("#ticket-internal-note").fill(internalDraft);
  await staffPage.getByRole("tab", { name: "Public reply" }).click();
  await staffPage.locator("#ticket-public-reply").click();
  await expect(staffPage.locator("#ticket-public-reply")).toBeFocused();

  let pollArmed = false;
  let pollFailedOnce = false;
  await staffPage.route(
    `**/api/v1/tickets/${ticketId}/messages*`,
    async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      if (!pollArmed) return route.continue();
      if (!pollFailedOnce) {
        pollFailedOnce = true;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error: { code: "INTERNAL_ERROR", message: "Polling outage" },
            meta: { requestId: "polling-draft-e2e" },
          }),
        });
        return;
      }
      await route.continue();
    },
  );
  pollArmed = true;
  await staffPage.bringToFront();

  await expect.poll(() => pollFailedOnce, { timeout: 20_000 }).toBe(true);
  const conversation = staffPage.getByRole("region", {
    name: /Conversation|会话/,
  });
  await expect(conversation.getByRole("alert")).toBeVisible();
  await expect(staffPage.locator("#ticket-public-reply")).toHaveValue(
    publicDraft,
  );
  await expect(staffPage.locator("#ticket-public-reply")).toBeFocused();
  await postCustomerPublicReply(browser, ticketId, recoveryMarker);

  await staffPage
    .getByRole("button", { name: /Try again|重试/, exact: true })
    .click();
  await expect(
    staffPage.getByRole("alert").filter({ hasText: /last loaded|上次加载/ }),
  ).toHaveCount(0);
  await expect(
    staffPage
      .locator(".ticket-message__text")
      .filter({ hasText: recoveryMarker })
      .first(),
  ).toBeVisible();
  await staffPage.getByRole("tab", { name: /Internal note|内部备注/ }).click();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
  await staffContext.close();
});

test("customer public reply draft survives detail refresh failure", async ({
  createTicketSubject,
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_100);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  await page.goto("/portal/tickets/new");
  const subject = createTicketSubject("Customer refresh draft");
  await page.getByLabel("Subject").fill(subject);
  await page.getByLabel("Description").fill("Customer draft retention.");
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketId = new URL(page.url()).pathname.split("/").at(-1);
  if (!ticketId) throw new Error("Missing ticket id");

  const replyDraft = "Customer reply survives refresh outage.";
  await page.locator("#ticket-public-reply").fill(replyDraft);

  let failDetail = true;
  await page.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    if (route.request().method() === "GET" && failDetail) {
      failDetail = false;
      await route.abort();
      return;
    }
    await route.continue();
  });

  const conversation = page.getByRole("region", {
    name: /Public conversation/,
  });
  await page.getByRole("button", { name: "Refresh conversation" }).click();
  await expect(conversation.getByRole("alert")).toBeVisible();
  await expect(page.locator("#ticket-public-reply")).toHaveValue(replyDraft);
});

test("staff protected detail read removes cached internal content", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const subject = "CSV 导出后中文列名显示乱码";
  const ticketId = demoTicketId("csv-encoding");
  const { context: staffContext, page: staffPage } = await openAdmin(
    browser,
    ticketId,
    subject,
  );
  await staffPage
    .getByRole("tab", { name: "Internal note", exact: true })
    .click();
  await staffPage
    .locator("#ticket-internal-note")
    .fill("Sensitive draft should disappear after 403.");

  let failMessages = false;
  await staffPage.route(
    `**/api/v1/tickets/${ticketId}/messages*`,
    async (route) => {
      if (route.request().method() === "GET" && failMessages) {
        await route.fulfill({
          status: 403,
          contentType: "text/plain",
          body: "forbidden",
        });
        return;
      }
      await route.continue();
    },
  );

  failMessages = true;
  await staffPage.getByRole("button", { name: "Refresh conversation" }).click();
  await expect(
    staffPage.getByRole("alert").filter({ hasText: /load|加载/ }),
  ).toBeVisible();
  await expect(staffPage.locator("#ticket-internal-note")).toHaveCount(0);
  await staffContext.close();
});

test("customer initial detail load failure can retry without retaining drafts from elsewhere", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_100);
  await signIn(page, "lin.zhixia@northwind.example", "support-demo");
  const subject = "如何更新下个月账单上的公司地址？";
  const ticketId = demoTicketId("invoice-address");

  let failFirstDetail = true;
  await page.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    if (route.request().method() === "GET" && failFirstDetail) {
      failFirstDetail = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: { code: "INTERNAL_ERROR", message: "Initial outage" },
          meta: { requestId: "initial-load-retry" },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto(`/portal/tickets/${ticketId}`);
  const retry = page.getByRole("button", {
    name: /Try again|重试/,
    exact: true,
  });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();
});

test("opening another ticket does not transfer unsent drafts", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_100);
  const ticketA = demoTicketId("csv-encoding");
  const ticketB = demoTicketId("webhook-duplicates");
  const ticketBSubject = "测试环境偶尔收到重复的 webhook";
  const draftFromA = "Draft from ticket A must not transfer to ticket B.";
  await signIn(
    page,
    ticketAdminFixture.email,
    ticketAdminFixture.password,
    /\/desk\/overview$/,
  );
  await page.goto(`/desk/tickets/${ticketA}`);
  await page.locator("#ticket-public-reply").fill(draftFromA);

  await page
    .getByRole("navigation", { name: /Breadcrumb|面包屑/ })
    .getByRole("link", { name: /Tickets|工单/ })
    .click();
  await expect(page).toHaveURL(/\/desk\/tickets$/);
  await page.locator("#ticket-list-search").fill("webhook");
  const ticketBLink = page.getByRole("link", { name: ticketBSubject });
  await expect(ticketBLink).toBeVisible({ timeout: 15_000 });
  await ticketBLink.click();
  await expect(page).toHaveURL(new RegExp(`/desk/tickets/${ticketB}$`));
  await expect(
    page.getByRole("heading", { name: ticketBSubject }),
  ).toBeVisible();
  const ticketBReply = page
    .getByRole("region", { name: /Conversation|会话/ })
    .locator("#ticket-public-reply");
  await expect(ticketBReply).toHaveValue("");
  await expect(ticketBReply).not.toHaveValue(draftFromA);
});

test("in-flight detail refresh does not restore protected content after sign-out", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const subject = "CSV 导出后中文列名显示乱码";
  const ticketId = demoTicketId("csv-encoding");
  const leakedInternal = "Internal-only draft must not survive sign-out.";
  const { context: staffContext, page: staffPage } = await openAdmin(
    browser,
    ticketId,
    subject,
  );
  await staffPage.getByRole("tab", { name: "Internal note" }).click();
  await staffPage.locator("#ticket-internal-note").fill(leakedInternal);

  const stall = gate();
  let stallRefresh = false;
  await staffPage.route(`**/api/v1/tickets/${ticketId}`, async (route) => {
    if (route.request().method() === "GET" && stallRefresh) {
      await stall.wait;
      await route.continue();
      return;
    }
    await route.continue();
  });

  stallRefresh = true;
  const refresh = staffPage.getByRole("button", {
    name: /Refresh conversation|刷新会话/,
  });
  await refresh.click();
  await expect(refresh).toBeDisabled();

  await staffPage
    .getByRole("button", { name: /Sign out|退出登录/, exact: true })
    .click();
  await expect(staffPage).toHaveURL(/\/login$/);
  stall.release();
  await expect(staffPage.getByText(leakedInternal)).toHaveCount(0);

  await signIn(
    staffPage,
    "lin.zhixia@northwind.example",
    "support-demo",
    /\/portal\/tickets$/,
  );
  await expect(staffPage.getByText(leakedInternal)).toHaveCount(0);
  await staffContext.close();
});

function gate() {
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}
