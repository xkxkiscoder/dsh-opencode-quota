// Offline Host test for the Command Code data source: mocks the four
// Command Code endpoints, checks the shaped report, plan override, key routes
// and the no-key path. No real key and no network needed.
import { apply } from '../index.js'
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const now = Date.now()
const periodStart = new Date(now - 10 * 86400000).toISOString()
const periodEnd = new Date(now + 20 * 86400000).toISOString()

const whoami = {
  user: { name: 'Demo User', userName: 'demo@example.com', email: 'demo@example.com' },
  org: { id: 'org_demo', name: 'Demo Org' },
}
const subscription = {
  data: { planId: 'individual-go', status: 'active', currentPeriodStart: periodStart, currentPeriodEnd: periodEnd, cancelAtPeriodEnd: false },
}
const credits = {
  credits: {
    monthlyCredits: 7,
    purchasedCredits: 0,
    freeCredits: 0,
    belowThreshold: false,
  },
  windowLimits: {
    limited: true,
    fiveHour: { used: 1.5, cap: 3, exceeded: false, resetAt: now + 2 * 3600000 },
    weekly: { used: 2, cap: 6, exceeded: false, resetAt: new Date(now + 3 * 86400000).toISOString() },
  },
}
const summary = {
  totalCount: 42,
  successRate: 97.5,
  totalCost: 1.25,
  totalCredits: 3,
  totalTokensIn: 100000,
  totalTokensOut: 5000,
  totalTokens: 105000,
  averageCost: 0.03,
  periodBasis: 'billing',
  failedCount: 1,
}

const calls = []
globalThis.fetch = async (url, options) => {
  const target = String(url)
  calls.push({ url: target, headers: options && options.headers })
  if (target.includes('/alpha/whoami')) return { ok: true, json: async () => whoami }
  if (target.includes('/alpha/billing/subscriptions')) return { ok: true, json: async () => subscription }
  if (target.includes('/alpha/billing/credits')) return { ok: true, json: async () => credits }
  if (target.includes('/alpha/usage/summary')) return { ok: true, json: async () => summary }
  throw new Error(`unexpected URL ${target}`)
}

const routes = []
const ctx = {
  webServer: { register(route) { routes.push(route); return () => {} } },
  effect(fn) { fn() },
  get() { return undefined },
}

apply(ctx, { apiKey: 'oc_sk_demo1234567890', commandCodeApiKey: 'cc_demo_key_123456', commandCodeCacheMs: 1 })

const fakeResponse = () => ({
  status: 0,
  body: '',
  writeHead(status) { this.status = status },
  end(body) { this.body = body || '' },
})
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const reportRoute = routes.find((route) => route.path === '/dsh-opencode/api/commandcode/report')
const keyRoute = routes.find((route) => route.path === '/dsh-opencode/api/commandcode/key')
if (!reportRoute || !keyRoute) throw new Error('missing Command Code routes')
if (!routes.find((route) => route.path === '/dsh-opencode/api/report')) throw new Error('OpenCode report route disappeared')

const response = fakeResponse()
reportRoute.handler({ method: 'GET', url: '/dsh-opencode/api/commandcode/report?refresh=1', headers: {} }, response)
await wait(60)
const report = JSON.parse(response.body)
if (response.status !== 200 || report.ok !== true) throw new Error(`report failed: ${response.status} ${report.error || ''}`)
if (report.account.email !== 'demo@example.com') throw new Error('account missing')
if (report.org.id !== 'org_demo') throw new Error('org missing')
if (report.plan.id !== 'individual-go' || report.plan.name !== 'Go') throw new Error(`plan wrong: ${JSON.stringify(report.plan)}`)
if (report.credits.remaining !== 7 || report.credits.used !== 3 || report.credits.total !== 10 || report.credits.percent !== 30) {
  throw new Error(`credits wrong: ${JSON.stringify(report.credits)}`)
}
if (report.windows.limited !== true) throw new Error('windows.limited wrong')
if (report.windows.fiveHour.percent !== 50 || report.windows.fiveHour.cap !== 3) throw new Error(`fiveHour wrong: ${JSON.stringify(report.windows.fiveHour)}`)
if (report.windows.weekly.percent !== 33.3 || report.windows.weekly.cap !== 6) throw new Error(`weekly wrong: ${JSON.stringify(report.windows.weekly)}`)
if (report.windows.fiveHour.resetAt !== now + 2 * 3600000) throw new Error('numeric resetAt should pass through')
if (report.windows.weekly.resetAt !== Date.parse(credits.windowLimits.weekly.resetAt)) throw new Error('ISO resetAt should become ms')
if (report.summary.count !== 42 || report.summary.cost !== 1.25 || report.summary.tokens !== 105000) throw new Error(`summary wrong: ${JSON.stringify(report.summary)}`)
if (report.summary.periodStart !== periodStart || report.summary.periodEnd !== periodEnd) throw new Error('period wrong')
if (!report.failures || report.failures.length !== 0) throw new Error(`unexpected failures: ${JSON.stringify(report.failures)}`)
const summaryCall = calls.find((call) => call.url.includes('/alpha/usage/summary'))
if (!summaryCall.url.includes('orgId=org_demo') || !summaryCall.url.includes('since=')) throw new Error(`summary query wrong: ${summaryCall.url}`)
if (summaryCall.headers.authorization !== 'Bearer cc_demo_key_123456') throw new Error('bearer header missing')
if (summaryCall.headers['x-command-code-version'] !== '1.88.5') throw new Error('command-code version header missing')

// Plan override: individual-max caps are 150 / 45 / 90.
const overrideResponse = fakeResponse()
reportRoute.handler({ method: 'GET', url: '/dsh-opencode/api/commandcode/report?refresh=1&plan=individual-max', headers: {} }, overrideResponse)
await wait(60)
const overridden = JSON.parse(overrideResponse.body)
if (overridden.plan.id !== 'individual-max' || overridden.plan.source !== 'override') throw new Error(`plan override wrong: ${JSON.stringify(overridden.plan)}`)
if (overridden.plan.fiveHourCap !== 45 || overridden.plan.weeklyCap !== 90) throw new Error('override caps wrong')
// Live window caps from the API still win over the plan fallback.
if (overridden.windows.fiveHour.cap !== 3) throw new Error(`live window cap should win, got ${overridden.windows.fiveHour.cap}`)

// Key status route.
const keyResponse = fakeResponse()
await keyRoute.handler({ method: 'GET', url: '/dsh-opencode/api/commandcode/key', headers: {} }, keyResponse)
const keyStatus = JSON.parse(keyResponse.body)
if (!keyStatus.ok || keyStatus.configured !== true) throw new Error(`key status wrong: ${keyResponse.body}`)
if (keyStatus.source !== 'plugin config') throw new Error(`key source wrong: ${keyStatus.source}`)

// Non-GET on the report route → 405.
const methodResponse = fakeResponse()
reportRoute.handler({ method: 'POST', url: '/dsh-opencode/api/commandcode/report', headers: {} }, methodResponse)
if (methodResponse.status !== 405) throw new Error(`expected 405, got ${methodResponse.status}`)

// No key: a fresh apply without any Command Code key must answer no-key.
// Point the home directory at an empty temp folder so the developer's own
// ~/.commandcode/auth.json or ~/.dsh/.credentials.yaml cannot leak in.
const savedEnv = process.env.COMMAND_CODE_API_KEY
const savedProfile = process.env.USERPROFILE
const savedHome = process.env.HOME
const emptyHome = join(tmpdir(), 'ocq-empty-home-' + Date.now())
mkdirSync(emptyHome, { recursive: true })
delete process.env.COMMAND_CODE_API_KEY
process.env.USERPROFILE = emptyHome
process.env.HOME = emptyHome
const routes2 = []
const ctx2 = {
  webServer: { register(route) { routes2.push(route); return () => {} } },
  effect(fn) { fn() },
  get() { return undefined },
}
apply(ctx2, { apiKey: 'oc_sk_demo1234567890', commandCodeCacheMs: 1 })
const reportRoute2 = routes2.find((route) => route.path === '/dsh-opencode/api/commandcode/report')
const noKeyResponse = fakeResponse()
reportRoute2.handler({ method: 'GET', url: '/dsh-opencode/api/commandcode/report?refresh=1', headers: {} }, noKeyResponse)
await wait(60)
const noKey = JSON.parse(noKeyResponse.body)
if (savedEnv !== undefined) process.env.COMMAND_CODE_API_KEY = savedEnv
if (savedProfile !== undefined) process.env.USERPROFILE = savedProfile
if (savedHome !== undefined) process.env.HOME = savedHome
if (noKey.ok !== false || noKey.code !== 'no-key') throw new Error(`expected no-key, got ${noKeyResponse.body}`)
try { rmSync(emptyHome, { recursive: true, force: true }) } catch { /* temp dir */ }

console.log('commandcode calls:', calls.length)
console.log('host commandcode mock test passed')
