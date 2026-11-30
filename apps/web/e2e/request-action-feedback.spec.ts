import { expect, type Locator, type Page } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { test } from "./created-ticket-cleanup";
import { demoTicketId } from "./demo-fixtures";

async function expectLayoutStableDuringBusy(page: Page) {
  const fits = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth <= root.clientWidth + 1;
  });
  expect(fits).toBe(true);
}

async function signIn(page: Page, staff = false) {
  await page.goto("/login");
  if (staff) {
    await page.locator("#email").fill(ticketAdminFixture.email);
    await page.locator("#password").fill(ticketAdminFixture.password);
  } else {
    await page.locator("#email").fill("lin.zhixia@northwind.example");
    await page.locator("#password").fill("support-demo");
  }
  await page.getByRole("button", { name: /Sign in|登录/, exact: true }).click();
  await expect(page).toHaveURL(
    staff ? /\/desk\/overview$/ : /\/portal\/tickets$/,
  );
}

function gate() {
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

test.describe.configure({ mode: "serial" });

test("closure stays open and locked until failure, then allows recovery", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.waitForTimeout(10_100);
  await signIn(page);
  for (const zh of [false, true]) {
    await page.context().addCookies([
      {
        name: "support-desk-locale",
        value: zh ? "zh-CN" : "en",
        url: "http://127.0.0.1:3410",
      },
    ]);
    await page.setViewportSize({ width: zh ? 390 : 1440, height: 900 });
    await page.goto(`/portal/tickets/${demoTicketId("invoice-address")}`);
    await expect(
      page.getByRole("heading", { name: /如何更新下个月账单上的公司地址/ }),
    ).toBeVisible();
    const confirm = zh ? "确认已解决" : "Confirm resolved";
    const cancel = zh ? "取消" : "Cancel";
    const closing = zh ? "正在关闭…" : "Closing…";
    await page.getByRole("button", { name: confirm, exact: true }).click();
    const pending = gate();
    let requests = 0;
    await page.route("**/api/v1/tickets/*/close", async (route) => {
      requests++;
      await pending.wait;
      await route.fulfill(failure);
    });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: confirm, exact: true }).click();
    const busy = dialog.getByRole("button", { name: closing, exact: true });
    try {
      await expect(
        dialog.getByRole("button", { name: cancel, exact: true }),
      ).toBeDisabled();
      await expect(busy).toHaveAttribute("aria-busy", "true");
      await expect(busy.locator("svg")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      await busy.evaluate((button: HTMLButtonElement) => {
        button.click();
        button.click();
      });
      expect(requests).toBe(1);
      await page.screenshot({
        path: `test-results/feedback-close-${zh}.png`,
        fullPage: true,
      });
    } finally {
      pending.release();
    }
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: confirm, exact: true }),
    ).toBeEnabled();
    await dialog.getByRole("button", { name: cancel, exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await page.unroute("**/api/v1/tickets/*/close");
  }
});

const failure = {
  status: 503,
  json: {
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Unavailable" },
    meta: { requestId: "feedback-test" },
  },
};

async function retryJourney(
  page: Page,
  pattern: string,
  url: string,
  zh: boolean,
  screenshot: string,
) {
  const pending = gate();
  let requests = 0;
  await page.route(pattern, async (route) => {
    requests++;
    if (requests === 2) await pending.wait;
    if (requests <= 2) await route.fulfill(failure);
    else await route.continue();
  });
  await page.goto(url);
  const retry = page.getByRole("button", {
    name: zh ? "重试" : "Try again",
    exact: true,
  });
  await retry.click();
  const busy = page.getByRole("button", {
    name: zh ? "正在重试…" : "Trying again…",
    exact: true,
  });
  try {
    await expect(busy).toBeDisabled({ timeout: 15_000 });
    await expect(busy).toHaveAttribute("aria-busy", "true");
    await expect(busy.locator("svg")).toBeVisible();
    await expectLayoutStableDuringBusy(page);
    await busy.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    expect(requests).toBe(2);
    await page.screenshot({
      path: `test-results/${screenshot}.png`,
      fullPage: true,
    });
  } finally {
    pending.release();
  }
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(page.locator("button[aria-busy=true]")).toHaveCount(0);
  await expect(retry).not.toBeVisible();
  await page.unroute(pattern);
}

test("Customer retries and sign-out show localized progress without duplicate requests", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.waitForTimeout(10_100);
  await signIn(page);
  // Let the sign-in redirect finish loading before intercepting list retries.
  await expect(
    page.getByRole("region", { name: "Your tickets" }),
  ).toHaveAttribute("aria-busy", "false");
  for (const zh of [false, true]) {
    await page.context().addCookies([
      {
        name: "support-desk-locale",
        value: zh ? "zh-CN" : "en",
        url: "http://127.0.0.1:3410",
      },
    ]);
    await page.setViewportSize({ width: zh ? 390 : 1440, height: 900 });
    await retryJourney(
      page,
      "**/api/v1/tickets?*",
      "/portal/tickets",
      zh,
      `feedback-customer-list-${zh}`,
    );
    const detailUrl = `/portal/tickets/${demoTicketId("invoice-address")}`;
    await retryJourney(
      page,
      "**/api/v1/tickets/*/messages?*",
      detailUrl,
      zh,
      `feedback-customer-messages-${zh}`,
    );
  }
  const pending = gate();
  let requests = 0;
  await page.route("**/api/auth/sign-out", async (route) => {
    requests++;
    await pending.wait;
    await route.fulfill({ status: 503, json: { message: "Unavailable" } });
  });
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  const busy = page.getByRole("button", { name: "正在退出…", exact: true });
  try {
    await expect(busy).toBeDisabled();
    await expect(busy.locator("svg")).toBeVisible();
    await expectLayoutStableDuringBusy(page);
    await busy.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    expect(requests).toBe(1);
    await page.screenshot({
      path: "test-results/feedback-sign-out-zh.png",
      fullPage: true,
    });
  } finally {
    pending.release();
  }
  await expect(
    page.getByRole("button", { name: "退出登录", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("banner").getByRole("alert")).toBeVisible();
  await page.unroute("**/api/auth/sign-out");
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("Support Desk and Overview retries retain progress until requests settle", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.waitForTimeout(10_100);
  await signIn(page, true);
  // Let the sign-in redirect finish loading before intercepting Overview retries.
  await expect(
    page.getByRole("region", { name: "Tickets by status" }),
  ).toBeVisible();
  for (const zh of [false, true]) {
    await page.context().addCookies([
      {
        name: "support-desk-locale",
        value: zh ? "zh-CN" : "en",
        url: "http://127.0.0.1:3410",
      },
    ]);
    await page.setViewportSize({ width: zh ? 390 : 1440, height: 900 });
    await retryJourney(
      page,
      "**/api/v1/overview",
      "/desk/overview",
      zh,
      `feedback-overview-${zh}`,
    );
    await retryJourney(
      page,
      "**/api/v1/tickets?*",
      "/desk/tickets",
      zh,
      `feedback-desk-list-${zh}`,
    );
  }
});

async function expectPendingAction(trigger: Locator, pendingLabel: RegExp) {
  await expect(trigger).toContainText(pendingLabel, { timeout: 15_000 });
  await expect(trigger).toBeDisabled();
  await expect(trigger).toHaveAttribute("aria-busy", "true");
  await expect(trigger.locator("svg")).toBeVisible();
}

type PendingTrigger = Locator | (() => Locator);

function resolvePendingTrigger(trigger: PendingTrigger): Locator {
  return typeof trigger === "function" ? trigger() : trigger;
}

async function failedSubmission(
  page: Page,
  pattern: string | RegExp,
  trigger: PendingTrigger,
  pending: { en: RegExp; zh: RegExp },
  screenshot: string,
  captureNarrowLocale = true,
) {
  const gatePending = gate();
  let requests = 0;
  await page.route(pattern, async (route) => {
    const method = route.request().method();
    if (method === "GET" || method === "HEAD") return route.continue();
    requests++;
    await gatePending.wait;
    await route.fulfill(failure);
  });
  const pendingButton = resolvePendingTrigger(trigger);
  await pendingButton.click();
  await expect.poll(() => requests, { timeout: 15_000 }).toBe(1);
  try {
    await expectPendingAction(pendingButton, pending.en);
    await expectLayoutStableDuringBusy(page);
    await pendingButton.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    expect(requests).toBe(1);
    await page.screenshot({
      path: `test-results/${screenshot}.png`,
      fullPage: true,
    });
    if (captureNarrowLocale) {
      await page
        .getByRole("button", {
          name: /Switch to Simplified Chinese|切换到简体中文/,
        })
        .click();
      await page.setViewportSize({ width: 390, height: 844 });
      const narrowButton = resolvePendingTrigger(trigger);
      await expectPendingAction(narrowButton, pending.zh);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(narrowButton.locator("svg")).toHaveCSS(
        "animation-name",
        "none",
      );
      await page.screenshot({
        path: `test-results/${screenshot}-zh-narrow.png`,
        fullPage: true,
      });
      await page
        .getByRole("button", { name: /Switch to English|切换到英文/ })
        .click();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await expect(resolvePendingTrigger(trigger)).toBeDisabled();
    }
  } finally {
    gatePending.release();
  }
  const settledButton = resolvePendingTrigger(trigger);
  await expect(settledButton).not.toHaveAttribute("aria-busy", "true");
  await expect(settledButton).not.toContainText(pending.en);
  await page.unroute(pattern);
}

test("submission and field-save feedback preserves independent drafts after failure and success", async ({
  createTicketSubject,
  page,
}) => {
  test.setTimeout(150_000);
  // Let the shared production Better Auth per-IP sign-in window expire.
  await page.waitForTimeout(10_100);
  await signIn(page);
  await page.goto("/portal/tickets/new");
  const subject = createTicketSubject("Request action feedback fixture");
  await page.getByLabel("Subject", { exact: false }).fill(subject);
  await page
    .getByLabel("Description", { exact: false })
    .fill(
      "Verify pending progress and preserve this description after failure.",
    );
  const createSubmit = page.locator(
    'form:has(#ticket-subject) button[type="submit"]',
  );
  await failedSubmission(
    page,
    "**/api/v1/tickets",
    createSubmit,
    { en: /Creating/, zh: /正在创建/ },
    "feedback-create-en",
  );
  await expect(page.locator("#ticket-subject")).toHaveValue(subject);
  await page
    .getByRole("button", { name: "Submit ticket", exact: true })
    .click();
  await expect(page).toHaveURL(/\/portal\/tickets\/[0-9a-f-]+$/);
  const ticketUrl = page.url();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.waitForTimeout(10_100);
  await signIn(page, true);
  await page.goto(ticketUrl.replace("/portal/", "/desk/"));
  await expect(
    page.getByRole("tab", { name: "Internal note", exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  const reply = page.locator("#ticket-public-reply");
  const note = page.locator("#ticket-internal-note");
  await reply.fill("Keep this independent public draft.");
  await page.getByRole("tab", { name: "Internal note", exact: true }).click();
  await note.fill("Keep this independent private draft.");
  const noteSubmit = page.locator(
    'form:has(#ticket-internal-note) button[type="submit"]',
  );
  await failedSubmission(
    page,
    /\/api\/v1\/tickets\/[^/]+\/internal-notes$/,
    noteSubmit,
    { en: /Saving/, zh: /正在保存/ },
    "feedback-note-en",
  );
  await expect(note).toHaveValue("Keep this independent private draft.");
  await page.getByRole("tab", { name: "Public reply", exact: true }).click();
  await expect(reply).toHaveValue("Keep this independent public draft.");
  const statusPending = gate();
  await page.route("**/api/v1/tickets/*/status", async (route) => {
    await statusPending.wait;
    await route.fulfill(failure);
  });
  await page.getByRole("combobox", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: "In Progress", exact: true }).click();
  try {
    await expect(
      page.getByRole("combobox", { name: "Status", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("status").filter({ hasText: "Saving status…" }),
    ).toBeVisible();
    await page.screenshot({
      path: "test-results/feedback-status-en.png",
      fullPage: true,
    });
  } finally {
    statusPending.release();
  }
  await expect(
    page.getByRole("combobox", { name: "Status", exact: true }),
  ).toBeEnabled();
  await page.unroute("**/api/v1/tickets/*/status");
  await page.getByRole("combobox", { name: "Category", exact: true }).click();
  await page
    .getByRole("option", { name: "Billing & payments", exact: true })
    .click();
  const categoryFieldConfirm = () =>
    page
      .getByRole("combobox", { name: /^(Category|分类)$/ })
      .locator("xpath=ancestor::dd[1]")
      .locator("button.ticket-field-confirm");
  await failedSubmission(
    page,
    /\/api\/v1\/tickets\/[^/]+\/fields$/,
    categoryFieldConfirm,
    { en: /Saving/, zh: /正在保存/ },
    "feedback-field-en",
  );
  await expect(reply).toHaveValue("Keep this independent public draft.");
  await failedSubmission(
    page,
    "**/api/v1/tickets/*/messages",
    page.locator("form:has(#ticket-public-reply) button[type='submit']"),
    { en: /Sending/, zh: /正在发送/ },
    "feedback-reply-en",
  );
  await expect(reply).toHaveValue("Keep this independent public draft.");
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
  await expect(reply).toHaveValue("");
  await page.getByRole("tab", { name: "Internal note", exact: true }).click();
  await expect(note).toHaveValue("Keep this independent private draft.");
});
