# 架构说明

## 依赖关系

```text
Next.js Web ── HTTP + Hono RPC types ──> Hono API ──> Better Auth / Drizzle ──> PostgreSQL
      └────────── contracts ────────────────┘
```

`apps/web` 使用 Next.js App Router 提供 Server Components 和 Client Components；`apps/api` 是独立 HTTP 后端，负责校验、错误、CORS 和数据库访问。`packages/contracts` 包含共享 Zod Schema 和类型；Web 专用交互 Schema 留在 Web。`packages/db` 提供 Drizzle Schema、数据库客户端和迁移配置，只有 API 运行时访问数据库。

Web 保留脚手架启用的 Cache Components、React Compiler 和 Tailwind CSS。首页的动态 API 请求位于 Suspense 边界内，静态内容可先渲染；请求结果按请求流式返回。

API 在 `apps/api/src/app.ts` 链式定义 Hono 路由，并通过 `@repo/api/rpc` 提供 `ApiApp` 类型入口。Web 使用 `import type` 和 `hono/client` 的 `hc<ApiApp>` 发起 HTTP 请求，不引入 API 运行时。Better Auth 处理 `/api/auth/*`，Drizzle schema 与迁移位于 `packages/db`。共享 Schema 用于校验业务响应；全局错误响应通过共享错误 Schema 校验，因为 Hono 的全局错误处理不会自动进入每条路由的 RPC 响应联合类型。

API 源码按职责归组：`app.ts`、`server.ts`、`rpc.ts` 和运行时 `env.ts` 保留在 `src/` 根层；Better Auth 配置位于 `auth/`，Hono HTTP 响应与校验辅助模块位于 `http/`，环境解析位于 `config/`。新增目录应对应清晰职责，不使用语义宽泛的 `lib/` 作为通用收纳目录。

## 请求地址和部署

Next.js 服务端使用 `API_INTERNAL_URL`，浏览器使用构建时嵌入的 `NEXT_PUBLIC_API_URL`；两者必填，不提供隐式回退。容器组将内部地址设为 `http://api:4000`，公开地址仍须由浏览器访问。Web 不代理 API，也不通过 Next.js Route Handler 实现后端。公开环境变量不得包含密钥，部署时确保 API 的 `WEB_ORIGIN` 与 Web origin 一致。

## API 契约

`GET /health` 是基础设施探活；`GET /api/v1/health` 使用共享查询 Schema 校验并返回统一 envelope。两项探活均不访问数据库。业务 JSON 接口返回 `{ success, data | error, meta }`，HTTP 状态码保留语义；错误包含稳定错误码、公开消息及可选字段问题。Better Auth 端点使用 Cookie 凭据和已配置的 Web origin。

`apiValidator` 包装 `@hono/zod-validator`：损坏 JSON 映射为 `INVALID_JSON`，Schema 校验失败映射为 `VALIDATION_ERROR`。每个请求生成服务端 requestId，忽略传入 ID；envelope 的 `meta.requestId` 与 `X-Request-Id` 响应头一致。CORS 中间件包围错误边界，因此错误响应也带有允许来源的 CORS 头，且该响应头对浏览器开放。未知异常返回通用 500 并记录脱敏诊断。详细响应决策见 [ADR](adr/0001-unified-api-response-contract.md)。

API 负责身份认证和未来的业务授权；前端守卫只改善导航体验。Better Auth 使用 email/password，Web 客户端通过凭据 CORS 调用 API。未来其他客户端复用 Hono API 和共享契约，不直接访问数据库。

配置生命周期和变量契约见 [环境配置](environment.md)。standalone 必须通过生成的 scripts/start-server.mjs 启动，先校验再导入 Next.js server。instrumentation 作为额外防线，不能代替启动包装脚本。
