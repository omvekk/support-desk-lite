/* Knowledge Base & RAG prototype — local demo behaviour only.
   Nothing here calls a real API, index, embedding, or model. URL parameters
   (?role=, ?state=, ?index=, ?reply=) only switch demo scenarios. */
(function () {
  "use strict";

  function T(text, vars) {
    if (window.ODI18N && window.ODI18N.t) return window.ODI18N.t(text, vars);
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  }

  function ic(name, extra) {
    return '<svg class="icon' + (extra ? " " + extra : "") + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function inline(text) {
    return esc(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  // Minimal Markdown subset for the prototype: headings, paragraphs, lists,
  // fenced code, bold and inline code. Raw HTML is escaped, never rendered.
  function renderMarkdown(src) {
    var lines = String(src || "").split("\n");
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (/^```/.test(line)) {
        var code = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i += 1; }
        out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
        i += 1;
        continue;
      }
      if (/^#{1,3}\s/.test(line)) {
        var level = line.match(/^#+/)[0].length;
        out.push("<h" + (level + 1) + ">" + inline(line.replace(/^#+\s*/, "")) + "</h" + (level + 1) + ">");
      } else if (/^\s*[-*]\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push("<li>" + inline(lines[i].replace(/^\s*[-*]\s+/, "")) + "</li>"); i += 1; }
        out.push("<ul>" + items.join("") + "</ul>");
        continue;
      } else if (line.trim() !== "") {
        var para = [line];
        while (i + 1 < lines.length && lines[i + 1].trim() !== "" && !/^(```|#{1,3}\s|\s*[-*]\s+)/.test(lines[i + 1])) {
          i += 1;
          para.push(lines[i]);
        }
        out.push("<p>" + inline(para.join(" ")) + "</p>");
      }
      i += 1;
    }
    return out.join("\n");
  }

  var params = new URLSearchParams(location.search);
  var role = params.get("role") === "agent" ? "agent" : "admin";
  var scenario = params.get("state") || "";
  // Sidebar sub-navigation: Categories is Admin-only in every knowledge page.
  document.querySelectorAll("[data-kb-nav] [data-kb-admin]").forEach(function (el) { el.hidden = role !== "admin"; });

  // Fictional demo corpus. Titles stay in their authored language.
  var CATEGORIES = [
    { id: "billing", name: "账单与导出", count: 2 },
    { id: "account", name: "账户与登录", count: 1 },
    { id: "webhook", name: "Webhook 集成", count: 1 },
    { id: "process", name: "内部流程", count: 1 },
    { id: "draft-only", name: "退款政策（草稿）", count: 1 }
  ];

  var ARTICLES = [
    {
      id: "KB-101", title: "大批量报表导出超时的处理方法", category: "billing", visibility: "public", status: "published", index: "available", updated: "今天 09:12",
      body: "## 适用场景\n客户导出超过 5000 行的报表时出现 504 超时，小批量导出正常。\n\n## 处理步骤\n- 将时间范围拆分为按月导出，每次不超过 3 个月。\n- 说明同步导出约 30 秒超时，异步导出功能正在切换中。\n- 如仍失败，记录工单编号与导出参数后升级处理。\n\n## 示例\n```\n账单 → 导出 → 时间范围 2026-08-01 至 2026-08-31\n```"
    },
    {
      id: "KB-102", title: "Billing CSV columns and export format", category: "billing", visibility: "public", status: "published", index: "processing", updated: "昨天 17:40",
      body: "## Scope\nThe billing CSV includes invoice ID, period, amount, and currency.\n\n## Notes\n- Two columns (tax region and payment method) are not included in the current export.\n- Use the monthly export for reconciliation."
    },
    {
      id: "KB-103", title: "两步验证重置流程", category: "account", visibility: "public", status: "published", index: "available", updated: "10月30日",
      body: "## 身份核验\n先通过注册邮箱和最近一次登录时间确认客户身份，再发送重置链接。\n\n## 步骤\n- 不要在对话中索取验证码。\n- 重置链接 15 分钟内有效。"
    },
    {
      id: "KB-104", title: "Webhook 重复投递与幂等键", category: "webhook", visibility: "public", status: "published", index: "failed", updated: "10月29日",
      body: "## 现象\n同一事件可能被重复投递。\n\n## 建议\n- 使用事件 ID 作为幂等键。\n- 对重复事件返回 2xx，避免触发重试。"
    },
    {
      id: "KB-105", title: "升级 SLA 与内部审批", category: "process", visibility: "internal", status: "published", index: "na", updated: "10月28日",
      body: "## 内部说明\n高优先级工单超过 4 小时未响应时，需通知值班负责人。\n\n这份内容仅供客服团队使用，客户不可见。"
    },
    {
      id: "KB-106", title: "退款政策（草稿）", category: "draft-only", visibility: "public", status: "draft", index: "na", updated: "今天 08:55",
      body: "## 草稿\n退款审批规则尚未确认，请勿用于回复客户。"
    },
    {
      id: "KB-090", title: "旧版 CSV 导出指南", category: "billing", visibility: "public", status: "archived", index: "na", updated: "9月12日",
      body: "## 已归档\n该文章已被新版导出流程替代。"
    }
  ];

  function categoryName(id) {
    var found = CATEGORIES.filter(function (c) { return c.id === id; })[0];
    return found ? found.name : id;
  }

  function visLabel(v) { return v === "internal" ? T("Internal · 仅客服") : T("Public · 可引用"); }

  function statusBadge(status) {
    if (status === "draft") return '<span class="badge badge--open"><span class="dot"></span>' + T("草稿") + "</span>";
    if (status === "archived") return '<span class="badge badge--closed"><span class="dot"></span>' + T("已归档") + "</span>";
    return '<span class="badge badge--resolved"><span class="dot"></span>' + T("已发布") + "</span>";
  }

  function indexLabel(index) {
    var map = {
      available: ["可用于检索", "badge--resolved"],
      processing: ["索引中", "badge--progress"],
      pending: ["等待索引", "badge--waiting"],
      failed: ["索引失败", "badge--danger"],
      na: ["不适用（Internal）", "badge--neutral"]
    };
    var entry = map[index] || map.na;
    return '<span class="badge ' + entry[1] + '"><span class="dot"></span>' + T(entry[0]) + "</span>";
  }

  // ------------------------------------------------------------------
  // Knowledge list
  // ------------------------------------------------------------------
  function initList() {
    var PAGE_SIZE = 3;
    var state = { q: "", cat: "all", page: 1 };
    var listEl = document.getElementById("kb-list");
    var emptyEl = document.getElementById("kb-empty");
    var noMatchEl = document.getElementById("kb-nomatch");
    var errorEl = document.getElementById("kb-error");
    var loadingEl = document.getElementById("kb-loading");
    var pagerEl = document.getElementById("kb-pager");
    var countEl = document.getElementById("kb-count");
    var input = document.getElementById("kb-search");
    var chipsEl = document.getElementById("kb-cats");
    var adminOnly = document.querySelectorAll("[data-kb-admin]");

    adminOnly.forEach(function (el) { el.hidden = role !== "admin"; });
    document.querySelectorAll("[data-kb-role-tag]").forEach(function (el) {
      el.textContent = role === "admin" ? T("Admin · 可管理") : T("Agent · 只读阅读");
    });

    // Visible scope: Agents never see Draft/Archived; Admin sees all in the list.
    function scoped() {
      return ARTICLES.filter(function (a) {
        if (role === "agent" && a.status !== "published") return false;
        return true;
      });
    }

    function filtered() {
      var q = state.q.trim().toLowerCase();
      return scoped().filter(function (a) {
        if (state.cat !== "all" && a.category !== state.cat) return false;
        if (!q) return true;
        return (a.title + " " + a.body).toLowerCase().indexOf(q) !== -1;
      });
    }

    function renderChips() {
      var all = scoped();
      var chips = '<button class="chip" type="button" data-cat="all" aria-pressed="' + (state.cat === "all") + '">' + T("全部分类") + ' <span class="count">' + all.length + "</span></button>";
      CATEGORIES.forEach(function (c) {
        var n = all.filter(function (a) { return a.category === c.id; }).length;
        if (role === "agent" && n === 0) return;
        chips += '<button class="chip" type="button" data-cat="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' + esc(c.name) + ' <span class="count">' + n + "</span></button>";
      });
      chipsEl.innerHTML = chips;
    }

    function render() {
      renderChips();
      if (scenario === "loading") { loadingEl.hidden = false; listEl.hidden = true; pagerEl.hidden = true; emptyEl.hidden = true; noMatchEl.hidden = true; errorEl.hidden = true; return; }
      loadingEl.hidden = true;
      if (scenario === "error") { errorEl.hidden = false; listEl.hidden = true; pagerEl.hidden = true; emptyEl.hidden = true; noMatchEl.hidden = true; countEl.textContent = "—"; return; }
      errorEl.hidden = true;
      if (scenario === "empty") { emptyEl.hidden = false; listEl.hidden = true; pagerEl.hidden = true; noMatchEl.hidden = true; countEl.textContent = "0"; return; }

      var rows = filtered();
      countEl.textContent = String(rows.length);
      emptyEl.hidden = true;
      if (rows.length === 0) {
        noMatchEl.hidden = false; listEl.hidden = true; pagerEl.hidden = true;
        return;
      }
      noMatchEl.hidden = true;
      var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * PAGE_SIZE;
      var slice = rows.slice(start, start + PAGE_SIZE);

      listEl.innerHTML = slice.map(function (a) {
        var idx = role === "admin" && a.visibility === "public" && a.status === "published" ? '<span class="tag">' + T("索引") + "</span>" + indexLabel(a.index) : "";
        return '<a class="card kb-item" href="knowledge-article.html?id=' + a.id + (role === "agent" ? "" : "") + '">' +
          '<div><div class="kb-item__title">' + esc(a.title) + '</div>' +
          '<div class="kb-item__excerpt">' + esc(a.body.replace(/[#*`\-]/g, "").replace(/\s+/g, " ").slice(0, 70)) + "…</div>" +
          '<div class="kb-item__meta"><span class="tag tag--accent">' + esc(categoryName(a.category)) + "</span>" +
          '<span class="tag">' + visLabel(a.visibility) + "</span>" +
          (role === "admin" ? statusBadge(a.status) : "") + "</div></div>" +
          '<div class="kb-item__side"><span class="mono">' + esc(a.id) + "</span><span>" + esc(a.updated) + "</span>" + idx + "</div></a>";
      }).join("");
      listEl.hidden = false;

      pagerEl.hidden = pages <= 1;
      pagerEl.innerHTML = '<span class="muted">' + T("第 {p} / {n} 页", { p: state.page, n: pages }) + "</span>" +
        '<div class="od-row" style="gap:8px">' +
        '<button class="btn btn--secondary btn--sm" type="button" data-page-step="-1"' + (state.page <= 1 ? " disabled" : "") + ">" + ic("chevron-left") + T("上一页") + "</button>" +
        '<button class="btn btn--secondary btn--sm" type="button" data-page-step="1"' + (state.page >= pages ? " disabled" : "") + ">" + T("下一页") + ic("chevron-right") + "</button></div>";
    }

    chipsEl.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-cat]");
      if (!btn) return;
      state.cat = btn.getAttribute("data-cat");
      state.page = 1;
      render();
    });
    pagerEl.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-page-step]");
      if (!btn || btn.disabled) return;
      state.page += Number(btn.getAttribute("data-page-step"));
      render();
    });
    input.addEventListener("input", function () {
      state.q = input.value;
      state.page = 1;
      render();
    });
    document.getElementById("kb-clear").addEventListener("click", function () {
      input.value = ""; state.q = ""; state.cat = "all"; state.page = 1; render();
    });

    render();
  }

  // ------------------------------------------------------------------
  // Article reading
  // ------------------------------------------------------------------
  function initArticle() {
    var id = params.get("id") || "KB-101";
    var article = ARTICLES.filter(function (a) { return a.id === id; })[0] || ARTICLES[0];
    var body = document.getElementById("kb-body");
    if (role === "agent" && article.status !== "published") {
      document.getElementById("kb-article-card").hidden = true;
      document.getElementById("kb-restricted").hidden = false;
      return;
    }
    document.getElementById("kb-title").textContent = article.title;
    document.getElementById("kb-cat").textContent = categoryName(article.category);
    document.getElementById("kb-vis").innerHTML = visLabel(article.visibility);
    document.getElementById("kb-id").textContent = article.id;
    document.getElementById("kb-updated").textContent = article.updated;
    body.innerHTML = renderMarkdown(article.body);
    document.querySelectorAll("[data-kb-admin]").forEach(function (el) { el.hidden = role !== "admin"; });
    var indexNote = document.getElementById("kb-index-note");
    if (indexNote) indexNote.innerHTML = indexLabel(article.index);
    document.title = article.title + " · Support Desk Lite";
  }

  // ------------------------------------------------------------------
  // Editor
  // ------------------------------------------------------------------
  function initEditor() {
    if (role !== "admin") {
      document.getElementById("kb-editor-card").hidden = true;
      document.getElementById("kb-admin-only").hidden = false;
      return;
    }

    var fields = {
      title: document.getElementById("kb-f-title"),
      body: document.getElementById("kb-f-body"),
      category: document.getElementById("kb-f-category"),
      visibility: null
    };
    var saveBtn = document.getElementById("kb-save");
    var publishBtn = document.getElementById("kb-publish");
    var saveState = document.getElementById("kb-save-state");
    var publishHint = document.getElementById("kb-publish-hint");
    var alertEl = document.getElementById("kb-alert");
    var preview = document.getElementById("kb-preview");
    var indexEl = document.getElementById("kb-index-status");
    var tabs = document.querySelectorAll("[data-kb-tab]");

    // Saved baseline is what the Working Draft currently holds on the server.
    var baseline = {
      title: fields.title.value,
      body: fields.body.value,
      category: fields.category.value,
      visibility: visibilityValue()
    };
    var lastSaved = "09:41";
    var published = false;
    var indexTimer = null;

    function visibilityValue() {
      var checked = document.querySelector('input[name="kb-vis"]:checked');
      return checked ? checked.value : "public";
    }

    function current() {
      return {
        title: fields.title.value,
        body: fields.body.value,
        category: fields.category.value,
        visibility: visibilityValue()
      };
    }

    function isDirty() {
      var c = current();
      return c.title !== baseline.title || c.body !== baseline.body || c.category !== baseline.category || c.visibility !== baseline.visibility;
    }

    function showAlert(kind, html) {
      if (!html) { alertEl.hidden = true; alertEl.innerHTML = ""; return; }
      alertEl.hidden = false;
      alertEl.setAttribute("data-tone", kind === "warn" ? "warn" : kind === "info" ? "info" : "error");
      alertEl.innerHTML = html;
    }

    function refresh() {
      var dirty = isDirty();
      if (saveState && !saveState.dataset.locked) {
        if (dirty) {
          saveState.dataset.tone = "dirty";
          saveState.innerHTML = ic("circle-dot") + T("有未保存的修改");
        } else {
          saveState.dataset.tone = "saved";
          saveState.innerHTML = ic("check-circle") + T("已保存 {t}", { t: lastSaved });
        }
      }
      publishBtn.disabled = dirty;
      publishHint.hidden = !dirty;
      window.kbDirty = dirty;
    }

    function setSaveBusy(busy) {
      saveBtn.disabled = busy;
      saveState.dataset.locked = busy ? "1" : "";
      if (busy) {
        saveState.dataset.tone = "dirty";
        saveState.innerHTML = '<svg class="icon spin" aria-hidden="true"><use href="#i-loader"></use></svg>' + T("保存中…");
      }
    }

    function renderIndex(stage) {
      var map = {
        pending: ["clock", "badge--waiting", "已发布 · 等待索引"],
        processing: ["loader", "badge--progress", "已发布 · 索引中"],
        available: ["check-circle", "badge--resolved", "已发布 · 可用于检索"],
        failed: ["alert-triangle", "badge--danger", "已发布 · 索引失败"]
      };
      var m = map[stage];
      var retry = stage === "failed" ? ' <button class="btn btn--secondary btn--sm" type="button" id="kb-retry">' + ic("refresh") + T("重试索引") + "</button>" : "";
      indexEl.hidden = false;
      indexEl.innerHTML = '<span class="badge ' + m[1] + '">' + ic(m[0]) + T(m[2]) + "</span>" + retry +
        '<p class="hint" style="width:100%">' + T(stage === "failed"
          ? "文章已发布，但当前版本暂不可用于 AI 检索。仍可由授权员工正常阅读。"
          : "发布不等待索引完成。索引完成前，员工仍可阅读已发布内容。") + "</p>";
    }

    function runIndex() {
      if (role !== "admin") return;
      clearTimeout(indexTimer);
      if (visibilityValue() === "internal") {
        indexEl.hidden = false;
        indexEl.innerHTML = '<span class="badge badge--neutral"><span class="dot"></span>' + T("不适用（Internal）") + "</span>" +
          '<p class="hint" style="width:100%">' + T("Internal 内容不进入 Embedding 或 Public 回复检索。") + "</p>";
        return;
      }
      renderIndex("pending");
      indexTimer = setTimeout(function () {
        renderIndex("processing");
        indexTimer = setTimeout(function () {
          renderIndex(params.get("index") === "fail" ? "failed" : "available");
        }, 1500);
      }, 900);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var target = tab.getAttribute("data-kb-tab");
        tabs.forEach(function (t) { t.setAttribute("aria-selected", String(t === tab)); });
        document.getElementById("kb-pane-edit").hidden = target !== "edit";
        document.getElementById("kb-pane-preview").hidden = target !== "preview";
        if (target === "preview") {
          preview.innerHTML = renderMarkdown(fields.body.value) || '<p class="muted">' + T("暂无内容") + "</p>";
        }
      });
    });

    [fields.title, fields.body, fields.category].forEach(function (el) {
      el.addEventListener("input", function () { refresh(); showAlert(null, ""); });
      el.addEventListener("change", function () { refresh(); });
    });
    document.querySelectorAll('input[name="kb-vis"]').forEach(function (el) {
      el.addEventListener("change", refresh);
    });

    document.getElementById("kb-count").textContent = fields.body.value.length + " / 20000";
    fields.body.addEventListener("input", function () {
      document.getElementById("kb-count").textContent = fields.body.value.length + " / 20000";
    });

    saveBtn.addEventListener("click", function () {
      if (!isDirty() || saveBtn.disabled) return;
      setSaveBusy(true);
      showAlert(null, "");
      setTimeout(function () {
        setSaveBusy(false);
        if (scenario === "savefail") {
          showAlert("error", ic("alert-circle") + "<div><strong>" + T("保存失败，你的内容仍保留在编辑器中。") + "</strong><div>" + T("网络连接中断，请稍后重试。") + '</div><div class="kb-alert__actions"><button class="btn btn--secondary btn--sm" type="button" id="kb-retry-save">' + T("重新保存") + "</button></div></div>");
          saveState.dataset.tone = "error";
          saveState.innerHTML = ic("alert-circle") + T("保存失败");
          bindRetry();
          return;
        }
        if (scenario === "conflict") {
          showAlert("error", ic("alert-circle") + "<div><strong>" + T("保存冲突：这篇草稿已被其他管理员更新。") + "</strong><div>" + T("你未提交的内容已保留。请重新加载最新版本后再对照合并，再提交保存。") + '</div><div class="kb-alert__actions"><button class="btn btn--secondary btn--sm" type="button" id="kb-reload">' + T("重新加载最新版本") + "</button></div></div>");
          saveState.dataset.tone = "error";
          saveState.innerHTML = ic("alert-circle") + T("保存未完成");
          document.getElementById("kb-reload").addEventListener("click", function () {
            showAlert("info", ic("check-circle") + "<div>" + T("演示：已加载最新版本。此处仅示意，你的未提交内容仍保留在编辑器中。") + "</div>");
          });
          return;
        }
        baseline = current();
        lastSaved = "09:42";
        published = false;
        showAlert(null, "");
        refresh();
      }, 700);
    });

    function bindRetry() {
      var btn = document.getElementById("kb-retry-save");
      if (btn) btn.addEventListener("click", function () { saveBtn.click(); });
    }

    publishBtn.addEventListener("click", function () {
      if (publishBtn.disabled || isDirty()) return;
      publishBtn.disabled = true;
      publishBtn.innerHTML = '<svg class="icon spin" aria-hidden="true"><use href="#i-loader"></use></svg>' + T("发布中…");
      setTimeout(function () {
        publishBtn.innerHTML = ic("send") + T("发布已保存的草稿");
        if (scenario === "publishfail") {
          publishBtn.disabled = false;
          showAlert("error", ic("alert-circle") + "<div><strong>" + T("发布失败，已保存的草稿未受影响。") + "</strong><div>" + T("请稍后重试发布。") + "</div></div>");
          return;
        }
        published = true;
        showAlert("info", ic("check-circle") + "<div><strong>" + T("已发布。") + "</strong> " + T("员工现在可以阅读这一版本。") + "</div>");
        runIndex();
        publishBtn.disabled = false;
      }, 600);
    });

    indexEl.addEventListener("click", function (event) {
      if (event.target.closest("#kb-retry")) runIndex();
    });

    window.addEventListener("beforeunload", function (event) {
      if (window.kbDirty) { event.preventDefault(); event.returnValue = ""; }
    });

    // Demo: a conflict or publish failure may be triggered from the start, to preview states.
    if (scenario === "conflict" || scenario === "savefail") {
      fields.body.value = fields.body.value + "\n\n";
      refresh();
      showAlert("info", ic("circle-dot") + "<div>" + T("演示：这里将先输入一处修改，然后点击「保存草稿」触发对应状态。") + "</div>");
    }
    refresh();
    if (params.get("index") === "failed-now") renderIndex("failed");
  }

  // ------------------------------------------------------------------
  // Categories
  // ------------------------------------------------------------------
  function initCategories() {
    if (role !== "admin") {
      document.getElementById("kb-cat-card").hidden = true;
      document.getElementById("kb-admin-only").hidden = false;
      return;
    }
    var listEl = document.getElementById("kb-cat-list");
    var noteEl = document.getElementById("kb-cat-alert");

    function render() {
      listEl.innerHTML = CATEGORIES.map(function (c) {
        var refs = ARTICLES.filter(function (a) { return a.category === c.id; }).length;
        var canDelete = refs === 0;
        return '<div class="kb-cat-row" data-cat-id="' + c.id + '">' +
          '<div><div class="kb-cat-row__name">' + esc(c.name) + '</div>' +
          '<div class="kb-cat-row__count">' + T("引用 {n} 篇文章（含草稿与归档）", { n: refs }) + "</div></div>" +
          '<div class="kb-cat-row__actions">' +
          '<button class="btn btn--secondary btn--sm" type="button" data-rename="' + c.id + '">' + ic("tag") + T("重命名") + "</button>" +
          '<button class="btn btn--danger btn--sm" type="button" data-delete="' + c.id + '"' + (canDelete ? "" : " disabled") + ">" + ic("x") + T("删除") + "</button>" +
          "</div>" +
          (canDelete ? "" : '<p class="kb-cat-note" style="grid-column:1/-1;text-align:left">' + T("仍有文章引用该分类，需先在文章中更换分类后才能删除。") + "</p>") +
          "</div>";
      }).join("");
    }

    listEl.addEventListener("click", function (event) {
      var rename = event.target.closest("[data-rename]");
      var del = event.target.closest("[data-delete]");
      if (rename) {
        var cid = rename.getAttribute("data-rename");
        var row = listEl.querySelector('[data-cat-id="' + cid + '"]');
        var cat = CATEGORIES.filter(function (c) { return c.id === cid; })[0];
        if (row.querySelector(".kb-cat-edit")) return;
        var edit = document.createElement("div");
        edit.className = "kb-cat-edit";
        edit.innerHTML = '<label class="sr-only" for="rn-' + cid + '">' + T("新的分类名称") + '</label><input class="input" id="rn-' + cid + '" value="' + esc(cat.name) + '"><button class="btn btn--accent btn--sm" type="button" data-save-rename="' + cid + '">' + T("保存名称") + '</button><button class="btn btn--ghost btn--sm" type="button" data-cancel-rename>' + T("取消") + "</button>";
        row.appendChild(edit);
        edit.querySelector("input").focus();
      }
      if (event.target.closest("[data-cancel-rename]")) render();
      var save = event.target.closest("[data-save-rename]");
      if (save) {
        var sid = save.getAttribute("data-save-rename");
        var val = listEl.querySelector("#rn-" + sid).value.trim();
        if (!val) { noteEl.hidden = false; noteEl.innerHTML = ic("alert-circle") + T("分类名称不能为空。"); return; }
        CATEGORIES.forEach(function (c) { if (c.id === sid) c.name = val; });
        noteEl.hidden = false;
        noteEl.setAttribute("data-tone", "info");
        noteEl.innerHTML = ic("check-circle") + T("分类名称已更新。显示标签立即生效，不会改变文章归属或重新索引。");
        render();
      }
      if (del && !del.disabled) {
        var did = del.getAttribute("data-delete");
        CATEGORIES.splice(CATEGORIES.findIndex(function (c) { return c.id === did; }), 1);
        noteEl.hidden = false;
        noteEl.setAttribute("data-tone", "info");
        noteEl.innerHTML = ic("check-circle") + T("未被引用的分类已删除。");
        render();
      }
    });

    document.getElementById("kb-cat-add").addEventListener("click", function () {
      var input = document.getElementById("kb-cat-new");
      var val = input.value.trim();
      if (!val) {
        input.setAttribute("aria-invalid", "true");
        noteEl.hidden = false;
        noteEl.setAttribute("data-tone", "error");
        noteEl.innerHTML = ic("alert-circle") + T("请输入分类名称。");
        input.focus();
        return;
      }
      input.removeAttribute("aria-invalid");
      CATEGORIES.push({ id: "c-" + Date.now(), name: val, count: 0 });
      input.value = "";
      noteEl.hidden = false;
      noteEl.setAttribute("data-tone", "info");
      noteEl.innerHTML = ic("check-circle") + T("分类已创建，可在文章编辑器中选择。");
      render();
    });

    render();
  }

  // ------------------------------------------------------------------
  // Ticket AI panel: knowledge-backed reply states (demo switch only)
  // ------------------------------------------------------------------
  function initTicketReplyState() {
    var panel = document.querySelector("[data-kb-reply-panel]");
    if (!panel || !params.has("reply")) return; // default ticket view stays unchanged
    var aiPanel = document.getElementById("ai-panel");
    if (aiPanel) aiPanel.hidden = true;
    panel.hidden = false;
    var reply = params.get("reply") || "ready";
    panel.querySelectorAll("[data-kb-reply]").forEach(function (block) {
      block.hidden = block.getAttribute("data-kb-reply") !== reply;
    });
    var statusEl = document.getElementById("kb-reply-status-label");
    if (statusEl) {
      var labels = { ready: "回复已就绪", processing: "正在生成回复", insufficient: "知识不足", failed: "回复生成失败" };
      statusEl.textContent = T(labels[reply] || labels.ready);
    }
  }

  var page = document.body.getAttribute("data-page");
  function boot() {
    if (page === "kb-list") initList();
    if (page === "kb-article") initArticle();
    if (page === "kb-editor") initEditor();
    if (page === "kb-categories") initCategories();
    if (page === "desk-detail") initTicketReplyState();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
