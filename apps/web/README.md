# Web 开发

复制 .env.example 为 .env.local，执行根目录 corepack pnpm dev。
NEXT_PUBLIC_API_URL 在 dev/build 校验并内联；API_INTERNAL_URL 和 BUSINESS_READ_ONLY 在 dev/生产启动校验。BUSINESS_READ_ONLY 必须与 API 使用相同的值，用于选择空白完整业务表单或公开 Demo 演示账号。
生产使用 corepack pnpm --filter @repo/web start，并通过进程注入 API_INTERNAL_URL 与 BUSINESS_READ_ONLY。
保留 Cache Components、React Compiler 和 standalone；不要直接启动生成的 server.js。
参见 [配置契约](../../docs/environment.md)。
