# Support Desk Lite — AI 轻量工单系统

**产品需求文档（PRD） · v0.3**

本文是初始需求基线；已确认的产品范围、优先级及技术决策以 [Final Spec](../.scratch/support-desk-mvp/spec.md)为准。实施从[独立票据](../.scratch/support-desk-mvp/issues/)进入，界面结合 [DESIGN.md](../DESIGN.md)与 [Spec 原型映射](../.scratch/support-desk-mvp/spec.md#prototype-and-ticket-map)，不能仅按本初稿开发。

| 属性 | 内容 |
|---|---|
| 项目名称 | Support Desk Lite（暂定） |
| 产品类型 | AI 辅助客服工单管理系统 |
| 项目性质 | 作品集 / 全栈开发流程验证 |
| 开发目标 | 2～3 天完成 MVP 并上线 |
| Web | Next.js |
| API | 独立 Hono.js |
| 数据库 | PostgreSQL + Drizzle |
| 异步任务 | BullMQ + Redis |
| 部署 | Docker Compose + VPS |

---

# 1. 产品概述

## 1.1 产品定位

Support Desk Lite 是一款轻量级 AI 辅助客服工单系统。

客户能够创建工单、查看处理进度并与客服沟通。客服人员通过内部工作台接收工单、处理问题、记录内部备注，并利用 AI 分析结果提高工作效率。

系统采用独立 Hono API 架构，当前仅实现 Web 客户端，但后端应具备被移动 App、桌面客户端和小程序复用的能力。

## 1.2 项目目标

本项目主要展示：

- TypeScript 前后端分离架构。
- 独立 REST API 设计。
- 用户认证和资源级授权。
- 完整的工单业务流程。
- 自动工单分配及并发控制。
- 公共回复和内部备注的数据隔离。
- AI 结构化分析及人工审核。
- BullMQ 异步任务、重试与失败处理。
- PostgreSQL 数据持久化。
- 自动化测试与容器化部署。

## 1.3 MVP 边界

第一版只实现一个客服组织，不支持多租户。

不做商业化、付费套餐或大型客服平台功能。

---

# 2. 用户和认证

## 2.1 用户角色

| 角色 | 定位 |
|---|---|
| Customer | 提交和跟踪工单 |
| Agent | 处理分配给自己的工单 |
| Admin | 管理全局工单及人工分配 |

## 2.2 演示账号

本项目为公开作品集 Demo，不提供注册功能。

通过 Seed 预置：

- 1 个 Customer。
- 1 个 Admin。
- 2 个 Agent。

登录页展示演示账号，方便访问者切换体验。

所有账号使用安全的服务端认证机制。禁止公开注册，且不提供自行修改角色的接口。

演示数据使用虚构内容。公开 Demo 的写入操作和 AI 调用应设置基础限流，避免共享账号被滥用。

## 2.3 权限规则

Customer：

- 创建工单。
- 查看自己的工单。
- 发送公开回复。
- 确认问题解决。
- 不得读取其他客户工单及内部备注。

Agent：

- 仅处理分配给自己的工单。
- 查看和发送公开回复。
- 创建和查看内部备注。
- 修改分类、优先级和处理状态。
- 查看 AI 分析并使用回复建议。
- 不得重新分配工单。

Admin：

- 查看所有工单。
- 查看和回复任意工单。
- 创建内部备注。
- 修改工单状态、分类和优先级。
- 分配和重新分配客服。
- 查看全局统计。
- 在「AI 助手」管理 AI 分析与向量 Provider 配置，并显式设置各自默认项。

所有访问权限均由 Hono API 校验。

---

# 3. Customer Portal

采用与内部客服工作台独立的轻量前台布局。

## 3.1 页面

| 路由 | 功能 |
|---|---|
| `/login` | 统一登录 |
| `/portal/tickets` | 我的工单 |
| `/portal/tickets/new` | 创建工单 |
| `/portal/tickets/[id]` | 工单详情及沟通 |

## 3.2 创建工单

客户填写：

- 标题（必填）。
- 问题描述（必填）。

客户不选择分类、优先级或负责客服。

提交后：

1. Hono API 验证身份和输入。
2. PostgreSQL 事务创建工单和初始消息。
3. Round Robin 自动分配客服。
4. 提交事务。
5. 将 AI 分析任务提交 BullMQ。
6. 返回已创建工单，前端进入详情页面。

AI 分析不得阻塞正常的工单创建流程。

## 3.3 我的工单

展示：

- 工单编号。
- 标题。
- 当前状态。
- 创建时间。
- 最近更新时间。

支持按状态筛选、按更新时间排序。

## 3.4 工单详情

展示工单基本信息和公开消息时间线。

客户可以：

- 发送公开回复。
- 在 Resolved 状态下确认解决。
- 对尚未解决的问题继续回复。

Closed 工单不可继续回复。

客户不能看到内部备注及 AI 内部处理信息。

---

# 4. Support Desk

采用 Sidebar + 主工作区域布局。

## 4.1 页面

| 路由 | 页面 |
|---|---|
| `/desk/overview` | 工作台概览 |
| `/desk/tickets` | 工单列表 |
| `/desk/tickets/[id]` | 工单处理详情 |
| `/desk/knowledge/articles` | 知识库文章列表与索引状态 |
| `/desk/ai/analysis` | AI 分析 Provider 设置（Admin） |
| `/desk/ai/vector` | 向量数据处理与重建（Admin） |

不建设独立 Team Management 页面。

## 4.2 Overview

Agent 查看：

- Open 数量。
- In Progress 数量。
- Waiting Customer 数量。
- Resolved 数量。
- 最近更新及高优先级工单。

Admin 查看全局统计及未分配工单。

不做复杂报表和趋势分析。

## 4.3 Tickets

Agent 仅查看自己负责的工单。

Admin 可以查看：

- All Tickets。
- Unassigned。
- 全部客服负责的工单。

支持：

- 状态筛选。
- 分类筛选。
- 优先级筛选。
- 负责人筛选（Admin）。
- 编号和标题搜索。
- 更新时间排序。

列表展示工单编号、标题、客户、分类、优先级、状态、负责人及更新时间。

## 4.4 Ticket Detail

页面划分为三个区域。

### 工单信息

- 工单编号。
- 标题。
- 客户。
- 分类。
- 优先级。
- 状态。
- 负责人。
- 创建和更新时间。

Agent 可以更新分类、优先级和合法处理状态。

Admin 可以额外修改负责人。

### 沟通时间线

按时间展示：

- Customer 消息。
- Agent / Admin 公开回复。
- Agent / Admin 内部备注。

回复编辑器允许切换 Public Reply / Internal Note。

### AI 辅助区域

展示：

- AI 分类建议。
- AI 优先级建议。
- 问题摘要。
- 建议回复。
- AI 分析状态。

Agent 可以把回复建议填入编辑器，修改后手动发送。

AI 分析失败时显示失败状态，允许 Agent / Admin 手动重新分析。

---

# 5. 工单分类与优先级

## 5.1 固定分类

| 分类 | 含义 |
|---|---|
| account | 账户与登录 |
| usage | 功能使用 |
| technical | 技术故障 |
| billing | 账单与支付 |
| feature | 功能建议 |
| other | 其他 |

由 AI 从预设分类中选择。

不允许 AI 动态创建分类。

客服可以人工修改分类。

## 5.2 优先级

- Low
- Medium
- High

由 AI 推荐初始优先级。

客服可以人工调整。

AI 不得覆盖客服已经确认或修改的字段。

---

# 6. 工单生命周期

采用五个业务状态：

| 状态 | 含义 |
|---|---|
| Open | 新建，等待处理 |
| In Progress | 客服处理中 |
| Waiting Customer | 等待客户回复 |
| Resolved | 客服认为问题已解决 |
| Closed | 客户确认解决，正式关闭 |

## 6.1 状态流转

- 创建工单 → Open。
- Agent 开始处理 → In Progress。
- Agent 请求补充信息 → Waiting Customer。
- Customer 回复 Waiting Customer → In Progress。
- Agent 完成解决 → Resolved。
- Customer 确认解决 → Closed。
- Customer 回复 Resolved → In Progress。
- Closed 为终态。

所有状态变更必须经过 API 业务规则校验。

不做自动关闭定时任务。

---

# 7. Round Robin 自动分配

## 7.1 分配规则

创建工单后自动分配给 Active Agent。

预置两个 Agent，按照固定顺序轮询：

A → B → A → B。

规则：

- Disabled Agent 不参与分配。
- 没有 Active Agent 时，工单保持未分配。
- Admin 可以手动分配和重新分配。
- 手动分配不改变 Round Robin 指针。
- Agent 不提供自主认领功能。
- 不考虑客服在线状态或当前工作量。

## 7.2 一致性要求

自动分配使用 PostgreSQL 持久化轮询状态。

并发创建工单时，必须通过事务及行级锁保证分配一致性。

工单创建、初始消息写入和分配操作属于同一个数据库事务。

AI 入队不属于该事务。

---

# 8. AI 分析

## 8.1 AI 能力

AI 根据工单标题和初始描述生成：

| 字段 | 内容 |
|---|---|
| category | 分类建议 |
| priority | 优先级建议 |
| summary | 问题摘要 |
| suggestedReply | 回复建议 |

AI 输出必须符合预定义 Schema。AI Analysis 使用 Admin 在「AI 助手 → AI 分析」中显式设为默认的 OpenAI-compatible Provider Configuration；默认变更从后续分析尝试开始生效，不读取 Worker 环境中的固定模型配置。

AI 不能：

- 直接发送回复。
- 修改负责人。
- 修改工单生命周期状态。
- 创建业务分类。
- 代替客服做最终业务决策。

## 8.2 AI 与正式业务数据

AI 分析建议与工单当前正式字段分开存储。

成功后可以将分类、优先级作为初始业务值。

客服人工修改后，后续分析不得覆盖人工修改。

AI 建议回复仅作为草稿，并可在已发布 Public 知识的检索结果上生成；检索资格由当前激活的 Embedding 数据决定。

---

# 9. BullMQ 异步任务

## 9.1 设计目标

使用 BullMQ 提供的原生能力完成工单 AI 分析与知识索引任务的异步执行、自动重试和失败处理。

当前保留两条队列：`ticket-ai-analysis` 和知识索引队列；不建设通用任务框架。

## 9.2 组件

- Redis：BullMQ 存储，两条队列共用。
- Queue：提交 AI 分析任务与知识文章索引任务。
- Worker：执行 AI 模型调用和 Embedding 索引，使用 Admin 保存的默认 Provider 配置。
- PostgreSQL：持久化业务分析状态、知识文章、分块向量、Provider 配置与激活身份。

Worker 位于后端项目中，与 Hono API 共享业务代码，但以独立进程运行。

## 9.3 任务定义

队列名称：`ticket-ai-analysis`

任务名称：`analyze-ticket`

任务数据包含工单 ID 和本次分析任务标识。

Worker 根据工单 ID 从数据库读取分析所需内容。

不在 Redis 中存储完整客户消息作为长期业务数据。

## 9.4 自动重试

使用 BullMQ 内置重试机制。

配置：

- attempts：2。
- backoff：fixed。
- delay：3000ms。
- Worker concurrency：2。

执行规则：

1. 首次执行成功，持久化结果并结束。
2. 首次执行失败，BullMQ 自动延迟重试一次。
3. 第二次执行成功，持久化结果并结束。
4. 第二次仍失败，任务进入最终失败状态，并在 PostgreSQL 标记 AI 分析失败。

不允许自行实现重复调用循环、定时器重试或额外调度机制。

## 9.5 AI 分析状态

独立于工单状态，使用：

| 状态 | 含义 |
|---|---|
| pending | 等待执行 |
| processing | 正在执行或等待自动重试 |
| completed | 分析成功 |
| failed | 最终失败 |

第一次分析失败后，不提前将状态设置为 failed。

任务重试成功后写入 completed。

两次执行均失败后写入 failed，并保留简要失败信息供排查。

## 9.6 Redis 或 AI 服务不可用

工单创建不能因为 Redis 或 AI 不可用而回滚。

Redis 入队失败时：

- 保留已创建工单。
- 标记 AI 分析失败。
- 保留可供排查的错误信息。
- 允许客服稍后手动重新分析。

AI 服务失败时由 BullMQ 执行约定的自动重试。

不额外建设数据库 Outbox、失败任务扫描器或独立恢复调度平台。

## 9.7 人工重新分析

Agent / Admin 可以针对 Failed 分析发起重新分析。

重新分析作为一次新的任务执行，重新获得最多两次自动尝试机会。

同一工单同一时刻不得同时运行多个有效分析任务。

重复投递或 Worker 重启不能产生相互冲突的分析结果。

## 9.8 任务保留

使用 BullMQ 原生任务清理配置，限制已完成任务和失败任务的保留数量。

业务分析结果和最终状态保存在 PostgreSQL，不依赖 Redis 永久保存。

---

# 10. 工单消息

## 10.1 消息类型

| 类型 | 可见性 |
|---|---|
| Public Reply | Customer、Agent、Admin |
| Internal Note | Agent、Admin |

## 10.2 行为约束

- Customer 只能创建和查看 Public 消息。
- Agent / Admin 可以创建 Public 和 Internal 消息。
- Internal Note 必须在 API 查询层过滤。
- 工单关闭后不能继续发送消息。
- 第一版不提供附件上传。

---

# 11. 数据模型

核心业务实体如下，具体字段由技术设计阶段确认。

## 11.1 User

- id
- name
- email
- role
- status
- 认证关联
- createdAt
- updatedAt

## 11.2 Ticket

- id
- ticketNumber
- customerId
- subject
- category
- priority
- status
- assignedAgentId
- createdAt
- updatedAt

## 11.3 TicketMessage

- id
- ticketId
- authorId
- visibility
- content
- createdAt

## 11.4 TicketAIAnalysis

- id
- ticketId
- status
- suggestedCategory
- suggestedPriority
- summary
- suggestedReply
- errorMessage
- attempt / run 标识
- createdAt
- updatedAt

分析记录应能区分不同的重新分析任务。

## 11.5 TicketAssignmentState

- id
- lastAssignedAgentId
- updatedAt

用于持久化 Round Robin 轮询指针。

认证框架的数据表另行处理。

---

# 12. 独立 API 设计

## 12.1 架构原则

Hono 是唯一业务后端。

Next.js 不绕过 Hono 直接访问数据库。

所有认证、资源授权、数据验证及业务规则由 Hono API 负责。

Worker 可以复用后端业务服务，但不通过 HTTP 调用自己的 API。

## 12.2 API 要求

- REST API。
- `/api/v1` 版本前缀。
- 统一响应和错误结构。
- requestId。
- Zod 输入验证。
- 服务端资源授权。
- 分页和筛选。
- OpenAPI 文档。

## 12.3 核心 API 范围

Authentication：

- 登录。
- 退出。
- 获取当前用户。
- 认证凭据刷新（取决于最终认证方案）。

Tickets：

- 创建工单。
- 工单列表。
- 工单详情。
- 更新分类和优先级。
- 更新状态。
- 分配和重新分配。

Messages：

- 获取消息。
- 创建公开回复。
- 创建内部备注。

AI：

- 获取分析结果和状态。
- 手动重新分析失败任务。

不提供公开注册及账号管理 API。

认证机制必须适合未来多客户端复用，不能依赖 Next.js 专属 Session。

---

# 13. 部署与运行

## 13.1 服务组成

Docker Compose 包含：

1. Web：Next.js。
2. API：Hono。
3. Worker：BullMQ AI 分析与知识索引进程。
4. PostgreSQL：业务数据库。
5. Redis：BullMQ 队列存储。

Worker 与 API 可以复用同一后端 Docker 镜像，使用不同启动命令。

## 13.2 基本要求

- Web 与 API 独立运行。
- Worker 不运行在 Next.js 页面进程中。
- Worker 可以独立启动和停止。
- Provider API Key 只能出现在服务端，写后不可见并以服务端密钥加密存储。
- Redis 和 PostgreSQL 不直接暴露到公网。
- 运行配置通过环境变量注入；AI Provider 端点、模型与密钥由 Admin 在数据库中管理。
- 提供可重复执行的 Demo Seed。
- Worker 停止时，已入队任务可在 Worker 恢复后继续处理。

---

# 14. MVP 验收标准

## 14.1 认证与权限

- [ ] 预置 Customer、Admin、两个 Agent 演示账号。
- [ ] 所有演示账号能正常登录和退出。
- [ ] 不存在公开注册入口及 API。
- [ ] Customer 无法访问其他客户工单。
- [ ] Agent 无法操作其他 Agent 的工单。
- [ ] Customer 无法获取 Internal Note。
- [ ] Admin 可以操作全部工单。

## 14.2 工单业务

- [ ] Customer 可以创建工单。
- [ ] 创建工单时自动执行 Round Robin。
- [ ] 多个并发创建请求保持分配一致性。
- [ ] Agent 可以回复、添加内部备注、修改分类和优先级。
- [ ] Admin 可以分配和重新分配工单。
- [ ] 工单遵循合法状态流转。
- [ ] Customer 可以确认解决或继续反馈。
- [ ] Closed 工单不能直接重新打开。

## 14.3 AI 与任务队列

- [ ] 工单创建成功后异步入队。
- [ ] AI 不阻塞工单创建。
- [ ] Worker 能够独立执行任务。
- [ ] 首次执行成功后记录 Completed。
- [ ] 首次失败、第二次成功后记录 Completed。
- [ ] 连续两次失败后记录 Failed。
- [ ] 首次失败后不会提前记录 Failed。
- [ ] Redis 入队失败不导致工单丢失。
- [ ] Agent / Admin 可以重新分析 Failed 任务。
- [ ] 重复任务执行不会错误覆盖业务数据。
- [ ] 人工修改的分类和优先级不会被 AI 覆盖。
- [ ] AI 回复不会自动发送给 Customer。

## 14.4 部署

- [ ] Web、API、Worker、PostgreSQL、Redis 可以通过 Docker Compose 运行。
- [ ] API 可独立访问并提供文档。
- [ ] Worker 重启后可以继续消费待处理任务。
- [ ] Demo Seed 可重复运行。
- [ ] VPS 生产环境可以演示完整的工单处理流程。

---

# 15. 开发优先级

## P0：必须完成

- Demo 登录与认证。
- Customer Portal。
- Agent / Admin 工作台。
- 工单创建和状态流转。
- Public Reply / Internal Note。
- Round Robin 自动分配。
- AI 结构化分析。
- 知识库发布、索引与基于 Public 知识的 RAG 建议。
- BullMQ Worker（分析与知识索引两条队列）。
- 两次执行上限及最终失败处理。
- 核心权限测试。
- Demo Seed。
- Docker 部署。

## P1：完善体验

- Overview 统计。
- 工单筛选及搜索。
- 人工重新分析。
- OpenAPI 文档完善。
- 演示数据与 UI 细节优化。

---

# 16. 非目标及工程约束

第一版不实现：

- 多租户。
- 移动客户端。
- 邮件通知。
- WebSocket。
- 附件上传。
- SLA。
- 客服在线状态和排班。
- 技能匹配。
- 复杂任务编排。
- 重试调度器。
- 自研任务队列。
- 数据库 Outbox。
- AI Agent。
- 自动发送 AI 回复。
- 商业化订阅及支付。

优先采用成熟库的已有能力，不为未来不确定的需求预先设计通用基础设施。

---
