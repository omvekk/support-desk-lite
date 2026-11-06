import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

const currentMessage = {
  id: "11111111-1111-4111-8111-111111111111",
  authorName: "Lin Zhixia",
  authorRole: "customer",
  body: "The newest message in this conversation.",
  createdAt: "2026-11-05T10:00:00.000Z",
  visibility: "public",
};
const olderMessages = [
  {
    id: "22222222-2222-4222-8222-222222222222",
    authorName: "Lin Zhixia",
    authorRole: "customer",
    body: "The oldest message in this conversation.",
    createdAt: "2026-11-01T09:00:00.000Z",
    visibility: "public",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    authorName: "Chen Mu",
    authorRole: "agent",
    body: "An older staff reply.",
    createdAt: "2026-11-02T09:00:00.000Z",
    visibility: "internal",
  },
];

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

test("staff load older messages in order without losing either draft", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.waitForTimeout(10_000);
  await signIn(page);

  await page.goto("/desk/tickets");
  const row = page.locator(".ticket-list-table tbody tr").first();
  const href = await row.getByRole("link").first().getAttribute("href");
  if (!href) throw new Error("The seeded ticket link is missing.");
  const ticketId = href.split("/").at(-1);
  if (!ticketId) throw new Error("The seeded ticket id is missing.");

  let releaseOlderPage = () => {};
  const olderPageGate = new Promise<void>((resolve) => {
    releaseOlderPage = resolve;
  });
  let olderPageRequests = 0;
  await page.route(
    `**/api/v1/tickets/${ticketId}/messages?*`,
    async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.has("beforeCreatedAt")) {
        olderPageRequests += 1;
        await olderPageGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              viewerRole: "agent",
              messages: olderMessages,
              page: { hasOlder: false, nextCursor: null },
            },
            meta: { requestId: "ticket-05-older-messages" },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            viewerRole: "agent",
            messages: [currentMessage],
            page: {
              hasOlder: true,
              nextCursor: {
                createdAt: "2026-11-02T09:00:00.000Z",
                id: "33333333-3333-4333-8333-333333333333",
              },
            },
          },
          meta: { requestId: "ticket-05-newest-messages" },
        }),
      });
    },
  );

  await page.goto(`/desk/tickets/${ticketId}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page
      .locator(".ticket-message__text")
      .filter({ hasText: currentMessage.body }),
  ).toBeVisible();

  const publicDraft = "Draft kept while older messages load.";
  const internalDraft = "Internal draft kept while older messages load.";
  await page.locator("#ticket-public-reply").fill(publicDraft);
  await page.getByRole("tab", { name: "Internal note" }).click();
  await page.locator("#ticket-internal-note").fill(internalDraft);
  await page.getByRole("tab", { name: "Public reply" }).click();

  const loadOlder = page.getByRole("button", { name: "Load older messages" });
  await expect(loadOlder).toBeVisible();
  await loadOlder.click();
  await expect(
    page.getByRole("button", { name: "Loading older messages…" }),
  ).toBeDisabled();
  expect(olderPageRequests).toBe(1);
  releaseOlderPage();

  await expect(
    page.getByRole("button", { name: "Load older messages" }),
  ).toHaveCount(0);
  await expect(
    page.locator(".ticket-timeline .ticket-message__text"),
  ).toHaveText([
    olderMessages[0].body,
    olderMessages[1].body,
    currentMessage.body,
  ]);
  await expect(
    page.locator(".ticket-message--internal .ticket-message__text"),
  ).toHaveText(olderMessages[1].body);

  await expect(page.locator("#ticket-public-reply")).toHaveValue(publicDraft);
  await page.getByRole("tab", { name: "Internal note" }).click();
  await expect(page.locator("#ticket-internal-note")).toHaveValue(
    internalDraft,
  );
});
