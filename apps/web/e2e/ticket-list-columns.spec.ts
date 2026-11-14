import { expect, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

test("column boundaries stay fixed across status, search and dropdown filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: /登录|Sign in/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto("/desk/tickets");
  const row = page.locator(".ticket-list-table tbody tr").first();
  await expect(row).toBeVisible();
  const subject = (
    (await row.locator(".ticket-list-subject").textContent()) ?? ""
  ).trim();
  await expect(page.locator(".ticket-list-table th").nth(0)).toHaveText(
    /^(Ticket|工单)$/,
  );
  await expect(page.locator(".ticket-list-table th").nth(1)).toHaveText(
    /^(Subject|主题)$/,
  );
  await expect(page.locator(".ticket-list-page-head p")).toHaveCount(0);
  await expect(row.locator(".ticket-list-subject")).toHaveAttribute(
    "title",
    subject,
  );
  const category = (
    (await row.locator("td").nth(3).textContent()) ?? ""
  ).trim();
  const priority = (
    (await row.locator("td").nth(4).textContent()) ?? ""
  ).trim();
  const status = ((await row.locator("td").nth(5).textContent()) ?? "").trim();
  const assignee = (
    (await row
      .locator("td")
      .nth(6)
      .locator(".ticket-list-person > span:last-child")
      .textContent()) ?? ""
  ).trim();
  const columns = () =>
    page.locator(".ticket-list-table thead th").evaluateAll((cells) =>
      cells.map((cell) => {
        const rect = cell.getBoundingClientRect();
        return { x: rect.x, width: rect.width };
      }),
    );
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    const before = await columns();
    const unchanged = async () => {
      await expect(row).toBeVisible();
      await expect(page.locator(".ticket-list-table-wrap")).toHaveAttribute(
        "aria-busy",
        "false",
      );
      expect(await columns()).toEqual(before);
    };
    await page
      .locator(".ticket-list-filter")
      .filter({ hasText: new RegExp(`^${status}`) })
      .click();
    await unchanged();
    await page.locator("#ticket-list-search").fill(subject);
    // Wait for the debounce and the matching server result, not just the input.
    await expect(page.locator(".ticket-list-table tbody tr")).toHaveCount(1);
    await unchanged();
    for (const [id, label] of [
      ["category", category],
      ["priority", priority],
      ["assignee", assignee],
    ]) {
      const response = page.waitForResponse((result) => {
        const url = new URL(result.url());
        return (
          url.pathname === "/api/v1/tickets" &&
          url.searchParams.has(id === "assignee" ? "assigneeId" : id)
        );
      });
      await page.locator(`#ticket-list-${id}`).click();
      await page.getByRole("option", { name: label, exact: true }).click();
      await response;
      await unchanged();
    }
    await page.getByRole("button", { name: /^(Reset|重置)$/ }).click();
    await unchanged();
    // Long subjects truncate and names wrap without resizing adjacent columns.
    await row.locator(".ticket-list-subject").evaluate((element) => {
      element.textContent = "LongUnbrokenSubject".repeat(30);
    });
    expect(
      await row.locator(".ticket-list-subject").evaluate((element) => ({
        ellipsis: getComputedStyle(element).textOverflow,
        whiteSpace: getComputedStyle(element).whiteSpace,
        truncated: element.scrollWidth > element.clientWidth,
      })),
    ).toEqual({ ellipsis: "ellipsis", whiteSpace: "nowrap", truncated: true });
    await row
      .locator("td")
      .nth(2)
      .locator(".ticket-list-person > span:last-child")
      .evaluate((element) => {
        element.textContent = "LongCustomerName".repeat(20);
      });
    expect(await columns()).toEqual(before);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(row).toBeVisible();
  }
});
