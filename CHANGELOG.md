# 更新日志 · Changelog

## 未发布

### 新增

- **并入 Command Code 用量（第二个数据源）**：同一个插件、同一个胶囊。Host 新增 `/dsh-opencode/api/commandcode/report` 与 `/dsh-opencode/api/commandcode/key`（GET 状态 / POST 保存或清除），取数逻辑移植自 `miko-cn/dsh-commandcode-quota`（MIT）：`/alpha/whoami`、`/alpha/billing/subscriptions`、`/alpha/billing/credits`、`/alpha/usage/summary`；支持 `?refresh=1` 与 `?plan=<档位>` 覆盖；key 解析顺序为插件配置 → DSH 凭据库（`COMMAND_CODE_API_KEY` 等）→ `~/.commandcode/auth.json` → `~/.dsh/.credentials.yaml`，key 只留在 Host。
- **切换来源**：胶囊上**点击 logo** 切换 OpenCode ↔ Command Code（不触发拖动/开面板）；展开面板底部**点击圆点**切换（右侧仍是「在控制台打开」链接，随来源指向对应控制台）。右侧吸附胶囊同样支持，偏好保存在 `localStorage` 的 `ocq.source`。两个来源各自缓存报表与 key 状态，切换不会互相覆盖。
- **Command Code 报表卡片**：5 小时、每周窗口，以及把账户额度（credits）已用比例当作 **每月**用量显示的第三条（含计费周期时间进度与重置倒计时）；不单独的「额度」卡；本计费周期统计（请求、成功率、花费、tokens）、套餐档位（自动识别，可在设置里手动指定）。胶囊与右侧吸附对 Command Code 也画三条用量条；阈值配色同时参考额度与两个窗口。
- **设置页分页**：拆成「用量」「界面」「查询」三个分页——用量页放数据来源切换、数字、Command Code 套餐档位与 Star 卡；界面页放浮窗显示、界面形式、右侧窗口开关、迷你胶囊、刷新间隔；查询页放数据来源切换与两个来源各自的 API key 卡片。原有 `data-ui-mode` / `data-window-toggle` / `data-mini-toggle` / `.ocq-range` 控件不变，只是移到了「界面」分页。
- 新增 `test/test-host-commandcode.mjs`（mock 四个 Command Code 接口：报表字段、套餐覆盖、key 路由、无 key 路径）；`test/test-client.mjs` 增加来源切换、面板圆点、Command Code 卡片、设置分页的断言。

### 修复 / 调整

- 修复右侧胶囊在鼠标移入/移出回到收起态的过程中，左侧上下圆角会闪一下直角的问题：圆角过渡不再共用带回弹的 `cubic-bezier(.34,1.56,.64,1)`（该曲线在收尾时会把半径过冲到负值，被浏览器钳成 0），改为单独使用不回弹的 `ease-out`；位移、宽度等仍保留回弹。
- 提高用量条未填充轨道的对比度：右侧胶囊、桌面浮窗、设置页与加载骨架的轨道底色从几乎与背景同色的 `bg-layer-2` / `bg-base` 混合，改为 `color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent)`，在明暗主题下都更显眼。
- 同步调整警告态填充：70% 以上直接用 `--dsw-alias-state-warn-primary`（不再按旧轨道暗色混合 58%），避免轨道变亮后琥珀条反而更难辨认。
- **详情面板固定尺寸**：外框高度固定为 `min(70vh, 436px)`（首次使用、迷你胶囊提示还在显示时为 `474px`，提示关掉后自动收紧），贴近内容自然高度、不留底部空白；切换 OpenCode ↔ Command Code 时尺寸不变，来源页与标题区从右侧滑入（内容向左切换），内容区独立滚动，遵循 `prefers-reduced-motion`。
- **Command Code 额度并入月用量**：额度不再单独占卡，其已用比例成为「每月」用量条（重置时间取计费周期结束），胶囊、右侧吸附、设置页与面板一致。
- **设置页「用量」分页加上数据来源切换**：与「查询」页同一套分段控件（`data-source-pick`），切换后立即刷新该页数字；「查询」页不再重复放 Command Code 套餐档位，套餐配置只在「用量」页切到 Command Code 时出现。
- **去掉 OpenCode 的「工作区」卡片**：设置页「用量」分页不再显示工作区名、角色 chip 与权限列表；Host 报表字段保持不变。

## 1.6.0 — 2026-12-23

### 新增

- **第二种界面形式：右侧吸附胶囊**。在 **设置 → OpenCode → 浮窗** 里可与桌面浮窗即时切换；细长竖向胶囊贴在窗体右边框内、垂直居中，不随页面滚动。
- 右侧胶囊的用量条始终竖向、三项（5 小时 / 每周 / 每月）上下堆叠；每项自上而下为已用百分比、竖向进度柱（底部向上填充 + 时间刻度）、窗口标签。
- 右侧胶囊可单独开关要显示的窗口（至少保留一项）；偏好保存在浏览器 `localStorage`（`ocq.capsule.mode`、`ocq.rail.windows`），坏数据回退默认值。
- 右侧胶囊**默认收起**为贴着右边框的细条，只露三条竖向用量柱；鼠标划入（或键盘聚焦）时以"水滴融入"动画展开为完整胶囊，移出后收回；展开面板打开时保持展开。
- 点击右侧胶囊，完整面板在其左侧弹出并垂直居中；面板与桌面浮窗的面板都使用同一套"水滴融入"弹入动画（缩放、位移回弹、模糊到清晰、内容延迟淡入、遮罩淡入），并遵循 `prefers-reduced-motion`。

### 改进 / 调整

- 去掉展开时向四周扩散的边框轮廓线（胶囊的波纹描边与面板的 `outline` 扩散环）。
- 修复：悬停展开后点击胶囊打开面板、再点一次（或点遮罩 / ✕）关闭面板，鼠标移出后胶囊无法收回细条的问题——现在只有真正的键盘聚焦（`:focus-visible`）才会阻止鼠标移出时收起，鼠标点击残留的焦点不算。
- 设置页与展开面板的用量窗口不再重复显示百分比：进度条上方只保留窗口名称，百分比只在条下方出现一次。
- 右侧胶囊的阈值配色只由当前可见窗口决定（70% 琥珀、90% 红）；无数据时保持三条占位骨架列。
- 同步更新中英文 README、右侧吸附胶囊预览图（收起 / 悬停展开 / 面板）以及客户端回归测试。

### 发布说明

- 本 fork 仍**不发布 npm 包**，用户从 GitHub 源地址或 GitHub Release 的 `dsh-opencode-quota.tgz` 安装。

---

## 1.5.0

- 将插件改造为 OpenCode Go 用量面板：5 小时 / 每周 / 每月用量、近 30 天用量、按模型花费 Top 5 与 API key 管理。
