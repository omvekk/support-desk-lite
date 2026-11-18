# 最终评审补采证据（2026-11-18）

本目录补齐最终评审指出的、此前只有迁移后截图的场景，并为每个批次标注实际版本。所有截图均为 **production 构建**（standalone `next start`），同一 API（`http://localhost:4001`）、同一开发数据库（`corepack pnpm --filter @repo/api seed:demo` 的全新 seed）、`zh-CN`/`en` Cookie 与相同操作序列。

## 版本

| 批次 | 版本 | 说明 |
| --- | --- | --- |
| `before/` | `d554e88` | 冻结基线；`pnpm --filter @repo/web build`（`NEXT_PUBLIC_API_URL=http://localhost:4001`）后 `next start` |
| `after/` | 本目录所在提交（见 `review.md` §1.1） | 当前集成分支生产构建 |

基线截图路径仍是 `.scratch/web-style-system/evidence/before/`（152 张，SHA-256 未变）；本目录只新增此前缺失的场景，不覆盖、不重采已有基线。

## 覆盖与结果

| 场景 | 文件名 | 精确差异像素 | 最大通道差 |
| --- | --- | ---: | ---: |
| 登录页 zh 1440 | `login__zh-CN__1440x1000__guest.png` | 0 | 0 |
| 登录页 619 / 620 / 621px（zh） | `login-breakpoint__zh-CN__{619,620,621}x1000__guest.png` | 0 / 9 / 0 | 0 / 1 / 0 |
| 登录页 620px（en） | `login-breakpoint__en__620x1000__guest.png` | 0 | 0 |
| 退出登录提交中（zh 1440，reduced motion） | `desk-logout-pending__zh-CN__1440x1000__admin.png` | 0 | 0 |
| 工单详情断点 1025 / 1024 / 1023 | `desk-ticket-detail-breakpoint__zh-CN__{1025,1024,1023}x1000__admin.png` | 256 / 0 / 0 | 2 / 0 / 0 |
| 工单详情断点 821 / 820 / 819 | `desk-ticket-detail-breakpoint__zh-CN__{821,820,819}x1000__admin.png` | 0 / 0 / 0 | 0 |
| 工单详情断点 621 / 620 / 619 | `desk-ticket-detail-breakpoint__zh-CN__{621,620,619}x1000__admin.png` | 0 / 0 / 0 | 0 |
| 知识库搜索框（浅色模式） | `desk-knowledge-search-light__zh-CN__1440x1000__admin.png` | 0 | 0 |
| 知识库搜索框（深色系统偏好） | `desk-knowledge-search-dark__zh-CN__1440x1000__admin.png` | 18,628 | 13 |

残差说明（AA 计数每次运行会有 1–2 px 抖动，属字形光栅化，不影响结论）：

- 登录 620px（zh）9 px、详情 1025px 256 px 均为字号抗锯齿（最大通道差 1–2，bbox 落在文本/徽标字形），与既有 AA 残差同类。
- 退出登录提交中最初有 127 px 差异，原因是请求 spinner 的旋转相位；改用 `reducedMotion: "reduce"`（基线本身尊重该偏好）后为 0。该状态属于动态区域，后续采集应始终禁用动画。
- 知识库搜索框的差异是**唯一有意保留的全站变更**，见下节。

## 关于深色系统偏好的全站变更（明示确认项）

冻结基线从未定义深色主题（`DESIGN.md`：本轮确认浅色主题）。shadcn `base-nova` 组件自带 `dark:` 工具类，Tailwind v4 的 `dark:` 默认跟随 `prefers-color-scheme`，于是深色系统下会出现非设计态：

- 工单下拉框背景 `oklab(… / 0.3)`、状态标签 hover `oklab(… / 0.5)`（用户验收时报告为“浅粉底”）；
- 知识库搜索框在基线中是 `oklab(… / 0.3)`（同一来源的 `dark:bg-input/30`），浅色模式下为透明。

迁移把 `dark:` 绑定到 `.dark` 类（代码中不存在），因此**浅色模式逐像素不变**（本目录浅色对照为 0），深色系统下所有控件统一回到浅色设计：知识库搜索框由半透明变为透明、工单控件不再变灰/变粉。

这是有意的产品级修正，不是迁移回归：深色系统下的旧表现来自框架兜底而非设计。若后续需要保留深色系统下的旧表现，应作为独立主题任务设计，而不是恢复 `prefers-color-scheme` 兜底。

## 复现（干净检出，两个指定版本）

本组存档截图对应：基线 `d554e88`、after 生产代码 `12793c8`。生产代码此后未变，后续提交只改采集脚本与文档。
存档的 `before/`、`after/` 由守卫保护，**不能**作为输出目录；每次复跑必须新建目录。
以下命令在**同一个终端**执行（`RUN`、`BETTER_AUTH_SECRET` 等变量不会被“另开终端”继承）。

```bash
set -euo pipefail
REPO=/path/to/support-desk-lite
cd "$REPO"

# 0. 依赖与构建产物（干净检出；seed 通过源码运行，但仍需要 contracts/db 的 dist）
corepack pnpm install --prefer-offline
corepack pnpm --filter @repo/contracts build
corepack pnpm --filter @repo/db build

# 1. 本次复跑的独立输出目录（在同一个终端里保持导出）
export RUN="final-addendum/rerun-$(date -u +%Y%m%dT%H%M%SZ)"
echo "RUN=$RUN"

# 2. 全新的隔离数据库（删除旧卷 → 重建并迁移），不要复用持久开发库
corepack pnpm test:services:down
corepack pnpm test:services:up
export TEST_DATABASE_URL="postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test"
export TEST_REDIS_URL="redis://127.0.0.1:56379/0"
export WEB_ORIGIN="http://localhost:3401"
export API_PUBLIC_URL="http://localhost:4001"
export BETTER_AUTH_URL="$API_PUBLIC_URL"
# 本地测试密钥：seed 与 API 必须使用同一个值，不要提交
export BETTER_AUTH_SECRET="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))')"

# 3. 向新库写入固定演示数据（全新库无需 purge）
DATABASE_URL="$TEST_DATABASE_URL" WEB_ORIGIN="$WEB_ORIGIN" \
  BETTER_AUTH_URL="$BETTER_AUTH_URL" BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
  corepack pnpm --filter @repo/api exec tsx src/demo/seed-cli.ts

# 4. 两个版本共用的 API（后台运行，保持到两次采集结束）
(
  cd "$REPO/apps/api"
  DATABASE_URL="$TEST_DATABASE_URL" REDIS_URL="$TEST_REDIS_URL" PORT=4001 HOST=127.0.0.1 \
    WEB_ORIGIN="$WEB_ORIGIN" BETTER_AUTH_URL="$BETTER_AUTH_URL" BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
    corepack pnpm exec tsx src/server.ts > /tmp/sdl-addendum-api.log 2>&1
) &
API_PID=$!
for _ in $(seq 1 30); do
  if curl -fsS http://localhost:4001/health > /dev/null 2>&1; then break; fi
  sleep 1
done

# 5. Web 服务的启动/停止：直接运行 standalone 脚本，$! 就是实际监听进程；
#    启动时校验端口归属，停止时等待进程退出并确认端口释放。
command -v ss > /dev/null || { echo "ss (iproute2) is required" >&2; exit 1; }
WEB_PID=""
start_web() {
  local app_root="$1" log_file="$2"
  ( cd "$app_root/apps/web" && exec env PORT=3401 HOSTNAME=127.0.0.1 \
      API_INTERNAL_URL="$API_PUBLIC_URL" TZ=UTC \
      node .next/standalone/apps/web/scripts/start-server.mjs ) > "$log_file" 2>&1 &
  WEB_PID=$!
  for _ in $(seq 1 60); do
    if ss -ltnp 'sport = :3401' 2>/dev/null | grep -q "pid=$WEB_PID"; then return 0; fi
    if ! kill -0 "$WEB_PID" 2>/dev/null; then break; fi
    sleep 1
  done
  echo "ERROR: web server (pid $WEB_PID) did not own port 3401; see $log_file" >&2
  return 1
}
stop_web() {
  local pid="$1"
  kill "$pid" 2>/dev/null || true
  for _ in $(seq 1 30); do
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep 1
  done
  if kill -0 "$pid" 2>/dev/null; then
    echo "ERROR: web pid $pid did not exit" >&2
    return 1
  fi
  for _ in $(seq 1 30); do
    if ! ss -ltn 'sport = :3401' 2>/dev/null | grep -q LISTEN; then return 0; fi
    sleep 1
  done
  echo "ERROR: port 3401 is still listening after stopping pid $pid" >&2
  return 1
}

# 6. 基线版本 d554e88（production standalone）
git worktree remove --force /tmp/sdl-baseline 2> /dev/null || true
git worktree add /tmp/sdl-baseline d554e88
(
  cd /tmp/sdl-baseline
  corepack pnpm install --prefer-offline
  corepack pnpm --filter @repo/contracts build
  corepack pnpm --filter @repo/db build
  NEXT_PUBLIC_API_URL="$API_PUBLIC_URL" corepack pnpm --filter @repo/web build
)
start_web /tmp/sdl-baseline /tmp/sdl-baseline-web.log
BASELINE_WEB_PID=$WEB_PID

# 7. 采集基线（在当前检出执行；输出必须是新的批次目录）
(
  cd "$REPO/apps/web"
  CAPTURE_EVIDENCE=1 EVIDENCE_OUT="$RUN/before" ADDENDUM_ORIGIN="http://localhost:3401" \
    corepack pnpm exec playwright test --config e2e/evidence/addendum.config.ts
)
stop_web "$BASELINE_WEB_PID"

# 8. 当前版本（生产代码同 12793c8）按同样方式构建/启动后采集
cd "$REPO"
NEXT_PUBLIC_API_URL="$API_PUBLIC_URL" corepack pnpm --filter @repo/web build
start_web "$REPO" /tmp/sdl-current-web.log
CURRENT_WEB_PID=$WEB_PID
(
  cd "$REPO/apps/web"
  CAPTURE_EVIDENCE=1 EVIDENCE_OUT="$RUN/after" ADDENDUM_ORIGIN="http://localhost:3401" \
    corepack pnpm exec playwright test --config e2e/evidence/addendum.config.ts
)
stop_web "$CURRENT_WEB_PID"

# 9. 只比较本批次（不要与存档目录混用）
cd "$REPO"
EVIDENCE_DIR="$REPO/.scratch/web-style-system/evidence/$RUN"
for f in "$EVIDENCE_DIR"/before/*.png; do
  n=$(basename "$f")
  node .scratch/web-style-system/scripts/png-diff.mjs \
    "$EVIDENCE_DIR/before/$n" "$EVIDENCE_DIR/after/$n"
done

# 10. 清理（若 4001 仍被占用，按 ss -ltnp 显示的 PID 结束该进程）
kill "$API_PID" 2> /dev/null || true
corepack pnpm test:services:down
git worktree remove /tmp/sdl-baseline --force
```

说明：

- **固定工单**：全新 seed 会创建 `recovery-email` 工单，采集脚本按稳定主题「旧邮箱无法收到登录验证码」定位详情（显示编号 `SD-xxxx` 随数据库序列变化，不能作为固定键）。若使用其他数据集，设置 `ADDENDUM_TICKET_ID=<uuid>`，或用 `ADDENDUM_TICKET_SUBJECT` 覆盖主题。
- 采集配置固定 `reducedMotion: "reduce"`；否则退出登录提交中的 spinner 旋转相位会产生非确定性差异。
- 登录限流为每 IP 每 10 秒 3 次；脚本每次运行只登录一次。
- `EVIDENCE_OUT` 必须显式指定、解析到 `.scratch/web-style-system/evidence/` 之内，并且**目录必须尚不存在**：脚本以独占方式创建批次目录，已存在的目录（包括 `rerun/measurements.json` 之类指向存档的文件符号链接）会被拒绝。`/tmp`、`..`、冻结的 `before/` 与存档的 `final-addendum/before|after`（含符号链接）一律拒绝。
- `RUN` 只在该终端有效；如果中断后重开终端，需要重新 `export RUN=...` 并继续使用同一个目录。
- 两版必须在同一份数据库状态上采集；工单编号差异不应作为结论。
