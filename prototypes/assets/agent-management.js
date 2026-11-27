(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function icon(name, cls) { return window.SDICON ? window.SDICON(name, cls) : ""; }
  function tr(text, vars) { return window.ODI18N && window.ODI18N.t ? window.ODI18N.t(text, vars) : text; }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (mark) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[mark];
    });
  }
  function initial(name) { return String(name || "?").trim().charAt(0) || "?"; }

  var params = new URLSearchParams(location.search);
  var demo = params.get("demo") || "";
  var DEMO_MODE = demo === "loading" || demo === "error";

  var RESERVED = [
    { name: "苏芮", email: "su.rui@supportdesk.example" },
    { name: "林知夏", email: "lin.zhixia@northwind.example" }
  ];

  var FIXTURE = [
    { id: "a-chen", name: "陈牧", email: "chen.mu@supportdesk.example", status: "active", openTickets: 3, ticketIds: ["SD-1042", "SD-1041", "SD-1036"], outcome: "ok" },
    { id: "a-xu", name: "许知远", email: "xu.zhiyuan@supportdesk.example", status: "active", openTickets: 3, ticketIds: ["SD-1039", "SD-1038", "SD-1037"], outcome: "ok" },
    { id: "a-zhou", name: "周岚", email: "zhou.lan@supportdesk.example", status: "active", openTickets: 0, ticketIds: [], outcome: "ok" },
    { id: "a-han", name: "韩雪", email: "han.xue@supportdesk.example", status: "active", openTickets: 2, ticketIds: ["SD-1029", "SD-1028"], outcome: "fail" },
    { id: "a-zhao", name: "赵一鸣", email: "zhao.yiming@supportdesk.example", status: "disabled", openTickets: 0, ticketIds: [], outcome: "ok" },
    { id: "a-su", name: "苏晚", email: "su.wan@supportdesk.example", status: "disabled", openTickets: 0, ticketIds: [], outcome: "reenable-fail" }
  ];

  var STORAGE_AGENTS = "odk-agents";
  var STORAGE_RELEASED = "odk-released-tickets";
  var STORAGE_HANDOFF = "odk-handoff";

  function loadAgents() {
    try {
      var raw = localStorage.getItem(STORAGE_AGENTS);
      var parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length) {
        var valid = parsed.filter(function (agent) {
          return agent && typeof agent.id === "string" && typeof agent.name === "string" && typeof agent.email === "string" && (agent.status === "active" || agent.status === "disabled");
        });
        if (valid.length) return valid;
      }
    } catch (error) {
      /* storage may be blocked in preview */
    }
    return JSON.parse(JSON.stringify(FIXTURE));
  }

  function saveAgents() {
    try {
      localStorage.setItem(STORAGE_AGENTS, JSON.stringify(agents));
    } catch (error) {
      /* preview storage may be unavailable */
    }
  }

  var agents = loadAgents();

  var state = {
    mode: demo === "loading" ? "loading" : demo === "error" ? "error" : "ready",
    status: "all",
    query: "",
    alert: null,
    failSaveOnce: demo === "save-error",
    reenablePending: null,
    reenableFailedOnce: {}
  };

  var el = {};
  var agentState = { mode: "create", id: null, trigger: null, saving: false };
  var passwordState = { id: null, trigger: null, saving: false };
  var disableState = { id: null, trigger: null, submitting: false };

  function findAgent(id) {
    return agents.filter(function (agent) { return agent.id === id; })[0] || null;
  }

  function filtered() {
    var query = state.query.trim().toLowerCase();
    return agents.filter(function (agent) {
      if (state.status !== "all" && agent.status !== state.status) return false;
      if (!query) return true;
      return agent.name.toLowerCase().indexOf(query) !== -1 || agent.email.toLowerCase().indexOf(query) !== -1;
    });
  }

  function filteredRowNotice(agent) {
    return filtered().includes(agent) ? "" : "该客服已不符合当前筛选条件。";
  }

  function statusBadge(status) {
    if (status === "active") {
      return '<span class="inline-flex min-h-6 items-center gap-1.5 rounded-full border border-[var(--accent-line)] bg-[var(--accent-soft)] px-2 text-xs font-semibold whitespace-nowrap text-[var(--accent)]"><span class="size-1.5 rounded-full bg-current"></span>' + esc(tr("已启用")) + "</span>";
    }
    return '<span class="inline-flex min-h-6 items-center gap-1.5 rounded-full border border-[var(--closed-line)] bg-[var(--closed-soft)] px-2 text-xs font-semibold whitespace-nowrap text-[var(--closed)]"><span class="size-1.5 rounded-full bg-current"></span>' + esc(tr("已禁用")) + "</span>";
  }

  function actionButton(label, attrs, tone) {
    var toneClass = tone === "danger"
      ? "text-[var(--danger)] hover:bg-[var(--danger-soft)]"
      : tone === "accent"
        ? "text-[var(--accent-strong)] hover:bg-[var(--accent-soft)]"
        : "text-[var(--ink-2)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)]";
    return '<button type="button" ' + attrs + ' class="inline-flex h-7 items-center justify-center gap-1 rounded-[6px] border border-transparent px-2 text-[12px] font-medium transition-colors duration-[140ms] ' + toneClass + ' disabled:cursor-wait disabled:opacity-60">' + label + "</button>";
  }

  function actionsCell(agent) {
    var busy = state.reenablePending === agent.id;
    var html = actionButton(esc(tr("编辑")), 'data-agent-edit="' + agent.id + '"', "neutral");
    html += actionButton(esc(tr("重置密码")), 'data-agent-password="' + agent.id + '"', "neutral");
    if (agent.status === "active") {
      html += actionButton(esc(tr("禁用")), 'data-agent-disable="' + agent.id + '"', "danger");
    } else {
      html += '<button type="button" data-agent-enable="' + agent.id + '"' + (busy ? " disabled" : "") + ' class="inline-flex h-7 items-center justify-center gap-1 rounded-[6px] border border-transparent px-2 text-[12px] font-medium text-[var(--accent-strong)] transition-colors duration-[140ms] hover:bg-[var(--accent-soft)] disabled:cursor-wait disabled:opacity-60">' + (busy ? icon("loader", "anim-spin text-[12px]") + "<span>" + esc(tr("正在启用…")) + "</span>" : esc(tr("重新启用"))) + "</button>";
    }
    return '<div class="flex flex-wrap items-center gap-1">' + html + "</div>";
  }

  function rowMarkup(agent) {
    return '<tr role="row" data-agent-row data-agent-id="' + agent.id + '" data-status="' + agent.status + '" class="transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--surface-hover)]">' +
      '<td role="cell" class="agent-name-cell h-[68px] border-b border-[var(--line-soft)] px-[14px] py-3 align-middle">' +
        '<span class="flex min-w-0 items-center gap-[9px]">' +
          '<span class="grid size-8 flex-none place-items-center rounded-full bg-[var(--avatar-agent)] text-[11px] font-semibold text-[var(--avatar-agent-ink)]">' + esc(initial(agent.name)) + "</span>" +
          '<span class="grid min-w-0 gap-0.5">' +
            '<span class="text-[13.5px] font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">' + esc(agent.name) + "</span>" +
            '<span class="text-[11px] leading-[1.3] text-[var(--muted)]">' + esc(tr("客服")) + "</span>" +
          "</span>" +
        "</span>" +
      "</td>" +
      '<td role="cell" class="agent-email-cell h-[68px] border-b border-[var(--line-soft)] px-[14px] py-3 align-middle"><span class="text-[13px] leading-[1.5] text-[var(--ink-2)] [overflow-wrap:anywhere]">' + esc(agent.email) + "</span></td>" +
      '<td role="cell" class="agent-status-cell h-[68px] border-b border-[var(--line-soft)] px-[14px] py-3 align-middle">' + statusBadge(agent.status) + "</td>" +
      '<td role="cell" class="agent-actions-cell h-[68px] border-b border-[var(--line-soft)] px-[14px] py-3 align-middle">' + actionsCell(agent) + "</td>" +
    "</tr>";
  }

  function renderAlert() {
    if (!state.alert) {
      el.alert.hidden = true;
      el.alert.className = "";
      el.alert.innerHTML = "";
      return;
    }
    var alert = state.alert;
    var tones = {
      success: { box: "border-[var(--success-line)] bg-[var(--success-soft)]", icon: "check-circle", iconColor: "text-[var(--success)]", titleColor: "text-[var(--success)]" },
      error: { box: "border-[var(--danger-line)] bg-[var(--danger-soft)]", icon: "alert-triangle", iconColor: "text-[var(--danger)]", titleColor: "text-[var(--danger)]" },
      info: { box: "border-[var(--info-line)] bg-[var(--info-soft)]", icon: "info", iconColor: "text-[var(--info)]", titleColor: "text-[var(--info)]" }
    };
    var tone = tones[alert.tone] || tones.info;
    var body = alert.bodyKey ? tr(alert.bodyKey, alert.vars) : "";
    if (alert.extraKey) body = body ? body + " " + tr(alert.extraKey, alert.vars) : tr(alert.extraKey, alert.vars);
    var action = "";
    if (alert.action) {
      if (alert.action.type === "link") {
        action = '<a href="' + esc(alert.action.href) + '" class="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-strong)] underline underline-offset-2 hover:text-[var(--accent-ink)]">' + esc(tr(alert.action.labelKey)) + icon("arrow-right", "text-[13px]") + "</a>";
      } else {
        action = '<button type="button" data-alert-action class="mt-1.5 inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[12px] font-semibold text-[var(--accent-strong)] underline underline-offset-2 hover:text-[var(--accent-ink)]">' + esc(tr(alert.action.labelKey)) + icon("arrow-right", "text-[13px]") + "</button>";
      }
    }
    el.alert.hidden = false;
    el.alert.className = "mb-3 flex items-start gap-2.5 rounded-[10px] border px-3.5 py-3 " + tone.box;
    el.alert.setAttribute("role", alert.tone === "error" ? "alert" : "status");
    el.alert.innerHTML = icon(tone.icon, "mt-px flex-none text-[16px] " + tone.iconColor) +
      '<div class="min-w-0 flex-1">' +
        '<strong class="block text-[12.5px] font-semibold ' + tone.titleColor + '">' + esc(tr(alert.titleKey, alert.vars)) + "</strong>" +
        (body ? '<p class="m-0 mt-0.5 text-[12.5px] leading-[1.55] text-[var(--ink-2)]">' + esc(body) + "</p>" : "") +
        action +
      "</div>" +
      '<button type="button" data-alert-dismiss class="grid size-7 flex-none place-items-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-white/60 hover:text-[var(--ink)]" aria-label="' + esc(tr("关闭")) + '">' + icon("x", "text-[13px]") + "</button>";
    var dismiss = el.alert.querySelector("[data-alert-dismiss]");
    if (dismiss) dismiss.addEventListener("click", function () { state.alert = null; renderAlert(); });
    var actionButtonEl = el.alert.querySelector("[data-alert-action]");
    if (actionButtonEl && alert.action && typeof alert.action.handler === "function") {
      actionButtonEl.addEventListener("click", alert.action.handler);
    }
  }

  function setAlert(tone, titleKey, bodyKey, vars, action, extraKey) {
    state.alert = { tone: tone, titleKey: titleKey, bodyKey: bodyKey, extraKey: extraKey || "", vars: vars || null, action: action || null };
    renderAlert();
  }

  function clearAlert() {
    if (!state.alert) return;
    state.alert = null;
    renderAlert();
  }

  function renderRows() {
    var visible = filtered();
    $$("[data-status-filter]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-status-filter") === state.status));
    });

    el.reset.disabled = state.status === "all" && !state.query.trim();

    if (state.mode === "loading") {
      el.loading.hidden = false;
      el.error.hidden = true;
      el.empty.hidden = true;
      el.tableWrap.hidden = true;
      return;
    }
    el.loading.hidden = true;

    if (state.mode === "error") {
      el.error.hidden = false;
      el.empty.hidden = true;
      el.tableWrap.hidden = true;
      return;
    }
    el.error.hidden = true;

    if (visible.length === 0) {
      el.empty.hidden = false;
      el.tableWrap.hidden = true;
      el.rows.innerHTML = "";
      return;
    }

    el.empty.hidden = true;
    el.tableWrap.hidden = false;
    el.rows.innerHTML = visible.map(rowMarkup).join("");
  }

  function renderAll() {
    renderAlert();
    renderRows();
  }

  function highlightRow(id) {
    var row = el.rows.querySelector('[data-agent-row][data-agent-id="' + id + '"]');
    if (!row) return;
    row.classList.add("agent-row-new");
    window.setTimeout(function () { row.classList.remove("agent-row-new"); }, 1900);
  }

  function focusIfVisible(selector) {
    var target = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (target && document.contains(target) && !target.disabled && target.offsetParent !== null) {
      target.focus();
      return true;
    }
    return false;
  }

  function returnFocus(trigger) {
    if (trigger) focusIfVisible(trigger);
  }

  function clearFieldError(input, errorNode) {
    if (input) input.removeAttribute("aria-invalid");
    if (errorNode) {
      errorNode.hidden = true;
      errorNode.textContent = "";
    }
  }

  function setFieldError(input, errorNode, message) {
    if (input) {
      if (message) {
        input.setAttribute("aria-invalid", "true");
        if (errorNode) input.setAttribute("aria-describedby", errorNode.id);
      } else {
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
      }
    }
    if (errorNode) {
      errorNode.hidden = !message;
      errorNode.textContent = message || "";
    }
  }

  function clearAgentErrors() {
    clearFieldError(el.agentName, el.agentNameError);
    clearFieldError(el.agentEmail, el.agentEmailError);
    clearFieldError(el.agentPassword, el.agentPasswordError);
    el.agentFormError.hidden = true;
    el.agentFormError.textContent = "";
  }

  function emailTaken(email, exceptId) {
    var value = email.trim().toLowerCase();
    if (!value) return false;
    var conflict = agents.some(function (agent) {
      return agent.id !== exceptId && agent.email.toLowerCase() === value;
    });
    if (conflict) return true;
    return RESERVED.some(function (account) { return account.email.toLowerCase() === value; });
  }

  function validateName() {
    var value = el.agentName.value.trim();
    var message = "";
    if (!value) message = tr("请输入客服姓名。");
    else if (value.length > 40) message = tr("姓名不能超过 40 个字符。");
    setFieldError(el.agentName, el.agentNameError, message);
    return !message;
  }

  function validateEmail() {
    var value = el.agentEmail.value.trim();
    var message = "";
    if (!value) message = tr("请输入登录邮箱。");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) message = tr("请输入有效的邮箱地址。");
    else if (emailTaken(value, agentState.mode === "edit" ? agentState.id : null)) message = tr("该登录邮箱已被其他账号使用，请更换邮箱。");
    setFieldError(el.agentEmail, el.agentEmailError, message);
    return !message;
  }

  function validateInitialPassword() {
    var message = el.agentPassword.value.length >= 8 ? "" : tr("请输入至少 8 个字符的初始密码。");
    setFieldError(el.agentPassword, el.agentPasswordError, message);
    return !message;
  }

  function updateAgentChrome() {
    var creating = agentState.mode === "create";
    el.agentTitle.textContent = tr(creating ? "新增客服" : "编辑客服");
    el.agentDesc.textContent = tr(creating ? "创建后，客服可以立即使用这组凭证登录并接收工单。" : "修改登录邮箱会结束该客服的所有现有会话；仅修改姓名不会影响会话。");
    el.agentEmailNote.hidden = creating;
    el.agentPasswordField.hidden = !creating;
    if (agentState.saving) {
      el.agentSave.disabled = true;
      el.agentSave.innerHTML = icon("loader", "anim-spin text-[13px]") + "<span>" + esc(tr(creating ? "正在创建…" : "正在保存…")) + "</span>";
    } else {
      el.agentSave.disabled = false;
      el.agentSave.textContent = tr(creating ? "创建客服" : "保存修改");
    }
  }

  function setAgentSaving(saving) {
    agentState.saving = saving;
    $$("[data-agent-close]", el.agentDialog).forEach(function (button) { button.disabled = saving; });
    updateAgentChrome();
  }

  function openAgentDialog(mode, id, trigger) {
    var agent = id ? findAgent(id) : null;
    if (mode === "edit" && !agent) return;
    clearAlert();
    agentState = { mode: mode, id: agent ? agent.id : null, trigger: trigger || null, saving: false };
    el.agentName.value = agent ? agent.name : "";
    el.agentEmail.value = agent ? agent.email : "";
    el.agentPassword.value = "";
    el.agentPassword.type = "password";
    clearAgentErrors();
    setAgentSaving(false);
    if (el.agentDialog.showModal) el.agentDialog.showModal();
    window.setTimeout(function () { el.agentName.focus(); }, 0);
  }

  function closeAgentDialog() {
    if (agentState.saving) return;
    el.agentDialog.close();
  }

  function submitAgent() {
    if (agentState.saving) return;
    var okName = validateName();
    var okEmail = validateEmail();
    var okPassword = agentState.mode === "create" ? validateInitialPassword() : true;
    if (!okName || !okEmail || !okPassword) {
      el.agentFormError.hidden = false;
      el.agentFormError.textContent = tr("请检查标记的字段后再提交。");
      var first = !okName ? el.agentName : !okEmail ? el.agentEmail : el.agentPassword;
      if (first) first.focus();
      return;
    }
    el.agentFormError.hidden = true;
    setAgentSaving(true);
    var fail = state.failSaveOnce;
    window.setTimeout(function () {
      if (fail) {
        state.failSaveOnce = false;
        setAgentSaving(false);
        el.agentFormError.hidden = false;
        el.agentFormError.textContent = tr("无法保存客服信息。你的输入已保留，请重试。");
        el.agentSave.focus();
        return;
      }
      var creating = agentState.mode === "create";
      var name = el.agentName.value.trim();
      var email = el.agentEmail.value.trim();
      var targetId;
      if (creating) {
        var created = { id: "a-" + Date.now(), name: name, email: email, status: "active", openTickets: 0, ticketIds: [], outcome: "ok" };
        agents.push(created);
        targetId = created.id;
        state.status = "all";
        state.query = "";
        el.search.value = "";
        setAlert("success", "客服已创建", "{name} 已加入客服团队，可以使用初始密码登录。", { name: created.name });
      } else {
        var agent = findAgent(agentState.id);
        if (!agent) { setAgentSaving(false); return; }
        agent.name = name;
        agent.email = email;
        targetId = agent.id;
        setAlert("success", "客服信息已更新", "{name} 的账号信息已更新。", { name: agent.name }, null, filteredRowNotice(agent));
      }
      saveAgents();
      setAgentSaving(false);
      renderAll();
      el.agentDialog.close();
      highlightRow(targetId);
      if (!focusIfVisible('[data-agent-edit="' + targetId + '"]')) el.add.focus();
    }, 850);
  }

  function validateNewPassword() {
    var message = el.passwordNew.value.length >= 8 ? "" : tr("请输入至少 8 个字符的新密码。");
    setFieldError(el.passwordNew, el.passwordNewError, message);
    return !message;
  }

  function validatePasswordConfirm() {
    var message = el.passwordConfirm.value === el.passwordNew.value ? "" : tr("两次输入的密码不一致。");
    setFieldError(el.passwordConfirm, el.passwordConfirmError, message);
    return !message;
  }

  function updatePasswordChrome() {
    var agent = findAgent(passwordState.id);
    el.passwordTitle.textContent = tr("重置登录密码");
    el.passwordDesc.textContent = tr("为 {name} 设置新密码。保存后，该客服的现有会话会立即失效。", { name: agent ? agent.name : "" });
    if (passwordState.saving) {
      el.passwordSave.disabled = true;
      el.passwordSave.innerHTML = icon("loader", "anim-spin text-[13px]") + "<span>" + esc(tr("正在重置…")) + "</span>";
    } else {
      el.passwordSave.disabled = false;
      el.passwordSave.textContent = tr("重置密码");
    }
  }

  function setPasswordSaving(saving) {
    passwordState.saving = saving;
    $$("[data-password-close]", el.passwordDialog).forEach(function (button) { button.disabled = saving; });
    updatePasswordChrome();
  }

  function openPasswordDialog(id, trigger) {
    var agent = findAgent(id);
    if (!agent) return;
    clearAlert();
    passwordState = { id: id, trigger: trigger || null, saving: false };
    el.passwordNew.value = "";
    el.passwordConfirm.value = "";
    el.passwordNew.type = "password";
    el.passwordConfirm.type = "password";
    el.passwordFormError.hidden = true;
    clearFieldError(el.passwordNew, el.passwordNewError);
    clearFieldError(el.passwordConfirm, el.passwordConfirmError);
    setPasswordSaving(false);
    if (el.passwordDialog.showModal) el.passwordDialog.showModal();
    window.setTimeout(function () { el.passwordNew.focus(); }, 0);
  }

  function closePasswordDialog() {
    if (passwordState.saving) return;
    el.passwordDialog.close();
  }

  function submitPassword() {
    if (passwordState.saving) return;
    var okNew = validateNewPassword();
    var okConfirm = validatePasswordConfirm();
    if (!okNew || !okConfirm) {
      el.passwordFormError.hidden = false;
      el.passwordFormError.textContent = tr("请检查标记的字段后再提交。");
      (okNew ? el.passwordConfirm : el.passwordNew).focus();
      return;
    }
    el.passwordFormError.hidden = true;
    setPasswordSaving(true);
    var agent = findAgent(passwordState.id);
    window.setTimeout(function () {
      if (!agent) { setPasswordSaving(false); return; }
      setPasswordSaving(false);
      el.passwordDialog.close();
      el.passwordNew.value = "";
      el.passwordConfirm.value = "";
      setAlert("success", "密码已重置", "已重置 {name} 的密码，现有会话已失效。", { name: agent.name });
      renderAll();
      focusIfVisible('[data-agent-password="' + agent.id + '"]') || el.add.focus();
    }, 750);
  }

  function updateDisableChrome() {
    var agent = findAgent(disableState.id);
    if (!agent) return;
    el.disableName.textContent = agent.name;
    el.disableEmail.textContent = agent.email;
    el.disableAvatar.textContent = initial(agent.name);
    el.disableDesc.textContent = tr("禁用后，{name} 将立即无法登录、失去现有会话，也不再接收新的工单分配。其名下所有未关闭工单会变为未分配；已关闭工单保留原负责人。", { name: agent.name });
    $$("[data-disable-close]", el.disableDialog).forEach(function (button) { button.disabled = disableState.submitting; });
    if (disableState.submitting) {
      el.disableConfirm.disabled = true;
      el.disableConfirm.innerHTML = icon("loader", "anim-spin text-[13px]") + "<span>" + esc(tr("正在禁用…")) + "</span>";
    } else {
      el.disableConfirm.disabled = false;
      el.disableConfirm.textContent = tr("确认禁用");
    }
  }

  function openDisableDialog(id, trigger) {
    var agent = findAgent(id);
    if (!agent || agent.status !== "active") return;
    clearAlert();
    disableState = { id: id, trigger: trigger || null, submitting: false };
    el.disableError.hidden = true;
    el.disableError.textContent = "";
    updateDisableChrome();
    if (el.disableDialog.showModal) el.disableDialog.showModal();
    window.setTimeout(function () {
      var cancel = el.disableDialog.querySelector("footer [data-disable-close]");
      if (cancel) cancel.focus();
    }, 0);
  }

  function storeHandoff(agentName, ticketIds) {
    try {
      var previous = JSON.parse(localStorage.getItem(STORAGE_RELEASED) || "[]");
      var next = Array.isArray(previous) ? previous.slice() : [];
      ticketIds.forEach(function (id) { if (next.indexOf(id) === -1) next.push(id); });
      localStorage.setItem(STORAGE_RELEASED, JSON.stringify(next));
      var handoffs = JSON.parse(localStorage.getItem(STORAGE_HANDOFF) || "{}");
      if (!handoffs || typeof handoffs !== "object" || Array.isArray(handoffs)) handoffs = {};
      ticketIds.forEach(function (id) {
        handoffs[id] = { admin: "苏芮", agent: agentName, at: Date.now() };
      });
      localStorage.setItem(STORAGE_HANDOFF, JSON.stringify(handoffs));
    } catch (error) {
      /* preview storage may be unavailable */
    }
  }

  function confirmDisable() {
    if (disableState.submitting) return;
    var agent = findAgent(disableState.id);
    if (!agent) return;
    disableState.submitting = true;
    el.disableError.hidden = true;
    updateDisableChrome();
    window.setTimeout(function () {
      if (agent.outcome === "fail") {
        disableState.submitting = false;
        updateDisableChrome();
        el.disableError.hidden = false;
        el.disableError.textContent = tr("禁用失败，账号仍保持启用。本次没有更改任何工单或会话，请稍后重试。");
        el.disableConfirm.focus();
        return;
      }
      var released = agent.openTickets || 0;
      var ticketIds = (agent.ticketIds || []).slice();
      agent.status = "disabled";
      agent.openTickets = 0;
      agent.ticketIds = [];
      if (released > 0) storeHandoff(agent.name, ticketIds);
      saveAgents();
      disableState.submitting = false;
      updateDisableChrome();
      el.disableDialog.close();
      setAlert(
        "success",
        "已禁用 {name}",
        released > 0
          ? "实际释放 {n} 张工单，已进入未分配列表。该账号的现有会话已结束。"
          : "实际释放 0 张工单。该账号名下没有未关闭工单，现有会话已结束。",
        { name: agent.name, n: released },
        { type: "link", labelKey: "查看未分配工单", href: "desk-tickets.html#unassigned" },
        filteredRowNotice(agent)
      );
      renderAll();
      focusIfVisible('[data-agent-enable="' + agent.id + '"]') || el.add.focus();
    }, 900);
  }

  function reenable(id, trigger) {
    var agent = findAgent(id);
    if (!agent || agent.status !== "disabled" || state.reenablePending) return;
    clearAlert();
    state.reenablePending = id;
    renderAll();
    if (trigger) trigger.disabled = true;
    window.setTimeout(function () {
      if (agent.outcome === "reenable-fail" && !state.reenableFailedOnce[agent.id]) {
        state.reenableFailedOnce[agent.id] = true;
        state.reenablePending = null;
        setAlert("error", "重新启用 {name} 失败", "重新启用失败，账号仍保持禁用。请稍后重试。", { name: agent.name });
        renderAll();
        focusIfVisible('[data-agent-enable="' + agent.id + '"]');
        return;
      }
      agent.status = "active";
      state.reenablePending = null;
      saveAgents();
      setAlert(
        "success",
        "已重新启用 {name}",
        "该客服可以重新登录并接收新工单；此前释放的工单保持当前分配。",
        { name: agent.name },
        { type: "button", labelKey: "查看已启用客服", handler: function () { state.status = "active"; renderAll(); focusIfVisible('[data-status-filter="active"]'); } },
        filteredRowNotice(agent)
      );
      renderAll();
      focusIfVisible('[data-agent-disable="' + agent.id + '"]') || el.add.focus();
    }, 750);
  }

  function resetFilters() {
    state.status = "all";
    state.query = "";
    el.search.value = "";
    renderAll();
    el.search.focus();
  }

  function startInitialLoad() {
    if (DEMO_MODE) {
      renderAll();
      return;
    }
    state.mode = "loading";
    renderAll();
    window.setTimeout(function () {
      state.mode = "ready";
      renderAll();
    }, 550);
  }

  function resetPrototypeData() {
    try {
      localStorage.removeItem(STORAGE_AGENTS);
      localStorage.removeItem(STORAGE_RELEASED);
      localStorage.removeItem(STORAGE_HANDOFF);
    } catch (error) {
      /* preview storage may be unavailable */
    }
    location.reload();
  }

  function retryLoad() {
    state.mode = "loading";
    renderAll();
    window.setTimeout(function () {
      state.mode = "ready";
      renderAll();
      el.search.focus();
    }, 700);
  }

  function cache() {
    el.alert = $("#page-alert");
    el.loading = $("#agent-loading");
    el.error = $("#agent-error");
    el.empty = $("#agent-empty");
    el.tableWrap = $("#agent-table-wrap");
    el.rows = $("#agent-rows");
    el.search = $("#agent-search");
    el.reset = $("#agent-reset");
    el.add = $("#agent-add");
    el.agentDialog = $("#agent-dialog");
    el.agentForm = $("#agent-form");
    el.agentTitle = $("#agent-dialog-title");
    el.agentDesc = $("#agent-dialog-desc");
    el.agentFormError = $("#agent-form-error");
    el.agentName = $("#agent-name");
    el.agentNameError = $("#agent-name-error");
    el.agentEmail = $("#agent-email");
    el.agentEmailError = $("#agent-email-error");
    el.agentEmailNote = $("#agent-email-note");
    el.agentPasswordField = $("#agent-password-field");
    el.agentPassword = $("#agent-password");
    el.agentPasswordError = $("#agent-password-error");
    el.agentSave = $("#agent-save");
    el.passwordDialog = $("#password-dialog");
    el.passwordForm = $("#password-form");
    el.passwordTitle = $("#password-dialog-title");
    el.passwordDesc = $("#password-dialog-desc");
    el.passwordFormError = $("#password-form-error");
    el.passwordNew = $("#password-new");
    el.passwordNewError = $("#password-new-error");
    el.passwordConfirm = $("#password-confirm");
    el.passwordConfirmError = $("#password-confirm-error");
    el.passwordSave = $("#password-save");
    el.disableDialog = $("#disable-dialog");
    el.disableError = $("#disable-error");
    el.disableName = $("#disable-name");
    el.disableEmail = $("#disable-email");
    el.disableAvatar = $("#disable-avatar");
    el.disableDesc = $("#disable-dialog-desc");
    el.disableConfirm = $("#disable-confirm");
  }

  function bind() {
    el.add.addEventListener("click", function () { openAgentDialog("create", null, el.add); });

    el.search.addEventListener("input", function () {
      state.query = el.search.value;
      renderAll();
    });

    $$("[data-status-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.status = button.getAttribute("data-status-filter");
        renderAll();
        button.focus();
      });
    });

    el.reset.addEventListener("click", resetFilters);
    $$("[data-clear-filters]").forEach(function (button) { button.addEventListener("click", resetFilters); });
    $$("[data-retry-load]").forEach(function (button) { button.addEventListener("click", retryLoad); });
    $$("[data-reset-prototype]").forEach(function (button) { button.addEventListener("click", resetPrototypeData); });

    el.rows.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var edit = target.closest("[data-agent-edit]");
      if (edit) { openAgentDialog("edit", edit.getAttribute("data-agent-edit"), edit); return; }
      var password = target.closest("[data-agent-password]");
      if (password) { openPasswordDialog(password.getAttribute("data-agent-password"), password); return; }
      var disable = target.closest("[data-agent-disable]");
      if (disable) { openDisableDialog(disable.getAttribute("data-agent-disable"), disable); return; }
      var enable = target.closest("[data-agent-enable]");
      if (enable) { reenable(enable.getAttribute("data-agent-enable"), enable); }
    });

    el.agentForm.addEventListener("submit", function (event) { event.preventDefault(); submitAgent(); });
    el.agentName.addEventListener("blur", validateName);
    el.agentEmail.addEventListener("blur", validateEmail);
    el.agentPassword.addEventListener("blur", function () { if (agentState.mode === "create") validateInitialPassword(); });
    [el.agentName, el.agentEmail, el.agentPassword].forEach(function (input) {
      input.addEventListener("input", function () {
        if (input === el.agentName) clearFieldError(el.agentName, el.agentNameError);
        if (input === el.agentEmail) clearFieldError(el.agentEmail, el.agentEmailError);
        if (input === el.agentPassword) clearFieldError(el.agentPassword, el.agentPasswordError);
        el.agentFormError.hidden = true;
      });
    });
    $$("[data-agent-close]", el.agentDialog).forEach(function (button) { button.addEventListener("click", closeAgentDialog); });
    el.agentDialog.addEventListener("cancel", function (event) { if (agentState.saving) event.preventDefault(); });
    el.agentDialog.addEventListener("click", function (event) { if (event.target === el.agentDialog) closeAgentDialog(); });
    el.agentDialog.addEventListener("close", function () { returnFocus(agentState.trigger); });

    el.passwordForm.addEventListener("submit", function (event) { event.preventDefault(); submitPassword(); });
    el.passwordNew.addEventListener("blur", validateNewPassword);
    el.passwordConfirm.addEventListener("blur", validatePasswordConfirm);
    [el.passwordNew, el.passwordConfirm].forEach(function (input) {
      input.addEventListener("input", function () {
        if (input === el.passwordNew) clearFieldError(el.passwordNew, el.passwordNewError);
        if (input === el.passwordConfirm) clearFieldError(el.passwordConfirm, el.passwordConfirmError);
        el.passwordFormError.hidden = true;
      });
    });
    $$("[data-password-close]", el.passwordDialog).forEach(function (button) { button.addEventListener("click", closePasswordDialog); });
    el.passwordDialog.addEventListener("cancel", function (event) { if (passwordState.saving) event.preventDefault(); });
    el.passwordDialog.addEventListener("click", function (event) { if (event.target === el.passwordDialog) closePasswordDialog(); });
    el.passwordDialog.addEventListener("close", function () {
      el.passwordNew.value = "";
      el.passwordConfirm.value = "";
      returnFocus(passwordState.trigger);
    });

    $$("[data-disable-close]", el.disableDialog).forEach(function (button) {
      button.addEventListener("click", function () {
        if (disableState.submitting) return;
        el.disableDialog.close();
      });
    });
    el.disableConfirm.addEventListener("click", confirmDisable);
    el.disableDialog.addEventListener("cancel", function (event) { if (disableState.submitting) event.preventDefault(); });
    el.disableDialog.addEventListener("click", function (event) {
      if (event.target === el.disableDialog && !disableState.submitting) el.disableDialog.close();
    });
    el.disableDialog.addEventListener("close", function () { returnFocus(disableState.trigger); });

    if (window.ODI18N && window.ODI18N.onChange) {
      window.ODI18N.onChange(function () {
        renderAll();
        updateAgentChrome();
        updatePasswordChrome();
        updateDisableChrome();
      });
    }
  }

  function init() {
    cache();
    bind();
    startInitialLoad();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
