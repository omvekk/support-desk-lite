(function () {
  "use strict";

  function T(text, vars) {
    if (window.ODI18N && window.ODI18N.t) return window.ODI18N.t(text, vars);
    return text;
  }

  var STATUS_LABELS = {
    open: "待处理",
    progress: "进行中",
    waiting: "待客户回复",
    resolved: "已解决",
    closed: "已关闭"
  };

  function statusLabel(value) {
    return T(STATUS_LABELS[value] || value);
  }

  var ICONS = {
    ticket: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5Z"/><path d="M13 6v2M13 11v2M13 16v2"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 14 3.5-3.5 3 3L19 8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.4-3.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    "chevron-right": '<path d="m9 5 7 7-7 7"/>',
    "chevron-left": '<path d="m15 5-7 7 7 7"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "arrow-right": '<path d="M4 12h16M14 6l6 6-6 6"/>',
    "arrow-left": '<path d="M20 12H4M10 18l-6-6 6-6"/>',
    "arrow-up-right": '<path d="M7 17 17 7M8 7h9v9"/>',
    sparkles: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6.3 6.3 2.4 2.4M15.3 15.3l2.4 2.4M17.7 6.3l-2.4 2.4M8.7 15.3l-2.4 2.4"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.6 2.6L16 9.2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    "alert-triangle": '<path d="M10.3 4.3 2.6 18a2 2 0 0 0 1.8 3h15.2a2 2 0 0 0 1.8-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    "alert-circle": '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 20a6 6 0 0 0-3-5.2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    "more-horizontal": '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    send: '<path d="m21 3-7 7M21 3l-7 18-4-8-8-4Z"/>',
    inbox: '<path d="M3 12h4l2 3h6l2-3h4"/><path d="M5 5h14l2 12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    "external-link": '<path d="M14 4h6v6M20 4l-8 8"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
    "eye-off": '<path d="m3 3 18 18"/><path d="M10.6 6.1A10.8 10.8 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.1 3.7M6.3 6.4C3.7 8.3 2 12 2 12s3.5 6 10 6a10.7 10.7 0 0 0 4-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.5 3.1 7.6 7.5 9 4.4-1.4 7.5-4.5 7.5-9V6Z"/><path d="m9 12 2 2 4-4"/>',
    zap: '<path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12Z"/>',
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    tag: '<path d="M3 11V4h7l10 10-7 7Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    building: '<path d="M4 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17"/><path d="M15 9h4a1 1 0 0 1 1 1v11M8 7h3M8 11h3M8 15h3M2 21h20"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
    "message-square": '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2Z"/><path d="M4 17h16"/>',
    "life-buoy": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="m5.6 5.6 3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
    "help-circle": '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5M12 17h.01"/>',
    loader: '<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
    "corner-down-right": '<path d="M4 4v7a3 3 0 0 0 3 3h13"/><path d="m15 9 5 5-5 5"/>',
    "panel-left": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    "circle-dot": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>'
  };

  function injectSprite() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
    var defs = "";
    Object.keys(ICONS).forEach(function (name) {
      defs += '<symbol id="i-' + name + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + "</symbol>";
    });
    svg.innerHTML = defs;
    document.body.insertBefore(svg, document.body.firstChild);
  }

  function icon(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function toast(message, kind) {
    var region = document.getElementById("toast-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "toast-region";
      region.className = "toast-region";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    var el = document.createElement("div");
    el.className = "toast" + (kind ? " toast--" + kind : "");
    el.setAttribute("role", "status");
    el.innerHTML = icon(kind === "error" ? "alert-circle" : kind === "warn" ? "alert-triangle" : "check-circle");
    var text = document.createElement("span");
    text.textContent = message;
    el.appendChild(text);
    region.appendChild(el);
    window.setTimeout(function () {
      el.classList.add("is-leaving");
      window.setTimeout(function () { el.remove(); }, 160);
    }, 3600);
  }

  var readonly = false;

  function initReadOnly() {
    if (!readonly) return;
    document.body.classList.add("is-readonly");
    document.querySelectorAll("[data-readonly-banner]").forEach(function (el) { el.hidden = false; });
    document.querySelectorAll("[data-composer]").forEach(function (el) { el.hidden = true; });
    document.querySelectorAll("[data-readonly-note]").forEach(function (el) { el.hidden = false; });
    document.querySelectorAll("[data-write]").forEach(function (el) {
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") {
        el.disabled = true;
      } else {
        el.setAttribute("aria-disabled", "true");
        el.classList.add("requires-write");
      }
    });
    document.addEventListener("click", function (event) {
      var target = event.target.closest("[data-write]");
      if (!target) return;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return;
      event.preventDefault();
      event.stopPropagation();
      toast(T("公开只读演示：业务写入已被禁用。"), "warn");
    }, true);
    function readonlyHref(href) {
      if (!href || href.charAt(0) === "#" || /^https?:/i.test(href) || !/\.html(\?|$)/.test(href)) return null;
      try {
        var url = new URL(href, location.href);
        if (url.searchParams.get("mode")) return null;
        url.searchParams.set("mode", "readonly");
        return url.pathname.split("/").pop() + url.search + url.hash;
      } catch (error) {
        return null;
      }
    }
    document.querySelectorAll("a[href]").forEach(function (link) {
      var next = readonlyHref(link.getAttribute("href"));
      if (next) link.setAttribute("href", next);
    });
    document.querySelectorAll("[data-href]").forEach(function (row) {
      var next = readonlyHref(row.getAttribute("data-href"));
      if (next) row.setAttribute("data-href", next);
    });
  }

  function initSidebar() {
    var sidebar = document.querySelector("[data-sidebar]");
    if (!sidebar) return;
    var toggle = document.querySelector("[data-sidebar-toggle]");
    var scrim = null;

    function open() {
      sidebar.classList.add("is-open");
      if (toggle) toggle.setAttribute("aria-expanded", "true");
      scrim = document.createElement("div");
      scrim.className = "sidebar-scrim";
      scrim.setAttribute("data-sidebar-scrim", "");
      document.body.appendChild(scrim);
      scrim.addEventListener("click", close);
      var first = sidebar.querySelector("a, button");
      if (first) first.focus({ preventScroll: true });
    }

    function close() {
      sidebar.classList.remove("is-open");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      if (scrim) { scrim.remove(); scrim = null; }
      if (toggle) toggle.focus({ preventScroll: true });
    }

    if (toggle) {
      toggle.addEventListener("click", function () {
        if (sidebar.classList.contains("is-open")) close(); else open();
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && sidebar.classList.contains("is-open")) close();
    });
  }

  function initCopy() {
    document.querySelectorAll("[data-copy-link]").forEach(function (button) {
      button.addEventListener("click", function () {
        var url = location.href;
        var done = function () { toast(T("工单链接已复制到剪贴板。")); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(done, function () { toast(T("无法访问剪贴板，请手动复制地址栏链接。"), "warn"); });
        } else {
          toast(T("无法访问剪贴板，请手动复制地址栏链接。"), "warn");
        }
      });
    });
  }

  function initRowLinks() {
    document.querySelectorAll("[data-href]").forEach(function (row) {
      row.addEventListener("click", function (event) {
        if (event.target.closest("a, button, input, select, textarea")) return;
        location.href = row.getAttribute("data-href");
      });
    });
  }

  function deskRole() {
    var params = new URLSearchParams(location.search);
    var agent = params.get("role") === "agent";
    var key = params.get("agent") === "xu" ? "xu" : "chen";
    return {
      agent: agent,
      key: key,
      name: key === "xu" ? "许知远" : "陈牧",
      initial: key === "xu" ? "许" : "陈",
      count: key === "xu" ? 5 : 4
    };
  }

  function paintDeskUser(roleInfo) {
    if (!roleInfo.agent) return;
    var avatar = document.querySelector("[data-user-avatar]");
    var name = document.querySelector("[data-user-name]");
    var role = document.querySelector("[data-user-role]");
    var navCount = document.querySelector("[data-nav-count]");
    if (avatar) avatar.textContent = roleInfo.initial;
    if (name) name.textContent = roleInfo.name;
    if (role) role.textContent = T("Agent · 我的工单");
    if (navCount) navCount.textContent = String(roleInfo.count);
  }

  function initDeskList() {
    var rows = Array.prototype.slice.call(document.querySelectorAll("[data-ticket-row]"));
    if (!rows.length) return;
    var chips = Array.prototype.slice.call(document.querySelectorAll("[data-status-filter]"));
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-view]"));
    var search = document.getElementById("ticket-search");
    var empty = document.getElementById("list-empty");
    var table = document.getElementById("tickets-table");
    var tableWrap = table ? table.closest(".table-wrap") : null;
    var count = document.getElementById("visible-count");
    var roleInfo = deskRole();
    var state = { status: "all", view: roleInfo.agent ? roleInfo.key : "all", query: "" };

    if (roleInfo.agent) {
      paintDeskUser(roleInfo);
      document.querySelectorAll("[data-admin-only]").forEach(function (el) { el.hidden = true; });
      document.querySelectorAll("[data-agent-only]").forEach(function (el) { el.hidden = false; });
      var roleTag = document.querySelector("[data-role-tag]");
      if (roleTag) roleTag.textContent = T("Agent · 我的工单");
      var listSub = document.querySelector("[data-list-sub]");
      if (listSub) listSub.textContent = T("仅显示分配给你的 {n} 张工单 · 最近更新优先", { n: roleInfo.count });
      if (window.ODI18N) {
        ODI18N.onChange(function () {
          paintDeskUser(roleInfo);
          if (roleTag) roleTag.textContent = T("Agent · 我的工单");
          if (listSub) listSub.textContent = T("仅显示分配给你的 {n} 张工单 · 最近更新优先", { n: roleInfo.count });
        });
      }
      chips.forEach(function (chip) {
        var statusKey = chip.getAttribute("data-status-filter");
        var total = rows.filter(function (row) {
          return row.getAttribute("data-assignee") === roleInfo.key &&
            (statusKey === "all" || row.getAttribute("data-status") === statusKey);
        }).length;
        var counter = chip.querySelector(".count");
        if (counter) counter.textContent = String(total);
      });
      var roleQuery = "?role=agent&agent=" + roleInfo.key + (readonly ? "&mode=readonly" : "");
      rows.forEach(function (row) {
        if (row.getAttribute("data-assignee") !== roleInfo.key) return;
        row.setAttribute("data-href", "desk-ticket-detail.html" + roleQuery);
        row.querySelectorAll('a[href^="desk-ticket-detail"]').forEach(function (link) {
          link.setAttribute("href", "desk-ticket-detail.html" + roleQuery);
        });
      });
      document.querySelectorAll('a[href^="desk-tickets.html"]').forEach(function (link) {
        link.setAttribute("href", "desk-tickets.html" + roleQuery);
      });
    }

    function apply() {
      var visible = 0;
      rows.forEach(function (row) {
        var statusOK = state.status === "all" || row.getAttribute("data-status") === state.status;
        var assignee = row.getAttribute("data-assignee") || "none";
        var viewOK = state.view === "all" || state.view === assignee;
        var haystack = (row.getAttribute("data-search") || "").toLowerCase();
        var queryOK = !state.query || haystack.indexOf(state.query) !== -1;
        var show = statusOK && viewOK && queryOK;
        row.hidden = !show;
        if (show) visible += 1;
      });
      if (empty) empty.hidden = visible !== 0;
      if (tableWrap) tableWrap.hidden = visible === 0;
      if (count) count.textContent = String(visible);
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.status = chip.getAttribute("data-status-filter");
        chips.forEach(function (other) { other.setAttribute("aria-pressed", String(other === chip)); });
        apply();
      });
    });

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        state.view = tab.getAttribute("data-view");
        tabs.forEach(function (other) { other.setAttribute("aria-pressed", String(other === tab)); });
        apply();
      });
    });

    if (search) {
      search.addEventListener("input", function () {
        state.query = search.value.trim().toLowerCase();
        apply();
      });
    }

    var clear = document.getElementById("clear-filters");
    if (clear) {
      clear.addEventListener("click", function () {
        state = { status: "all", view: roleInfo.agent ? roleInfo.key : "all", query: "" };
        if (search) search.value = "";
        chips.forEach(function (chip) { chip.setAttribute("aria-pressed", String(chip.getAttribute("data-status-filter") === "all")); });
        tabs.forEach(function (tab) { tab.setAttribute("aria-pressed", String(tab.getAttribute("data-view") === (roleInfo.agent ? roleInfo.key : "all"))); });
        apply();
        if (search) search.focus();
      });
    }

    apply();
  }

  function initPortalList() {
    var list = document.getElementById("portal-list");
    var stored = null;
    try { stored = sessionStorage.getItem("odk-new-ticket"); } catch (error) { stored = null; }
    if (stored && list) {
      try {
        var created = JSON.parse(stored);
        if (created && created.subject && !document.querySelector('[data-ticket-id="' + created.number + '"]')) {
          var row = document.createElement("a");
          row.className = "portal-ticket";
          row.setAttribute("href", "portal-ticket-detail.html?new=1" + (readonly ? "&mode=readonly" : ""));
          row.setAttribute("data-portal-row", "");
          row.setAttribute("data-status", "open");
          row.setAttribute("data-ticket-id", created.number);
          row.innerHTML = '<div><div class="portal-ticket__top" data-i18n-skip><span class="portal-ticket__id"></span><span class="portal-ticket__subject"></span></div><div class="portal-ticket__meta"><span>' + T("刚刚提交，等待客服处理") + '</span><span class="dot" aria-hidden="true">·</span><span>' + T("更新于 刚刚") + '</span></div></div><div class="portal-ticket__right"><span class="badge badge--open"><span class="dot"></span>' + statusLabel("open") + '</span><span class="portal-ticket__time">' + T("刚刚") + '</span><svg class="icon portal-ticket__chev" aria-hidden="true"><use href="#i-chevron-right"></use></svg></div>';
          row.querySelector(".portal-ticket__id").textContent = created.number;
          row.querySelector(".portal-ticket__subject").textContent = created.subject;
          list.insertBefore(row, list.firstChild);
          if (window.ODI18N) {
            ODI18N.onChange(function () {
              var metaSpans = row.querySelectorAll(".portal-ticket__meta > span:not(.dot)");
              if (metaSpans[0]) metaSpans[0].textContent = T("刚刚提交，等待客服处理");
              if (metaSpans[1]) metaSpans[1].textContent = T("更新于 刚刚");
              var timeEl = row.querySelector(".portal-ticket__time");
              if (timeEl) timeEl.textContent = T("刚刚");
              var badge = row.querySelector(".badge");
              if (badge) badge.innerHTML = '<span class="dot"></span>' + statusLabel("open");
            });
          }
        }
      } catch (error) { /* keep the seeded list */ }
    }

    var rows = Array.prototype.slice.call(document.querySelectorAll("[data-portal-row]"));
    if (!rows.length) return;
    var chips = Array.prototype.slice.call(document.querySelectorAll("[data-portal-filter]"));
    var empty = document.getElementById("portal-empty");
    var count = document.getElementById("portal-count");

    chips.forEach(function (chip) {
      var statusKey = chip.getAttribute("data-portal-filter");
      var total = rows.filter(function (row) {
        return statusKey === "all" || row.getAttribute("data-status") === statusKey;
      }).length;
      var counter = chip.querySelector(".count");
      if (counter) counter.textContent = String(total);
    });

    function apply(status) {
      var visible = 0;
      rows.forEach(function (row) {
        var show = status === "all" || row.getAttribute("data-status") === status;
        row.hidden = !show;
        if (show) visible += 1;
      });
      chips.forEach(function (other) {
        other.setAttribute("aria-pressed", String(other.getAttribute("data-portal-filter") === status));
      });
      if (empty) empty.hidden = visible !== 0;
      if (list) list.hidden = visible === 0;
      if (count) count.textContent = String(rows.length);
      var waitingCount = document.getElementById("portal-waiting");
      if (waitingCount) {
        waitingCount.textContent = String(rows.filter(function (row) {
          return row.getAttribute("data-status") === "waiting";
        }).length);
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        apply(chip.getAttribute("data-portal-filter"));
      });
    });

    var clear = document.getElementById("portal-clear");
    if (clear) {
      clear.addEventListener("click", function () { apply("all"); });
    }

    apply("all");
  }

  function initLogin() {
    var form = document.getElementById("login-form");
    if (!form) return;
    var accounts = [
      { role: "customer", name: "林知夏", email: "lin.zhixia@northwind.example", initials: "林", redirect: "portal-tickets.html", label: "Customer" },
      { role: "agent", name: "陈牧", email: "chen.mu@supportdesk.example", initials: "陈", redirect: "desk-tickets.html?role=agent&agent=chen", label: "Agent" },
      { role: "agent", name: "许知远", email: "xu.zhiyuan@supportdesk.example", initials: "许", redirect: "desk-tickets.html?role=agent&agent=xu", label: "Agent" },
      { role: "admin", name: "苏芮", email: "su.rui@supportdesk.example", initials: "苏", redirect: "desk-tickets.html", label: "Admin" }
    ];
    var email = document.getElementById("email");
    var password = document.getElementById("password");
    var submit = document.getElementById("login-submit");
    var error = document.getElementById("login-error");
    var errorText = document.getElementById("login-error-text");
    var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-demo-account]"));
    var selected = accounts[3];
    var errorKey = "";

    function showError(key) {
      errorKey = key;
      if (errorText) errorText.textContent = T(key);
      if (error) error.hidden = false;
    }

    function select(account, button) {
      selected = account;
      email.value = account.email;
      password.value = "support-demo";
      email.classList.remove("is-invalid");
      password.classList.remove("is-invalid");
      if (error) error.hidden = true;
      buttons.forEach(function (other) { other.setAttribute("aria-pressed", String(other === button)); });
      email.focus({ preventScroll: true });
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        var emailValue = button.getAttribute("data-email");
        var account = accounts.filter(function (item) { return item.email === emailValue; })[0];
        if (account) select(account, button);
      });
    });

    var initialButton = buttons.filter(function (button) {
      return button.getAttribute("data-email") === selected.email;
    })[0];
    if (initialButton) {
      email.value = selected.email;
      password.value = "support-demo";
      initialButton.setAttribute("aria-pressed", "true");
    }

    var toggle = document.getElementById("password-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var showing = password.type === "text";
        password.type = showing ? "password" : "text";
        toggle.setAttribute("aria-label", T(showing ? "显示密码" : "隐藏密码"));
        toggle.innerHTML = "<svg class=\"icon\" aria-hidden=\"true\"><use href=\"#i-" + (showing ? "eye" : "eye-off") + "\"></use></svg>";
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var account = accounts.filter(function (item) { return item.email === email.value.trim().toLowerCase(); })[0];
      if (!email.value.trim() || !password.value) {
        showError("请输入邮箱和密码。");
        if (!email.value.trim()) email.classList.add("is-invalid");
        if (!password.value) password.classList.add("is-invalid");
        email.focus();
        return;
      }
      if (!account) {
        showError("演示环境仅支持下方预置账号，请选择一个演示身份。");
        email.classList.add("is-invalid");
        email.focus();
        return;
      }
      if (error) error.hidden = true;
      submit.disabled = true;
      submit.innerHTML = "<svg class=\"icon spin\" aria-hidden=\"true\"><use href=\"#i-loader\"></use></svg>" + T("正在登录…");
      window.setTimeout(function () {
        var target = account.redirect;
        if (readonly) target += (target.indexOf("?") === -1 ? "?" : "&") + "mode=readonly";
        location.href = target;
      }, 700);
    });

    if (window.ODI18N) {
      ODI18N.onChange(function () {
        if (error && !error.hidden && errorKey) {
          if (errorText) errorText.textContent = T(errorKey);
        }
        var toggle = document.getElementById("password-toggle");
        if (toggle) toggle.setAttribute("aria-label", T(password.type === "text" ? "显示密码" : "隐藏密码"));
        if (submit.disabled) {
          submit.innerHTML = "<svg class=\"icon spin\" aria-hidden=\"true\"><use href=\"#i-loader\"></use></svg>" + T("正在登录…");
        }
      });
    }
  }

  function initNewTicket() {
    var form = document.getElementById("new-ticket-form");
    if (!form) return;
    var subject = document.getElementById("subject");
    var description = document.getElementById("description");
    var subjectError = document.getElementById("subject-error");
    var descriptionError = document.getElementById("description-error");
    var summary = document.getElementById("form-summary");
    var submit = document.getElementById("create-submit");
    var card = document.getElementById("create-card");
    var success = document.getElementById("create-success");
    var numberEl = document.getElementById("created-number");
    var subjectCount = document.getElementById("subject-count");
    var descriptionCount = document.getElementById("description-count");

    function setError(field, box, message) {
      if (message) {
        box.textContent = T(message);
        box.hidden = false;
        field.classList.add("is-invalid");
        field.setAttribute("aria-invalid", "true");
      } else {
        box.hidden = true;
        field.classList.remove("is-invalid");
        field.removeAttribute("aria-invalid");
      }
    }

    function validateSubject() {
      var value = subject.value.trim();
      if (!value) return "请填写问题标题。";
      if (value.length < 4) return "标题至少需要 4 个字符，便于客服快速定位问题。";
      return "";
    }

    function validateDescription() {
      var value = description.value.trim();
      if (!value) return "请描述你遇到的问题。";
      if (value.length < 10) return "描述至少需要 10 个字符，请补充出现问题的步骤或提示。";
      return "";
    }

    subject.addEventListener("blur", function () { setError(subject, subjectError, validateSubject()); });
    description.addEventListener("blur", function () { setError(description, descriptionError, validateDescription()); });
    subject.addEventListener("input", function () {
      if (subjectCount) subjectCount.textContent = subject.value.length + " / 120";
      if (!subjectError.hidden) setError(subject, subjectError, validateSubject());
    });
    description.addEventListener("input", function () {
      if (descriptionCount) descriptionCount.textContent = description.value.length + " / 2000";
      if (!descriptionError.hidden) setError(description, descriptionError, validateDescription());
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var subjectMessage = validateSubject();
      var descriptionMessage = validateDescription();
      setError(subject, subjectError, subjectMessage);
      setError(description, descriptionError, descriptionMessage);
      if (subjectMessage || descriptionMessage) {
        if (summary) {
          summary.hidden = false;
          summary.querySelector("[data-summary-text]").textContent = T("还有 {n} 项需要检查。", { n: (subjectMessage ? 1 : 0) + (descriptionMessage ? 1 : 0) });
        }
        (subjectMessage ? subject : description).focus();
        return;
      }
      if (summary) summary.hidden = true;
      submit.disabled = true;
      submit.innerHTML = "<svg class=\"icon spin\" aria-hidden=\"true\"><use href=\"#i-loader\"></use></svg>" + T("正在创建…");
      window.setTimeout(function () {
        var created = {
          number: "SD-1088",
          subject: subject.value.trim(),
          description: description.value.trim(),
          time: new Date().toISOString()
        };
        try { sessionStorage.setItem("odk-new-ticket", JSON.stringify(created)); } catch (error) { /* local fallback only */ }
        if (numberEl) numberEl.textContent = created.number;
        var createGrid = document.getElementById("create-grid");
        if (createGrid) createGrid.hidden = true;
        if (card) card.hidden = true;
        if (success) {
          success.hidden = false;
          success.querySelector("[data-success-subject]").textContent = created.subject;
          success.querySelector("[data-success-link]").setAttribute("href", "portal-ticket-detail.html?new=1" + (readonly ? "&mode=readonly" : ""));
        }
        success.scrollIntoView({ behavior: "smooth", block: "center" });
        toast(T("工单已创建，正在等待客服处理。"));
      }, 850);
    });

    if (window.ODI18N) {
      ODI18N.onChange(function () {
        if (!subjectError.hidden) setError(subject, subjectError, validateSubject());
        if (!descriptionError.hidden) setError(description, descriptionError, validateDescription());
        if (!summary.hidden) {
          var count = (subjectError.hidden ? 0 : 1) + (descriptionError.hidden ? 0 : 1);
          summary.querySelector("[data-summary-text]").textContent = T("还有 {n} 项需要检查。", { n: count });
        }
        if (submit.disabled) {
          submit.innerHTML = "<svg class=\"icon spin\" aria-hidden=\"true\"><use href=\"#i-loader\"></use></svg>" + T("正在创建…");
        }
      });
    }
  }

  function initPortalDetail() {
    var page = document.querySelector("[data-portal-detail]");
    if (!page) return;
    var params = new URLSearchParams(location.search);
    var statusBadge = document.getElementById("portal-status");
    var subjectEl = document.getElementById("portal-subject");
    var ticketIdEl = document.getElementById("portal-ticket-id");
    var categoryEl = document.getElementById("portal-category");
    var replyForm = document.getElementById("portal-reply-form");
    var closedNote = document.getElementById("portal-closed-note");
    var resolvedNotice = document.getElementById("portal-resolved-notice");
    var confirmButton = document.getElementById("confirm-resolve");
    var dialog = document.getElementById("resolve-dialog");
    var timeline = document.getElementById("portal-timeline");
    var status = "resolved";
    var stateLine = "客服已将问题标记为已解决，等待你确认";
    var currentTicket = null;

    var TICKETS = {
      "SD-1042": {
        subject: "导出报表时提示 504 超时", category: "技术故障", assignee: "陈牧",
        created: "11月1日 09:24", updated: "12 分钟前", status: "progress",
        items: [
          { type: "customer", name: "林知夏", time: "11月1日 09:24", text: "你好，我们在导出 10 月账单报表时遇到问题：点击导出后等待大约 30 秒，页面提示 504 Gateway Timeout。行数少的时候可以成功，超过 5000 行就会失败。浏览器是 Chrome 129，账号 finance@northwind.example。" },
          { type: "event", text: "工单已创建，自动分配给陈牧", time: "09:24" },
          { type: "agent", name: "陈牧", time: "11月1日 10:02", text: "你好，已复现该问题。当前大数据量导出走的是同步通道，30 秒会触发网关超时。我们已经切换到异步导出的方案，预计今天下午上线。临时方案：把时间范围拆成两个月分别导出，文件可以正常生成。" },
          { type: "customer", name: "林知夏", time: "今天 11:40", text: "临时方案已经生效，谢谢。不过导出的 CSV 少了最后两列（税额和总计），这个能一起看一下吗？" }
        ]
      },
      "SD-1036": {
        subject: "账单金额与套餐不符", category: "账单与支付", assignee: "陈牧",
        created: "10月30日 09:12", updated: "10月30日 10:30", status: "waiting",
        items: [
          { type: "customer", name: "林知夏", time: "10月30日 09:12", text: "你好，9 月和 10 月账单都比我们购买的 20 席位套餐多了 3 个席位的费用。9 月我们以为是临时调整，但 10 月仍然出现。能帮忙确认这 3 个席位是从哪里来的吗？" },
          { type: "event", text: "工单已创建，自动分配给陈牧", time: "09:12" },
          { type: "agent", name: "陈牧", time: "10月30日 10:30", text: "你好，我查到 10 月账单包含 3 个按量计费席位，开通时间是 9 月 28 日，操作账号为 admin@northwind.example。请确认这 3 个席位是否由你们团队开通？如果是误操作，我可以协助关闭并从下个账期调整。" }
        ]
      },
      "SD-1031": {
        subject: "发票下载链接失效", category: "账单与支付", assignee: "陈牧",
        created: "10月29日 14:08", updated: "10月29日 15:05", status: "resolved",
        items: [
          { type: "customer", name: "林知夏", time: "10月29日 14:08", text: "你好，10 月账单的发票下载链接打不开了，页面提示链接已过期。我需要在今天下班前把发票交给财务，麻烦帮忙重新发一份，谢谢。" },
          { type: "event", text: "陈牧将状态更新为进行中", time: "14:20" },
          { type: "agent", name: "陈牧", time: "10月29日 14:31", text: "你好，链接有效期是 7 天，10 月发票的链接确实已经过期。我已经重新生成了一份，并在你的账单页「发票」中同步更新。请确认现在可以下载。" },
          { type: "customer", name: "林知夏", time: "10月29日 15:02", text: "可以下载了，谢谢！" },
          { type: "event", text: "陈牧将状态更新为已解决", time: "15:05" }
        ]
      },
      "SD-1028": {
        subject: "想为团队增加只读成员", category: "功能使用", assignee: "许知远",
        created: "10月27日 16:21", updated: "10月27日 16:21", status: "open",
        items: [
          { type: "customer", name: "林知夏", time: "10月27日 16:21", text: "你好，我想给财务同事开通只读权限，让她可以查看账单和发票，但不能修改任何配置。现在的成员管理里似乎只有管理员和普通成员两个角色，是否支持只读角色？" },
          { type: "event", text: "工单已创建，自动分配给许知远", time: "16:21" }
        ]
      },
      "SD-1024": {
        subject: "CSV 文件中文编码异常", category: "技术故障", assignee: "陈牧",
        created: "10月22日 11:04", updated: "10月24日 09:20", status: "closed",
        items: [
          { type: "customer", name: "林知夏", time: "10月22日 11:04", text: "导出的 CSV 在 Excel 里打开时中文全部是乱码，用 Numbers 打开正常。文件编码是 UTF-8 吗？" },
          { type: "event", text: "工单已创建，自动分配给陈牧", time: "11:04" },
          { type: "agent", name: "陈牧", time: "10月22日 11:36", text: "你好，已确认导出文件目前是带 BOM 的 UTF-8。部分 Excel 版本对无 BOM 文件识别不佳，我们会在下次更新中固定写入 BOM。你可以先用「数据 → 从文本/CSV」导入并手动选择 UTF-8。" },
          { type: "customer", name: "林知夏", time: "10月24日 09:12", text: "按这个方法可以正常显示了，谢谢。" },
          { type: "event", text: "客户确认解决，工单关闭", time: "10月24日 09:20" }
        ]
      },
      "SD-1019": {
        subject: "修改工作区名称", category: "账户与登录", assignee: "许知远",
        created: "10月18日 10:02", updated: "10月18日 10:40", status: "closed",
        items: [
          { type: "customer", name: "林知夏", time: "10月18日 10:02", text: "你好，我们的工作区现在还叫「Northwind 测试」，能否改成「Northwind 财务」？" },
          { type: "event", text: "工单已创建，自动分配给许知远", time: "10:02" },
          { type: "agent", name: "许知远", time: "10月18日 10:22", text: "你好，已为你更新工作区名称，刷新页面即可看到。如果还需要调整成员可见范围，可以继续回复我。" },
          { type: "customer", name: "林知夏", time: "10月18日 10:36", text: "看到了，谢谢！" },
          { type: "event", text: "客户确认解决，工单关闭", time: "10:40" }
        ]
      }
    };

    function renderItems(items) {
      if (!timeline) return;
      timeline.innerHTML = "";
      items.forEach(function (item) {
        var li = document.createElement("li");
        if (item.type === "event") {
          li.className = "event";
          li.innerHTML = icon("refresh") + "<span></span><span class=\"mono\"></span>";
          li.querySelector("span").textContent = T(item.text);
          li.querySelector(".mono").textContent = T(item.time || "");
          timeline.appendChild(li);
          return;
        }
        var agent = item.type === "agent";
        li.className = "msg " + (agent ? "msg--agent" : "msg--customer");
        li.innerHTML = '<span class="avatar ' + (agent ? "avatar--agent" : "avatar--customer") + '" aria-hidden="true">' + (item.name || "林").charAt(0) + '</span>' +
          '<div class="msg__body"><div class="msg__meta"><span class="msg__name"></span><span class="msg__role">' + (agent ? "Agent" : "Customer") + '</span><span class="msg__time"></span></div><p class="msg__text"></p></div>';
        li.querySelector(".msg__name").textContent = item.name;
        li.querySelector(".msg__time").textContent = T(item.time);
        li.querySelector(".msg__text").textContent = item.text;
        timeline.appendChild(li);
      });
    }

    function refreshTicket() {
      if (!currentTicket) return;
      if (subjectEl) subjectEl.textContent = currentTicket.subject;
      if (ticketIdEl) ticketIdEl.textContent = currentTicket.id || "";
      if (categoryEl) categoryEl.textContent = T(currentTicket.category);
      var createdEl = document.querySelector("[data-portal-created]");
      if (createdEl) createdEl.textContent = T("创建于 {date}", { date: currentTicket.created });
      setSide("data-side-id", currentTicket.id || "");
      setSide("data-side-category", T(currentTicket.category));
      setSide("data-side-created", T(currentTicket.created));
      setSide("data-side-updated", T(currentTicket.updated));
      var sideAssignee = document.querySelector("[data-side-assignee]");
      if (sideAssignee) {
        var assigneeName = currentTicket.assignee || T("未分配");
        sideAssignee.innerHTML = '<span style="display:flex;align-items:center;gap:6px"><span class="avatar avatar--agent" style="width:21px;height:21px;font-size:9px">' + assigneeName.charAt(0) + "</span>" + assigneeName + "</span>";
      }
      renderItems(currentTicket.items || []);
    }

    function applyTicket(ticket) {
      if (!ticket) return;
      currentTicket = ticket;
      status = ticket.status;
      stateLine = ({ open: "已提交，等待客服处理", progress: "客服正在处理", waiting: "客服在等待你的回复", resolved: "客服已将问题标记为已解决，等待你确认", closed: "工单已关闭，只读" }[status] || "");
      refreshTicket();
    }

    function setSide(name, value) {
      var el = document.querySelector("[" + name + "]");
      if (el && value) el.textContent = value;
    }

    function paint() {
      if (!statusBadge) return;
      statusBadge.className = "badge badge--" + status;
      statusBadge.innerHTML = '<span class="dot"></span>' + statusLabel(status);
      var closed = status === "closed";
      if (confirmButton) confirmButton.hidden = status !== "resolved" || readonly;
      if (replyForm) replyForm.hidden = closed || readonly;
      if (closedNote) closedNote.hidden = !closed || readonly;
      if (resolvedNotice) resolvedNotice.hidden = status !== "resolved" || readonly;
      var replyArea = document.getElementById("portal-reply");
      if (replyArea) {
        replyArea.placeholder = T(status === "resolved" || status === "waiting"
          ? "还有问题？回复客服，工单会重新进入处理中。"
          : "回复客服，补充信息或继续沟通。");
      }
      var sideStatus = document.querySelector("[data-side-status]");
      if (sideStatus) {
        sideStatus.innerHTML = '<span class="badge badge--' + status + '" style="height:21px;font-size:10.5px"><span class="dot"></span>' + statusLabel(status) + "</span>";
      }
      var line = document.getElementById("portal-state-line");
      if (line) line.textContent = T(stateLine);
    }

    var ticketKey = params.get("ticket");
    if (!ticketKey && params.get("state") === "closed") ticketKey = "SD-1024";
    if (ticketKey && TICKETS[ticketKey]) {
      var item = TICKETS[ticketKey];
      item.id = ticketKey;
      applyTicket(item);
    }
    if (params.get("new") === "1") {
      var raw = null;
      try { raw = sessionStorage.getItem("odk-new-ticket"); } catch (error) { raw = null; }
      if (raw) {
        try {
          var created = JSON.parse(raw);
          if (created && created.subject) {
            applyTicket({
              id: created.number || "SD-1088",
              subject: created.subject,
              category: "其他",
              assignee: "陈牧",
              created: "刚刚",
              updated: "刚刚",
              status: "open",
              items: [
                { type: "customer", name: "林知夏", time: "刚刚", text: created.description || "（未填写问题描述）" },
                { type: "event", text: "工单已创建，自动分配给陈牧", time: "刚刚" }
              ]
            });
          }
        } catch (error) { /* keep the seeded ticket */ }
      }
    }
    if (params.get("state") === "closed") {
      if (status !== "closed") {
        if (currentTicket) {
          currentTicket.items = (currentTicket.items || []).concat([{ type: "event", text: "客户确认解决，工单关闭", time: "刚刚" }]);
          renderItems(currentTicket.items);
        } else if (timeline) {
          var stateCloseEvent = document.createElement("li");
          stateCloseEvent.className = "event";
          stateCloseEvent.innerHTML = icon("check-circle") + '<span>' + T("客户确认解决，工单关闭") + '</span><span class="mono">' + T("刚刚") + '</span>';
          timeline.appendChild(stateCloseEvent);
        }
      }
      status = "closed";
      stateLine = "工单已关闭，只读";
    }
    if (status === "resolved") stateLine = "客服已将问题标记为已解决，等待你确认";
    if (status === "closed") stateLine = "工单已关闭，只读";
    document.title = T("工单 {id} · Support Desk Lite", { id: ticketIdEl ? ticketIdEl.textContent : "SD-1031" });

    if (dialog) {
      dialog.querySelectorAll("[data-close-dialog]").forEach(function (button) {
        button.addEventListener("click", function () { dialog.close(); });
      });
    }

    if (confirmButton && dialog) {
      confirmButton.addEventListener("click", function () {
        dialog.showModal();
        var focusTarget = dialog.querySelector("[data-confirm-close]");
        if (focusTarget) focusTarget.focus();
      });
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
      var finalConfirm = dialog.querySelector("[data-confirm-close]");
      if (finalConfirm) {
        finalConfirm.addEventListener("click", function () {
          dialog.close();
          status = "closed";
          stateLine = "你已确认解决，工单已关闭";
          if (currentTicket) {
            currentTicket.items = (currentTicket.items || []).concat([{ type: "event", text: "你已确认解决，工单关闭", time: "刚刚" }]);
            renderItems(currentTicket.items);
          } else if (timeline) {
            var closeEvent = document.createElement("li");
            closeEvent.className = "event";
            closeEvent.innerHTML = icon("check-circle") + '<span>' + T("你已确认解决，工单关闭") + '</span><span class="mono">' + T("刚刚") + '</span>';
            timeline.appendChild(closeEvent);
          }
          paint();
          var updated = document.querySelector("[data-side-updated]");
          if (updated) updated.textContent = T("刚刚");
          toast(T("工单已关闭。感谢你的确认。"));
        });
      }
    }

    if (replyForm) {
      var textarea = document.getElementById("portal-reply");
      var error = document.getElementById("portal-reply-error");
      var replyCount = document.getElementById("portal-reply-count");
      if (textarea) {
        textarea.addEventListener("input", function () {
          if (replyCount) replyCount.textContent = textarea.value.length + " / 4000";
          if (!error.hidden) { error.hidden = true; textarea.classList.remove("is-invalid"); }
        });
      }
      replyForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (textarea.value.trim().length < 2) {
          error.hidden = false;
          textarea.classList.add("is-invalid");
          textarea.focus();
          return;
        }
        error.hidden = true;
        textarea.classList.remove("is-invalid");
        var replyText = textarea.value.trim();
        var previous = status;
        if (status === "resolved" || status === "waiting") {
          status = "progress";
          stateLine = "你的回复已发送，客服重新开始处理";
        }
        if (currentTicket) {
          var added = [{ type: "customer", name: "林知夏", time: "刚刚", text: replyText }];
          if (previous === "resolved" || previous === "waiting") {
            added.push({ type: "event", text: "工单重新进入进行中", time: "刚刚" });
          }
          currentTicket.items = (currentTicket.items || []).concat(added);
          renderItems(currentTicket.items);
        } else if (timeline) {
          var li = document.createElement("li");
          li.className = "msg msg--customer";
          li.innerHTML = '<span class="avatar avatar--customer">林</span><div class="msg__body"><div class="msg__meta"><span class="msg__name">林知夏</span><span class="msg__role">Customer</span><span class="msg__time">' + T("刚刚") + '</span></div><p class="msg__text"></p></div>';
          li.querySelector(".msg__text").textContent = replyText;
          timeline.appendChild(li);
          if (previous === "resolved" || previous === "waiting") {
            var eventLi = document.createElement("li");
            eventLi.className = "event";
            eventLi.innerHTML = icon("refresh") + '<span>' + T("工单重新进入进行中") + '</span><span class="mono">' + T("刚刚") + '</span>';
            timeline.appendChild(eventLi);
          }
        }
        paint();
        textarea.value = "";
        if (replyCount) replyCount.textContent = "0 / 4000";
        var updated = document.querySelector("[data-side-updated]");
        if (updated) updated.textContent = T("刚刚");
        toast(T(previous !== status ? "回复已发送，工单重新进入处理中。" : "回复已发送给客服。"));
        var lastItem = timeline ? timeline.lastElementChild : null;
        if (lastItem) lastItem.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }

    if (window.ODI18N) {
      ODI18N.onChange(function () {
        if (currentTicket) refreshTicket();
        paint();
        document.title = T("工单 {id} · Support Desk Lite", { id: ticketIdEl ? ticketIdEl.textContent : "SD-1031" });
      });
    }
    paint();
  }

  function initDeskDetail() {
    var page = document.querySelector("[data-desk-detail]");
    if (!page) return;
    var params = new URLSearchParams(location.search);
    var roleInfo = deskRole();
    var closedMode = params.get("state") === "closed";
    var staff = roleInfo.agent
      ? { name: roleInfo.name, initial: roleInfo.initial, role: "Agent" }
      : { name: "苏芮", initial: "苏", role: "Admin" };
    if (roleInfo.agent) {
      paintDeskUser(roleInfo);
      document.querySelectorAll("[data-admin-only]").forEach(function (el) { el.hidden = true; });
      document.querySelectorAll("[data-agent-only]").forEach(function (el) { el.hidden = false; });
      var detailRoleTag = document.querySelector("[data-role-tag]");
      if (detailRoleTag) detailRoleTag.textContent = T("Agent · 我的工单");
      var listHref = "desk-tickets.html?role=agent&agent=" + roleInfo.key + (readonly ? "&mode=readonly" : "");
      document.querySelectorAll('a[href^="desk-tickets.html"]').forEach(function (link) {
        link.setAttribute("href", listHref);
      });
    }
    var status = "progress";
    var statusBadge = document.getElementById("ticket-status");
    var statusSelect = document.getElementById("status-select");
    var composer = document.getElementById("composer");
    var textarea = document.getElementById("reply-text");
    var counter = document.getElementById("reply-count");
    var error = document.getElementById("composer-error");
    var sendButton = document.getElementById("send-reply");
    var menu = document.getElementById("send-menu");
    var menuToggle = document.getElementById("send-menu-toggle");
    var mode = "public";
    var noteCount = 1;
    var publicCount = 3;
    var aiPhase = "completed";
    var aiSuggestions = { category: "technical", priority: "High" };
    var fieldConfirmed = {};
    ["category", "priority"].forEach(function (field) {
      var stateEl = document.querySelector('[data-field-state="' + field + '"]');
      fieldConfirmed[field] = !!stateEl && stateEl.getAttribute("data-confirmed") === "true";
    });

    function updateTimelineMeta() {
      var meta = document.getElementById("timeline-meta");
      if (meta) meta.textContent = T("{n} 条消息 · 含 {m} 条内部备注", { n: publicCount + noteCount, m: noteCount });
    }

    function statusOptionsFor(value) {
      if (value === "open") return ["open", "progress", "waiting", "resolved"];
      if (value === "waiting") return ["waiting", "progress", "resolved"];
      if (value === "resolved") return ["resolved", "progress"];
      if (value === "closed") return ["closed"];
      return ["progress", "waiting", "resolved"];
    }

    function renderStatusOptions(value) {
      if (!statusSelect) return;
      statusSelect.innerHTML = "";
      statusOptionsFor(value).forEach(function (option) {
        var el = document.createElement("option");
        el.value = option;
        el.textContent = statusLabel(option);
        statusSelect.appendChild(el);
      });
      statusSelect.value = value;
    }

    function paintStatus(value) {
      status = value;
      if (statusBadge) {
        statusBadge.className = "badge badge--" + value;
        statusBadge.innerHTML = '<span class="dot"></span>' + statusLabel(value);
      }
      renderStatusOptions(value);
    }

    function eventRow(text, time) {
      var list = document.getElementById("timeline-list");
      if (!list) return;
      var item = document.createElement("li");
      item.className = "event";
      item.innerHTML = icon("refresh") + '<span></span><span class="mono"></span>';
      item.querySelector("span").textContent = text;
      item.querySelector(".mono").textContent = time || T("刚刚");
      list.appendChild(item);
      item.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function addReply(text) {
      var list = document.getElementById("timeline-list");
      var item = document.createElement("li");
      item.className = "msg msg--agent msg--staff";
      item.innerHTML = '<span class="avatar avatar--agent">' + staff.initial + '</span><div class="msg__body"><div class="msg__meta"><span class="msg__name">' + staff.name + '</span><span class="msg__role">' + staff.role + '</span><span class="msg__time">' + T("刚刚") + '</span></div><p class="msg__text" data-i18n-skip></p></div>';
      item.querySelector(".msg__text").textContent = text;
      list.appendChild(item);
      publicCount += 1;
      updateTimelineMeta();
      item.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function addNote(text) {
      var list = document.getElementById("timeline-list");
      var item = document.createElement("li");
      item.className = "note";
      item.innerHTML = '<div class="note__head">' + icon("lock") + T("内部备注 · 仅客服可见") + '<span class="time">' + staff.name + ' · ' + T("刚刚") + '</span></div><p class="note__text" data-i18n-skip></p>';
      item.querySelector(".note__text").textContent = text;
      list.appendChild(item);
      noteCount += 1;
      updateTimelineMeta();
      item.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function setMode(next) {
      mode = next;
      var publicTab = document.getElementById("tab-public");
      var noteTab = document.getElementById("tab-note");
      if (publicTab) publicTab.setAttribute("aria-selected", String(mode === "public"));
      if (noteTab) noteTab.setAttribute("aria-selected", String(mode === "note"));
      if (composer) composer.classList.toggle("is-note", mode === "note");
      if (textarea) {
        textarea.placeholder = T(mode === "public" ? "回复客户。发送后将通过公开回复对客户可见。" : "记录给同事的内部信息，客户永远不可见。");
      }
      var hint = document.getElementById("composer-hint");
      if (hint) {
        hint.innerHTML = icon(mode === "public" ? "message-square" : "lock") + T(mode === "public" ? "客户与客服均可见" : "仅客服可见，不会发送给客户");
      }
      var split = document.getElementById("send-split");
      if (split) split.classList.toggle("is-single", mode !== "public");
      if (menuToggle) {
        menuToggle.hidden = mode !== "public";
        menuToggle.setAttribute("aria-expanded", "false");
      }
      if (sendButton) {
        sendButton.innerHTML = icon(mode === "public" ? "send" : "corner-down-right") + T(mode === "public" ? "发送回复" : "添加备注");
      }
      if (error) {
        error.innerHTML = icon("alert-circle") + T(mode === "public"
          ? "请先输入回复内容。进入待客户回复或已解决也需要一条公开回复。"
          : "请先输入备注内容。");
      }
      if (menu) menu.hidden = true;
    }

    function resetComposer() {
      textarea.value = "";
      if (counter) counter.textContent = "0 / 4000";
      textarea.classList.remove("is-invalid");
      if (error) error.hidden = true;
    }

    function send(intent) {
      var value = textarea.value.trim();
      if (!value) {
        if (error) error.hidden = false;
        textarea.classList.add("is-invalid");
        textarea.focus();
        return;
      }
      if (error) error.hidden = true;
      sendButton.disabled = true;
      var original = sendButton.innerHTML;
      sendButton.innerHTML = '<svg class="icon spin" aria-hidden="true"><use href="#i-loader"></use></svg>' + T(mode === "public" ? "发送中…" : "添加中…");
      window.setTimeout(function () {
        sendButton.disabled = false;
        sendButton.innerHTML = original;
        if (mode === "note") {
          addNote(value);
          resetComposer();
          toast(T("内部备注已添加，客户不可见。"));
          return;
        }
        addReply(value);
        resetComposer();
        var previousStatus = status;
        if (intent === "wait") {
          paintStatus("waiting");
          eventRow(T("状态由 {from} 更新为 {to}", { from: statusLabel(previousStatus), to: statusLabel("waiting") }));
          toast(T("回复已发送，工单进入待客户回复。"));
        } else if (intent === "resolve") {
          paintStatus("resolved");
          eventRow(T("状态由 {from} 更新为 {to}", { from: statusLabel(previousStatus), to: statusLabel("resolved") }));
          toast(T("回复已发送，工单标记为已解决。"));
        } else {
          toast(T("公开回复已发送给客户。"));
        }
      }, 480);
    }

    if (sendButton) sendButton.addEventListener("click", function () { send("none"); });
    if (menuToggle) {
      menuToggle.addEventListener("click", function () {
        var hidden = menu.hidden;
        menu.hidden = !hidden;
        menuToggle.setAttribute("aria-expanded", String(hidden));
        if (!hidden) {
          var first = menu.querySelector("button");
          if (first) first.focus();
        }
      });
    }
    if (menu) {
      menu.querySelectorAll("[data-send-intent]").forEach(function (button) {
        button.addEventListener("click", function () {
          menu.hidden = true;
          menuToggle.setAttribute("aria-expanded", "false");
          send(button.getAttribute("data-send-intent"));
        });
      });
    }
    document.addEventListener("click", function (event) {
      if (menu && !menu.hidden && !event.target.closest("#send-split")) {
        menu.hidden = true;
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu && !menu.hidden) {
        menu.hidden = true;
        if (menuToggle) { menuToggle.setAttribute("aria-expanded", "false"); menuToggle.focus(); }
      }
    });

    page.querySelectorAll("[data-composer-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () { setMode(tab.getAttribute("data-composer-tab")); });
    });

    if (textarea) {
      textarea.addEventListener("input", function () {
        if (counter) counter.textContent = textarea.value.length + " / 4000";
        if (!error.hidden) { error.hidden = true; textarea.classList.remove("is-invalid"); }
      });
    }

    if (statusSelect) {
      statusSelect.addEventListener("change", function () {
        var next = statusSelect.value;
        if (next === "waiting" || next === "resolved") {
          statusSelect.value = status;
          setMode("public");
          textarea.focus();
          textarea.scrollIntoView({ behavior: "smooth", block: "center" });
          toast(T(next === "waiting" ? "进入「待客户回复」前需要发送一条公开回复。" : "标记「已解决」前需要发送一条公开回复。"), "warn");
          return;
        }
        var previousStatus = status;
        paintStatus(next);
        eventRow(T("状态由 {from} 更新为 {to}", { from: statusLabel(previousStatus), to: statusLabel(next) }));
        toast(T("工单状态已更新为 {status}。", { status: statusLabel(next) }));
      });
    }

    function fieldName(field) {
      return T(field === "category" ? "分类" : "优先级");
    }

    function selectedText(select) {
      return select && select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : "";
    }

    function renderFieldState(field) {
      var stateEl = document.querySelector('[data-field-state="' + field + '"]');
      var select = document.getElementById(field + "-select");
      if (!stateEl || !select) return;
      var confirmed = !!fieldConfirmed[field];
      var completed = aiPhase === "completed";
      var matchesAi = select.value === aiSuggestions[field];
      var main = "";
      var note = "";
      var action = "";

      if (closedMode) {
        stateEl.className = "field-state is-pending";
        main = icon("lock") + "<span>" + T("工单已关闭") + "</span>";
        note = T(confirmed ? "已人工确认，字段只读" : "字段只读");
      } else if (confirmed) {
        stateEl.className = "field-state is-confirmed";
        main = icon("check-circle") + "<span>" + T("已人工确认") + "</span>";
        note = T("AI 不再覆盖，仍可手动修改");
      } else if (completed && matchesAi) {
        stateEl.className = "field-state is-synced";
        main = icon("sparkles") + "<span>" + T("AI 已自动写入") + "</span>";
        note = T(readonly ? "待人工确认 · 只读模式不可操作" : "待人工确认");
        if (!readonly) action = '<button class="field-confirm" type="button" data-confirm-now="' + field + '" aria-label="' + T("确认{field}", { field: fieldName(field) }) + '">' + T("确认") + '</button>';
      } else if (completed) {
        stateEl.className = "field-state is-manual";
        main = icon("alert-circle") + "<span>" + T("与 AI 建议不同") + "</span>";
        note = T(readonly ? "未人工确认 · 只读模式不可操作" : "未人工确认");
        if (!readonly) action = '<button class="field-confirm" type="button" data-confirm-now="' + field + '" aria-label="' + T("确认当前{field}值", { field: fieldName(field) }) + '">' + T("确认当前值") + '</button>';
      } else {
        stateEl.className = "field-state is-pending";
        main = icon("circle-dot") + "<span>" + T("未人工确认") + "</span>";
        note = T(aiPhase === "failed" ? "AI 分析失败，字段保留当前值" : "等待 AI 分析");
      }

      stateEl.setAttribute("data-confirmed", String(confirmed));
      stateEl.innerHTML = '<span class="field-state__main">' + main + '</span><span class="field-state__note">' + note + '</span>' + action;
    }

    function syncAiFields() {
      if (closedMode) {
        ["category", "priority"].forEach(renderFieldState);
        return 0;
      }
      var updated = 0;
      ["category", "priority"].forEach(function (field) {
        if (!fieldConfirmed[field]) {
          var select = document.getElementById(field + "-select");
          if (select && select.value !== aiSuggestions[field]) {
            select.value = aiSuggestions[field];
            updated += 1;
          }
        }
        renderFieldState(field);
      });
      return updated;
    }

    function confirmField(field) {
      if (readonly) {
        toast(T("只读模式无法确认字段，请使用完整模式。"), "warn");
        return;
      }
      fieldConfirmed[field] = true;
      renderFieldState(field);
      var select = document.getElementById(field + "-select");
      toast(T("已确认{field}为「{value}」，AI 不会再自动覆盖。", { field: fieldName(field), value: selectedText(select) }));
    }

    page.querySelectorAll("[data-confirm-field]").forEach(function (select) {
      select.addEventListener("change", function () {
        var field = select.getAttribute("data-confirm-field");
        fieldConfirmed[field] = true;
        renderFieldState(field);
        toast(T("已将{field}保存为「{value}」，AI 不会再覆盖该字段。仍可手动修改。", { field: fieldName(field), value: selectedText(select) }));
      });
    });

    page.addEventListener("click", function (event) {
      var confirmButton = event.target.closest("[data-confirm-now]");
      if (!confirmButton) return;
      confirmField(confirmButton.getAttribute("data-confirm-now"));
    });

    var assignee = document.getElementById("assignee-select");
    if (assignee) {
      assignee.addEventListener("change", function () {
        var person = document.getElementById("assignee-current");
        var value = assignee.value;
        if (person) {
          if (!value) {
            person.innerHTML = '<span class="unassigned">' + T("未分配") + '</span>';
          } else {
            var names = { chen: ["陈", "陈牧"], xu: ["许", "许知远"] };
            var name = names[value] || ["客", T("未分配")];
            person.innerHTML = '<span class="avatar avatar--agent">' + name[0] + "</span><span>" + name[1] + "</span>";
          }
        }
        toast(T(value ? "已重新分配。原负责人将立即失去该工单的访问权限。" : "已取消分配，工单回到未分配队列。"));
      });
    }

    function paintAiStatus() {
      var statusEl = document.getElementById("ai-status");
      if (!statusEl) return;
      statusEl.className = "ai-status" + (aiPhase === "processing" || aiPhase === "pending" ? " ai-status--processing" : "");
      statusEl.innerHTML = '<span class="dot"></span>' + T({ pending: "等待处理", processing: "正在分析", completed: "完成于 09:26", failed: "分析失败" }[aiPhase] || "");
    }

    function aiState(state) {
      aiPhase = state;
      page.querySelectorAll("[data-ai-state]").forEach(function (block) {
        block.hidden = block.getAttribute("data-ai-state") !== state;
      });
      paintAiStatus();
      if (state === "completed") return syncAiFields();
      ["category", "priority"].forEach(renderFieldState);
      return 0;
    }

    function runAnalysis() {
      aiState("processing");
      var step2 = page.querySelector('[data-step="2"]');
      var step3 = page.querySelector('[data-step="3"]');
      window.setTimeout(function () {
        if (step2) { step2.classList.add("is-done"); step2.classList.remove("is-active"); }
        if (step3) step3.classList.add("is-active");
      }, 1000);
      window.setTimeout(function () {
        aiState("completed");
        var hasUnconfirmed = !fieldConfirmed.category || !fieldConfirmed.priority;
        toast(T(hasUnconfirmed ? "AI 分析已完成，未确认字段已同步。" : "AI 分析已完成，人工确认的字段保持不变。"));
      }, 2600);
    }

    page.querySelectorAll("[data-reanalyze]").forEach(function (button) {
      button.addEventListener("click", function () {
        toast(T("已提交重新分析，自动重试最多 2 次。"));
        runAnalysis();
      });
    });

    page.querySelectorAll("[data-insert-reply]").forEach(function (button) {
      button.addEventListener("click", function () {
        var suggestion = "你好，感谢你的耐心等待。已确认大数据量导出会触发 30 秒网关超时，我们正在切换为异步导出，并会在今天 18:00 前通过本工单同步进度。临时可以按「账单 → 导出」把时间范围拆成两个月分别导出。如果仍然失败，请直接回复我。";
        setMode("public");
        textarea.value = suggestion;
        textarea.dispatchEvent(new Event("input"));
        textarea.focus();
        textarea.scrollIntoView({ behavior: "smooth", block: "center" });
        toast(T("AI 建议已填入编辑器，请检查后手动发送。"));
      });
    });

    var aiParam = params.get("ai");
    if (aiParam === "failed") aiState("failed");
    else if (aiParam === "pending") {
      aiState("pending");
      window.setTimeout(function () { aiState("processing"); }, 1200);
      window.setTimeout(function () { aiState("completed"); }, 4200);
    } else if (aiParam === "processing") {
      aiState("processing");
      window.setTimeout(function () { aiState("completed"); }, 3000);
    } else {
      aiState("completed");
    }

    if (closedMode) {
      page.querySelectorAll("[data-closed-hide]").forEach(function (el) { el.hidden = true; });
      page.querySelectorAll("#status-select, #category-select, #priority-select, #assignee-select").forEach(function (el) {
        el.disabled = true;
      });
      if (composer) composer.hidden = true;
      var closedNote = document.getElementById("desk-closed-note");
      if (closedNote) closedNote.hidden = false;
      var infoMode = document.querySelector("[data-info-mode]");
      if (infoMode) infoMode.textContent = T("已关闭 · 只读");
      if (readonly) {
        page.querySelectorAll("[data-readonly-note]").forEach(function (el) { el.hidden = true; });
      }
      var list = document.getElementById("timeline-list");
      if (list) {
        var closeEvent = document.createElement("li");
        closeEvent.className = "event";
        closeEvent.setAttribute("data-closed-event", "");
        closeEvent.innerHTML = icon("check-circle") + '<span>' + T("客户已确认解决，工单关闭") + '</span><span class="mono">' + T("刚刚") + '</span>';
        list.appendChild(closeEvent);
      }
    }
    setMode("public");
    paintStatus(closedMode ? "closed" : "progress");

    if (window.ODI18N) {
      ODI18N.onChange(function () {
        if (roleInfo.agent) {
          paintDeskUser(roleInfo);
          var tag = document.querySelector("[data-role-tag]");
          if (tag) tag.textContent = T("Agent · 我的工单");
        }
        updateTimelineMeta();
        setMode(mode);
        renderStatusOptions(status);
        paintStatus(status);
        renderFieldState("category");
        renderFieldState("priority");
        paintAiStatus();
        if (closedMode) {
          var modeEl = document.querySelector("[data-info-mode]");
          if (modeEl) modeEl.textContent = T("已关闭 · 只读");
          var closedEvent = document.querySelector("[data-closed-event]");
          if (closedEvent) {
            var closedText = closedEvent.querySelector("span:not(.mono)");
            var closedTime = closedEvent.querySelector(".mono");
            if (closedText) closedText.textContent = T("客户已确认解决，工单关闭");
            if (closedTime) closedTime.textContent = T("刚刚");
          }
        }
      });
    }
  }

  function initPasswordInputs() {
    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
      var input = document.getElementById(button.getAttribute("data-password-toggle"));
      if (!input) return;
      button.addEventListener("click", function () {
        var showing = input.type === "text";
        input.type = showing ? "password" : "text";
        button.setAttribute("aria-label", T(showing ? "显示密码" : "隐藏密码"));
        button.innerHTML = icon(showing ? "eye" : "eye-off");
      });
    });
  }

  function init() {
    readonly = new URLSearchParams(location.search).get("mode") === "readonly";
    injectSprite();
    initReadOnly();
    initSidebar();
    initCopy();
    initRowLinks();
    initPasswordInputs();

    var page = document.body.getAttribute("data-page");
    if (page === "login") initLogin();
    if (page === "desk-list") initDeskList();
    if (page === "desk-detail") initDeskDetail();
    if (page === "portal-list") initPortalList();
    if (page === "portal-detail") initPortalDetail();
    if (page === "portal-new") initNewTicket();

    document.querySelectorAll("[data-soon]").forEach(function (el) {
      el.addEventListener("click", function (event) {
        event.preventDefault();
        toast(T("概览为 P1 范围，本次原型聚焦 P0 工单流程。"), "warn");
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
