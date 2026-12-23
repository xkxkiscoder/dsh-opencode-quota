// Local smoke test for the Client half: a tiny hook-aware renderer loads
// client.js with stubbed browser globals, paints the settings page and the
// floating widget, and checks the rendered text. Not part of the bundle.
const Fragment = Symbol('Fragment')
const errors = []

let currentCtx = null
const instances = new Map()

const React = {
  Fragment,
  createElement(type, props, ...children) {
    return { type, props: { ...(props || {}), children: children.flat() } }
  },
  useState(initial) {
    const ctx = currentCtx
    const index = ctx.index++
    const key = `state:${ctx.id}:${index}`
    if (!instances.has(key)) instances.set(key, typeof initial === 'function' ? initial() : initial)
    const setter = (next) => {
      const value = typeof next === 'function' ? next(instances.get(key)) : next
      instances.set(key, value)
    }
    return [instances.get(key), setter]
  },
  useEffect(fn) {
    const ctx = currentCtx
    ctx.index += 1
    ctx.effects.push(fn)
  },
  useRef(initial) {
    const ctx = currentCtx
    const index = ctx.index++
    const key = `ref:${ctx.id}:${index}`
    if (!instances.has(key)) instances.set(key, { current: initial })
    return instances.get(key)
  },
}

const created = []
const portals = []
const storage = new Map()
const documentStub = {
  visibilityState: 'visible',
  addEventListener() {},
  removeEventListener() {},
  getElementById: () => null,
  createElement: () => {
    const node = { id: '', textContent: '', remove() {} }
    created.push(node)
    return node
  },
  head: { appendChild() {} },
  body: { tag: 'body' },
}

// The capsule is portaled to document.body so it escapes the host shell's
// `shell.overlay` stacking context. Record the portals and flatten their
// children so the tree stays paintable below.
const ReactDOM = {
  createPortal(children, container) {
    portals.push(container)
    return { type: Fragment, props: { children } }
  },
}

const now = Date.now()
const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
const nextMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1))
const tomorrow = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 1))

const sampleReport = {
  ok: true,
  fetchedAt: new Date(now).toISOString(),
  keySource: 'test',
  workspace: { id: 'org_demo', name: 'Demo Workspace' },
  credential: {
    kind: 'personal_key',
    role: 'admin',
    permissions: 'all',
    keyPrefix: 'oc_sk_demo123456',
    scopes: ['usage:read'],
    subjectId: 'user_demo',
    name: 'Demo User',
    email: 'demo@example.com',
  },
  account: { name: 'Demo User', userName: 'demo@example.com', email: 'demo@example.com' },
  goUsage: {
    available: true,
    error: null,
    windows: {
      rolling: { percent: 5, status: 'ok', rateLimited: false, resetAt: new Date(now + 2 * 3600000).toISOString() },
      weekly: { percent: 54, status: 'ok', rateLimited: false, resetAt: new Date(now + 86400000).toISOString() },
      monthly: { percent: 31, status: 'ok', rateLimited: false, resetAt: new Date(now + 5 * 86400000).toISOString() },
    },
  },
  summary: {
    count: 2261, cost: 1.81, tokensIn: 230280561, tokensOut: 1177496, tokens: 231458057,
    cacheReadTokens: 5120330, cacheWriteTokens: 210044, days: 18, range: '90d',
  },
  month: { start: '2026-12-01', end: '2027-01-01', myCost: 1.83, workspaceCost: 1.83 },
  today: { day: '2026-12-18', myCost: 0.75, workspaceCost: 0.75 },
  models: [
    { provider: 'opencode', model: 'claude-sonnet-5-5', cost: 1.71, requests: 1860, tokens: 200000000 },
    { provider: 'opencode', model: 'claude-haiku-5-5', cost: 0.1, requests: 401, tokens: 31458057 },
  ],
  daily: [{ day: '2026-12-18', cost: 1.81, requests: 2261 }],
  failures: [],
}
const sampleKey = {
  ok: true,
  configured: true,
  source: 'credential OPENCODE_API_KEY',
  writable: true,
  candidates: [{ name: 'OPENCODE_API_KEY', configured: true, source: 'credential OPENCODE_API_KEY', writable: true }],
  storedName: 'OPENCODE_API_KEY',
  configKey: false,
}

// ---- Command Code demo data (second data source) ----
const sampleCcReport = {
  ok: true,
  fetchedAt: new Date(now).toISOString(),
  keySource: 'plugin config',
  account: { name: 'Demo CC', userName: 'cc@example.com', email: 'cc@example.com' },
  org: { id: 'org_cc', name: 'Demo CC Org' },
  plan: { id: 'individual-go', name: 'Go', credits: 10, fiveHourCap: 3, weeklyCap: 6, source: 'detected', known: true },
  credits: { remaining: 7, used: 3, purchased: 0, free: 0, total: 10, percent: 30, belowThreshold: false },
  windows: {
    limited: true,
    fiveHour: { used: 1.5, cap: 3, exceeded: false, resetAt: now + 2 * 3600000, percent: 50 },
    weekly: { used: 2, cap: 6, exceeded: false, resetAt: now + 3 * 86400000, percent: 33.3 },
  },
  summary: {
    count: 42, successRate: 97.5, cost: 1.25, credits: 3, tokensIn: 100000, tokensOut: 5000, tokens: 105000,
    avgCost: 0.03, periodStart: new Date(now - 10 * 86400000).toISOString(), periodEnd: new Date(now + 20 * 86400000).toISOString(),
    periodBasis: 'billing', failed: 1,
  },
  subscription: { status: 'active', cancelAtPeriodEnd: false },
  failures: [],
}
const sampleCcKey = {
  ok: true,
  configured: true,
  source: 'plugin config',
  writable: true,
  candidates: [],
  cliAuthFile: null,
  envAvailable: [],
  storedName: 'COMMAND_CODE_API_KEY',
  configKey: true,
}

let fetchCalls = 0
let reportMode = 'no-key'
let ccMode = 'report'
let staleOnce = false
let holdNextReport = false
let releaseReport = null
const requests = []
globalThis.fetch = async (url, options) => {
  fetchCalls += 1
  requests.push({ url: String(url), method: (options && options.method) || 'GET' })
  const target = String(url)
  if (target.includes('/api/commandcode/key')) return { ok: true, status: 200, json: async () => sampleCcKey }
  if (target.includes('/api/commandcode/report')) {
    if (ccMode === 'no-key') return { ok: true, status: 200, json: async () => ({ ok: false, code: 'no-key', error: 'no key' }) }
    if (staleOnce) {
      staleOnce = false
      return { ok: true, status: 200, json: async () => ({ ...sampleCcReport, stale: true }) }
    }
    return { ok: true, status: 200, json: async () => sampleCcReport }
  }
  if (target.includes('/api/key')) return { ok: true, status: 200, json: async () => sampleKey }
  if (reportMode === 'no-key') return { ok: true, status: 200, json: async () => ({ ok: false, code: 'no-key', error: 'no key' }) }
  if (holdNextReport) {
    holdNextReport = false
    await new Promise((resolve) => { releaseReport = resolve })
  }
  if (staleOnce) {
    staleOnce = false
    return { ok: true, status: 200, json: async () => ({ ...sampleReport, stale: true }) }
  }
  return { ok: true, status: 200, json: async () => sampleReport }
}

let loaded = null
globalThis.window = {
  __ModuleLoader__: { load(entry) { loaded = entry } },
  innerWidth: 1200,
  innerHeight: 800,
  addEventListener() {},
  removeEventListener() {},
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, value),
  },
}
globalThis.document = documentStub

await import(new URL('../client.js', import.meta.url).href)
if (!loaded || loaded.id !== 'dsh-opencode-quota') throw new Error('module did not register with the expected id')

const registrations = []
const ctx = {
  locale: {
    register() {
      return () => {}
    },
    bind() {
      return (key) => key
    },
  },
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { registrations.push({ options, component }) },
  },
  effect(fn) { fn() },
}
const mod = loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
})
mod.apply(ctx)

const slots = registrations.map((r) => `${r.options.name}#${r.options.id}`)
console.log('registered slots:', slots)
for (const expected of ['settings.section#opencode-quota', 'settings.section.icon#opencode-quota', 'shell.overlay#opencode-quota-float']) {
  if (!slots.includes(expected)) throw new Error(`missing slot ${expected}`)
}
console.log('styles injected:', created.length === 1 && created[0].id === 'ocq-style')

const settings = registrations.find((r) => r.options.name === 'settings.section').component
const floating = registrations.find((r) => r.options.name === 'shell.overlay').component

// ---- paint helpers: hook-aware expansion of a React element tree ----
function expand(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null
  if (typeof node === 'string' || typeof node === 'number') return { text: String(node) }
  if (Array.isArray(node)) return { children: node.map(expand).filter(Boolean) }
  const { type, props } = node
  if (type === Fragment) return { children: [].concat(props.children || []).map(expand).filter(Boolean) }
  if (typeof type === 'function') {
    const componentCtx = { id: type.name || 'anon', index: 0, effects: [] }
    const previous = currentCtx
    currentCtx = componentCtx
    let out
    try {
      out = type(props)
    } catch (error) {
      errors.push(error)
      throw error
    } finally {
      currentCtx = previous
    }
    for (const effect of componentCtx.effects) {
      try {
        effect()
      } catch (error) {
        errors.push(error)
        throw error
      }
    }
    return expand(out)
  }
  if (typeof type === 'string') {
    if (props && props.ref && typeof props.ref === 'object') {
      props.ref.current = {
        offsetWidth: 160,
        getBoundingClientRect: () => ({ left: 900, top: 740, bottom: 774, right: 1060, width: 160, height: 34 }),
      }
    }
    return { tag: type, props, children: [].concat(props.children || []).map(expand).filter(Boolean) }
  }
  return null
}

function paint(component) {
  return expand({ type: component, props: {} })
}

function collectText(tree) {
  if (!tree) return ''
  if (tree.text !== undefined) return tree.text
  return (tree.children || []).map(collectText).join(' ')
}

function findNodes(tree, predicate, found = []) {
  if (!tree) return found
  if (tree.tag && predicate(tree)) found.push(tree)
  for (const child of tree.children || []) findNodes(child, predicate, found)
  return found
}

// ---- first run: with no key, the popover must offer the field itself ----
const clickEvent = { button: 0, clientX: 10, clientY: 10, pointerId: 1, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } }
paint(floating)
await new Promise((resolve) => setTimeout(resolve, 30))
let firstRunTree = paint(floating)
const firstRunCapsule = findNodes(firstRunTree, (node) => node.props && node.props.className === 'ocq-float')[0]
if (!firstRunCapsule) throw new Error('capsule did not paint on the no-key path')
firstRunCapsule.props.onPointerDown(clickEvent)
firstRunCapsule.props.onPointerUp(clickEvent)
await new Promise((resolve) => setTimeout(resolve, 30))
firstRunTree = paint(floating)
const firstRunText = collectText(firstRunTree)
if (!firstRunText.includes('还没配置 OpenCode API key')) throw new Error('no-key popover did not explain the missing key')
if (!firstRunText.includes('设置 → 查询')) throw new Error('no-key popover does not point at Settings')
const firstRunInput = findNodes(firstRunTree, (node) => node.tag === 'input' && node.props && node.props.className === 'ocq-input')[0]
if (!firstRunInput) throw new Error('no-key popover has no key field')

firstRunInput.props.onChange({ target: { value: 'oc_sk_test_1234567890' } })
await new Promise((resolve) => setTimeout(resolve, 40))
const filledTree = paint(floating)
const saveKeyButton = findNodes(
  filledTree,
  (node) => node.tag === 'button' && node.props && String(node.props.className || '').includes('ocq-btn-primary'),
)[0]
if (!saveKeyButton) throw new Error('no-key popover has no save button')
reportMode = 'report'
saveKeyButton.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 80))
const savedText = collectText(paint(floating))
if (!savedText.includes('用量窗口')) throw new Error('saving the key from the popover did not load the report')
if (!requests.some((entry) => entry.method === 'POST' && entry.url.includes('/dsh-opencode/api/key'))) {
  throw new Error('the popover save did not POST to /dsh-opencode/api/key')
}
const savedCapsule = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-float')[0]
savedCapsule.props.onPointerDown(clickEvent)
savedCapsule.props.onPointerUp(clickEvent)
await new Promise((resolve) => setTimeout(resolve, 30))

// Settings page: mount, let the effects' fetches settle, repaint.
const beforeSettingsMount = requests.length
paint(settings)
await new Promise((resolve) => setTimeout(resolve, 60))
const settingsTree = paint(settings)
const settingsText = collectText(settingsTree)
console.log('settings text:', settingsText)
for (const expected of ['2.3K', '18', '$1.81', '231.5M', '用量窗口', '5 小时', '每周', '在 GitHub 上 Star', '模型花费 Top 5']) {
  if (!settingsText.includes(expected)) throw new Error(`settings page is missing ${expected}`)
}
// 工作区卡片已移除：不再显示工作区名、角色 chip 或权限列表。
for (const gone of ['Demo Workspace', '权限', 'usage:read', '工作区']) {
  if (settingsText.includes(gone)) throw new Error(`settings page should no longer render the workspace card (${gone})`)
}
// Settings are split into three pages: Usage / Interface / Query.
const settingsTabButton = (tree, id) =>
  findNodes(tree, (node) => node.tag === 'button' && node.props && node.props['data-settings-tab'] === id)[0]
for (const id of ['usage', 'ui', 'query']) {
  if (!settingsTabButton(settingsTree, id)) throw new Error(`settings page is missing the ${id} tab`)
}
if (settingsTabButton(settingsTree, 'usage').props['aria-selected'] !== 'true') throw new Error('usage tab should be selected by default')
if (settingsText.includes('自动刷新间隔')) throw new Error('interface settings should not render on the usage tab')
if (settingsText.includes('API key')) throw new Error('query settings should not render on the usage tab')
// The Usage tab carries the same source picker as the Query tab, so the
// provider can be switched without leaving the numbers.
const usagePicks = findNodes(settingsTree, (node) => node.tag === 'button' && node.props && node.props['data-source-pick'])
if (usagePicks.length !== 2) throw new Error(`Usage tab should render two source pickers, got ${usagePicks.length}`)
if (usagePicks[0].props['aria-checked'] !== 'true' || usagePicks[1].props['aria-checked'] !== 'false') throw new Error('OpenCode should be the active source pick on the Usage tab')
if (usagePicks[0].props.role !== 'radio' || usagePicks[0].props.className !== 'ocq-seg-btn') throw new Error('Usage tab source picker should reuse the Query tab segmented control')
if (!settingsText.includes('数据来源')) throw new Error('Usage tab is missing the source picker title')
// The same bar carries usage and cycle time: an elapsed band plus a tick at
// the elapsed fraction, on the budget bar and both period bars.
const timeTicks = findNodes(settingsTree, (node) => node.props && node.props.className === 'ocq-bar-time')
if (timeTicks.length !== 3) throw new Error(`expected time ticks on the three usage windows, got ${timeTicks.length}`)
for (const tick of timeTicks) {
  const left = parseFloat(String(tick.props.style && tick.props.style.left))
  if (!(left >= 0 && left <= 100)) throw new Error(`time tick out of range: ${left}`)
}
if (!findNodes(settingsTree, (node) => node.props && node.props.className === 'ocq-bar-elapsed').length) {
  throw new Error('elapsed band not rendered')
}

// A period right after a rollover can arrive without `resetAt`. The row must
// keep its reset line (a dash) instead of collapsing.
const savedResetAt = sampleReport.goUsage.windows.monthly.resetAt
sampleReport.goUsage.windows.monthly.resetAt = null
const rolledText = collectText(paint(settings))
if (!rolledText.includes('重置 —')) throw new Error('a window without resetAt dropped its reset line instead of showing a dash')
if (!rolledText.includes('31%')) throw new Error('a window without resetAt lost its usage numbers')

// 用量条上方不再重复百分比：设置页与展开面板共用 Meter，每个窗口的百分比只在条下方出现一次。
function percentCounts(tree) {
  const counts = {}
  for (const match of collectText(tree).matchAll(/(\d+)%/g)) {
    const value = Number(match[1])
    counts[value] = (counts[value] || 0) + 1
  }
  return counts
}
const meterTree = paint(settings)
// 只看「用量窗口」那张卡；页面上其它 ocq-meta 与用量百分比无关。
const usageCard = findNodes(meterTree, (node) => node.props && node.props.className === 'ocq-card' && collectText(node).includes('用量窗口'))[0]
if (!usageCard) throw new Error('usage windows card not found')
const meterMetas = findNodes(usageCard, (node) => node.props && node.props.className === 'ocq-meta')
const meterHeads = meterMetas.filter((meta) => !collectText(meta).includes('重置'))
if (meterHeads.length !== 3) throw new Error(`expected three usage meter header rows, got ${meterHeads.length}`)
for (const head of meterHeads) {
  if (collectText(head).includes('%')) throw new Error(`usage bar header still shows a percentage: ${collectText(head)}`)
}
const settingsPercents = percentCounts(usageCard)
for (const value of [5, 54, 31]) {
  if (settingsPercents[value] !== 1) {
    throw new Error(`settings page shows ${value}% ${settingsPercents[value] || 0} times, expected exactly once (below the bar)`)
  }
}
// 条下方那行仍保留百分比（与速率限制 / scope 文案并列）。
const belowBarPercents = meterMetas
  .filter((meta) => collectText(meta).includes('重置'))
  .map((meta) => (collectText(meta).match(/(\d+)%/) || [])[1])
if (belowBarPercents.join(',') !== '5,54,31') throw new Error(`percentages below the bars are ${belowBarPercents.join(',')}, expected 5,54,31`)
sampleReport.goUsage.windows.monthly.resetAt = savedResetAt

// Ahead of the clock: the fill takes the softer warn tone and the tick turns
// red, so "spending faster than time" is visible without reading numbers.
sampleReport.goUsage.windows.rolling.percent = 80
const hotTree = paint(settings)
const hotFill = findNodes(hotTree, (node) => node.props && node.props.className === 'ocq-bar-fill' && node.props['data-tone'] === 'warn')[0]
if (!hotFill) throw new Error('an 80% fill did not switch to the warn tone')
const hotTick = findNodes(hotTree, (node) => node.props && node.props.className === 'ocq-bar-time' && node.props['data-ahead'] === '1')[0]
if (!hotTick) throw new Error('a fill ahead of the tick did not turn the tick red')
sampleReport.goUsage.windows.rolling.percent = 5

const starButton = findNodes(settingsTree, (node) => node.props && node.props.className === 'ocq-star-btn')[0]
if (!starButton) throw new Error('star card button not found')
if (starButton.props.href !== 'https://github.com/xkxkiscoder/dsh-opencode-quota') throw new Error(`star card links to ${starButton.props.href}`)

// Widget card: a DSH-shaped switch for visibility and a slider for the
// capsule's background refresh interval in whole minutes (1..10).
// Interface settings live on their own tab now.
settingsTabButton(paint(settings), 'ui').props.onClick()
const uiSettingsTree = paint(settings)
if (settingsTabButton(uiSettingsTree, 'ui').props['aria-selected'] !== 'true') throw new Error('clicking the Interface tab did not select it')
const settingsTextFlat = collectText(uiSettingsTree)
const miniAt = settingsTextFlat.indexOf('紧凑胶囊')
if (miniAt === -1) throw new Error('mini capsule row not rendered')
if (settingsTextFlat.includes('用量窗口')) throw new Error('usage windows should not render on the Interface tab')
if (!settingsTextFlat.includes('NEW')) throw new Error('the floating-widget card is missing its NEW badge')
if (!settingsTextFlat.includes('5 小时 / 每周 / 每月三条进度条')) throw new Error('mini capsule hint should stay visible even while mini mode is off')
const widgetToggle = findNodes(uiSettingsTree, (node) => node.tag === 'button' && node.props && node.props.className === 'ocq-toggle')[0]
if (!widgetToggle) throw new Error('floating-widget toggle not found')
if (widgetToggle.props['aria-checked'] !== 'true') throw new Error('floating-widget toggle should start on')
const refreshRange = findNodes(uiSettingsTree, (node) => node.tag === 'input' && node.props && node.props.className === 'ocq-range')[0]
if (!refreshRange) throw new Error('refresh-interval slider not found')
if (String(refreshRange.props.value) !== '5') throw new Error(`refresh slider starts at ${refreshRange.props.value}, expected 5`)
if (String(refreshRange.props.min) !== '1' || String(refreshRange.props.max) !== '10') throw new Error(`refresh slider range is ${refreshRange.props.min}..${refreshRange.props.max}, expected 1..10`)
refreshRange.props.onChange({ target: { value: '10' } })
const settingsTree2 = paint(settings)
const range2 = findNodes(settingsTree2, (node) => node.tag === 'input' && node.props && node.props.className === 'ocq-range')[0]
if (String(range2.props.value) !== '10') throw new Error(`refresh slider did not take 10, got ${range2.props.value}`)

// Floating widget: the mount effect places it, the second paint renders the pill.
paint(floating)
await new Promise((resolve) => setTimeout(resolve, 30))
const floatTree = paint(floating)
const floatText = collectText(floatTree)
console.log('capsule text:', floatText)
for (const expected of ['5H', 'W', 'M', '5%', '54%', '31%']) {
  if (!floatText.includes(expected)) throw new Error(`capsule is missing ${expected}`)
}
const capsuleTicks = findNodes(floatTree, (node) => node.props && node.props.className === 'ocq-float-time')
if (capsuleTicks.length !== 3) throw new Error(`expected time ticks on all three capsule bars, got ${capsuleTicks.length}`)

// Compact capsule keeps the icon and the severity dot; only labels and
// percentages are gone.
const miniToggle = findNodes(paint(settings), (node) => node.props && node.props['data-mini-toggle'] === '1')[0]
if (!miniToggle) throw new Error('compact-capsule switch not found')
if (miniToggle.props['aria-checked'] !== 'false') throw new Error('compact capsule should start off')
miniToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
const miniTree = paint(floating)
const miniPill = findNodes(miniTree, (node) => node.props && node.props.className === 'ocq-float')[0]
if (miniPill.props['data-mini'] !== '1') throw new Error('capsule did not switch to compact mode')
const miniMark = findNodes(miniTree, (node) => node.props && node.props.className === 'ocq-float-mark')[0]
if (!miniMark) throw new Error('compact capsule lost the logo')
const miniLogo = findNodes(miniMark, (node) => node.tag === 'svg')[0]
if (!miniLogo) throw new Error('compact capsule logo has no svg')
if (Number(miniLogo.props.width) !== 20) throw new Error(`compact capsule logo is ${miniLogo.props.width}px, expected 20px`)
const miniRows = findNodes(miniTree, (node) => node.props && String(node.props.className || '').includes('ocq-float-row'))
if (miniRows.length !== 3) throw new Error(`compact capsule has ${miniRows.length} rows, expected 3`)
if (findNodes(miniTree, (node) => node.props && node.props.className === 'ocq-float-tag').length) {
  throw new Error('compact capsule still renders a gauge label')
}
if (findNodes(miniTree, (node) => node.props && node.props.className === 'ocq-float-pct').length) {
  throw new Error('compact capsule still renders a percentage')
}
const miniTracks = findNodes(miniTree, (node) => node.props && String(node.props.className || '').includes('ocq-float-track'))
if (miniTracks.length !== 3) throw new Error(`compact capsule has ${miniTracks.length} bars, expected 3`)
for (const track of miniTracks) {
  if (!findNodes(track, (node) => node.props && node.props.className === 'ocq-float-fill').length) {
    throw new Error('compact capsule bar has no fill')
  }
}
if (!findNodes(miniTree, (node) => node.props && node.props.className === 'ocq-float-dot').length) {
  throw new Error('compact capsule must render the status dot')
}
const miniCss = created[0].textContent || ''
if (!miniCss.includes('[data-mini="1"]')) throw new Error('compact capsule styles are missing')

// A true zero draws no fill at all.
sampleReport.goUsage.windows.rolling.percent = 0
const zeroFills = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-float-fill')
if (zeroFills.length !== 3) throw new Error(`expected three compact fills, got ${zeroFills.length}`)
if (String(zeroFills[0].props.style.width) !== '0%') {
  throw new Error(`a 0% compact bar fills ${zeroFills[0].props.style.width}, expected 0%`)
}
if (String(zeroFills[1].props.style.width) === '0%') throw new Error('the weekly compact bar lost its fill')
// Sub-1% usage still keeps a visible nub.
sampleReport.goUsage.windows.rolling.percent = 0.4
const nubFill = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-float-fill')[0]
if (String(nubFill.props.style.width) !== '3%') throw new Error(`a 0.4% compact bar fills ${nubFill.props.style.width}, expected a 3% nub`)
sampleReport.goUsage.windows.rolling.percent = 5
miniToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
if (findNodes(paint(floating), (node) => node.props && node.props['data-mini'] === '1').length) {
  throw new Error('capsule did not switch back to the full pill')
}

const capsule = findNodes(floatTree, (node) => node.props && node.props.className === 'ocq-float')[0]
if (!capsule) throw new Error('capsule element not found')

// Threshold tint: the capsule carries the worst gauge's severity — amber from
// 70%, red from 90% — and the stylesheet carries both tints.
const severityCss = created[0].textContent || ''
for (const selector of ['data-severity="warn"', 'data-severity="danger"']) {
  if (!severityCss.includes(selector)) throw new Error(`missing severity style ${selector}`)
}
if (capsule.props['data-severity'] !== 'ok') throw new Error(`capsule starts at severity ${capsule.props['data-severity']}`)
sampleReport.goUsage.windows.monthly.percent = 75
const warnCapsule = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-float')[0]
if (warnCapsule.props['data-severity'] !== 'warn') throw new Error(`capsule did not turn amber at 75% (${warnCapsule.props['data-severity']})`)
sampleReport.goUsage.windows.monthly.percent = 95
const dangerCapsule = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-float')[0]
if (dangerCapsule.props['data-severity'] !== 'danger') throw new Error(`capsule did not turn red at 95% (${dangerCapsule.props['data-severity']})`)
sampleReport.goUsage.windows.monthly.percent = 31

// Regression guard for the stacking-context bug: the shell's `shell.overlay`
// layer is z-index:20, so the capsule must be portaled out to document.body.
console.log('portal targets:', portals.map((container) => container.tag || 'unknown').join(','))
if (portals.length === 0) throw new Error('capsule was not portaled to document.body')
if (portals.some((container) => container !== documentStub.body)) throw new Error('capsule must portal to document.body, not another container')
const cssText = created[0].textContent || ''
for (const z of [2147483000, 2147483001]) {
  if (!cssText.includes(`z-index:${z}`)) throw new Error(`missing top-layer z-index ${z}`)
}

// Click (pointer down + up without movement) opens the popover.
const fakeEvent = { button: 0, clientX: 10, clientY: 10, pointerId: 1, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } }
capsule.props.onPointerDown(fakeEvent)
capsule.props.onPointerUp(fakeEvent)
await new Promise((resolve) => setTimeout(resolve, 60))
const popTree = paint(floating)
const popText = collectText(popTree)
console.log('popover text:', popText)
if (findNodes(popTree, (node) => node.props && node.props.className === 'ocq-pop')[0].props['data-tip'] !== '1') {
  throw new Error('popover should reserve extra room while the first-run mini tip is visible')
}
for (const expected of ['在控制台打开', '用量窗口', '每月']) {
  if (!popText.includes(expected)) throw new Error(`popover is missing ${expected}`)
}
if (!popText.includes('迷你胶囊')) throw new Error('popover is missing the mini-capsule tip')
const tipToggle = findNodes(paint(settings), (node) => node.props && node.props['data-mini-toggle'] === '1')[0]
if (!tipToggle) throw new Error('compact-capsule switch not found while checking the tip')
tipToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
if (collectText(paint(floating)).includes('迷你胶囊')) throw new Error('mini-capsule tip should disappear once mini mode is on')
tipToggle.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
const tipClose = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-tip-close')[0]
if (!tipClose) throw new Error('mini-capsule tip has no dismiss button')
if (tipClose.props['aria-label'] !== '关闭') throw new Error(`tip dismiss should be labelled 关闭, got ${tipClose.props['aria-label']}`)
tipClose.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 30))
if (collectText(paint(floating)).includes('迷你胶囊')) throw new Error('dismissed mini-capsule tip still renders')
if (storage.get('ocq.miniTip.dismissed') !== 'true') throw new Error('tip dismissal was not persisted')
const backdrop = findNodes(popTree, (node) => node.props && node.props.style && node.props.style.zIndex === 2147482999)[0]
if (!backdrop) throw new Error('popover backdrop is missing its top-layer z-index')

// ---- second capsule style: the right-edge rail ----
const modeButton = (tree, mode) =>
  findNodes(tree, (node) => node.tag === 'button' && node.props && node.props['data-ui-mode'] === mode)[0]
const windowToggle = (tree, key) =>
  findNodes(tree, (node) => node.tag === 'button' && node.props && node.props['data-window-toggle'] === key)[0]
const railNode = (tree) => findNodes(tree, (node) => node.props && node.props.className === 'ocq-rail')[0]
const railItemsOf = (tree) =>
  findNodes(tree, (node) => node.props && String(node.props.className || '').split(' ').includes('ocq-rail-item'))
const popNode = (tree) => findNodes(tree, (node) => node.props && node.props.className === 'ocq-pop')[0]

// 1) Default: float mode, and no rail controls in the settings card.
let modeTree = paint(settings)
const floatModeButton = modeButton(modeTree, 'float')
const railModeButton = modeButton(modeTree, 'rail')
if (!floatModeButton || !railModeButton) throw new Error('the settings card is missing the capsule-style buttons')
if (floatModeButton.props['aria-checked'] !== 'true') throw new Error('float should be the default capsule style')
if (railModeButton.props['aria-checked'] !== 'false') throw new Error('rail should start unselected')
if (!findNodes(modeTree, (node) => node.props && node.props['data-mini-toggle'] === '1').length) {
  throw new Error('float mode lost the compact-capsule switch')
}
if (findNodes(modeTree, (node) => node.props && node.props['data-window-toggle']).length) {
  throw new Error('float mode should not render the rail window switches')
}
let floatPaint = paint(floating)
if (!findNodes(floatPaint, (node) => node.props && node.props.className === 'ocq-float').length) {
  throw new Error('float mode lost the floating capsule')
}
if (railNode(floatPaint)) throw new Error('float mode rendered the rail capsule')

// 2) Switching to rail persists the mode, swaps the controls and the capsule.
railModeButton.props.onClick()
if (storage.get('ocq.capsule.mode') !== '"rail"') throw new Error(`rail mode was not persisted (${storage.get('ocq.capsule.mode')})`)
modeTree = paint(settings)
if (modeButton(modeTree, 'rail').props['aria-checked'] !== 'true') throw new Error('the rail button did not become selected')
for (const key of ['rolling', 'weekly', 'monthly']) {
  const toggle = windowToggle(modeTree, key)
  if (!toggle) throw new Error(`missing rail window switch ${key}`)
  if (toggle.props['aria-checked'] !== 'true') throw new Error(`rail window ${key} should start visible`)
}
if (findNodes(modeTree, (node) => node.props && node.props['data-mini-toggle'] === '1').length) {
  throw new Error('rail mode still renders the compact-capsule switch')
}
let railTree = paint(floating)
let rail = railNode(railTree)
if (!rail) throw new Error('rail mode did not render the rail capsule')
if (findNodes(railTree, (node) => node.props && node.props.className === 'ocq-float').length) {
  throw new Error('rail mode still rendered the floating capsule')
}
if (railItemsOf(railTree).length !== 3) throw new Error(`rail has ${railItemsOf(railTree).length} items, expected 3`)
const railText = collectText(rail)
for (const expected of ['5H', '5%', 'W', '54%', 'M', '31%']) {
  if (!railText.includes(expected)) throw new Error(`rail is missing ${expected}`)
}
if (findNodes(railTree, (node) => node.props && node.props.className === 'ocq-rail-fill').length !== 3) {
  throw new Error('rail should draw three fills')
}
if (findNodes(railTree, (node) => node.props && node.props.className === 'ocq-rail-time').length !== 3) {
  throw new Error('rail should draw a time tick for every window')
}
if (rail.props['data-severity'] !== 'ok') throw new Error(`rail starts at severity ${rail.props['data-severity']}`)

// ---- 默认收起成细条；鼠标划入/聚焦展开，移出收回；面板打开时保持展开 ----
// 先确保面板是关着的（前面的 float 用例可能把面板留着），否则 rail 会因“面板打开”而保持展开。
if (popNode(paint(floating))) railNode(paint(floating)).props.onClick()
railTree = paint(floating)
rail = railNode(railTree)
if (rail.props['data-open'] !== '0') throw new Error(`rail should start collapsed, got data-open=${rail.props['data-open']}`)
if (rail.props['aria-expanded'] !== 'false') throw new Error('collapsed rail should report aria-expanded=false')
if (typeof rail.props.onMouseEnter !== 'function' || typeof rail.props.onMouseLeave !== 'function') {
  throw new Error('rail is missing the hover handlers that expand it')
}
rail.props.onMouseEnter()
railTree = paint(floating)
rail = railNode(railTree)
if (rail.props['data-open'] !== '1') throw new Error('hovering the rail did not expand it')
if (rail.props['aria-expanded'] !== 'true') throw new Error('expanded rail should report aria-expanded=true')
rail.props.onMouseLeave()
railTree = paint(floating)
rail = railNode(railTree)
if (rail.props['data-open'] !== '0') throw new Error('leaving the rail did not collapse it back into the thin strip')
// 收起态仍保留三条竖向进度条（data-open 只是在 CSS 里隐藏文字与图标）。
if (railItemsOf(railTree).length !== 3) throw new Error('collapsed rail lost its three bars')
if (findNodes(railTree, (node) => node.props && node.props.className === 'ocq-rail-fill').length !== 3) {
  throw new Error('collapsed rail lost its fills')
}
// 面板打开时保持展开（railOpen 为 false，但 popoverOpen 为 true）。
rail.props.onMouseEnter()
rail.props.onClick()
railTree = paint(floating)
rail = railNode(railTree)
if (rail.props['data-open'] !== '1') throw new Error('rail collapsed while its panel was open')
rail.props.onMouseLeave()
railTree = paint(floating)
rail = railNode(railTree)
if (rail.props['data-open'] !== '1') throw new Error('rail collapsed on mouseleave while its panel was open')
// 再点一下关闭面板；鼠标已经不在胶囊上，应收回细条（收起发生在面板关闭后的 effect 里，重绘一次才可见）。
rail.props.onClick()
railTree = paint(floating)
railTree = paint(floating)
rail = railNode(railTree)
if (rail.props['data-open'] !== '0') throw new Error('rail stayed expanded after its panel closed and the pointer left')

// 回归：用鼠标点击胶囊开/关面板后，焦点会留在胶囊上（但 :focus-visible 为 false）。
// 此时鼠标移出仍必须收回细条；只有真正的键盘聚焦（:focus-visible 为 true）才保持展开。
// 找一个真正挂在胶囊节点上的 ref（React.useRef 存放的 current 带有 getBoundingClientRect）。
let railRef = null
for (const [key, value] of instances.entries()) {
  if (key.startsWith('ref:FloatingWidget:') && value && value.current && typeof value.current.getBoundingClientRect === 'function') {
    railRef = value
    break
  }
}
if (!railRef) throw new Error('rail ref not captured by the test renderer')
const originalActive = documentStub.activeElement
let keyboardFocusVisible = false
const railRefForFocus = railRef
// 跨多次 paint 保持同一个节点对象（真实 DOM 节点也不会每次渲染换身份）。
const stableNode = {}
Object.defineProperty(railRefForFocus, 'current', {
  configurable: true,
  get() { return stableNode },
  set(node) {
    Object.assign(stableNode, node)
    stableNode.matches = (selector) => selector === ':focus-visible' && keyboardFocusVisible
    stableNode.contains = (child) => child === stableNode
  },
})
const focusRail = () => {
  // 点击或键盘聚焦都会让焦点落在胶囊上；差异只在 :focus-visible。
  documentStub.activeElement = railRef.current
  railNode(paint(floating)).props.onFocus()
  railTree = paint(floating)
  return railNode(railTree)
}
try {
  // 1) 鼠标点击 → 焦点留在胶囊上 → 再点一次关闭面板 → 鼠标移出应收回。
  rail = focusRail()
  rail.props.onMouseEnter()
  rail.props.onClick() // 打开
  railTree = paint(floating)
  rail = railNode(railTree)
  if (rail.props['data-open'] !== '1' || !popNode(railTree)) throw new Error('mouse click did not open the panel')
  rail.props.onClick() // 关闭
  rail.props.onMouseLeave()
  railTree = paint(floating)
  rail = railNode(railTree)
  if (popNode(railTree)) throw new Error('second click did not close the panel')
  if (rail.props['data-open'] !== '0') {
    throw new Error('mouse focus left on the rail blocked collapsing after the panel closed')
  }
  // 2) 键盘聚焦（:focus-visible）时鼠标移出应保持展开。
  keyboardFocusVisible = true
  rail = focusRail()
  rail.props.onMouseEnter()
  railTree = paint(floating)
  rail = railNode(railTree)
  rail.props.onMouseLeave()
  railTree = paint(floating)
  rail = railNode(railTree)
  if (rail.props['data-open'] !== '1') throw new Error('keyboard focus should keep the rail expanded after the pointer leaves')
  // 键盘失焦后收回。
  rail.props.onBlur({ relatedTarget: null })
  railTree = paint(floating)
  rail = railNode(railTree)
  if (rail.props['data-open'] !== '0') throw new Error('blurring the rail did not collapse it')
} finally {
  keyboardFocusVisible = false
  documentStub.activeElement = originalActive
  delete documentStub.activeElement
}

// ---- 展开/收起的动效与面板的水滴融入动画都写进了样式表 ----
const motionCss = created[0].textContent || ''
for (const needle of [
  '.ocq-rail[data-open="0"]{right:0;width:26px',
  '.ocq-rail[data-open="1"]{right:10px;width:44px',
  'transition:right .36s cubic-bezier(.34,1.56,.64,1)',
  '.ocq-rail[data-open="0"] .ocq-rail-pct',
  '@keyframes ocq-rail-drop-in',
  '@keyframes ocq-pop-drop-rail',
  '@keyframes ocq-pop-drop-float',
  'ocq-pop-drop-rail .46s cubic-bezier(.22,1.28,.36,1)',
  'animation:ocq-backdrop-in .22s ease-out both',
  'prefers-reduced-motion: reduce',
]) {
  if (!motionCss.includes(needle)) throw new Error(`motion styles are missing ${needle}`)
}
if (!motionCss.includes('.ocq-pop[data-rail="1"]::after') && !motionCss.includes('.ocq-pop[data-rail="1"]')) {
  throw new Error('popover has no rail-specific enter animation')
}
// 回弹曲线不能用于 border-radius：它收尾时会过冲到负值，浏览器钳成 0，左角会闪成直角。
// 位移/宽度继续带一点回弹，圆角单独走不回弹的 ease-out。
if (!motionCss.includes('border-radius .3s ease-out')) throw new Error('rail border-radius should use a non-overshooting transition')
if (/border-radius[^,;}]*cubic-bezier/.test(motionCss)) throw new Error('border-radius still uses an overshooting bezier curve')
if (!motionCss.includes('width .36s cubic-bezier(.34,1.56,.64,1)')) throw new Error('rail width should keep its bouncy transition')

// 用量条轨道要比胶囊底色更显眼：不能再用几乎同色的 bg-layer-2 / bg-base 混合。
const trackRule = (selector) => {
  const at = motionCss.indexOf(selector + '{')
  if (at === -1) throw new Error(`missing style rule ${selector}`)
  return motionCss.slice(at, motionCss.indexOf('}', at))
}
for (const selector of ['.ocq-rail-track', '.ocq-float-track', '.ocq-bar', '.ocq-float-track.ocq-skel', '.ocq-rail-track.ocq-skel']) {
  const block = trackRule(selector)
  if (!/background:color-mix\(in srgb, var\(--dsw-alias-label-primary\) 30%, transparent\)/.test(block)) {
    throw new Error(`${selector} track should use the higher-contrast label-primary mix`)
  }
  if (/background:var\(--dsw-alias-bg-layer-2\)/.test(block)) throw new Error(`${selector} track still uses the low-contrast bg-layer-2`)
}
// 用户要求取消展开时向四周扩散的边框轮廓线：样式里不能再有波纹/轮廓扩散动画。
for (const banned of ['ocq-rail-ripple', 'ocq-pop-ring', '@keyframes ocq-pop-ring', 'outline-offset:14px']) {
  if (motionCss.includes(banned)) throw new Error(`expanding outline wave should be gone, found ${banned}`)
}
for (const rule of ['.ocq-rail[data-open="1"]::after', '.ocq-pop[data-rail="1"]', '.ocq-pop[data-rail="0"]']) {
  const at = motionCss.indexOf(rule + '{')
  if (at === -1) continue
  const block = motionCss.slice(at, motionCss.indexOf('}', at))
  if (block.includes('outline') || block.includes('box-shadow')) throw new Error(`${rule} still draws an outward outline/shadow`)
}

// ---- usage bars: always vertical columns, stacked top to bottom ----
// 用户明确要求不要横排：没有方向切换控件，轨道的宽高是竖柱、填充只设 height、刻度只设 bottom。
if (rail.props['data-layout'] !== undefined) throw new Error('rail should not expose a bar-layout switch')
if (findNodes(railTree, (node) => node.props && (node.props['data-rail-flip'] !== undefined || node.props['data-rail-layout'] !== undefined)).length) {
  throw new Error('rail still renders a horizontal/vertical orientation control')
}
if (findNodes(paint(settings), (node) => node.props && node.props['data-rail-layout'] !== undefined).length) {
  throw new Error('settings still renders a bar-orientation control')
}
const railBars = findNodes(railTree, (node) => node.props && node.props.className === 'ocq-rail-bars')[0]
if (!railBars) throw new Error('rail bars container not found')
const railItems = railItemsOf(railTree)
if (railItems.length !== 3) throw new Error(`rail bars should stack three items, got ${railItems.length}`)
for (const item of railItems) {
  const track = findNodes(item, (node) => node.props && node.props.className === 'ocq-rail-track')[0]
  if (!track) throw new Error('rail item has no track')
  // 每项自上而下：百分比 → 进度条 → 窗口标签。
  const kinds = (item.children || []).filter((child) => child && child.props).map((child) => child.props.className)
  if (kinds.join(',') !== 'ocq-rail-pct,ocq-rail-track,ocq-rail-tag') {
    throw new Error(`rail item order is ${kinds.join(',')}, expected pct,track,tag`)
  }
}
let verticalFills = findNodes(railTree, (node) => node.props && node.props.className === 'ocq-rail-fill')
if (verticalFills.length !== 3) throw new Error('vertical rail should draw three fills')
for (const fill of verticalFills) {
  if (fill.props.style.height === undefined) throw new Error('vertical rail fill has no height')
  if (fill.props.style.width !== undefined) throw new Error(`vertical rail fill should not set width, got ${fill.props.style.width}`)
}
let verticalTicks = findNodes(railTree, (node) => node.props && node.props.className === 'ocq-rail-time')
if (verticalTicks.length !== 3) throw new Error('vertical rail should draw three time ticks')
for (const tick of verticalTicks) {
  if (tick.props.style.bottom === undefined) throw new Error('vertical rail tick has no bottom offset')
  if (tick.props.style.left !== undefined) throw new Error(`vertical rail tick should not set left, got ${tick.props.style.left}`)
}
// CSS：竖柱（窄而高）、容器竖排、不存在任何横向布局选择器。
const layoutCss = created[0].textContent || ''
if (!/\.ocq-rail-track\{[^}]*width:6px;height:34px/.test(layoutCss)) throw new Error('rail track is not a tall thin vertical column')
if (!/\.ocq-rail-bars\{[^}]*flex-direction:column/.test(layoutCss)) throw new Error('rail bars container is not stacked vertically')
if (/flex-direction:row/.test(layoutCss.slice(layoutCss.indexOf('.ocq-rail{'), layoutCss.indexOf('/* ---- popover')))) {
  throw new Error('rail styles still contain a horizontal row layout')
}
if (layoutCss.includes('ocq-rail-flip') || layoutCss.includes('horizontal')) {
  throw new Error('rail styles still mention a horizontal/flip variant')
}

// A true zero draws no rail fill; sub-1% keeps the 4% nub (vertical: height, not width).
sampleReport.goUsage.windows.rolling.percent = 0
let railFills = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-rail-fill')
if (String(railFills[0].props.style.height) !== '0%') throw new Error(`a 0% rail bar fills ${railFills[0].props.style.height}`)
sampleReport.goUsage.windows.rolling.percent = 0.4
railFills = findNodes(paint(floating), (node) => node.props && node.props.className === 'ocq-rail-fill')
if (String(railFills[0].props.style.height) !== '4%') {
  throw new Error(`a 0.4% rail bar fills ${railFills[0].props.style.height}, expected a 4% nub`)
}
sampleReport.goUsage.windows.rolling.percent = 5

// 3) Window switches persist and the last one cannot be turned off.
windowToggle(paint(settings), 'monthly').props.onClick()
if (JSON.stringify(JSON.parse(storage.get('ocq.rail.windows'))) !== JSON.stringify(['rolling', 'weekly'])) {
  throw new Error(`rail windows persisted as ${storage.get('ocq.rail.windows')}`)
}
railTree = paint(floating)
if (findNodes(railTree, (node) => node.props && node.props['data-window'] === 'monthly').length) {
  throw new Error('monthly stayed on the rail after being switched off')
}
if (collectText(railNode(railTree)).includes('31%')) throw new Error('monthly percentage stayed after being switched off')
windowToggle(paint(settings), 'weekly').props.onClick()
railTree = paint(floating)
if (railItemsOf(railTree).length !== 1) throw new Error(`rail has ${railItemsOf(railTree).length} items, expected only rolling`)
const rollingToggle = windowToggle(paint(settings), 'rolling')
if (rollingToggle.props['aria-disabled'] !== 'true') throw new Error('the last visible window switch is not aria-disabled')
rollingToggle.props.onClick()
if (JSON.stringify(JSON.parse(storage.get('ocq.rail.windows'))) !== JSON.stringify(['rolling'])) {
  throw new Error('the last rail window was switched off')
}
if (railItemsOf(paint(floating)).length !== 1) throw new Error('the rail lost its last item')

// 4) Re-open monthly: rail order follows RAIL_KEYS, severity only visible windows.
windowToggle(paint(settings), 'monthly').props.onClick()
railTree = paint(floating)
const twoItems = railItemsOf(railTree)
if (twoItems.length !== 2 || twoItems[0].props['data-window'] !== 'rolling' || twoItems[1].props['data-window'] !== 'monthly') {
  throw new Error(`rail order is ${twoItems.map((item) => item.props['data-window']).join(',')}, expected rolling,monthly`)
}
sampleReport.goUsage.windows.weekly.percent = 95
if (railNode(paint(floating)).props['data-severity'] !== 'ok') throw new Error('a hidden window changed the rail severity')
sampleReport.goUsage.windows.monthly.percent = 75
if (railNode(paint(floating)).props['data-severity'] !== 'warn') throw new Error('the rail did not turn amber at 75%')
sampleReport.goUsage.windows.monthly.percent = 95
if (railNode(paint(floating)).props['data-severity'] !== 'danger') throw new Error('the rail did not turn red at 95%')
sampleReport.goUsage.windows.weekly.percent = 54
sampleReport.goUsage.windows.monthly.percent = 31

// 5) Clicking the rail opens the full popover to its left.
if (popNode(paint(floating))) railNode(paint(floating)).props.onClick()
railNode(paint(floating)).props.onClick()
const railPopTree = paint(floating)
const railPop = popNode(railPopTree)
if (!railPop) throw new Error('clicking the rail did not open the popover')
if (Number(railPop.props.style.left) !== 572) {
  throw new Error(`rail popover left is ${railPop.props.style.left}, expected 572`)
}
// 垂直居中：与同样垂直居中的胶囊对齐，而不是按估算高度用 bottom 定位。
if (railPop.props.style.top !== '50%' || railPop.props.style.transform !== 'translateY(-50%)') {
  throw new Error(`rail popover is not vertically centred: top=${railPop.props.style.top} transform=${railPop.props.style.transform}`)
}
const railPopText = collectText(railPopTree)
for (const expected of ['5 小时', '每周', '每月']) {
  if (!railPopText.includes(expected)) throw new Error(`rail popover is missing ${expected}`)
}
// 迷你胶囊提示只属于桌面浮窗。
if (railPopText.includes('迷你胶囊')) throw new Error('rail mode should not show the mini-capsule tip')
railNode(paint(floating)).props.onClick()
if (popNode(paint(floating))) throw new Error('clicking the rail again did not close the popover')

// 6) Back to float.
modeButton(paint(settings), 'float').props.onClick()
if (storage.get('ocq.capsule.mode') !== '"float"') throw new Error('float mode was not persisted')
floatPaint = paint(floating)
if (!findNodes(floatPaint, (node) => node.props && node.props.className === 'ocq-float').length) {
  throw new Error('the floating capsule did not come back')
}
if (railNode(floatPaint)) throw new Error('the rail stayed after switching back to float')

// 7) Startup restores persisted state, and bad values fall back safely.
const reload = async (n, mode, windows) => {
  if (mode === null) storage.delete('ocq.capsule.mode')
  else storage.set('ocq.capsule.mode', mode)
  if (windows === null) storage.delete('ocq.rail.windows')
  else storage.set('ocq.rail.windows', windows)
  instances.clear()
  await import(new URL(`../client.js?reload=${n}`, import.meta.url).href)
  const fresh = []
  const freshCtx = {
    ...ctx,
    slots: {
      inject(_key, callback) { callback() },
      register(options, component) { fresh.push({ options, component }) },
    },
  }
  loaded.factory((name) => {
    if (name === 'react') return React
    if (name === 'react-dom') return ReactDOM
    throw new Error(`unexpected require(${name})`)
  }).apply(freshCtx)
  const component = fresh.find((entry) => entry.options.name === 'shell.overlay').component
  paint(component) // mounts and places the capsule
  await new Promise((resolve) => setTimeout(resolve, 20))
  return paint(component)
}

let reloadTree = await reload(1, '"rail"', '["monthly"]')
if (!railNode(reloadTree)) throw new Error('a persisted rail mode did not restore the rail capsule')
let reloadItems = railItemsOf(reloadTree)
if (reloadItems.length !== 1 || reloadItems[0].props['data-window'] !== 'monthly') {
  throw new Error(`restored rail windows are ${reloadItems.map((item) => item.props['data-window']).join(',')}, expected monthly`)
}
reloadTree = await reload(2, '"weird"', '[]')
if (railNode(reloadTree)) throw new Error('an invalid mode did not fall back to float')
if (!findNodes(reloadTree, (node) => node.props && node.props.className === 'ocq-float').length) {
  throw new Error('an invalid mode did not restore the floating capsule')
}
reloadTree = await reload(3, '"rail"', '["bogus","monthly"]')
reloadItems = railItemsOf(reloadTree)
if (reloadItems.length !== 1 || reloadItems[0].props['data-window'] !== 'monthly') {
  throw new Error('invalid rail window values were not filtered out')
}
reloadTree = await reload(4, '"rail"', '["monthly","rolling","monthly"]')
reloadItems = railItemsOf(reloadTree)
if (reloadItems.map((item) => item.props['data-window']).join(',') !== 'rolling,monthly') {
  throw new Error('rail windows were not deduped into the fixed order')
}
reloadTree = await reload(5, '"rail"', '[]')
if (railItemsOf(reloadTree).length !== 3) throw new Error('an empty rail window list did not fall back to all three windows')

// 9) The shared "Show" switch hides the rail too.
storage.set('ocq.capsule.hidden', 'true')
storage.set('ocq.capsule.mode', '"rail"')
storage.set('ocq.rail.windows', '["rolling","weekly","monthly"]')
instances.clear()
await import(new URL('../client.js?reload=6', import.meta.url).href)
const hiddenRegs = []
loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
}).apply({
  ...ctx,
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { hiddenRegs.push({ options, component }) },
  },
})
const hiddenFloating = hiddenRegs.find((entry) => entry.options.name === 'shell.overlay').component
paint(hiddenFloating)
await new Promise((resolve) => setTimeout(resolve, 20))
if (railNode(paint(hiddenFloating))) throw new Error('the rail rendered while the shared Show switch was off')
storage.set('ocq.capsule.hidden', 'false')

// 10) The rail styles live in the injected stylesheet, token-coloured.
const railCss = created[0].textContent || ''
for (const needle of ['.ocq-rail{', 'right:10px', '[data-severity="warn"]', '[data-severity="danger"]']) {
  if (!railCss.includes(needle)) throw new Error(`rail styles are missing ${needle}`)
}

// ---- 11) second data source: Command Code ----
// The capsule logo is a button that switches source without opening the panel.
storage.set('ocq.capsule.mode', '"float"')
storage.set('ocq.capsule.hidden', 'false')
storage.delete('ocq.source')
instances.clear()
await import(new URL('../client.js?reload=7', import.meta.url).href)
const ccRegs = []
loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
}).apply({
  ...ctx,
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { ccRegs.push({ options, component }) },
  },
})
const ccSettings = ccRegs.find((entry) => entry.options.name === 'settings.section').component
const ccFloating = ccRegs.find((entry) => entry.options.name === 'shell.overlay').component
paint(ccFloating)
await new Promise((resolve) => setTimeout(resolve, 40))
let ccTree = paint(ccFloating)
let ccCapsule = findNodes(ccTree, (node) => node.props && node.props.className === 'ocq-float')[0]
if (!ccCapsule) throw new Error('float capsule missing before switching source')
if (ccCapsule.props['aria-label'] !== 'OpenCode 用量') throw new Error(`float capsule label is ${ccCapsule.props['aria-label']}`)
const switchButton = findNodes(ccTree, (node) => node.tag === 'button' && node.props && node.props['data-source-switch'] === '1')[0]
if (!switchButton) throw new Error('capsule logo is not a source switch button')
if (!findNodes(switchButton, (node) => node.tag === 'svg').length) throw new Error('OpenCode logo should be the svg mark')
let stopped = false
switchButton.props.onPointerDown({ stopPropagation() { stopped = true } })
if (!stopped) throw new Error('logo pointerdown should stop propagation so the drag/click handler does not fire')
stopped = false
switchButton.props.onPointerUp({ stopPropagation() { stopped = true } })
if (!stopped) throw new Error('logo pointerup should stop propagation so the panel does not toggle')
stopped = false
switchButton.props.onClick({ stopPropagation() { stopped = true } })
if (!stopped) throw new Error('logo click should stop propagation')
await new Promise((resolve) => setTimeout(resolve, 60))
if (storage.get('ocq.source') !== '"commandcode"') throw new Error(`source was not persisted: ${storage.get('ocq.source')}`)
if (requests.filter((entry) => entry.url.includes('/api/commandcode/report')).length === 0) throw new Error('switching to Command Code did not fetch its report')
ccTree = paint(ccFloating)
ccCapsule = findNodes(ccTree, (node) => node.props && node.props.className === 'ocq-float')[0]
if (ccCapsule.props['aria-label'] !== 'Command Code 用量') throw new Error(`Command Code capsule label is ${ccCapsule.props['aria-label']}`)
if (findNodes(ccTree, (node) => node.props && node.props.className === 'ocq-pop').length) throw new Error('switching source should not open the panel')
const ccSwitchButton = findNodes(ccTree, (node) => node.tag === 'button' && node.props && node.props['data-source-switch'] === '1')[0]
if (!findNodes(ccSwitchButton, (node) => node.tag === 'img' && String(node.props.src).startsWith('data:image/png;base64,')).length) {
  throw new Error('Command Code logo should be the inlined png mark')
}
const ccText = collectText(ccTree)
for (const expected of ['5H', 'W', 'M', '50%', '33%', '30%']) {
  if (!ccText.includes(expected)) throw new Error(`Command Code capsule is missing ${expected}`)
}
// 额度就是 Command Code 的每月用量：M 行取 credits.percent（30%），不是 OpenCode 的 31%。
if (ccText.includes('31%')) throw new Error('Command Code capsule leaked the OpenCode monthly window')
if (findNodes(ccTree, (node) => node.props && node.props.className === 'ocq-float-time').length !== 3) {
  throw new Error('Command Code capsule should draw three time ticks')
}
// The rail also switches: only two windows, and the logo button switches back.
storage.set('ocq.capsule.mode', '"rail"')
storage.set('ocq.rail.windows', '["rolling","weekly","monthly"]')
instances.clear()
await import(new URL('../client.js?reload=8', import.meta.url).href)
const ccRailRegs = []
loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
}).apply({
  ...ctx,
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { ccRailRegs.push({ options, component }) },
  },
})
const ccRailFloating = ccRailRegs.find((entry) => entry.options.name === 'shell.overlay').component
paint(ccRailFloating)
await new Promise((resolve) => setTimeout(resolve, 60))
let ccRailTree = paint(ccRailFloating)
let ccRail = railNode(ccRailTree)
if (!ccRail) throw new Error('Command Code rail missing')
if (ccRail.props['aria-label'] !== 'Command Code 右侧用量胶囊') throw new Error(`Command Code rail label is ${ccRail.props['aria-label']}`)
if (railItemsOf(ccRailTree).length !== 3) throw new Error(`Command Code rail should show three windows, got ${railItemsOf(ccRailTree).length}`)
if (collectText(ccRailTree).includes('31%')) throw new Error('Command Code rail should not show the OpenCode monthly percent')
for (const expected of ['5H', 'W', 'M', '30%']) {
  if (!collectText(ccRailTree).includes(expected)) throw new Error(`Command Code rail is missing ${expected}`)
}
const ccRailSwitch = findNodes(ccRailTree, (node) => node.tag === 'button' && node.props && node.props['data-source-switch'] === '1')[0]
if (!ccRailSwitch) throw new Error('rail logo is not a source switch button')
stopped = false
ccRailSwitch.props.onClick({ stopPropagation() { stopped = true } })
if (!stopped) throw new Error('rail logo click should stop propagation')
await new Promise((resolve) => setTimeout(resolve, 60))
if (storage.get('ocq.source') !== '"opencode"') throw new Error('rail logo did not switch back to OpenCode')
ccRailTree = paint(ccRailFloating)
if (railItemsOf(ccRailTree).length !== 3) throw new Error('OpenCode rail should show three windows again')

// The popover footer carries the source dot pair next to the console link.
storage.set('ocq.capsule.mode', '"float"')
storage.set('ocq.source', '"opencode"')
instances.clear()
await import(new URL('../client.js?reload=9', import.meta.url).href)
const dotRegs = []
loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
}).apply({
  ...ctx,
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { dotRegs.push({ options, component }) },
  },
})
const dotSettings = dotRegs.find((entry) => entry.options.name === 'settings.section').component
const dotFloating = dotRegs.find((entry) => entry.options.name === 'shell.overlay').component
paint(dotFloating)
await new Promise((resolve) => setTimeout(resolve, 40))
let dotTree = paint(dotFloating)
const dotCapsule = findNodes(dotTree, (node) => node.props && node.props.className === 'ocq-float')[0]
dotCapsule.props.onPointerDown(clickEvent)
dotCapsule.props.onPointerUp(clickEvent)
await new Promise((resolve) => setTimeout(resolve, 60))
dotTree = paint(dotFloating)
let dots = findNodes(dotTree, (node) => node.tag === 'button' && node.props && node.props['data-source-dot'])
if (dots.length !== 2) throw new Error(`popover should render two source dots, got ${dots.length}`)
if (dots[0].props['data-active'] !== '1' || dots[1].props['data-active'] !== '0') throw new Error('OpenCode dot should be active')
const foot = findNodes(dotTree, (node) => node.props && node.props.className === 'ocq-pop-foot')[0]
if (!findNodes(foot, (node) => node.props && node.props['data-source-dot']).length) throw new Error('source dots should live in the popover footer')
if (!findNodes(foot, (node) => node.tag === 'a' && node.props.href === 'https://opencode.ai/console').length) throw new Error('footer console link missing')
dots[1].props.onClick()
await new Promise((resolve) => setTimeout(resolve, 60))
dotTree = paint(dotFloating)
dots = findNodes(dotTree, (node) => node.tag === 'button' && node.props && node.props['data-source-dot'])
if (dots[1].props['data-active'] !== '1') throw new Error('clicking the Command Code dot did not switch source')
const ccFoot = findNodes(dotTree, (node) => node.props && node.props.className === 'ocq-pop-foot')[0]
if (!findNodes(ccFoot, (node) => node.tag === 'a' && node.props.href === 'https://commandcode.ai/usage').length) {
  throw new Error('Command Code footer should link to its own console')
}
const ccPopText = collectText(dotTree)
for (const expected of ['Command Code', '5 小时', '每周', '每月', '成功率']) {
  if (!ccPopText.includes(expected)) throw new Error(`Command Code popover is missing ${expected}`)
}
if (!ccPopText.includes('30%')) throw new Error('Command Code popover should show the credit usage as the monthly percent')
if (ccPopText.includes('额度')) throw new Error('Command Code popover should no longer render a separate credits card')
// The panel stays open while switching, and the dot pair is still there.
if (!findNodes(dotTree, (node) => node.props && node.props.className === 'ocq-pop').length) throw new Error('panel closed on source switch')

// Fixed-size panel: a scrollable body holds the source page, which slides in
// from the right on every switch; the shell never changes dimensions.
const shapedPop = popNode(dotTree)
const popBody = findNodes(shapedPop, (node) => node.props && node.props.className === 'ocq-pop-body')[0]
if (!popBody) throw new Error('popover has no fixed-height scrollable body')
const popPage = findNodes(popBody, (node) => node.props && node.props.className === 'ocq-pop-page')[0]
if (!popPage) throw new Error('popover body should wrap the source content in a sliding page')
if (popPage.props.key !== 'commandcode' || popPage.props['data-source'] !== 'commandcode') throw new Error('popover page is not keyed by the active source')
if (shapedPop.props['data-source'] !== 'commandcode') throw new Error('popover should expose its active source')
if (shapedPop.props['data-tip'] !== '0') throw new Error('dismissed mini tip should let the popover shrink to the compact fixed height')
if (!findNodes(shapedPop, (node) => node.props && node.props.className === 'ocq-pop-id')[0]) throw new Error('popover identity block is missing')
const fixedCss = created[0].textContent || ''
for (const needle of [
  'height:min(70vh,436px);overflow:hidden',
  '.ocq-pop[data-tip="1"]{height:min(70vh,474px)}',
  '.ocq-pop-body{position:relative;flex:1 1 auto;min-height:0;overflow-y:auto',
  '.ocq-pop-page{',
  '@keyframes ocq-pop-page-in{from{opacity:0;transform:translateX(22px)}to{opacity:1;transform:none}}',
  '.ocq-pop-id{',
  '.ocq-pop-page,.ocq-pop-id{animation:none;filter:none}',
]) {
  if (!fixedCss.includes(needle)) throw new Error(`fixed-panel styles are missing ${needle}`)
}

// Command Code's credits percentage is the monthly bar, everywhere.
const ccUsage = paint(dotSettings)
const ccBars = findNodes(ccUsage, (node) => node.props && node.props.className === 'ocq-bar')
if (ccBars.length !== 3) throw new Error(`Command Code usage tab should draw three bars, got ${ccBars.length}`)
const ccBarPercents = ccBars.map((bar) => {
  const fill = findNodes(bar, (node) => node.props && String(node.props.className || '').includes('ocq-bar-fill'))[0]
  return fill && fill.props.style ? fill.props.style.width : ''
})
if (ccBarPercents.join(',') !== '50%,33.3%,30%') throw new Error(`Command Code bar widths are ${ccBarPercents.join(',')}`)
if (collectText(ccUsage).includes('额度')) throw new Error('Command Code usage tab should not render a separate credits card')

// Settings: the Query tab holds both key cards only (the source picker lives on Usage).
settingsTabButton(paint(dotSettings), 'query').props.onClick()
const queryTree = paint(dotSettings)
const queryText = collectText(queryTree)
for (const expected of ['OpenCode', 'Command Code', 'API key · OpenCode', 'API key · Command Code']) {
  if (!queryText.includes(expected)) throw new Error(`Query tab is missing ${expected}`)
}
if (queryText.includes('数据来源')) throw new Error('Query tab should no longer render the source picker')
// 套餐档位只在用量页（Command Code 来源）出现，查询页不再有这一项配置。
if (queryText.includes('套餐')) throw new Error('Query tab should no longer render the Command Code plan card')
if (findNodes(queryTree, (node) => node.tag === 'select').length) throw new Error('Query tab should not render any select control')
const keyCards = findNodes(queryTree, (node) => node.props && node.props['data-key-card'])
if (keyCards.length !== 2) throw new Error(`Query tab should render two key cards, got ${keyCards.length}`)
const sourcePicks = findNodes(queryTree, (node) => node.tag === 'button' && node.props && node.props['data-source-pick'])
if (sourcePicks.length !== 0) throw new Error(`Query tab should not render source pickers, got ${sourcePicks.length}`)
const ccKeyInput = findNodes(queryTree, (node) => node.tag === 'input' && node.props && node.props.className === 'ocq-input' && String(node.props.placeholder).includes('Command Code'))[0]
if (!ccKeyInput) throw new Error('Command Code key input missing')
const ccKeyCard = findNodes(queryTree, (node) => node.props && node.props['data-key-card'] === 'commandcode')[0]
const ccSave = findNodes(ccKeyCard, (node) => node.tag === 'button' && String(node.props.className).includes('ocq-btn-primary'))[0]
ccKeyInput.props.onChange({ target: { value: 'cc_test_key_123456' } })
const queryTree2 = paint(dotSettings)
const ccKeyCard2 = findNodes(queryTree2, (node) => node.props && node.props['data-key-card'] === 'commandcode')[0]
const ccSave2 = findNodes(ccKeyCard2, (node) => node.tag === 'button' && String(node.props.className).includes('ocq-btn-primary'))[0]
ccSave2.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 60))
if (!requests.some((entry) => entry.method === 'POST' && entry.url.includes('/api/commandcode/key'))) {
  throw new Error('saving the Command Code key did not POST to its key route')
}

// Switching provider from the Usage tab itself: the picker persists the
// source, the numbers swap to Command Code, and the plan card lives there.
settingsTabButton(paint(dotSettings), 'usage').props.onClick()
let usageSwitchTree = paint(dotSettings)
const usageSwitchPicks = findNodes(usageSwitchTree, (node) => node.tag === 'button' && node.props && node.props['data-source-pick'])
if (usageSwitchPicks.length !== 2) throw new Error('Usage tab lost its source picker')
// 查询页已不再提供来源切换，当前来源仍是之前点圆点切到的 Command Code；先在用量页切回 OpenCode。
if (usageSwitchPicks[1].props['aria-checked'] !== 'true') throw new Error('Command Code should still be active after leaving the Query tab')
usageSwitchPicks[0].props.onClick()
await new Promise((resolve) => setTimeout(resolve, 80))
if (storage.get('ocq.source') !== '"opencode"') throw new Error('Usage tab source picker did not persist OpenCode')
usageSwitchTree = paint(dotSettings)
const usageSwitchPicksOpen = findNodes(usageSwitchTree, (node) => node.tag === 'button' && node.props && node.props['data-source-pick'])
if (usageSwitchPicksOpen[0].props['aria-checked'] !== 'true') throw new Error('OpenCode should be active after switching back from the Usage tab')
usageSwitchPicksOpen[1].props.onClick()
await new Promise((resolve) => setTimeout(resolve, 80))
if (storage.get('ocq.source') !== '"commandcode"') throw new Error('Usage tab source picker did not persist Command Code')
usageSwitchTree = paint(dotSettings)
const usageSwitchText = collectText(usageSwitchTree)
for (const expected of ['Command Code', '5 小时', '每周', '每月', '本计费周期', '套餐']) {
  if (!usageSwitchText.includes(expected)) throw new Error(`Usage tab after switching to Command Code is missing ${expected}`)
}
const usageSwitchPicks2 = findNodes(usageSwitchTree, (node) => node.tag === 'button' && node.props && node.props['data-source-pick'])
if (usageSwitchPicks2[1].props['aria-checked'] !== 'true') throw new Error('Command Code pick should be active on the Usage tab after switching')
const usagePlanSelect = findNodes(usageSwitchTree, (node) => node.tag === 'select' && node.props && node.props.className === 'ocq-input')[0]
if (!usagePlanSelect) throw new Error('Command Code plan selector should be on the Usage tab')
if (usagePlanSelect.props.value !== '') throw new Error('plan selector should start on auto-detect')
usagePlanSelect.props.onChange({ target: { value: 'individual-max' } })
await new Promise((resolve) => setTimeout(resolve, 60))
if (storage.get('ocq.cc.plan') !== '"individual-max"') throw new Error('plan selector did not persist the override')
if (!requests.some((entry) => entry.url.includes('/api/commandcode/report') && entry.url.includes('plan=individual-max'))) {
  throw new Error('changing the plan did not refetch the Command Code report with the override')
}
// Back to OpenCode from the Usage tab, then confirm the Query tab has no plan card.
findNodes(paint(dotSettings), (node) => node.tag === 'button' && node.props && node.props['data-source-pick'])[0].props.onClick()
await new Promise((resolve) => setTimeout(resolve, 60))
settingsTabButton(paint(dotSettings), 'query').props.onClick()
const queryTree3 = paint(dotSettings)
if (collectText(queryTree3).includes('套餐')) throw new Error('Query tab should not render the plan card anymore')
if (findNodes(queryTree3, (node) => node.tag === 'select').length) throw new Error('Query tab should not render the plan selector anymore')

// ---- 加载体验：已有数据时先展示旧报表，后台刷新不阻塞观察 ----
// 1) 打开设置页不再强制绕过 Host 缓存（不带 refresh=1）。
const settingsMountCalls = requests.slice(beforeSettingsMount).filter((entry) => entry.url.includes('/dsh-opencode/api/report'))
if (settingsMountCalls.some((entry) => entry.url.includes('refresh=1'))) {
  throw new Error('mounting Settings should not force a refresh that bypasses the Host cache')
}
// 2) 打开浮层面板同样不再强制刷新。
const beforeOpen = requests.length
const openTree = paint(dotFloating)
const openCapsule = findNodes(openTree, (node) => node.props && node.props.className === 'ocq-float')[0]
openCapsule.props.onPointerDown(clickEvent)
openCapsule.props.onPointerUp(clickEvent)
await new Promise((resolve) => setTimeout(resolve, 60))
const openCalls = requests.slice(beforeOpen).filter((entry) => entry.url.includes('/report'))
if (openCalls.some((entry) => entry.url.includes('refresh=1'))) {
  throw new Error('opening the popover should not force a refresh')
}
// 3) 新会话（store 为空）首次取数时 Host 返回 stale 报表：立即展示旧数据，并在后台跟取到新数据。
storage.set('ocq.source', '"opencode"')
instances.clear()
await import(new URL('../client.js?reload=10', import.meta.url).href)
const staleRegs = []
loaded.factory((name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require(${name})`)
}).apply({
  ...ctx,
  slots: {
    inject(_key, callback) { callback() },
    register(options, component) { staleRegs.push({ options, component }) },
  },
})
const staleSettings = staleRegs.find((entry) => entry.options.name === 'settings.section').component
staleOnce = true
const staleBefore = requests.length
paint(staleSettings)
await new Promise((resolve) => setTimeout(resolve, 80))
const staleTree = paint(staleSettings)
if (!collectText(staleTree).includes('5 小时')) throw new Error('stale report should still render the usage windows')
if (!collectText(staleTree).includes('2.3K')) throw new Error('stale report should keep showing the previous numbers')
const staleCalls = requests.slice(staleBefore).filter((entry) => entry.url.includes('/dsh-opencode/api/report'))
if (staleCalls.length < 1 || staleCalls.some((entry) => entry.url.includes('refresh=1'))) throw new Error(`first load should issue plain report requests, got ${JSON.stringify(staleCalls)}`)
await new Promise((resolve) => setTimeout(resolve, 2700))
const followUpCalls = requests.slice(staleBefore).filter((entry) => entry.url.includes('/dsh-opencode/api/report'))
if (followUpCalls.length < 2) throw new Error('a stale report should schedule a background follow-up request')
if (followUpCalls.some((entry) => entry.url.includes('refresh=1'))) throw new Error('the stale follow-up should not force a refresh')
// 4) 刷新请求挂起时，旧数据仍然可见（不出现加载占位）。
holdNextReport = true
const refreshButton = findNodes(paint(staleSettings), (node) => node.tag === 'button' && collectText(node).trim() === '刷新')[0]
if (!refreshButton) throw new Error('settings refresh button not found')
refreshButton.props.onClick()
await new Promise((resolve) => setTimeout(resolve, 60))
const heldTree = paint(staleSettings)
if (!collectText(heldTree).includes('5 小时')) throw new Error('a pending refresh should keep the previous numbers visible')
if (findNodes(heldTree, (node) => node.props && node.props.className === 'ocq-spin').length) throw new Error('a pending refresh should not show the loading spinner over existing data')
if (releaseReport) releaseReport()
await new Promise((resolve) => setTimeout(resolve, 80))

if (errors.length > 0) throw new Error(`render errors: ${errors.map((error) => error.message).join('; ')}`)
console.log('fetch calls:', fetchCalls)
console.log('client smoke test passed')
// The components keep refresh intervals alive; the stub renderer never runs
// their cleanups, so end the process explicitly.
process.exit(0)
