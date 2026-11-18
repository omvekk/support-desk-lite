import { expect, type Locator, type Page, test } from "@playwright/test";
import { ticketAdminFixture } from "./auth-fixture";

/**
 * Guards the interaction states that only appear on focus/hover. The style
 * migration moved these treatments to Tailwind, and two precedence traps are
 * easy to reintroduce:
 *
 * - `globals.css` keeps an unlayered `button:focus-visible` outline that beats
 *   layered utilities, so the shared select field needs an important
 *   `focus:outline-none` or it paints a second ring outside the accent focus.
 * - Tailwind emits `hover:` after `aria-pressed:`, so a selected control needs
 *   an explicit `aria-pressed:hover:` rule. Without it the hover treatment
 *   repaints the selected chip/button light and hides the white label.
 *
 * Plain utility assertions would not catch either, so this checks the computed
 * style of the real controls.
 */

const INK = "rgb(19, 24, 27)";
const WHITE = "rgb(255, 255, 255)";
const SURFACE_2 = "rgb(247, 248, 246)";
const ACCENT = "rgb(13, 107, 92)";
const ACCENT_SOFT = "rgb(231, 242, 238)";
const MUTED_TEXT = "rgb(85, 98, 103)";
const INPUT_BORDER = "rgb(201, 209, 203)";

async function fillAndSignIn(page: Page) {
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/desk/overview");
}

async function colors(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      color: style.color,
    };
  });
}

/** Focus with the keyboard so `:focus-visible` matches like a real Tab press. */
async function keyboardFocusSelect(page: Page, index = 0) {
  const trigger = page.locator('[data-slot="select-trigger"]').nth(index);
  await trigger.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  // Let the 160ms border/ring transition settle before reading the colour.
  await page.waitForTimeout(400);
  return trigger;
}

test("selected controls keep their fill on hover and selects keep one focus ring", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.locator(".language-switch__button").first()).toBeVisible();

  // The login controls keep their pre-migration affordances: the selected demo
  // account still shows its accent fill at rest, turns grey on hover (the old
  // `:hover:not(:disabled)` rule outranked `[aria-pressed]`), and the demo,
  // submit and password-toggle buttons keep the pointer cursor.
  const demo = page.locator('.login-demo-account[aria-pressed="true"]').first();
  await expect(demo).toBeVisible();
  expect((await colors(demo)).background).toBe(ACCENT_SOFT);
  expect(
    await demo.evaluate((element) => getComputedStyle(element).borderColor),
  ).toBe(ACCENT);
  await demo.hover();
  await page.waitForTimeout(250);
  expect(await colors(demo)).toEqual({
    background: SURFACE_2,
    color: MUTED_TEXT,
  });
  expect(
    await demo.evaluate((element) => getComputedStyle(element).cursor),
  ).toBe("pointer");
  for (const locator of [
    page.locator('button[type="submit"]'),
    page
      .locator('button[aria-label*="密码"], button[aria-label*="password"]')
      .first(),
  ]) {
    expect(
      await locator.evaluate((element) => getComputedStyle(element).cursor),
    ).toBe("pointer");
  }
  await page.mouse.move(5, 5);

  const selectedLocale = page
    .locator('.language-switch__button[aria-pressed="true"]')
    .first();
  const otherLocale = page
    .locator('.language-switch__button[aria-pressed="false"]')
    .first();

  await selectedLocale.hover();
  await page.waitForTimeout(250);
  expect(await colors(selectedLocale)).toEqual({
    background: INK,
    color: WHITE,
  });

  await otherLocale.hover();
  await page.waitForTimeout(250);
  expect(await colors(otherLocale)).toEqual({
    background: SURFACE_2,
    color: INK,
  });

  await fillAndSignIn(page);
  await page.goto("/desk/tickets");
  await expect(page.locator(".ticket-list-filter").first()).toBeVisible();

  const selectedChip = page
    .locator('.ticket-list-filter[aria-pressed="true"]')
    .first();
  await selectedChip.hover();
  await page.waitForTimeout(250);
  expect(await colors(selectedChip)).toEqual({
    background: INK,
    color: WHITE,
  });

  // Selecting another chip while the pointer stays on it must not fall back to
  // the light hover treatment.
  const otherChip = page
    .locator('.ticket-list-filter[aria-pressed="false"]')
    .first();
  await otherChip.click();
  await expect(page.locator(".ticket-list-filter span")).toHaveCount(6);
  const newlySelected = page
    .locator('.ticket-list-filter[aria-pressed="true"]')
    .first();
  await newlySelected.hover();
  await page.waitForTimeout(250);
  expect(await colors(newlySelected)).toEqual({
    background: INK,
    color: WHITE,
  });

  // A dark-mode OS must not repaint the light-only product: the shadcn
  // primitives ship `dark:` utilities, so the `dark` variant is bound to a
  // `.dark` class in globals.css. Without that, the select background and the
  // chip hover become translucent grey (reported as a pinkish hover).
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(200);
  const darkSelect = await page
    .locator('[data-slot="select-trigger"]')
    .first()
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(darkSelect).toBe(WHITE);
  const darkChip = page
    .locator('.ticket-list-filter[aria-pressed="false"]')
    .first();
  await darkChip.hover();
  await page.waitForTimeout(250);
  expect((await colors(darkChip)).background).toBe(WHITE);
  await page.mouse.move(5, 5);
  await page.emulateMedia({ colorScheme: "light" });

  // Picking an option with the mouse closes the popup and must leave a thin
  // input border, not the keyboard focus ring (same as the Knowledge select).
  const mouseSelect = page.locator('[data-slot="select-trigger"]').first();
  await mouseSelect.click();
  await page.getByRole("option").nth(1).click();
  await page.waitForTimeout(450);
  const afterMouseSelect = await mouseSelect.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(":focus-visible"),
      boxShadow: style.boxShadow,
      borderColor: style.borderColor,
    };
  });
  expect(afterMouseSelect.focusVisible).toBe(false);
  expect(afterMouseSelect.boxShadow).toBe("none");
  expect(afterMouseSelect.borderColor).toBe(INPUT_BORDER);

  const listFocus = await (await keyboardFocusSelect(page)).evaluate(
    (element) => {
      const style = getComputedStyle(element);
      return {
        focusVisible: element.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        borderColor: style.borderColor,
      };
    },
  );
  expect(listFocus.focusVisible).toBe(true);
  expect(listFocus.outlineStyle).toBe("none");
  expect(listFocus.borderColor).toBe(ACCENT);

  // The ghost button behind the Knowledge nav toggle must not leak its hover
  // background into the dark sidebar; the frozen baseline has no hover fill.
  const knowledge = page.locator("button[aria-controls=desk-knowledge-subnav]");
  await expect(knowledge).toBeVisible();
  const hoverBefore = await knowledge.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  await knowledge.hover();
  await page.waitForTimeout(200);
  const hoverAfter = await knowledge.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(hoverAfter).toBe(hoverBefore);
  expect(hoverAfter).toBe("rgba(0, 0, 0, 0)");

  await page.locator('a[href^="/desk/tickets/"]').first().click();
  await page.waitForURL(/\/desk\/tickets\/[^/]+$/);
  await expect(
    page.locator('[data-slot="select-trigger"]').first(),
  ).toBeVisible();

  const detailFocus = await (await keyboardFocusSelect(page)).evaluate(
    (element) => {
      const style = getComputedStyle(element);
      return {
        focusVisible: element.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        borderColor: style.borderColor,
      };
    },
  );
  expect(detailFocus.focusVisible).toBe(true);
  expect(detailFocus.outlineStyle).toBe("none");
  expect(detailFocus.borderColor).toBe(ACCENT);
});
