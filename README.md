<p align="center">
  <img src="assets/banner.png" alt="OpenCode 用量面板 for DeepSeek Harness" width="100%" />
</p>

<h1 align="center">OpenCode 用量面板</h1>

<p align="center">
  在 DeepSeek Harness 里，一眼看到 OpenCode Go 的三档用量、近期用量和按模型花费。
</p>

<p align="center">
  <b>简体中文</b> · <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/xkxkiscoder/dsh-opencode-quota/actions/workflows/ci.yml"><img alt="ci" src="https://github.com/xkxkiscoder/dsh-opencode-quota/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="dsh 0.2–0.4" src="https://img.shields.io/badge/dsh-0.2%E2%80%930.4-0ea97a" />
  <a href="https://github.com/xkxkiscoder/dsh-opencode-quota"><img alt="stars" src="https://img.shields.io/github/stars/xkxkiscoder/dsh-opencode-quota?style=social" /></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-blue" /></a>
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="powered by dsh" src="https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white" /></a>
</p>

---

> **关于本 Fork**：本项目 fork 自 [miko-cn/dsh-commandcode-quota](https://github.com/miko-cn/dsh-commandcode-quota)（原「Command Code 用量面板」，作者 Miko），并保留 MIT 许可。本 fork 把数据源从 Command Code 的 `/alpha/*` 接口改为 OpenCode Console 与 OpenCode Go：展示五小时 / 每周 / 每月用量、近 30 天用量与按模型花费，移除了原版的套餐档位、Command Code 窗口和月度预算卡片，包名改为 `dsh-opencode-quota`。两个插件路由与设置页 id 不同，可以在同一个 DSH profile 中共存。感谢原作者的工作。

## 这是什么

如果你用 OpenCode Go，大概每天都会做同一件事：打开 Console，看看 5 小时 / 每周 / 每月额度还剩多少、最近花了多少钱、哪个模型最贵。

这个插件把这件事搬进 DSH，并且把 **Command Code** 的用量也并了进来（同一个插件、同一个胶囊，随时切换）：

- **一个设置页，三个分页**：**用量**（数据来源切换、5 小时 / 每周 / 每月用量、近 30 天用量、按模型花费 Top 5、Command Code 套餐档位）、**界面**（浮窗显示、界面形式、右侧窗口开关、迷你胶囊、刷新间隔）、**查询**（两个来源的 API key）；
- **两个数据源**：OpenCode 与 Command Code。胶囊上**点击 logo** 切换来源，展开面板底部**点击圆点**切换来源（右侧是「在控制台打开」链接）；偏好保存在浏览器本地；
- **两种胶囊形式**（在 **设置 → 界面** 里切换，立即生效）：默认「桌面浮窗」可拖到任意位置，三行进度条对应 5 小时 / 每周 / 每月用量，可切紧凑（迷你）模式；「右侧吸附」是贴在窗体右边内侧的细长竖向胶囊，平时收起成只露三条竖向用量柱的贴边细条，鼠标划入时以“水滴融入”的动画展开，默认显示 5 小时 / 每周 / 每月三项，每项自上而下为已用百分比、竖向进度柱和窗口标签（5H / W / M），三条竖向进度柱上下叠放、不并排，可在设置里分别开关（至少保留一项）；
- 点一下胶囊展开完整面板（右侧吸附时在胶囊左侧弹出，面板同样以水滴融入的动画弹入）；不用第二次登录，也不用离开 DSH。

## 长什么样

<p align="center">
  <img src="assets/preview-popover.png" alt="浮层与浮窗胶囊" width="45%" />
  &nbsp;
  <img src="assets/preview-settings.png" alt="设置页" width="50%" />
</p>

<p align="center"><sub>桌面浮窗：左：点开胶囊后的面板 · 右：设置里的 OpenCode 页面</sub></p>

<p align="center">
  <img src="assets/preview-rail.png" alt="右侧吸附胶囊（收起态细条）" width="39%" />
  &nbsp;
  <img src="assets/preview-rail-expanded.png" alt="右侧吸附胶囊（悬停展开）" width="39%" />
</p>

<p align="center"><sub>右侧吸附胶囊：默认收起成贴着右边框的细条，只露三条竖向用量柱（左）；鼠标划入后以“水滴融入”的动画展开成完整胶囊，显示百分比与标签（右）</sub></p>

<p align="center">
  <img src="assets/preview-rail-popover.png" alt="右侧吸附打开的面板" width="56%" />
</p>

<p align="center"><sub>点开右侧吸附胶囊：点击展开的完整面板同样以水滴融入的动画从胶囊一侧弹入，面板在胶囊左侧弹出</sub></p>

## 一分钟上手

### 1. 安装

兼容 DSH `0.2.0` 至 `0.4.x`（`engines.dsh` 为 `>=0.2.0 <0.5.0-0`），包括 `0.4.0-alpha.1`。

本插件**不从 npm 发布**，只通过 GitHub 源或 GitHub Releases 安装：

1. 复制仓库地址：`https://github.com/xkxkiscoder/dsh-opencode-quota`
2. 打开 DSH → **Plugins → Add plugin**，粘贴这个地址并安装；DSH 会从 GitHub 拉取源码装进当前 profile。
3. 也可以从 [GitHub Releases](https://github.com/xkxkiscoder/dsh-opencode-quota/releases/latest) 下载打包好的 `dsh-opencode-quota.tgz` 安装。

**不要按包名从 npm 安装**：npm 上的 `dsh-opencode-quota` 是另一位作者的包，并非本仓库发布。也不要使用 Discover：仓库里的 `market/index.json` 依赖 npm 发布时间戳，本 fork 无法发布到那个包名，因此那个索引不可用。

### 2. 准备 API key（关键：权限）

- **设置 → 查询 → API key · OpenCode**，或者点开浮窗直接粘贴保存（没配 key 时浮窗里就有输入框）；
- 也可以在环境变量里设置 `OPENCODE_API_KEY`（别名 `OPENCODE_API_TOKEN`、`OC_API_KEY`、`OPENCODE_GO_API_KEY`、`OPENCODEGO_API_KEY`、`OPENCODE_CONSOLE_TOKEN`）。

**密钥权限是本插件最容易踩坑的地方。** OpenCode 的用量导出需要 `usage:read`，Go 用量接口需要有效的 Go 订阅。普通成员密钥调用用量导出会返回 **403**，只能调用 `/api/v2/me`。请使用：

- **Owner / Admin 的个人密钥**，或
- **服务账号密钥**；

创建密钥时勾选 **Usage: Read**（`Read only` 或 `Full access` 都具备）。

设置页保存的 key 只写进 DSH 凭据库，不会发给浏览器页面；也可以在插件配置的 `apiKey` 里直接填（不推荐，因为会落进配置文件）。

### 3. 刷新页面

设置里会多出一个「OpenCode」，页面上会出现用量胶囊。默认是右下角的桌面浮窗，可直接拖到你喜欢的位置；也可以在 **设置 → 界面** 里切换为右侧吸附形式。

### 4. 可选：配置 Command Code

在 **设置 → 查询 → API key · Command Code** 里粘贴 Command Code API key 并保存（或使用环境变量 `COMMAND_CODE_API_KEY` / 别名 `COMMANDCODE_API_KEY`、`COMMAND_API_KEY`，或 `~/.commandcode/auth.json`、`~/.dsh/.credentials.yaml`）。然后在胶囊上点击 logo 或面板底部圆点切到 Command Code。两个来源各自独立缓存、独立刷新，互不影响。

## 每个数字是什么意思

### 5 小时 / 每周 / 每月用量

这三个窗口来自 OpenCode Go 的 `GET https://opencode.ai/inference/go/v1/usage`，用同一把 Go key 调用（个人 key 或服务账号 key 均可）。返回三个 meter：

| meter | 含义 | 重置 |
| --- | --- | --- |
| `rolling` | 5 小时滚动窗口，额度为月额度的 20% | 首次使用后 5 小时；未开始时会给出从现在起 5 小时后的时间 |
| `weekly` | 每周窗口，额度为月额度的 50% | 每周一 00:00 UTC |
| `monthly` | 每月额度 | 订阅的计费周期，按 `resetsAt` 显示 |

面板和浮窗显示每个窗口的 `percent`（已用百分比，放在进度条下方；展开面板与设置页的用量窗口里，每条用量只显示一次百分比）和到 `resetsAt` 的倒计时；`status: rate-limited` 会标成红色「已触顶」。该接口需要有效的 Go 订阅；没有订阅时返回 403 / EntitlementError，面板会提示窗口不可读，不会当成 0%。

### 近期用量

用量来自 `GET /api/v2/usage/export`，按天导出的 CSV 汇总出近 30 天的四个数字：

| 数字 | 含义 |
| --- | --- |
| 请求 | 导出的 `requests` 求和 |
| 花费 | `cost_usd` 求和（同时保留 `cost_micro_cents` 以便对账） |
| Tokens | `input_tokens` / `output_tokens` / 缓存读写 token |
| 活跃天数 | 有请求的 `day` 去重计数 |

配置里的 `usageRange` 决定向 API 请求 `7d` / `30d` / `90d` 的原始数据，面板汇总其中最近 30 天（默认取 `90d`，保证整月花费也算得全）。

### 账号信息

`GET /api/v2/me` 用任意有效 key 都能调用。面板用它显示账号名（`account`）和密钥前缀（`credential.key_prefix`）；工作区、角色与权限列表不再在设置页展示（报表里仍保留这些字段）。

### Command Code 数据源

Command Code 的取数逻辑移植自 [miko-cn/dsh-commandcode-quota](https://github.com/miko-cn/dsh-commandcode-quota)（MIT），报表形状保持一致：

- **用量窗口**：**5 小时** 与 **每周** 两个窗口，外加把账户额度（credits）的已用比例当作 **每月**用量显示的第三条（与计费周期一起重置，含时间进度与重置倒计时）；套餐没有 5 小时 / 每周窗口时显示提示；
- **本计费周期**：请求数、成功率、花费、tokens；
- **套餐**：自动识别套餐档位，识别不准时可在 **设置 → 用量 → 套餐**（切到 Command Code 来源时出现）里手动指定（`individual-go` / `goat` / `pro` / `max` / `ultra` / `teams-pro` / `provider` 等）；
- 胶囊与右侧吸附都画三条用量条（5H / W / M）；阈值配色同时参考额度与两个窗口。

### 浮窗胶囊

在 **设置 → 界面** 里可以切换胶囊形式（立即生效，偏好保存在浏览器本地，随浏览器/DSH profile 保留）：

- **桌面浮窗**（默认）：可拖到任意位置，位置会记住；三行进度条对应 5 小时 / 每周 / 每月用量，可切换紧凑（迷你）模式。
- **右侧吸附**：细长竖向胶囊，贴在窗体右边内侧、垂直居中，不随页面滚动。**默认收起**成贴着右边框的一根细条，只显示三条竖向用量柱；鼠标划入（或键盘聚焦）时以“水滴融入”动画展开成完整胶囊，显示百分比与窗口标签（5H / W / M），鼠标移出后收回细条；点击展开面板时保持展开。始终采用竖向柱状进度条——每项自上而下是已用百分比、从底部向上填充的竖向进度柱和窗口标签，三条进度柱上下堆叠、不并排（没有横排变体）；默认显示 5 小时 / 每周 / 每月三项，可在设置里分别开关（至少保留一项）；不可拖动、没有迷你模式。

两种形式共用：

- 同一个「显示」开关（关闭后隐藏当前形式的胶囊）；
- 同一个当前来源（`ocq.source`）：胶囊上点击 logo 切换，展开面板底部点击圆点切换；两种来源共用同一套界面设置与刷新间隔；
- 启动时自动加载（先显示骨架条，不会一直空着），从别的窗口切回 DSH 时自动刷新；
- 后台自动刷新间隔（默认 5 分钟，设置里可调 1–10 分钟）和同一数据源；
- 点击胶囊展开完整面板（右侧吸附时在胶囊左侧弹出，面板以水滴融入的动画弹入），按 Escape 或点遮罩关闭；面板尺寸固定，切换来源时外框不变，内容页从右侧滑入；
- 任一可见窗口用到 70% 时变琥珀色、90% 时变红色。

## 常见问题

**需要额外注册吗？**
不用，用你现有的 OpenCode Console 账号即可——但密钥必须是 Owner / Admin 或服务账号，且带 `Usage: Read`。

**API key 会被上传吗？**
不会。key 只在 DSH 的后台进程里使用，浏览器页面只拿到整理好的数字，拿不到 key 本身。

**为什么显示 403 / 看不到用量？**
普通成员密钥只能调 `/api/v2/me`；`/api/v2/usage/export` 对成员密钥返回 403。换成 Owner / Admin 的个人密钥或服务账号密钥，并在创建时勾选 Usage: Read（`Read only` / `Full access` 均可）。

**三个窗口什么时候重置？**
5 小时窗口从首次使用开始计时；每周在 UTC 周一 00:00；每月按订阅计费周期。面板倒计时直接读取接口返回的 `resetsAt`。

**数字和 Console 官网对不上？**
面板按 CSV 导出汇总，官网可能有几分钟延迟；点击刷新或重新打开面板会强制拉取最新值。

**浮窗/胶囊不见了？**
去 **设置 → 界面**，把「显示」开关重新打开。这个开关对桌面浮窗和右侧吸附胶囊都生效。

**设置项去哪了？**
设置页分成了「用量」「界面」「查询」三个分页：数字、数据来源切换与 Command Code 套餐在「用量」，浮窗/胶囊/刷新间隔在「界面」，两个来源的 API key 在「查询」。数据来源选择器只在「用量」页，切换后立即生效。

**启动时提示 `Failed to load plugins`？**
这是 1.0.2 的已知问题（客户端服务没有声明 inject），1.0.4 起已修复；升级到最新版本即可。

**会不会很耗接口？**
打开面板、进入设置页时先显示已有数据，再在后台刷新（不强制绕过 Host 缓存）；之后每分钟一次；胶囊后台默认 5 分钟一次（设置里可调 1–10 分钟）；页面不可见时不会请求。每轮最多调 OpenCode 的 3 个接口：`/api/v2/me`、`/api/v2/usage/export`、`/inference/go/v1/usage`。

Host 缓存（`cacheMs` / `commandCodeCacheMs`，默认 45 秒）过期后，普通 GET 会立刻返回上一份报表（带 `stale: true`）并在后台重新取数；客户端先展示旧数据，几秒后再取一次拿到新数据。只有首次加载（还没有任何报表）才显示加载态；手动点「刷新」或 `?refresh=1` 会等待上游返回最新结果。

**有英文界面吗？**
有。界面文案跟随 DSH 的语言设置自动切换（内置中 / 英两套），这个 README 也有[英文版](README.en.md)。

## 配置

胶囊的 UI 形式（桌面浮窗 / 右侧吸附）、右侧吸附显示哪些窗口、当前来源（`ocq.source`）与 Command Code 套餐覆盖（`ocq.cc.plan`）是浏览器本地偏好，在 **设置 → 界面 / 用量** 里切换即可，不需要、也没有对应的 profile 配置项。

下面这些是 profile 级配置，平时不需要改。想调整的话，在 profile 的 `cordis.patch.yml` 里加：

```yaml
- id: opencode-quota
  name: 'dsh-opencode-quota'
  config:
    apiKey: ''                 # 留空则自动查找；推荐用设置页写入凭据库
    apiKeyEnv: OPENCODE_API_KEY
    apiBase: https://opencode.ai/console
    goApiBase: https://opencode.ai/inference/go
    cacheMs: 45000             # 缓存时长；过期后先返回旧报表并在后台刷新
    timeoutMs: 15000
    usageRange: '90d'          # 用量导出范围：7d / 30d / 90d
    # Command Code（第二个数据源）
    commandCodeApiKey: ''      # 留空则自动查找；推荐用设置页写入凭据库
    commandCodeApiKeyEnv: COMMAND_CODE_API_KEY
    commandCodeApiBase: https://api.commandcode.ai
    commandCodePlanOverride: '' # 留空 = 自动识别套餐
    commandCodeCacheMs: 45000
    commandCodeTimeoutMs: 12000
```

<details>
<summary>API key 的查找顺序</summary>

1. 设置页保存的 key（DSH 凭据库，`OPENCODE_API_KEY`，优先于环境变量）
2. 环境变量 `OPENCODE_API_KEY`（`apiKeyEnv` 可改名）
3. 别名环境变量 `OPENCODE_API_TOKEN`、`OC_API_KEY`、`OPENCODE_GO_API_KEY`、`OPENCODEGO_API_KEY`、`OPENCODE_CONSOLE_TOKEN`
4. OpenCode CLI 登录文件 `auth.json`（`~/.local/share/opencode/`、`~/.config/opencode/`、`~/.opencode/`，Windows 还会查 `%APPDATA%\opencode\`）
5. `~/.dsh/.credentials.yaml`

</details>

<details>
<summary>Command Code API key 的查找顺序</summary>

1. 插件配置 `commandCodeApiKey`
2. DSH 凭据库：`COMMAND_CODE_API_KEY`（可用 `commandCodeApiKeyEnv` 改名）、`COMMANDCODE_API_KEY`、`COMMAND_API_KEY`
3. Command Code CLI 登录文件 `~/.commandcode/auth.json`、`~/.commandcode/credentials.json`
4. `~/.dsh/.credentials.yaml`

</details>

## 它是怎么工作的

```mermaid
flowchart LR
  subgraph Browser[DSH Web UI]
    S[设置页 · OpenCode]
    C[浮窗胶囊 + 浮层]
  end
  subgraph Host[DSH Host]
    R[HOST 路由<br/>/dsh-opencode/api/*]
    K[(DSH 凭据库)]
  end
  OC[opencode.ai<br/>/console/api/v2/me · usage/export<br/>/inference/go/v1/usage]

  S -->|读取 / 保存 key| R
  C -->|读取报表| R
  R -->|Bearer key| OC
  K --> R
```

DSH 的后台进程拿着 API key 去调 OpenCode Console 的接口，整理成一份报表挂在同源路由上；网页只读报表。两个路由都走 DSH 的请求门禁，key 不会进浏览器。

| 路由 | 作用 |
| --- | --- |
| `GET /dsh-opencode/api/report` | 工作区 / 角色、三档用量、近 30 天用量、按模型花费（`?refresh=1` 强制刷新） |
| `GET /dsh-opencode/api/key` | key 是否配置、来源、是否可写（不含值） |
| `POST /dsh-opencode/api/key` | 保存 / 清除 key（写入 DSH 凭据库） |
| `GET /dsh-opencode/api/commandcode/report` | Command Code 报表：额度、5 小时 / 每周窗口、本计费周期、套餐（`?refresh=1` 强制刷新，`?plan=<id>` 覆盖档位） |
| `GET /dsh-opencode/api/commandcode/key` | Command Code key 是否配置、来源、是否可写（不含值） |
| `POST /dsh-opencode/api/commandcode/key` | 保存 / 清除 Command Code key（写入 DSH 凭据库） |

用到的三个 OpenCode 接口：

| 接口 | 返回 | 权限 |
| --- | --- | --- |
| `GET /api/v2/me` | `workspace`、`credential`、`effective_role`、`permissions`、`scopes`、`key_prefix` | 任意有效 key |
| `GET /api/v2/usage/export?range=7d\|30d\|90d[&user_id=]` | CSV：`day,user_type,user_id,user_name,provider,model,requests,input_tokens,output_tokens,cache_read_tokens,cache_write_5m_tokens,cache_write_1h_tokens,cost_micro_cents,cost_usd` | `usage:read`；成员密钥 403 |
| `GET /inference/go/v1/usage` | `usage.rolling` / `weekly` / `monthly`：`status`、`percent`、`resetsAt` | 有效的 Go 订阅密钥 |

## 开发

仓库是纯 JavaScript，没有构建步骤：

```pwsh
node --check index.js
node --check client.js
node test/test-client.mjs          # 桩浏览器环境：槽位注册、设置页、浮窗、浮层
node test/test-host-mock.mjs       # mock 三接口：报表字段（无需网络）
node test/test-host-commandcode.mjs # mock Command Code 四接口：报表字段、套餐覆盖、key 路由（无需网络）
node test/test-host.mjs <api-key>  # 真实接口：报表 + key 状态（仅本地，勿把 key 写进仓库）
node scripts/check-locales.mjs     # 中英文案 key 对齐
```

README 里的图片由 `scripts/make-assets.mjs` 渲染，需要 sharp：

```pwsh
$env:SHARP_PATH='<path-to-node_modules>/sharp'; node scripts/make-assets.mjs
```

## 更新日志

各版本更新内容见 [CHANGELOG.md](CHANGELOG.md)，GitHub Release 页面也附有对应说明。

## 发布

本 fork 不发布 npm 包，用户从 GitHub 源地址安装：

- **CI**：push / PR 跑语法检查、manifest 校验、客户端冒烟测试、`npm pack --dry-run`
- **Release**：推 `v*` 标签自动打包并创建 GitHub Release，资产名固定为 `dsh-opencode-quota.tgz`
- **插件市场**：投稿草稿见 [`marketplace/awesome-dsh-plugin.yml`](marketplace/awesome-dsh-plugin.yml)；仓库里的 `market/index.json` 依赖 npm 发布时间戳，当前不可用

## 已知限制

- 用量是按天 / 按模型导出的 CSV 汇总，没有逐条请求明细。
- 普通成员密钥对用量导出返回 403，此时面板只显示 `/api/v2/me` 的账号信息与 Go 用量窗口。
- OpenCode Console 的这些接口没有公开稳定性承诺；字段缺失时面板会降级显示而不是报错。
- OpenCode 是第三方服务，本插件只是它的数据看板，与官方无隶属关系。

## License

[MIT](LICENSE)
