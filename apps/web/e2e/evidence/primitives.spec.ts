import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Ticket 02 browser probe for the shared Dialog/Tabs primitives.
 *
 * Normal `pnpm test:e2e` runs skip this file; it requires the E2E fixture
 * route (`E2E_ENABLE_FIXTURES=true`) instead of the seeded demo data, so it is
 * run with a minimal config that has no global setup or web server:
 *
 *   CAPTURE_EVIDENCE=1 corepack pnpm exec playwright test \
 *     --config /tmp/opencode/web-style-system/primitives.config.ts
 *
 * Screenshots and assertions land in `.scratch/web-style-system/evidence/ticket-02/`.
 */
test.skip(
  process.env.CAPTURE_EVIDENCE !== "1",
  "Primitive evidence capture is opt-in; set CAPTURE_EVIDENCE=1 to run it.",
);

const outputDir = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence/ticket-02",
);

test.beforeEach(async ({ page }) => {
  mkdirSync(outputDir, { recursive: true });
  await page.goto("/e2e-fixtures/ui-primitives");
  await expect(
    page.getByRole("heading", { name: "UI primitives fixture" }),
  ).toBeVisible();
});

test("dialog dismissal, focus and error contract", async ({ page }) => {
  const opener = page.getByRole("button", { name: "Open dialog" });
  await opener.focus();
  await opener.click();

  const dialog = page.getByRole("dialog", { name: "Fixture dialog" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName("Fixture dialog");
  await expect(dialog).toHaveAccessibleDescription(
    "Escape and outside presses are suppressed while pending.",
  );
  // Focus entry: the first tabbable control inside the content.
  await expect(page.locator("#fixture-dialog-pending")).toBeFocused();

  const metrics = await dialog.evaluate((element) => {
    const style = getComputedStyle(element);
    const read = (selector: string) => {
      const target = element.querySelector(selector);
      return target ? getComputedStyle(target) : null;
    };
    return {
      borderRadius: style.borderRadius,
      boxShadow: style.boxShadow,
      fontSize: style.fontSize,
      paddingLeft: style.paddingLeft,
      width: style.width,
      descriptionFontSize: read('[data-slot="dialog-description"]')?.fontSize,
      titleFontSize: read('[data-slot="dialog-title"]')?.fontSize,
      cancelFontSize: read("#fixture-dialog-cancel")?.fontSize,
    };
  });
  // Same geometry and inherited typography as the current native dialog.
  expect(metrics).toMatchObject({
    borderRadius: "12px",
    fontSize: "16px",
    paddingLeft: "22px",
    width: "440px",
    descriptionFontSize: "13px",
    titleFontSize: "17px",
    cancelFontSize: "16px",
  });
  expect(metrics.boxShadow).not.toBe("none");
  await page.screenshot({
    path: join(outputDir, "dialog-default-en-1440.png"),
    animations: "disabled",
    caret: "hide",
  });

  // Visible role="alert" inside the dialog content.
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Fixture failure stays visible.",
  );
  await page.screenshot({
    path: join(outputDir, "dialog-error-en-1440.png"),
    animations: "disabled",
    caret: "hide",
  });

  // Default Escape dismissal returns focus to the invoking control.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // Pending lock: repeated Escape and a backdrop press keep it open.
  await opener.click();
  await page.locator("#fixture-dialog-pending").check();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.mouse.click(1430, 990);
  await expect(dialog).toBeVisible();

  // Focus stays trapped while open (re-enter the popup after the press).
  await page.locator("#fixture-dialog-pending").focus();
  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press("Tab");
    const trapped = await page.evaluate(() => {
      const element = document.activeElement;
      return Boolean(
        element?.closest('[data-slot="dialog-content"]') ??
          element?.hasAttribute("data-base-ui-focus-guard"),
      );
    });
    expect(trapped).toBe(true);
  }

  await page.locator("#fixture-dialog-pending").uncheck();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("tabs keep mounted drafts and expose only the active panel", async ({
  page,
}) => {
  const replyTab = page.getByRole("tab", { name: "Public reply" });
  const noteTab = page.getByRole("tab", { name: "Internal note" });

  await expect(replyTab).toHaveAttribute("id", "fixture-reply-tab");
  await expect(replyTab).toHaveAttribute("aria-controls", /.+/);
  const replyTabId = await replyTab.getAttribute("id");
  const replyPanelId = await replyTab.getAttribute("aria-controls");
  expect(replyPanelId).toBeTruthy();

  const replyPanel = page.locator(`#${replyPanelId}`);
  await expect(replyPanel).toHaveAttribute("role", "tabpanel");
  await expect(replyPanel).toHaveAttribute("aria-labelledby", replyTabId ?? "");

  // Roving tabIndex: only the selected tab is in the page tab order.
  await expect(replyTab).toHaveAttribute("tabindex", "0");
  await expect(noteTab).toHaveAttribute("tabindex", "-1");

  await page.locator("#fixture-reply-draft").fill("public draft");
  await noteTab.click();
  await expect(noteTab).toHaveAttribute("aria-selected", "true");
  await page.locator("#fixture-note-draft").fill("internal draft");

  // The inactive panel stays mounted but leaves the accessibility tree.
  await expect(replyPanel).toHaveAttribute("hidden", "");
  await expect(
    page.getByRole("tabpanel", { name: "Public reply" }),
  ).toHaveCount(0);
  await expect(page.locator("#fixture-reply-draft")).toHaveValue(
    "public draft",
  );

  await replyTab.click();
  await expect(page.locator("#fixture-note-draft")).toHaveValue(
    "internal draft",
  );

  // Arrow keys move focus; Enter/Space activates (manual activation).
  await replyTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(noteTab).toBeFocused();
  await expect(replyTab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(noteTab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(replyTab).toBeFocused();
  await expect(noteTab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Space");
  await expect(replyTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#fixture-reply-draft")).toHaveValue(
    "public draft",
  );

  await page.screenshot({
    path: join(outputDir, "tabs-pill-keepmounted-en-1440.png"),
    animations: "disabled",
    caret: "hide",
  });
});

test("select field variant keeps the ticket select treatment", async ({
  page,
}) => {
  const trigger = page.getByRole("combobox", { name: "Fixture ticket status" });
  const base = await trigger.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
      borderRadius: style.borderRadius,
      color: style.color,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      height: style.height,
      lineHeight: style.lineHeight,
      paddingBottom: style.paddingBottom,
      paddingLeft: style.paddingLeft,
      paddingTop: style.paddingTop,
    };
  });
  expect(base).toMatchObject({
    backgroundColor: "rgb(255, 255, 255)",
    borderColor: "rgb(201, 209, 203)",
    borderRadius: "7px",
    color: "rgb(19, 24, 27)",
    fontSize: "15px",
    fontWeight: "400",
    height: "38px",
    lineHeight: "normal",
    paddingBottom: "8px",
    paddingLeft: "10px",
    paddingTop: "8px",
  });

  const icon = await trigger.locator("svg").boundingBox();
  expect(icon?.width).toBe(14);
  expect(icon?.height).toBe(14);

  await trigger.hover();
  await expect
    .poll(() =>
      trigger.evaluate((element) => getComputedStyle(element).borderColor),
    )
    .toBe("rgb(181, 191, 184)");

  await trigger.focus();
  await expect
    .poll(() =>
      trigger.evaluate((element) => getComputedStyle(element).boxShadow),
    )
    .toContain("0px 0px 0px 3px");
  await expect
    .poll(() =>
      trigger.evaluate((element) => getComputedStyle(element).borderColor),
    )
    .toBe("rgb(13, 107, 92)");

  const disabled = page.getByRole("combobox", {
    name: "Fixture disabled status",
  });
  const disabledStyle = await disabled.evaluate((element) => {
    const style = getComputedStyle(element);
    return { cursor: style.cursor, opacity: style.opacity };
  });
  expect(disabledStyle).toEqual({ cursor: "wait", opacity: "0.65" });

  await trigger.click();
  const content = page.locator('[data-slot="select-content"]');
  await expect(content).toBeVisible();
  const contentStyle = await content.evaluate((element) => {
    const style = getComputedStyle(element);
    return { borderRadius: style.borderRadius, boxShadow: style.boxShadow };
  });
  expect(contentStyle.borderRadius).toBe("10px");
  expect(contentStyle.boxShadow).not.toBe("none");
  await page.screenshot({
    path: join(outputDir, "select-field-open-en-1440.png"),
    animations: "disabled",
    caret: "hide",
  });
});

test("tab variants keep their selected appearance", async ({ page }) => {
  const replyTab = page.getByRole("tab", { name: "Public reply" });
  const editTab = page.getByRole("tab", { name: "Edit" });

  const pillSelected = await replyTab.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      borderColor: style.borderColor,
      borderRadius: style.borderRadius,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      height: style.height,
    };
  });
  expect(pillSelected.background).toBe("rgb(255, 255, 255)");
  expect(pillSelected.borderColor).toBe("rgb(201, 209, 203)");
  expect(pillSelected.borderRadius).toBe("6px");
  expect(pillSelected.fontSize).toBe("12px");
  expect(pillSelected.fontWeight).toBe("550");
  expect(pillSelected.height).toBe("28px");

  const previewTab = page.getByRole("tab", { name: "Preview" });
  // Unselected appearance is measured before any hover from a click.
  const segmentedUnselected = await previewTab.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(segmentedUnselected).toBe("rgb(255, 255, 255)");

  await previewTab.click();
  const segmentedSelected = await previewTab.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      borderColor: style.borderColor,
      borderRadius: style.borderRadius,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      height: style.height,
    };
  });

  // Inverted selected state of the knowledge editor tabs. Typography matches
  // the frozen baseline (16px/400) that the knowledge tabs render today.
  // The colour transition needs to settle before comparing.
  await expect
    .poll(() =>
      editTab.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe("rgb(255, 255, 255)");
  await expect
    .poll(() =>
      previewTab.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      ),
    )
    .toBe("rgb(19, 24, 27)");
  expect(segmentedSelected.borderRadius).toBe("7px");
  expect(segmentedSelected.fontSize).toBe("16px");
  expect(segmentedSelected.fontWeight).toBe("400");
  expect(segmentedSelected.height).toBe("32px");
  await expect
    .poll(() =>
      previewTab.evaluate((element) => getComputedStyle(element).borderColor),
    )
    .toBe("rgb(19, 24, 27)");

  await page.screenshot({
    path: join(outputDir, "tabs-segmented-selected-en-1440.png"),
    animations: "disabled",
    caret: "hide",
  });
});
