# 交互态回归修复证据（2026-11-18）

这些截图对应默认状态快照未覆盖的 **hover / press / 键盘 focus** 状态，由用户在验收时指出：

1. 工单列表页筛选下拉框获取焦点后的边框；
2. 工单列表页状态标签的点击/悬停外观；
3. 工单详情页右侧属性下拉框获取焦点后的边框；
4. 左侧菜单「知识库」的 hover 外观；
5. 所有页面中英文切换控件悬停到**已选中项**时应保持黑底白字。

## 结论

- `before/` 采集自冻结基线 `d554e88`（`/tmp/opencode/baseline` worktree，dev 模式，真实 API）。
- `after/` 采集自修复后的集成分支（同一浏览器、视口、数据、语言与操作序列）。
- 7 组同名裁剪图 `differingPixels = 0`（tolerance 0），说明修复后与迁移前基线逐像素一致。

## 根因与修复

| 现象 | 根因 | 修复 |
| --- | --- | --- |
| 下拉框键盘 focus 多出一圈 2px 外框 | `globals.css` 中未分层的 `button:focus-visible` 轮廓优先于 Tailwind utility；旧 `.ticket-status-select:focus { outline: none }` 是未分层规则，迁移后失效 | `components/ui/select.tsx` 的 `field` variant 增加 `focus:outline-none!` |
| 已选中的状态标签/语言按钮 hover 时变浅色，白字不可见 | Tailwind 生成的声明顺序中 `hover:` 晚于 `aria-pressed:`，旧 CSS 中 `[aria-pressed="true"]` 位于 `:hover` 之后 | 状态标签与语言按钮补 `aria-pressed:hover:bg-foreground aria-pressed:hover:text-white`（状态标签同时补 border） |
| 「知识库」hover 出现浅色底 | 迁移时以 ghost `Button` 承载原生 `<button class="desk-nav__item">`，ghost 自带 hover 底色 | 已在迁移时用 `hover:bg-transparent hover:text-sidebar-link` 抵消；本次回归测试固定该行为，防止再次泄漏 |

## 复现与验证

```bash
# 1. 生产构建（构建期内联 API 地址）
NEXT_PUBLIC_API_URL=http://127.0.0.1:4410 corepack pnpm exec turbo run build --filter=@repo/web --force

# 2. 交互态回归测试（隔离测试服务，flock 串行）
cd apps/web
TEST_DATABASE_URL=postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test \
  flock /tmp/opencode/web-style-system/e2e.lock -c \
  'corepack pnpm exec playwright test e2e/ticket-select-focus-state.spec.ts'
```

新增测试 `apps/web/e2e/ticket-select-focus-state.spec.ts` 会断言：已选中控件 hover 后仍为 ink 底/白字、下拉框键盘 focus 的 `outline-style` 为 `none`、边框为 accent 色、知识库 hover 背景保持透明。

## 补充说明：本地 dev 缓存

用户在本地 `next dev` 看到的“品牌面板消失、多数 hover/focus 失效”另有一次原因是 **旧的 `.next` 开发缓存**：服务器提供了迁移前的 CSS，而 JSX 已是新代码。清除 `apps/web/.next` 后 dev 立即恢复正常。该现象已通过 `rm -rf apps/web/.next` 复现并解除，不属于生产代码缺陷。

## 追加修复（同日，深色系统偏好）

用户进一步指出：点选下拉框后面板收起仍显示粗边框；状态标签 hover 呈浅粉底；要求与知识库页面一致。实测其浏览器处于 `prefers-color-scheme: dark`：

- shadcn `base-nova` 组件自带 `dark:` 工具类，Tailwind v4 的 `dark:` 默认跟随系统偏好；迁移前旧 CSS 用不透明 `background: var(--surface)` 覆盖，所以深色偏好下也保持白色。迁移后这些 `dark:` 生效：下拉框背景变为 `oklab(… / 0.3)`，chip hover 变为 `/ 0.5` 的半透明灰（叠在暖色纸面上呈浅粉）。
- 修复：`globals.css` 增加 `@custom-variant dark (&:where(.dark, .dark *));`。产品为浅色专用，代码中不存在 `.dark`，所有 `dark:` utility 永久失效，shadcn 上游类保持原样。
- 粗边框：`field` variant 由 `:focus` 改为 `:focus-visible`。Base UI 关闭弹层后把焦点还给 trigger，`:focus` 会让 3px 强调环常驻；改为 `:focus-visible` 后鼠标选择只留细边框，与知识库 Select 一致，键盘 focus 仍显示强调环。

深色偏好下的修复后截图：`after/dark-scheme-ticket-controls.png`、`after/dark-scheme-status-chips-hover.png`、`after/dark-scheme-knowledge-controls.png`。
