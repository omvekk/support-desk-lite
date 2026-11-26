import { expect, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";
import { demoTicketId } from "./demo-fixtures";
import { expectNoHorizontalOverflow } from "./layout-helpers";

async function signIn(
  page: Page,
  email: string,
  password: string,
  landing: "portal" | "desk",
) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(
    landing === "portal" ? /\/portal\/tickets$/ : /\/desk\/overview$/,
  );
}

function observeBusinessPosts(page: Page) {
  const paths: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.startsWith("/api/v1/tickets/")) {
      paths.push(path);
    }
  });
  return paths;
}

test.describe("Demo Mode ticket replies", () => {
  test.skip(process.env.E2E_BUSINESS_READ_ONLY !== "true");

  test("Customer can prepare an empty and populated reply without sending", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await signIn(
      page,
      "lin.zhixia@northwind.example",
      "support-demo",
      "portal",
    );
    await page.goto(`/portal/tickets/${demoTicketId("invitation-delivery")}`);
    await expect(page.getByText("Demo Mode", { exact: true })).toHaveCount(1);
    await expect(
      page.getByText("Replies are disabled in this deployment."),
    ).toHaveCount(0);

    const requests = observeBusinessPosts(page);
    const reply = page.locator("#ticket-public-reply");
    await expect(reply).toBeEnabled();
    await page.getByRole("button", { name: "Send reply", exact: true }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toBeVisible();
    await expect(
      page.getByText("Enter a reply between 2 and 4,000 characters."),
    ).toHaveCount(0);

    const draft = "A public reply draft retained in Demo Mode.";
    await reply.fill(draft);
    await page.getByRole("button", { name: "Send reply", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(reply).toHaveValue(draft);
    expect(requests).toEqual([]);
    await expect(page.getByRole("button", { name: "Sending…" })).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(page.getByText("演示模式", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: "演示模式下无法执行此操作" }),
    ).toBeVisible();
    await expect(reply).toHaveValue(draft);
  });

  test("Support staff can prepare independent drafts and insert a suggestion", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    // The isolated API retains Better Auth's production sign-in limiter.
    await page.waitForTimeout(10_000);
    await signIn(
      page,
      ticketAdminFixture.email,
      ticketAdminFixture.password,
      "desk",
    );
    const ticketId = demoTicketId("csv-encoding");
    await page.goto(`/desk/tickets/${ticketId}`);
    await expect(page.getByText("Demo Mode", { exact: true })).toHaveCount(1);
    await expect(page.locator(".ticket-readonly-composer")).toHaveCount(0);

    const requests = observeBusinessPosts(page);
    const reply = page.locator("#ticket-public-reply");
    const note = page.locator("#ticket-internal-note");
    const panel = page.locator(".ticket-analysis-card");
    await expect(
      panel.getByRole("button", { name: "Insert into reply" }),
    ).toBeVisible();
    await expect(reply).toBeEnabled();

    await page.getByRole("button", { name: "Send reply", exact: true }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toBeVisible();
    await expect(
      page.getByText("Enter a reply between 2 and 4,000 characters."),
    ).toHaveCount(0);

    await page.getByRole("tab", { name: "Internal note" }).click();
    const noteDraft = "An independent internal note draft.";
    await note.fill(noteDraft);
    await page.getByRole("button", { name: "Add internal note" }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toBeVisible();
    await expect(note).toHaveValue(noteDraft);
    await expect(
      page.getByText("Enter an internal note between 2 and 4,000 characters."),
    ).toHaveCount(0);

    await panel.getByRole("button", { name: "Insert into reply" }).click();
    const suggestion = await reply.inputValue();
    expect(suggestion.length).toBeGreaterThan(0);
    await expect(reply).toBeFocused();

    await page.getByRole("tab", { name: "Internal note" }).click();
    await expect(note).toHaveValue(noteDraft);
    await page.getByRole("tab", { name: "Public reply" }).click();
    const replyDraft = "A reviewed reply draft that remains local.";
    await reply.fill(replyDraft);
    await panel.getByRole("button", { name: "Insert into reply" }).click();
    const replaceDialog = page.getByRole("dialog", {
      name: "Replace the public reply draft?",
    });
    await expect(replaceDialog).toBeVisible();
    await replaceDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(reply).toHaveValue(replyDraft);
    await panel.getByRole("button", { name: "Insert into reply" }).click();
    await page
      .getByRole("dialog", { name: "Replace the public reply draft?" })
      .getByRole("button", { name: "Replace draft" })
      .click();
    await expect(reply).toHaveValue(suggestion);
    await page.getByRole("button", { name: "Send reply", exact: true }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "This action is unavailable in demo mode." }),
    ).toBeVisible();
    await expect(reply).toHaveValue(suggestion);
    expect(requests).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(page.getByText("演示模式", { exact: true })).toBeVisible();
    await expect(reply).toHaveValue(suggestion);
    await page.getByRole("tab", { name: "内部备注" }).click();
    await expect(note).toHaveValue(noteDraft);
  });
});
