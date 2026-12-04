import { expect, type Page, test } from "@playwright/test";
import { authFixture, ticketAdminFixture } from "./auth-fixture";
import { demoTicketId } from "./demo-fixtures";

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

test("full-business sign-in starts blank and accepts an Admin's credentials", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_BUSINESS_READ_ONLY === "true",
    "This sign-in is for full-business mode.",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");

  await expect(page.locator("#email")).toHaveValue("");
  await expect(page.locator("#password")).toHaveValue("");
  await expect(page.getByRole("region", { name: "Demo accounts" })).toHaveCount(
    0,
  );
  await expect(
    page.getByText(
      "Sign in to Support Desk Lite with your account email and password.",
    ),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByText("使用你的账号邮箱和密码登录 Support Desk Lite。"),
  ).toBeVisible();
  await expect(page.locator("#email")).toHaveValue("");
  await expect(page.locator("#password")).toHaveValue("");
  const pageWidth = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(pageWidth.scroll).toBeLessThanOrEqual(pageWidth.client);

  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(page.locator(".desk-user-card__name")).toHaveText(
    ticketAdminFixture.name,
  );
});

test("public Demo keeps its demo cards and requires the normal submit action", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_BUSINESS_READ_ONLY !== "true",
    "This sign-in is for public read-only Demo mode.",
  );
  await page.goto("/login");

  await expect(page.locator("#email")).toHaveValue(
    "su.rui@supportdesk.example",
  );
  await expect(page.locator("#password")).toHaveValue("support-demo");
  const accounts = page.getByRole("region", { name: "Demo accounts" });
  await expect(accounts.getByRole("button")).toHaveCount(5);
  await accounts.getByRole("button", { name: /林知夏/ }).click();
  await expect(page.locator("#email")).toHaveValue(
    "lin.zhixia@northwind.example",
  );
  await expect(page.locator("#password")).toHaveValue("support-demo");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await expect(page.locator(".portal-user__name")).toHaveText("林知夏");
});

test("renders the Accept-Language locale in the production response", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "zh-CN" });
  const page = await context.newPage();
  const hydrationErrors = watchHydrationErrors(page);

  const response = await page.goto("/login");
  expect(response?.status()).toBe(200);
  const html = await response?.text();
  expect(html).toContain('<html lang="zh-CN"');
  expect(html).toContain("把每一次求助");
  await expect(page).toHaveTitle("登录 · Support Desk Lite");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator(".login-hero h1")).toContainText("可追踪的进展");
  expect(hydrationErrors).toEqual([]);
  await context.close();
});

test("a saved preference takes precedence over Accept-Language", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "zh-CN" });
  const page = await context.newPage();
  await context.addCookies([
    {
      name: "support-desk-locale",
      value: "en",
      url: "http://127.0.0.1:3410",
    },
  ]);

  await page.goto("/login");

  await expect(page).toHaveTitle("Sign in · Support Desk Lite");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".login-hero h1")).toContainText(
    "trackable progress",
  );
  await context.close();
});

test("an invalid cookie falls back through Accept-Language and English default", async ({
  browser,
}) => {
  const cases = [
    {
      expectedHeading: "可追踪的进展",
      expectedLocale: "zh-CN",
      locale: "zh-TW",
    },
    {
      expectedHeading: "trackable progress",
      expectedLocale: "en",
      locale: "fr-CA",
    },
  ] as const;

  for (const scenario of cases) {
    const context = await browser.newContext({
      locale: scenario.locale,
    });
    const page = await context.newPage();
    await context.addCookies([
      {
        name: "support-desk-locale",
        value: "fr",
        url: "http://127.0.0.1:3410",
      },
    ]);

    const response = await page.goto("/login");
    expect(response?.status()).toBe(200);
    expect(await response?.text()).toContain(
      `<html lang="${scenario.expectedLocale}"`,
    );
    await expect(page.locator("html")).toHaveAttribute(
      "lang",
      scenario.expectedLocale,
    );
    await expect(page.locator(".login-hero h1")).toContainText(
      scenario.expectedHeading,
    );
    await context.close();
  }
});

test("sequential requests with different locales do not share cached language", async ({
  browser,
}) => {
  const chineseContext = await browser.newContext({ locale: "zh-CN" });
  const chinesePage = await chineseContext.newPage();
  const chineseResponse = await chinesePage.goto("/login");
  expect(await chineseResponse?.text()).toContain('<html lang="zh-CN"');
  await expect(chinesePage.locator("html")).toHaveAttribute("lang", "zh-CN");

  const englishContext = await browser.newContext({ locale: "en-US" });
  const englishPage = await englishContext.newPage();
  const englishResponse = await englishPage.goto("/login");
  expect(await englishResponse?.text()).toContain('<html lang="en"');
  await expect(englishPage.locator("html")).toHaveAttribute("lang", "en");
  await expect(englishPage.locator(".login-hero h1")).toContainText(
    "trackable progress",
  );
  await chineseContext.close();
  await englishContext.close();
});

test("switching language keeps the URL and entered login values", async ({
  page,
}) => {
  await page.goto("/login");
  const email = page.locator("#email");
  const password = page.locator("#password");
  await email.fill("draft@example.test");
  await password.fill("unsubmitted-password");
  const originalUrl = page.url();

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();

  await expect(page).toHaveURL(originalUrl);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", { name: "进入 Support Desk Lite" }),
  ).toBeVisible();
  await expect(email).toHaveValue("draft@example.test");
  await expect(password).toHaveValue("unsubmitted-password");
  await expect(page.getByRole("button", { name: "简体中文" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "切换到英文" }),
  ).toHaveAttribute("aria-pressed", "false");
  expect(
    (await page.context().cookies()).find(
      (cookie) => cookie.name === "support-desk-locale",
    )?.value,
  ).toBe("zh-CN");
});

test("signs in once, locks credentials, resolves the API user, and signs out", {
  tag: "@smoke",
}, async ({ page }) => {
  let releaseNavigation: (() => void) | undefined;
  let navigationStarted: (() => void) | undefined;
  let releaseCurrentUser: (() => void) | undefined;
  let currentUserStarted: (() => void) | undefined;
  const navigationGate = new Promise<void>((resolve) => {
    releaseNavigation = resolve;
  });
  const navigationStartedPromise = new Promise<void>((resolve) => {
    navigationStarted = resolve;
  });
  const currentUserGate = new Promise<void>((resolve) => {
    releaseCurrentUser = resolve;
  });
  const currentUserStartedPromise = new Promise<void>((resolve) => {
    currentUserStarted = resolve;
  });
  let signInRequests = 0;

  await page.route("**/api/auth/sign-in/email", async (route) => {
    signInRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.route("**/api/v1/me", async (route) => {
    currentUserStarted?.();
    await currentUserGate;
    await route.continue();
  });
  await page.route("**/desk/overview**", async (route) => {
    navigationStarted?.();
    await navigationGate;
    await route.continue();
  });

  await page.goto("/login");
  await page.locator("#email").fill(authFixture.email);
  await page.locator("#password").fill(authFixture.password);
  const submit = page.locator(".login-submit");
  await submit.click();

  await expect(submit).toBeDisabled();
  await expect(submit.locator(".login-spinner")).toBeVisible();
  await expect(page.locator("#email")).toBeDisabled();
  await expect(page.locator("#password")).toBeDisabled();
  await expect(page.locator("#email")).toHaveValue(authFixture.email);

  await currentUserStartedPromise;
  await expect(submit).toBeDisabled();
  await expect(page.locator("#email")).toBeDisabled();
  await expect(page.locator("#password")).toBeDisabled();
  expect(signInRequests).toBe(1);
  const unlockedSelections: string[] = [];
  page.on("console", (message) => {
    if (message.text() === "login-demo-selection-unlocked")
      unlockedSelections.push(message.text());
  });
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector(".login-form input:not(:disabled)")) {
        console.error("login-credentials-unlocked");
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
  });
  releaseCurrentUser?.();

  await navigationStartedPromise;
  try {
    // Playwright DOM calls wait for document navigation. The observer watches
    // the outgoing page while its replacement response is deliberately held.
    await page.waitForTimeout(300);
    expect(unlockedSelections).toEqual([]);
    expect(signInRequests).toBe(1);
  } finally {
    releaseNavigation?.();
  }

  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  expect(signInRequests).toBe(1);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("Admin login stays in Overview and logout does not refetch /me", async ({
  page,
}) => {
  const unauthorizedCurrentUserResponses: string[] = [];
  const canceledLoginRequests: string[] = [];
  let holdOverview = false;
  let releaseOverview: (() => void) | undefined;
  const overviewGate = new Promise<void>((resolve) => {
    releaseOverview = resolve;
  });
  let requestPhase: "login" | "logout" = "login";
  page.on("response", (response) => {
    if (response.url().includes("/api/v1/me") && response.status() === 401) {
      unauthorizedCurrentUserResponses.push(response.url());
    }
  });
  page.on("requestfailed", (request) => {
    if (
      requestPhase === "login" &&
      /get-session|\/api\/v1\/me/.test(request.url())
    ) {
      canceledLoginRequests.push(
        `${request.method()} ${new URL(request.url()).pathname}: ${request.failure()?.errorText}`,
      );
    }
  });
  await page.route("**/api/auth/get-session**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.continue();
  });
  await page.route("**/api/v1/overview", async (route) => {
    if (holdOverview) await overviewGate;
    await route.continue();
  });

  await page.goto("/login");
  await page.locator("#email").fill("su.rui@supportdesk.example");
  await page.locator("#password").fill("support-demo");
  const overviewResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/overview") && response.status() === 200,
  );
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.locator(".desk-user-card__name")).toHaveText("苏芮");
  await expect(page.locator(".desk-scope-tag__label")).toContainText("Admin");
  expect((await (await overviewResponse).json()).data.viewerRole).toBe("admin");
  await expect(page.locator(".support-overview-count-grid")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/desk\/overview$/);
  expect(canceledLoginRequests).toEqual([]);

  holdOverview = true;
  const pendingOverview = page.waitForRequest("**/api/v1/overview");
  await page.reload();
  await pendingOverview;
  requestPhase = "logout";
  await page.getByRole("button", { name: "Sign out" }).click();
  releaseOverview?.();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await page.waitForTimeout(500);
  expect(
    unauthorizedCurrentUserResponses,
    `Canceled login requests: ${JSON.stringify(canceledLoginRequests)}`,
  ).toEqual([]);
});

test("signed-in staff entry routes return to Overview and preserve explicit ticket routes", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#email").fill("chen.mu@supportdesk.example");
  await page.locator("#password").fill("support-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);

  for (const route of ["/login", "/", "/app"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/desk\/overview$/);
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  }

  const detailHref = `/desk/tickets/${demoTicketId("csv-encoding")}`;
  await page.goto(detailHref);
  await expect(page).toHaveURL(new RegExp(`${detailHref}$`));
  await expect(page.locator(".ticket-detail-eyebrow")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("shows public demo identities and opens the customer portal", async ({
  page,
}) => {
  test.skip(
    process.env.E2E_BUSINESS_READ_ONLY !== "true",
    "This sign-in is for public read-only Demo mode.",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");
  const accounts = page.getByRole("region", { name: "Demo accounts" });
  await expect(accounts.getByRole("button")).toHaveCount(5);
  await expect(
    page.getByText("isolation.customer@northwind.example"),
  ).toHaveCount(0);

  await accounts.getByRole("button", { name: /林知夏/ }).click();
  await expect(page.locator("#email")).toHaveValue(
    "lin.zhixia@northwind.example",
  );
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await expect(page.getByRole("heading", { name: "My tickets" })).toBeVisible();
  await expect(page.getByText("林知夏", { exact: true })).toBeVisible();
  await page.goto("/login");
  await expect(page).toHaveURL(/\/portal\/tickets$/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();
  await expect(
    page.getByRole("heading", { name: "进入 Support Desk Lite" }),
  ).toBeVisible();
  const agentAccount = page
    .getByRole("region", { name: "演示账号" })
    .getByRole("button", { name: /陈牧/ });
  await agentAccount.click();
  await expect(page.locator("#email")).toHaveValue(
    "chen.mu@supportdesk.example",
  );
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "概览" })).toBeVisible();
});

test("current-user verification failure returns to an actionable login form", async ({
  page,
}) => {
  await page.route("**/api/v1/me", (route) => route.abort());
  await page.goto("/login");
  await page.locator("#email").fill(authFixture.email);
  await page.locator("#password").fill(authFixture.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.locator(".login-error")).toContainText(
    "Your session has expired. Sign in again.",
  );
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("#email")).toHaveValue(authFixture.email);
  await expect(page.locator("#password")).toBeVisible();
  await expect(page.locator("#password")).toHaveValue(authFixture.password);
  await expect(page.getByRole("region", { name: "Demo accounts" })).toHaveCount(
    process.env.E2E_BUSINESS_READ_ONLY === "true" ? 1 : 0,
  );
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
});

test("keeps two independent local draft states when the locale refreshes", async ({
  page,
}) => {
  await page.goto("/e2e-fixtures/locale-drafts");
  const publicDraft = page.getByTestId("public-reply-draft");
  const internalDraft = page.getByTestId("internal-note-draft");
  await publicDraft.fill("Public reply in progress");
  await internalDraft.fill("Internal note in progress");

  await page
    .getByRole("button", { name: "Switch to Simplified Chinese" })
    .click();

  await expect(
    page.getByRole("heading", { name: "语言切换草稿验证" }),
  ).toBeVisible();
  await expect(publicDraft).toHaveValue("Public reply in progress");
  await expect(internalDraft).toHaveValue("Internal note in progress");
  await publicDraft.fill("");
  await expect(internalDraft).toHaveValue("Internal note in progress");
});

test("repeated login and logout never retain an earlier logout error", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const accounts = [
    {
      email: "su.rui@supportdesk.example",
      name: "苏芮",
      password: "support-demo",
      role: "admin",
    },
    {
      email: "chen.mu@supportdesk.example",
      name: "陈牧",
      password: "support-demo",
      role: "agent",
    },
    {
      email: "lin.zhixia@northwind.example",
      name: "林知夏",
      password: "support-demo",
      role: "customer",
    },
  ] as const;
  for (const account of accounts) {
    await page.goto("/login");
    await page.locator("#email").fill(account.email);
    await page.locator("#password").fill(account.password);
    await page.locator(".login-submit").click();
    await expect(page).toHaveURL(
      account.role === "customer" ? /\/portal\/tickets$/ : /\/desk\/overview$/,
    );
    const identity =
      account.role === "customer"
        ? ".portal-user__name"
        : ".desk-user-card__name";
    await expect(page.locator(identity)).toHaveText(account.name);
    await expect(page.locator(".workspace-action-error")).toHaveCount(0);
    await page.reload();
    await expect(page.locator(identity)).toHaveText(account.name);
    await expect(page.locator(".workspace-action-error")).toHaveCount(0);
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.locator(".login-submit")).toBeEnabled();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator(".login-error")).toHaveCount(0);
  }
});

test("a session-check network failure can retry without signing out", async ({
  page,
}) => {
  let failed = true;
  let signOutRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/auth/sign-out")) signOutRequests++;
  });
  await page.route("**/api/auth/get-session**", (route) =>
    failed
      ? route.fulfill({ status: 503, json: { message: "Unavailable" } })
      : route.continue(),
  );
  await page.goto("/login");
  await expect(page.locator(".login-error")).toHaveText(
    "Could not verify your session. Try again.",
  );
  await expect(page.locator(".login-demo-account")).toHaveCount(0);
  failed = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".login-submit")).toBeEnabled();
  await expect(page.locator("#email")).toBeVisible();
  expect(signOutRequests).toBe(0);
});

test("credential and network errors retain input and allow another attempt", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill("wrong-password");
  await page.locator(".login-submit").click();
  await expect(page.locator(".login-error")).toHaveText(
    "The email or password is incorrect.",
  );
  await expect(page.locator("#password")).toHaveValue("wrong-password");
  await expect(page.locator(".login-submit")).toBeEnabled();
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.locator(".login-submit").click();
  await expect(page.locator(".login-error")).toHaveText(
    "Could not sign in. Check your connection and try again.",
  );
  await expect(page.locator(".login-submit")).toBeEnabled();
  await page.unroute("**/api/auth/sign-in/email");
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.locator(".login-submit").click();
  await expect(page.locator(".desk-user-card__name")).toHaveText(
    ticketAdminFixture.name,
  );
  await expect(page.locator(".workspace-action-error")).toHaveCount(0);
});

test("failed logout stays in the workspace and a retry returns to login", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.locator(".login-submit").click();
  await expect(page.locator(".desk-user-card__name")).toHaveText(
    ticketAdminFixture.name,
  );
  await page.route("**/api/auth/sign-out", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.locator(".workspace-action-error")).toHaveText(
    "Could not sign out. Try again.",
  );
  await expect(page).toHaveURL(/\/desk\/overview$/);
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeEnabled();
  await page.unroute("**/api/auth/sign-out");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.locator(".login-submit")).toBeEnabled();
  await expect(page.locator(".login-error")).toHaveCount(0);
});

test("existing-session verification retries network failure and clears rejected identities", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#email").fill(ticketAdminFixture.email);
  await page.locator("#password").fill(ticketAdminFixture.password);
  await page.locator(".login-submit").click();
  await expect(page.locator(".desk-user-card__name")).toHaveText(
    ticketAdminFixture.name,
  );
  let signOutRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/auth/sign-out")) signOutRequests++;
  });
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.goto("/login");
  await expect(page.locator(".login-error")).toHaveText(
    "Could not verify your session. Try again.",
  );
  expect(signOutRequests).toBe(0);
  await page.unroute("**/api/v1/me");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".desk-user-card__name")).toHaveText(
    ticketAdminFixture.name,
  );
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      status: 403,
      json: {
        success: false,
        error: { code: "FORBIDDEN", message: "Identity disabled" },
        meta: { requestId: "login-invalid-identity" },
      },
    }),
  );
  await page.goto("/login");
  await expect(page.locator(".login-error")).toHaveText(
    "Your session has expired. Sign in again.",
  );
  await expect(page.locator(".login-submit")).toBeEnabled();
  expect(signOutRequests).toBe(1);
  await page.unroute("**/api/v1/me");
  await page.reload();
  await expect(page.locator("#email")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
