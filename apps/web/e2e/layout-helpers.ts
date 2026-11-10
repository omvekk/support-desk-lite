import { expect, type Page } from "@playwright/test";

export function detailHeadStatus(page: Page) {
  return page.locator(".ticket-detail-head .ticket-status");
}

export function detailCreatedTime(page: Page) {
  return page
    .locator(".ticket-detail-submeta > span")
    .filter({ hasText: /Created|创建于/ })
    .locator("time");
}

export async function expectNoHorizontalOverflow(page: Page, width: number) {
  const fitsViewport = await page.evaluate((maxWidth) => {
    const root = document.documentElement;
    const limit = Math.max(maxWidth, root.clientWidth);
    return root.scrollWidth <= limit + 1;
  }, width);
  expect(fitsViewport).toBe(true);
}
