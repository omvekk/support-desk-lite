import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { detailCreatedTime, detailHeadStatus } from "./layout-helpers";

const stateCases = [
  {
    count: 3,
    english: "Open",
    subject: "成员邀请邮件一直进入垃圾箱",
    value: "open",
    chinese: "待处理",
  },
  {
    count: 3,
    english: "In Progress",
    subject: "CSV 导出后中文列名显示乱码",
    value: "in_progress",
    chinese: "进行中",
  },
  {
    count: 1,
    english: "Waiting Customer",
    subject: "测试环境偶尔收到重复的 webhook",
    value: "waiting_customer",
    chinese: "待客户回复",
  },
  {
    count: 2,
    english: "Resolved",
    subject: "如何更新下个月账单上的公司地址？",
    value: "resolved",
    chinese: "已解决",
  },
  {
    count: 1,
    english: "Closed",
    subject: "可以把旧项目的报表复制到新项目吗？",
    value: "closed",
    chinese: "已关闭",
  },
] as const;

function watchHydrationErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /hydration|text content does not match/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    if (/hydration|text content does not match/i.test(error.message)) {
      errors.push(error.message);
    }
  });
  return errors;
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

async function checkListLocale(page: Page, locale: "en" | "zh-CN") {
  const filters = page.getByRole("group", {
    name: locale === "en" ? "Filter tickets by status" : "按状态筛选工单",
  });
  const rows = page.locator(".ticket-list-table tbody tr");
  const table = page.locator(".ticket-list-table-wrap");

  for (const state of stateCases) {
    const label = locale === "en" ? state.english : state.chinese;
    const filter = filters.getByRole("button", {
      name: new RegExp(`^${label}`),
    });
    const matchingRows = rows.filter({ hasText: state.subject });
    const expectedRows = Math.min(state.count, 10);

    await Promise.all([
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          response.request().method() === "GET" &&
          url.pathname.endsWith("/api/v1/tickets") &&
          url.searchParams.get("status") === state.value
        );
      }),
      filter.click(),
    ]);
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(table).toHaveAttribute("aria-busy", "false", {
      timeout: 15_000,
    });
    await expect
      .poll(async () => rows.count(), { timeout: 15_000 })
      .toBe(expectedRows);
    await expect(matchingRows).toHaveCount(1);
    await expect(rows.locator(".ticket-list-status").first()).toBeVisible();
    await expect(matchingRows.locator(".ticket-list-status")).toHaveText(label);
  }

  const allStatuses = locale === "en" ? "All" : "全部";
  const allFilter = filters.getByRole("button", {
    name: new RegExp(`^${allStatuses}`),
  });
  await allFilter.click();
  await expect(table).toHaveAttribute("aria-busy", "false", {
    timeout: 15_000,
  });
  await expect.poll(async () => rows.count(), { timeout: 15_000 }).toBe(10);
}

test("keeps the five-state mapping, staff drafts, and browser-local time in production", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const hydrationErrors = watchHydrationErrors(page);

  await signIn(page);
  await context.addCookies([
    {
      name: "support-desk-locale",
      value: "zh-CN",
      url: "http://127.0.0.1:3410",
    },
  ]);
  await page.goto("/desk/tickets");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "工单" })).toBeVisible();
  await checkListLocale(page, "zh-CN");

  const listUrl = page.url();
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page).toHaveURL(listUrl);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await checkListLocale(page, "en");

  const ticketHrefs = new Map<string, string>();
  for (const state of stateCases) {
    const row = page
      .locator(".ticket-list-table tbody tr")
      .filter({ hasText: state.subject });
    const href = await row.getByRole("link").first().getAttribute("href");
    if (!href)
      throw new Error(`The seeded ${state.english} ticket link is missing.`);
    ticketHrefs.set(state.value, href);
  }

  for (const state of stateCases) {
    await page.goto(ticketHrefs.get(state.value) ?? "/desk/tickets");
    await expect(detailHeadStatus(page)).toHaveText(state.english);

    if (state.value === "open") {
      const statusControl = page.getByRole("combobox", { name: "Status" });
      await statusControl.click();
      await expect(page.getByRole("option")).toHaveText([
        "Open",
        "In Progress",
        "Waiting Customer",
        "Resolved",
      ]);
      await page.keyboard.press("Escape");
    }
    if (state.value === "waiting_customer") {
      await expect(
        page.locator(".ticket-event").filter({
          hasText: "Status changed from In Progress to Waiting Customer",
        }),
      ).toBeVisible();
    }
    if (state.value === "closed") {
      for (const transition of [
        "Status changed from Open to In Progress",
        "Status changed from In Progress to Resolved",
        "Status changed from Resolved to Closed",
      ]) {
        await expect(
          page.locator(".ticket-event").filter({ hasText: transition }),
        ).toBeVisible();
      }
    }
  }

  const closedTicketHref = ticketHrefs.get("closed");
  if (!closedTicketHref)
    throw new Error("The seeded Closed ticket link is missing.");
  await page.goto(closedTicketHref);
  const closedDetailUrl = page.url();
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page).toHaveURL(closedDetailUrl);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");

  for (const state of stateCases) {
    await page.goto(ticketHrefs.get(state.value) ?? "/desk/tickets");
    await expect(detailHeadStatus(page)).toHaveText(state.chinese);

    if (state.value === "open") {
      const statusControl = page.getByRole("combobox", { name: "状态" });
      await statusControl.click();
      await expect(page.getByRole("option")).toHaveText([
        "待处理",
        "进行中",
        "待客户回复",
        "已解决",
      ]);
      await page.keyboard.press("Escape");
    }
    if (state.value === "waiting_customer") {
      await expect(
        page.locator(".ticket-event").filter({
          hasText: "状态从进行中变更为待客户回复",
        }),
      ).toBeVisible();
    }
    if (state.value === "closed") {
      for (const transition of [
        "状态从待处理变更为进行中",
        "状态从进行中变更为已解决",
        "状态从已解决变更为已关闭",
      ]) {
        await expect(
          page.locator(".ticket-event").filter({ hasText: transition }),
        ).toBeVisible();
      }
    }
  }

  const csvTicketHref = ticketHrefs.get("in_progress");
  if (!csvTicketHref)
    throw new Error("The seeded In Progress ticket link is missing.");
  await page.goto(csvTicketHref);
  await expect(detailHeadStatus(page)).toHaveText("进行中");
  const createdAt = detailCreatedTime(page);
  await expect.poll(() => createdAt.textContent()).not.toBe("—");
  const localTime = await createdAt.textContent();
  const dateTime = await createdAt.getAttribute("datetime");
  if (!dateTime) throw new Error("The ticket creation timestamp is missing.");
  const expectedTimes = await page.evaluate((timestamp) => {
    const instant = new Date(timestamp);
    return {
      browserTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      local: new Intl.DateTimeFormat("zh-CN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(instant),
      utc: new Intl.DateTimeFormat("zh-CN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(instant),
    };
  }, dateTime);
  expect(expectedTimes.browserTimeZone).toBe("America/Los_Angeles");
  expect(localTime).toBe(expectedTimes.local);
  expect(localTime).not.toBe(expectedTimes.utc);

  const publicDraft = page.locator("#ticket-public-reply");
  const internalDraft = page.locator("#ticket-internal-note");
  await publicDraft.fill("Public reply stays in the active locale session.");
  await page.getByRole("tab", { name: "内部备注" }).click();
  await internalDraft.fill("Internal note stays private and independent.");
  await page.getByRole("tab", { name: "公开回复" }).click();

  const detailUrl = page.url();
  const dateTimeBeforeLocaleSwitch = await createdAt.getAttribute("datetime");
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page).toHaveURL(detailUrl);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(publicDraft).toHaveValue(
    "Public reply stays in the active locale session.",
  );
  await expect(createdAt).toHaveAttribute(
    "datetime",
    dateTimeBeforeLocaleSwitch ?? "",
  );
  await expect.poll(() => createdAt.textContent()).not.toBe(localTime);
  const englishLocalTime = await page.evaluate((timestamp) => {
    if (!timestamp) return "";
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  }, dateTimeBeforeLocaleSwitch);
  await expect(createdAt).toHaveText(englishLocalTime);
  await page.getByRole("tab", { name: "Internal note" }).click();
  await expect(internalDraft).toHaveValue(
    "Internal note stays private and independent.",
  );
  await page.getByRole("button", { name: "Refresh conversation" }).click();
  await expect(internalDraft).toHaveValue(
    "Internal note stays private and independent.",
  );
  expect(hydrationErrors).toEqual([]);
  await context.close();
});
