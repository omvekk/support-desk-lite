import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

type LayoutSnapshot = {
  scrollY: number;
  busy: boolean;
  hasList: boolean;
  countBadges: number;
  filterGroup: { x: number; y: number; height: number } | null;
  buttons: Array<{ x: number; y: number; width: number; height: number }>;
};

type Observation = {
  status: string;
  isAll: boolean;
  round: "first" | "repeat";
  busy: boolean;
  hasList: boolean;
  countBadges: number;
  shiftDuringLoad: number;
};

async function snapshotLayout(page: Page): Promise<LayoutSnapshot> {
  return page.evaluate(() => {
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".ticket-list-filter"),
    );
    const rect = buttons[0]?.parentElement?.getBoundingClientRect();
    return {
      scrollY: window.scrollY,
      busy: Boolean(
        document.querySelector('.ticket-list-table-wrap[aria-busy="true"]'),
      ),
      hasList: Boolean(document.querySelector(".ticket-list-table-wrap")),
      countBadges: document.querySelectorAll(".ticket-list-filter span").length,
      filterGroup: rect ? { x: rect.x, y: rect.y, height: rect.height } : null,
      buttons: buttons.map((button) => {
        const buttonRect = button.getBoundingClientRect();
        return {
          x: buttonRect.x,
          y: buttonRect.y,
          width: buttonRect.width,
          height: buttonRect.height,
        };
      }),
    };
  });
}

function maxButtonPositionShift(before: LayoutSnapshot, after: LayoutSnapshot) {
  return Math.max(
    0,
    ...before.buttons.flatMap((button, index) => {
      const next = after.buttons[index];
      return next
        ? [
            Math.abs(button.x - next.x),
            Math.abs(button.y - next.y),
            Math.abs(button.width - next.width),
            Math.abs(button.height - next.height),
          ]
        : [];
    }),
    Math.abs((before.filterGroup?.x ?? 0) - (after.filterGroup?.x ?? 0)),
    Math.abs((before.filterGroup?.y ?? 0) - (after.filterGroup?.y ?? 0)),
    Math.abs(
      (before.filterGroup?.height ?? 0) - (after.filterGroup?.height ?? 0),
    ),
    Math.abs(before.scrollY - after.scrollY),
  );
}

async function measureStatusChanges(
  page: Page,
  width: number,
  labels: readonly string[],
) {
  await page.setViewportSize({ width, height: 844 });
  await page.reload();
  await expect(
    page.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();
  await expect(page.locator(".ticket-list-filter span")).toHaveCount(6);

  await page.route("http://127.0.0.1:4410/api/v1/tickets?*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 450));
    await route.continue();
  });

  const observations: Observation[] = [];

  for (const round of ["first", "repeat"] as const) {
    for (const [index, label] of labels.entries()) {
      const before = await snapshotLayout(page);
      const filterButtons = page.locator(".ticket-list-filter");
      await expect(filterButtons).toHaveCount(6);
      await filterButtons.nth(index).click();
      const pendingState = page.locator(
        '.ticket-list-table-wrap[aria-busy="true"]',
      );
      const isColdRequest = round === "first" && index !== 0;
      if (isColdRequest) {
        await expect(pendingState).toBeVisible();
      } else {
        await page.waitForTimeout(30);
      }
      const pending = await snapshotLayout(page);
      if (isColdRequest) {
        await expect(pendingState).toBeHidden();
        await expect(page.locator(".ticket-list-filter span")).toHaveCount(6);
      } else {
        await page.waitForTimeout(500);
      }
      observations.push({
        status: label,
        isAll: index === 0,
        round,
        busy: pending.busy,
        hasList: pending.hasList,
        countBadges: pending.countBadges,
        shiftDuringLoad: maxButtonPositionShift(before, pending),
      });
    }
  }

  await page.unroute("http://127.0.0.1:4410/api/v1/tickets?*");
  console.log(`LAYOUT_OBSERVATIONS_${width}=${JSON.stringify(observations)}`);
  return observations;
}

test("status filter buttons keep their positions while new list queries load", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    locale: "zh-CN",
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.waitForTimeout(10_100);
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: /登录|Sign in/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto("/desk/tickets");
  await expect(
    page.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();

  const chineseLabels = [
    "全部",
    "待处理",
    "进行中",
    "待客户回复",
    "已解决",
    "已关闭",
  ];
  const englishLabels = [
    "All",
    "Open",
    "In Progress",
    "Waiting Customer",
    "Resolved",
    "Closed",
  ];
  const observations = [
    ...(await measureStatusChanges(page, 390, chineseLabels)),
    ...(await measureStatusChanges(page, 1440, chineseLabels)),
  ];

  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  observations.push(
    ...(await measureStatusChanges(page, 390, englishLabels)),
    ...(await measureStatusChanges(page, 1440, englishLabels)),
  );
  await context.close();

  const firstStatusChanges = observations.filter(
    (observation) => observation.round === "first" && !observation.isAll,
  );
  const repeatedChanges = observations.filter(
    (observation) => observation.round === "repeat",
  );
  expect(firstStatusChanges).toHaveLength(20);
  expect(firstStatusChanges.every((observation) => observation.busy)).toBe(
    true,
  );
  expect(firstStatusChanges.every((observation) => observation.hasList)).toBe(
    true,
  );
  expect(
    firstStatusChanges.every((observation) => observation.countBadges === 6),
  ).toBe(true);
  expect(
    firstStatusChanges.every((observation) => observation.shiftDuringLoad <= 1),
  ).toBe(true);
  expect(repeatedChanges.every((observation) => observation.hasList)).toBe(
    true,
  );
  expect(
    repeatedChanges.every((observation) => observation.shiftDuringLoad <= 1),
  ).toBe(true);
});

test("classic scrollbars do not resize the workspace when a list becomes shorter", async ({
  playwright,
  baseURL,
}) => {
  const browser = await playwright.chromium.launch({
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  });
  const context = await browser.newContext({
    baseURL,
    locale: "en-US",
    viewport: { width: 1440, height: 760 },
  });
  try {
    const page = await context.newPage();
    await page.goto("/login");
    await page.locator("#email").fill(ticketAdminFixture.email);
    await page.locator("#password").fill(ticketAdminFixture.password);
    await page.getByRole("button", { name: /登录|Sign in/ }).click();
    await expect(page).toHaveURL(/\/desk\/overview$/);
    await page.goto("/desk/tickets");
    await expect(page.locator(".ticket-list-filter span")).toHaveCount(6);
    const geometry = () =>
      page.evaluate(() => {
        const controls = document
          .querySelector(".ticket-list-controls")
          ?.getBoundingClientRect();
        return {
          x: controls?.x,
          width: controls?.width ?? 0,
          overflow: document.documentElement.scrollHeight > innerHeight,
          gutter:
            innerWidth - document.documentElement.getBoundingClientRect().width,
        };
      });
    const before = await geometry();
    expect(before.overflow).toBe(true);
    expect(before.gutter).toBeGreaterThan(0);
    const counts = await page
      .locator(".ticket-list-filter span")
      .allTextContents();
    const smallest = counts
      .slice(1)
      .reduce(
        (result, count, index) =>
          Number(count) < result.count
            ? { index: index + 1, count: Number(count) }
            : result,
        { index: 1, count: Number.POSITIVE_INFINITY },
      );
    await page.locator(".ticket-list-filter").nth(smallest.index).click();
    await expect.poll(async () => (await geometry()).overflow).toBe(false);
    const after = await geometry();
    expect(after.x).toBe(before.x);
    expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(1);
    expect(after.gutter).toBe(before.gutter);
    await page.locator(".ticket-list-filter").first().click();
    await expect.poll(async () => (await geometry()).overflow).toBe(true);
    expect((await geometry()).width).toBe(before.width);
  } finally {
    await context.close();
    await browser.close();
  }
});
