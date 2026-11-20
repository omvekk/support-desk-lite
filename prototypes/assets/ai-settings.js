(function () {
  "use strict";

  var page = document.body.getAttribute("data-ai-page") === "vector" ? "vector" : "analysis";
  var params = new URLSearchParams(location.search);
  var demo = params.get("demo") || "";
  var readOnly = demo === "readonly";
  var agentDemo = demo === "agent";
  var initialMode = agentDemo ? "noaccess" : demo === "loading" ? "loading" : demo === "empty" ? "empty" : demo === "error" ? "error" : "ready";
  var indexDemo = demo === "index-zero" ? "empty" : demo === "index-rebuilding" ? "rebuilding" : demo === "index-failed" ? "failed" : "";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function icon(name, cls) { return window.SDICON ? window.SDICON(name, cls) : ""; }

  function tr(value, vars) {
    if (!value) return value;
    var output = window.ODI18N && window.ODI18N.t ? window.ODI18N.t(value) : value;
    if (!vars) return output;
    return output.replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match;
    });
  }

  function esc(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function seed() {
    if (page === "vector") {
      return {
        providers: [
          { id: "vec-qwen", name: "Qwen 文本嵌入 v4", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen3.7-text-embedding", default: true, keyConfigured: true },
          { id: "vec-openai", name: "OpenAI Embeddings", baseUrl: "https://api.openai.com/v1", model: "text-embedding-3-small", requestDimensions: true, default: false, keyConfigured: true },
          { id: "vec-gateway", name: "北风向量网关", baseUrl: "https://embed.northwind.example/v1", model: "bge-m3-1024", default: false, keyConfigured: true }
        ],
        defaultId: "vec-qwen",
        index: { status: "ready", done: 4, failed: 0, total: 4 }
      };
    }

    return {
      providers: [
        { id: "an-opendesign", name: "OpenDesign Chat", baseUrl: "https://llm-gateway.northwind.example/v1", model: "opendesign-chat", default: true, keyConfigured: true },
        { id: "an-qwen", name: "Qwen Chat Completions", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus", default: false, keyConfigured: true },
        { id: "an-internal", name: "北风 Chat 网关", baseUrl: "https://llm.northwind.example/v1", model: "northwind-chat-latest", default: false, keyConfigured: true }
      ],
      defaultId: "an-opendesign",
      index: null
    };
  }

  function rebuildIndex(total) {
    if (!total) return { status: "empty", done: 0, failed: 0, total: 0 };
    return { status: "rebuilding", done: 0, failed: 0, total: total };
  }

  function demoIndex(kind) {
    if (kind === "empty") return { status: "empty", done: 0, failed: 0, total: 0 };
    if (kind === "failed") return { status: "failed", done: 2, failed: 2, total: 4 };
    return { status: "rebuilding", done: 2, failed: 1, total: 4 };
  }

  var data = seed();
  var state = {
    mode: initialMode,
    providers: initialMode === "empty" ? [] : clone(data.providers),
    defaultId: initialMode === "empty" ? null : data.defaultId,
    index: data.index ? (indexDemo ? demoIndex(indexDemo) : clone(data.index)) : null,
    alert: null,
    formError: null,
    saveErrorOnce: demo === "save-error",
    switchErrorOnce: demo === "switch-error",
    editingId: null,
    dialogMode: "add",
    keyMode: "keep",
    saving: false,
    switching: false,
    switchTargetId: null
  };

  var pageAlert = $("#page-alert");
  var readonlyBanner = $("#readonly-banner");
  var addButton = $("#add-provider");
  var summarySection = $("#summary-section");
  var summaryDefault = $("#summary-default");
  var summaryCount = $("#summary-count");
  var summaryIndex = $("#summary-index");
  var providerHead = $("#provider-head");
  var providerCount = $("#provider-count");
  var providerList = $("#provider-list");
  var defaultEditHint = $("#default-edit-hint");
  var defaultEditHintText = $("#default-edit-hint-text");
  var providerLoading = $("#provider-loading");
  var providerError = $("#provider-error");
  var providerEmpty = $("#provider-empty");
  var providerNoaccess = $("#provider-noaccess");
  var workspaceGrid = $("#workspace-grid");
  var indexStatus = $("#index-status");
  var indexSummary = $("#index-summary");
  var indexProgress = $("#index-progress");
  var indexLink = $("#index-link");
  var indexNote = $("#index-note");

  var dialog = $("#provider-dialog");
  var form = $("#provider-form");
  var dialogTitle = $("#provider-dialog-title");
  var dialogDesc = $("#provider-dialog-desc");
  var formSummary = $("#form-summary");
  var nameInput = $("#provider-name");
  var baseInput = $("#provider-base-url");
  var modelInput = $("#provider-model");
  var dimensionsInput = $("#provider-dimensions");
  var keyInput = $("#provider-key");
  var keyEditWrap = $("#key-edit-wrap");
  var keyInputWrap = $("#key-input-wrap");
  var keyLabelText = $("#key-label-text");
  var keyRequired = $("#key-required");
  var keyHelper = $("#key-input-helper");
  var keyError = $("#key-error");
  var saveButton = $("#save-provider");
  var cancelButton = $("[data-dialog-cancel]", dialog);
  var closeButton = $("[data-dialog-close]", dialog);
  var keyModeInputs = $$('input[name="key-mode"]', dialog);
  var keyOptionLabels = $$("[data-key-option]", dialog);

  var switchDialog = $("#switch-dialog");
  var switchDialogDesc = $("#switch-dialog-desc");
  var switchCurrent = $("#switch-current");
  var switchTarget = $("#switch-target");
  var switchImpact = $("#switch-impact");
  var switchError = $("#switch-error");
  var switchAckText = $("#switch-ack-text");
  var switchBulletIndex = $("#switch-bullet-index");
  var switchBulletCoverage = $("#switch-bullet-coverage");
  var switchBulletRetry = $("#switch-bullet-retry");
  var switchBulletZero = $("#switch-bullet-zero");
  var switchCheck = $("#switch-confirm-check");
  var switchConfirm = $("#switch-confirm");
  var switchCancel = $("[data-switch-cancel]", switchDialog);
  var switchClose = $("[data-switch-close]", switchDialog);

  var lastTrigger = null;
  var focusAfterClose = null;

  function currentDefault() {
    return state.providers.filter(function (provider) { return provider.id === state.defaultId; })[0] || null;
  }

  function findProvider(id) {
    return state.providers.filter(function (provider) { return provider.id === id; })[0] || null;
  }

  function publicTotal() {
    return state.index ? state.index.total : 0;
  }

  function setAlert(tone, titleKey, bodyKey, vars) {
    state.alert = { tone: tone, titleKey: titleKey, bodyKey: bodyKey, vars: vars || null };
    renderAlert();
  }

  function clearAlert() {
    state.alert = null;
    if (pageAlert) {
      pageAlert.hidden = true;
      pageAlert.innerHTML = "";
    }
  }

  function renderAlert() {
    if (!pageAlert) return;
    if (!state.alert) {
      pageAlert.hidden = true;
      pageAlert.innerHTML = "";
      return;
    }
    var tone = state.alert.tone;
    var classes = tone === "error"
      ? "border-[var(--danger-line)] bg-[var(--danger-soft)]"
      : tone === "info"
        ? "border-[var(--info-line)] bg-[var(--info-soft)]"
        : "border-[var(--success-line)] bg-[var(--success-soft)]";
    var iconName = tone === "error" ? "alert-triangle" : tone === "info" ? "info" : "check-circle";
    var iconColor = tone === "error" ? "text-[var(--danger)]" : tone === "info" ? "text-[var(--info)]" : "text-[var(--success)]";
    var titleColor = tone === "error" ? "text-[var(--danger)]" : tone === "info" ? "text-[var(--info)]" : "text-[var(--success)]";
    pageAlert.className = "mb-3.5 flex items-start gap-2.5 rounded-[10px] border px-3.5 py-3 text-[13.5px] leading-[1.55] " + classes;
    pageAlert.hidden = false;
    pageAlert.setAttribute("role", tone === "error" ? "alert" : "status");
    pageAlert.innerHTML =
      '<svg class="icon mt-0.5 shrink-0 text-[16px] ' + iconColor + '" aria-hidden="true"><use href="#i-' + iconName + '"></use></svg>' +
      '<div class="min-w-0 flex-1"><strong class="block font-semibold ' + titleColor + '">' + esc(tr(state.alert.titleKey, state.alert.vars)) + "</strong>" +
      (state.alert.bodyKey ? '<p class="m-0 mt-0.5 text-[var(--ink-2)]">' + esc(tr(state.alert.bodyKey, state.alert.vars)) + "</p>" : "") +
      "</div>" +
      '<button type="button" data-alert-dismiss aria-label="' + esc(tr("关闭提示")) + '" class="grid size-7 shrink-0 cursor-pointer place-items-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]">' + icon("x", "text-[15px]") + "</button>";
  }

  function renderFormSummary() {
    if (!formSummary) return;
    if (!state.formError) {
      formSummary.hidden = true;
      formSummary.innerHTML = "";
      return;
    }
    formSummary.hidden = false;
    formSummary.className = "rounded-[8px] border border-[var(--danger-line)] bg-[var(--danger-soft)] px-3 py-2.5 text-[13px] leading-[1.55] text-[var(--danger)]";
    formSummary.setAttribute("role", "alert");
    formSummary.innerHTML = '<strong class="block font-semibold">' + esc(tr(state.formError.titleKey)) + "</strong>" +
      '<p class="m-0 mt-0.5">' + esc(tr(state.formError.bodyKey)) + "</p>";
  }

  function providerCountText() {
    if (state.mode === "loading") return tr("正在读取…");
    if (state.mode === "error") return tr("暂时无法读取");
    if (state.mode === "noaccess") return "";
    return tr("{n} 个已保存服务", { n: state.providers.length });
  }

  function summaryIndexText() {
    if (!state.defaultId) return { text: tr("未设置"), cls: "text-[var(--muted)]" };
    if (!state.index || state.index.status === "empty" || !state.index.total) return { text: tr("暂无已发布知识"), cls: "text-[var(--muted)]" };
    if (state.index.status === "rebuilding") return { text: tr("索引重建中"), cls: "text-[var(--accent-ink)]" };
    if (state.index.status === "failed") return { text: tr("重建完成 · {n} 篇失败", { n: state.index.failed }), cls: "text-[var(--danger)]" };
    return { text: tr("可用于检索"), cls: "text-[var(--success)]" };
  }

  function renderSummary() {
    if (!summaryDefault) return;
    var current = currentDefault();
    summaryDefault.textContent = current ? current.name : tr("未设置");
    if (summaryCount) summaryCount.textContent = String(state.providers.length);
    if (summaryIndex) {
      var info = summaryIndexText();
      summaryIndex.textContent = info.text;
      summaryIndex.className = "text-[14px] font-semibold " + info.cls;
    }
  }

  function actionAttr() {
    return readOnly ? ' disabled aria-disabled="true"' : "";
  }

  function actionClass(extra) {
    return "inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[13px] font-semibold text-[var(--ink-2)] transition-colors " +
      (readOnly ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-[var(--surface-2)] hover:text-[var(--ink)]") + (extra ? " " + extra : "");
  }

  function providerRow(provider) {
    var isDefault = provider.id === state.defaultId;
    var meta = page === "vector"
      ? '<span class="inline-flex h-5 items-center gap-1 rounded-[5px] bg-[var(--surface-3)] px-1.5 text-[10.5px] font-medium text-[var(--muted)]">' + icon("layers", "text-[10px]") + esc(provider.requestDimensions ? tr("显式请求 1024 维") : tr("模型默认维度")) + "</span>"
      : '<span class="inline-flex h-5 items-center gap-1 rounded-[5px] bg-[var(--surface-3)] px-1.5 text-[10.5px] font-medium text-[var(--muted)]">' + icon("message", "text-[10px]") + "Chat Completions</span>";
    var actions;
    if (isDefault) {
      actions = '<span class="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--accent-soft)] px-2.5 text-[12.5px] font-semibold text-[var(--accent-ink)]" title="' + esc(tr("默认项不可编辑；先将其他服务设为默认。")) + '">' + icon("check-circle", "text-[13px]") + esc(tr("正在使用")) + "</span>";
    } else {
      actions = '<button type="button" data-edit-provider="' + esc(provider.id) + '"' + actionAttr() + ' title="' + esc(readOnly ? tr("只读预览不可操作") : tr("编辑")) + '" class="' + actionClass() + '">' + icon("pencil", "text-[14px]") + esc(tr("编辑")) + "</button>" +
        '<button type="button" data-set-default="' + esc(provider.id) + '"' + actionAttr() + ' title="' + esc(readOnly ? tr("只读预览不可操作") : tr("设为默认")) + '" class="' + actionClass() + '">' + icon("check", "text-[14px]") + esc(tr("设为默认")) + "</button>";
    }
    return '<li class="rounded-[14px] border ' + (isDefault ? "border-[var(--accent-line)]" : "border-[var(--line)]") + ' bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-1)]">' +
      '<div class="grid gap-3 min-[760px]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:items-start">' +
        '<div class="flex min-w-0 items-start gap-3">' +
          '<span class="grid size-9 shrink-0 place-items-center rounded-[9px] ' + (isDefault ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]" : "bg-[var(--surface-3)] text-[var(--ink-2)]") + '">' + icon(page === "vector" ? "layers" : "sparkles", "text-[18px]") + "</span>" +
          '<div class="min-w-0 flex-1">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="m-0 break-words text-[15px] font-semibold leading-[1.35] text-[var(--ink)]">' + esc(provider.name) + "</h3>" +
              (isDefault
                ? '<span class="inline-flex h-5 items-center gap-1 rounded-full border border-[var(--accent-line)] bg-[var(--accent-soft)] px-1.5 text-[11px] font-semibold whitespace-nowrap text-[var(--accent-ink)]"><span class="size-1.5 rounded-full bg-current"></span>' + esc(tr("当前默认")) + "</span>"
                : '<span class="inline-flex h-5 items-center rounded-full bg-[var(--surface-3)] px-1.5 text-[11px] font-semibold whitespace-nowrap text-[var(--muted)]">' + esc(tr("候选项")) + "</span>") +
              meta +
            "</div>" +
            '<div class="mt-2 grid gap-1 text-[12.5px] leading-[1.45] text-[var(--muted)]">' +
              '<p class="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"><span>Base URL</span><code class="break-all font-mono text-[11.5px] text-[var(--ink-2)]">' + esc(provider.baseUrl) + "</code></p>" +
              '<p class="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"><span>' + esc(tr("模型 ID")) + '</span><code class="break-all font-mono text-[11.5px] text-[var(--ink-2)]">' + esc(provider.model) + "</code></p>" +
              (page === "vector" ? '<p class="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"><span>' + esc(tr("使用范围")) + '</span><span>' + esc(tr("文档索引 + 工单查询")) + "</span></p>" : "") +
              '<p class="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5"><span class="inline-flex items-center gap-1">' + icon("key", "text-[12px]") + esc(tr("API 密钥")) + "</span><span>" + (provider.keyConfigured ? esc(tr("已配置 · 不可查看")) : esc(tr("未配置"))) + "</span></p>" +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="flex flex-wrap items-center gap-1.5 min-[760px]:justify-end">' + actions + "</div>" +
      "</div>" +
    "</li>";
  }

  function renderList() {
    if (!providerList) return;
    providerList.innerHTML = state.providers.map(providerRow).join("");
  }

  function renderDefaultEditHint() {
    if (!defaultEditHint) return;
    var current = state.defaultId ? findProvider(state.defaultId) : null;
    var visible = state.mode === "ready" && !readOnly && !agentDemo && Boolean(current);
    defaultEditHint.hidden = !visible;
    if (!visible) return;
    var single = state.providers.length <= 1;
    defaultEditHintText.textContent = tr(
      single
        ? "仅有一项默认服务「{name}」，暂不可编辑（包括显示名称与密钥）。请先新增服务并设为默认，再编辑原默认项。"
        : "默认项「{name}」不可编辑（包括显示名称与密钥）。请先将其他服务设为默认；切换后原默认项即可编辑，保存修改不会自动设为默认。",
      { name: current.name }
    );
  }

  function renderIndex() {
    if (!indexStatus) return;
    var badge = "inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11.5px] font-semibold whitespace-nowrap ";
    if (state.mode === "loading") {
      indexStatus.className = badge + "border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]";
      indexStatus.innerHTML = icon("loader", "anim-spin text-[11px]") + esc(tr("读取中"));
      indexSummary.textContent = tr("正在读取索引状态…");
      indexProgress.hidden = true;
      if (indexLink) indexLink.hidden = true;
      return;
    }
    if (state.mode === "error") {
      indexStatus.className = badge + "border-[var(--closed-line)] bg-[var(--closed-soft)] text-[var(--closed)]";
      indexStatus.textContent = tr("未知");
      indexSummary.textContent = tr("暂时无法读取索引状态。");
      indexProgress.hidden = true;
      if (indexLink) indexLink.hidden = true;
      return;
    }
    if (!state.defaultId) {
      indexStatus.className = badge + "border-[var(--closed-line)] bg-[var(--closed-soft)] text-[var(--closed)]";
      indexStatus.textContent = tr("未设置");
      indexSummary.textContent = tr("设置默认向量服务后，会为已发布 Public 知识建立文档向量，并用于工单检索的查询向量。");
      indexProgress.hidden = true;
      if (indexLink) indexLink.hidden = true;
      indexNote.textContent = tr("文章阅读与关键词搜索不受影响。");
      return;
    }
    if (indexLink) indexLink.hidden = false;
    var idx = state.index || { status: "empty", done: 0, failed: 0, total: 0 };
    if (idx.status === "rebuilding") {
      indexStatus.className = badge + "border-[var(--accent-line)] bg-[var(--accent-soft)] text-[var(--accent-ink)]";
      indexStatus.innerHTML = icon("loader", "anim-spin text-[11px]") + esc(tr("索引重建中"));
      indexSummary.textContent = tr("默认项已切换，正在为 {n} 篇已发布 Public 文章重建文档向量。完成前新的检索可能暂时返回「知识不足」。", { n: idx.total });
      indexProgress.hidden = false;
      indexProgress.textContent = tr("已完成 {done} / {total} 篇 · 失败 {failed} 篇", { done: idx.done, total: idx.total, failed: idx.failed });
      indexNote.textContent = tr("当前默认项同时用于文档索引和工单检索；重建不影响文章阅读与关键词搜索。");
      return;
    }
    if (idx.status === "failed") {
      indexStatus.className = badge + "border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)]";
      indexStatus.innerHTML = icon("alert-triangle", "text-[11px]") + esc(tr("重建完成 · {n} 篇失败", { n: idx.failed }));
      indexSummary.textContent = tr("已完成 {done} / {total} 篇，{failed} 篇失败。失败文章可在知识库中查看并重试。", { done: idx.done, total: idx.total, failed: idx.failed });
      indexProgress.hidden = false;
      indexProgress.textContent = tr("已完成 {done} / {total} 篇 · 失败 {failed} 篇", { done: idx.done, total: idx.total, failed: idx.failed });
      indexNote.textContent = tr("当前默认项同时用于文档索引和工单检索；重建不影响文章阅读与关键词搜索。");
      return;
    }
    if (idx.status === "empty" || !idx.total) {
      indexStatus.className = badge + "border-[var(--closed-line)] bg-[var(--closed-soft)] text-[var(--closed)]";
      indexStatus.textContent = tr("暂无已发布知识");
      indexSummary.textContent = tr("还没有已发布 Public 文章。发布后会自动使用当前默认项建立文档向量；工单检索的查询向量同样使用该默认项。");
      indexProgress.hidden = true;
      indexNote.textContent = tr("文章阅读与关键词搜索不受影响。");
      return;
    }
    indexStatus.className = badge + "border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)]";
    indexStatus.innerHTML = icon("check-circle", "text-[11px]") + esc(tr("可用于检索"));
    indexSummary.textContent = tr("当前默认项已完成 {n} 篇已发布 Public 文章的索引。", { n: idx.total });
    indexProgress.hidden = true;
    indexNote.textContent = tr("当前默认项同时用于文档索引和工单检索；重建不影响文章阅读与关键词搜索。");
  }

  function render() {
    var noaccess = state.mode === "noaccess";
    if (workspaceGrid) workspaceGrid.hidden = noaccess;
    if (summarySection) summarySection.hidden = noaccess || state.mode === "loading" || state.mode === "error";
    if (providerHead) providerHead.hidden = noaccess;
    if (readonlyBanner) readonlyBanner.hidden = !readOnly || noaccess;
    if (providerNoaccess) providerNoaccess.hidden = !noaccess;
    if (providerLoading) providerLoading.hidden = state.mode !== "loading";
    if (providerError) providerError.hidden = state.mode !== "error";
    if (providerEmpty) providerEmpty.hidden = state.mode !== "empty";
    if (providerList) providerList.hidden = state.mode !== "ready";
    if (addButton) {
      addButton.hidden = noaccess;
      addButton.disabled = readOnly || state.mode === "loading" || state.mode === "error";
    }
    var emptyAdd = $("[data-empty-add]");
    if (emptyAdd) {
      emptyAdd.disabled = readOnly;
      emptyAdd.classList.toggle("cursor-not-allowed", readOnly);
      emptyAdd.classList.toggle("opacity-50", readOnly);
    }
    if (providerCount) providerCount.textContent = providerCountText();
    if (state.mode === "ready") renderList();
    renderDefaultEditHint();
    renderSummary();
    renderAlert();
    renderIndex();
  }

  function fieldError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var error = document.getElementById(errorId);
    if (error) {
      error.hidden = !message;
      error.textContent = message || "";
    }
    if (input) {
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
      input.style.borderColor = message ? "var(--danger)" : "";
    }
  }

  function clearFieldErrors() {
    fieldError("provider-name", "name-error", "");
    fieldError("provider-base-url", "base-url-error", "");
    fieldError("provider-model", "model-error", "");
    fieldError("provider-key", "key-error", "");
    state.formError = null;
    renderFormSummary();
  }

  function baseUrlIssue(base) {
    var parsed;
    try {
      parsed = new URL(base);
    } catch (error) {
      return "请输入有效的 HTTPS 地址。";
    }
    if (parsed.protocol !== "https:") return "仅支持公开可访问的 HTTPS 地址。";
    var host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") ||
      host === "0.0.0.0" || host === "::1" || host === "[::1]" ||
      /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) || /^f[cd][0-9a-f]{2}:/i.test(host) || /^fe80:/i.test(host)
    ) {
      return "Base URL 必须可公开访问，不能使用 localhost、内网 IP 或内部域名。";
    }
    return "";
  }

  function validateForm() {
    var first = null;
    var name = nameInput ? nameInput.value.trim() : "";
    var base = baseInput ? baseInput.value.trim() : "";
    var model = modelInput ? modelInput.value.trim() : "";
    var needsKey = state.dialogMode === "add" || state.keyMode === "replace";
    var key = keyInput ? keyInput.value.trim() : "";

    if (!name) {
      fieldError("provider-name", "name-error", tr("请输入显示名称。"));
      first = first || nameInput;
    } else if (name.length > 60) {
      fieldError("provider-name", "name-error", tr("显示名称不能超过 60 个字符。"));
      first = first || nameInput;
    }

    if (!base) {
      fieldError("provider-base-url", "base-url-error", tr("请输入 API Base URL。"));
      first = first || baseInput;
    } else {
      var issue = baseUrlIssue(base);
      if (issue) {
        fieldError("provider-base-url", "base-url-error", tr(issue));
        first = first || baseInput;
      }
    }

    if (!model) {
      fieldError("provider-model", "model-error", tr("请输入模型 ID。"));
      first = first || modelInput;
    }

    if (needsKey && !key) {
      fieldError("provider-key", "key-error", tr("请输入 API 密钥。"));
      first = first || keyInput;
    }

    if (first) first.focus();
    return !first;
  }

  function paintKeyOptions() {
    keyOptionLabels.forEach(function (label) {
      var input = label.querySelector('input[name="key-mode"]');
      var active = input && input.checked;
      label.classList.toggle("border-[var(--accent)]", Boolean(active));
      label.classList.toggle("bg-[var(--accent-soft)]", Boolean(active));
      label.classList.toggle("border-[var(--line)]", !active);
    });
  }

  function updateKeyUi() {
    var isEdit = state.dialogMode === "edit";
    if (keyEditWrap) keyEditWrap.hidden = !isEdit;
    paintKeyOptions();
    if (!isEdit) {
      if (keyInputWrap) keyInputWrap.hidden = false;
      if (keyLabelText) keyLabelText.textContent = tr("API 密钥");
      if (keyRequired) keyRequired.hidden = false;
      if (keyHelper) keyHelper.textContent = tr(page === "vector" ? "保存后无法再次查看；只有设为默认后，密钥才会用于后续文档索引与工单查询。" : "保存后无法再次查看；只有设为默认后，密钥才会用于后续分析尝试。");
      if (keyInput) {
        keyInput.required = true;
        keyInput.placeholder = tr("输入 API 密钥");
      }
      return;
    }
    var replacing = state.keyMode === "replace";
    if (keyInputWrap) keyInputWrap.hidden = !replacing;
    if (keyLabelText) keyLabelText.textContent = tr("新 API 密钥");
    if (keyRequired) keyRequired.hidden = !replacing;
    if (keyHelper) {
      keyHelper.textContent = replacing
        ? tr(page === "vector" ? "保存后不会回显；设为默认后，新密钥才会用于后续文档索引与工单查询。旧密钥的失效由服务商控制。" : "保存后不会回显；设为默认后，新密钥才会用于后续分析尝试。旧密钥的失效由服务商控制。")
        : "";
    }
    if (keyInput) {
      keyInput.required = replacing;
      keyInput.placeholder = tr("输入新 API 密钥");
      if (!replacing) keyInput.value = "";
    }
    if (!replacing) fieldError("provider-key", "key-error", "");
  }

  function dialogTitleKey() {
    if (state.dialogMode === "edit") return page === "vector" ? "编辑向量服务" : "编辑分析服务";
    return page === "vector" ? "新增向量服务" : "新增分析服务";
  }

  function dialogDescKey() {
    if (state.dialogMode === "edit") {
      return page === "vector"
        ? "修改未启用服务的连接信息与向量维度设置。密钥不会回显；保存后仍需设为默认才会生效。保存时会再次校验默认状态。"
        : "修改未启用服务的连接信息。密钥不会回显；保存后仍需设为默认才会生效。保存时会再次校验默认状态。";
    }
    return page === "vector"
      ? "填写 OpenAI 兼容 Embedding 服务的连接信息。密钥保存后不可再次查看，需设为默认后才会用于后续文档索引与工单查询。"
      : "填写 OpenAI 兼容服务的连接信息。密钥保存后不可再次查看，需设为默认后才会用于后续分析尝试。";
  }

  function openProviderDialog(mode, id, trigger) {
    if (readOnly || agentDemo || !dialog || dialog.open) return;
    if (mode === "edit" && id && id === state.defaultId) {
      setAlert("info", "默认项不可编辑", "请先将其他服务设为默认；切换后原默认项即可编辑。");
      render();
      return;
    }
    state.dialogMode = mode;
    state.editingId = id || null;
    state.keyMode = "keep";
    state.saving = false;
    clearFieldErrors();
    if (form) form.reset();
    if (keyInput) {
      keyInput.value = "";
      keyInput.type = "password";
    }
    var toggle = $('[data-password-toggle="provider-key"]', dialog);
    if (toggle) toggle.setAttribute("aria-label", tr("显示密码"));
    keyModeInputs.forEach(function (input) { input.checked = input.value === "keep"; });

    if (mode === "edit") {
      var provider = findProvider(id);
      if (!provider) return;
      if (nameInput) nameInput.value = provider.name;
      if (baseInput) baseInput.value = provider.baseUrl;
      if (modelInput) modelInput.value = provider.model;
      if (dimensionsInput) dimensionsInput.checked = Boolean(provider.requestDimensions);
    } else {
      if (nameInput) nameInput.value = "";
      if (baseInput) baseInput.value = "";
      if (modelInput) modelInput.value = "";
      if (dimensionsInput) dimensionsInput.checked = false;
    }
    if (dialogTitle) dialogTitle.textContent = tr(dialogTitleKey());
    if (dialogDesc) dialogDesc.textContent = tr(dialogDescKey());

    updateKeyUi();
    lastTrigger = trigger || document.activeElement;
    focusAfterClose = null;
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.innerHTML = tr("保存服务");
    }
    if (cancelButton) cancelButton.disabled = false;
    if (closeButton) closeButton.disabled = false;
    dialog.showModal();
    if (nameInput) nameInput.focus();
  }

  function finishSave(providerId) {
    state.saving = false;
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.innerHTML = tr("保存服务");
    }
    if (cancelButton) cancelButton.disabled = false;
    if (closeButton) closeButton.disabled = false;
    focusAfterClose = providerId ? '[data-edit-provider="' + providerId + '"]' : null;
    render();
    if (dialog && dialog.open) dialog.close();
  }

  function submitProvider() {
    if (state.saving || !form) return;
    clearFieldErrors();
    if (!validateForm()) return;

    var providerId = state.editingId;
    var editingProvider = state.dialogMode === "edit" ? findProvider(providerId) : null;
    if (editingProvider && editingProvider.id === state.defaultId) {
      state.formError = { titleKey: "无法修改默认项", bodyKey: "该项已成为默认项。请先为同类服务切换默认项，再编辑此服务；本次修改未保存。" };
      renderFormSummary();
      if (formSummary) formSummary.focus();
      return;
    }
    var name = nameInput.value.trim();
    var base = baseInput.value.trim();
    var model = modelInput.value.trim();
    var requestDimensions = Boolean(dimensionsInput && dimensionsInput.checked);
    var key = keyInput ? keyInput.value.trim() : "";
    var replacing = state.dialogMode === "add" || state.keyMode === "replace";

    state.saving = true;
    if (saveButton) {
      saveButton.disabled = true;
      saveButton.innerHTML = icon("loader", "anim-spin text-[14px]") + "<span>" + tr("保存中…") + "</span>";
    }
    if (cancelButton) cancelButton.disabled = true;
    if (closeButton) closeButton.disabled = true;

    window.setTimeout(function () {
      if (state.saveErrorOnce) {
        state.saveErrorOnce = false;
        state.saving = false;
        if (saveButton) {
          saveButton.disabled = false;
          saveButton.innerHTML = tr("保存服务");
        }
        if (cancelButton) cancelButton.disabled = false;
        if (closeButton) closeButton.disabled = false;
        state.formError = { titleKey: "保存失败", bodyKey: "无法连接到配置服务。你的输入已保留，请重试。" };
        renderFormSummary();
        if (formSummary) formSummary.focus();
        return;
      }

      if (state.dialogMode === "add") {
        var next = {
          id: (page === "vector" ? "vec-" : "an-") + Date.now(),
          name: name,
          baseUrl: base,
          model: model,
          default: false,
          keyConfigured: Boolean(key)
        };
        if (page === "vector") next.requestDimensions = requestDimensions;
        state.providers.push(next);
        providerId = next.id;
        state.mode = "ready";
        setAlert("success", "服务已保存", page === "vector"
          ? "已保存「{name}」。保存不会改变当前默认项；只有单独设为默认后，连接信息与密钥才会用于后续文档索引与工单查询。"
          : "已保存「{name}」。保存不会改变当前默认项；只有单独设为默认后，连接信息与密钥才会用于后续分析尝试。", { name: name });
      } else {
        var provider = findProvider(providerId);
        if (provider) {
          provider.name = name;
          provider.baseUrl = base;
          provider.model = model;
          if (page === "vector") provider.requestDimensions = requestDimensions;
          if (replacing && key) provider.keyConfigured = true;
        }
        var current = currentDefault();
        if (page === "vector") {
          setAlert("success", "服务已更新", current
            ? "已更新「{name}」。它仍为未启用状态；只有设为默认后，保存的连接信息与密钥才会用于后续文档索引与工单查询。当前默认项仍为「{defaultName}」。"
            : "已更新「{name}」。它仍为未启用状态；只有设为默认后，保存的连接信息与密钥才会用于后续文档索引与工单查询。当前没有默认项。", { name: name, defaultName: current ? current.name : "" });
        } else {
          setAlert("success", "服务已更新", current
            ? "已更新「{name}」。它仍为未启用状态；只有设为默认后，保存的连接信息与密钥才会用于后续分析尝试。当前默认项仍为「{defaultName}」。"
            : "已更新「{name}」。它仍为未启用状态；只有设为默认后，保存的连接信息与密钥才会用于后续分析尝试。当前没有默认项。", { name: name, defaultName: current ? current.name : "" });
        }
      }
      if (keyInput) keyInput.value = "";
      finishSave(providerId);
    }, 700);
  }

  function retryLoad() {
    state.mode = "loading";
    clearAlert();
    render();
    window.setTimeout(function () {
      state.mode = "ready";
      render();
    }, 900);
  }

  function setDefaultAnalysis(id) {
    if (readOnly) return;
    var provider = findProvider(id);
    if (!provider || provider.id === state.defaultId) return;
    var previous = currentDefault();
    var button = providerList ? $('[data-set-default="' + id + '"]', providerList) : null;
    if (button) {
      button.disabled = true;
      button.innerHTML = icon("loader", "anim-spin text-[13px]") + "<span>" + tr("切换中…") + "</span>";
    }
    window.setTimeout(function () {
      if (state.switchErrorOnce) {
        state.switchErrorOnce = false;
        setAlert("error", "切换失败", "默认项没有改变。请检查网络后重试。");
        render();
        return;
      }
      state.defaultId = id;
      if (previous) {
        setAlert("success", "默认项已切换", "已将「{target}」设为默认。后续分析尝试（包括技术重试）会使用此配置。原默认项「{previous}」现在可以编辑；保存修改不会将其设回默认。", { target: provider.name, previous: previous.name });
      } else {
        setAlert("success", "默认项已切换", "已将「{target}」设为默认。后续分析尝试（包括技术重试）会使用此配置。", { target: provider.name });
      }
      render();
      var former = previous ? $('[data-edit-provider="' + previous.id + '"]', providerList) : null;
      if (former) former.focus();
      else if (addButton && !addButton.disabled) addButton.focus();
    }, 650);
  }

  function switchImpactText() {
    var total = publicTotal();
    return total
      ? tr("切换后需要重建 {n} 篇已发布 Public 文章。Internal、草稿与归档内容不参与。", { n: total })
      : tr("当前没有已发布 Public 文章需要重建；新发布或重新发布的文章会使用新服务。");
  }

  function switchConfirmLabel() {
    return tr(publicTotal() ? "确认切换并重建" : "确认切换");
  }

  function updateSwitchDisclosures() {
    var zero = !publicTotal();
    if (switchDialogDesc) {
      switchDialogDesc.textContent = tr(zero
        ? "切换默认项会立即生效。当前没有已发布 Public 文章需要重建。"
        : "切换默认项会启动后台重建。确认前请先了解文档索引与工单查询的影响。");
    }
    if (switchAckText) {
      switchAckText.textContent = tr(zero
        ? "我了解切换后文档索引与工单查询会使用新服务；当前没有需要重建的已发布 Public 文章。"
        : "我了解切换后文档索引与工单查询会使用新服务，且重建期间知识覆盖率可能暂时下降。");
    }
    if (switchBulletIndex) switchBulletIndex.hidden = zero;
    if (switchBulletCoverage) switchBulletCoverage.hidden = zero;
    if (switchBulletRetry) switchBulletRetry.hidden = zero;
    if (switchBulletZero) switchBulletZero.hidden = !zero;
  }

  function openSwitchDialog(id, trigger) {
    if (readOnly || agentDemo || !switchDialog || switchDialog.open) return;
    var provider = findProvider(id);
    var current = currentDefault();
    if (!provider || provider.id === state.defaultId) return;
    state.switchTargetId = id;
    state.switching = false;
    if (switchCurrent) switchCurrent.textContent = current ? current.name : tr("未设置");
    if (switchTarget) switchTarget.textContent = provider.name;
    if (switchImpact) switchImpact.textContent = switchImpactText();
    updateSwitchDisclosures();
    if (switchError) {
      switchError.hidden = true;
      switchError.textContent = "";
    }
    if (switchCheck) {
      switchCheck.checked = false;
      switchCheck.disabled = false;
    }
    if (switchConfirm) {
      switchConfirm.disabled = true;
      switchConfirm.innerHTML = switchConfirmLabel();
    }
    if (switchCancel) switchCancel.disabled = false;
    if (switchClose) switchClose.disabled = false;
    lastTrigger = trigger || document.activeElement;
    focusAfterClose = null;
    switchDialog.showModal();
    if (switchCheck) switchCheck.focus();
  }

  function refreshSwitchText() {
    if (!switchDialog || !switchDialog.open) return;
    var target = findProvider(state.switchTargetId);
    var current = currentDefault();
    if (switchCurrent) switchCurrent.textContent = current ? current.name : tr("未设置");
    if (switchTarget) switchTarget.textContent = target ? target.name : "";
    if (switchImpact) switchImpact.textContent = switchImpactText();
    updateSwitchDisclosures();
    if (switchConfirm && !state.switching) switchConfirm.innerHTML = switchConfirmLabel();
  }

  function confirmSwitch() {
    if (state.switching || !switchCheck || !switchCheck.checked) return;
    var target = findProvider(state.switchTargetId);
    if (!target) return;
    state.switching = true;
    if (switchConfirm) {
      switchConfirm.disabled = true;
      switchConfirm.innerHTML = icon("loader", "anim-spin text-[14px]") + "<span>" + tr("正在切换…") + "</span>";
    }
    if (switchCheck) switchCheck.disabled = true;
    if (switchCancel) switchCancel.disabled = true;
    if (switchClose) switchClose.disabled = true;

    window.setTimeout(function () {
      if (state.switchErrorOnce) {
        state.switchErrorOnce = false;
        state.switching = false;
        if (switchConfirm) {
          switchConfirm.disabled = false;
          switchConfirm.innerHTML = switchConfirmLabel();
        }
        if (switchCheck) switchCheck.disabled = false;
        if (switchCancel) switchCancel.disabled = false;
        if (switchClose) switchClose.disabled = false;
        if (switchError) {
          switchError.hidden = false;
          switchError.textContent = tr("切换失败，默认项没有改变。已发布知识仍使用当前服务，索引也未重建。请稍后重试。");
          switchError.setAttribute("tabindex", "-1");
          switchError.focus();
        }
        return;
      }

      var total = publicTotal();
      var previous = currentDefault();
      state.defaultId = target.id;
      state.index = rebuildIndex(total);
      state.switching = false;
      if (total) {
        setAlert("success", "默认项已切换", previous
          ? "已将「{target}」设为默认。索引正在后台重建；完成前新的检索可能暂时返回「知识不足」。原默认项「{previous}」现在可以编辑；保存修改不会将其设回默认。"
          : "已将「{target}」设为默认。索引正在后台重建；完成前新的检索可能暂时返回「知识不足」。", { target: target.name, previous: previous ? previous.name : "" });
      } else {
        setAlert("success", "默认项已切换", previous
          ? "已将「{target}」设为默认。当前没有需要重建的已发布 Public 文章。原默认项「{previous}」现在可以编辑；保存修改不会将其设回默认。"
          : "已将「{target}」设为默认。当前没有需要重建的已发布 Public 文章。", { target: target.name, previous: previous ? previous.name : "" });
      }
      focusAfterClose = previous ? '[data-edit-provider="' + previous.id + '"]' : null;
      render();
      if (switchDialog && switchDialog.open) switchDialog.close();
    }, 1000);
  }

  function bind() {
    if (addButton) addButton.addEventListener("click", function () { openProviderDialog("add", null, addButton); });

    if (providerList) {
      providerList.addEventListener("click", function (event) {
        var edit = event.target.closest("[data-edit-provider]");
        if (edit) {
          openProviderDialog("edit", edit.getAttribute("data-edit-provider"), edit);
          return;
        }
        var trigger = event.target.closest("[data-set-default]");
        if (trigger) {
          if (page === "vector") openSwitchDialog(trigger.getAttribute("data-set-default"), trigger);
          else setDefaultAnalysis(trigger.getAttribute("data-set-default"));
        }
      });
    }

    if (providerError) {
      providerError.addEventListener("click", function (event) {
        if (event.target.closest("[data-retry-load]")) retryLoad();
      });
    }

    if (providerEmpty) {
      providerEmpty.addEventListener("click", function (event) {
        if (event.target.closest("[data-empty-add]")) openProviderDialog("add", null, event.target.closest("[data-empty-add]"));
      });
    }

    if (pageAlert) {
      pageAlert.addEventListener("click", function (event) {
        if (event.target.closest("[data-alert-dismiss]")) clearAlert();
      });
    }

    if (form) {
      form.addEventListener("submit", function (event) { event.preventDefault(); });
      form.addEventListener("keydown", function (event) {
        if (event.key !== "Enter" || state.saving) return;
        var target = event.target;
        if (!target) return;
        if (target.tagName === "BUTTON" || target.tagName === "TEXTAREA") return;
        if (target.tagName === "INPUT") {
          var type = (target.getAttribute("type") || "text").toLowerCase();
          if (["radio", "checkbox", "button", "submit", "reset"].indexOf(type) !== -1) return;
        }
        event.preventDefault();
        submitProvider();
      });
    }

    if (saveButton) saveButton.addEventListener("click", submitProvider);
    if (cancelButton) cancelButton.addEventListener("click", function () { if (!state.saving && dialog) dialog.close(); });
    if (closeButton) closeButton.addEventListener("click", function () { if (!state.saving && dialog) dialog.close(); });

    keyModeInputs.forEach(function (input) {
      input.addEventListener("change", function () {
        state.keyMode = input.value === "replace" ? "replace" : "keep";
        updateKeyUi();
      });
    });

    [nameInput, baseInput, modelInput, keyInput].forEach(function (input) {
      if (!input) return;
      input.addEventListener("input", function () {
        if (input === nameInput) fieldError("provider-name", "name-error", "");
        if (input === baseInput) fieldError("provider-base-url", "base-url-error", "");
        if (input === modelInput) fieldError("provider-model", "model-error", "");
        if (input === keyInput) fieldError("provider-key", "key-error", "");
      });
    });

    if (dialog) {
      dialog.addEventListener("cancel", function (event) { if (state.saving) event.preventDefault(); });
      dialog.addEventListener("close", function () {
        var target = focusAfterClose ? $(focusAfterClose) : lastTrigger;
        focusAfterClose = null;
        if (target && !target.disabled) target.focus();
        else if (addButton && !addButton.hidden && !addButton.disabled) addButton.focus();
      });
    }

    if (switchCheck) {
      switchCheck.addEventListener("change", function () {
        if (switchConfirm) switchConfirm.disabled = !switchCheck.checked || state.switching;
      });
    }
    if (switchConfirm) switchConfirm.addEventListener("click", confirmSwitch);
    if (switchCancel) switchCancel.addEventListener("click", function () { if (!state.switching && switchDialog) switchDialog.close(); });
    if (switchClose) switchClose.addEventListener("click", function () { if (!state.switching && switchDialog) switchDialog.close(); });

    if (switchDialog) {
      switchDialog.addEventListener("cancel", function (event) { if (state.switching) event.preventDefault(); });
      switchDialog.addEventListener("close", function () {
        var target = focusAfterClose ? $(focusAfterClose) : lastTrigger;
        focusAfterClose = null;
        if (target && !target.disabled) target.focus();
        else if (addButton && !addButton.hidden && !addButton.disabled) addButton.focus();
      });
    }

    if (window.ODI18N && window.ODI18N.onChange) {
      window.ODI18N.onChange(function () {
        render();
        renderFormSummary();
        refreshSwitchText();
        if (dialog && dialog.open) {
          updateKeyUi();
          if (dialogTitle) dialogTitle.textContent = tr(dialogTitleKey());
          if (dialogDesc) dialogDesc.textContent = tr(dialogDescKey());
          if (saveButton && !state.saving) saveButton.innerHTML = tr("保存服务");
        }
      });
    }
  }

  bind();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
