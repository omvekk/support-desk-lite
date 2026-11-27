(function () {
  "use strict";

  function tr(text, vars) { return window.ODI18N && window.ODI18N.t ? window.ODI18N.t(text, vars) : text; }

  function readReleased() {
    try {
      var raw = localStorage.getItem("odk-released-tickets");
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function readHandoff(ticket) {
    try {
      var map = JSON.parse(localStorage.getItem("odk-handoff") || "null");
      if (!map || typeof map !== "object" || Array.isArray(map)) return null;
      return map[ticket] || null;
    } catch (error) {
      return null;
    }
  }

  function ticketIdOf(row) {
    var link = row.querySelector("td a");
    return link ? link.textContent.trim() : "";
  }

  function markTicketRows() {
    var released = readReleased();
    var rows = document.querySelectorAll("[data-ticket-row]");
    Array.prototype.forEach.call(rows, function (row) {
      if (released.indexOf(ticketIdOf(row)) === -1) return;
      row.setAttribute("data-assignee", "none");
      var cells = row.querySelectorAll("td");
      var assigneeCell = cells[6];
      if (!assigneeCell) return;
      var label = assigneeCell.querySelector("[data-handoff-unassigned]");
      if (!label) {
        assigneeCell.innerHTML = '<span data-handoff-unassigned class="text-[13px] text-[var(--muted)]"></span>';
        label = assigneeCell.querySelector("[data-handoff-unassigned]");
      }
      label.textContent = tr("未分配");
    });
    if (location.hash === "#unassigned") {
      var select = document.getElementById("ticket-filter-assignee");
      if (select) select.value = "none";
    }
  }

  function markDetail() {
    var ticket = document.body.getAttribute("data-ticket") || "";
    var released = readReleased();
    if (!ticket || released.indexOf(ticket) === -1) return;
    var select = document.getElementById("ticket-assignee");
    if (select) select.value = "none";
    var handoff = readHandoff(ticket);
    var event = document.getElementById("handoff-event");
    if (!event) return;
    event.hidden = false;
    var text = event.querySelector("[data-handoff-text]");
    if (text) {
      var admin = handoff && handoff.admin ? handoff.admin : "苏芮";
      var agent = handoff && handoff.agent ? handoff.agent : "陈牧";
      text.textContent = tr("{admin} 将负责人从 {agent} 释放为未分配 · 原因：账号已禁用", { admin: admin, agent: agent });
    }
  }

  function apply() {
    if (document.getElementById("agent-rows")) return;
    if (document.getElementById("ticket-filter-assignee")) markTicketRows();
    if (document.getElementById("ticket-assignee")) markDetail();
  }

  if (window.ODI18N && window.ODI18N.onChange) window.ODI18N.onChange(apply);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", apply);
  } else {
    apply();
  }
})();
