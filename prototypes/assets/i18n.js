(function () {
  "use strict";

  var EN = {
    "Support Desk Lite 工作台": "Support Desk Lite workspace",
    "Support Desk Lite 客户门户": "Support Desk Lite customer portal",
    "Support Desk Lite 原型入口": "Support Desk Lite prototype entry",
    "工作台": "Workspace",
    "工作台导航": "Workspace navigation",
    "客户门户导航": "Customer portal navigation",
    "面包屑": "Breadcrumb",
    "工单": "Tickets",
    "概览": "Overview",
    "文章": "Articles",
    "分类管理": "Categories",
    "知识库导航": "Knowledge base navigation",
    "虚构演示数据": "Fictional demo data",
    "虚构演示数据 · 无公开注册 · 公开部署默认只读": "Fictional demo data · No public sign-up · Public deployments are read-only by default",
    "工单、客户与 AI 内容仅用于设计评审，不代表真实业务数据。": "Tickets, customers, and AI content are for design review only and do not represent real business data.",
    "Northwind 支持中心": "Northwind Support Center",
    "演示数据": "Demo data",
    "Admin · 完整模式": "Admin · Full mode",
    "Admin · 全部范围": "Admin · All tickets",
    "Agent · 我的工单": "Agent · My tickets",
    "退出登录": "Sign out",
    "打开导航": "Open navigation",
    "公开只读演示。": "Public read-only demo.",
    "公开只读演示：": "Public read-only demo:",
    "你可以筛选并浏览所有已授权的演示工单；创建、回复与状态变更均不可用。": "You can filter and browse all authorized demo tickets; creating, replying, and status changes are unavailable.",
    "你可以查看自己的工单与公开对话；创建工单、回复与确认解决均不可用。": "You can view your own tickets and public conversations; creating tickets, replying, and confirming resolution are unavailable.",
    "当前部署不允许创建工单，表单已停用。你可以返回工单列表浏览已有演示数据。": "Creating tickets is not allowed in this deployment; the form is disabled. Return to the ticket list to browse existing demo data.",
    "你可以查看公开对话与工单状态，但回复与确认解决不可用。登录、退出与演示账号切换不受影响。": "You can view public conversations and ticket status, but replies and resolution confirmation are unavailable. Sign-in, sign-out, and demo account switching are unaffected.",
    "你可以浏览工单与对话，但创建、回复、内部备注、状态变更、分配与 AI 重分析均不可用。这是部署配置的表现，不是权限缺失。": "You can browse tickets and conversations, but creation, replies, internal notes, status changes, assignment, and AI re-analysis are unavailable. This reflects deployment configuration, not missing permissions.",
    "查看说明": "View details",
    "公开只读演示：业务写入已被禁用。": "Public read-only demo: writes are disabled.",
    "公开只读演示：回复与确认已停用。": "Public read-only demo: replies and confirmation are disabled.",
    "公开只读演示：消息编辑器已停用。": "Public read-only demo: the message editor is disabled.",
    "公开部署只允许读取已授权的数据；登录、退出与演示账号切换不受影响。": "Public deployments only allow reading authorized data; sign-in, sign-out, and demo account switching are unaffected.",

    "共 {n} 张工单 · {m} 张等待处理 · 最近更新优先": "{n} tickets · {m} awaiting action · Most recently updated",
    "仅显示分配给你的 {n} 张工单 · 最近更新优先": "Only the {n} tickets assigned to you · Most recently updated",
    "仅显示已授权范围": "Authorized scope only",
    "全部工单": "All tickets",
    "未分配": "Unassigned",
    "搜索编号、标题或客户": "Search ID, subject, or customer",
    "搜索工单编号、标题或客户": "Search ticket ID, subject, or customer",
    "全部": "All",
    "工单列表": "Ticket list",
    "主题": "Subject",
    "客户": "Customer",
    "分类": "Category",
    "优先级": "Priority",
    "状态": "Status",
    "待处理": "Open",
    "进行中": "In Progress",
    "待客户回复": "Waiting Customer",
    "已解决": "Resolved",
    "已关闭": "Closed",
    "负责人": "Assignee",
    "更新时间": "Updated",
    "技术故障": "Technical issue",
    "账户与登录": "Account & login",
    "账单与支付": "Billing & payments",
    "功能建议": "Feature request",
    "功能使用": "Product usage",
    "其他": "Other",
    "高": "High",
    "中": "Medium",
    "低": "Low",
    "显示": "Showing",
    "/ 10 张工单": "/ 10 tickets",
    "按更新时间": "By updated time",
    "没有符合条件的工单": "No matching tickets",
    "试试清除搜索词，或切换到「全部工单」查看当前范围内的所有工单。": "Try clearing the search or switching to “All tickets” to see every ticket in the current scope.",
    "清除筛选": "Clear filters",
    "概览为 P1 范围，本次原型聚焦 P0 工单流程。": "Overview is P1 scope; this prototype focuses on the P0 ticket flow.",
    "仅显示分配给我的工单": "Only tickets assigned to me",

    "回复客户": "Reply to customer",
    "复制链接": "Copy link",
    "工单链接已复制到剪贴板。": "Ticket link copied to clipboard.",
    "无法访问剪贴板，请手动复制地址栏链接。": "Clipboard unavailable. Copy the address bar link manually.",
    "对话": "Conversation",
    "4 条消息 · 含 1 条内部备注": "4 messages · 1 internal note",
    "{n} 条消息 · 含 {m} 条内部备注": "{n} messages · {m} internal notes",
    "客户不可见内部备注": "Internal notes hidden from customer",
    "工单已创建，自动分配给陈牧": "Ticket created and auto-assigned to 陈牧",
    "工单已创建，自动分配给许知远": "Ticket created and auto-assigned to 许知远",
    "陈牧将状态更新为进行中": "陈牧 changed status to In Progress",
    "陈牧将状态更新为已解决": "陈牧 changed status to Resolved",
    "许知远将状态更新为进行中": "许知远 changed status to In Progress",
    "内部备注 · 仅客服可见": "Internal note · Agents only",
    "公开回复": "Public reply",
    "内部备注": "Internal note",
    "回复内容": "Reply content",
    "客户与客服均可见": "Visible to customer and agents",
    "仅客服可见，不会发送给客户": "Agents only; never sent to the customer",
    "发送回复": "Send reply",
    "添加备注": "Add note",
    "更多发送方式": "More send options",
    "发送公开回复并同时更新状态": "Send a public reply and update status",
    "发送并标记待客户回复": "Send and mark Waiting Customer",
    "发送并标记已解决": "Send and mark resolved",
    "回复客户。发送后将通过公开回复对客户可见。": "Reply to the customer. Your message will be visible as a public reply.",
    "记录给同事的内部信息，客户永远不可见。": "Record internal information for teammates. Customers never see it.",
    "请先输入回复内容。进入待客户回复或已解决也需要一条公开回复。": "Enter a reply first. Entering Waiting Customer or Resolved also requires a public reply.",
    "请先输入备注内容。": "Enter a note first.",
    "发送中…": "Sending…",
    "添加中…": "Adding…",
    "内部备注已添加，客户不可见。": "Internal note added. Customers cannot see it.",
    "公开回复已发送给客户。": "Public reply sent to the customer.",
    "回复已发送，工单进入待客户回复。": "Reply sent. The ticket is now Waiting Customer.",
    "回复已发送，工单标记为已解决。": "Reply sent. The ticket is marked resolved.",
    "状态由 {from} 更新为 {to}": "Status changed from {from} to {to}",
    "工单状态已更新为 {status}。": "Ticket status updated to {status}.",
    "进入「待客户回复」前需要发送一条公开回复。": "A public reply is required before entering Waiting Customer.",
    "标记「已解决」前需要发送一条公开回复。": "A public reply is required before marking the ticket resolved.",
    "工单信息": "Ticket details",
    "工单属性与 AI 辅助": "Ticket properties & AI assistance",
    "工单视图": "Ticket view",
    "消息类型": "Message type",
    "来源：客户门户": "Source: Customer portal",
    "高优先级": "High priority",
    "Agent · 公开回复": "Agent · Public reply",
    "更改即保存": "Changes save automatically",
    "已关闭 · 只读": "Closed · read-only",
    "工单分类": "Ticket category",
    "工单优先级": "Ticket priority",
    "工单状态": "Ticket status",
    "工单编号": "Ticket ID",
    "创建时间": "Created",
    "进入待客户回复或已解决时需要发送公开回复。": "Sending a reply is required to enter Waiting Customer or Resolved.",
    "只有 Admin 可以重新分配负责人。": "Only Admins can reassign the ticket.",
    "分类与优先级分别确认；人工确认后 AI 不再自动覆盖，但仍可手动修改。": "Category and priority are confirmed separately. Once confirmed, AI no longer overwrites them, but you can still edit them.",
    "低 · Low": "Low",
    "中 · Medium": "Medium",
    "高 · High": "High",
    "AI 辅助": "AI assistant",
    "完成于 {time}": "Completed {time}",
    "等待处理": "Pending",
    "正在分析": "Analyzing",
    "分析失败": "Analysis failed",
    "建议字段": "Suggested fields",
    "新建工单默认「其他 / 中 · Medium」，两项均未确认；分析完成会自动更新尚未人工确认的正式字段，人工确认后不再覆盖。": "New tickets default to “Other / Medium” with both fields unconfirmed. When analysis completes, unconfirmed fields are updated automatically; confirmed fields are never overwritten.",
    "问题摘要": "Issue summary",
    "建议回复": "Suggested reply",
    "填入回复": "Insert into reply",
    "不会自动发送": "Won't be sent automatically",
    "仅基于标题与初始描述生成，后续回复与内部备注不参与分析。": "Generated only from the subject and initial description; later replies and internal notes are not analyzed.",
    "建议值不会直接发送给客户；只有你手动发送，客户才会收到回复。": "Suggestions are never sent automatically; the customer only receives a reply when you send it.",
    "分析最终失败": "Analysis failed after retries",
    "连续 2 次尝试后仍未完成，最近一次为模型服务超时。工单本身未受影响，可以手动重新发起分析。": "Two attempts did not complete; the latest failed with a model service timeout. The ticket itself is unaffected, and you can start a new analysis manually.",
    "重新分析": "Re-run analysis",
    "失败于 {time}": "Failed {time}",
    "仅当前负责人与 Admin 可以查看失败原因并发起重新分析；关闭后的工单不可重试。": "Only the current assignee and Admins can view the failure reason and re-run analysis; closed tickets cannot be retried.",
    "正在分析工单…": "Analyzing ticket…",
    "读取标题与初始描述": "Reading subject and initial description",
    "生成分类与优先级建议": "Generating category and priority suggestions",
    "整理摘要与回复草稿": "Preparing summary and reply draft",
    "最多自动尝试 2 次；失败后可手动重新分析。": "Up to 2 automatic attempts; re-run manually after a failure.",
    "等待 Worker 处理": "Waiting for worker",
    "分析任务已入队。AI 运行不会阻塞工单创建，也不会改变工单状态。": "The analysis job is queued. AI processing does not block ticket creation or change ticket status.",
    "状态：pending · 通常几秒内开始处理。": "Status: pending · usually starts within seconds.",
    "这张工单已关闭。": "This ticket is closed.",
    "已关闭是终态，无法回复、添加内部备注、修改分类或优先级、重新分配，也不能重新发起 AI 分析。如果客户有新问题，请引导客户创建新工单。": "Closed is a final state. You cannot reply, add internal notes, change the category or priority, reassign the ticket, or re-run AI analysis. If the customer has a new issue, ask them to create a new ticket.",
    "AI 已自动写入": "AI wrote this automatically",
    "已人工确认": "Manually confirmed",
    "待人工确认": "Awaiting human confirmation",
    "待人工确认 · 只读模式不可操作": "Awaiting human confirmation · Read-only in this mode",
    "AI 不再覆盖，仍可手动修改": "AI will no longer overwrite this; you can still edit it",
    "与 AI 建议不同": "Differs from AI suggestion",
    "未人工确认": "Not manually confirmed",
    "未人工确认 · 只读模式不可操作": "Not manually confirmed · Read-only in this mode",
    "等待 AI 分析": "Awaiting AI analysis",
    "AI 分析失败，字段保留当前值": "AI analysis failed; current values kept",
    "工单已关闭": "Ticket closed",
    "字段只读": "Read-only field",
    "已人工确认，字段只读": "Manually confirmed · Read-only field",
    "确认": "Confirm",
    "确认当前值": "Confirm current value",
    "确认分类": "Confirm category",
    "确认优先级": "Confirm priority",
    "确认当前分类值": "Confirm current category value",
    "确认当前优先级值": "Confirm current priority value",
    "确认{field}": "Confirm {field}",
    "确认当前{field}值": "Confirm current {field} value",
    "已确认{field}为「{value}」，AI 不会再自动覆盖。": "Confirmed {field} as “{value}”. AI will no longer overwrite it.",
    "已将{field}保存为「{value}」，AI 不会再覆盖该字段。仍可手动修改。": "Saved {field} as “{value}”. AI will no longer overwrite this field; you can still edit it.",
    "已重新分配。原负责人将立即失去该工单的访问权限。": "Reassigned. The previous assignee immediately loses access to this ticket.",
    "已取消分配，工单回到未分配队列。": "Assignment removed. The ticket is back in the unassigned queue.",
    "AI 分析已完成，未确认字段已同步。": "AI analysis complete. Unconfirmed fields were updated.",
    "AI 分析已完成，人工确认的字段保持不变。": "AI analysis complete. Manually confirmed fields were left unchanged.",
    "已提交重新分析，自动重试最多 2 次。": "Re-analysis submitted; up to 2 automatic retries.",
    "AI 建议已填入编辑器，请检查后手动发送。": "AI suggestion inserted into the editor. Review it before sending.",
    "客户已确认解决，工单关闭": "Customer confirmed resolution; ticket closed",
    "客户确认解决，工单关闭": "Customer confirmed resolution; ticket closed",
    "只读模式无法确认字段，请使用完整模式。": "Fields cannot be confirmed in read-only mode. Use full mode.",

    "我的工单": "My tickets",
    "我的工单 · Support Desk Lite": "My tickets · Support Desk Lite",
    "创建工单 · Support Desk Lite": "New ticket · Support Desk Lite",
    "工单 · Support Desk Lite": "Tickets · Support Desk Lite",
    "张工单 ·": "tickets ·",
    "张等待你的回复": "waiting for your reply",
    "创建工单": "New ticket",
    "按状态筛选": "Filter by status",
    "客服 陈牧 已回复": "Agent 陈牧 replied",
    "需要你的回复": "Needs your reply",
    "客服 陈牧 在等你确认席位数量": "Agent 陈牧 is waiting for you to confirm the seat count",
    "客服 陈牧 已标记解决": "Agent 陈牧 marked this resolved",
    "请确认问题是否已解决": "Please confirm whether the issue is resolved",
    "已提交，等待客服处理": "Submitted, awaiting agent",
    "已确认解决": "Confirmed resolved",
    "这个状态下没有工单": "No tickets in this status",
    "切换到「全部」可以查看你提交过的所有工单。": "Switch to “All” to see every ticket you’ve submitted.",
    "查看全部工单": "View all tickets",
    "刚刚提交，等待客服处理": "Just submitted, awaiting agent",
    "更新于 刚刚": "Updated just now",
    "刚刚": "Just now",

    "返回我的工单": "Back to my tickets",
    "← 返回我的工单": "← Back to my tickets",
    "描述你遇到的问题，客服会在收到后尽快查看。不需要自己选择分类、优先级或负责人。": "Describe the issue and an agent will review it as soon as possible. You don’t need to choose a category, priority, or assignee.",
    "问题详情": "Issue details",
    "约 2 分钟": "About 2 minutes",
    "请检查": "Please check",
    "标题": "Subject",
    "与": "and",
    "问题描述": "Description",
    "问题标题": "Subject",
    "用一句话说明问题，方便客服快速定位。": "Summarize the issue in one sentence so agents can locate it quickly.",
    "例如：导出月度报表时提示 504 超时": "e.g. 504 timeout when exporting the monthly report",
    "不需要包含密码、支付信息或完整身份证号。": "Do not include passwords, payment details, or full ID numbers.",
    "请描述你做了什么、看到了什么提示，以及问题发生的时间。如果方便，也可以补充账号类型或浏览器信息。": "Describe what you did, what message you saw, and when it happened. If possible, include your account type or browser.",
    "提交后，工单会自动分配给当班客服，并由 AI 生成仅供客服参考的分类、优先级与回复草稿。AI 不会自动回复你，也不会代替客服做决定。": "After submission, the ticket is assigned to an agent on duty, and AI prepares category, priority, and reply suggestions for the agent only. AI never replies to you automatically or makes decisions for the agent.",
    "取消": "Cancel",
    "提交工单": "Submit ticket",
    "提交后会发生什么": "What happens next",
    "自动分配客服": "Automatic assignment",
    "工单按固定轮询顺序分配给一位在岗客服，你不需要选择负责人。": "Tickets are assigned to an agent on duty in rotation; you don’t choose an assignee.",
    "AI 辅助客服理解问题": "AI helps agents understand the issue",
    "AI 只根据标题与初始描述生成建议，客户看不到分析内容。": "AI generates suggestions only from the subject and initial description; customers never see the analysis.",
    "在同一个工单里沟通": "Keep the conversation in one ticket",
    "客服的公开回复会显示在工单详情中，状态也会随处理进展更新。": "Agent replies appear in the ticket details, and the status updates as work progresses.",
    "隐私说明": "Privacy",
    "内部备注只有客服团队可见，不会出现在你的工单详情中。公开部署的演示数据由虚构内容组成，请勿提交真实敏感信息。": "Internal notes are visible only to the support team and never appear in your ticket details. Demo data in public deployments is fictional; never submit real sensitive information.",
    "工单已创建": "Ticket created",
    "客服会尽快查看，后续沟通都会显示在这张工单下。": "An agent will review it shortly; all follow-ups will appear in this ticket.",
    "查看工单详情": "View ticket",
    "原型提示：新工单只保存在当前浏览器会话中，不会写入真实数据库。": "Prototype note: the new ticket is stored only in this browser session and is not written to a real database.",
    "请填写问题标题。": "Enter a subject.",
    "标题至少需要 4 个字符，便于客服快速定位问题。": "Use at least 4 characters so agents can identify the issue quickly.",
    "请描述你遇到的问题。": "Describe the issue you're facing.",
    "描述至少需要 10 个字符，请补充出现问题的步骤或提示。": "Use at least 10 characters; include the steps or the message you saw.",
    "还有 {n} 项需要检查。": "{n} fields need attention.",
    "正在创建…": "Creating…",
    "工单已创建，正在等待客服处理。": "Ticket created. An agent will review it shortly.",

    "创建于 {date}": "Created {date}",
    "工单 {id} · Support Desk Lite": "Ticket {id} · Support Desk Lite",
    "客服已将问题标记为已解决，等待你确认": "The agent marked this resolved. Please confirm.",
    "客服正在处理": "Agent is working on it",
    "客服在等待你的回复": "Agent is waiting for your reply",
    "工单已关闭，只读": "Ticket closed · read-only",
    "你已确认解决，工单已关闭": "You confirmed resolution; the ticket is closed",
    "你的回复已发送，客服重新开始处理": "Reply sent. The agent has resumed work.",
    "确认已解决": "Confirm resolved",
    "客服已将问题标记为已解决。": "The agent marked this issue as resolved.",
    "如果问题确实解决了，确认后工单会关闭并进入只读；如果仍有问题，也可以直接回复，工单会重新进入处理中。": "If the issue is resolved, confirming will close the ticket and make it read-only. If you still need help, reply directly and the ticket will return to progress.",
    "公开对话": "Public conversation",
    "只有你和客服能看到这里的消息": "Only you and the agent can see messages here",
    "还有问题？回复客服，工单会重新进入处理中。": "Still need help? Reply to reopen the ticket.",
    "回复客服，补充信息或继续沟通。": "Reply to add information or continue the conversation.",
    "仅公开回复，客户与客服均可见": "Public reply only · Visible to you and the agent",
    "请先输入回复内容。": "Enter a reply first.",
    "已关闭是终态，无法继续回复或重新打开。如果遇到新问题，请创建一张新工单。": "Closed is a final state. You cannot reply or reopen it. If you have a new issue, create a new ticket.",
    "你仍然可以查看公开对话与工单状态；登录、退出与账号切换保持可用。": "You can still view public conversations and ticket status; sign-in, sign-out, and account switching remain available.",
    "编号": "ID",
    "最近更新": "Updated",
    "你只能看到自己的工单与公开回复。内部备注和 AI 分析不会出现在客户门户。": "You can only see your own tickets and public replies. Internal notes and AI analysis never appear in the customer portal.",
    "确认问题已解决？": "Confirm the issue is resolved?",
    "确认后，工单会进入": "After confirming, the ticket enters the",
    "终态并变为只读。这个操作不能撤销；如果以后遇到新问题，需要创建新的工单。": "final state and becomes read-only. This cannot be undone; create a new ticket for future issues.",
    "再想想": "Not yet",
    "确认关闭": "Confirm close",
    "你已确认解决，工单关闭": "You confirmed resolution; the ticket is closed",
    "工单重新进入进行中": "Ticket re-entered In Progress",
    "工单已关闭。感谢你的确认。": "Ticket closed. Thanks for confirming.",
    "回复已发送，工单重新进入处理中。": "Reply sent. The ticket is back in progress.",
    "回复已发送给客服。": "Reply sent to the agent.",
    "客服于今天 10:42 标记为已解决": "The agent marked this resolved today at 10:42",

    "登录": "Sign in",
    "登录 · Support Desk Lite": "Sign in · Support Desk Lite",
    "把每一次求助，": "Turn every request",
    "变成": "into",
    "可追踪的进展": "trackable progress",
    "一个轻量工单系统：客户提交问题，客服在同一处处理对话、内部协作与 AI 建议。没有复杂流程配置，只有清晰的状态和可靠的权限边界。": "A lightweight ticketing system: customers submit issues, and agents handle conversations, internal collaboration, and AI suggestions in one place. No complex workflow configuration—just clear statuses and reliable permission boundaries.",
    "完整生命周期": "Full lifecycle",
    "从待处理到已关闭，每一次状态变化都有明确的业务规则。": "Every status change from Open to Closed follows explicit business rules.",
    "公开回复与内部备注隔离": "Public replies and internal notes stay separate",
    "客户只能看到公开消息，内部讨论留在工作台。": "Customers only see public messages; internal discussion stays in the workspace.",
    "AI 只做建议": "AI only suggests",
    "分类、优先级与回复草稿由客服确认，AI 不会自动发送。": "Agents confirm categories, priorities, and reply drafts; AI never sends on its own.",
    "统一登录": "Unified sign-in",
    "进入 Support Desk Lite": "Sign in to Support Desk Lite",
    "选择下方演示身份，自动填入账号信息。不同角色会进入对应的客户门户或客服工作台。": "Choose a demo identity below to fill in credentials automatically. Each role opens the matching customer portal or agent workspace.",
    "邮箱": "Email",
    "密码": "Password",
    "输入演示密码": "Enter demo password",
    "显示密码": "Show password",
    "隐藏密码": "Hide password",
    "选择演示身份后会自动填入演示密码。": "Selecting a demo identity fills in the demo password.",
    "演示账号": "Demo accounts",
    "登录、退出与账号切换保持可用；工单创建、回复、状态变更与 AI 重分析会被禁用。你可以": "Sign-in, sign-out, and account switching remain available; ticket creation, replies, status changes, and AI re-analysis are disabled. You can",
    "以只读模式预览登录": "preview sign-in in read-only mode",
    "，真实限制由服务端配置执行。": "; actual restrictions are enforced by server configuration.",
    "请输入邮箱和密码。": "Enter your email and password.",
    "演示环境仅支持下方预置账号，请选择一个演示身份。": "This demo only supports the preset accounts below. Choose a demo identity.",
    "正在登录…": "Signing in…",

    "Support Desk Lite · 原型评审": "Support Desk Lite · Prototype review",
    "一套可信、可追踪的": "A trustworthy, trackable",
    "AI 辅助工单流程": "AI-assisted ticket workflow",
    "基于已确认的 MVP 范围，把客户门户与内部工作台放在同一套视觉语言里。这一次先完成 P0 核心流程，重点评审工单详情、公开回复与内部备注、状态流转和 AI 辅助。": "Based on the confirmed MVP scope, the customer portal and agent workspace share one visual language. This round completes the P0 core flow, focusing on ticket details, public replies and internal notes, status transitions, and AI assistance.",
    "P0 范围": "P0 scope",
    "核心": "Core",
    "桌面优先 · 响应式": "Desktop-first · Responsive",
    "Tailwind CSS v4 基础": "Tailwind CSS v4 foundation",
    "打开核心工单详情": "Open core ticket detail",
    "查看公开只读演示": "View public read-only demo",
    "评审建议顺序": "Suggested review order",
    "先看内部工单详情的三栏结构，再看客户侧的同一个工单视角，最后检查只读模式与 AI 失败状态。": "Start with the three-column agent ticket detail, then view the same ticket from the customer side, and finally check read-only mode and AI failure states.",
    "工单详情 → 客户详情 → 只读模式": "Ticket detail → Customer detail → Read-only mode",
    "AI 完成 / 失败 / 处理中": "AI completed / failed / processing",
    "所有操作均为本地模拟": "All actions are simulated locally",
    "P0 页面": "P0 pages",
    "6 个页面 · 共享导航、状态语义与组件形态": "6 pages · Shared navigation, status semantics, and components",
    "客服 · 工单详情": "Agent · Ticket detail",
    "三栏处理工作台：工单信息、公开回复与内部备注时间线、AI 分类与回复建议。包含状态操作、重新分配与人工确认。": "Three-column workspace: ticket details, a timeline of public replies and internal notes, and AI category and reply suggestions. Includes status actions, reassignment, and manual confirmation.",
    "客服 · 工单列表": "Agent · Ticket list",
    "管理员视角的全局列表，支持未分配与按客服查看、状态筛选、编号与标题搜索，信息密度适配日常扫描。": "An admin-wide list with unassigned and per-agent views, status filters, and ID/subject search, sized for everyday scanning.",
    "客户 · 我的工单": "Customer · My tickets",
    "轻量客户门户：只展示自己的工单，支持基础状态筛选，创建入口清晰，不暴露分类、优先级与内部信息。": "A lightweight customer portal: only your own tickets, basic status filters, a clear creation entry, and no exposure of category, priority, or internal information.",
    "客户 · 创建工单": "Customer · New ticket",
    "只要求标题与问题描述，不要求客户选择分类或负责人。包含字段校验、提交中与创建成功状态。": "Only a subject and description are required; customers don’t choose a category or assignee. Includes field validation, submitting, and success states.",
    "客户 · 工单详情": "Customer · Ticket detail",
    "公开对话时间线、回复编辑器，以及已解决状态下的「确认已解决」。关闭后进入终态只读。": "A public conversation timeline, reply editor, and “Confirm resolved” in the Resolved state. Closed is a read-only final state.",
    "Customer / Agent / Admin 通过同一入口登录，演示账号可快速切换；明确不存在公开注册。": "Customer, Agent, and Admin sign in through one entry; demo accounts switch quickly; there is no public sign-up.",
    "打开页面": "Open page",
    "状态与模式": "States and modes",
    "用真实页面检查边界，而不是静态截图": "Check boundaries in real pages, not static screenshots",
    "公开只读模式": "Public read-only mode",
    "AI 与工单状态": "AI and ticket states",
    "登录页 · 只读提示": "Sign-in · Read-only notice",
    "，登录与切换账号仍可用。": "; sign-in and account switching remain available.",
    "客服工单详情 · 只读": "Agent ticket detail · Read-only",
    "，隐藏编辑器，状态与 AI 写入禁用。": "; editor hidden, status and AI writes disabled.",
    "创建工单 · 只读": "New ticket · Read-only",
    "，表单禁用并解释当前部署限制。": "; form disabled with an explanation of the deployment limit.",
    "客户详情 · 只读": "Customer detail · Read-only",
    "，保留登录、读取与账号切换。": "; sign-in, reading, and account switching remain.",
    "AI 已完成": "AI completed",
    "，查看建议分类、优先级、摘要与可插入的回复。": "; view suggested category, priority, summary, and an insertable reply.",
    "AI 最终失败": "AI failed",
    "，可手动重新分析并观察处理中状态。": "; re-run analysis manually and watch the processing state.",
    "AI 等待处理": "AI pending",
    "，自动进入处理中再到完成。": "; automatically moves through processing to completed.",
    "客服 · 已关闭终态": "Agent · Closed final state",
    "，回复、备注、字段与分配全部只读。": "; replies, notes, fields, and assignment are all read-only.",
    "客户 · 已关闭终态": "Customer · Closed final state",
    "，确认关闭后的只读体验。": "; the read-only experience after confirming closure.",
    "设计方向": "Design direction",
    "已确认的视觉方向 · 已写入 DESIGN.md": "Confirmed visual direction · Written into DESIGN.md",
    "克制的运营工作台": "A restrained operations workspace",
    "冷中性纸面与深墨色文字，青绿色只用于 AI、处理中与关键确认。": "Cool neutral surfaces with deep ink text; teal is reserved for AI, in-progress states, and key confirmations.",
    "等宽字体承载工单号与时间，正文保持 14.5–16px 的可读密度。": "Monospace carries ticket IDs and times; body text stays at a readable 14.5–16px.",
    "状态、优先级同时使用文字、圆点与形状，不依赖颜色单独传达。": "Status and priority use text, dots, and shapes together; color alone never carries meaning.",
    "内部备注使用独立的暖色表面与锁图标，不复用公开回复的容器层级。": "Internal notes use a distinct warm surface and lock icon, never the public reply container.",
    "覆盖的评审点": "Review coverage",
    "公开回复 / 内部备注切换、回复并等待、回复并解决。": "Public reply / internal note switching, reply and wait, reply and resolve.",
    "非法状态操作被拦截，进入待客户回复 / 已解决前强制要求公开回复。": "Invalid status actions are blocked; a public reply is required before Waiting or Resolved.",
    "AI 建议与正式字段分离，人工确认后标记为已确认，AI 不再覆盖。": "AI suggestions are separate from official fields; after manual confirmation, AI stops overwriting.",
    "重新分配、未分配、空列表、表单错误、只读与终态。": "Reassignment, unassigned, empty lists, form errors, read-only, and final states.",
    "所有客户、客服、工单与 AI 内容均为虚构演示数据，仅用于视觉与交互评审。原型不连接真实 API、不执行真实 AI 调用，也不代表后端已实现。公开只读模式是前端表现层演示，真实限制由服务端配置执行。": "All customer, agent, ticket, and AI content is fictional demo data for visual and interaction review. The prototype does not connect to real APIs, does not call real AI services, and does not imply backend implementation. Public read-only mode is a front-end demonstration; actual restrictions are enforced by server configuration.",
    "Support Desk Lite · P0 前端原型 · 本页仅为原型评审入口，不属于业务页面；视觉方案已确认并同步至项目": "Support Desk Lite · P0 front-end prototype · This page is only a prototype review entry, not a business page; the visual direction is confirmed and synced to the project’s",
    "不适用（Internal）": "Not applicable (Internal)",
    "Internal 内容不进入 Embedding 或 Public 回复检索。": "Internal content is not embedded or used for Public reply retrieval.",
    "Admin · 可管理": "Admin · Can manage",
    "Agent · 只读阅读": "Agent · Read-only",
    "全部分类": "All categories",
    "草稿": "Draft",
    "已归档": "Archived",
    "已发布": "Published",
    "Internal · 仅客服": "Internal · Agents only",
    "Public · 可引用": "Public · Citable",
    "可用于检索": "Searchable",
    "索引中": "Indexing",
    "等待索引": "Waiting to index",
    "索引失败": "Index failed",
    "索引": "Index",
    "已发布 · 等待索引": "Published · Waiting to index",
    "已发布 · 索引中": "Published · Indexing",
    "已发布 · 可用于检索": "Published · Searchable",
    "已发布 · 索引失败": "Published · Index failed",
    "重试索引": "Retry indexing",
    "文章已发布，但当前版本暂不可用于 AI 检索。仍可由授权员工正常阅读。": "The article is published, but this version is currently unavailable for AI retrieval. Authorized staff can still read it.",
    "发布不等待索引完成。索引完成前，员工仍可阅读已发布内容。": "Publishing does not wait for indexing. Staff can read the published content while indexing runs.",
    "第 {p} / {n} 页": "Page {p} of {n}",
    "上一页": "Previous",
    "下一页": "Next",
    "暂无内容": "No content yet",
    "有未保存的修改": "Unsaved changes",
    "已保存 {t}": "Saved {t}",
    "保存中…": "Saving…",
    "保存失败": "Save failed",
    "保存失败，你的内容仍保留在编辑器中。": "Save failed. Your content is still in the editor.",
    "网络连接中断，请稍后重试。": "The connection was interrupted. Please try again later.",
    "重新保存": "Save again",
    "保存冲突：这篇草稿已被其他管理员更新。": "Save conflict: this draft was updated by another admin.",
    "你未提交的内容已保留。请重新加载最新版本后再对照合并，再提交保存。": "Your unsaved changes are kept. Reload the latest version, compare and merge, then save again.",
    "重新加载最新版本": "Reload latest version",
    "保存未完成": "Save not completed",
    "演示：已加载最新版本。此处仅示意，你的未提交内容仍保留在编辑器中。": "Demo: latest version loaded. This is illustrative only; your unsaved changes remain in the editor.",
    "演示：这里将先输入一处修改，然后点击「保存草稿」触发对应状态。": "Demo: make an edit, then click “Save draft” to trigger this state.",
    "发布中…": "Publishing…",
    "发布已保存的草稿": "Publish saved draft",
    "发布失败，已保存的草稿未受影响。": "Publish failed. The saved draft is unaffected.",
    "请稍后重试发布。": "Please try publishing again later.",
    "已发布。": "Published.",
    "员工现在可以阅读这一版本。": "Staff can now read this version.",
    "重命名": "Rename",
    "删除": "Delete",
    "引用 {n} 篇文章（含草稿与归档）": "Referenced by {n} articles (including drafts and archived)",
    "仍有文章引用该分类，需先在文章中更换分类后才能删除。": "Articles still use this category. Move them to another category before deleting.",
    "新的分类名称": "New category name",
    "保存名称": "Save name",
    "取消": "Cancel",
    "分类名称不能为空。": "Category name cannot be empty.",
    "分类名称已更新。显示标签立即生效，不会改变文章归属或重新索引。": "Category name updated. The label changes immediately; article assignments and indexing are unchanged.",
    "未被引用的分类已删除。": "Unreferenced category deleted.",
    "请输入分类名称。": "Enter a category name.",
    "分类已创建，可在文章编辑器中选择。": "Category created. You can select it in the article editor.",
    "回复已就绪": "Reply ready",
    "正在生成回复": "Generating reply",
    "知识不足": "Insufficient knowledge",
    "回复生成失败": "Reply generation failed",
    "知识回复建议": "Knowledge reply suggestion",
    "知识不足，未生成回复": "Not enough knowledge; no reply generated"
  };

  var TEMPLATES = [
    [/^工单 (.+) · Support Desk Lite$/, "Ticket $1 · Support Desk Lite"],
    [/^共 (\d+) 张工单 · (\d+) 张等待处理 · 最近更新优先$/, "$1 tickets · $2 awaiting action · Most recently updated"],
    [/^(\d+) 条消息 · 含 (\d+) 条内部备注$/, "$1 messages · $2 internal notes"],
    [/^(\d+) 张工单 · (\d+) 张等待你的回复$/, "$1 tickets · $2 waiting for your reply"],
    [/^更新于 (.+)$/, "Updated $1"],
    [/^创建于 (.+)$/, "Created $1"],
    [/^关闭于 (.+)$/, "Closed $1"],
    [/^完成于 (.+)$/, "Completed $1"],
    [/^失败于 (.+)$/, "Failed $1"],
    [/^状态由 (.+) 更新为 (.+)$/, "Status changed from $1 to $2"],
    [/^(.+)将状态更新为 (.+)$/, "$1 changed status to $2"],
    [/^昨天 (.+)$/, "Yesterday $1"],
    [/^今天 (.+)$/, "Today $1"],
    [/^(\d+) 分钟前$/, "$1 min ago"],
    [/^(\d+) 小时前$/, "$1 hr ago"],
    [/^(\d+) 天前$/, "$1 days ago"]
  ];

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function localizeDates(value) {
    return value
      .replace(/(\d{1,2})月(\d{1,2})日/g, function (_, month, day) {
        return MONTHS[parseInt(month, 10) - 1] + " " + day;
      })
      .replace(/(\d{1,2})月/g, function (_, month) {
        return MONTHS[parseInt(month, 10) - 1];
      })
      .replace(/昨天/g, "Yesterday")
      .replace(/今天/g, "Today")
      .replace(/刚刚/g, "Just now")
      .replace(/(\d+)\s*分钟前/g, "$1 min ago")
      .replace(/(\d+)\s*小时前/g, "$1 hr ago")
      .replace(/(\d+)\s*天前/g, "$1 days ago");
  }

  function localizePunctuation(value) {
    return value
      .replace(/。/g, ".")
      .replace(/，/g, ", ")
      .replace(/；/g, "; ")
      .replace(/：/g, ": ")
      .replace(/！/g, "!")
      .replace(/？/g, "?")
      .replace(/、/g, ", ")
      .replace(/「/g, "“")
      .replace(/」/g, "”");
  }

  function interpolate(value, vars) {
    if (!vars) return value;
    return value.replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match;
    });
  }

  function translateCore(value) {
    var output = value;
    if (Object.prototype.hasOwnProperty.call(EN, value)) {
      output = EN[value];
    } else {
      for (var i = 0; i < TEMPLATES.length; i += 1) {
        if (TEMPLATES[i][0].test(value)) {
          output = value.replace(TEMPLATES[i][0], TEMPLATES[i][1]);
          break;
        }
      }
    }
    return localizePunctuation(localizeDates(output));
  }

  var state = {
    lang: "zh",
    registry: [],
    attrs: [],
    title: "",
    listeners: []
  };

  function detectLanguage() {
    var param = "";
    try {
      param = new URLSearchParams(location.search).get("lang") || "";
    } catch (error) {
      param = "";
    }
    if (param === "en" || param === "zh") return param;
    var stored = "";
    try {
      stored = localStorage.getItem("odk-lang") || "";
    } catch (error) {
      stored = "";
    }
    return stored === "en" ? "en" : "zh";
  }

  function t(value, vars) {
    if (!value) return value;
    if (state.lang === "zh") return interpolate(value, vars);
    var output = translateCore(value);
    return interpolate(output, vars);
  }

  function shouldSkip(node) {
    var el = node.parentElement;
    while (el) {
      if (el.hasAttribute("data-i18n-skip") || el.hasAttribute("data-lang-switch")) return true;
      var tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return true;
      el = el.parentElement;
    }
    return false;
  }

  function collectText(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.replace(/\s/g, "")) return NodeFilter.FILTER_REJECT;
        if (shouldSkip(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var node = walker.nextNode();
    while (node) {
      state.registry.push({ node: node, original: node.nodeValue });
      node = walker.nextNode();
    }
  }

  function collectAttrs(root) {
    if (!root) return;
    var attrs = ["placeholder", "aria-label", "title", "alt"];
    var nodes = root.querySelectorAll("*");
    Array.prototype.forEach.call(nodes, function (el) {
      attrs.forEach(function (attr) {
        if (!el.hasAttribute(attr)) return;
        var value = el.getAttribute(attr);
        if (!value || !/[\u3400-\u9fff]/.test(value)) return;
        state.attrs.push({ el: el, attr: attr, original: value });
      });
    });
  }

  function whitespaceSplit(raw) {
    var match = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
    return { lead: match[1], core: match[2], trail: match[3] };
  }

  function renderTextRecords() {
    state.registry.forEach(function (record) {
      if (!record.node) return;
      var parts = whitespaceSplit(record.original);
      if (!parts.core) return;
      record.node.nodeValue = state.lang === "zh" ? record.original : parts.lead + translateCore(parts.core) + parts.trail;
    });
  }

  function renderAttrRecords() {
    state.attrs.forEach(function (record) {
      if (!record.el) return;
      var parts = whitespaceSplit(record.original);
      record.el.setAttribute(record.attr, state.lang === "zh" ? record.original : parts.lead + translateCore(parts.core) + parts.trail);
    });
  }

  function renderTitle() {
    if (!state.title) return;
    if (state.lang === "zh") {
      document.title = state.title;
    } else {
      var parts = whitespaceSplit(state.title);
      var core = parts.core;
      if (Object.prototype.hasOwnProperty.call(EN, core)) core = EN[core];
      else if (/^工单 .+ · Support Desk Lite$/.test(core)) core = core.replace(/^工单 (.+) · Support Desk Lite$/, "Ticket $1 · Support Desk Lite");
      document.title = core;
    }
  }

  function renderSwitches() {
    document.querySelectorAll("[data-lang-switch]").forEach(function (group) {
      group.setAttribute("aria-label", state.lang === "zh" ? "切换语言 / Language" : "Language / 切换语言");
      group.querySelectorAll("[data-lang-option]").forEach(function (button) {
        var value = button.getAttribute("data-lang-option");
        button.setAttribute("aria-pressed", String(value === state.lang));
        button.setAttribute("title", value === "zh" ? "中文" : "English");
      });
    });
  }

  function apply() {
    document.documentElement.lang = state.lang === "en" ? "en" : "zh-CN";
    renderTextRecords();
    renderAttrRecords();
    renderTitle();
    renderSwitches();
  }

  function setLanguage(next, persist) {
    if (next !== "en" && next !== "zh") return;
    state.lang = next;
    if (persist) {
      try { localStorage.setItem("odk-lang", next); } catch (error) { /* ignore */ }
    }
    apply();
    state.listeners.forEach(function (listener) {
      try { listener(next); } catch (error) { /* keep other listeners alive */ }
    });
  }

  function onChange(listener) {
    if (typeof listener === "function") state.listeners.push(listener);
  }

  function bindSwitches() {
    document.querySelectorAll("[data-lang-option]").forEach(function (button) {
      button.addEventListener("click", function () {
        setLanguage(button.getAttribute("data-lang-option"), true);
      });
    });
  }

  function init() {
    state.lang = detectLanguage();
    state.title = document.title;
    collectText(document.body);
    collectAttrs(document.body);
    bindSwitches();
    apply();
  }

  window.ODI18N = {
    t: t,
    apply: apply,
    onChange: onChange,
    setLanguage: setLanguage,
    get lang() { return state.lang; }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
