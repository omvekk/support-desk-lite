(function () {
  "use strict";

  var I = window.SDICON;

  function navItem(opts) {
    var active = opts.active;
    return (
      '<a href="' + opts.href + '" class="flex h-9 items-center gap-[9px] rounded-[7px] px-[9px] text-[13.5px] font-medium no-underline transition-colors ' +
      (active
        ? "bg-[var(--sidebar-active)] text-white"
        : "text-[var(--sidebar-link)]") +
      '"' + (active ? ' aria-current="page"' : "") + ">" +
      I(opts.icon, "text-[16px] text-[var(--sidebar-icon)]") +
      "<span>" + opts.label + "</span>" +
      (opts.count ? '<span class="ml-auto rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[11px] leading-none text-[var(--sidebar-link)]">' + opts.count + "</span>" : "") +
      "</a>"
    );
  }

  function deskSidebar(user, role) {
    var admin = role === "admin";
    var demoMode = document.body.dataset.mode === "demo";
    try {
      if (sessionStorage.getItem("odk-demo-mode") === "1") demoMode = true;
    } catch (error) {
      /* storage may be unavailable */
    }
    var sessionRole = "";
    try {
      var session = JSON.parse(localStorage.getItem("odk-session") || "null");
      if (session && (session.role === "admin" || session.role === "agent")) sessionRole = session.role;
    } catch (error) {
      sessionRole = "";
    }
    var canManage = admin && !demoMode && sessionRole !== "agent";
    var page = document.body.dataset.page || "";
    var onKb = page.indexOf("kb-") === 0;
    var onAi = page.indexOf("ai-") === 0;
    return (
      '<div class="flex min-h-0 flex-1 flex-col overflow-y-auto thin-scroll">' +
        '<a href="desk-tickets.html" class="flex w-fit items-center gap-[9px] px-2 pb-0 pt-0.5 text-[var(--sidebar-brand-ink)] no-underline" aria-label="Support Desk Lite 工作台">' +
          '<span class="grid size-7 flex-none place-items-center rounded-[7px] bg-[var(--accent)] text-[14px] font-bold text-white">S</span>' +
          '<span class="text-[14.5px] font-semibold leading-[1.2] tracking-[-0.01em]">Support Desk Lite<small class="mt-px block text-[10.5px] font-medium uppercase tracking-[0.1em] text-[var(--sidebar-muted)]">客服工作台</small></span>' +
        "</a>" +
        '<div class="mx-0.5 mb-3.5 mt-[18px] flex items-center gap-2 rounded-[8px] border border-[var(--sidebar-line)] bg-[var(--sidebar-2)] px-[9px] py-2 text-[12px] text-[var(--sidebar-ink)]">' +
          I("building", "flex-none text-[var(--sidebar-muted)] text-[15px]") +
          '<span class="overflow-hidden text-ellipsis whitespace-nowrap">Northwind 支持中心</span>' +
          '<span class="ml-auto size-1.5 flex-none rounded-full bg-[var(--sidebar-online)]" title="演示数据"></span>' +
        "</div>" +
        '<nav class="grid gap-0.5" aria-label="工作台导航">' +
          '<p class="mx-0 mb-1.5 mt-2 px-[9px] text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--sidebar-muted)]">工作台</p>' +
          navItem({ href: "desk-overview.html", icon: "chart", label: "概览", active: page === "overview" }) +
          navItem({ href: "desk-tickets.html", icon: "ticket", label: "工单", active: page === "tickets" || page === "ticket" }) +
          (canManage
            ? navItem({ href: "agent-management.html", icon: "users", label: "客服管理", active: page === "agents" })
            : "") +
          '<div class="mt-0.5" data-kb-nav>' +
            '<button type="button" data-kb-toggle aria-expanded="' + (onKb ? "true" : "false") + '" aria-controls="desk-knowledge-subnav" class="flex h-9 w-full items-center gap-[9px] rounded-[7px] px-[9px] text-[13.5px] font-medium text-[var(--sidebar-link)] transition-colors">' +
              I("book", "text-[16px] text-[var(--sidebar-icon)]") +
              '<span class="flex min-w-0 items-center">知识库</span>' +
              I("chevron-down", "ml-auto text-[14px] text-[var(--sidebar-link)] transition-transform duration-150" + (onKb ? " rotate-180" : "")) +
            "</button>" +
            '<div id="desk-knowledge-subnav" class="mb-1 ml-[25px] mt-0.5 grid gap-0.5 border-l border-white/10 pl-2.5" role="group" aria-label="知识库导航"' + (onKb ? "" : " hidden") + ">" +
              '<a href="knowledge-list.html" class="flex h-[30px] items-center rounded-[7px] py-0 pr-[9px] pl-2.5 text-[13px] no-underline transition-colors ' +
                (page === "kb-list" || page === "kb-article" || page === "kb-editor" ? "bg-[var(--sidebar-active)] text-white" : "text-[var(--sidebar-link)]") +
              '"' + (page === "kb-list" || page === "kb-article" || page === "kb-editor" ? ' aria-current="page"' : "") + '>文章</a>' +
              (admin
                ? '<a href="knowledge-categories.html" class="flex h-[30px] items-center rounded-[7px] py-0 pr-[9px] pl-2.5 text-[13px] no-underline transition-colors ' +
                  (page === "kb-categories" ? "bg-[var(--sidebar-active)] text-white" : "text-[var(--sidebar-link)]") +
                  '"' + (page === "kb-categories" ? ' aria-current="page"' : "") + '>分类管理</a>'
                : "") +
            "</div>" +
          "</div>" +
          (admin
            ? '<div class="mt-0.5" data-ai-nav>' +
                '<button type="button" data-ai-toggle aria-expanded="' + (onAi ? "true" : "false") + '" aria-controls="desk-ai-subnav" class="flex h-9 w-full items-center gap-[9px] rounded-[7px] px-[9px] text-[13.5px] font-medium text-[var(--sidebar-link)] transition-colors">' +
                  I("sparkles", "text-[16px] text-[var(--sidebar-icon)]") +
                  '<span class="flex min-w-0 items-center">AI 助手</span>' +
                  I("chevron-down", "ml-auto text-[14px] text-[var(--sidebar-link)] transition-transform duration-150" + (onAi ? " rotate-180" : "")) +
                "</button>" +
                '<div id="desk-ai-subnav" class="mb-1 ml-[25px] mt-0.5 grid gap-0.5 border-l border-white/10 pl-2.5" role="group" aria-label="AI 助手导航"' + (onAi ? "" : " hidden") + ">" +
                  '<a href="ai-analysis-settings.html" class="flex h-[30px] items-center rounded-[7px] py-0 pr-[9px] pl-2.5 text-[13px] no-underline transition-colors ' +
                    (page === "ai-analysis" ? "bg-[var(--sidebar-active)] text-white" : "text-[var(--sidebar-link)]") +
                  '"' + (page === "ai-analysis" ? ' aria-current="page"' : "") + '>AI 分析</a>' +
                  '<a href="vector-processing-settings.html" class="flex h-[30px] items-center rounded-[7px] py-0 pr-[9px] pl-2.5 text-[13px] no-underline transition-colors ' +
                    (page === "ai-vector" ? "bg-[var(--sidebar-active)] text-white" : "text-[var(--sidebar-link)]") +
                  '"' + (page === "ai-vector" ? ' aria-current="page"' : "") + '>向量数据处理</a>' +
                "</div>" +
              "</div>"
            : "") +
        "</nav>" +
      "</div>" +
      '<div class="mx-1 mb-3 mt-2.5 rounded-[8px] border border-[var(--sidebar-line)] p-2.5 text-[11.5px] leading-[1.5] text-[var(--sidebar-muted)]">' +
        '<strong class="mb-0.5 block font-semibold text-[var(--sidebar-link-strong)]">虚构演示数据</strong>' +
        "工单与客户信息仅用于演示，均为虚构内容。" +
      "</div>" +
      '<div class="flex items-center gap-[9px] border-t border-[var(--sidebar-line)] p-2">' +
        '<span class="grid size-[30px] flex-none place-items-center rounded-full bg-[var(--sidebar-avatar)] text-[12px] font-semibold text-[var(--sidebar-avatar-ink)]">' + user.initial + "</span>" +
        '<span class="grid min-w-0 flex-1 gap-0.5"><span class="overflow-hidden text-ellipsis whitespace-nowrap text-[12.5px] font-semibold text-[var(--sidebar-name)]">' + user.name + "</span>" +
        '<span class="overflow-hidden text-ellipsis whitespace-nowrap text-[11.5px] text-[var(--sidebar-muted)]">' + user.roleLabel + "</span></span>" +
        '<a href="login.html" class="grid size-8 place-items-center rounded-[7px] text-[var(--sidebar-muted)] transition-colors hover:bg-[var(--sidebar-logout-hover)] hover:text-white" aria-label="退出登录">' + I("log-out", "text-[15px]") + "</a>" +
      "</div>"
    );
  }

  function deskTopbar(role) {
    var crumb = document.body.dataset.crumb || "";
    var parent = document.body.dataset.crumbParent || "";
    var href = document.body.dataset.crumbParentHref || "#";
    var trail = document.body.dataset.crumbTrail || "";
    var roleTag = document.body.dataset.roleTag || (role === "admin" ? "管理员 · 显示所有已授权工单" : "客服 · 仅显示分配给你的工单");
    var sep = '<span class="text-[var(--line-strong)]">/</span>';
    var ancestors = trail
      ? trail.split(";;").filter(Boolean).map(function (part) {
          var fields = part.split("|");
          if (!fields[1]) return '<span class="text-[var(--muted)]">' + fields[0] + "</span>";
          return '<a href="' + fields[1] + '" class="text-[var(--muted)] no-underline transition-colors hover:text-[var(--ink)]">' + fields[0] + "</a>";
        })
      : parent
        ? ['<a href="' + href + '" class="text-[var(--muted)] no-underline transition-colors hover:text-[var(--ink)]">' + parent + "</a>"]
        : [];
    var crumbMarkup = ancestors.length
      ? ancestors.join(sep) + sep + '<span class="min-w-0 max-w-[48ch] overflow-hidden text-ellipsis whitespace-nowrap text-[13px] font-medium text-[var(--ink-2)]">' + crumb + "</span>"
      : '<span class="flex-none whitespace-nowrap text-[13px] font-medium text-[var(--ink-2)]">' + crumb + "</span>";
    return (
      '<button type="button" data-sidebar-toggle class="hidden size-8 place-items-center rounded-[7px] text-[var(--muted)] hover:bg-[var(--surface-3)] max-[1024px]:grid" aria-controls="app-sidebar" aria-expanded="false" aria-label="打开导航">' + I("menu", "text-[19px]") + "</button>" +
      '<nav class="flex min-w-0 items-center gap-2" aria-label="面包屑">' + crumbMarkup + "</nav>" +
      '<span class="flex-1"></span>' +
      '<span class="inline-flex min-h-7 items-center gap-[5px] whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-2 text-[11.5px] text-[var(--muted)]">' + I("shield", "text-[13px] text-[var(--accent-ink)]") + "<span>" + roleTag + "</span></span>" +
      '<div class="inline-flex h-7 items-center gap-0.5 rounded-[7px] border border-[var(--line)] bg-[var(--surface)] p-0.5" data-lang-switch role="group" aria-label="切换语言 / Language">' +
        '<button type="button" data-lang-option="zh" aria-pressed="true" title="中文" class="grid h-6 min-w-7 place-items-center rounded-[5px] px-1.5 text-[11.5px] font-semibold text-[var(--muted)] transition-colors aria-pressed:bg-[var(--surface-3)] aria-pressed:text-[var(--ink)]">中</button>' +
        '<button type="button" data-lang-option="en" aria-pressed="false" title="English" class="grid h-6 min-w-7 place-items-center rounded-[5px] px-1.5 text-[11.5px] font-semibold text-[var(--muted)] transition-colors aria-pressed:bg-[var(--surface-3)] aria-pressed:text-[var(--ink)]">EN</button>' +
      "</div>"
    );
  }

  function langSwitch() {
    return '<div class="inline-flex h-7 items-center gap-0.5 rounded-[7px] border border-[var(--line)] bg-[var(--surface)] p-0.5" data-lang-switch role="group" aria-label="切换语言 / Language">' +
      '<button type="button" data-lang-option="zh" aria-pressed="true" title="中文" class="grid h-6 min-w-7 place-items-center rounded-[5px] px-1.5 text-[11.5px] font-semibold text-[var(--muted)] transition-colors aria-pressed:bg-[var(--surface-3)] aria-pressed:text-[var(--ink)]">中</button>' +
      '<button type="button" data-lang-option="en" aria-pressed="false" title="English" class="grid h-6 min-w-7 place-items-center rounded-[5px] px-1.5 text-[11.5px] font-semibold text-[var(--muted)] transition-colors aria-pressed:bg-[var(--surface-3)] aria-pressed:text-[var(--ink)]">EN</button>' +
      "</div>";
  }

  function portalTopbar(user) {
    return (
      '<div class="mx-auto flex min-h-[62px] w-full max-w-[1080px] items-center gap-5 px-6 max-[820px]:gap-3 max-[820px]:px-4">' +
        '<a href="portal-tickets.html" class="flex w-fit items-center gap-[9px] text-[var(--ink)] no-underline" aria-label="Support Desk Lite 客户门户">' +
          '<span class="grid size-7 flex-none place-items-center rounded-[7px] bg-[var(--ink)] text-[14px] font-bold text-white">S</span>' +
          '<span class="text-[14.5px] font-semibold leading-[1.2] tracking-[-0.01em]">Support Desk Lite<small class="mt-px block text-[10.5px] font-medium uppercase tracking-[0.1em] text-[var(--muted)]">客户门户</small></span>' +
        "</a>" +
        '<nav class="ml-[10px] flex items-center gap-[2px] max-[820px]:hidden" aria-label="客户门户导航">' +
          '<a href="portal-tickets.html" class="inline-flex h-8 items-center rounded-[6px] bg-[var(--surface-2)] px-[10px] text-[13.5px] font-medium text-[var(--ink)] no-underline" aria-current="page">我的工单</a>' +
        "</nav>" +
        '<span class="flex-1"></span>' +
        '<div class="flex items-center gap-2">' +
          '<span class="grid size-[30px] flex-none place-items-center rounded-full bg-[var(--role-customer-soft)] text-[12px] font-semibold text-[var(--role-customer-chip-ink)]">' + user.initial + "</span>" +
          '<span class="max-w-[180px] overflow-hidden text-ellipsis whitespace-nowrap text-[13px] text-[var(--ink)] max-[820px]:hidden">' + user.name + "</span>" +
          '<a href="login.html" class="grid size-8 place-items-center rounded-[7px] text-[var(--muted)] transition-colors hover:bg-[var(--surface-3)]" aria-label="退出登录">' + I("log-out", "text-[16px]") + "</a>" +
        "</div>" +
        langSwitch() +
      "</div>"
    );
  }

  function init() {
    var shell = document.body.getAttribute("data-shell") || "desk";
    if (shell === "none") return;
    var role = document.body.getAttribute("data-role") || "admin";
    var roleLabel = document.body.dataset.roleLabel || "";
    var user =
      shell === "portal"
        ? { name: "林知夏", initial: "林", roleLabel: roleLabel || "客户 · Northwind" }
        : role === "agent"
          ? { name: "陈牧", initial: "陈", roleLabel: roleLabel || "Agent · 我的工单" }
          : { name: "苏芮", initial: "苏", roleLabel: roleLabel || "Admin · 完整模式" };

    var aside = document.getElementById("app-sidebar");
    var bar = document.getElementById("app-topbar");

    if (shell === "portal") {
      if (aside) aside.remove();
      if (bar) bar.innerHTML = portalTopbar(user);
      return;
    }

    if (aside) aside.innerHTML = deskSidebar(user, role);
    if (bar) bar.innerHTML = deskTopbar(role);

    if (aside) {
      var overlay = document.createElement("div");
      overlay.setAttribute("data-sidebar-overlay", "");
      overlay.className = "fixed inset-0 z-[35] hidden bg-[var(--drawer-scrim)]";
      overlay.addEventListener("click", closeSidebar);
      document.body.appendChild(overlay);
    }

    document.querySelectorAll("[data-sidebar-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        var open = aside && aside.classList.contains("max-[1024px]:translate-x-0");
        if (open) closeSidebar();
        else openSidebar();
        button.setAttribute("aria-expanded", String(!open));
      });
    });

    function openSidebar() {
      if (!aside) return;
      aside.classList.remove("max-[1024px]:-translate-x-[102%]");
      aside.classList.add("max-[1024px]:translate-x-0");
      var ov = document.querySelector("[data-sidebar-overlay]");
      if (ov) ov.hidden = false;
    }

    function closeSidebar() {
      if (!aside) return;
      aside.classList.remove("max-[1024px]:translate-x-0");
      aside.classList.add("max-[1024px]:-translate-x-[102%]");
      var ov = document.querySelector("[data-sidebar-overlay]");
      if (ov) ov.hidden = true;
      var button = document.querySelector("[data-sidebar-toggle]");
      if (button) button.setAttribute("aria-expanded", "false");
    }

    function bindSubnav(toggleSelector, panelId) {
      var toggle = document.querySelector(toggleSelector);
      if (!toggle) return;
      toggle.addEventListener("click", function () {
        var panel = document.getElementById(panelId);
        var open = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!open));
        if (panel) panel.hidden = open;
        var icons = toggle.querySelectorAll(".icon");
        var chevron = icons[icons.length - 1];
        if (chevron) chevron.classList.toggle("rotate-180", !open);
      });
    }

    bindSubnav("[data-kb-toggle]", "desk-knowledge-subnav");
    bindSubnav("[data-ai-toggle]", "desk-ai-subnav");

    document.querySelectorAll("#app-sidebar a[href]").forEach(function (link) {
      link.addEventListener("click", function () {
        if (window.matchMedia("(max-width: 1024px)").matches) closeSidebar();
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
