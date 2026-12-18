/**
 * Host half of the OpenCode quota panel.
 *
 * Reads the OpenCode Console API with an API key that stays in this process,
 * reshapes it into one report, and serves that report on same-origin routes the
 * browser half reads:
 *
 *   GET  /dsh-opencode/api/report[?refresh=1]
 *   GET  /dsh-opencode/api/key          → key status (never the value)
 *   POST /dsh-opencode/api/key          → { apiKey } or { clear: true }
 *
 * Endpoints:
 *   GET https://opencode.ai/console/api/v2/me           → credential, workspace, scopes
 *   GET https://opencode.ai/console/api/v2/usage/export → daily usage CSV (usage:read)
 *   GET https://opencode.ai/inference/go/v1/usage       → 5-hour/weekly/monthly meters
 *
 * The key never reaches the browser: the client only sees the shaped report and
 * the key's status (configured / source / writable).
 *
 * Note on permissions: Console only lets owners/admins (or service accounts)
 * export workspace usage. A regular member's key can still call /me but gets
 * 403 from the export; the report explains the missing access instead of
 * pretending there is no data.
 */

import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const name = 'opencode-quota'
export const inject = ['webServer']

const DEFAULTS = {
  apiBase: 'https://opencode.ai/console',
  // Go usage meters (rolling 5-hour / weekly / monthly) live on a different host.
  goApiBase: 'https://opencode.ai/inference/go',
  apiKeyEnv: 'OPENCODE_API_KEY',
  cacheMs: 45000,
  timeoutMs: 15000,
  // The export accepts 7d / 30d / 90d. 90d always covers the whole current UTC
  // month (30d can miss the 1st when today is the 31st), so month spend is exact.
  usageRange: '90d',
}

const REPORT_ROUTE = '/dsh-opencode/api/report'
const KEY_ROUTE = '/dsh-opencode/api/key'
const KEY_NAMES = [
  'OPENCODE_API_KEY',
  'OPENCODE_API_TOKEN',
  'OC_API_KEY',
  'OPENCODE_GO_API_KEY',
  'OPENCODEGO_API_KEY',
  'OPENCODE_CONSOLE_TOKEN',
]

const ENDPOINTS = {
  me: '/api/v2/me',
  usage: '/api/v2/usage/export',
}

const DAY_MS = 86400000

// ---------- API key resolution ----------

function cliAuthFiles() {
  const home = homedir()
  const paths = [
    join(home, '.local', 'share', 'opencode', 'auth.json'),
    join(home, '.config', 'opencode', 'auth.json'),
    join(home, '.opencode', 'auth.json'),
  ]
  if (process.platform === 'win32' && process.env.APPDATA) {
    paths.push(join(process.env.APPDATA, 'opencode', 'auth.json'))
  }
  return paths
}

function cliAuthFile() {
  for (const file of cliAuthFiles()) {
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      const candidates = [
        parsed?.opencode?.key,
        parsed?.opencode?.apiKey,
        parsed?.apiKey,
        parsed?.api_key,
        parsed?.token,
        parsed?.access,
      ].filter((value) => typeof value === 'string' && value.trim())
      const key = candidates.find((value) => /^(oc_sk_|sk-)/.test(value.trim()))
        || candidates.find((value) => value.trim().length > 8)
      if (key) return { key: key.trim(), source: `CLI auth: ${file}` }
    } catch {
      /* not logged in / not installed */
    }
  }
  return null
}

/** Raw YAML scan used only when the credentials service is unavailable. */
function keyFromCredentialsFile() {
  try {
    const raw = readFileSync(join(homedir(), '.dsh', '.credentials.yaml'), 'utf8')
    for (const name of KEY_NAMES) {
      const pattern = '(?:^|\\s)' + name + ':\\s*[\'"]?([^\'"\\s]+)'
      const match = new RegExp(pattern).exec(raw)
      if (match) return { key: match[1], source: '~/.dsh/.credentials.yaml' }
    }
  } catch {
    /* no credential store */
  }
  return null
}

function credentialsOf(ctx) {
  const direct = ctx.get?.('credentials') ?? ctx.credentials
  return direct && typeof direct.resolve === 'function' ? direct : null
}

/**
 * Config first, then the DSH credential store (stored value outranks the
 * environment by design), then the OpenCode CLI's own login file.
 */
async function resolveApiKey(ctx, config) {
  if (typeof config.apiKey === 'string' && config.apiKey.trim()) {
    return { key: config.apiKey.trim(), source: 'plugin config' }
  }
  const names = [config.apiKeyEnv || DEFAULTS.apiKeyEnv, ...KEY_NAMES].filter(Boolean)
  const credentials = credentialsOf(ctx)
  if (credentials) {
    for (const credentialName of [...new Set(names)]) {
      try {
        const hit = await credentials.resolve(credentialName)
        if (hit?.value) return { key: hit.value, source: hit.source || `credential ${credentialName}` }
      } catch {
        /* try the next name */
      }
    }
  }
  const fromCli = cliAuthFile()
  if (fromCli) return fromCli
  const fromFile = keyFromCredentialsFile()
  if (fromFile) return fromFile
  return { key: '', source: '' }
}

async function keyStatus(ctx, config) {
  const credentials = credentialsOf(ctx)
  const names = [...new Set([config.apiKeyEnv || DEFAULTS.apiKeyEnv, ...KEY_NAMES].filter(Boolean))]
  const entries = []
  if (credentials && typeof credentials.describe === 'function') {
    for (const credentialName of names) {
      try {
        const info = await credentials.describe(credentialName)
        entries.push({ name: credentialName, configured: info?.configured === true, source: info?.source ?? null, writable: info?.writable === true })
      } catch {
        /* ignore */
      }
    }
  }
  const resolved = await resolveApiKey(ctx, config)
  return {
    ok: true,
    configured: Boolean(resolved.key),
    source: resolved.source || null,
    writable: entries.some((entry) => entry.writable),
    candidates: entries,
    cliAuthFile: cliAuthFile() ? 'OpenCode CLI auth.json' : null,
    envAvailable: names.filter((name) => Boolean(process.env[name])),
    storedName: names[0],
    configKey: typeof config.apiKey === 'string' && config.apiKey.length > 0,
  }
}

async function saveKey(ctx, config, body) {
  const credentials = credentialsOf(ctx)
  if (!credentials || typeof credentials.set !== 'function') {
    return { ok: false, error: 'credentials service unavailable; set the key in the environment or in the plugin config' }
  }
  const storedName = (config.apiKeyEnv || DEFAULTS.apiKeyEnv) || 'OPENCODE_API_KEY'
  if (body.clear === true) {
    await credentials.unset(storedName)
    return { ok: true, cleared: true, ...(await keyStatus(ctx, config)) }
  }
  const value = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
  if (!value) return { ok: false, error: 'apiKey is empty' }
  if (value.length < 8 || /\s/.test(value)) return { ok: false, error: 'apiKey does not look like an OpenConsole API key' }
  await credentials.set(storedName, value)
  return { ok: true, ...(await keyStatus(ctx, config)) }
}

// ---------- HTTP ----------

class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function requestText(base, path, key, timeoutMs, asJson) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(base + path, {
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${key}`,
        accept: asJson ? 'application/json' : 'text/csv',
      },
    })
    if (!response.ok) {
      let code = null
      try {
        const body = await response.json()
        code = body?.error?.code || body?.code || null
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(`${path} → HTTP ${response.status}${code ? ` (${code})` : ''}`, response.status, code)
    }
    return asJson ? await response.json() : await response.text()
  } finally {
    clearTimeout(timer)
  }
}

const fetchJson = (base, path, key, timeoutMs) => requestText(base, path, key, timeoutMs, true)
const fetchCsv = (base, path, key, timeoutMs) => requestText(base, path, key, timeoutMs, false)

// ---------- CSV / numbers / UTC dates ----------

/** Minimal RFC-4180 reader: quoted cells, doubled quotes, CRLF, no dependencies. */
function parseCsv(text) {
  const lines = []
  let row = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        cell += character
      }
    } else if (character === '"') {
      quoted = true
    } else if (character === ',') {
      row.push(cell)
      cell = ''
    } else if (character === '\n') {
      row.push(cell)
      lines.push(row)
      row = []
      cell = ''
    } else if (character !== '\r') {
      cell += character
    }
  }
  if (cell || row.length) {
    row.push(cell)
    lines.push(row)
  }
  if (!lines.length) return []
  const header = lines[0].map((value) => value.trim())
  return lines.slice(1).map((cells) => {
    const record = {}
    header.forEach((key, column) => {
      let value = cells[column] ?? ''
      // Console prefixes spreadsheet-dangerous cells with a leading apostrophe.
      if (value.startsWith("'")) value = value.slice(1)
      record[key] = value
    })
    return record
  })
}

function num(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function round(value, digits = 4) {
  return typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(digits)) : null
}

function utcDay(date) {
  return date.toISOString().slice(0, 10)
}

function utcMonthStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
}

function nextUtcMonthStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1))
}

function nextUtcDayStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1))
}

/** One meter from GET /inference/go/v1/usage (Go rolling/weekly/monthly limits). */
function goWindow(raw) {
  if (!raw) return null
  const percent = num(raw.percent)
  const status = typeof raw.status === 'string' ? raw.status : null
  return {
    percent: Math.min(100, Math.max(0, Math.round(percent))),
    status,
    rateLimited: status === 'rate-limited',
    resetAt: raw.resetsAt || null,
  }
}

function subjectOf(me) {
  const credential = me?.credential || {}
  const member = credential.member || credential.user || null
  const service = credential.service_account || credential.serviceAccount || null
  const kind = credential.kind === 'service_key' || service ? 'service_account' : 'member'
  const subject = member || service
  return {
    kind,
    id: subject?.id || null,
    name: subject?.name || null,
    email: subject?.email || null,
    tags: Array.isArray(subject?.tags) ? subject.tags : null,
  }
}

// ---------- report ----------

function failureText(error) {
  const message = error instanceof Error ? error.message : String(error)
  return message
}

async function buildReport(ctx, config, unusedOverride) {
  const { key, source } = await resolveApiKey(ctx, config)
  if (!key) {
    return {
      ok: false,
      code: 'no-key',
      fetchedAt: new Date().toISOString(),
      error: 'no OpenCode Console API key',
      keySource: null,
    }
  }

  const apiBase = (config.apiBase || DEFAULTS.apiBase).replace(/\/+$/, '')
  const goApiBase = (config.goApiBase || DEFAULTS.goApiBase).replace(/\/+$/, '')
  const timeoutMs = Number(config.timeoutMs) > 0 ? Number(config.timeoutMs) : DEFAULTS.timeoutMs
  const range = ['7d', '30d', '90d'].includes(config.usageRange) ? config.usageRange : DEFAULTS.usageRange
  const now = new Date()

  let me = null
  let authError = null
  try {
    me = await fetchJson(apiBase, ENDPOINTS.me, key, timeoutMs)
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      return {
        ok: false,
        code: 'auth',
        fetchedAt: now.toISOString(),
        error: failureText(error),
        keySource: source,
      }
    }
    authError = failureText(error)
  }

  const [usageResult, goResult] = await Promise.all([
    fetchCsv(apiBase, `${ENDPOINTS.usage}?range=${encodeURIComponent(range)}`, key, timeoutMs).then((text) => ({ text })).catch((error) => ({ error })),
    fetchJson(goApiBase, '/v1/usage', key, timeoutMs).then((json) => ({ json })).catch((error) => ({ error })),
  ])

  const failures = []
  if (authError) failures.push(authError)

  const rows = usageResult.error ? [] : parseCsv(usageResult.text || '')
  const usageError = usageResult.error ? failureText(usageResult.error) : null
  if (usageError) failures.push(usageError)
  const goError = goResult.error ? failureText(goResult.error) : null
  if (goError) failures.push(goError)

  const goRaw = goResult.json && goResult.json.usage
  const goUsage = {
    available: !goError,
    error: goError,
    windows: goError
      ? { rolling: null, weekly: null, monthly: null }
      : {
          rolling: goWindow(goRaw && goRaw.rolling),
          weekly: goWindow(goRaw && goRaw.weekly),
          monthly: goWindow(goRaw && goRaw.monthly),
        },
  }

  const credential = me?.credential || {}
  const workspace = me?.workspace || null
  const subject = subjectOf(me)
  const recentCutoff = utcDay(new Date(now.getTime() - 29 * DAY_MS))

  let count = 0
  let cost = 0
  let tokensIn = 0
  let tokensOut = 0
  let cacheRead = 0
  let cacheWrite = 0
  let activeDays = 0
  const dayMap = new Map()
  const modelMap = new Map()

  for (const row of rows) {
    const day = row.day || ''
    const rowCost = num(row.cost_usd)
    const rowRequests = num(row.requests)
    const inTokens = num(row.input_tokens)
    const outTokens = num(row.output_tokens)
    if (day < recentCutoff) continue

    count += rowRequests
    cost += rowCost
    tokensIn += inTokens
    tokensOut += outTokens
    cacheRead += num(row.cache_read_tokens)
    cacheWrite += num(row.cache_write_5m_tokens) + num(row.cache_write_1h_tokens)

    const dayEntry = dayMap.get(day) || { day, cost: 0, requests: 0 }
    dayEntry.cost += rowCost
    dayEntry.requests += rowRequests
    dayMap.set(day, dayEntry)

    const modelKey = `${row.provider || 'unknown'}|${row.model || 'unknown'}`
    const modelEntry = modelMap.get(modelKey) || {
      provider: row.provider || null,
      model: row.model || 'unknown',
      cost: 0,
      requests: 0,
      tokens: 0,
    }
    modelEntry.cost += rowCost
    modelEntry.requests += rowRequests
    modelEntry.tokens += inTokens + outTokens
    modelMap.set(modelKey, modelEntry)
  }

  activeDays = dayMap.size
  const daily = [...dayMap.values()].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 14).map((entry) => ({
    day: entry.day,
    cost: round(entry.cost, 4),
    requests: Math.round(entry.requests),
  }))
  const models = [...modelMap.values()]
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 5)
    .map((entry) => ({
      provider: entry.provider,
      model: entry.model,
      cost: round(entry.cost, 4),
      requests: Math.round(entry.requests),
      tokens: Math.round(entry.tokens),
    }))

  return {
    ok: true,
    fetchedAt: now.toISOString(),
    keySource: source,
    workspace: workspace ? { id: workspace.id || null, name: workspace.name || null } : null,
    credential: {
      kind: credential.kind || null,
      role: me?.effective_role || null,
      permissions: me?.permissions ?? null,
      keyPrefix: credential.key_prefix || null,
      scopes: Array.isArray(me?.scopes) ? me.scopes : [],
      subjectId: subject.id,
      name: subject.name,
      email: subject.email,
    },
    account: {
      name: subject.name || null,
      userName: subject.email || null,
      email: subject.email || null,
    },
    goUsage,
    summary: usageResult.error
      ? null
      : {
          count: Math.round(count),
          cost: round(cost, 4),
          tokensIn: Math.round(tokensIn),
          tokensOut: Math.round(tokensOut),
          tokens: Math.round(tokensIn + tokensOut),
          cacheReadTokens: Math.round(cacheRead),
          cacheWriteTokens: Math.round(cacheWrite),
          days: activeDays,
          range,
        },
    models,
    daily,
    failures,
  }
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

async function readJsonBody(request, limit = 8192) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > limit) throw new Error('request body too large')
    chunks.push(buffer)
  }
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function apply(ctx, rawConfig) {
  const config = { ...DEFAULTS, ...(rawConfig || {}) }
  const cacheMs = Number(config.cacheMs) > 0 ? Number(config.cacheMs) : DEFAULTS.cacheMs
  let cache = { at: 0, report: null }
  let inflight = null

  const invalidate = () => {
    cache = { at: 0, report: null }
  }

  const loadReport = async (force) => {
    const now = Date.now()
    if (!force && cache.report && now - cache.at < cacheMs) return cache.report
    if (inflight) return inflight
    inflight = buildReport(ctx, config)
      .then((report) => {
        if (report.ok) cache = { at: Date.now(), report }
        return report
      })
      .finally(() => {
        inflight = null
      })
    return inflight
  }

  const gateOf = () => {
    const connection = ctx.get('connection')
    return typeof connection?.requestRejection === 'function' ? connection.requestRejection.bind(connection) : null
  }

  const isLoopbackHost = (host) => {
    if (typeof host !== 'string' || !host) return true
    const name = host.toLowerCase().startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]
    return name === '127.0.0.1' || name === 'localhost' || name === '[::1]'
  }

  const admit = (request, response) => {
    // Resolved per request: the connection service may mount after this plugin.
    const gate = gateOf()
    if (gate) {
      let status
      try {
        status = gate(request)
      } catch {
        status = 403
      }
      if (status !== undefined && status !== null) {
        sendJson(response, status, { ok: false, code: 'unadmitted', error: 'request rejected by the host' })
        return false
      }
      return true
    }
    const host = request.headers?.host
    if (!isLoopbackHost(host) || request.headers?.['sec-fetch-site'] === 'cross-site') {
      sendJson(response, 403, { ok: false, code: 'unadmitted', error: 'request rejected: not a loopback request' })
      return false
    }
    return true
  }

  const disposers = [
    ctx.webServer.register({
      kind: 'exact',
      path: REPORT_ROUTE,
      handler: (request, response) => {
        if (!admit(request, response)) return
        if ((request.method || 'GET').toUpperCase() !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        const url = new URL(request.url || REPORT_ROUTE, 'http://localhost')
        const force = url.searchParams.get('refresh') === '1'
        loadReport(force)
          .then((report) => sendJson(response, 200, report))
          .catch((error) => sendJson(response, 502, { ok: false, code: 'fetch', error: failureText(error) }))
      },
    }),
    ctx.webServer.register({
      kind: 'exact',
      path: KEY_ROUTE,
      handler: async (request, response) => {
        if (!admit(request, response)) return
        const method = (request.method || 'GET').toUpperCase()
        try {
          if (method === 'GET') {
            sendJson(response, 200, await keyStatus(ctx, config))
            return
          }
          if (method === 'POST') {
            const body = await readJsonBody(request)
            const result = await saveKey(ctx, config, body)
            invalidate()
            sendJson(response, result.ok ? 200 : 400, result)
            return
          }
          response.writeHead(405, { allow: 'GET, POST' })
          response.end()
        } catch (error) {
          sendJson(response, 400, { ok: false, error: failureText(error) })
        }
      },
    }),
  ]

  ctx.effect(() => () => {
    for (const dispose of disposers) dispose()
  })
}
