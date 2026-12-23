/**
 * Client half of the OpenCode quota panel.
 *
 * - `settings.section` "OpenCode": workspace, 5-hour/weekly/monthly usage
 *   windows, recent usage stats, model breakdown and API key management.
 * - `shell.overlay` floating capsule: a draggable pill with live 5-hour /
 *   weekly / monthly bars; clicking it opens a compact popover.
 *
 * Both halves read the Host's same-origin routes; the API key never reaches the
 * browser (only its status).
 */
window.__ModuleLoader__.load({
  id: 'dsh-opencode-quota',
  factory(require) {
    const React = require('react')
    // Host-provided like `react`; older hosts that do not expose it keep the
    // inline render (still functional, just trapped in the shell layer).
    let ReactDOM = null
    try {
      ReactDOM = require('react-dom')
    } catch {
      ReactDOM = null
    }
    const h = React.createElement
    // The host's `shell.overlay` layer is itself `position:absolute; z-index:20`
    // (see dsh-client-ui-layout AppFrame.module.css), so anything rendered inside
    // it is trapped in that stacking context: a larger inner z-index cannot rise
    // above dropdowns, dialogs or toasts. The floating capsule is portaled to
    // `document.body` instead, and these values sit above the app's own layers
    // (its highest are ~1250) but below the desktop shell's modal card layer
    // (2147483646) so a full-screen dialog can still cover the pill.
    const Z_FLOAT = 2147483000
    const Z_BACKDROP = Z_FLOAT - 1
    const Z_POP = Z_FLOAT + 1

    const NS = 'opencode-quota'
    const REPORT = '/dsh-opencode/api/report'
    const KEY = '/dsh-opencode/api/key'
    const CONSOLE = 'https://opencode.ai/console'
    // Second data source: Command Code (same Host plugin, separate routes).
    const SOURCES = {
      opencode: { report: REPORT, key: KEY, console: CONSOLE },
      commandcode: {
        report: '/dsh-opencode/api/commandcode/report',
        key: '/dsh-opencode/api/commandcode/key',
        console: 'https://commandcode.ai/usage',
      },
    }
    const SOURCE_IDS = ['opencode', 'commandcode']
    const SOURCE_KEY = 'ocq.source'
    const PLAN_KEY = 'ocq.cc.plan'
    // Command Code mark (white glyph on black), inlined so no asset route is needed.
    const CC_LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAYAAACLz2ctAAAACXBIWXMAACE4AAAhOAFFljFgAAAaSklEQVR42u2dZ7AURbTHMWdFMYGR5BdFxYhKssyKOWBATIiKocrCWJTZMmf9YJVlQgVFwDJgwpwToliAWRRFFLOiGOfVb97733e2d3Z27t2e3Vlub9WphXvvTJ8+/e/u06dP6NChQ4coUKAG0V8dghACBQAGCgAMFCgAMFAAYKBAAYCBAgADBQoADBQAGChQAGCgAMBAgQIAAwUABgoUABgoALA90SKLLNImCrJbyAHIIC+66KIxLbbYYq0mPQvlAaS0d9q2a+G9yYHeHABMGqSwwpQCPQmgAYAeBFoJaPx8pZVWitZff/1o4403jvr27RsNGjQoGjp0aHTKKadEo0aNii699NLohhtuiG655Zbo7rvvju6///7owQcfjB577LHoqaeeip555pno+eefj1588cXopZdeil5++eXo1Vdfjem1115roTfeeKNNZN+h99IGbdEmbcMDvMATvMHjXXfdFfMM7/SBvpx88slx3/bcc8+4r5tssknc9xVXXDFVRgWfsMUCYNLMRXBrrbVW1L9//2jYsGHR1VdfHT300EPRlClTok8//TT64Ycfor///jtqb59//vkn7jsyQBbIBNkce+yxsayQmQs67SQBgAmz1P5sjTXWiPbZZ5/o+uuvj1eS7777LtOAtBf6999/U2Xx33//xTJDdtddd10sy9VXX71F3prsBVgVGwtAK4Tlllsu2m+//eItaN68eWVCReisdEmDAen//I1LSX8vYrAaSS4/lte0viT9fRpAkSmyRcbI2h7i2h0A7VbQsWPH6LTTTos+/vjjltmrFU0Ct8LWz/R34fO/MkMmf/31V0V5Wdl+9NFH0ciRI2PZazwaBMT6A1Ad5Rudbvbs2SVCtALUrE/bdn/99dfos88+i956661o8uTJ8Sy/7bbbWhT4c845Jwb4SSedFOtHRxxxRHTooYdGBx54YLTvvvvGSv0ee+wR7bbbbtEuu+wS7bzzztGOO+4Y7bDDDjFtv/32NZHewzt5N23Q1u677x63DQ/wAk/wBo/wCs/wroMUfRo/fnzcR/o6a9asuO9p27EAaOVpJy+yP/roo1vGpAH6YX0BuPjii8ff3bp1iwUp4ElI+rdmrBUkAn/kkUdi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'
    const REPO = 'https://github.com/xkxkiscoder/dsh-opencode-quota'
    const STYLE_ID = 'ocq-style'
    // Own storage namespace: the Command Code plugin uses `dcq.*` keys, and
    // sharing them would make both capsules follow each other's saved position.
    const POS_KEY = 'ocq.capsule.position'
    const HIDDEN_KEY = 'ocq.capsule.hidden'
    const MINI_KEY = 'ocq.capsule.mini'
    // The popover's mini-capsule tip is a one-time pointer: dismissing it is
    // permanent, so a user who already knows about mini mode stops seeing it.
    const TIP_KEY = 'ocq.miniTip.dismissed'
    // Background refresh of the floating capsule. Minutes, clamped so the
    // three Console requests are never hammered harder than once a minute.
    const REFRESH_KEY = 'ocq.capsule.refreshMs'
    const REFRESH_MIN = 60000
    const REFRESH_MAX = 600000
    const REFRESH_DEFAULT = 300000
    // 胶囊形态：桌面浮窗（float）或右侧吸附胶囊（rail）。右侧胶囊只显示
    // 用户勾选的用量窗口，顺序固定为 5 小时 → 每周 → 每月。
    const MODE_KEY = 'ocq.capsule.mode'
    const RAIL_WINDOWS_KEY = 'ocq.rail.windows'
    const RAIL_KEYS = ['rolling', 'weekly', 'monthly']
    const RAIL_DEFAULT = ['rolling', 'weekly', 'monthly']
    const RAIL_TAGS = { rolling: '5H', weekly: 'W', monthly: 'M' }
    function normalizeMode(value) {
      return value === 'rail' ? 'rail' : 'float'
    }
    function normalizeSource(value) {
      return value === 'commandcode' ? 'commandcode' : 'opencode'
    }
    function normalizeRailWindows(value) {
      if (!Array.isArray(value)) return RAIL_DEFAULT.slice()
      const picked = RAIL_KEYS.filter((key) => value.includes(key))
      return picked.length ? picked : RAIL_DEFAULT.slice()
    }
    function clampRefresh(ms) {
      const value = Number(ms)
      if (!Number.isFinite(value)) return REFRESH_DEFAULT
      const minutes = Math.round(value / 60000)
      return Math.min(REFRESH_MAX, Math.max(REFRESH_MIN, minutes * 60000))
    }

    const zh = {
      button: 'OpenCode 用量',
      title: 'OpenCode',
      usedOf: '已用',
      renew: '重置',
      windows: '用量窗口',
      fiveHour: '5 小时',
      weekly: '每周',
      monthly: '每月',
      daily: '每日',
      rateLimited: '已触顶',
      windowReset: '重置',
      noWindows: '读不到用量窗口：需要有效的 Go 订阅密钥',
      windowsUnavailable: 'Go 用量窗口不可读：需要有效的 Go 订阅密钥',
      period: '近 30 天用量',
      requests: '请求',
      success: '活跃天数',
      cost: '花费',
      tokens: '输入 / 输出',
      workspace: '工作区',
      studio: '在控制台打开',
      refresh: '刷新',
      refreshing: '刷新中…',
      updated: '更新于',
      justNow: '刚刚',
      secondsAgo: '秒前',
      minutesAgo: '分钟前',
      hoursAgo: '小时前',
      daysAgo: '天前',
      shortLoading: '载入中…',
      shortError: '读取失败',
      loading: '正在读取 OpenCode 用量…',
      error: '读取失败',
      noKey: '没有找到 OpenCode API key。请在下方填写，或用 Owner/Admin 权限的密钥（oc_sk_…）。',
      retry: '重试',
      close: '关闭',
      drag: '拖动可移动，点击展开',
      apiKey: 'API key',
      apiKeyHint: '密钥只保存在 DSH 的凭据库里，不写配置文件，也不发给浏览器。留空则沿用环境变量 / OpenCode CLI 登录 / DSH 凭据里的 key。用量导出需要 Usage: Read，Go 用量需要有效订阅。',
      apiKeyPlaceholder: '粘贴 OpenCode API key（oc_sk_…）',
      apiKeySave: '保存',
      apiKeyClear: '清除',
      apiKeySaved: '已保存',
      apiKeyCleared: '已清除',
      apiKeyConfigured: '已配置',
      apiKeyMissing: '未配置',
      apiKeySource: '来源',
      srcFile: 'DSH 凭据库',
      srcEnv: '环境变量',
      srcConfig: '插件配置',
      srcCli: 'OpenCode CLI 登录',
      apiKeyWritable: '可在此处修改',
      apiKeyReadonly: '来自只读来源',
      keyPromptTitle: '还没配置 OpenCode API key',
      keyPromptHint: '粘贴一个 OpenCode Console API key（oc_sk_…），保存后立即开始取数。需要 Owner/Admin 权限、Usage: Read 与有效的 Go 订阅。',
      keyPromptWhere: '也可以到 设置 → 查询 里填写或更换。',
      widget: '浮窗',
      widgetShow: '显示桌面浮窗',
      widgetHint: '关闭后可通过此设置重新打开',
      widgetRefresh: '自动刷新间隔',
      refreshUnit: '分钟',
      refreshHint: '浮窗后台多久拉一次数据，改完立即生效',
      widgetMini: '紧凑胶囊',
      widgetMiniHint: '只留图标和 5 小时 / 每周 / 每月三条进度条，不显示标签和百分比',
      uiMode: '界面形式',
      uiFloat: '桌面浮窗',
      uiRail: '右侧吸附',
      uiModeHint: '切换后立即生效，两种形式共用同一份用量数据',
      railWindows: '胶囊显示窗口',
      railWindowsHint: '至少保留一项；只影响右侧胶囊，展开面板始终显示全部窗口',
      railHint: '悬停展开用量细条，点击打开完整用量面板',
      railAria: 'OpenCode 右侧用量胶囊',
      badgeNew: 'NEW',
      miniTip: '迷你胶囊：在 设置 → 界面 中开启',
      collapsed: '收起',
      expand: '展开',
      starTitle: '喜欢这个插件？',
      starBody: '开源在 GitHub，点个 Star 支持一下。',
      starCta: '在 GitHub 上 Star',
      autoRefresh: '本页每分钟自动刷新',
      periodRange: '本期',
      creditsUnit: '美元',
      timeProgress: '时间进度',
      leftPrefix: '还剩',
      leftSuffix: '',
      dayUnit: '天',
      hourUnit: '小时',
      minuteUnit: '分',
      periodEnded: '已到期',
      scopeEach: '每人',
      scopeCombined: '共享',
      models: '模型花费 Top 5',
      noModels: '暂无模型用量',
      usageUnavailable: '用量明细不可读（需要 Usage: Read 与 Owner/Admin 权限）',
      permissions: '权限',
      sourceOpenCode: 'OpenCode',
      sourceCommandCode: 'Command Code',
      switchSourceHint: '点击切换来源：OpenCode ↔ Command Code',
      buttonCommandCode: 'Command Code 用量',
      railAriaCommandCode: 'Command Code 右侧用量胶囊',
      ccLoading: '正在读取 Command Code 用量…',
      ccNoKey: '没有找到 Command Code API key。请在 设置 → 查询 里填写，或使用环境变量 / CLI 登录。',
      ccKeyPromptTitle: '还没配置 Command Code API key',
      ccKeyPromptHint: '粘贴一个 Command Code API key，保存后立即开始取数。',
      ccKeyPromptWhere: '也可以到 设置 → 查询 里填写或更换。',
      ccApiKeyPlaceholder: '粘贴 Command Code API key',
      ccApiKeyHint: '密钥只保存在 DSH 的凭据库里，不写配置文件，也不发给浏览器。留空则沿用环境变量 / Command Code CLI 登录 / DSH 凭据里的 key。',
      ccSrcCli: 'Command Code CLI 登录',
      credit: '额度',
      extraCredits: '额外额度',
      plan: '套餐',
      planTier: '套餐档位',
      planAuto: '自动识别',
      planOverride: '手动指定',
      planCaps: '窗口上限',
      ccNoWindows: '该套餐没有 5 小时 / 每周窗口',
      ccPeriod: '本计费周期',
      successRate: '成功率',
      ccSummaryUnavailable: '用量明细不可读',
      ccPlanHint: '自动识别失败时可手动指定套餐档位',
      settingsTabsAria: '设置分页',
      settingsTabUsage: '用量',
      settingsTabUi: '界面',
      settingsTabQuery: '查询',
      querySources: '数据来源',
      querySourceHint: '胶囊上点击 logo、面板底部点击圆点可切换当前来源；两种来源共用同一套界面设置。',
      activeSource: '当前来源',
      goQuery: '去配置',
      usageEmptyHint: '还没有用量数据，先到「查询」里配置 API key。',
      ccOnlyTwoWindows: 'Command Code 只有 5 小时与每周两个窗口，右侧胶囊会自动只显示这两项。',
      switchToCommandCode: '切换到 Command Code',
      switchToOpenCode: '切换到 OpenCode',
    }
    const en = {
      button: 'OpenCode usage',
      title: 'OpenCode',
      usedOf: 'used',
      renew: 'resets',
      windows: 'Usage windows',
      fiveHour: '5-hour',
      weekly: 'Weekly',
      monthly: 'Monthly',
      daily: 'Daily',
      rateLimited: 'rate-limited',
      windowReset: 'resets',
      noWindows: 'Usage windows unavailable: a valid Go subscription key is required',
      windowsUnavailable: 'Go usage windows unavailable: a valid Go subscription key is required',
      period: 'Last 30 days',
      requests: 'requests',
      success: 'active days',
      cost: 'cost',
      tokens: 'in / out',
      workspace: 'Workspace',
      studio: 'Open console',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      updated: 'updated',
      justNow: 'just now',
      secondsAgo: 's ago',
      minutesAgo: 'min ago',
      hoursAgo: 'h ago',
      daysAgo: 'd ago',
      shortLoading: 'loading…',
      shortError: 'load failed',
      loading: 'Reading OpenCode usage…',
      error: 'Could not load',
      noKey: 'No OpenCode API key found. Enter one below, or use an owner/admin key (oc_sk_…).',
      retry: 'Retry',
      close: 'Close',
      drag: 'Drag to move, click to expand',
      apiKey: 'API key',
      apiKeyHint: 'The key is stored in the DSH credential store — never in configuration, never sent to the browser. Leave blank to keep using the environment / OpenCode CLI / DSH credential key. Usage export needs Usage: Read; Go usage needs an active subscription.',
      apiKeyPlaceholder: 'Paste an OpenCode API key (oc_sk_…)',
      apiKeySave: 'Save',
      apiKeyClear: 'Clear',
      apiKeySaved: 'Saved',
      apiKeyCleared: 'Cleared',
      apiKeyConfigured: 'configured',
      apiKeyMissing: 'not configured',
      apiKeySource: 'source',
      srcFile: 'DSH credential store',
      srcEnv: 'environment variable',
      srcConfig: 'plugin config',
      srcCli: 'OpenCode CLI login',
      apiKeyWritable: 'editable here',
      apiKeyReadonly: 'read-only source',
      keyPromptTitle: 'No OpenCode API key yet',
      keyPromptHint: 'Paste an OpenCode Console API key (oc_sk_…) — saving starts the fetch right away. Needs an owner/admin key with Usage: Read and an active Go subscription.',
      keyPromptWhere: 'You can also fill it in under Settings → Query.',
      widget: 'Floating widget',
      widgetShow: 'Show the floating widget',
      widgetHint: 'Turn it back on from this setting',
      widgetRefresh: 'Refresh interval',
      refreshUnit: 'min',
      refreshHint: 'How often the widget fetches in the background; applies immediately',
      widgetMini: 'Compact capsule',
      widgetMiniHint: 'Just the icon and the 5-hour, weekly and monthly bars, without labels or percentages',
      uiMode: 'Capsule style',
      uiFloat: 'Floating pill',
      uiRail: 'Right docked',
      uiModeHint: 'Applies immediately — both styles share the same usage data',
      railWindows: 'Windows on the rail',
      railWindowsHint: 'At least one stays on; affects the rail only — the expanded panel always lists every window',
      railHint: 'Hover to expand the usage strip; click to open the full usage panel',
      railAria: 'OpenCode usage rail',
      badgeNew: 'NEW',
      miniTip: 'Mini capsule: turn it on under Settings → Interface',
      collapsed: 'Collapse',
      expand: 'Expand',
      starTitle: 'Enjoying this plugin?',
      starBody: 'It is open source on GitHub — a star helps a lot.',
      starCta: 'Star on GitHub',
      autoRefresh: 'This page refreshes every minute',
      periodRange: 'Cycle',
      creditsUnit: 'USD',
      timeProgress: 'time',
      leftPrefix: '',
      leftSuffix: ' left',
      dayUnit: 'd',
      hourUnit: 'h',
      minuteUnit: 'm',
      periodEnded: 'ended',
      scopeEach: 'per member',
      scopeCombined: 'shared',
      models: 'Top 5 models by cost',
      noModels: 'No model usage yet',
      usageUnavailable: 'Usage data unreadable (Usage: Read and owner/admin required)',
      permissions: 'Scopes',
      sourceOpenCode: 'OpenCode',
      sourceCommandCode: 'Command Code',
      switchSourceHint: 'Click to switch source: OpenCode ↔ Command Code',
      buttonCommandCode: 'Command Code usage',
      railAriaCommandCode: 'Command Code usage rail',
      ccLoading: 'Reading Command Code usage…',
      ccNoKey: 'No Command Code API key found. Enter one under Settings → Query, or use the environment / CLI login.',
      ccKeyPromptTitle: 'No Command Code API key yet',
      ccKeyPromptHint: 'Paste a Command Code API key — saving starts the fetch right away.',
      ccKeyPromptWhere: 'You can also fill it in under Settings → Query.',
      ccApiKeyPlaceholder: 'Paste a Command Code API key',
      ccApiKeyHint: 'The key is stored in the DSH credential store — never in configuration, never sent to the browser. Leave blank to keep using the environment / Command Code CLI / DSH credential key.',
      ccSrcCli: 'Command Code CLI login',
      credit: 'Credits',
      extraCredits: 'Extra credits',
      plan: 'Plan',
      planTier: 'Plan tier',
      planAuto: 'Auto-detect',
      planOverride: 'Manual override',
      planCaps: 'Window caps',
      ccNoWindows: 'This plan has no 5-hour / weekly windows',
      ccPeriod: 'Billing period',
      successRate: 'Success rate',
      ccSummaryUnavailable: 'Usage summary unreadable',
      ccPlanHint: 'Pick a tier manually when auto-detection is wrong',
      settingsTabsAria: 'Settings pages',
      settingsTabUsage: 'Usage',
      settingsTabUi: 'Interface',
      settingsTabQuery: 'Query',
      querySources: 'Data sources',
      querySourceHint: 'Click the logo on the capsule or the dot at the bottom of the panel to switch the active source. Both sources share the same interface settings.',
      activeSource: 'Active source',
      goQuery: 'Configure',
      usageEmptyHint: 'No usage data yet — configure an API key under Query first.',
      ccOnlyTwoWindows: 'Command Code has only 5-hour and weekly windows; the rail shows just those two.',
      switchToCommandCode: 'Switch to Command Code',
      switchToOpenCode: 'Switch to OpenCode',
    }
    function fallbackT(key) {
      return zh[key] ?? en[key] ?? key
    }

    const CSS = `
      .ocq-page{max-width:760px;margin:0 auto;padding:4px 4px 40px;display:flex;flex-direction:column;gap:12px;font-size:13px}
      .ocq-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;background:var(--dsw-alias-bg-layer-1)}
      .ocq-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
      .ocq-card-title{font-size:11px;font-weight:700;letter-spacing:.9px;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
      .ocq-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 0;font-size:12.5px}
      .ocq-row-label{color:var(--dsw-alias-label-secondary);font-size:12px}
      .ocq-row-val{font-variant-numeric:tabular-nums;font-weight:600}
      .ocq-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
      .ocq-bigline{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
      .ocq-big{font-size:26px;font-weight:750;letter-spacing:-.5px;font-variant-numeric:tabular-nums}
      .ocq-big-unit{font-size:12px;color:var(--dsw-alias-label-secondary)}
      /* 轨道（未用部分）用 label-primary 混合出中性灰，比之前几乎同色的 bg-layer-2 /
         bg-base 更显眼——明暗两套主题自动适配。 */
      .ocq-bar{height:8px;border-radius:999px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent);overflow:visible;margin:8px 0 6px;position:relative}
      .ocq-bar-elapsed{position:absolute;top:0;bottom:0;left:0;border-radius:999px 0 0 999px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);pointer-events:none}
      .ocq-bar-fill{position:relative;z-index:1;height:100%;border-radius:999px;transition:width .5s ease}
      .ocq-bar-time{position:absolute;z-index:2;top:-3px;bottom:-3px;width:3px;margin-left:-1.5px;border-radius:2px;
        background:var(--dsw-alias-state-business-primary);
        box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-state-business-primary) 50%, transparent);pointer-events:none}
      .ocq-bar-time[data-ahead="1"]{background:var(--dsw-alias-state-error-primary);
        box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, transparent)}
      .ocq-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .ocq-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      .ocq-stat{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px 6px;text-align:center;background:var(--dsw-alias-bg-layer-1)}
      .ocq-stat-num{font-size:16px;font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.3px}
      .ocq-stat-lbl{font-size:10px;color:var(--dsw-alias-label-secondary);margin-top:3px;letter-spacing:.4px}
      .ocq-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.3px;
        color:var(--dsw-alias-brand-primary);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
      /* New-option badge: the mini capsule is easy to miss, so the floating card
         is now first on the page and carries a filled badge. */
      .ocq-new{padding:1px 7px;border-radius:999px;font-size:9.5px;font-weight:800;letter-spacing:.7px;line-height:1.5;
        background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
      .ocq-spot{margin-top:10px;padding:10px 12px;border-radius:12px;
        border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent);
        background:color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent)}
      /* The popover is a flex column with its own 9px gap, so the tip and the
         footer must not add margins of their own or the rhythm doubles. */
      .ocq-tip{display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:10px;
        border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);
        font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary)}
      .ocq-tip b{color:var(--dsw-alias-label-primary);font-weight:700}
      .ocq-tip-text{flex:1;min-width:0}
      .ocq-tip-close{width:18px;height:18px;flex:none;margin:-2px -3px -2px 0;border:0;border-radius:6px;padding:0;
        background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font:inherit;font-size:11px;line-height:1}
      .ocq-tip-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
      .ocq-note{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
      .ocq-link{color:var(--dsw-alias-brand-primary);text-decoration:none;font-weight:600;font-size:12px}
      .ocq-link:hover{text-decoration:underline}
      .ocq-btn{padding:5px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
      .ocq-btn:hover{background:var(--dsw-alias-bg-layer-2)}
      .ocq-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:600}
      .ocq-btn-primary:hover{filter:brightness(1.08);background:var(--dsw-alias-brand-primary)}
      .ocq-btn:disabled{opacity:.5;cursor:default}
      .ocq-input{flex:1;min-width:0;padding:7px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
      .ocq-input:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
      .ocq-keyprompt{padding:10px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .ocq-keyprompt-title{font-weight:700;font-size:12.5px;margin-bottom:4px}
      .ocq-keyline{display:flex;gap:8px;align-items:center;margin-top:8px}
      .ocq-state{padding:30px 16px;text-align:center;font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.6}
      .ocq-err{color:var(--dsw-alias-state-error-primary)}
      .ocq-spin{width:16px;height:16px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;margin:0 auto 8px;animation:ocq-spin .8s linear infinite}
      @keyframes ocq-spin{to{transform:rotate(360deg)}}
      /* ---- switch: DSH's own geometry (36x20 track, 16px thumb, 120ms slide)
         so this control reads as the same control as the rest of Settings ---- */
      .ocq-toggle{box-sizing:border-box;position:relative;flex:0 0 auto;width:36px;height:20px;padding:2px;border:0;border-radius:999px;
        corner-shape:round;background:var(--dsw-alias-border-l3);cursor:pointer;transition:background 120ms ease}
      .ocq-toggle[aria-checked="true"]{background:var(--dsw-alias-brand-primary)}
      .ocq-toggle:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
      .ocq-toggle-thumb{display:block;width:16px;height:16px;border-radius:50%;corner-shape:round;
        background:var(--dsw-alias-switch-thumb);transition:transform 120ms ease}
      .ocq-toggle[aria-checked="true"] .ocq-toggle-thumb{background:var(--dsw-alias-label-primary-foreground);transform:translateX(16px)}
      /* ---- slider: brand-filled track with a ringed thumb (native range,
         restyled so WebKit and Gecko both read as a designed control) ---- */
      .ocq-range{-webkit-appearance:none;appearance:none;width:100%;height:24px;margin:2px 0 0;background:transparent;cursor:pointer}
      .ocq-range::-webkit-slider-runnable-track{height:6px;border-radius:999px;
        background:linear-gradient(90deg,var(--dsw-alias-brand-primary) 0 var(--ocq-fill,50%),var(--dsw-alias-bg-layer-2) var(--ocq-fill,50%) 100%)}
      .ocq-range::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-5px;border-radius:50%;
        background:var(--dsw-alias-label-primary-foreground);border:2px solid var(--dsw-alias-brand-primary);
        box-shadow:0 1px 4px rgba(0,0,0,.3);transition:transform 120ms ease}
      .ocq-range:active::-webkit-slider-thumb{transform:scale(1.12)}
      .ocq-range::-moz-range-track{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2)}
      .ocq-range::-moz-range-progress{height:6px;border-radius:999px;background:var(--dsw-alias-brand-primary)}
      .ocq-range::-moz-range-thumb{width:14px;height:14px;border-radius:50%;border:2px solid var(--dsw-alias-brand-primary);
        background:var(--dsw-alias-label-primary-foreground);box-shadow:0 1px 4px rgba(0,0,0,.3)}
      .ocq-range:focus-visible{outline:none}
      .ocq-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent)}
      .ocq-range:focus-visible::-moz-range-thumb{box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent)}
      .ocq-range-value{min-width:44px;justify-content:center;padding:1px 9px;border-radius:999px;font-size:11px;font-variant-numeric:tabular-nums;
        background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}
      .ocq-range-scale{display:flex;justify-content:space-between;margin-top:1px;font-size:10.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
      /* ---- segmented control: capsule style (floating pill / side rail) ---- */
      .ocq-seg-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px}
      .ocq-seg{display:inline-flex;gap:2px;padding:2px;border-radius:9px;
        background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
      .ocq-seg-btn{padding:4px 10px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);
        font:inherit;font-size:11.5px;font-weight:600;line-height:1.5;cursor:pointer}
      .ocq-seg-btn:hover{color:var(--dsw-alias-label-primary)}
      .ocq-seg-btn[aria-checked="true"]{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
      .ocq-seg-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
      .ocq-toggle[aria-disabled="true"]{opacity:.45;cursor:not-allowed}

      /* ---- star card: one compact promo row at the top of the settings page ---- */
      .ocq-star{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;
        border:1px solid var(--dsw-alias-border-l1);
        background:linear-gradient(120deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 62%)}
      .ocq-star-mark{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:10px;
        color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
      .ocq-star-main{flex:1;min-width:0}
      .ocq-star-title{font-weight:700;font-size:13px}
      .ocq-star-body{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:2px}
      .ocq-star-btn{display:inline-flex;align-items:center;gap:6px;flex:none;padding:8px 15px;border-radius:9px;
        background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);text-decoration:none;
        font-size:12px;font-weight:700;white-space:nowrap;
        box-shadow:0 3px 12px color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, transparent)}
      .ocq-star-btn:hover{filter:brightness(1.08)}
      .ocq-star-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}

      /* ---- floating capsule: liquid-glass shell, logo + two progress rows ---- */
      .ocq-float{position:fixed;z-index:${Z_FLOAT};display:flex;align-items:center;gap:10px;padding:9px 14px 9px 10px;border-radius:16px;cursor:grab;
        background:var(--dsw-alias-bg-overlay);
        background:
          linear-gradient(152deg, rgba(255,255,255,.16), rgba(255,255,255,0) 44%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-bg-overlay) 44%, transparent);
        -webkit-backdrop-filter:blur(22px) saturate(200%) brightness(1.07) contrast(1.03);
        backdrop-filter:blur(22px) saturate(200%) brightness(1.07) contrast(1.03);
        border:1px solid rgba(255,255,255,.18);
        box-shadow:
          0 14px 36px rgba(0,0,0,.28),
          0 2px 6px rgba(0,0,0,.16),
          inset 0 1px 0 rgba(255,255,255,.32),
          inset 0 -1px 0 rgba(0,0,0,.24),
          inset 0 0 14px rgba(255,255,255,.05);
        color:var(--dsw-alias-label-primary);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:10.5px;font-weight:600;touch-action:none;user-select:none}
      .ocq-float::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
        background:radial-gradient(120% 80% at 18% 0%, rgba(255,255,255,.22), rgba(255,255,255,0) 58%)}
      .ocq-float:active{cursor:grabbing}
      .ocq-float[data-dragging="1"]{box-shadow:0 16px 40px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.32);opacity:.97}
      /* Threshold tint: amber from 70%, red from 90%, on the same glass shell. */
      .ocq-float[data-severity="warn"]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,transparent);
        background:linear-gradient(152deg, rgba(255,255,255,.16), rgba(255,255,255,0) 44%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-state-warn-primary) 26%, var(--dsw-alias-bg-overlay))}
      .ocq-float[data-severity="danger"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 60%,transparent);
        background:linear-gradient(152deg, rgba(255,255,255,.16), rgba(255,255,255,0) 44%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, var(--dsw-alias-bg-overlay))}
      .ocq-float[data-severity="warn"]::after{background:radial-gradient(120% 80% at 18% 0%, rgba(255,196,0,.18), rgba(255,255,255,0) 58%)}
      .ocq-float[data-severity="danger"]::after{background:radial-gradient(120% 80% at 18% 0%, rgba(242,85,90,.22), rgba(255,255,255,0) 58%)}
      .ocq-float[data-severity="warn"] .ocq-float-dot{background:var(--dsw-alias-state-warn-primary);box-shadow:0 0 8px color-mix(in srgb,var(--dsw-alias-state-warn-primary) 60%,transparent)}
      .ocq-float[data-severity="danger"] .ocq-float-dot{background:var(--dsw-alias-state-error-primary);box-shadow:0 0 8px color-mix(in srgb,var(--dsw-alias-state-error-primary) 65%,transparent)}
      .ocq-float-mark{width:26px;flex:none;align-self:stretch;position:relative}
      .ocq-float-mark svg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:7px;box-shadow:0 2px 6px rgba(0,0,0,.35)}
      .ocq-float-bars{display:flex;flex-direction:column;gap:6px;min-width:132px}
      .ocq-float-row{display:flex;align-items:center;gap:7px;line-height:1;font-variant-numeric:tabular-nums}
      .ocq-float-tag{width:18px;flex:none;color:var(--dsw-alias-label-secondary);font-size:9.5px;font-weight:700;letter-spacing:.3px;text-align:left}
      .ocq-float-track{position:relative;flex:1;height:7px;border-radius:999px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent);overflow:visible;box-shadow:inset 0 1px 1px rgba(0,0,0,.2)}
      .ocq-float-time{position:absolute;z-index:2;top:-2px;bottom:-2px;width:2px;margin-left:-1px;border-radius:1px;
        background:var(--dsw-alias-state-business-primary);pointer-events:none}
      .ocq-float-time[data-ahead="1"]{background:var(--dsw-alias-state-error-primary)}
      /* Compact capsule: no icon, no labels, no percentages — just the two
         window bars, a little shorter and narrower. */
      .ocq-float[data-mini="1"]{padding:7px 9px;border-radius:18px;gap:6px}
      /* Compact capsule keeps a small logo (≈0.56 of the pill height) and the
         severity dot; only the labels and percentages are gone. */
      .ocq-float[data-mini="1"] .ocq-float-mark{width:20px}
      .ocq-float[data-mini="1"] .ocq-float-bars{min-width:0;gap:5px}
      /* Round caps on both ends of both rows. The floor keeps a 1-3% fill from
         collapsing into a square sliver: at 5px tall the cap needs ~6px. */
      .ocq-float[data-mini="1"] .ocq-float-track{flex:none;width:62px;height:5px;border-radius:999px}
      .ocq-float[data-mini="1"] .ocq-float-fill{border-radius:999px}
      /* The elapsed-time tick stays a thin line with its own 1.5px rounding. */
      .ocq-float[data-mini="1"] .ocq-float-time{top:-1px;bottom:-1px;width:3px;margin-left:-1.5px;border-radius:1.5px}
      .ocq-float-track.ocq-skel{position:relative;overflow:hidden;background:color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent)}
      .ocq-float-track.ocq-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);
        background:linear-gradient(90deg, transparent, rgba(255,255,255,.24), transparent);animation:ocq-shimmer 1.2s ease-in-out infinite}
      @keyframes ocq-shimmer{to{transform:translateX(100%)}}
      .ocq-float-err{color:var(--dsw-alias-state-error-primary)}
      .ocq-float-fill{display:block;height:100%;border-radius:999px;transition:width .5s ease;box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent)}
      .ocq-float-pct{min-width:27px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:10px}
      .ocq-float-credit{font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
      .ocq-float-dot{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);flex:none;transition:opacity .2s;box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent)}
      .ocq-float-dot[data-loading="1"]{animation:ocq-pulse 1s ease-in-out infinite}
      @keyframes ocq-pulse{0%,100%{opacity:1}50%{opacity:.25}}

      /* ---- side rail: slim capsule pinned to the right edge, token colours
         only (no hard-coded white/black glass highlights).
         The usage bars always point straight up: each meter is a slender
         vertical column, and the bars themselves are stacked top to bottom
         inside the narrow rail — never side by side.
         交互：默认收起成贴着右边框、只露出三条用量柱的细条（data-open="0"）；
         鼠标划入 / 键盘聚焦 / 展开面板时变成完整胶囊（data-open="1"），
         以“水滴融入”的方式从右边框舒展出来。 ---- */
      .ocq-rail{position:fixed;right:10px;top:50%;transform:translateY(-50%);z-index:${Z_FLOAT};
        /* 位移/宽度带一点回弹；圆角单独用不回弹的曲线——回弹曲线在收尾会过冲到
           负值，被浏览器钳成 0，左侧上下圆角就会闪一下直角。 */
        transition:right .36s cubic-bezier(.34,1.56,.64,1), width .36s cubic-bezier(.34,1.56,.64,1),
          padding .36s cubic-bezier(.34,1.56,.64,1), gap .36s cubic-bezier(.34,1.56,.64,1),
          border-radius .3s ease-out, box-shadow .36s ease, background .36s ease, border-color .36s ease;
        box-sizing:border-box;width:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
        padding:10px 6px;border-radius:999px;cursor:pointer;
        background:color-mix(in srgb, var(--dsw-alias-bg-overlay) 82%, transparent);
        -webkit-backdrop-filter:blur(18px) saturate(180%);
        backdrop-filter:blur(18px) saturate(180%);
        border:1px solid color-mix(in srgb, var(--dsw-alias-border-l2) 70%, transparent);
        box-shadow:0 10px 28px color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent);
        color:var(--dsw-alias-label-primary);
        font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:10px;font-weight:600;
        font-variant-numeric:tabular-nums;user-select:none}
      .ocq-rail:hover{background:color-mix(in srgb, var(--dsw-alias-bg-overlay) 92%, transparent)}
      .ocq-rail:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
      /* 收起态：右侧贴边框的细条，只露三条用量柱 */
      .ocq-rail[data-open="0"]{right:0;width:26px;gap:0;padding:9px 0;border-radius:14px 0 0 14px;
        border-right-color:transparent;box-shadow:-5px 0 16px color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent)}
      /* 展开态：完整胶囊，回到距边框 10px 的位置 */
      .ocq-rail[data-open="1"]{right:10px;width:44px;gap:8px;padding:10px 6px;border-radius:999px}
      /* 悬停桥：展开后胶囊与右边框之间留了 10px 空隙；把热区补到窗口边缘，
         鼠标停在这条缝里不会触发 mouseleave 导致反复收缩/展开。 */
      .ocq-rail[data-open="1"]::before{content:"";position:absolute;top:-4px;bottom:-4px;right:-14px;width:16px}
      .ocq-rail[data-severity="warn"]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 60%,transparent);
        background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 16%, var(--dsw-alias-bg-overlay))}
      .ocq-rail[data-severity="danger"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 65%,transparent);
        background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 18%, var(--dsw-alias-bg-overlay))}
      .ocq-rail-mark{display:grid;place-items:center;flex:none;color:var(--dsw-alias-label-primary)}
      .ocq-rail-sep{width:22px;height:1px;flex:none;background:var(--dsw-alias-border-l1)}
      /* 三项从上到下堆叠；每一项内部是「标签 + 竖向柱状进度条 + 百分比」，
         没有并排的横条，也没有任何水平排布变体。 */
      .ocq-rail-bars{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;flex:none}
      .ocq-rail-item{display:flex;flex-direction:column;align-items:center;gap:3px;line-height:1;flex:none}
      .ocq-rail-tag{font-size:9px;font-weight:700;letter-spacing:.3px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
      .ocq-rail-pct{font-size:10px;font-weight:700;color:var(--dsw-alias-label-primary);white-space:nowrap}
      .ocq-rail-track{position:relative;width:6px;height:34px;flex:none;border-radius:999px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent);overflow:visible}
      .ocq-rail-fill{display:block;position:absolute;left:0;right:0;bottom:0;height:0;border-radius:999px;transition:height .5s ease}
      .ocq-rail-time{position:absolute;z-index:2;left:-3px;right:-3px;bottom:0;height:2px;border-radius:1px;
        background:var(--dsw-alias-state-business-primary);pointer-events:none}
      .ocq-rail-time[data-ahead="1"]{background:var(--dsw-alias-state-error-primary)}
      .ocq-rail-track.ocq-skel{overflow:hidden;background:color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent)}
      .ocq-rail-track.ocq-skel::after{content:"";position:absolute;inset:0;transform:translateY(-100%);
        background:linear-gradient(180deg, transparent, color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent), transparent);
        animation:ocq-rail-shimmer-y 1.2s ease-in-out infinite}
      @keyframes ocq-rail-shimmer-y{to{transform:translateY(100%)}}
      /* 收起态（data-open="0"）：隐藏图标、分隔线、百分比与标签，只留三条竖向用量柱 */
      .ocq-rail[data-open="0"] .ocq-rail-mark,
      .ocq-rail[data-open="0"] .ocq-rail-sep,
      .ocq-rail[data-open="0"] .ocq-rail-pct,
      .ocq-rail[data-open="0"] .ocq-rail-tag{display:none}
      .ocq-rail[data-open="0"] .ocq-rail-bars{gap:5px}
      .ocq-rail[data-open="0"] .ocq-rail-item{gap:0}
      .ocq-rail[data-open="0"] .ocq-rail-track{width:5px;height:32px}
      /* 展开态：内容以延迟的“水珠渗出”淡入，避免宽度动画中文字被挤压 */
      .ocq-rail[data-open="1"] .ocq-rail-mark{animation:ocq-rail-drop-in .3s .16s ease-out both}
      .ocq-rail[data-open="1"] .ocq-rail-pct{animation:ocq-rail-drop-in .3s .2s ease-out both}
      .ocq-rail[data-open="1"] .ocq-rail-tag{animation:ocq-rail-drop-in .3s .24s ease-out both}
      .ocq-rail[data-open="1"] .ocq-rail-bars{animation:ocq-rail-stretch .38s cubic-bezier(.34,1.56,.64,1) both;transform-origin:right center}
      @keyframes ocq-rail-drop-in{from{opacity:0;transform:scaleX(.35);filter:blur(2px)}to{opacity:1;transform:scaleX(1);filter:blur(0)}}
      @keyframes ocq-rail-stretch{from{transform:scaleX(.7)}to{transform:scaleX(1)}}
      @media (prefers-reduced-motion: reduce){
        .ocq-rail{transition:none}
        .ocq-rail[data-open="1"] .ocq-rail-mark,.ocq-rail[data-open="1"] .ocq-rail-pct,
        .ocq-rail[data-open="1"] .ocq-rail-tag,.ocq-rail[data-open="1"] .ocq-rail-bars{animation:none}
      }

      /* ---- popover: deeper glass shell ---- */
      .ocq-pop{position:fixed;z-index:${Z_POP};box-sizing:border-box;width:320px;max-height:min(70vh,540px);overflow-y:auto;overflow-x:hidden;
        display:flex;flex-direction:column;gap:9px;
        background:var(--dsw-alias-bg-overlay);
        background:
          linear-gradient(150deg, rgba(255,255,255,.13), rgba(255,255,255,0) 34%, rgba(255,255,255,0) 70%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-bg-overlay) 62%, transparent);
        -webkit-backdrop-filter:blur(34px) saturate(210%) brightness(1.06) contrast(1.02);
        backdrop-filter:blur(34px) saturate(210%) brightness(1.06) contrast(1.02);
        color:var(--dsw-alias-label-primary);
        border:1px solid rgba(255,255,255,.14);
        border-radius:18px;
        box-shadow:
          0 30px 80px rgba(0,0,0,.38),
          0 4px 14px rgba(0,0,0,.22),
          inset 0 1px 0 rgba(255,255,255,.24),
          inset 0 -1px 0 rgba(0,0,0,.20);
        padding:12px 13px;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:13px}
      .ocq-pop::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
        background:radial-gradient(130% 70% at 14% 0%, rgba(255,255,255,.18), rgba(255,255,255,0) 60%)}
      /* 右侧吸附的面板用 border-box 保证 width:320px 是包络宽度，弹层与胶囊之间才留得住 8px 间隙 */
      .ocq-pop[data-rail="1"]{box-sizing:border-box;transform-origin:right center;
        animation:ocq-pop-drop-rail .46s cubic-bezier(.22,1.28,.36,1) both}
      /* 点击展开的信息面板沿用右侧胶囊的“水滴融入”动画：
         从靠胶囊的一侧带一点回弹地舒展开，由模糊聚拢到清晰。 */
      @keyframes ocq-pop-drop-rail{
        0%{opacity:0;transform:translateY(-50%) translateX(34px) scale(.58);filter:blur(10px)}
        55%{opacity:1;filter:blur(0)}
        76%{transform:translateY(-50%) translateX(-4px) scale(1.015)}
        100%{opacity:1;transform:translateY(-50%) translateX(0) scale(1);filter:blur(0)}
      }
      /* 桌面浮窗的面板也用同一套语言，只是从右下方弹入 */
      .ocq-pop[data-rail="0"]{transform-origin:right bottom;
        animation:ocq-pop-drop-float .42s cubic-bezier(.22,1.28,.36,1) both}
      @keyframes ocq-pop-drop-float{
        0%{opacity:0;transform:translate(20px,20px) scale(.66);filter:blur(10px)}
        55%{opacity:1;filter:blur(0)}
        76%{transform:translate(-2px,-1px) scale(1.015)}
        100%{opacity:1;transform:translate(0,0) scale(1);filter:blur(0)}
      }
      .ocq-pop[data-rail="1"] .ocq-pop-head,
      .ocq-pop[data-rail="0"] .ocq-pop-head{animation:ocq-pop-content-in .34s .12s ease-out both}
      @keyframes ocq-pop-content-in{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}
      /* 遮罩淡入，避免面板弹入时背景突然变暗 */
      .ocq-backdrop{animation:ocq-backdrop-in .22s ease-out both}
      @keyframes ocq-backdrop-in{from{opacity:0}to{opacity:1}}
      .ocq-pop .ocq-card{background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 46%, transparent);
        border-color:rgba(255,255,255,.10)}
      .ocq-pop .ocq-stat{background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 34%, transparent);
        border-color:rgba(255,255,255,.08)}
      @supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
        .ocq-float{background:var(--dsw-alias-bg-overlay)}
        .ocq-rail{background:var(--dsw-alias-bg-overlay)}
        .ocq-pop{background:var(--dsw-alias-bg-overlay)}
        .ocq-pop .ocq-card{background:var(--dsw-alias-bg-layer-1)}
        .ocq-pop .ocq-stat{background:var(--dsw-alias-bg-layer-1)}
      }
      .ocq-pop-head{display:flex;align-items:center;gap:8px}
      .ocq-pop-title{font-weight:700;font-size:13.5px}
      .ocq-pop-sub{font-size:11px;color:var(--dsw-alias-label-secondary)}
      .ocq-pop-spacer{flex:1}
      .ocq-pop .ocq-icon-btn{width:24px;height:24px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:13px;line-height:1}
      .ocq-pop .ocq-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
      .ocq-pop .ocq-card{padding:10px 11px;border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .ocq-pop .ocq-big{font-size:21px}
      .ocq-pop .ocq-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
      .ocq-pop .ocq-stat{padding:7px 4px}
      .ocq-pop .ocq-stat-num{font-size:14px}
      .ocq-pop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}
      .ocq-pop-foot-left{display:flex;align-items:center;gap:7px;min-width:0}
      /* ---- source switch: logo button on the capsule, dot pair in the panel footer ---- */
      .ocq-mark-btn,[data-source-switch]{padding:0;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;border-radius:7px}
      .ocq-mark-btn:hover,[data-source-switch]:hover{filter:brightness(1.15)}
      .ocq-mark-btn:focus-visible,[data-source-switch]:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .ocq-float-mark[data-source-switch]{display:grid;place-items:center;align-self:stretch}
      .ocq-float-mark[data-source-switch] svg{position:static;transform:none}
      .ocq-float-mark[data-source-switch] img{box-shadow:0 2px 6px rgba(0,0,0,.35)}
      .ocq-rail-mark[data-source-switch]{display:grid;place-items:center}
      .ocq-rail-open{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:0;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;border-radius:999px}
      .ocq-rail-open:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .ocq-rail[data-open="0"] .ocq-rail-open{gap:0}
      .ocq-source-dots{display:inline-flex;align-items:center;gap:5px}
      .ocq-source-dot{width:14px;height:14px;padding:0;border:0;border-radius:50%;background:transparent;display:grid;place-items:center;cursor:pointer}
      .ocq-source-dot-core{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);opacity:.45;transition:opacity .2s,background .2s,transform .2s}
      .ocq-source-dot[data-active="1"] .ocq-source-dot-core{background:var(--dsw-alias-brand-primary);opacity:1;transform:scale(1.15)}
      .ocq-source-dot:hover .ocq-source-dot-core{opacity:.9}
      .ocq-source-dot:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
      /* ---- settings tabs ---- */
      .ocq-tabs{display:flex;gap:4px;padding:3px;border-radius:11px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);align-self:flex-start}
      .ocq-tab{padding:6px 14px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
      .ocq-tab:hover{color:var(--dsw-alias-label-primary)}
      .ocq-tab[aria-selected="true"]{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
      .ocq-tab:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
      @media (prefers-reduced-motion: reduce){.ocq-bar-fill{transition:none}.ocq-spin{animation:none}.ocq-pop[data-rail="0"],.ocq-pop[data-rail="1"],.ocq-pop[data-rail="0"] .ocq-pop-head,.ocq-pop[data-rail="1"] .ocq-pop-head,.ocq-backdrop{animation:none;filter:none}}
    `

    // ---------- shared store ----------
    // Per-source data lives in `bySource`; the top-level report / keyStatus /
    // loading / refreshing / error / lastFetch / keyMessage fields mirror the
    // active source so every existing component keeps reading `store.report`.
    const emptySourceState = () => ({
      report: null,
      keyStatus: null,
      loading: false,
      refreshing: false,
      error: null,
      lastFetch: 0,
      keyMessage: '',
    })
    const SOURCE_FIELDS = ['report', 'keyStatus', 'loading', 'refreshing', 'error', 'lastFetch', 'keyMessage']
    const store = {
      report: null,
      keyStatus: null,
      loading: false,
      refreshing: false,
      error: null,
      lastFetch: 0,
      source: 'opencode',
      bySource: { opencode: emptySourceState(), commandcode: emptySourceState() },
      planOverride: '',
      settingsTab: 'usage',
      popoverOpen: false,
      widgetHidden: false,
      miniCapsule: false,
      capsuleMode: 'float',
      railWindows: RAIL_DEFAULT.slice(),
      position: null,
      capsuleRect: null,
      keyMessage: '',
      listeners: new Set(),
      emit() {
        for (const listener of this.listeners) listener()
      },
      subscribe(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
      },
      set(patch) {
        Object.assign(this, patch)
        this.emit()
      },
    }

    function readLocal(key) {
      try {
        const raw = window.localStorage.getItem(key)
        return raw === null ? null : JSON.parse(raw)
      } catch {
        return null
      }
    }
    function writeLocal(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch {
        /* private mode */
      }
    }

    store.widgetHidden = readLocal(HIDDEN_KEY) === true
    store.miniCapsule = readLocal(MINI_KEY) === true
    store.capsuleMode = normalizeMode(readLocal(MODE_KEY))
    store.railWindows = normalizeRailWindows(readLocal(RAIL_WINDOWS_KEY))
    store.miniTipDismissed = readLocal(TIP_KEY) === true
    store.position = readLocal(POS_KEY)
    store.refreshMs = clampRefresh(readLocal(REFRESH_KEY) ?? REFRESH_DEFAULT)
    store.source = normalizeSource(readLocal(SOURCE_KEY))
    store.planOverride = typeof readLocal(PLAN_KEY) === 'string' ? readLocal(PLAN_KEY) : ''
    Object.assign(store, pickSourceFields(store.bySource[store.source]))

    function pickSourceFields(state) {
      const out = {}
      for (const field of SOURCE_FIELDS) out[field] = state[field]
      return out
    }

    // Write into one source's state; only the active source is mirrored to the
    // top-level fields, so a late response for the other source cannot clobber
    // what the user is looking at.
    function patchSource(source, patch) {
      const target = source || store.source
      const state = store.bySource[target]
      Object.assign(state, patch)
      if (target === store.source) store.set(pickSourceFields(state))
      // A background source still has visible consumers (the Query tab shows
      // both key cards and the Command Code plan card), so always re-render.
      else store.emit()
    }

    function setSource(source) {
      const next = normalizeSource(source)
      if (next === store.source) return
      writeLocal(SOURCE_KEY, next)
      store.set({ source: next, ...pickSourceFields(store.bySource[next]) })
      const state = store.bySource[next]
      if (!state.report && !state.loading) loadReport(false, next)
      if (!state.keyStatus) loadKeyStatus(next)
    }

    function switchSource() {
      setSource(store.source === 'opencode' ? 'commandcode' : 'opencode')
    }

    function setPlanOverride(value) {
      store.set({ planOverride: value })
      writeLocal(PLAN_KEY, value)
      loadReport(true, 'commandcode')
    }

    // 设置页与胶囊共用的两个写入点：先更新 store（触发订阅组件重渲染），
    // 再持久化，保证界面即时响应、下次启动也能恢复。
    function setCapsuleMode(mode) {
      const next = normalizeMode(mode)
      store.set({ capsuleMode: next })
      writeLocal(MODE_KEY, next)
    }
    function toggleRailWindow(key) {
      if (!RAIL_KEYS.includes(key)) return
      const current = store.railWindows
      let next
      if (current.includes(key)) {
        // 至少保留一项：关掉最后一个时不写入、不改变状态。
        if (current.length <= 1) return
        next = current.filter((entry) => entry !== key)
      } else {
        next = RAIL_KEYS.filter((entry) => current.includes(entry) || entry === key)
      }
      store.set({ railWindows: next })
      writeLocal(RAIL_WINDOWS_KEY, next)
    }

    function useStore() {
      const [, force] = React.useState(0)
      React.useEffect(() => store.subscribe(() => force((tick) => tick + 1)), [])
      return store
    }

    function useNow(intervalMs) {
      const [now, setNow] = React.useState(() => Date.now())
      React.useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), intervalMs)
        return () => clearInterval(timer)
      }, [intervalMs])
      return now
    }

    async function loadReport(force, source) {
      const target = source || store.source
      const state = store.bySource[target]
      patchSource(target, force ? { refreshing: true, error: null } : { loading: state.report ? false : true, error: null })
      try {
        const params = new URLSearchParams()
        if (force) params.set('refresh', '1')
        if (target === 'commandcode' && store.planOverride) params.set('plan', store.planOverride)
        const query = params.toString()
        const response = await fetch(`${SOURCES[target].report}${query ? `?${query}` : ''}`, {
          headers: { accept: 'application/json' },
          cache: 'no-store',
        })
        const body = await response.json().catch(() => null)
        if (!response.ok) throw new Error((body && body.error) || `HTTP ${response.status}`)
        if (!body || body.ok !== true) throw new Error(body && body.code === 'no-key' ? 'NO_KEY' : (body && body.error) || 'empty report')
        patchSource(target, { report: body, error: null, lastFetch: Date.now(), loading: false, refreshing: false })
      } catch (error) {
        patchSource(target, { error: error && error.message ? error.message : String(error), loading: false, refreshing: false })
      }
    }

    async function loadKeyStatus(source) {
      const target = source || store.source
      try {
        const response = await fetch(SOURCES[target].key, { headers: { accept: 'application/json' }, cache: 'no-store' })
        const body = await response.json().catch(() => null)
        if (response.ok && body && body.ok) patchSource(target, { keyStatus: body })
      } catch {
        /* the report's no-key state already explains it */
      }
    }

    async function saveKey(value, source) {
      const target = source || store.source
      patchSource(target, { keyMessage: '' })
      try {
        const response = await fetch(SOURCES[target].key, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ apiKey: value }),
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || !body?.ok) throw new Error((body && body.error) || `HTTP ${response.status}`)
        patchSource(target, { keyStatus: body, keyMessage: 'saved' })
        await loadReport(true, target)
      } catch (error) {
        patchSource(target, { keyMessage: `error:${error && error.message ? error.message : String(error)}` })
      }
    }

    async function clearKey(source) {
      const target = source || store.source
      patchSource(target, { keyMessage: '' })
      try {
        const response = await fetch(SOURCES[target].key, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ clear: true }),
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || !body?.ok) throw new Error((body && body.error) || `HTTP ${response.status}`)
        patchSource(target, { keyStatus: body, keyMessage: 'cleared' })
        await loadReport(true, target)
      } catch (error) {
        patchSource(target, { keyMessage: `error:${error && error.message ? error.message : String(error)}` })
      }
    }

    function togglePopover() {
      const open = !store.popoverOpen
      store.set({ popoverOpen: open })
      if (open) {
        loadReport(true, store.source)
        if (!store.keyStatus) loadKeyStatus(store.source)
      }
    }
    function closePopover() {
      store.set({ popoverOpen: false })
    }

    // ---------- formatting ----------
    function credits(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      if (value !== 0 && Math.abs(value) < 0.01) return `$${value.toFixed(4)}`
      return `$${value.toFixed(2)}`
    }
    function money(value) {
      return credits(value)
    }
    function compact(value) {
      if (typeof value !== 'number') return '—'
      if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`
      if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`
      if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`
      return String(Math.round(value))
    }
    function clock(ms) {
      const date = new Date(ms)
      if (Number.isNaN(date.getTime())) return '—'
      const now = new Date()
      const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
      const days = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000)
      if (days === 0) return time
      if (days === 1) return `+1 ${time}`
      return `${date.getMonth() + 1}/${date.getDate()} ${time}`
    }
    function shortDate(iso) {
      if (!iso) return null
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return null
      return `${date.getMonth() + 1}/${date.getDate()}`
    }
    function relative(ts, tr, now) {
      if (!ts) return ''
      const diff = Math.max(0, (now || Date.now()) - ts)
      if (diff < 5000) return tr('justNow')
      if (diff < 60000) return `${Math.floor(diff / 1000)} ${tr('secondsAgo')}`
      if (diff < 3600000) return `${Math.floor(diff / 60000)} ${tr('minutesAgo')}`
      if (diff < 86400000) return `${Math.floor(diff / 3600000)} ${tr('hoursAgo')}`
      return `${Math.floor(diff / 86400000)} ${tr('daysAgo')}`
    }
    // "还剩 21 天 4 小时" / "21d 4h left", for a deadline in the future.
    function futureText(ts, tr) {
      const diff = ts - Date.now()
      if (!Number.isFinite(diff)) return ''
      if (diff <= 0) return tr('periodEnded')
      const minutes = Math.max(1, Math.floor(diff / 60000))
      let body
      if (minutes < 60) {
        body = `${minutes}m`
      } else {
        const hours = Math.floor(minutes / 60)
        body = hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`
      }
      return `${tr('leftPrefix')} ${body}${tr('leftSuffix')}`.replace(/\s+/g, ' ').trim()
    }
    // How much of a usage window has elapsed; the tick on the bar. The Host
    // sends the API's resetsAt, so no fixed-window approximation
    // from a fixed window length is needed.
    function elapsedOf(data, now, fallbackMs) {
      if (!data || !data.resetAt) return null
      // OpenCode sends ISO strings; Command Code sends epoch milliseconds.
      const end = typeof data.resetAt === 'number' ? data.resetAt : Date.parse(data.resetAt)
      const start = data.periodStart
        ? Date.parse(data.periodStart)
        : fallbackMs > 0
          ? end - fallbackMs
          : NaN
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
      return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))
    }
    // One threshold pair for every gauge: amber at 70%, red at 90%. The bars,
    // the bar fills and the capsule tint all read the same two numbers.
    const WARN_PERCENT = 70
    const DANGER_PERCENT = 90

    function toneVar(percent) {
      if (percent === null || percent === undefined) return 'var(--dsw-alias-brand-primary)'
      if (percent >= DANGER_PERCENT) return 'var(--dsw-alias-state-error-primary)'
      if (percent >= WARN_PERCENT) return 'var(--dsw-alias-state-warn-primary)'
      return 'var(--dsw-alias-brand-primary)'
    }

    /** Worst of the active source's usage windows (Command Code also counts credits). */
    function severityFor(report, source) {
      if (!report) return null
      if (source === 'commandcode') {
        const windows = report.windows || {}
        const values = [report.credits && report.credits.percent, windows.fiveHour && windows.fiveHour.percent, windows.weekly && windows.weekly.percent]
          .filter((value) => typeof value === 'number' && Number.isFinite(value))
        if (!values.length) return null
        return toneName(Math.max(...values))
      }
      const go = report.goUsage && report.goUsage.windows
      const values = (go ? [go.rolling, go.weekly, go.monthly].filter(Boolean) : [])
        .map((window) => window.percent)
        .filter((value) => typeof value === 'number' && Number.isFinite(value))
      if (!values.length) return null
      const worst = Math.max(...values)
      if (worst >= DANGER_PERCENT) return 'danger'
      if (worst >= WARN_PERCENT) return 'warn'
      return 'ok'
    }

    /** The three Go usage meters: rolling 5-hour, weekly and monthly. */
    function windowGauges(report, tr, source) {
      if (source === 'commandcode') {
        const windows = report && report.windows
        if (!windows || windows.limited !== true) return []
        return [
          { key: 'rolling', tag: '5H', label: tr('fiveHour'), data: windows.fiveHour, windowMs: 5 * 3600000, countdownMode: 'hms' },
          { key: 'weekly', tag: 'W', label: tr('weekly'), data: windows.weekly, windowMs: 7 * 86400000, countdownMode: 'dhms' },
        ].filter((gauge) => gauge.data)
      }
      const go = report && report.goUsage && report.goUsage.available && report.goUsage.windows
      if (!go) return []
      return [
        { key: 'rolling', tag: '5H', label: tr('fiveHour'), data: go.rolling, windowMs: 5 * 3600000, countdownMode: 'hms' },
        { key: 'weekly', tag: 'W', label: tr('weekly'), data: go.weekly, windowMs: 7 * 86400000, countdownMode: 'dhms' },
        { key: 'monthly', tag: 'M', label: tr('monthly'), data: go.monthly, windowMs: 30 * 86400000, countdownMode: 'dhms' },
      ].filter((gauge) => gauge.data)
    }

    function Icon({ size }) {
      const s = size || 15
      // Official OpenCode mark, inlined so the client needs no asset route.
      // `currentColor` makes it read on both light and dark DSH themes.
      return h('svg', {
        viewBox: '0 0 240 300',
        width: s,
        height: Math.round(s * 1.25),
        fill: 'currentColor',
        'aria-hidden': 'true',
        style: {
          display: 'block',
          flex: 'none',
        },
      },
        h('path', { d: 'M180 240H60V120H180V240Z', fillOpacity: 0.2 }),
        h('path', { d: 'M180 60H60V240H180V60ZM240 300H0V0H240V300Z', fillRule: 'evenodd' }),
      )
    }

    /** Command Code mark: white glyph on black, from the original plugin (MIT). */
    function CommandCodeIcon({ size }) {
      const s = size || 15
      return h('img', {
        src: CC_LOGO,
        width: s,
        height: s,
        alt: '',
        'aria-hidden': 'true',
        draggable: false,
        style: {
          display: 'block',
          flex: 'none',
          borderRadius: Math.max(3, Math.round(s * 0.24)),
          objectFit: 'contain',
        },
      })
    }

    /** The mark of a data source, used by the capsule, the popover and Settings. */
    function SourceIcon({ source, size }) {
      return source === 'commandcode' ? h(CommandCodeIcon, { size }) : h(Icon, { size })
    }

    /** Worst-of tone for a gauge, shared by fills and the big number. */
    function toneName(percent) {
      if (typeof percent !== 'number' || !Number.isFinite(percent)) return 'ok'
      if (percent >= DANGER_PERCENT) return 'danger'
      if (percent >= WARN_PERCENT) return 'warn'
      return 'ok'
    }

    /** Fill colour: brand-primary below 70%; warn / danger use the state tones at full strength.
        (The track is lighter now, so the old warn-into-layer-2 mix lost too much contrast.) */
    function fillColor(percent) {
      return toneVar(percent)
    }

    // A small floor keeps sub-1% usage visible as a nub, but a true zero must
    // draw nothing: a stub at 0% reads as "a little used" and, in the compact
    // capsule where no percentage text exists to correct it, it is simply wrong.
    function fillWidth(percent, floor) {
      const value = typeof percent === 'number' && Number.isFinite(percent) ? percent : 0
      if (value <= 0) return '0%'
      return `${Math.max(floor, Math.min(100, value))}%`
    }

    // One bar carries two facts: the fill is usage, the tick is how much of the
    // cycle has already elapsed. Fill right of the tick = burning faster than
    // the clock, and the tick turns red to say so.
    function Bar({ percent, height, timePercent, timeTitle }) {
      const time = typeof timePercent === 'number' && Number.isFinite(timePercent) ? Math.min(100, Math.max(0, timePercent)) : null
      const ahead = time !== null && typeof percent === 'number' && percent - time > 1
      return h(
        'div',
        { className: 'ocq-bar', style: height ? { height } : undefined, title: time === null ? undefined : timeTitle },
        time === null ? null : h('div', { className: 'ocq-bar-elapsed', style: { width: `${time}%` } }),
        h('div', {
          className: 'ocq-bar-fill',
          'data-tone': toneName(percent),
          style: { width: fillWidth(percent, 2), background: fillColor(percent) },
        }),
        time === null
          ? null
          : h('span', {
              className: 'ocq-bar-time',
              'data-ahead': ahead ? '1' : '0',
              style: { left: `${time}%` },
              'aria-hidden': 'true',
            }),
      )
    }

    // Compact countdown for a window reset: "3h 12m 45s" or "2d 3h 12m",
    // dropping a leading zero unit ("59m 59s", "23h 59m").
    function countdownParts(ms, mode, now) {
      const total = Math.max(0, Math.floor((ms - (now || Date.now())) / 1000))
      const raw =
        mode === 'dhms'
          ? [Math.floor(total / 86400), 'd', Math.floor((total % 86400) / 3600), 'h', Math.floor((total % 3600) / 60), 'm']
          : [Math.floor((total % 86400) / 3600), 'h', Math.floor((total % 3600) / 60), 'm', total % 60, 's']
      const pairs = []
      for (let index = 0; index < raw.length; index += 2) pairs.push({ value: raw[index], unit: raw[index + 1] })
      while (pairs.length > 1 && pairs[0].value === 0) pairs.shift()
      return pairs
    }

    function Countdown({ ms, tr, mode, now }) {
      const pairs = countdownParts(ms, mode, now)
      const nodes = []
      if (tr('leftPrefix')) nodes.push(`${tr('leftPrefix')} `)
      pairs.forEach((pair, index) => {
        nodes.push(
          h('span', { key: `v${index}`, style: { fontWeight: 700, fontVariantNumeric: 'tabular-nums' } }, String(pair.value)),
        )
        nodes.push(`${pair.unit}${index === pairs.length - 1 ? '' : ' '}`)
      })
      if (tr('leftSuffix')) nodes.push(tr('leftSuffix'))
      return h(React.Fragment, null, nodes)
    }

    function Meter({ label, data, tr, compactMode, countdownMode, windowMs }) {
      const now = useNow(countdownMode === 'hms' ? 1000 : 30000)
      if (!data) return null
      const percent = data.percent || 0
      const timePercent = elapsedOf(data, now, windowMs)
      return h(
        'div',
        { style: { marginTop: compactMode ? 6 : 10 } },
        h(
          'div',
          { className: 'ocq-meta' },
          // 用量条上方只放窗口名称；百分比只在条下方出现一次。
          h('span', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, label),
        ),
        h(Bar, {
          percent,
          height: compactMode ? 6 : 8,
          timePercent,
          timeTitle: timePercent === null ? undefined : `${tr('timeProgress')} ${Math.round(timePercent)}%`,
        }),
        h(
          'div',
          { className: 'ocq-meta', style: { fontSize: 10.5 } },
          h(
            'span',
            null,
            // A period that just rolled over can arrive without `resetAt`. Show
            // the label with a dash instead of dropping the whole line, which
            // reads as "this window has no data".
            data.resetAt ? `${tr('windowReset')} ${clock(data.resetAt)} · ` : `${tr('windowReset')} —`,
            data.resetAt ? h(Countdown, { ms: typeof data.resetAt === 'number' ? data.resetAt : Date.parse(data.resetAt), tr, mode: countdownMode, now }) : '',
          ),
          h(
            'span',
            null,
            data.rateLimited
              ? tr('rateLimited')
              : data.scope
                ? `${Math.round(percent)}% · ${data.scope === 'each' ? tr('scopeEach') : tr('scopeCombined')}`
                : `${Math.round(percent)}%`,
          ),
        ),
      )
    }

    // First-run prompt inside the popover. The old no-key state reused the
    // settings copy ("enter one below") but the popover had no field below it,
    // so a new user had no idea where to paste the key. The field lives here
    // now, with the settings page as the alternative.
    function KeyPrompt({ tr }) {
      useStore()
      const [draft, setDraft] = React.useState('')
      const message = store.keyMessage
      const cc = store.source === 'commandcode'
      return h(
        'div',
        { className: 'ocq-keyprompt' },
        h('div', { className: 'ocq-keyprompt-title' }, cc ? tr('ccKeyPromptTitle') : tr('keyPromptTitle')),
        h('div', { className: 'ocq-note' }, cc ? tr('ccKeyPromptHint') : tr('keyPromptHint')),
        h(
          'div',
          { className: 'ocq-keyline' },
          h('input', {
            className: 'ocq-input',
            type: 'password',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: cc ? tr('ccApiKeyPlaceholder') : tr('apiKeyPlaceholder'),
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && draft.trim()) saveKey(draft.trim()).then(() => setDraft(''))
            },
          }),
          h(
            'button',
            {
              className: 'ocq-btn ocq-btn-primary',
              type: 'button',
              disabled: !draft.trim(),
              onClick: () => saveKey(draft.trim()).then(() => setDraft('')),
            },
            tr('apiKeySave'),
          ),
        ),
        message
          ? h(
              'div',
              { className: 'ocq-note', style: { marginTop: 6 }, 'data-error': message.startsWith('error:') ? '1' : '0' },
              message === 'saved' ? tr('apiKeySaved') : `${tr('error')}: ${message.slice(6)}`,
            )
          : null,
        h('div', { className: 'ocq-note', style: { marginTop: 8 } }, cc ? tr('ccKeyPromptWhere') : tr('keyPromptWhere')),
      )
    }

    function ErrorState({ tr, error, onRetry, source }) {
      const noKey = error === 'NO_KEY'
      return h(
        'div',
        { className: 'ocq-state' },
        noKey ? h('div', null, source === 'commandcode' ? tr('ccNoKey') : tr('noKey')) : h('div', { className: 'ocq-err' }, `${tr('error')}: ${error}`),
        h('button', { className: 'ocq-btn', type: 'button', style: { marginTop: 10 }, onClick: onRetry }, tr('retry')),
      )
    }

    function sourceLabel(source, tr, cc) {
      if (!source) return ''
      const text = String(source).toLowerCase()
      if (text.includes('auth.json') || text.includes('cli')) return cc ? tr('ccSrcCli') : tr('srcCli')
      if (text.includes('credential') || text.includes('file')) return tr('srcFile')
      if (text.includes('env')) return tr('srcEnv')
      if (text.includes('config')) return tr('srcConfig')
      return source
    }

    function KeyCard({ tr, source: sourceProp }) {
      useStore()
      const [draft, setDraft] = React.useState('')
      const source = sourceProp || store.source
      const state = store.bySource[source] || store
      const status = state.keyStatus
      const message = state.keyMessage
      const configured = status ? status.configured : null
      const cc = source === 'commandcode'
      return h(
        'div',
        { className: 'ocq-card', 'data-key-card': source },
        h(
          'div',
          { className: 'ocq-card-head' },
          h('div', { className: 'ocq-card-title' }, `${tr('apiKey')} · ${cc ? tr('sourceCommandCode') : tr('sourceOpenCode')}`),
          h(
            'span',
            { className: 'ocq-meta' },
            configured === null
              ? ''
              : h('span', { style: { color: configured ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-warn-primary)' } }, configured ? tr('apiKeyConfigured') : tr('apiKeyMissing')),
          ),
        ),
        h(
          'div',
          { className: 'ocq-note' },
          status && status.source ? `${tr('apiKeySource')}: ${sourceLabel(status.source, tr, cc)}` : '',
          status && status.writable ? ` · ${tr('apiKeyWritable')}` : status && status.configured ? ` · ${tr('apiKeyReadonly')}` : '',
        ),
        h(
          'div',
          { className: 'ocq-keyline' },
          h('input', {
            className: 'ocq-input',
            type: 'password',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: cc ? tr('ccApiKeyPlaceholder') : tr('apiKeyPlaceholder'),
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && draft.trim()) {
                saveKey(draft.trim(), source).then(() => setDraft(''))
              }
            },
          }),
          h(
            'button',
            {
              className: 'ocq-btn ocq-btn-primary',
              type: 'button',
              disabled: !draft.trim(),
              onClick: () => saveKey(draft.trim(), source).then(() => setDraft('')),
            },
            tr('apiKeySave'),
          ),
          status && status.writable
            ? h('button', { className: 'ocq-btn', type: 'button', onClick: () => clearKey(source) }, tr('apiKeyClear'))
            : null,
        ),
        h('div', { className: 'ocq-note', style: { marginTop: 8 } }, cc ? tr('ccApiKeyHint') : tr('apiKeyHint')),
        message
          ? h(
              'div',
              { className: 'ocq-note', style: { marginTop: 6 }, 'data-error': message.startsWith('error:') ? '1' : '0' },
              message === 'saved' ? tr('apiKeySaved') : message === 'cleared' ? tr('apiKeyCleared') : `${tr('error')}: ${message.slice(6)}`,
            )
          : null,
      )
    }

    function WorkspaceCard({ tr }) {
      useStore()
      const report = store.report
      if (!report) return null
      const credential = report.credential || {}
      const scopes = Array.isArray(credential.scopes) ? credential.scopes : []
      return h(
        'div',
        { className: 'ocq-card' },
        h(
          'div',
          { className: 'ocq-card-head' },
          h('div', { className: 'ocq-card-title' }, tr('workspace')),
          credential.role ? h('span', { className: 'ocq-chip' }, credential.role) : null,
        ),
        h(
          'div',
          { className: 'ocq-row' },
          h('span', { className: 'ocq-row-label' }, tr('workspace')),
          h('span', { className: 'ocq-row-val' }, (report.workspace && report.workspace.name) || '—'),
        ),
        h(
          'div',
          { className: 'ocq-row' },
          h('span', { className: 'ocq-row-label' }, tr('permissions')),
          h('span', { className: 'ocq-row-val', style: { fontSize: 11, textAlign: 'right' } }, scopes.length ? scopes.join(', ') : '—'),
        ),
      )
    }

    function ReportCards({ tr, compact: small }) {
      useStore()
      const report = store.report
      if (!report) return null
      if (store.source === 'commandcode') return h(CommandCodeCards, { tr, compact: small })
      const summary = report.summary
      const cards = []
      cards.push(
        h(
          'div',
          { className: 'ocq-card', key: 'windows' },
          h('div', { className: 'ocq-card-head' }, h('div', { className: 'ocq-card-title' }, tr('windows'))),
          windowGauges(report, tr).length
            ? h(
                React.Fragment,
                null,
                ...windowGauges(report, tr).map((gauge) =>
                  h(Meter, {
                    key: gauge.key,
                    label: gauge.label,
                    data: gauge.data,
                    tr,
                    compactMode: small,
                    countdownMode: gauge.countdownMode,
                    windowMs: gauge.windowMs,
                  }),
                ),
              )
            : h('div', { className: 'ocq-note' }, report.goUsage && report.goUsage.error ? tr('windowsUnavailable') : tr('noWindows')),
        ),
      )
      if (summary) {
        cards.push(
          h(
            'div',
            { className: 'ocq-card', key: 'period' },
            h(
              'div',
              { className: 'ocq-card-head' },
              h('div', { className: 'ocq-card-title' }, tr('period')),
              h('span', { className: 'ocq-meta' }, `${summary.range} · ${tr('autoRefresh')}`),
            ),
            h(
              'div',
              { className: 'ocq-grid', style: small ? undefined : { gridTemplateColumns: 'repeat(4, minmax(0,1fr))' } },
              h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, compact(summary.count)), h('div', { className: 'ocq-stat-lbl' }, tr('requests'))),
              h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, String(summary.days)), h('div', { className: 'ocq-stat-lbl' }, tr('success'))),
              h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, money(summary.cost)), h('div', { className: 'ocq-stat-lbl' }, tr('cost'))),
              small
                ? null
                : h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, compact(summary.tokens)), h('div', { className: 'ocq-stat-lbl' }, tr('tokens'))),
            ),
            h(
              'div',
              { className: 'ocq-row', style: { marginTop: 6 } },
              h('span', { className: 'ocq-row-label' }, tr('tokens')),
              h('span', { className: 'ocq-row-val' }, `${compact(summary.tokensIn)} / ${compact(summary.tokensOut)}`),
            ),
          ),
        )
      }
      if (!summary) {
        cards.push(
          h(
            'div',
            { className: 'ocq-card', key: 'usage-error' },
            h('div', { className: 'ocq-card-head' }, h('div', { className: 'ocq-card-title' }, tr('period'))),
            h('div', { className: 'ocq-note ocq-err' }, tr('usageUnavailable')),
          ),
        )
      }
      if (!small && report.models && report.models.length) {
        cards.push(
          h(
            'div',
            { className: 'ocq-card', key: 'models' },
            h('div', { className: 'ocq-card-head' }, h('div', { className: 'ocq-card-title' }, tr('models'))),
            ...report.models.map((entry) =>
              h(
                'div',
                { className: 'ocq-row', key: `${entry.provider}|${entry.model}` },
                h('span', { className: 'ocq-row-label', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `${entry.provider || ''} · ${entry.model}`),
                h('span', { className: 'ocq-row-val' }, `${credits(entry.cost)} · ${compact(entry.requests)}`),
              ),
            ),
          ),
        )
      }
      return h(React.Fragment, null, cards)
    }

    // ---------- Command Code cards (ported from miko-cn/dsh-commandcode-quota, MIT) ----------
    function CommandCodeCards({ tr, compact: small }) {
      useStore()
      const report = store.report
      if (!report) return null
      const credit = report.credits || {}
      const windows = report.windows || {}
      const summary = report.summary
      const now = Date.now()
      const periodPercent = (() => {
        if (!summary || !summary.periodStart || !summary.periodEnd) return null
        const start = Date.parse(summary.periodStart)
        const end = Date.parse(summary.periodEnd)
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
        return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))
      })()
      const cards = []
      cards.push(
        h(
          'div',
          { className: 'ocq-card', key: 'credit' },
          h('div', { className: 'ocq-card-head' }, h('div', { className: 'ocq-card-title' }, tr('credit'))),
          h(
            'div',
            { className: 'ocq-bigline' },
            h('span', { className: 'ocq-big', style: { color: toneVar(credit.percent) } }, credits(credit.remaining)),
            credit.total ? h('span', { className: 'ocq-big-unit' }, `/ ${credits(credit.total)} ${tr('creditsUnit')}`) : null,
          ),
          h(Bar, {
            percent: credit.percent,
            timePercent: periodPercent,
            timeTitle: periodPercent === null ? undefined : `${tr('timeProgress')} ${Math.round(periodPercent)}%`,
          }),
          h(
            'div',
            { className: 'ocq-meta' },
            h('span', null, `${tr('usedOf')} ${credits(credit.used)} / ${credits(credit.total)} ${tr('creditsUnit')}`),
            h('span', null, credit.percent !== null && credit.percent !== undefined ? `${credit.percent}%` : ''),
          ),
          summary && summary.periodEnd
            ? h(
                'div',
                { className: 'ocq-meta', style: { marginTop: 4 } },
                h(
                  'span',
                  null,
                  summary.periodStart
                    ? `${tr('periodRange')} ${shortDate(summary.periodStart)} – ${shortDate(summary.periodEnd)} · ${futureText(Date.parse(summary.periodEnd), tr)}`
                    : `${tr('renew')} ${shortDate(summary.periodEnd)} · ${futureText(Date.parse(summary.periodEnd), tr)}`,
                ),
              )
            : null,
          credit.purchased || credit.free
            ? h(
                'div',
                { className: 'ocq-meta', style: { marginTop: 4 } },
                h('span', null, tr('extraCredits')),
                h('span', null, `${credits(credit.purchased || 0)} + ${credits(credit.free || 0)} ${tr('creditsUnit')}`),
              )
            : null,
        ),
      )
      cards.push(
        h(
          'div',
          { className: 'ocq-card', key: 'windows' },
          h('div', { className: 'ocq-card-head' }, h('div', { className: 'ocq-card-title' }, tr('windows'))),
          windows.limited
            ? h(
                React.Fragment,
                null,
                h(Meter, { label: tr('fiveHour'), data: windows.fiveHour, tr, compactMode: small, countdownMode: 'hms', windowMs: 5 * 3600000 }),
                h(Meter, { label: tr('weekly'), data: windows.weekly, tr, compactMode: small, countdownMode: 'dhms', windowMs: 7 * 86400000 }),
              )
            : h('div', { className: 'ocq-note' }, tr('ccNoWindows')),
        ),
      )
      if (summary) {
        cards.push(
          h(
            'div',
            { className: 'ocq-card', key: 'period' },
            h(
              'div',
              { className: 'ocq-card-head' },
              h('div', { className: 'ocq-card-title' }, tr('ccPeriod')),
              h('span', { className: 'ocq-meta' }, tr('autoRefresh')),
            ),
            h(
              'div',
              { className: 'ocq-grid', style: small ? undefined : { gridTemplateColumns: 'repeat(4, minmax(0,1fr))' } },
              h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, compact(summary.count)), h('div', { className: 'ocq-stat-lbl' }, tr('requests'))),
              h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, summary.successRate !== null && summary.successRate !== undefined ? `${summary.successRate}%` : '—'), h('div', { className: 'ocq-stat-lbl' }, tr('successRate'))),
              h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, money(summary.cost)), h('div', { className: 'ocq-stat-lbl' }, tr('cost'))),
              small
                ? null
                : h('div', { className: 'ocq-stat' }, h('div', { className: 'ocq-stat-num' }, compact(summary.tokens)), h('div', { className: 'ocq-stat-lbl' }, 'tokens')),
            ),
            h(
              'div',
              { className: 'ocq-row', style: { marginTop: 6 } },
              h('span', { className: 'ocq-row-label' }, tr('tokens')),
              h('span', { className: 'ocq-row-val' }, `${compact(summary.tokensIn)} / ${compact(summary.tokensOut)}`),
            ),
          ),
        )
      }
      return h(React.Fragment, null, cards)
    }

    const PLAN_OPTIONS = [
      ['', 'auto'],
      ['individual-go', 'Go'],
      ['individual-goat', 'GOAT'],
      ['individual-pro', 'Pro'],
      ['individual-pro-v1', 'Pro (v1)'],
      ['individual-max', 'Max'],
      ['individual-ultra', 'Ultra'],
      ['teams-pro', 'Teams Pro'],
      ['individual-provider', 'Provider'],
    ]

    function PlanCard({ tr }) {
      useStore()
      // The plan tier belongs to Command Code, even when OpenCode is the
      // active source (the Query tab shows both sources at once).
      const report = store.bySource.commandcode.report
      const plan = report && report.plan
      return h(
        'div',
        { className: 'ocq-card' },
        h(
          'div',
          { className: 'ocq-card-head' },
          h('div', { className: 'ocq-card-title' }, tr('plan')),
          report && plan && plan.name ? h('span', { className: 'ocq-chip' }, plan.name) : null,
        ),
        h(
          'div',
          { className: 'ocq-row' },
          h('span', { className: 'ocq-row-label' }, tr('planTier')),
          h(
            'select',
            {
              className: 'ocq-input',
              style: { flex: '0 0 190px', padding: '5px 8px' },
              value: store.planOverride,
              onChange: (event) => setPlanOverride(event.target.value),
            },
            PLAN_OPTIONS.map(([value, label]) => h('option', { key: value || 'auto', value }, value === '' ? tr('planAuto') : label)),
          ),
        ),
        plan && plan.credits
          ? h(
              'div',
              { className: 'ocq-meta', style: { marginTop: 8 } },
              h('span', null, `${tr('planCaps')} ${credits(plan.fiveHourCap)} / ${credits(plan.weeklyCap)} ${tr('creditsUnit')}`),
              h('span', null, plan.source === 'override' ? tr('planOverride') : tr('planAuto')),
            )
          : h('div', { className: 'ocq-meta', style: { marginTop: 8 } }, tr('planAuto')),
        h('div', { className: 'ocq-note', style: { marginTop: 6 } }, tr('ccPlanHint')),
      )
    }
    // GitHub's octocat mark, inlined so the promo card needs no remote image.
    function GitHubMark({ size }) {
      const s = size || 16
      return h(
        'svg',
        { viewBox: '0 0 16 16', width: s, height: s, fill: 'currentColor', 'aria-hidden': 'true', style: { display: 'block', flex: 'none' } },
        h('path', {
          d: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z',
        }),
      )
    }

    // One short line of copy plus a prominent button: the pattern open-source
    // plugins use to ask for a star without turning Settings into an ad.
    function StarCard({ tr }) {
      return h(
        'div',
        { className: 'ocq-star' },
        h(
          'span',
          { className: 'ocq-star-mark', 'aria-hidden': 'true' },
          h(
            'svg',
            { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'currentColor', style: { display: 'block' } },
            h('path', { d: 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9L12 2.6z' }),
          ),
        ),
        h(
          'div',
          { className: 'ocq-star-main' },
          h('div', { className: 'ocq-star-title' }, tr('starTitle')),
          h('div', { className: 'ocq-star-body' }, tr('starBody')),
        ),
        h(
          'a',
          { className: 'ocq-star-btn', href: REPO, target: '_blank', rel: 'noreferrer', title: REPO },
          h(GitHubMark, { size: 14 }),
          h('span', null, tr('starCta')),
        ),
      )
    }

    function LastUpdated({ tr, now, refreshing, onRefresh }) {
      return h(
        'span',
        { className: 'ocq-meta', style: { gap: 8 } },
        refreshing
          ? h('span', null, tr('refreshing'))
          : h('span', null, store.lastFetch ? `${tr('updated')} ${relative(store.lastFetch, tr, now)}` : ''),
        h('button', { className: 'ocq-btn', type: 'button', style: { padding: '3px 10px', fontSize: 11 }, onClick: onRefresh, disabled: refreshing }, tr('refresh')),
      )
    }

    function SettingsPage(props) {
      const tr = typeof props.t === 'function' ? props.t : fallbackT
      const now = useNow(10000)
      useStore()
      React.useEffect(() => {
        loadKeyStatus('opencode')
        loadKeyStatus('commandcode')
        loadReport(true, store.source)
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadReport(false, store.source)
        }, 60000)
        return () => clearInterval(timer)
      }, [])

      const report = store.report
      const hidden = store.widgetHidden
      const refreshMinutes = Math.round(store.refreshMs / 60000)
      const source = store.source
      const cc = source === 'commandcode'
      const tab = store.settingsTab || 'usage'
      const setTab = (next) => {
        store.set({ settingsTab: next })
        // The Query tab shows the Command Code plan card even while OpenCode
        // is the active source, so make sure its report has been fetched.
        if (next === 'query' && !store.bySource.commandcode.report && !store.bySource.commandcode.loading) loadReport(false, 'commandcode')
      }
      const tabs = [
        ['usage', tr('settingsTabUsage')],
        ['ui', tr('settingsTabUi')],
        ['query', tr('settingsTabQuery')],
      ]

      // The floating-widget card sits right under the account card: the mini
      // capsule is a new, easy-to-miss option, so it goes above the numbers
      // instead of at the bottom of the page.
      const widgetCard = h(
        'div',
        { className: 'ocq-card' },
        h(
          'div',
          { className: 'ocq-card-head' },
          h('div', { className: 'ocq-card-title' }, tr('widget')),
          h('span', { className: 'ocq-new' }, tr('badgeNew')),
        ),
        h(
          'div',
          { className: 'ocq-row', style: { padding: '2px 0' } },
          h('span', { className: 'ocq-row-label' }, tr('widgetShow')),
          h(
            'button',
            {
              type: 'button',
              className: 'ocq-toggle',
              role: 'switch',
              'aria-checked': hidden ? 'false' : 'true',
              'aria-label': tr('widgetShow'),
              onClick: () => {
                const nextHidden = !store.widgetHidden
                store.set({ widgetHidden: nextHidden })
                writeLocal(HIDDEN_KEY, nextHidden)
              },
            },
            h('span', { className: 'ocq-toggle-thumb' }),
          ),
        ),
        hidden ? h('div', { className: 'ocq-note', style: { marginTop: 6 } }, tr('widgetHint')) : null,
        h(
          'div',
          { className: 'ocq-seg-row' },
          h('span', { className: 'ocq-row-label' }, tr('uiMode')),
          h(
            'div',
            { className: 'ocq-seg', role: 'radiogroup', 'aria-label': tr('uiMode') },
            h(
              'button',
              {
                type: 'button',
                className: 'ocq-seg-btn',
                role: 'radio',
                'data-ui-mode': 'float',
                'aria-checked': store.capsuleMode === 'float' ? 'true' : 'false',
                onClick: () => setCapsuleMode('float'),
              },
              tr('uiFloat'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'ocq-seg-btn',
                role: 'radio',
                'data-ui-mode': 'rail',
                'aria-checked': store.capsuleMode === 'rail' ? 'true' : 'false',
                onClick: () => setCapsuleMode('rail'),
              },
              tr('uiRail'),
            ),
          ),
        ),
        h('div', { className: 'ocq-note', style: { marginTop: 6 } }, tr('uiModeHint')),
        store.capsuleMode === 'rail'
          ? h(
              'div',
              { className: 'ocq-spot' },
              h(
                'div',
                { className: 'ocq-row', style: { padding: 0 } },
                h(
                  'span',
                  { className: 'ocq-row-label', style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } },
                  tr('railWindows'),
                ),
              ),
              ...RAIL_KEYS.map((key) => {
                const on = store.railWindows.includes(key)
                const last = on && store.railWindows.length <= 1
                const label = key === 'rolling' ? tr('fiveHour') : key === 'weekly' ? tr('weekly') : tr('monthly')
                return h(
                  'div',
                  { className: 'ocq-row', style: { padding: '2px 0' }, key },
                  h('span', { className: 'ocq-row-label' }, label),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'ocq-toggle',
                      role: 'switch',
                      'data-window-toggle': key,
                      'aria-checked': on ? 'true' : 'false',
                      'aria-disabled': last ? 'true' : 'false',
                      'aria-label': `${tr('railWindows')}: ${label}`,
                      onClick: () => toggleRailWindow(key),
                    },
                    h('span', { className: 'ocq-toggle-thumb' }),
                  ),
                )
              }),
              h('div', { className: 'ocq-note', style: { marginTop: 6 } }, tr('railWindowsHint')),
              h('div', { className: 'ocq-note', style: { marginTop: 4 } }, tr('railHint')),
            )
          : h(
              'div',
              { className: 'ocq-spot' },
              h(
                'div',
                { className: 'ocq-row', style: { padding: 0 } },
                h('span', { className: 'ocq-row-label', style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, tr('widgetMini')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'ocq-toggle',
                    role: 'switch',
                    'data-mini-toggle': '1',
                    'aria-checked': store.miniCapsule ? 'true' : 'false',
                    'aria-label': tr('widgetMini'),
                    onClick: () => {
                      const nextMini = !store.miniCapsule
                      store.set({ miniCapsule: nextMini })
                      writeLocal(MINI_KEY, nextMini)
                    },
                  },
                  h('span', { className: 'ocq-toggle-thumb' }),
                ),
              ),
              h('div', { className: 'ocq-note', style: { marginTop: 6 } }, tr('widgetMiniHint')),
            ),
        h(
          'div',
          { style: { marginTop: 14, borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: 12 } },
          h(
            'div',
            { className: 'ocq-row', style: { padding: 0 } },
            h('span', { className: 'ocq-row-label' }, tr('widgetRefresh')),
            h('span', { className: 'ocq-meta ocq-range-value' }, `${refreshMinutes} ${tr('refreshUnit')}`),
          ),
          h('input', {
            type: 'range',
            className: 'ocq-range',
            min: 1,
            max: 10,
            step: 1,
            value: refreshMinutes,
            'aria-label': tr('widgetRefresh'),
            style: { '--ocq-fill': `${((refreshMinutes - 1) / 9) * 100}%` },
            onChange: (event) => {
              const next = clampRefresh(Number(event.target.value) * 60000)
              store.set({ refreshMs: next })
              writeLocal(REFRESH_KEY, next)
            },
          }),
          h(
            'div',
            { className: 'ocq-range-scale' },
            h('span', null, '1'),
            h('span', null, '10'),
          ),
          h('div', { className: 'ocq-note', style: { fontSize: 10.5, marginTop: 4 } }, tr('refreshHint')),
        ),
      )

      const tabBar = h(
        'div',
        { className: 'ocq-tabs', role: 'tablist', 'aria-label': tr('settingsTabsAria') },
        ...tabs.map(([id, label]) =>
          h(
            'button',
            {
              key: id,
              type: 'button',
              role: 'tab',
              className: 'ocq-tab',
              'data-settings-tab': id,
              'aria-selected': tab === id ? 'true' : 'false',
              onClick: () => setTab(id),
            },
            label,
          ),
        ),
      )

      const headerCard = h(
        'div',
        { className: 'ocq-card' },
        h(
          'div',
          { className: 'ocq-card-head', style: { marginBottom: 4 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 10 } },
            h('span', { style: { display: 'grid', placeItems: 'center', width: 30, height: 30 } }, h(SourceIcon, { source, size: cc ? 24 : 24 })),
            h(
              'div',
              null,
              h('div', { style: { fontWeight: 700, fontSize: 14 } }, cc ? tr('sourceCommandCode') : tr('title')),
              h('div', { className: 'ocq-meta', style: { justifyContent: 'flex-start', gap: 6 } },
                report && report.account ? (report.account.userName ? report.account.userName : '') : '',
                report && report.credential && report.credential.keyPrefix ? h('span', { className: 'ocq-chip' }, report.credential.keyPrefix) : null,
                report && report.plan && report.plan.name ? h('span', { className: 'ocq-chip' }, report.plan.name) : null,
              ),
            ),
          ),
          h(LastUpdated, { tr, now, refreshing: store.refreshing, onRefresh: () => loadReport(true, source) }),
        ),
      )

      const usageTab = h(
        React.Fragment,
        null,
        headerCard,
        !report && store.loading
          ? h('div', { className: 'ocq-state' }, h('div', { className: 'ocq-spin' }), cc ? tr('ccLoading') : tr('loading'))
          : !report && store.error
            ? h('div', { className: 'ocq-card' }, h(ErrorState, { tr, error: store.error, source, onRetry: () => loadReport(true, source) }))
            : null,
        report
          ? h(
              React.Fragment,
              null,
              h(ReportCards, { tr }),
              cc ? h(PlanCard, { tr }) : h(WorkspaceCard, { tr }),
              store.error ? h('div', { className: 'ocq-card' }, h('div', { className: 'ocq-note ocq-err' }, `${tr('error')}: ${store.error}`)) : null,
              h(
                'div',
                { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 } },
                h('span', { className: 'ocq-meta' }, report.fetchedAt ? `${tr('updated')} ${relative(Date.parse(report.fetchedAt), tr, now)}` : ''),
                h('a', { className: 'ocq-link', href: SOURCES[source].console, target: '_blank', rel: 'noreferrer' }, tr('studio')),
              ),
            )
          : null,
        h(StarCard, { tr }),
      )

      const uiTab = h(React.Fragment, null, widgetCard)

      const sourcePicker = h(
        'div',
        { className: 'ocq-card' },
        h('div', { className: 'ocq-card-head' }, h('div', { className: 'ocq-card-title' }, tr('querySources'))),
        h(
          'div',
          { className: 'ocq-seg', role: 'radiogroup', 'aria-label': tr('querySources') },
          ...SOURCE_IDS.map((id) =>
            h(
              'button',
              {
                key: id,
                type: 'button',
                className: 'ocq-seg-btn',
                role: 'radio',
                'data-source-pick': id,
                'aria-checked': source === id ? 'true' : 'false',
                onClick: () => setSource(id),
              },
              id === 'commandcode' ? tr('sourceCommandCode') : tr('sourceOpenCode'),
            ),
          ),
        ),
        h('div', { className: 'ocq-note', style: { marginTop: 8 } }, tr('querySourceHint')),
      )

      const queryTab = h(
        React.Fragment,
        null,
        sourcePicker,
        h(KeyCard, { tr, source: 'opencode' }),
        h(KeyCard, { tr, source: 'commandcode' }),
        h(PlanCard, { tr }),
      )

      return h(
        'div',
        { className: 'ocq-page' },
        tabBar,
        tab === 'ui' ? uiTab : tab === 'query' ? queryTab : usageTab,
      )
    }

    function FloatingWidget(props) {
      const tr = typeof props.t === 'function' ? props.t : fallbackT
      const now = useNow(30000)
      const mini = store.miniCapsule
      useStore()
      const [rect, setRect] = React.useState(null)
      const [dragging, setDragging] = React.useState(false)
      // 右侧吸附胶囊的展开态：默认收起成细条；鼠标划入、键盘聚焦或面板打开时展开。
      const [railOpen, setRailOpen] = React.useState(false)
      const railHover = React.useRef(false)
      const railFocused = React.useRef(false)
      const capsule = React.useRef(null)
      const dragState = React.useRef(null)

      const clamp = (left, top) => {
        const width = capsule.current ? capsule.current.offsetWidth : 160
        const maxLeft = Math.max(8, window.innerWidth - width - 8)
        const maxTop = Math.max(8, window.innerHeight - 58 - 8)
        return { left: Math.min(Math.max(8, left), maxLeft), top: Math.min(Math.max(8, top), maxTop) }
      }

      // Restore the saved position, or start above the Command Code capsule's
      // default spot (bottom-right, ~110px from the bottom) so the two
      // plugins' capsules do not overlap on first run.
      React.useEffect(() => {
        const saved = store.position
        const pos = saved ? clamp(saved.left, saved.top) : clamp(window.innerWidth - 240, window.innerHeight - 240)
        store.set({ position: pos })
        const onResize = () => store.set({ position: clamp(store.position.left, store.position.top) })
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [])

      React.useEffect(() => {
        // First paint must not wait for the beat: load immediately, and refresh
        // when the page comes back to the foreground. The interval itself is
        // user-configurable in Settings (default 5 minutes).
        if (!store.report && !store.loading) loadReport(false, store.source)
        const onVisible = () => {
          if (document.visibilityState === 'visible') loadReport(false, store.source)
        }
        document.addEventListener('visibilitychange', onVisible)
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadReport(false, store.source)
        }, store.refreshMs)
        return () => {
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [store.refreshMs])

      React.useEffect(() => {
        if (!store.popoverOpen) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') closePopover()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [store.popoverOpen])

      // 面板开着或键盘焦点还在胶囊上时，鼠标移出也不收回，避免“点到一半缩回去”。
      const railHasFocus = () => {
        try {
          const active = document.activeElement
          const node = capsule.current
          // 胶囊本身获得焦点（不是内部元素）也算“还在胶囊上”。
          return !!(active && node && (active === node || (typeof node.contains === 'function' && node.contains(active))))
        } catch {
          return false
        }
      }
      // 只有“键盘聚焦”才应该阻止鼠标移出时收回收起：鼠标点击胶囊同样会让它获得焦点，
      // 但点击后焦点会一直留在胶囊上；如果把它也当成键盘聚焦，点开/关闭面板后
      // 鼠标移出就再也收不回细条。:focus-visible 恰好区分这两种焦点来源。
      const railFocusedForKeyboard = () => {
        if (!railFocused.current || !railHasFocus()) return false
        try {
          const node = capsule.current
          if (node && typeof node.matches === 'function') return node.matches(':focus-visible')
          return true
        } catch {
          return false
        }
      }
      const onRailEnter = () => {
        railHover.current = true
        setRailOpen(true)
      }
      const onRailLeave = () => {
        railHover.current = false
        if (store.popoverOpen) return
        // 鼠标移出时，只有键盘焦点还在胶囊内才保持展开；点击留下的焦点不算。
        if (railFocusedForKeyboard()) return
        setRailOpen(false)
      }
      const onRailFocus = () => {
        railFocused.current = true
        setRailOpen(true)
      }
      const onRailBlur = (event) => {
        // 只在焦点离开整个胶囊时收起；内部子元素之间移动焦点不收起。
        const next = event && event.relatedTarget
        if (next && event.currentTarget && typeof event.currentTarget.contains === 'function' && event.currentTarget.contains(next)) return
        railFocused.current = false
        if (!store.popoverOpen && !railHover.current) setRailOpen(false)
      }
      // 面板关闭后，如果鼠标已不在胶囊上、也没有键盘焦点停在胶囊内，就收回细条。
      React.useEffect(() => {
        if (store.popoverOpen) return
        if (!railHover.current && !railFocusedForKeyboard()) {
          railFocused.current = false
          setRailOpen(false)
        }
      }, [store.popoverOpen])

      const onPointerDown = (event) => {
        if (event.button !== 0) return
        const start = { x: event.clientX, y: event.clientY, left: store.position.left, top: store.position.top }
        dragState.current = { start, moved: false }
        setDragging(true)
        event.currentTarget.setPointerCapture?.(event.pointerId)
      }
      const onPointerMove = (event) => {
        const state = dragState.current
        if (!state) return
        const dx = event.clientX - state.start.x
        const dy = event.clientY - state.start.y
        if (!state.moved && Math.abs(dx) + Math.abs(dy) < 4) return
        state.moved = true
        const pos = clamp(state.start.left + dx, state.start.top + dy)
        store.set({ position: pos })
      }
      const onPointerUp = (event) => {
        const state = dragState.current
        dragState.current = null
        setDragging(false)
        event.currentTarget.releasePointerCapture?.(event.pointerId)
        if (state && state.moved) {
          writeLocal(POS_KEY, store.position)
        } else {
          togglePopover()
        }
      }

      if (store.widgetHidden) return null
      const railMode = store.capsuleMode === 'rail'
      const position = store.position
      // 右侧胶囊固定在窗体右边，不需要拖动位置；浮窗仍然要等位置就绪。
      if (!railMode && !position) return null

      const report = store.report
      const source = store.source
      const cc = source === 'commandcode'
      const severity = severityFor(report, source)
      const gauges = windowGauges(report, tr, source).map((gauge) => ({
        ...gauge,
        time: elapsedOf(gauge.data, now, gauge.windowMs),
      }))
      // 右侧胶囊按用户勾选顺序渲染；没有数据的窗口保留占位项，
      // 颜色只由当前可见窗口决定（隐藏窗口再高也不影响）。
      // Command Code 只有 5 小时与每周两个窗口，没有每月；至少保留一项。
      let railKeys = (cc ? ['rolling', 'weekly'] : RAIL_KEYS).filter((key) => store.railWindows.includes(key))
      if (!railKeys.length) railKeys = cc ? ['rolling', 'weekly'] : RAIL_KEYS.slice()
      const railGauges = railKeys.map((key) => {
        return gauges.find((gauge) => gauge.key === key) || { key, tag: RAIL_TAGS[key], data: null, time: null }
      })
      const railSeverity = (() => {
        const values = railGauges
          .filter((gauge) => gauge.data)
          .map((gauge) => gauge.data.percent)
          .filter((value) => typeof value === 'number' && Number.isFinite(value))
        return values.length ? toneName(Math.max(...values)) : 'ok'
      })()

      // Compact mode: the usage bars and nothing else. No label on the left,
      // no percentage on the right — read at a glance, numbers in the popover.
      const miniBar = (gauge) =>
        h(
          'span',
          { key: gauge.key, className: 'ocq-float-row' },
          h(
            'span',
            { className: 'ocq-float-track' },
            h('span', {
              className: 'ocq-float-fill',
              'data-tone': toneName(gauge.data.percent),
              style: {
                width: fillWidth(gauge.data.percent, 3),
                background: fillColor(gauge.data.percent),
              },
            }),
            gauge.time === null || gauge.time === undefined
              ? null
              : h('span', {
                  className: 'ocq-float-time',
                  'data-ahead': (gauge.data.percent || 0) - gauge.time > 1 ? '1' : '0',
                  style: { left: `${gauge.time}%` },
                }),
          ),
        )
      const miniRows = gauges.map(miniBar)
      const fullRow = (gauge) =>
        h(
          'span',
          { key: gauge.key, className: 'ocq-float-row' },
          h('span', { className: 'ocq-float-tag' }, gauge.tag),
          h(
            'span',
            { className: 'ocq-float-track' },
            h('span', {
              className: 'ocq-float-fill',
              'data-tone': toneName(gauge.data.percent),
              style: { width: fillWidth(gauge.data.percent, 3), background: fillColor(gauge.data.percent) },
            }),
            gauge.time === null || gauge.time === undefined
              ? null
              : h('span', {
                  className: 'ocq-float-time',
                  'data-ahead': (gauge.data.percent || 0) - gauge.time > 1 ? '1' : '0',
                  style: { left: `${gauge.time}%` },
                }),
          ),
          h('span', { className: 'ocq-float-pct' }, `${Math.round(gauge.data.percent || 0)}%`),
        )
      const fullRows = gauges.map(fullRow)
      // Nothing to draw yet (first load, or no usage windows): keep the
      // shape of the pill instead of collapsing it into an empty box.
      const placeholderRows = [
        h(
          'span',
          { className: 'ocq-float-row', key: 'placeholder-rolling' },
          h('span', { className: 'ocq-float-tag' }, '5H'),
          h('span', { className: 'ocq-float-track ocq-skel' }),
          h('span', { className: 'ocq-float-pct' }, '—'),
        ),
        h(
          'span',
          { className: 'ocq-float-row', key: 'placeholder-weekly' },
          h('span', { className: 'ocq-float-tag' }, 'W'),
          h('span', { className: 'ocq-float-track ocq-skel' }),
          h('span', { className: 'ocq-float-pct' }, '—'),
        ),
        cc ? null : h(
          'span',
          { className: 'ocq-float-row', key: 'placeholder-monthly' },
          h('span', { className: 'ocq-float-tag' }, 'M'),
          h('span', { className: 'ocq-float-track ocq-skel' }),
          h('span', { className: 'ocq-float-pct' }, '—'),
        ),
      ].filter(Boolean)
      if (!miniRows.length) {
        miniRows.push(
          store.error
            ? h(
                'span',
                { key: 'error', className: 'ocq-float-row' },
                h('span', { className: 'ocq-float-credit ocq-float-err' }, tr('shortError')),
              )
            : h('span', { key: 'skeleton', className: 'ocq-float-row' }, h('span', { className: 'ocq-float-track ocq-skel' })),
        )
      }

      // 右侧吸附胶囊默认收起成细条；“展开”只在鼠标划入、键盘聚焦或面板打开时发生，
      // 不落盘（每次进入页面都从收起态开始）。
      const railOpenState = railOpen || store.popoverOpen
      const popPos = (() => {
        if (!store.popoverOpen || !capsule.current) return null
        const box = capsule.current.getBoundingClientRect()
        const width = 320
        if (railMode) {
          // 右侧胶囊的面板放在胶囊左边。垂直方向用 top:50% + translateY(-50%)
          // 精确居中（与同样垂直居中的胶囊对齐）；比按估算高度算 bottom 更稳，
          // 因为面板实际高度随内容/视口变化，估算值偏大时会被看出上移甚至越界。
          let left = box.left - width - 8
          if (left < 8) left = Math.max(8, window.innerWidth - width - 8)
          return { left }
        }
        let left = box.left
        if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8
        left = Math.max(8, left)
        let top = box.top - 8
        const estimated = 480
        if (top - estimated < 8) top = Math.min(window.innerHeight - 8, box.bottom + 8 + estimated)
        return { left, bottom: Math.max(8, window.innerHeight - top) }
      })()

      const tree = h(
        React.Fragment,
        null,
        railMode
          ? h(
              'div',
              {
                ref: capsule,
                className: 'ocq-rail',
                'aria-label': cc ? tr('railAriaCommandCode') : tr('railAria'),
                'aria-expanded': railOpenState ? 'true' : 'false',
                title: tr('railHint'),
                'data-severity': railSeverity,
                'data-mode': 'rail',
                'data-open': railOpenState ? '1' : '0',
                onClick: () => togglePopover(),
                onMouseEnter: onRailEnter,
                onMouseLeave: onRailLeave,
                onFocus: onRailFocus,
                onBlur: onRailBlur,
              },
              h(
                'button',
                {
                  type: 'button',
                  className: 'ocq-rail-mark',
                  'data-source-switch': '1',
                  title: tr('switchSourceHint'),
                  'aria-label': tr('switchSourceHint'),
                  onClick: (event) => {
                    event.stopPropagation()
                    switchSource()
                  },
                  onKeyDown: (event) => event.stopPropagation(),
                },
                h(SourceIcon, { source, size: 18 }),
              ),
              h('span', { className: 'ocq-rail-sep', 'aria-hidden': 'true' }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'ocq-rail-open',
                  'aria-label': cc ? tr('buttonCommandCode') : tr('railAria'),
                  'aria-expanded': railOpenState ? 'true' : 'false',
                  onClick: (event) => {
                    event.stopPropagation()
                    togglePopover()
                  },
                },
                h(
                  'span',
                  { className: 'ocq-rail-bars' },
                  ...railGauges.map((gauge) => {
                  const hasData = !!gauge.data
                  const percent = hasData ? gauge.data.percent || 0 : null
                  // 进度条始终竖直：轨道是一根细长竖柱，填充从底部按已用比例向上长，
                  // 时间刻度是轨道上的一条水平细线（bottom 百分比）。三条上下堆叠。
                  return h(
                    'span',
                    { key: gauge.key, className: 'ocq-rail-item', 'data-window': gauge.key },
                    // 每项从上到下：百分比（醒目）→ 竖向进度条 → 窗口标签（5H / W / M）。
                    h('span', { className: 'ocq-rail-pct' }, hasData ? `${Math.round(percent)}%` : '—'),
                    h(
                      'span',
                      { className: `ocq-rail-track${hasData ? '' : ' ocq-skel'}` },
                      hasData
                        ? h('span', {
                            className: 'ocq-rail-fill',
                            'data-tone': toneName(percent),
                            style: { height: fillWidth(percent, 4), background: fillColor(percent) },
                          })
                        : null,
                      hasData && gauge.time !== null && gauge.time !== undefined
                        ? h('span', {
                            className: 'ocq-rail-time',
                            'data-ahead': (percent || 0) - gauge.time > 1 ? '1' : '0',
                            style: { bottom: `${gauge.time}%` },
                          })
                        : null,
                    ),
                    h('span', { className: 'ocq-rail-tag' }, gauge.tag),
                  )
                  }),
                ),
              ),
            )
          : h(
          'div',
          {
            ref: capsule,
            className: 'ocq-float',
            style: { left: position.left, top: position.top },
            role: 'button',
            tabIndex: 0,
            'aria-label': cc ? tr('buttonCommandCode') : tr('button'),
            title: tr('drag'),
            'data-dragging': dragging ? '1' : '0',
            'data-severity': severity,
            'data-mini': mini ? '1' : '0',
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                togglePopover()
              }
            },
          },
          h(
            'button',
            {
              type: 'button',
              className: 'ocq-float-mark',
              'data-source-switch': '1',
              title: tr('switchSourceHint'),
              'aria-label': tr('switchSourceHint'),
              onPointerDown: (event) => event.stopPropagation(),
              onPointerUp: (event) => event.stopPropagation(),
              onClick: (event) => {
                event.stopPropagation()
                switchSource()
              },
              onKeyDown: (event) => event.stopPropagation(),
            },
            h(SourceIcon, { source, size: mini ? 20 : 26 }),
          ),
          h(
            'span',
            { className: 'ocq-float-bars' },
            mini ? miniRows : null,
            mini ? null : fullRows,
            !mini && !gauges.length
              ? store.error
                ? h('span', { className: 'ocq-float-row' }, h('span', { className: 'ocq-float-credit ocq-float-err' }, tr('shortError')))
                : placeholderRows
              : null,
          ),
          // The severity dot rides along in compact mode too, so the pill still
          // warns at 70% / 90% without labels.
          h('span', { className: 'ocq-float-dot', 'data-loading': store.refreshing || store.loading ? '1' : '0' }),
        ),
        store.popoverOpen && popPos
          ? h(
              React.Fragment,
              null,
              h('div', { className: 'ocq-backdrop', style: { position: 'fixed', inset: 0, zIndex: Z_BACKDROP }, onClick: closePopover, 'aria-hidden': 'true' }),
              h(
                'div',
                {
                  className: 'ocq-pop',
                  'data-rail': railMode ? '1' : '0',
                  style: railMode
                    ? { left: popPos.left, top: '50%', transform: 'translateY(-50%)' }
                    : { left: popPos.left, bottom: popPos.bottom },
                  role: 'dialog',
                  'aria-label': cc ? tr('sourceCommandCode') : tr('title'),
                },
                h(
                  'div',
                  { className: 'ocq-pop-head' },
                  h('span', { style: { display: 'grid', placeItems: 'center', width: 30, height: 30 } }, h(SourceIcon, { source, size: 28 })),
                  h(
                    'div',
                    { style: { minWidth: 0 } },
                    h('div', { className: 'ocq-pop-title' }, cc ? tr('sourceCommandCode') : tr('title')),
                    h('div', { className: 'ocq-pop-sub' }, report && report.account ? (report.account.userName ? `@${report.account.userName}` : '') : ''),
                  ),
                  h('span', { className: 'ocq-pop-spacer' }),
                  h('button', { className: 'ocq-icon-btn', type: 'button', title: tr('refresh'), 'aria-label': tr('refresh'), onClick: () => loadReport(true, source) }, '⟳'),
                  h('button', { className: 'ocq-icon-btn', type: 'button', title: tr('close'), 'aria-label': tr('close'), onClick: closePopover }, '✕'),
                ),
                !report && store.loading
                  ? h('div', { className: 'ocq-state' }, h('div', { className: 'ocq-spin' }), cc ? tr('ccLoading') : tr('loading'))
                  : !report && store.error === 'NO_KEY'
                    ? h(KeyPrompt, { tr })
                    : !report && store.error
                      ? h(ErrorState, { tr, error: store.error, source, onRetry: () => loadReport(true, source) })
                      : h(ReportCards, { tr, compact: true }),
                // One-line pointer to the mini capsule. It retires itself once
                // mini mode is on, and the user can dismiss it for good.
                // 迷你胶囊是桌面浮窗才有的形态：右侧吸附时不给这个提示，
                // 否则会把用户引向一个 rail 模式下并不存在的开关。
                railMode || store.miniCapsule || store.miniTipDismissed
                  ? null
                  : h(
                      'div',
                      { className: 'ocq-tip' },
                      h('span', { className: 'ocq-new' }, tr('badgeNew')),
                      h('span', { className: 'ocq-tip-text' }, tr('miniTip')),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'ocq-tip-close',
                          title: tr('close'),
                          'aria-label': tr('close'),
                          onClick: () => {
                            store.set({ miniTipDismissed: true })
                            writeLocal(TIP_KEY, true)
                          },
                        },
                        '✕',
                      ),
                    ),
                h(
                  'div',
                  { className: 'ocq-pop-foot' },
                  h(
                    'span',
                    { className: 'ocq-pop-foot-left' },
                    h(
                      'span',
                      { className: 'ocq-source-dots', role: 'group', 'aria-label': tr('switchSourceHint') },
                      ...SOURCE_IDS.map((id) =>
                        h(
                          'button',
                          {
                            key: id,
                            type: 'button',
                            className: 'ocq-source-dot',
                            'data-source-dot': id,
                            'data-active': source === id ? '1' : '0',
                            'aria-pressed': source === id ? 'true' : 'false',
                            'aria-label': id === 'commandcode' ? tr('switchToCommandCode') : tr('switchToOpenCode'),
                            title: id === 'commandcode' ? tr('switchToCommandCode') : tr('switchToOpenCode'),
                            onClick: () => setSource(id),
                          },
                          h('span', { className: 'ocq-source-dot-core' }),
                        ),
                      ),
                    ),
                    h('span', null, store.refreshing ? tr('refreshing') : store.lastFetch ? `${tr('updated')} ${relative(store.lastFetch, tr, now)}` : ''),
                  ),
                  h('a', { className: 'ocq-link', href: SOURCES[source].console, target: '_blank', rel: 'noreferrer' }, tr('studio')),
                ),
              ),
            )
          : null,
      )
      // `document.body` exists in the real client; the paint stub may not have
      // one, in which case the tree renders inline (and the smoke test's portal
      // assertion is skipped) instead of crashing.
      const host = typeof document !== 'undefined' && document.body ? document.body : null
      return host && ReactDOM ? ReactDOM.createPortal(tree, host) : tree
    }

    // Visible, copyable boot diagnostics: a failing step must not take the whole
    // client entry down (the boot audit would show only "failed" with no cause).
    function bootFailure(step, error) {
      const detail = (error && (error.stack || error.message)) || String(error)
      try {
        console.error('[opencode-quota] apply failed at ' + step + '\n' + detail)
      } catch {
        /* no console */
      }
      try {
        if (typeof document === 'undefined' || !document.body) return
        let box = document.getElementById('ocq-boot-error')
        if (!box) {
          box = document.createElement('pre')
          box.id = 'ocq-boot-error'
          box.style.cssText =
            'position:fixed;z-index:2147483647;left:10px;bottom:10px;max-width:72vw;max-height:42vh;overflow:auto;margin:0;padding:10px 12px;' +
            'border:1px solid #f2555a;border-radius:10px;background:#2b0f10;color:#ffd9dc;font:11px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap'
          document.body.appendChild(box)
        }
        box.textContent += '[opencode-quota] ' + step + ': ' + detail + '\n'
      } catch {
        /* no DOM */
      }
    }

    return {
      // Client services must be declared: Cordis throws on an undeclared
      // `ctx.<service>` read ("cannot get property ... without inject").
      inject: ['slots', 'locale'],
      apply(ctx) {
        const step = (label, run) => {
          try {
            run()
            return true
          } catch (error) {
            bootFailure(label, error)
            return false
          }
        }

        let translate = fallbackT
        let localeBound = false
        step('locale', () => {
          if (!ctx.locale || typeof ctx.locale.register !== 'function') return
          ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'opencode-quota: dictionaries')
          if (typeof ctx.locale.bind === 'function') {
            translate = ctx.locale.bind(NS)
            localeBound = true
          }
        })

        step('styles', () => {
          ctx.effect(() => {
            // Always write the current CSS. An older module instance may have
            // left a <style id="ocq-style"> behind (HMR / reinstall without a
            // full restart); skipping on that stale node would keep showing
            // obsolete styles, e.g. the misaligned capsule logo.
            const style = document.createElement('style')
            style.id = STYLE_ID
            style.textContent = CSS
            document.head.appendChild(style)
            return () => style.remove()
          }, 'opencode-quota: styles')
        })

        const base = { order: 30, ...(localeBound ? { locale: NS } : {}), inject: () => ({ t: translate }) }

        step('settings.section', () => {
          ctx.slots.inject('settings.section', () =>
            ctx.slots.register({ name: 'settings.section', id: 'opencode-quota', label: () => translate('button'), ...base }, SettingsPage),
          )
        })

        step('settings.section.icon', () => {
          ctx.slots.inject('settings.section.icon', () =>
            ctx.slots.register({ name: 'settings.section.icon', id: 'opencode-quota' }, (props) =>
              h(Icon, { size: (props && props.size) || 16 }),
            ),
          )
        })

        step('shell.overlay', () => {
          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register(
              { name: 'shell.overlay', id: 'opencode-quota-float', order: 30, ...(localeBound ? { locale: NS } : {}), inject: () => ({ t: translate }) },
              FloatingWidget,
            ),
          )
        })
      },
    }
  },
})
