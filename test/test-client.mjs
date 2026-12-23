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

let fetchCalls = 0
let reportMode = 'no-key'
const requests = []
globalThis.fetch = async (url, options) => {
  fetchCalls += 1
  requests.push({ url: String(url), method: (options && options.method) || 'GET' })
  const target = String(url)
  if (target.includes('/api/key')) return { ok: true, status: 200, json: async () => sampleKey }
  if (reportMode === 'no-key') return { ok: true, status: 200, json: async () => ({ ok: false, code: 'no-key', error: 'no key' }) }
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
if (!firstRunText.includes('设置 → OpenCode')) throw new Error('no-key popover does not point at Settings')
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
paint(settings)
await new Promise((resolve) => setTimeout(resolve, 60))
const settingsTree = paint(settings)
const settingsText = collectText(settingsTree)
console.log('settings text:', settingsText)
for (const expected of ['Demo Workspace', '2.3K', '18', '$1.81', '231.5M', '用量窗口', '5 小时', '每周', 'API key', '浮窗', '在 GitHub 上 Star', '自动刷新间隔', '模型花费 Top 5', '权限']) {
  if (!settingsText.includes(expected)) throw new Error(`settings page is missing ${expected}`)
}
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
const settingsTextFlat = collectText(settingsTree)
const miniAt = settingsTextFlat.indexOf('紧凑胶囊')
const creditAt = settingsTextFlat.indexOf('用量窗口')
if (miniAt === -1) throw new Error('mini capsule row not rendered')
if (creditAt === -1) throw new Error('usage windows section not rendered')
if (!(miniAt < creditAt)) throw new Error(`floating-widget card should precede the windows card (mini at ${miniAt}, windows at ${creditAt})`)
if (!settingsTextFlat.includes('NEW')) throw new Error('the floating-widget card is missing its NEW badge')
if (!settingsTextFlat.includes('5 小时 / 每周 / 每月三条进度条')) throw new Error('mini capsule hint should stay visible even while mini mode is off')
const widgetToggle = findNodes(settingsTree, (node) => node.tag === 'button' && node.props && node.props.className === 'ocq-toggle')[0]
if (!widgetToggle) throw new Error('floating-widget toggle not found')
if (widgetToggle.props['aria-checked'] !== 'true') throw new Error('floating-widget toggle should start on')
const refreshRange = findNodes(settingsTree, (node) => node.tag === 'input' && node.props && node.props.className === 'ocq-range')[0]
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

if (errors.length > 0) throw new Error(`render errors: ${errors.map((error) => error.message).join('; ')}`)
console.log('fetch calls:', fetchCalls)
console.log('client smoke test passed')
// The components keep refresh intervals alive; the stub renderer never runs
// their cleanups, so end the process explicitly.
process.exit(0)
