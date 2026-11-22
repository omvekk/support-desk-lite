(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function icon(name, cls) { return window.SDICON ? window.SDICON(name, cls) : ""; }
  function tr(text) { return window.ODI18N && window.ODI18N.t ? window.ODI18N.t(text) : text; }

  function toast(message, tone) {
    var region = $("#toast-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "toast-region";
      region.className = "fixed bottom-5 right-5 z-[100] grid justify-items-end gap-2";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    var item = document.createElement("div");
    item.className = "anim-in flex items-center gap-2 rounded-[9px] px-3.5 py-2.5 text-[13px] font-medium text-white shadow-[var(--shadow-3)] " +
      (tone === "error" ? "bg-[var(--danger)]" : tone === "accent" ? "bg-[var(--accent)]" : "bg-[var(--ink)]");
    item.innerHTML = icon(tone === "error" ? "alert-triangle" : "check-circle", "text-[15px]") + "<span data-i18n-skip>" + message + "</span>";
    region.appendChild(item);
    window.setTimeout(function () {
      item.classList.add("opacity-0", "transition-opacity", "duration-200");
      window.setTimeout(function () { item.remove(); }, 220);
    }, 2600);
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { toast("复制失败，请手动复制", "error"); });
      return;
    }
    var input = document.createElement("textarea");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    try { document.execCommand("copy"); done(); } catch (error) { toast("复制失败，请手动复制", "error"); }
    input.remove();
  }

  function bindCopy() {
    $$("[data-copy-link]").forEach(function (button) {
      button.addEventListener("click", function () {
        copyText(location.href, function () { toast("链接已复制到剪贴板"); });
      });
    });
  }

  function bindSoon() {
    $$("[data-soon]").forEach(function (button) {
      button.addEventListener("click", function () {
        toast(button.getAttribute("data-soon") || "演示版本暂未开放此操作");
      });
    });
  }

  function bindPasswordToggles() {
    $$("[data-password-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-password-toggle"));
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        button.setAttribute("aria-label", tr(show ? "隐藏密码" : "显示密码"));
      });
    });
  }

  function bindLogin() {
    var form = $("#login-form");
    if (!form) return;
    var email = $("#login-email");
    var password = $("#login-password");
    var error = $("#login-error");
    var selectedRole = "admin";

    $$("[data-demo-account]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectedRole = button.getAttribute("data-role") || "admin";
        email.value = button.getAttribute("data-email") || "";
        password.value = button.getAttribute("data-password") || "support-demo";
        if (error) error.hidden = true;
        $$("[data-demo-account]").forEach(function (other) {
          other.setAttribute("aria-pressed", "false");
          other.classList.remove("border-[var(--accent)]", "bg-[var(--accent-soft)]");
          other.classList.add("border-[var(--line)]", "bg-[var(--surface)]");
        });
        button.setAttribute("aria-pressed", "true");
        button.classList.remove("border-[var(--line)]", "bg-[var(--surface)]");
        button.classList.add("border-[var(--accent)]", "bg-[var(--accent-soft)]");
        password.focus();
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var value = (email.value || "").trim();
      if (!value || !password.value) {
        if (error) { error.hidden = false; error.textContent = tr("请输入邮箱和密码后再登录。"); }
        return;
      }
      var role = selectedRole;
      if (/lin\.zhixia/i.test(value)) role = "customer";
      else if (/chen\.mu|xu\.zhiyuan/i.test(value)) role = "agent";
      else if (/su\.rui/i.test(value)) role = "admin";
      var managedAgent = null;
      try {
        var managed = JSON.parse(localStorage.getItem("odk-agents") || "[]");
        if (Array.isArray(managed)) {
          managedAgent = managed.filter(function (agent) {
            return agent && agent.email && agent.email.toLowerCase() === value.toLowerCase();
          })[0] || null;
        }
      } catch (storageError) {
        managedAgent = null;
      }
      if (managedAgent) {
        if (managedAgent.status === "disabled") {
          if (error) { error.hidden = false; error.textContent = tr("该账号已禁用，请联系管理员。"); }
          return;
        }
        role = "agent";
      }
      try {
        localStorage.setItem("odk-session", JSON.stringify({ email: value, role: role }));
        if (document.querySelector("[data-demo-account]")) sessionStorage.setItem("odk-demo-mode", "1");
        else sessionStorage.removeItem("odk-demo-mode");
      } catch (e) { /* ignore */ }
      var button = $("button[type=submit]", form);
      if (button) {
        button.disabled = true;
        button.innerHTML = icon("loader", "anim-spin text-[15px]") + "<span>" + tr("正在登录…") + "</span>";
      }
      window.setTimeout(function () {
        location.href = role === "customer" ? "portal-tickets.html" : "desk-overview.html";
      }, 450);
    });
  }

  function bindTabs() {
    $$("[data-tabs]").forEach(function (group) {
      var buttons = $$("[data-tab]", group);
      var scope = group.getAttribute("data-tabs") || "";
      buttons.forEach(function (button) {
        button.addEventListener("click", function () {
          var value = button.getAttribute("data-tab");
          buttons.forEach(function (other) { other.setAttribute("aria-pressed", String(other === button)); });
          $$('[data-tab-panel]', scope ? document.querySelector('[data-tab-scope="' + scope + '"]') || document : document).forEach(function (panel) {
            panel.hidden = panel.getAttribute("data-tab-panel") !== value;
          });
        });
      });
    });
  }

  var selectSeq = 0;
  var selectSynchers = [];

  function enhanceSelect(select) {
    if (select.dataset.sdSelect || select.multiple) return;
    select.dataset.sdSelect = "true";

    var originalClass = select.className;
    var wrap = document.createElement("div");
    wrap.className = "relative" + (/(^|\s)w-full(\s|$)/.test(originalClass) ? " w-full" : "");
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    select.hidden = true;
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");

    var trigger = document.createElement("div");
    trigger.className = originalClass + " flex cursor-pointer select-none items-center justify-between gap-2 pr-2 text-left";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("tabindex", "0");
    var ariaLabel = select.getAttribute("aria-label");
    if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);

    var label = document.createElement("span");
    label.className = "min-w-0 truncate";
    var chevron = document.createElement("span");
    chevron.className = "grid flex-none place-items-center text-[var(--muted-2)] transition-transform duration-150";
    chevron.innerHTML = icon("chevron-down", "text-[14px]");
    trigger.appendChild(label);
    trigger.appendChild(chevron);

    var menu = document.createElement("div");
    menu.className = "absolute left-0 right-0 top-[calc(100%+4px)] z-[80] max-h-[280px] overflow-y-auto rounded-[10px] bg-[var(--surface)] p-1 shadow-[var(--shadow-menu)] ring-1 ring-[color-mix(in_srgb,var(--ink)_10%,transparent)] thin-scroll anim-panel";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", ariaLabel || "选项");
    menu.hidden = true;

    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    var items = [];
    Array.prototype.forEach.call(select.options, function (option) {
      var item = document.createElement("div");
      item.id = "sd-option-" + (++selectSeq);
      item.className = "relative flex w-full cursor-default select-none items-center gap-1.5 rounded-[6px] py-1 pl-1.5 pr-8 text-[14px] leading-[1.35] text-[var(--ink)]";
      item.setAttribute("role", "option");
      item.dataset.value = option.value;
      if (option.disabled) {
        item.classList.add("pointer-events-none", "opacity-45");
        item.setAttribute("aria-disabled", "true");
      }
      var check = document.createElement("span");
      check.className = "pointer-events-none absolute right-2 grid size-4 place-items-center";
      if (option.selected) check.innerHTML = icon("check", "text-[14px]");
      var text = document.createElement("span");
      text.className = "min-w-0 flex-1 truncate";
      text.textContent = option.text;
      item.appendChild(check);
      item.appendChild(text);
      var count = option.getAttribute("data-count");
      if (count) {
        var countEl = document.createElement("span");
        countEl.className = "shrink-0 font-mono text-[10.5px] opacity-70";
        countEl.textContent = count;
        item.appendChild(countEl);
      }
      menu.appendChild(item);
      items.push({ el: item, check: check, text: text, option: option });
    });

    var activeIndex = Math.max(0, select.selectedIndex);
    var open = false;

    function sync() {
      var selected = select.options[select.selectedIndex];
      label.textContent = selected ? selected.text : "";
      items.forEach(function (entry) {
        var isSelected = entry.option.selected;
        entry.text.textContent = entry.option.text;
        entry.el.setAttribute("aria-selected", String(isSelected));
        entry.el.classList.toggle("font-medium", isSelected);
        entry.check.innerHTML = isSelected ? icon("check", "text-[14px]") : "";
      });
    }

    function setActive(index) {
      if (!items.length) return;
      activeIndex = (index + items.length) % items.length;
      items.forEach(function (entry, i) {
        var active = i === activeIndex;
        entry.el.classList.toggle("bg-[var(--accent-soft)]", active);
        entry.el.classList.toggle("text-[var(--accent-ink)]", active);
        entry.el.dataset.active = active ? "true" : "false";
      });
      var current = items[activeIndex].el;
      trigger.setAttribute("aria-activedescendant", current.id);
      if (open) current.scrollIntoView({ block: "nearest" });
    }

    function choose(index) {
      if (index < 0 || index >= items.length) return;
      var entry = items[index];
      if (entry.option.disabled) return;
      select.selectedIndex = index;
      sync();
      select.dispatchEvent(new Event("change", { bubbles: true }));
      close();
      trigger.focus();
    }

    function close() {
      if (!open) return;
      open = false;
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      trigger.setAttribute("aria-activedescendant", "");
      trigger.classList.remove("border-[var(--accent)]", "ring-[3px]", "ring-[color-mix(in_srgb,var(--accent)_11%,transparent)]");
      chevron.classList.remove("rotate-180");
      document.removeEventListener("pointerdown", onOutside, true);
    }

    function onOutside(event) {
      if (!wrap.contains(event.target)) close();
    }

    function openMenu() {
      if (open) return;
      open = true;
      menu.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      trigger.classList.add("border-[var(--accent)]", "ring-[3px]", "ring-[color-mix(in_srgb,var(--accent)_11%,transparent)]");
      chevron.classList.add("rotate-180");
      menu.style.top = "";
      menu.style.bottom = "";
      if (trigger.getBoundingClientRect().bottom + menu.offsetHeight + 8 > window.innerHeight) {
        menu.style.top = "auto";
        menu.style.bottom = "calc(100% + 4px)";
      }
      setActive(Math.max(0, select.selectedIndex));
      document.addEventListener("pointerdown", onOutside, true);
    }

    trigger.addEventListener("click", function () {
      if (open) close();
      else openMenu();
    });

    trigger.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!open) { openMenu(); return; }
        setActive(activeIndex + (event.key === "ArrowDown" ? 1 : -1));
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (!open) openMenu();
        else choose(activeIndex);
      } else if (event.key === "Escape") {
        if (open) { event.preventDefault(); close(); }
      } else if (event.key === "Home" && open) {
        event.preventDefault(); setActive(0);
      } else if (event.key === "End" && open) {
        event.preventDefault(); setActive(items.length - 1);
      } else if (event.key === "Tab") {
        close();
      }
    });

    items.forEach(function (entry, index) {
      entry.el.addEventListener("pointerdown", function (event) { event.preventDefault(); });
      entry.el.addEventListener("click", function () { choose(index); });
      entry.el.addEventListener("pointermove", function () {
        if (open) setActive(index);
      });
    });

    select.addEventListener("change", sync);
    if (window.ODI18N && window.ODI18N.onChange) window.ODI18N.onChange(sync);
    sync();
    selectSynchers.push(sync);
  }

  function bindSelects() {
    $$("select").forEach(enhanceSelect);
    window.SD_SYNC_SELECTS = function () {
      selectSynchers.forEach(function (sync) { sync(); });
    };
  }

  function bindTicketFilters() {
    var table = $("#tickets-table");
    if (!table) return;
    var rows = $$("[data-ticket-row]", table);
    var chips = $$("[data-status-filter]");
    var search = $("#ticket-search");
    var assignee = $("#ticket-filter-assignee");
    var category = $("#ticket-filter-category");
    var priority = $("#ticket-filter-priority");
    var reset = $("#reset-filters");
    var empty = $("#list-empty");
    var visible = $("#visible-count");
    var status = "all";

    function match(row) {
      if (status !== "all" && row.getAttribute("data-status") !== status) return false;
      if (assignee && assignee.value !== "all" && row.getAttribute("data-assignee") !== assignee.value) return false;
      if (category && category.value !== "all" && row.getAttribute("data-category") !== category.value) return false;
      if (priority && priority.value !== "all" && row.getAttribute("data-priority") !== priority.value) return false;
      var term = search ? search.value.trim().toLowerCase() : "";
      if (!term) return true;
      return (row.getAttribute("data-search") || "").indexOf(term) !== -1;
    }

    function apply() {
      var shown = 0;
      rows.forEach(function (row) {
        var ok = match(row);
        row.hidden = !ok;
        if (ok) shown += 1;
      });
      if (visible) visible.textContent = tr(shown ? "显示第 1–" + shown + " 张，共 " + shown + " 张工单" : "显示第 0–0 张，共 0 张工单");
      if (empty) { empty.hidden = shown !== 0; empty.classList.toggle("hidden", shown !== 0); }
      var wrap = table.parentElement;
      if (wrap) { wrap.hidden = shown === 0; wrap.classList.toggle("hidden", shown === 0); }
      if (reset) reset.disabled = status === "all" && (!search || !search.value) &&
        (!assignee || assignee.value === "all") && (!category || category.value === "all") && (!priority || priority.value === "all");
    }

    if (window.ODI18N && window.ODI18N.onChange) window.ODI18N.onChange(apply);
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        status = chip.getAttribute("data-status-filter");
        chips.forEach(function (other) { other.setAttribute("aria-pressed", String(other === chip)); });
        apply();
      });
    });

    [search, assignee, category, priority].forEach(function (el) {
      if (el) el.addEventListener("input", apply);
      if (el) el.addEventListener("change", apply);
    });

    if (reset) reset.addEventListener("click", function () {
      status = "all";
      if (search) search.value = "";
      if (assignee) assignee.value = "all";
      if (category) category.value = "all";
      if (priority) priority.value = "all";
      chips.forEach(function (chip) { chip.setAttribute("aria-pressed", String(chip.getAttribute("data-status-filter") === "all")); });
      if (window.SD_SYNC_SELECTS) window.SD_SYNC_SELECTS();
      apply();
    });

    var clear = $("#clear-filters");
    if (clear) clear.addEventListener("click", function () { if (reset) reset.click(); });

    $$("[data-href]", table).forEach(function (row) {
      row.addEventListener("click", function (event) {
        if (event.target.closest("a, button, select, input")) return;
        location.href = row.getAttribute("data-href");
      });
    });

    apply();
  }

  function bindComposer() {
    var tabs = $$("[data-composer-tab]");
    var textarea = $("#composer-text");
    var send = $("#composer-send");
    var sendMenu = $("#composer-send-menu");
    var sendIntents = $("#composer-send-intents");
    var sendActions = $("#composer-send-actions");
    var hint = $("#composer-hint");
    var count = $("#composer-count");
    var updateCount = function () {
      if (count && textarea) count.textContent = textarea.value.length + " / 4000";
    };
    if (textarea) {
      updateCount();
      textarea.addEventListener("input", updateCount);
    }
    if (tabs.length) {
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          tabs.forEach(function (other) { other.setAttribute("aria-pressed", String(other === tab)); });
          var mode = tab.getAttribute("data-composer-tab");
          $$("[data-composer-panel]").forEach(function (panel) { panel.hidden = panel.getAttribute("data-composer-panel") !== mode; });
          var box = $("#composer-box");
          if (box) {
            box.classList.toggle("border-[var(--warning-line)]", mode === "note");
            box.classList.toggle("bg-[var(--surface-note)]", mode === "note");
            box.style.borderColor = mode === "note" ? "var(--warning-line)" : "";
          }
          var foot = $("#composer-foot");
          if (foot) {
            foot.classList.toggle("bg-[var(--surface-note)]", mode === "note");
            foot.classList.toggle("bg-[var(--surface-actions)]", mode !== "note");
          }
          if (send) {
            send.innerHTML = icon("send", "text-[14px]") + "<span>" + tr(tab.getAttribute("data-send") || "发送回复") + "</span>";
            send.classList.toggle("rounded-r-none", mode !== "note");
            send.classList.toggle("rounded-[7px]", mode === "note");
          }
          if (sendMenu) sendMenu.hidden = mode === "note";
          if (sendIntents) { sendIntents.hidden = true; if (sendMenu) sendMenu.setAttribute("aria-expanded", "false"); }
          if (hint) {
            hint.innerHTML = icon(mode === "note" ? "lock" : "shield", "text-[13px]") + tr(tab.getAttribute("data-hint") || "");
          }
          if (textarea) textarea.placeholder = tr(tab.getAttribute("data-placeholder") || "回复客户，继续沟通。");
        });
      });
    }

    function submitComposer(note) {
      var value = textarea ? textarea.value.trim() : "";
      if (!value) { toast("请先输入内容", "error"); if (textarea) textarea.focus(); return false; }
      var thread = $("#conversation-thread");
      if (thread) {
        var node = document.createElement("article");
        var isPortal = document.body.getAttribute("data-shell") === "portal";
        if (note) {
          node.className = "anim-in flex gap-2.5 border-t border-t-[var(--warning-line)] bg-[var(--surface-note)] px-[18px] py-[15px]";
          node.innerHTML = '<span class="grid size-7 flex-none place-items-center rounded-full bg-[var(--avatar-message)] text-[11px] font-semibold text-[var(--avatar-message-ink)]">苏</span>' +
            '<div class="min-w-0 flex-1"><div class="my-0 mt-px mb-2 flex flex-wrap items-center gap-[4px_8px]">' +
            '<strong class="text-[13.5px] font-semibold text-[var(--ink)]">苏芮</strong><span class="text-[11px] text-[var(--muted)]">客服</span>' +
            '<span class="inline-flex items-center gap-[3px] rounded-[4px] bg-[var(--warning-soft)] px-[5px] py-0.5 text-[var(--warning)]">' + icon("lock", "text-[11px]") + '内部备注</span>' +
            '<span class="ml-0 text-[12px] text-[var(--muted-2)]" data-i18n-skip>刚刚</span></div>' +
            '<p class="m-0 whitespace-pre-wrap text-[15.5px] leading-[1.72] text-[var(--ink-2)]" data-i18n-skip></p></div>';
        } else {
          node.className = "anim-in flex gap-2.5 border-t border-t-[var(--line-soft)] px-[18px] py-[15px]";
          var person = isPortal
            ? { initial: "林", name: "林知夏", role: "客户", tone: "bg-[var(--role-customer-soft)] text-[var(--role-customer-chip-ink)]" }
            : { initial: "苏", name: "苏芮", role: "Admin", tone: "bg-[var(--avatar-message)] text-[var(--avatar-message-ink)]" };
          node.innerHTML = '<span class="grid size-7 flex-none place-items-center rounded-full text-[11px] font-semibold ' + person.tone + '">' + person.initial + '</span>' +
            '<div class="min-w-0 flex-1"><div class="my-0 mt-px mb-2 flex flex-wrap items-center gap-[4px_8px]"><strong class="text-[13.5px] font-semibold text-[var(--ink)]">' + person.name + '</strong>' +
            '<span class="text-[11px] text-[var(--muted)]">' + person.role + '</span>' +
            '<span class="ml-0 text-[12px] text-[var(--muted-2)]" data-i18n-skip>刚刚</span></div>' +
            '<p class="m-0 whitespace-pre-wrap text-[15.5px] leading-[1.72] text-[var(--ink-2)] [overflow-wrap:anywhere]" data-i18n-skip></p></div>';
        }
        node.querySelector("p").textContent = value;
        thread.appendChild(node);
        node.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      if (textarea) textarea.value = "";
      updateCount();
      toast(note ? "内部备注已添加" : "回复已发送");
      return true;
    }

    function closeSendIntents() {
      if (sendIntents) sendIntents.hidden = true;
      if (sendMenu) sendMenu.setAttribute("aria-expanded", "false");
    }

    if (send) send.addEventListener("click", function () {
      var activeTab = $('[data-composer-tab][aria-pressed="true"]');
      var note = activeTab ? activeTab.getAttribute("data-composer-tab") === "note" : false;
      submitComposer(note);
    });

    if (sendMenu) sendMenu.addEventListener("click", function (event) {
      event.stopPropagation();
      if (!sendIntents) return;
      var next = sendIntents.hidden;
      sendIntents.hidden = !next;
      sendMenu.setAttribute("aria-expanded", String(next));
    });

    if (sendIntents) {
      sendIntents.addEventListener("click", function (event) {
        var item = event.target.closest("[data-send-intent]");
        if (!item) return;
        if (!submitComposer(false)) return;
        var status = $("#ticket-status");
        if (status) {
          status.value = item.getAttribute("data-send-intent");
          status.dispatchEvent(new Event("change", { bubbles: true }));
        }
        closeSendIntents();
      });
      document.addEventListener("pointerdown", function (event) {
        if (sendActions && !sendActions.contains(event.target)) closeSendIntents();
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeSendIntents();
      });
    }

    $$("[data-insert-reply]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!textarea) return;
        textarea.value = button.getAttribute("data-reply-text") || "您好，已收到您的反馈，我们正在排查，预计今天内同步进展。";
        updateCount();
        textarea.focus();
        toast("AI 建议已填入公开回复草稿，请检查后再发送。");
      });
    });
  }

  function bindDetail() {
    var status = $("#ticket-status");
    if (status) status.addEventListener("change", function () {
      var badge = $("#status-badge");
      if (badge) badge.innerHTML = '<span class="size-1.5 rounded-full bg-current"></span>' + status.options[status.selectedIndex].text;
      toast("工单状态已更新为「" + status.options[status.selectedIndex].text + "」");
    });

    $$("[data-reanalyze]").forEach(function (button) {
      button.addEventListener("click", function () {
        var original = button.innerHTML;
        button.disabled = true;
        button.innerHTML = icon("loader", "anim-spin text-[13px]") + "<span>重新分析中…</span>";
        window.setTimeout(function () {
          button.disabled = false;
          button.innerHTML = original;
          var stamp = $("#analysis-updated");
          if (stamp) stamp.textContent = "刚刚更新";
          toast("AI 分析已更新");
        }, 1100);
      });
    });

    var dialog = $("#close-ticket-dialog");
    $$("[data-open-dialog]").forEach(function (button) {
      button.addEventListener("click", function () {
        var target = document.getElementById(button.getAttribute("data-open-dialog"));
        if (target && target.showModal) target.showModal();
        else if (target) { target.hidden = false; }
      });
    });
    $$("[data-close-dialog]").forEach(function (button) {
      button.addEventListener("click", function () {
        var target = button.closest("dialog");
        if (target && target.close) target.close();
        else if (target) target.hidden = true;
      });
    });
    if (dialog) {
      var confirm = $("#confirm-close-ticket");
      if (confirm) confirm.addEventListener("click", function () {
        dialog.close();
        var badge = $("#status-badge");
        if (badge) badge.textContent = "已关闭";
        if (status) status.value = "closed";
        if (window.SD_SYNC_SELECTS) window.SD_SYNC_SELECTS();
        $$("[data-closed-hide]").forEach(function (el) { el.hidden = true; });
        toast("工单 SD-1042 已关闭", "accent");
      });
      dialog.addEventListener("click", function (event) {
        var rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      });
    }
  }

  function readCreatedTickets() {
    try {
      return JSON.parse(localStorage.getItem("odk-created-tickets") || "[]");
    } catch (error) { return []; }
  }

  function bindPortalList() {
    var list = $("#portal-list");
    if (!list) return;
    var created = readCreatedTickets();
    if (created.length) {
      created.forEach(function (ticket) {
        var row = document.createElement("a");
        row.href = "portal-ticket-detail.html";
        row.setAttribute("data-portal-row", "");
        row.setAttribute("data-status", "open");
        row.className = "anim-in group grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-4 no-underline transition-colors hover:bg-[var(--surface-2)] max-[620px]:grid-cols-1 max-[620px]:px-[15px] max-[620px]:py-3.5";
        row.innerHTML =
          '<div class="min-w-0"><div class="flex min-w-0 items-baseline gap-[9px]">' +
          '<span class="shrink-0 font-mono text-xs text-[var(--muted)]">' + ticket.number + "</span>" +
          '<span class="min-w-0 text-[15px] font-medium leading-[1.45] text-[var(--ink)] group-hover:text-[var(--accent)]" data-i18n-skip>' + ticket.subject + "</span></div>" +
          '<div class="mt-[5px] flex flex-wrap gap-x-[9px] gap-y-1 text-[12.5px] text-[var(--muted)]"><span>已提交，等待客服处理</span>' +
          '<span class="text-[var(--line-strong)]">·</span><span>负责人：未分配</span></div></div>' +
          '<div class="flex items-center justify-self-end gap-3 max-[620px]:justify-self-start">' +
          '<span class="inline-flex h-6 items-center gap-1.5 rounded-full border border-[var(--info-line)] bg-[var(--info-soft)] px-2 text-[11.5px] font-semibold text-[var(--info)]"><span class="size-1.5 rounded-full bg-current"></span>待处理</span>' +
          '<span class="text-xs text-[var(--muted)] max-[620px]:hidden">刚刚</span>' + icon("chevron-right", "text-[16px] text-[var(--muted-2)]") + "</div>";
        list.insertBefore(row, list.firstChild);
      });
      try { localStorage.removeItem("odk-created-tickets"); } catch (error) { /* ignore */ }
    }

    var chips = $$("[data-portal-filter]");
    var rows = $$("[data-portal-row]", list);
    if (!chips.length) return;
    var search = $("#portal-search");
    var reset = $("#portal-reset");
    var range = $("#portal-range");
    var state = "all";

    function apply() {
      var query = search ? search.value.trim().toLowerCase() : "";
      var visible = 0;
      rows.forEach(function (row) {
        var matchStatus = state === "all" || row.getAttribute("data-status") === state;
        var matchQuery = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
        row.hidden = !(matchStatus && matchQuery);
        if (!row.hidden) visible += 1;
      });
      if (range) range.textContent = tr("显示第 1–" + visible + " 张，共 " + visible + " 张工单");
      if (reset) reset.disabled = state === "all" && !query;
    }

    if (window.ODI18N && window.ODI18N.onChange) window.ODI18N.onChange(apply);
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        state = chip.getAttribute("data-portal-filter");
        chips.forEach(function (other) { other.setAttribute("aria-pressed", String(other === chip)); });
        apply();
      });
    });
    if (search) search.addEventListener("input", apply);
    if (reset) reset.addEventListener("click", function () {
      state = "all";
      if (search) search.value = "";
      chips.forEach(function (chip) {
        chip.setAttribute("aria-pressed", String(chip.getAttribute("data-portal-filter") === "all"));
      });
      apply();
    });
    apply();
  }

  function bindPortalNew() {
    var form = $("#new-ticket-form");
    if (!form) return;
    var subject = $("#ticket-subject");
    var description = $("#ticket-description");
    var counter = $("#description-count");
    var subjectCounter = $("#subject-count");
    if (description && counter) {
      counter.textContent = String(description.value.length);
      description.addEventListener("input", function () { counter.textContent = String(description.value.length); });
    }
    if (subject && subjectCounter) {
      subjectCounter.textContent = String(subject.value.length);
      subject.addEventListener("input", function () { subjectCounter.textContent = String(subject.value.length); });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!subject.value.trim() || !description.value.trim()) {
        toast("请填写主题和问题描述", "error");
        return;
      }
      var category = $("#ticket-category");
      var priority = $("#ticket-priority");
      var ticket = {
        number: "SD-1043",
        subject: subject.value.trim(),
        category: category ? category.options[category.selectedIndex].text : "其他",
        priority: priority ? priority.value : "medium"
      };
      try { localStorage.setItem("odk-created-tickets", JSON.stringify([ticket])); } catch (error) { /* ignore */ }
      var button = $("button[type=submit]", form);
      if (button) { button.disabled = true; button.innerHTML = icon("loader", "anim-spin text-[15px]") + "<span>正在提交…</span>"; }
      window.setTimeout(function () { location.href = "portal-tickets.html"; }, 650);
    });
  }

  function bindKnowledgeList() {
    var list = $("#kb-list");
    if (!list) return;
    var rows = $$("[data-kb-row]", list);
    var search = $("#kb-search");
    var category = $("#kb-category-filter");
    var reset = $("#knowledge-articles-reset");
    var empty = $("#kb-empty");
    var emptyTitle = $("#kb-empty-title");
    var emptyBody = $("#kb-empty-body");
    var count = $("#kb-count");
    var state = "published";

    var stateNames = { published: "已发布", draft: "草稿", archived: "已归档" };

    function apply() {
      var term = search ? search.value.trim().toLowerCase() : "";
      var shown = 0;
      rows.forEach(function (row) {
        var ok = row.getAttribute("data-state") === state;
        if (ok && category && category.value !== "all") ok = row.getAttribute("data-category") === category.value;
        if (ok && term) ok = (row.getAttribute("data-search") || "").indexOf(term) !== -1;
        row.hidden = !ok;
        if (ok) shown += 1;
      });
      if (count) count.textContent = String(shown);
      if (empty) empty.hidden = shown !== 0;
      if (empty && shown === 0) {
        var hasContentFilters = Boolean(term) || Boolean(category && category.value !== "all");
        if (emptyTitle) emptyTitle.textContent = hasContentFilters ? "没有匹配的文章" : "暂无" + (stateNames[state] || "") + "文章";
        if (emptyBody) emptyBody.textContent = hasContentFilters
          ? "换个关键词，或清除分类筛选。搜索只匹配标题与正文中的文字。"
          : "当前发布状态下没有文章。可切换状态或使用重置查看其他文章。";
      }
      if (reset) reset.disabled = state === "published" && (!search || !search.value) && (!category || category.value === "all");
    }

    $$("[data-kb-state]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        state = chip.getAttribute("data-kb-state");
        $$("[data-kb-state]").forEach(function (other) { other.setAttribute("aria-pressed", String(other === chip)); });
        apply();
      });
    });
    [search, category].forEach(function (el) { if (el) el.addEventListener("input", apply); if (el) el.addEventListener("change", apply); });
    function doReset() {
      state = "published";
      if (search) search.value = "";
      if (category) category.value = "all";
      $$("[data-kb-state]").forEach(function (chip) {
        chip.setAttribute("aria-pressed", String(chip.getAttribute("data-kb-state") === "published"));
      });
      if (window.SD_SYNC_SELECTS) window.SD_SYNC_SELECTS();
      apply();
    }
    if (reset) reset.addEventListener("click", doReset);
    $$("[data-kb-empty-reset]").forEach(function (button) { button.addEventListener("click", doReset); });
    apply();
  }

  function bindKnowledgeEditor() {
    var body = $("#kb-body");
    var preview = $("#kb-preview");
    var bodyCount = $("#kb-body-count");
    var saveState = $("#kb-save-state");
    var titleField = $("#kb-title");
    var publishButton = $("#kb-publish");
    var publishHint = $("#kb-publish-hint");

    function setDirty(dirty) {
      if (publishButton) publishButton.disabled = dirty;
      if (publishHint) publishHint.hidden = !dirty;
    }

    function markDirty() {
      if (!saveState) return;
      saveState.className = "inline-flex items-center gap-1.5 text-[13px] text-[var(--warning)]";
      saveState.innerHTML = '<span class="size-1.5 rounded-full bg-current"></span>有未保存的更改';
      setDirty(true);
    }
    if (bodyCount && body) {
      bodyCount.textContent = String(body.value.length);
      body.addEventListener("input", function () { bodyCount.textContent = String(body.value.length); });
    }
    [body, titleField].forEach(function (field) { if (field) field.addEventListener("input", markDirty); });
    var categoryField = $("#kb-category");
    if (categoryField) categoryField.addEventListener("change", markDirty);

    if (body && preview) {
      var render = function () {
        preview.innerHTML = body.value.trim()
          ? body.value.split(/\n{2,}/).map(function (block) {
              return '<p class="m-0 text-[14px] leading-[1.7] text-[var(--ink-2)]">' + block.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }).replace(/\n/g, "<br>") + "</p>";
            }).join("")
          : '<p class="m-0 text-[13.5px] text-[var(--muted-2)]">暂无内容</p>';
      };
      render();
      body.addEventListener("input", render);
    }

    var save = $("#kb-save");
    if (save) save.addEventListener("click", function () {
      var title = $("#kb-title");
      var category = $("#kb-category");
      var bodyField = $("#kb-body");
      if (!title.value.trim() || !bodyField.value.trim() || !category.value || category.value === "") {
        toast("保存前请检查标题、分类与正文。", "error");
        (title.value.trim() ? (bodyField.value.trim() ? category : bodyField) : title).focus();
        return;
      }
      if (saveState) {
        saveState.className = "inline-flex items-center gap-1.5 text-[13px] text-[var(--success)]";
        saveState.innerHTML = '<span class="size-1.5 rounded-full bg-current"></span>已保存';
      }
      setDirty(false);
      toast("已保存");
    });

    var publish = $("#kb-publish");
    if (publish) publish.addEventListener("click", function () {
      var title = $("#kb-title");
      if (!title.value.trim()) { toast("请先保存文章后再发布。", "error"); title.focus(); return; }
      publish.disabled = true;
      publish.innerHTML = icon("loader", "anim-spin text-[15px]") + "<span>发布中…</span>";
      window.setTimeout(function () {
        publish.disabled = false;
        publish.innerHTML = icon("check-circle", "text-[15px]") + "<span>已发布</span>";
        var state = $("#publish-state");
        if (state) state.innerHTML = '当前已发布版本：<span data-i18n-skip>刚刚</span>';
        toast("已发布当前保存的草稿。", "accent");
      }, 900);
    });

    $$("[data-kb-vis]").forEach(function (radio) {
      radio.addEventListener("change", function () {
        $$("[data-kb-vis-card]").forEach(function (card) {
          var active = card.contains(radio);
          card.classList.toggle("border-[var(--accent)]", active);
          card.classList.toggle("bg-[var(--accent-soft)]", active);
          card.classList.toggle("border-[var(--line-strong)]", !active);
        });
      });
    });
  }

  function bindCategories() {
    var list = $("#category-list");
    if (!list) return;
    var add = $("#add-category");
    var input = $("#category-name");
    var feedback = $("#category-feedback");

    function showFeedback(tone, message) {
      if (!feedback) return;
      feedback.hidden = false;
      feedback.textContent = message;
      feedback.className = "rounded-[7px] border px-3 py-2.5 text-[13.5px] leading-[1.55] " + (tone === "success"
        ? "border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)]"
        : "border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)]");
    }

    function esc(value) {
      return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function makeRow(name, refs) {
      var row = document.createElement("li");
      row.setAttribute("data-category-row", "");
      row.setAttribute("data-refs", String(refs));
      row.className = "anim-in grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-1)] transition-colors hover:border-[var(--line-strong)] max-[640px]:grid-cols-1";
      row.innerHTML =
        '<div class="grid min-w-0 gap-0.5"><div class="font-semibold break-words text-[var(--ink)]" data-category-name data-i18n-skip>' + esc(name) + '</div>' +
        '<div class="text-[13px] text-[var(--muted)]" data-i18n-skip>引用 ' + refs + ' 篇文章（含草稿与归档）</div></div>' +
        '<div class="flex flex-wrap items-center justify-end gap-1.5 max-[640px]:justify-start">' +
        '<button type="button" data-rename-category class="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[13px] font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)]">' + icon("tag", "text-[14px]") + '重命名</button>' +
        '<button type="button" data-remove-category aria-label="删除 ' + esc(name) + '"' + (refs ? ' disabled' : '') +
        ' class="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--danger-line)] bg-[var(--surface)] px-2.5 text-[13px] font-semibold text-[var(--danger)] ' +
        (refs ? 'cursor-not-allowed opacity-50' : 'cursor-pointer transition-colors hover:bg-[var(--danger-soft)]') + '">' + icon("x", "text-[14px]") + '删除</button></div>' +
        (refs ? '<p class="col-span-full m-0 max-w-[34ch] text-[12.5px] leading-normal text-[var(--muted)] max-[640px]:max-w-none">仍有文章引用该分类，需先在文章中更换分类后才能删除。</p>' : "");
      return row;
    }

    function replaceRow(row, name, refs) {
      row.replaceWith(makeRow(name, refs));
    }

    if (add && input) add.addEventListener("click", function () {
      var name = input.value.trim();
      if (!name || name.length > 40) { showFeedback("error", "请输入不超过 40 个字符的分类名称。"); toast("请输入不超过 40 个字符的分类名称。", "error"); input.focus(); return; }
      list.appendChild(makeRow(name, 0));
      input.value = "";
      showFeedback("success", "分类已创建。");
      toast("分类已创建，可在文章编辑器中选择。");
    });

    list.addEventListener("click", function (event) {
      var rename = event.target.closest("[data-rename-category]");
      if (rename) {
        var row = rename.closest("[data-category-row]");
        if (!row) return;
        var name = row.querySelector("[data-category-name]").textContent;
        var refs = Number(row.getAttribute("data-refs")) || 0;
        var edit = document.createElement("li");
        edit.className = "anim-in grid grid-cols-1 items-center gap-3 rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-1)]";
        edit.innerHTML = '<div class="col-span-full flex flex-wrap items-center gap-2">' +
          '<input data-rename-input aria-label="分类名称" maxlength="40" value="' + esc(name) + '" class="h-[34px] min-w-[200px] max-w-[320px] flex-[1_1_200px] rounded-[7px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-[15px] text-[var(--ink)] transition-[border-color,box-shadow] hover:border-[var(--input-hover)] focus:border-[var(--accent)] focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--accent)_10%,transparent)]">' +
          '<button type="button" data-save-rename class="inline-flex h-8 cursor-pointer items-center rounded-[7px] bg-[var(--accent)] px-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--accent-strong)]">保存</button>' +
          '<button type="button" data-cancel-rename class="inline-flex h-8 cursor-pointer items-center rounded-[7px] bg-[var(--surface-2)] px-2.5 text-[13px] font-semibold text-[var(--ink-2)] transition-colors hover:text-[var(--ink)]">取消</button></div>';
        row.replaceWith(edit);
        var field = edit.querySelector("[data-rename-input]");
        field.focus();
        field.select();
        var saveRename = function () {
          var next = field.value.trim();
          if (!next || next.length > 40) { showFeedback("error", "请输入不超过 40 个字符的分类名称。"); toast("请输入不超过 40 个字符的分类名称。", "error"); field.focus(); return; }
          replaceRow(edit, next, refs);
          showFeedback("success", "分类已重命名。");
          toast("分类已重命名。");
        };
        var cancelRename = function () {
          replaceRow(edit, name, refs);
        };
        edit.querySelector("[data-save-rename]").addEventListener("click", saveRename);
        edit.querySelector("[data-cancel-rename]").addEventListener("click", cancelRename);
        field.addEventListener("keydown", function (event) {
          if (event.key === "Enter") { event.preventDefault(); saveRename(); }
          else if (event.key === "Escape") { event.preventDefault(); cancelRename(); }
        });
        return;
      }

      var remove = event.target.closest("[data-remove-category]");
      if (!remove) return;
      var target = remove.closest("[data-category-row]");
      if (!target) return;
      if ((Number(target.getAttribute("data-refs")) || 0) > 0) return;
      var label = target.querySelector("[data-category-name]").textContent;
      if (window.confirm("确定删除分类「" + label + "」吗？")) {
        target.remove();
        showFeedback("success", "分类已删除。");
        toast("未被引用的分类已删除。");
      }
    });
  }

  function bindFieldStates() {
    var states = $$("[data-field-state]");
    if (!states.length) return;
    states.forEach(function (state) {
      var field = state.getAttribute("data-field-state");
      var select = $("#ticket-" + field);
      if (!select) return;
      var aiValue = state.getAttribute("data-ai-value");
      var main = state.querySelector("[data-state-main]");
      var note = state.querySelector("[data-state-note]");
      var confirm = state.querySelector("[data-field-confirm]");
      var confirmed = false;
      var labels = field === "category"
        ? { done: "分类已确认", action: "确认分类", current: "确认当前分类值" }
        : { done: "优先级已确认", action: "确认优先级", current: "确认当前优先级值" };

      function render() {
        var value = select.value;
        var kind, title, description, action;
        if (confirmed) {
          kind = "confirmed";
          title = tr("已人工确认");
          description = tr("AI 不再覆盖，仍可手动修改");
        } else if (value === aiValue) {
          kind = "synced";
          title = tr("AI 已自动写入");
          description = tr("待人工确认");
          action = tr("确认");
        } else {
          kind = "manual";
          title = tr("与 AI 建议不同");
          description = tr("未人工确认");
          action = tr("确认当前值");
        }
        main.className = "inline-flex items-center gap-1 font-semibold " + (kind === "confirmed" ? "text-[var(--accent)]" : kind === "manual" ? "text-[var(--danger)]" : "text-[var(--warning)]");
        main.innerHTML = icon(kind === "confirmed" ? "check-circle" : kind === "manual" ? "alert-triangle" : "sparkles", "text-[12px]") + "<span></span>";
        main.querySelector("span").textContent = title;
        note.textContent = description;
        if (confirm) {
          confirm.hidden = !action;
          if (action) {
            confirm.textContent = action;
            confirm.setAttribute("aria-label", tr(action === tr("确认当前值") ? labels.current : labels.action));
          }
        }
      }

      select.addEventListener("change", function () {
        confirmed = false;
        render();
      });
      if (confirm) {
        confirm.addEventListener("click", function () {
          confirmed = true;
          render();
          toast(tr(labels.done));
        });
      }
      if (window.ODI18N && window.ODI18N.onChange) window.ODI18N.onChange(render);
      render();
    });
  }

  function init() {
    bindCopy();
    bindSoon();
    bindPasswordToggles();
    bindLogin();
    bindTabs();
    bindSelects();
    bindTicketFilters();
    bindComposer();
    bindFieldStates();
    bindDetail();
    bindPortalList();
    bindPortalNew();
    bindKnowledgeList();
    bindKnowledgeEditor();
    bindCategories();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
