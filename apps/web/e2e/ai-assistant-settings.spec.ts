import { expect, type Page, test } from "@playwright/test";
import type {
  EmbeddingRebuildSummary,
  ProviderConfiguration,
  ProviderConfigurationList,
} from "@repo/contracts";
import { expectNoHorizontalOverflow } from "./layout-helpers";

const apiOrigin = "http://127.0.0.1:4410";

const demoAdmin = {
  email: "su.rui@supportdesk.example",
  password: "support-demo",
} as const;

const demoAgent = {
  email: "chen.mu@supportdesk.example",
  password: "support-demo",
} as const;

const mockProvider = {
  providerType: "embedding",
  baseUrl: "https://embedding.example.com/v1",
  modelId: "text-embedding-3-small",
  requestDimensions: true,
  isDefault: false,
  createdAt: "2026-11-20T00:00:00.000Z",
  updatedAt: "2026-11-20T00:00:00.000Z",
} as const;

const mockDefaultId = "11111111-1111-4111-8111-111111111111";
const mockCandidateId = "22222222-2222-4222-8222-222222222222";
const mockFormerDefaultId = "33333333-3333-4333-8333-333333333333";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in|登录/ }).click();
  await expect(page).toHaveURL(/\/desk\/overview$/);
}

function apiSuccess(data: unknown) {
  return {
    success: true,
    data,
    meta: { requestId: "ai-assistant-browser" },
  };
}

function openProviderDialog(page: Page, name: RegExp) {
  return page.getByRole("dialog", { name });
}

async function fillProvider(
  page: Page,
  values: {
    name: string;
    baseUrl: string;
    modelId: string;
    key: string;
  },
) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/Display name|显示名称/).fill(values.name);
  await dialog.getByLabel(/API Base URL/).fill(values.baseUrl);
  await dialog.getByLabel(/Model ID|模型 ID/).fill(values.modelId);
  await dialog.getByLabel(/API key|API 密钥/).fill(values.key);
}

function providerRow(page: Page, name: string) {
  return page.getByRole("listitem").filter({ hasText: name });
}

test.describe("AI assistant settings", () => {
  test("Actual Demo Mode reads the seeded Analysis provider and keeps add local", async ({
    page,
  }) => {
    test.skip(
      process.env.E2E_BUSINESS_READ_ONLY !== "true",
      "Run with E2E_BUSINESS_READ_ONLY=true for actual Demo Mode acceptance.",
    );
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    const providerResponse = await page.request.get(
      `${apiOrigin}/api/v1/providers`,
    );
    expect(providerResponse.status()).toBe(200);
    const providerBody = (await providerResponse.json()) as {
      data: ProviderConfigurationList;
    };
    const seededAnalysisProvider = providerBody.data.items.find(
      (provider) => provider.displayName === "Demo AI Analysis",
    );
    expect(seededAnalysisProvider).toMatchObject({
      providerType: "analysis",
      isDefault: false,
    });
    expect(providerBody.data.defaults.analysis).toBeNull();

    const summaryResponse = await page.request.get(
      `${apiOrigin}/api/v1/providers/embedding-rebuild`,
    );
    expect(summaryResponse.status()).toBe(200);
    const summaryBody = (await summaryResponse.json()) as {
      data: EmbeddingRebuildSummary;
    };
    expect(summaryBody.data.status).toMatch(
      /^(not_configured|empty|rebuilding|completed|completed_with_failures)$/,
    );
    const readPayload = JSON.stringify([providerBody, summaryBody]);
    expect(readPayload).not.toMatch(
      /apiKey|ciphertext|demo-synthetic-analysis-key/i,
    );

    const businessWrites: string[] = [];
    page.on("request", (request) => {
      if (
        request.url().includes("/api/v1/providers") &&
        request.method() !== "GET"
      ) {
        businessWrites.push(`${request.method()} ${request.url()}`);
      }
    });
    await page.goto("/desk/ai/analysis");
    await expect(
      page.getByRole("heading", { name: "Demo AI Analysis" }),
    ).toBeVisible();
    const analysisSampleRow = providerRow(page, "Demo AI Analysis");
    await expect(analysisSampleRow).toContainText("Candidate");
    await expect(
      page.getByRole("button", { name: "Add analysis provider" }).first(),
    ).toBeEnabled();

    await analysisSampleRow.getByRole("button", { name: /Edit/ }).click();
    const editAnalysis = openProviderDialog(page, /Edit analysis provider/);
    await editAnalysis
      .getByLabel(/Display name/)
      .fill("Prepared demo analysis");
    await editAnalysis.getByRole("button", { name: "Save provider" }).click();
    await expect(editAnalysis.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(editAnalysis.getByLabel(/Display name/)).toHaveValue(
      "Prepared demo analysis",
    );
    await editAnalysis.getByRole("button", { name: "Cancel" }).click();

    await analysisSampleRow
      .getByRole("button", { name: /Set as default/ })
      .click();
    await expect(analysisSampleRow.getByRole("status")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await expect(analysisSampleRow).toHaveAttribute("data-default", "false");

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(analysisSampleRow.getByRole("status")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await page.goto("/desk/ai/vector");
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    await expect(
      page.getByRole("heading", { name: "向量数据处理" }),
    ).toBeVisible();
    const rebuildSummary = page.getByTestId("ai-rebuild-summary");
    await expect(rebuildSummary).toBeVisible();
    await expect(rebuildSummary).toHaveAttribute(
      "data-status",
      /^(not_configured|empty|rebuilding|completed|completed_with_failures)$/,
    );
    await expect(
      providerRow(page, "Demo deterministic embedding"),
    ).toHaveAttribute("data-default", "true");

    await page.getByRole("button", { name: "新增向量服务" }).first().click();
    const addVector = openProviderDialog(page, /新增向量服务/);
    await expect(addVector.getByLabel(/显示名称/)).toBeFocused();
    await fillProvider(page, {
      name: "准备好的向量服务",
      baseUrl: "https://vector-prepared.example/v1",
      modelId: "vector-prepared-model",
      key: "demo-only-vector-key",
    });
    await addVector.getByRole("button", { name: "保存服务" }).click();
    await expect(addVector.getByRole("alert")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await expect(addVector.getByLabel(/显示名称/)).toHaveValue(
      "准备好的向量服务",
    );
    await expect(addVector.getByLabel(/API Base URL/)).toHaveValue(
      "https://vector-prepared.example/v1",
    );
    await expect(addVector.getByLabel(/模型 ID/)).toHaveValue(
      "vector-prepared-model",
    );
    await expect(addVector.getByLabel(/API 密钥/)).toHaveValue(
      "demo-only-vector-key",
    );
    await expectNoHorizontalOverflow(page, 390);
    expect(businessWrites).toEqual([]);
  });

  test("Admin navigation, breadcrumb, mobile drawer, and locale parity", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    const aiToggle = page.getByRole("button", { name: "AI assistant" });
    await expect(aiToggle).toBeVisible();
    await expect(aiToggle).toHaveAttribute("aria-expanded", "false");
    await aiToggle.click();
    await expect(aiToggle).toHaveAttribute("aria-expanded", "true");

    const analysisLink = page.getByRole("link", { name: "AI analysis" });
    const vectorLink = page.getByRole("link", { name: "Vector processing" });
    await expect(analysisLink).toBeVisible();
    await expect(vectorLink).toBeVisible();
    await expect(
      page.getByRole("group", { name: "AI assistant navigation" }),
    ).toBeVisible();

    await analysisLink.click();
    await expect(page).toHaveURL(/\/desk\/ai\/analysis$/);
    await expect(
      page.getByRole("heading", { name: "AI analysis", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "AI analysis" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("link", { name: "Tickets", exact: true }),
    ).not.toHaveAttribute("aria-current", "page");
    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(breadcrumb).toContainText("AI assistant");
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(
      "AI analysis",
    );
    await expect(
      page.getByRole("button", { name: "Add analysis provider" }).first(),
    ).toBeVisible();

    await page.goto("/desk/ai/vector");
    await expect(
      page.getByRole("heading", { name: "Vector processing", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Vector processing" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("link", { name: "AI analysis" }),
    ).not.toHaveAttribute("aria-current", "page");
    await expect(
      page
        .getByRole("navigation", { name: "Breadcrumb" })
        .locator('[aria-current="page"]'),
    ).toHaveText("Vector processing");

    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    const drawer = page.getByRole("dialog", {
      name: "Support workspace navigation",
    });
    await expect(drawer).toBeHidden();

    await page.locator(".desk-menu-button:visible").last().click();
    await expect(drawer).toBeVisible();
    await expect(
      page.getByRole("group", { name: "AI assistant navigation" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "AI analysis" }).click();
    await expect(page).toHaveURL(/\/desk\/ai\/analysis$/);
    await expect(drawer).toBeHidden();

    await page.setViewportSize({ width: 390, height: 600 });
    await page.locator(".desk-menu-button:visible").last().click();
    const userCard = drawer.locator(".desk-user-card");
    await expect(userCard).toBeVisible();
    await expectNoHorizontalOverflow(page, 390);
    const userCardBox = await userCard.boundingBox();
    expect(
      (userCardBox?.y ?? 0) + (userCardBox?.height ?? 0),
    ).toBeLessThanOrEqual(600);
    await page.goto("/desk/ai/analysis");
    await expect(
      page.getByRole("heading", { name: "AI analysis", exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(
      page.getByRole("heading", { name: "AI 分析", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/desk\/ai\/analysis$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await page.getByRole("button", { name: "打开导航" }).click();
    const chineseDrawer = page.getByRole("dialog", { name: "工作台导航" });
    await expect(
      chineseDrawer.getByRole("button", { name: "AI 助手" }),
    ).toBeVisible();
    await expect(
      chineseDrawer.getByRole("link", { name: "AI 分析" }),
    ).toHaveAttribute("aria-current", "page");
    await chineseDrawer.getByRole("button", { name: "关闭导航" }).click();
    await expect(chineseDrawer).toBeHidden();
    await page.getByRole("button", { name: "新增分析服务" }).first().click();
    await expect(
      page.getByRole("dialog", { name: "新增分析服务" }),
    ).toBeVisible();
    await expect(page.getByLabel("显示名称")).toBeVisible();
  });

  test("Admin adds and edits analysis providers with write-only keys, the default edit lock, and stale-lock recovery", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    const requestUrls: string[] = [];
    page.on("request", (request) => requestUrls.push(request.url()));
    await signIn(page, demoAdmin.email, demoAdmin.password);
    await page.goto("/desk/ai/analysis");
    await expect(providerRow(page, "Demo AI Analysis")).toContainText(
      "Candidate",
    );
    await expect(page.getByText("1 saved providers")).toBeVisible();

    await page
      .getByRole("button", { name: "Add analysis provider" })
      .first()
      .click();
    const addDialog = openProviderDialog(page, /Add analysis provider/);
    await expect(addDialog.getByLabel(/Display name/)).toBeFocused();
    const addDialogBox = await addDialog.boundingBox();
    expect(addDialogBox).not.toBeNull();
    expect(Math.abs((addDialogBox?.width ?? 0) - 600)).toBeLessThan(2);
    expect(
      Math.abs((addDialogBox?.x ?? 0) + (addDialogBox?.width ?? 0) / 2 - 720),
    ).toBeLessThan(20);
    await addDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(
      addDialog.getByText("Enter a display name up to 80 characters."),
    ).toBeVisible();
    await expect(addDialog.getByText("Enter the API Base URL.")).toBeVisible();
    await expect(addDialog.getByText("Enter a model ID.")).toBeVisible();
    await expect(addDialog.getByText("Enter an API key.")).toBeVisible();

    await fillProvider(page, {
      name: "E2E Analysis A",
      baseUrl: "http://api.example.com/v1",
      modelId: "qwen-plus",
      key: "sk-e2e-secret-one",
    });
    await addDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(addDialog.getByText("Enter a valid HTTPS URL.")).toBeVisible();

    await addDialog.getByLabel(/API Base URL/).fill("https://localhost/v1");
    await addDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(
      addDialog.getByText(
        "The Base URL must be publicly reachable; localhost, private IPs, and internal domains are not allowed.",
      ),
    ).toBeVisible();

    await addDialog.getByLabel(/API Base URL/).fill("https://10.0.0.5/v1");
    await addDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(
      addDialog.getByText(
        "The Base URL must be publicly reachable; localhost, private IPs, and internal domains are not allowed.",
      ),
    ).toBeVisible();

    await addDialog
      .getByLabel(/API Base URL/)
      .fill("https://api.example.com/v1");
    await addDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(page.getByText("Provider saved")).toBeVisible();
    await expect(addDialog).toHaveCount(0);
    await expect(providerRow(page, "E2E Analysis A")).toContainText(
      "Candidate",
    );
    await expect(page.getByText("2 saved providers")).toBeVisible();
    await expect(page.getByText("sk-e2e-secret-one")).toHaveCount(0);

    await providerRow(page, "E2E Analysis A")
      .getByRole("button", { name: /Edit/ })
      .click();
    const editDialog = openProviderDialog(page, /Edit analysis provider/);
    await expect(
      editDialog.getByText("Keep current key", { exact: false }),
    ).toBeVisible();
    await expect(editDialog.getByLabel(/API key|New API key/)).toHaveCount(0);
    await editDialog.getByRole("radio", { name: /^Replace key/ }).check();
    await editDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(editDialog.getByText("Enter an API key.")).toBeVisible();
    await editDialog.getByLabel(/New API key/).fill("sk-e2e-secret-rotated");
    await expect(
      editDialog.getByRole("button", { name: "Show password" }),
    ).toBeVisible();
    await editDialog
      .getByRole("button", { name: "Show password" })
      .press("Enter");
    await expect(
      editDialog.getByRole("button", { name: "Hide password" }),
    ).toBeVisible();
    await editDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(page.getByText("Provider updated")).toBeVisible();
    await expect(page.getByText("sk-e2e-secret-rotated")).toHaveCount(0);

    await providerRow(page, "E2E Analysis A")
      .getByRole("button", { name: /Edit/ })
      .click();
    const reopenedEdit = openProviderDialog(page, /Edit analysis provider/);
    await expect(reopenedEdit.getByLabel(/New API key/)).toHaveCount(0);
    await reopenedEdit.getByRole("button", { name: "Cancel" }).press("Enter");
    await expect(reopenedEdit).toHaveCount(0);

    await providerRow(page, "E2E Analysis A")
      .getByRole("button", { name: /Set as default/ })
      .click();
    await expect(page.getByText("Default changed")).toBeVisible();
    await expect(providerRow(page, "E2E Analysis A")).toContainText(
      "Current default",
    );
    await expect(
      providerRow(page, "E2E Analysis A").getByRole("button", { name: /Edit/ }),
    ).toHaveCount(0);
    await expect(
      page.getByText(
        "The default “E2E Analysis A” cannot be edited (including its display name and key). Set another provider as the default first; the former default then becomes editable, and saving does not make it the default again.",
      ),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Add analysis provider" })
      .first()
      .click();
    const secondDialog = openProviderDialog(page, /Add analysis provider/);
    await fillProvider(page, {
      name: "E2E Analysis B",
      baseUrl: "https://api-b.example.com/v1",
      modelId: "qwen-max",
      key: "sk-e2e-secret-two",
    });
    await secondDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(page.getByText("Provider saved")).toBeVisible();
    await expect(providerRow(page, "E2E Analysis B")).toContainText(
      "Candidate",
    );

    await providerRow(page, "E2E Analysis B")
      .getByRole("button", { name: /Set as default/ })
      .click();
    await expect(
      page.getByText(/The former default “E2E Analysis A” can now be edited/),
    ).toBeVisible();
    await expect(providerRow(page, "E2E Analysis B")).toContainText(
      "Current default",
    );
    await expect(
      providerRow(page, "E2E Analysis A").getByRole("button", { name: /Edit/ }),
    ).toBeVisible();

    await providerRow(page, "E2E Analysis A")
      .getByRole("button", { name: /Edit/ })
      .click();
    const renameDialog = openProviderDialog(page, /Edit analysis provider/);
    await renameDialog
      .getByLabel(/Display name/)
      .fill("E2E Analysis A renamed");
    await renameDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(page.getByText("Provider updated")).toBeVisible();
    await expect(providerRow(page, "E2E Analysis B")).toContainText(
      "Current default",
    );
    await expect(providerRow(page, "E2E Analysis A renamed")).toContainText(
      "Candidate",
    );

    await providerRow(page, "E2E Analysis A renamed")
      .getByRole("button", { name: /Edit/ })
      .click();
    const staleDialog = openProviderDialog(page, /Edit analysis provider/);
    await staleDialog
      .getByLabel(/Display name/)
      .fill("E2E Analysis A stale edit");

    const listResponse = await page.request.get(
      `${apiOrigin}/api/v1/providers`,
    );
    expect(listResponse.ok()).toBeTruthy();
    const listBody = (await listResponse.json()) as {
      data: { items: Array<{ id: string; displayName: string }> };
    };
    const providerId = listBody.data.items.find(
      (item) => item.displayName === "E2E Analysis A renamed",
    )?.id;
    expect(providerId).toBeTruthy();
    const activation = await page.request.post(
      `${apiOrigin}/api/v1/providers/${providerId}/default`,
    );
    expect(activation.ok()).toBeTruthy();

    await staleDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(
      staleDialog.getByText("Cannot edit the default"),
    ).toBeVisible();
    await expect(
      staleDialog.getByText(
        "This provider is now the default. Switch the default to another provider before editing it; your changes were not saved.",
      ),
    ).toBeVisible();
    await expect(staleDialog.getByLabel(/Display name/)).toHaveValue(
      "E2E Analysis A stale edit",
    );
    await staleDialog.getByRole("button", { name: "Cancel" }).click();

    await expect(providerRow(page, "E2E Analysis A renamed")).toContainText(
      "Current default",
    );
    await expect(
      providerRow(page, "E2E Analysis A renamed").getByRole("button", {
        name: /Edit/,
      }),
    ).toHaveCount(0);
    expect(requestUrls.some((url) => url.includes("sk-e2e-secret"))).toBe(
      false,
    );
  });

  test("Vector provider management persists the explicit dimensions option", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);
    await page.goto("/desk/ai/vector");
    await expect(
      page.getByRole("heading", { name: "Vector processing", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Demo deterministic embedding",
        exact: true,
      }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Add vector provider" })
      .first()
      .click();
    const addDialog = openProviderDialog(page, /Add vector provider/);
    await fillProvider(page, {
      name: "E2E Vector A",
      baseUrl: "https://vector-e2e.example/v1",
      modelId: "text-embedding-3-small",
      key: "sk-e2e-vector-secret",
    });
    await addDialog
      .getByRole("checkbox", {
        name: /^Explicitly request 1024-dimensional vectors/,
      })
      .check();
    await addDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(page.getByText("Provider saved")).toBeVisible();
    await expect(providerRow(page, "E2E Vector A")).toContainText(
      "Requests 1024 dimensions",
    );
    await expect(providerRow(page, "E2E Vector A")).toContainText("Candidate");
    await expect(
      page.getByRole("heading", {
        name: "Demo deterministic embedding",
        exact: true,
      }),
    ).toBeVisible();

    await providerRow(page, "E2E Vector A")
      .getByRole("button", { name: /Edit/ })
      .click();
    const editDialog = openProviderDialog(page, /Edit vector provider/);
    await expect(
      editDialog.getByRole("checkbox", {
        name: /^Explicitly request 1024-dimensional vectors/,
      }),
    ).toBeChecked();
    await editDialog.getByLabel(/Display name/).fill("E2E Vector A renamed");
    await editDialog.getByRole("button", { name: "Save provider" }).click();
    await expect(page.getByText("Provider updated")).toBeVisible();
    await expect(providerRow(page, "E2E Vector A renamed")).toContainText(
      "Requests 1024 dimensions",
    );
    await expect(
      page.getByRole("heading", {
        name: "Demo deterministic embedding",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      providerRow(page, "Demo deterministic embedding"),
    ).toContainText("Current default");
  });

  test("Provider edit requires a replacement key on Base URL change and waits for the refreshed list", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    const provider: ProviderConfiguration = {
      ...mockProvider,
      id: mockCandidateId,
      displayName: "Mock edit provider",
      requestDimensions: false,
      isDefault: false,
    };
    let patchCount = 0;
    let holdNextList = false;
    let listHeld = false;
    let releaseList: (() => void) | undefined;

    await page.route("**/api/v1/providers", async (route) => {
      if (route.request().method() !== "GET") {
        await route.continue();
        return;
      }
      if (holdNextList) {
        holdNextList = false;
        listHeld = true;
        await new Promise<void>((resolve) => {
          releaseList = resolve;
        });
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            items: [provider],
            defaults: { analysis: null, embedding: null },
          }),
        ),
      });
    });
    await page.route("**/api/v1/providers/*", async (route) => {
      if (route.request().method() !== "PATCH") {
        await route.continue();
        return;
      }
      patchCount += 1;
      const body = route.request().postDataJSON() as {
        displayName: string;
        baseUrl: string;
      };
      provider.displayName = body.displayName;
      provider.baseUrl = body.baseUrl;
      holdNextList = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            ...provider,
            updatedAt: "2026-11-20T01:00:00.000Z",
          }),
        ),
      });
    });

    await page.goto("/desk/ai/vector");
    await providerRow(page, "Mock edit provider")
      .getByRole("button", { name: /Edit/ })
      .click();
    const dialog = openProviderDialog(page, /Edit vector provider/);
    await expect(
      dialog.getByRole("radio", { name: /^Keep current key/ }),
    ).toBeChecked();

    await dialog
      .getByLabel(/API Base URL/)
      .fill("https://changed.example.com/v1");
    await dialog.getByRole("button", { name: "Save provider" }).click();
    await expect(
      dialog.getByText(
        "Enter a replacement API key when changing the API Base URL.",
      ),
    ).toBeVisible();
    expect(patchCount).toBe(0);

    await dialog.getByRole("radio", { name: /^Replace key/ }).check();
    await dialog.getByLabel(/New API key/).fill("sk-replacement-key");
    await dialog.getByRole("button", { name: "Save provider" }).click();
    await expect.poll(() => listHeld).toBe(true);
    expect(patchCount).toBe(1);
    const saveButton = dialog.getByRole("button", { name: /Saving/ });
    await expect(saveButton).toBeDisabled();
    await expect(dialog).toBeVisible();
    await saveButton.evaluate((button) =>
      (button as HTMLButtonElement).click(),
    );
    expect(patchCount).toBe(1);

    releaseList?.();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("Provider updated")).toBeVisible();
  });

  test("Vector activation confirmation, zero-article variant, and rebuild summary states", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1100 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    let defaultId = mockDefaultId;
    let summaryStatus:
      | "not_configured"
      | "empty"
      | "rebuilding"
      | "completed"
      | "completed_with_failures"
      | "error" = "rebuilding";
    let eligibleArticleCount = 5;

    const providers = () => [
      {
        ...mockProvider,
        id: mockDefaultId,
        displayName: "Mock default embedding",
        isDefault: defaultId === mockDefaultId,
        requestDimensions: false,
      },
      {
        ...mockProvider,
        id: mockCandidateId,
        displayName: "Mock candidate embedding",
        isDefault: defaultId === mockCandidateId,
      },
      {
        ...mockProvider,
        id: mockFormerDefaultId,
        displayName: "Mock former default",
        isDefault: defaultId === mockFormerDefaultId,
      },
    ];

    await page.route("**/api/v1/providers", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            items: providers(),
            defaults: {
              analysis: null,
              embedding: {
                providerType: "embedding",
                providerConfigurationId: defaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
            },
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/*/default", async (route) => {
      const url = new URL(route.request().url());
      const parts = url.pathname.split("/");
      const targetId = parts.at(-2) ?? mockCandidateId;
      const previousId = defaultId;
      defaultId = targetId;
      summaryStatus = eligibleArticleCount > 0 ? "rebuilding" : "empty";
      const failedArticles = summaryStatus === "rebuilding" ? 1 : 0;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            default: {
              providerType: "embedding",
              providerConfigurationId: targetId,
              updatedAt: "2026-11-20T00:00:00.000Z",
            },
            changed: true,
            previousProviderConfigurationId: previousId,
            embeddingRebuild: {
              activationId: "55555555-5555-4555-8555-555555555555",
              providerConfigurationId: targetId,
              status: summaryStatus,
              totalArticles: eligibleArticleCount,
              completedArticles: 0,
              failedArticles,
              superseded: false,
              eligibleArticleCount,
              activatedAt: "2026-11-20T00:00:00.000Z",
            },
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/embedding-rebuild", async (route) => {
      if (summaryStatus === "error") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error: {
              code: "INTERNAL_SERVER_ERROR",
              message: "Index summary unavailable",
            },
            meta: { requestId: "ai-summary-error" },
          }),
        });
        return;
      }
      const configured = summaryStatus !== "not_configured";
      const total =
        summaryStatus === "empty" || !configured
          ? 0
          : summaryStatus === "rebuilding"
            ? eligibleArticleCount
            : 5;
      const completed =
        summaryStatus === "completed"
          ? 5
          : summaryStatus === "completed_with_failures"
            ? 3
            : summaryStatus === "rebuilding"
              ? Math.max(total - 2, 0)
              : 0;
      const failed =
        summaryStatus === "completed_with_failures"
          ? 2
          : summaryStatus === "rebuilding"
            ? Math.min(1, total)
            : 0;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            activationId: configured
              ? "44444444-4444-4444-8444-444444444444"
              : null,
            providerConfigurationId: configured ? defaultId : null,
            status: summaryStatus,
            totalArticles: total,
            completedArticles: completed,
            failedArticles: failed,
            superseded: false,
            eligibleArticleCount,
            activatedAt: configured ? "2026-11-20T00:00:00.000Z" : null,
          }),
        ),
      });
    });

    await page.goto("/desk/ai/vector");
    const summaryPanel = page.getByTestId("ai-rebuild-summary");
    await expect(summaryPanel).toHaveAttribute("data-status", "rebuilding");
    await expect(summaryPanel).toContainText("Rebuilding index");
    await expect(summaryPanel).toContainText("Completed 3 / 5 · 1 failed");
    await expect(
      summaryPanel.getByRole("link", {
        name: "View per-article status in the Knowledge base",
      }),
    ).toHaveAttribute("href", "/desk/knowledge/articles");
    await expect(page.getByText("Retry indexing")).toHaveCount(0);

    await providerRow(page, "Mock candidate embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const switchDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    const switchDialogBox = await switchDialog.boundingBox();
    expect(Math.abs((switchDialogBox?.width ?? 0) - 620)).toBeLessThan(2);
    expect(
      Math.abs(
        (switchDialogBox?.x ?? 0) + (switchDialogBox?.width ?? 0) / 2 - 720,
      ),
    ).toBeLessThan(20);
    await expect(switchDialog).toContainText("Mock default embedding");
    await expect(switchDialog).toContainText("Mock candidate embedding");
    await expect(switchDialog).toContainText(
      "5 published Public articles will be rebuilt after switching.",
    );
    const confirm = switchDialog.getByRole("button", {
      name: "Switch and rebuild",
    });
    await expect(confirm).toBeDisabled();
    await switchDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(switchDialog).toHaveCount(0);
    await expect(page.getByText("Default changed")).toBeVisible();
    await expect(
      page.getByText(/The server reports 5 affected published Public article/),
    ).toBeVisible();
    await expect(
      page.getByText(/the index is rebuilding in the background/),
    ).toBeVisible();
    await expect(providerRow(page, "Mock candidate embedding")).toContainText(
      "Current default",
    );
    await expect(
      providerRow(page, "Mock default embedding").getByRole("button", {
        name: /Edit/,
      }),
    ).toBeVisible();

    summaryStatus = "empty";
    eligibleArticleCount = 0;
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "empty");
    await expect(summaryPanel).toContainText("No published knowledge yet");
    await providerRow(page, "Mock default embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const zeroDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await expect(zeroDialog).toContainText(
      "The current count is 0, but published Public articles—including ones published before the switch completes—may still be sent to the new service to rebuild document vectors, and knowledge coverage may drop until the rebuild finishes.",
    );
    await expect(zeroDialog).toContainText(
      "Published Public knowledge will be sent to the new service to rebuild document vectors; ticket retrieval query vectors will also switch to the new service.",
    );
    await expect(zeroDialog).toContainText(
      "Until the rebuild finishes, knowledge coverage may drop temporarily and some retrieval may return “Insufficient knowledge”.",
    );
    const zeroConfirm = zeroDialog.getByRole("button", {
      name: "Switch default",
    });
    await expect(zeroConfirm).toBeDisabled();
    await zeroDialog
      .getByRole("checkbox", {
        name: "I understand that published Public knowledge may be sent to the new service—including articles published before this switch completes—and that knowledge coverage may drop until any rebuild finishes.",
      })
      .check();
    await expect(zeroConfirm).toBeEnabled();
    await zeroConfirm.click();
    await expect(page.getByText("Default changed")).toBeVisible();
    await expect(
      page.getByText(/There are no published Public articles to rebuild/),
    ).toBeVisible();

    // Cached count is zero, but an article is published before the switch
    // completes. Opening the dialog refetches the summary and the confirmation
    // must still warn about data sending and coverage.
    summaryStatus = "empty";
    eligibleArticleCount = 0;
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "empty");
    summaryStatus = "rebuilding";
    eligibleArticleCount = 1;
    await providerRow(page, "Mock candidate embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const freshDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await expect(freshDialog).toContainText(
      "1 published Public article will be rebuilt after switching.",
    );
    await expect(freshDialog).toContainText(
      "Published Public knowledge will be sent to the new service to rebuild document vectors; ticket retrieval query vectors will also switch to the new service.",
    );
    await expect(freshDialog).toContainText(
      "Until the rebuild finishes, knowledge coverage may drop temporarily and some retrieval may return “Insufficient knowledge”.",
    );
    await freshDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await freshDialog
      .getByRole("button", { name: "Switch and rebuild" })
      .click();
    await expect(
      page.getByText(/The server reports 1 affected published Public article/),
    ).toBeVisible();
    await expect(
      page.getByText(/the index is rebuilding in the background/),
    ).toBeVisible();

    // A failed summary refresh leaves a stale cached count. The dialog must
    // show the unavailable state and keep confirmation disabled until a
    // successful refresh, even when that old count is non-zero.
    summaryStatus = "rebuilding";
    eligibleArticleCount = 5;
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "rebuilding");
    summaryStatus = "error";
    await providerRow(page, "Mock default embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const unavailableDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await expect(
      unavailableDialog.getByText("Index status is temporarily unavailable."),
    ).toBeVisible({ timeout: 15_000 });
    const unavailableConfirm = unavailableDialog.getByRole("button", {
      name: "Switch and rebuild",
    });
    await unavailableDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await expect(unavailableConfirm).toBeDisabled();
    await unavailableDialog.getByRole("button", { name: "Cancel" }).click();

    // A cached zero followed by a failed summary refresh must show only the
    // unavailable state: no zero-specific copy, and confirmation stays disabled.
    defaultId = mockDefaultId;
    summaryStatus = "empty";
    eligibleArticleCount = 0;
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "empty");
    summaryStatus = "error";
    await providerRow(page, "Mock candidate embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const cachedZeroDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await expect(
      cachedZeroDialog.getByText("Index status is temporarily unavailable."),
    ).toBeVisible({ timeout: 15_000 });
    await expect(cachedZeroDialog).not.toContainText("The current count is 0");
    await expect(cachedZeroDialog).not.toContainText(
      "The current count is 0. Articles published before the switch completes may still be included",
    );
    const cachedZeroConfirm = cachedZeroDialog.getByRole("button", {
      name: "Switch and rebuild",
    });
    await cachedZeroDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await expect(cachedZeroConfirm).toBeDisabled();
    await cachedZeroDialog.getByRole("button", { name: "Cancel" }).click();

    summaryStatus = "completed_with_failures";
    eligibleArticleCount = 5;
    await page.reload();
    await expect(summaryPanel).toHaveAttribute(
      "data-status",
      "completed_with_failures",
    );
    await expect(summaryPanel).toContainText("Rebuild complete · 2 failed");
    await expect(summaryPanel).toContainText(
      "Completed 3 / 5 articles with 2 failed.",
    );
    await expect(
      summaryPanel.getByRole("link", {
        name: "View per-article status in the Knowledge base",
      }),
    ).toHaveAttribute("href", "/desk/knowledge/articles");
    await expect(page.getByText("Retry indexing")).toHaveCount(0);

    summaryStatus = "completed";
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "completed");
    await expect(summaryPanel).toContainText("Searchable");
    await expect(summaryPanel).toContainText(
      "The current default has indexed 5 published Public articles.",
    );

    summaryStatus = "not_configured";
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "not_configured");
    await expect(summaryPanel).toContainText("Not set");
    await expect(
      summaryPanel.getByRole("link", {
        name: "View per-article status in the Knowledge base",
      }),
    ).toHaveCount(0);

    summaryStatus = "error";
    await page.reload();
    await expect(summaryPanel).toHaveAttribute("data-status", "error");
    await expect(summaryPanel).toContainText("Unknown");
    await expect(summaryPanel).toContainText(
      "Index status is temporarily unavailable.",
    );
    await expect(
      summaryPanel.getByRole("button", { name: "Try again" }),
    ).toBeVisible();
  });

  test("A superseded vector switch reports the newer default instead of success", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    let defaultId = mockDefaultId;
    const providers = () => [
      {
        ...mockProvider,
        id: mockDefaultId,
        displayName: "Mock default embedding",
        isDefault: defaultId === mockDefaultId,
        requestDimensions: false,
      },
      {
        ...mockProvider,
        id: mockCandidateId,
        displayName: "Mock candidate embedding",
        isDefault: defaultId === mockCandidateId,
      },
      {
        ...mockProvider,
        id: mockFormerDefaultId,
        displayName: "Mock newer default",
        isDefault: defaultId === mockFormerDefaultId,
      },
    ];

    await page.route("**/api/v1/providers", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            items: providers(),
            defaults: {
              analysis: null,
              embedding: {
                providerType: "embedding",
                providerConfigurationId: defaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
            },
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/embedding-rebuild", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            activationId: "44444444-4444-4444-8444-444444444444",
            providerConfigurationId: defaultId,
            status: "rebuilding",
            totalArticles: 2,
            completedArticles: 0,
            failedArticles: 0,
            superseded: false,
            eligibleArticleCount: 2,
            activatedAt: "2026-11-20T00:00:00.000Z",
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/*/default", async (route) => {
      // Simulate a newer Admin switch winning after this activation committed.
      defaultId = mockFormerDefaultId;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            default: {
              providerType: "embedding",
              providerConfigurationId: mockCandidateId,
              updatedAt: "2026-11-20T00:00:00.000Z",
            },
            changed: true,
            previousProviderConfigurationId: mockDefaultId,
            embeddingRebuild: {
              activationId: "55555555-5555-4555-8555-555555555555",
              providerConfigurationId: mockCandidateId,
              status: "rebuilding",
              totalArticles: 2,
              completedArticles: 0,
              failedArticles: 0,
              superseded: true,
              eligibleArticleCount: 2,
              activatedAt: "2026-11-20T00:00:00.000Z",
            },
          }),
        ),
      });
    });

    await page.goto("/desk/ai/vector");
    await providerRow(page, "Mock candidate embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const switchDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await switchDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await switchDialog
      .getByRole("button", { name: "Switch and rebuild" })
      .click();

    await expect(switchDialog).toHaveCount(0);
    await expect(
      page.getByText("A newer switch replaced this one"),
    ).toBeVisible();
    await expect(
      page.getByText(
        "This switch was replaced by a newer default before it finished. “Mock candidate embedding” is not the current default and was not reported as rebuilding. The list now shows “Mock newer default” as the current default; review its index status below.",
      ),
    ).toBeVisible();
    await expect(page.getByText("Default changed")).toHaveCount(0);
    await expect(
      page.getByText(/Set “Mock candidate embedding” as the default/),
    ).toHaveCount(0);

    const candidateRow = providerRow(page, "Mock candidate embedding");
    await expect(candidateRow).not.toContainText("Current default");
    await expect(candidateRow).toContainText("Candidate");
    await expect(providerRow(page, "Mock newer default")).toContainText(
      "Current default",
    );
    await expect
      .poll(() =>
        page.evaluate(() => {
          const focused = document.activeElement;
          return focused instanceof HTMLElement
            ? focused.dataset.providerId
            : null;
        }),
      )
      .toBe(mockFormerDefaultId);
  });

  test("A superseded vector switch reports the Embedding default when an Analysis default also exists", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    const analysisDefaultId = "66666666-6666-4666-8666-666666666666";
    let defaultId = mockDefaultId;
    const providers = () => [
      {
        ...mockProvider,
        providerType: "analysis",
        id: analysisDefaultId,
        displayName: "Mock analysis default",
        isDefault: true,
        requestDimensions: false,
      },
      {
        ...mockProvider,
        id: mockDefaultId,
        displayName: "Mock default embedding",
        isDefault: defaultId === mockDefaultId,
        requestDimensions: false,
      },
      {
        ...mockProvider,
        id: mockCandidateId,
        displayName: "Mock candidate embedding",
        isDefault: defaultId === mockCandidateId,
      },
      {
        ...mockProvider,
        id: mockFormerDefaultId,
        displayName: "Mock newer default",
        isDefault: defaultId === mockFormerDefaultId,
      },
    ];

    await page.route("**/api/v1/providers", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            items: providers(),
            defaults: {
              analysis: {
                providerType: "analysis",
                providerConfigurationId: analysisDefaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
              embedding: {
                providerType: "embedding",
                providerConfigurationId: defaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
            },
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/embedding-rebuild", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            activationId: "44444444-4444-4444-8444-444444444444",
            providerConfigurationId: defaultId,
            status: "rebuilding",
            totalArticles: 2,
            completedArticles: 0,
            failedArticles: 0,
            superseded: false,
            eligibleArticleCount: 2,
            activatedAt: "2026-11-20T00:00:00.000Z",
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/*/default", async (route) => {
      defaultId = mockFormerDefaultId;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            default: {
              providerType: "embedding",
              providerConfigurationId: mockCandidateId,
              updatedAt: "2026-11-20T00:00:00.000Z",
            },
            changed: true,
            previousProviderConfigurationId: mockDefaultId,
            embeddingRebuild: {
              activationId: "55555555-5555-4555-8555-555555555555",
              providerConfigurationId: mockCandidateId,
              status: "rebuilding",
              totalArticles: 2,
              completedArticles: 0,
              failedArticles: 0,
              superseded: true,
              eligibleArticleCount: 2,
              activatedAt: "2026-11-20T00:00:00.000Z",
            },
          }),
        ),
      });
    });

    await page.goto("/desk/ai/vector");
    await providerRow(page, "Mock candidate embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const switchDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await switchDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await switchDialog
      .getByRole("button", { name: "Switch and rebuild" })
      .click();

    await expect(switchDialog).toHaveCount(0);
    await expect(
      page.getByText("A newer switch replaced this one"),
    ).toBeVisible();
    await expect(
      page.getByText(
        "This switch was replaced by a newer default before it finished. “Mock candidate embedding” is not the current default and was not reported as rebuilding. The list now shows “Mock newer default” as the current default; review its index status below.",
      ),
    ).toBeVisible();
    await expect(page.getByText(/Mock analysis default/)).toHaveCount(0);
    await expect(providerRow(page, "Mock newer default")).toContainText(
      "Current default",
    );
    await expect(
      providerRow(page, "Mock candidate embedding"),
    ).not.toContainText("Current default");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const focused = document.activeElement;
          return focused instanceof HTMLElement
            ? focused.dataset.providerId
            : null;
        }),
      )
      .toBe(mockFormerDefaultId);
  });

  test("A superseded vector switch whose target is current again reports the newer activation", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await signIn(page, demoAdmin.email, demoAdmin.password);

    let defaultId = mockDefaultId;
    const providers = () => [
      {
        ...mockProvider,
        id: mockDefaultId,
        displayName: "Mock default embedding",
        isDefault: defaultId === mockDefaultId,
        requestDimensions: false,
      },
      {
        ...mockProvider,
        id: mockCandidateId,
        displayName: "Mock candidate embedding",
        isDefault: defaultId === mockCandidateId,
      },
    ];

    await page.route("**/api/v1/providers", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            items: providers(),
            defaults: {
              analysis: null,
              embedding: {
                providerType: "embedding",
                providerConfigurationId: defaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
            },
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/embedding-rebuild", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            activationId: "77777777-7777-4777-8777-777777777777",
            providerConfigurationId: defaultId,
            status: "rebuilding",
            totalArticles: 2,
            completedArticles: 0,
            failedArticles: 0,
            superseded: false,
            eligibleArticleCount: 2,
            activatedAt: "2026-11-20T00:00:00.000Z",
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/*/default", async (route) => {
      // Another activation won, then the Admin selected this target again
      // (A -> B -> A). The target's old activation is still superseded.
      defaultId = mockCandidateId;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            default: {
              providerType: "embedding",
              providerConfigurationId: mockCandidateId,
              updatedAt: "2026-11-20T00:00:00.000Z",
            },
            changed: true,
            previousProviderConfigurationId: mockDefaultId,
            embeddingRebuild: {
              activationId: "88888888-8888-4888-8888-888888888888",
              providerConfigurationId: mockCandidateId,
              status: "rebuilding",
              totalArticles: 2,
              completedArticles: 0,
              failedArticles: 0,
              superseded: true,
              eligibleArticleCount: 2,
              activatedAt: "2026-11-20T00:00:00.000Z",
            },
          }),
        ),
      });
    });

    await page.goto("/desk/ai/vector");
    await providerRow(page, "Mock candidate embedding")
      .getByRole("button", { name: /Set as default/ })
      .click();
    const switchDialog = page.getByRole("dialog", {
      name: "Confirm vector provider switch",
    });
    await switchDialog
      .getByRole("checkbox", {
        name: "I understand that document indexing and ticket queries will use the new service, and that knowledge coverage may drop temporarily during the rebuild.",
      })
      .check();
    await switchDialog
      .getByRole("button", { name: "Switch and rebuild" })
      .click();

    await expect(switchDialog).toHaveCount(0);
    await expect(
      page.getByText("A newer switch replaced this one"),
    ).toBeVisible();
    await expect(
      page.getByText(
        "This activation was replaced by a newer activation, but “Mock candidate embedding” is the current default again; its index status reflects the newer activation.",
      ),
    ).toBeVisible();
    await expect(providerRow(page, "Mock candidate embedding")).toContainText(
      "Current default",
    );
    await expect
      .poll(() =>
        page.evaluate(() => {
          const focused = document.activeElement;
          return focused instanceof HTMLElement
            ? focused.dataset.providerId
            : null;
        }),
      )
      .toBe(mockCandidateId);
  });

  test("Agents do not see AI navigation or provider data on direct URLs", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    const providerRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/v1/providers")) {
        providerRequests.push(request.url());
      }
    });
    await signIn(page, demoAgent.email, demoAgent.password);
    await expect(
      page.getByRole("button", { name: /AI assistant|AI 助手/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: /AI analysis|AI 分析/ }),
    ).toHaveCount(0);

    await page.goto("/desk/ai/analysis");
    await expect(
      page.getByRole("heading", {
        name: "No access to AI assistant settings",
      }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Only Admins can view and manage model providers. Agent accounts do not see this entry in the sidebar.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to tickets" }),
    ).toHaveAttribute("href", "/desk/tickets");
    await expect(
      page.getByRole("button", { name: /Add analysis provider/ }),
    ).toHaveCount(0);
    expect(providerRequests).toEqual([]);

    const direct = await page.request.get(`${apiOrigin}/api/v1/providers`);
    expect(direct.status()).toBe(403);

    await page.goto("/desk/ai/vector");
    await expect(
      page.getByRole("heading", {
        name: "No access to AI assistant settings",
      }),
    ).toBeVisible();
    expect(providerRequests).toEqual([]);
  });

  test("Demo Admins can prepare provider changes and are stopped at the final action", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.waitForTimeout(10_000);
    await page.setViewportSize({ width: 1440, height: 1000 });

    const businessWrites: string[] = [];
    page.on("request", (request) => {
      if (
        request.url().includes("/api/v1/providers") &&
        request.method() !== "GET"
      ) {
        businessWrites.push(`${request.method()} ${request.url()}`);
      }
    });

    await page.route("**/api/v1/me", async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as {
        data: Record<string, unknown>;
      };
      await route.fulfill({
        response,
        json: {
          ...body,
          data: { ...body.data, businessWritesAllowed: false },
        },
      });
    });
    await page.route("**/api/v1/providers", async (route) => {
      if (route.request().method() !== "GET") {
        await route.fulfill({ status: 403, body: "Unexpected provider write" });
        return;
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            items: [
              {
                ...mockProvider,
                providerType: "analysis",
                id: mockDefaultId,
                displayName: "Read-only default",
                isDefault: true,
                requestDimensions: false,
              },
              {
                ...mockProvider,
                providerType: "analysis",
                id: mockCandidateId,
                displayName: "Read-only candidate",
                isDefault: false,
              },
              {
                ...mockProvider,
                id: mockDefaultId,
                displayName: "Read-only vector default",
                isDefault: true,
                requestDimensions: false,
              },
              {
                ...mockProvider,
                id: mockCandidateId,
                displayName: "Read-only vector candidate",
                isDefault: false,
              },
            ],
            defaults: {
              analysis: {
                providerType: "analysis",
                providerConfigurationId: mockDefaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
              embedding: {
                providerType: "embedding",
                providerConfigurationId: mockDefaultId,
                updatedAt: "2026-11-20T00:00:00.000Z",
              },
            },
          }),
        ),
      });
    });
    await page.route("**/api/v1/providers/embedding-rebuild", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          apiSuccess({
            activationId: "44444444-4444-4444-8444-444444444444",
            providerConfigurationId: mockDefaultId,
            status: "empty",
            totalArticles: 0,
            completedArticles: 0,
            failedArticles: 0,
            superseded: false,
            eligibleArticleCount: 0,
            activatedAt: "2026-11-20T00:00:00.000Z",
          }),
        ),
      });
    });

    await page.route("**/api/v1/providers/**", async (route) => {
      if (route.request().method() !== "GET") {
        await route.fulfill({ status: 403, body: "Unexpected provider write" });
        return;
      }
      await route.continue();
    });

    await signIn(page, demoAdmin.email, demoAdmin.password);
    await page.goto("/desk/ai/analysis");
    await expect(
      page.getByText("Current default", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Read-only mode")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Add analysis provider" }).first(),
    ).toBeEnabled();
    await expect(
      providerRow(page, "Read-only candidate").getByRole("button", {
        name: /Edit/,
      }),
    ).toBeEnabled();
    await expect(
      providerRow(page, "Read-only candidate").getByRole("button", {
        name: /Set as default/,
      }),
    ).toBeEnabled();
    await expect(providerRow(page, "Read-only default")).toContainText(
      "Current default",
    );
    await expect(
      providerRow(page, "Read-only default").getByRole("button", {
        name: /Edit/,
      }),
    ).toHaveCount(0);

    await providerRow(page, "Read-only candidate")
      .getByRole("button", { name: /Set as default/ })
      .click();
    await expect(
      providerRow(page, "Read-only candidate").getByRole("status"),
    ).toHaveText("This action is unavailable in demo mode.");
    await expect(providerRow(page, "Read-only default")).toContainText(
      "Current default",
    );

    await page
      .getByRole("button", { name: "Add analysis provider" })
      .first()
      .click();
    const addAnalysis = openProviderDialog(page, /Add analysis provider/);
    await fillProvider(page, {
      name: "Prepared analysis provider",
      baseUrl: "https://analysis-prepared.example/v1",
      modelId: "analysis-prepared-model",
      key: "demo-only-analysis-key",
    });
    await addAnalysis.getByLabel(/Model ID/).press("Enter");
    await expect(addAnalysis.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(addAnalysis.getByLabel(/Display name/)).toHaveValue(
      "Prepared analysis provider",
    );
    await expect(addAnalysis.getByLabel(/API Base URL/)).toHaveValue(
      "https://analysis-prepared.example/v1",
    );
    await expect(addAnalysis.getByLabel(/Model ID/)).toHaveValue(
      "analysis-prepared-model",
    );
    await expect(addAnalysis.getByLabel(/API key/)).toHaveValue(
      "demo-only-analysis-key",
    );
    await addAnalysis.getByRole("button", { name: "Cancel" }).click();

    await providerRow(page, "Read-only candidate")
      .getByRole("button", { name: /Edit/ })
      .click();
    const editAnalysis = openProviderDialog(page, /Edit analysis provider/);
    await editAnalysis
      .getByLabel(/Display name/)
      .fill("Prepared analysis edit");
    await editAnalysis.getByLabel(/Display name/).press("Enter");
    await expect(editAnalysis.getByRole("alert")).toHaveText(
      "This action is unavailable in demo mode.",
    );
    await expect(editAnalysis.getByLabel(/Display name/)).toHaveValue(
      "Prepared analysis edit",
    );
    await editAnalysis.getByRole("button", { name: "Cancel" }).click();

    await page.goto("/desk/ai/vector");
    await page
      .getByRole("button", { name: "Switch to Simplified Chinese" })
      .click();
    await expect(
      page.getByRole("heading", { name: "向量数据处理" }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page, 390);
    await expect(
      page.getByRole("button", { name: "新增向量服务" }).first(),
    ).toBeEnabled();
    await expect(
      providerRow(page, "Read-only vector candidate").getByRole("button", {
        name: /编辑/,
      }),
    ).toBeEnabled();
    await expect(
      providerRow(page, "Read-only vector candidate").getByRole("button", {
        name: /设为默认/,
      }),
    ).toBeEnabled();
    await expect(
      providerRow(page, "Read-only vector default").getByRole("button", {
        name: /编辑/,
      }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "新增向量服务" }).first().click();
    const addVector = openProviderDialog(page, /新增向量服务/);
    await fillProvider(page, {
      name: "准备好的向量服务",
      baseUrl: "https://vector-prepared.example/v1",
      modelId: "vector-prepared-model",
      key: "demo-only-vector-key",
    });
    await addVector.getByRole("button", { name: "保存服务" }).click();
    await expect(addVector.getByRole("alert")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await expect(addVector.getByLabel(/显示名称/)).toHaveValue(
      "准备好的向量服务",
    );
    await expect(addVector.getByLabel(/API Base URL/)).toHaveValue(
      "https://vector-prepared.example/v1",
    );
    await expect(addVector.getByLabel(/模型 ID/)).toHaveValue(
      "vector-prepared-model",
    );
    await expect(addVector.getByLabel(/API 密钥/)).toHaveValue(
      "demo-only-vector-key",
    );
    await addVector.getByRole("button", { name: "取消" }).click();

    await providerRow(page, "Read-only vector candidate")
      .getByRole("button", { name: /编辑/ })
      .click();
    const editVector = openProviderDialog(page, /编辑向量服务/);
    await editVector.getByLabel(/显示名称/).fill("准备好的向量编辑");
    await editVector.getByLabel(/显示名称/).press("Enter");
    await expect(editVector.getByRole("alert")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await expect(editVector.getByLabel(/显示名称/)).toHaveValue(
      "准备好的向量编辑",
    );
    await editVector.getByRole("button", { name: "取消" }).click();

    await providerRow(page, "Read-only vector candidate")
      .getByRole("button", { name: /设为默认/ })
      .click();
    const switchDialog = page.getByRole("dialog", { name: "确认切换向量服务" });
    await expect(switchDialog).toBeVisible();
    await switchDialog.getByRole("checkbox").check();
    await switchDialog.getByRole("button", { name: "确认切换并重建" }).click();
    await expect(switchDialog.getByRole("alert")).toHaveText(
      "演示模式下无法执行此操作",
    );
    await expect(switchDialog).toBeVisible();
    await expect(switchDialog).toContainText("Read-only vector default");
    await expectNoHorizontalOverflow(page, 390);

    expect(businessWrites).toEqual([]);
  });
});
