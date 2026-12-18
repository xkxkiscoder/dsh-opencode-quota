// Offline Host test: mocks the three Console endpoints, checks the shaped report
// and the key-status route. No real key and no network needed.
import { apply } from '../index.js'

const today = new Date()
const day = today.toISOString().slice(0, 10)
const month = day.slice(0, 7) + '-01'

const me = {
  workspace: { id: 'org_demo', name: 'Demo Workspace' },
  credential: {
    kind: 'personal_key',
    member: { id: 'user_demo', email: 'demo@example.com', name: 'Demo User', role: 'admin', tags: [] },
    key_prefix: 'oc_sk_demo123456',
    expires_at: null,
  },
  effective_role: 'admin',
  permissions: 'all',
  scopes: ['usage:read', 'budgets:read'],
}

const csv = [
  'day,user_type,user_id,user_name,provider,model,requests,input_tokens,output_tokens,cache_read_tokens,cache_write_5m_tokens,cache_write_1h_tokens,cost_micro_cents,cost_usd',
  `${day},member,user_demo,demo@example.com,opencode,claude-sonnet-5-5,12,100000,5000,20000,0,0,150000000,1.50`,
  `${month},member,user_demo,demo@example.com,opencode,claude-haiku-5-5,8,50000,2000,10000,0,0,50000000,0.50`,
].join('\r\n') + '\r\n'

const goUsage = {
  usage: {
    rolling: { status: 'ok', percent: 12, resetsAt: new Date(Date.now() + 2 * 3600000).toISOString() },
    weekly: { status: 'ok', percent: 54, resetsAt: new Date(Date.now() + 86400000).toISOString() },
    monthly: { status: 'rate-limited', percent: 100, resetsAt: new Date(Date.now() + 5 * 86400000).toISOString() },
  },
}

const calls = []
globalThis.fetch = async (url) => {
  const target = String(url)
  calls.push(target)
  if (target.includes('/api/v2/me')) return { ok: true, json: async () => me }
  if (target.includes('/api/v2/usage/export')) return { ok: true, text: async () => csv }
  if (target.includes('/inference/go/v1/usage')) return { ok: true, json: async () => goUsage }
  throw new Error(`unexpected URL ${target}`)
}

const routes = []
const ctx = {
  webServer: { register(route) { routes.push(route); return () => {} } },
  effect(fn) { fn() },
  get() { return undefined },
}

apply(ctx, { apiKey: 'oc_sk_demo1234567890', cacheMs: 1 })

const fakeResponse = () => ({
  status: 0,
  body: '',
  writeHead(status) { this.status = status },
  end(body) { this.body = body || '' },
})

const reportRoute = routes.find((route) => route.path.endsWith('/report'))
const keyRoute = routes.find((route) => route.path.endsWith('/key'))
if (!reportRoute || !keyRoute) throw new Error('missing routes')

const response = fakeResponse()
reportRoute.handler({ method: 'GET', url: '/dsh-opencode/api/report?refresh=1', headers: {} }, response)
await new Promise((resolve) => setTimeout(resolve, 50))

const report = JSON.parse(response.body)
if (response.status !== 200 || report.ok !== true) throw new Error(`report failed: ${response.status} ${report.error || ''}`)
if (report.workspace.name !== 'Demo Workspace') throw new Error('workspace missing')
if (report.credential.keyPrefix !== 'oc_sk_demo123456') throw new Error('credential prefix missing')
if (report.summary.count !== 20 || report.summary.cost !== 2) throw new Error(`summary wrong: ${JSON.stringify(report.summary)}`)
if (report.summary.days !== 2) throw new Error(`summary days wrong: ${report.summary.days}`)
if (report.models.length !== 2) throw new Error(`model breakdown wrong: ${JSON.stringify(report.models)}`)
if (!report.goUsage || !report.goUsage.available) throw new Error('go usage missing')
if (report.goUsage.windows.rolling.percent !== 12) throw new Error('rolling window wrong')
if (report.goUsage.windows.weekly.percent !== 54) throw new Error('weekly window wrong')
if (report.goUsage.windows.monthly.rateLimited !== true) throw new Error('monthly rate-limited flag wrong')

const keyResponse = fakeResponse()
keyRoute.handler({ method: 'GET', url: '/dsh-opencode/api/key', headers: {} }, keyResponse)
await new Promise((resolve) => setTimeout(resolve, 20))
if (!JSON.parse(keyResponse.body).configured) throw new Error('key status should be configured')

console.log('calls:', calls)
console.log('host mock test passed')
