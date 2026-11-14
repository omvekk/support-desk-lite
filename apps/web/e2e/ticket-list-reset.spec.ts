import { expect, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

test("status changes commit a pending search immediately", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto("/desk/tickets");
  await expect(
    page.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();

  const requests: URL[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/v1/tickets") requests.push(url);
  });
  const now = new Date();
  await page.clock.install({ time: now });
  // The installed clock keeps ticking for a moment before pauseAt runs, so
  // pause just ahead of the installed time instead of at the captured instant.
  await page.clock.pauseAt(new Date(now.getTime() + 5_000));
  await page.locator("#ticket-list-search").fill("pending status search");
  // Well inside the 300 ms search debounce: the status chip must commit the
  // current editing search instead of waiting for the timer or dropping it.
  await page.clock.runFor(100);
  await page.getByRole("button", { name: /^Open\b/ }).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]?.searchParams.get("search")).toBe("pending status search");
  expect(requests[0]?.searchParams.get("status")).toBe("open");
  await page.clock.runFor(500);
  expect(requests).toHaveLength(1);
});

test("combined filters debounce together and reset cancels pending changes", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await page.goto("/desk/tickets");
  await expect(page.locator("#ticket-list-assignee")).toBeVisible();
  await expect(
    page.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();

  const reset = page.getByRole("button", { name: /^(Reset|重置)$/ });
  await expect(reset).toBeDisabled();
  const requests: URL[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/v1/tickets") requests.push(url);
  });
  let releaseResponse: () => void = () => {};
  let responseReady = false;
  const heldResponse = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  await page.route("**/api/v1/tickets?*", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("search") === "combined filter debounce") {
      const response = await route.fetch();
      responseReady = true;
      await heldResponse;
      // Reset may abort this request before its delayed response is delivered.
      await route.fulfill({ response }).catch(() => {});
    } else {
      await route.continue();
    }
  });
  const now = new Date();
  await page.clock.install({ time: now });
  // The installed clock keeps ticking for a moment before pauseAt runs, so
  // pause just ahead of the installed time instead of at the captured instant.
  await page.clock.pauseAt(new Date(now.getTime() + 5_000));
  const search = page.locator("#ticket-list-search");
  await search.fill("debounce");
  await search.fill("combined filter debounce");
  for (const [id, option] of [
    ["assignee", "Unassigned"],
    ["category", "Account & login"],
    ["priority", "Low"],
  ] as const) {
    await page.locator(`#ticket-list-${id}`).click();
    await page.clock.runFor(20);
    await page.getByRole("option", { name: option, exact: true }).click({
      force: true,
    });
    // Let the closed popup finish its transition before opening the next one;
    // otherwise its stale options remain in the accessibility tree under the
    // paused clock.
    await page.clock.runFor(200);
  }
  await page.clock.runFor(299);
  expect(requests).toHaveLength(0);
  await page.clock.runFor(1);
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]?.searchParams.get("search")).toBe(
    "combined filter debounce",
  );
  expect(requests[0]?.searchParams.get("assigneeId")).toBe("unassigned");
  expect(requests[0]?.searchParams.get("category")).toBe("account");
  expect(requests[0]?.searchParams.get("priority")).toBe("low");
  expect(requests[0]?.searchParams.get("page")).toBe("1");

  await expect.poll(() => responseReady).toBe(true);
  await search.fill("must never be requested");
  await reset.click();
  await expect(search).toHaveValue("");
  await expect(reset).toBeDisabled();
  releaseResponse();
  await page.clock.runFor(1000);
  expect(
    requests.some((url) =>
      url.searchParams.get("search")?.includes("must never"),
    ),
  ).toBe(false);
  for (const [id, option] of [
    ["assignee", "All assignees"],
    ["category", "All categories"],
    ["priority", "All priorities"],
  ] as const) {
    const trigger = page.locator(`#ticket-list-${id}`);
    await trigger.click();
    await page.clock.runFor(20);
    await expect(
      page.getByRole("option", { name: option, exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Escape");
    await page.clock.runFor(200);
  }
  await expect(page.locator(".ticket-list-filter").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.locator(".ticket-list-table tbody tr").first(),
  ).toBeVisible();
});
