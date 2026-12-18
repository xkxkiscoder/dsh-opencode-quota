// Builds market/index.json, the format-1 plugin market index this repository
// serves for DSH's Plugins → Discover → index sources.
//
// Run: node scripts/build-index.mjs
// It reads the root package.json, asks the npm registry for the publish time of
// the current version, and writes market/index.json plus market/icon.png.

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const PLUGIN = {
  title: { en: 'OpenCode usage panel', zh: 'OpenCode 用量面板' },
  description: {
    en: 'OpenCode Go 5-hour / weekly / monthly usage, last-30-day usage and per-model spend in a Settings tab plus a draggable floating capsule, with an in-app API key editor. Requires an Owner/Admin or service-account key with Usage: Read and an active Go subscription.',
    zh: '在 DSH 里查看 OpenCode Go 的五小时 / 每周 / 每月用量、近 30 天用量与按模型花费，含设置页签、可拖动的浮窗胶囊与内置 API key 管理。需要 Owner/Admin 或服务账号密钥，勾选 Usage: Read，并有有效的 Go 订阅。',
  },
  category: 'usage',
  keywords: ['opencode', 'console', 'go', 'usage', 'quota', 'settings', 'floating'],
  author: 'xkxkiscoder',
  icon: 'icon.webp',
}

const CATEGORY = { title: { en: 'Usage & Billing', zh: '用量与计费' } }

function registryUrl(name) {
  return `https://registry.npmjs.org/${name.replace('/', '%2F')}`
}

async function publishTime(name, version) {
  const response = await fetch(registryUrl(name))
  if (!response.ok) throw new Error(`registry ${response.status} for ${name}`)
  const body = await response.json()
  const stamp = body?.time?.[version]
  if (!stamp) throw new Error(`version ${version} of ${name} is not published yet`)
  return Math.floor(Date.parse(stamp) / 1000)
}

const index = {
  format: 1,
  title: {
    en: 'OpenCode tools for DeepSeek Harness',
    zh: 'DeepSeek Harness 的 OpenCode 工具',
  },
  description: {
    en: 'Plugins by xkxkiscoder for DeepSeek Harness. Add this file as an index source under Plugins → Discover.',
    zh: 'xkxkiscoder 开发的 DeepSeek Harness 插件。把本文件添加为 Plugins → Discover 里的索引源即可浏览与安装。',
  },
  metadata: {
    categories: { [PLUGIN.category]: CATEGORY },
    labels: {},
    sortKeys: {},
  },
  plugins: [
    {
      name: pkg.name,
      title: PLUGIN.title,
      description: PLUGIN.description,
      icon: PLUGIN.icon,
      author: PLUGIN.author,
      homepage: pkg.homepage,
      repository: { url: pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '') },
      metadata: {
        category: PLUGIN.category,
        keywords: PLUGIN.keywords,
        labels: [],
        sortKeys: {},
      },
      versions: [
        {
          version: pkg.version,
          publishTimestamp: await publishTime(pkg.name, pkg.version),
          source: { type: 'npm' },
          engines: { dsh: pkg.engines.dsh },
        },
      ],
    },
  ],
}

mkdirSync(join(root, 'market'), { recursive: true })
writeFileSync(join(root, 'market', 'index.json'), `${JSON.stringify(index, null, 2)}\n`, 'utf8')
copyFileSync(join(root, PLUGIN.icon), join(root, 'market', PLUGIN.icon))

console.log(`market/index.json: ${pkg.name}@${pkg.version}, ${index.plugins[0].versions[0].publishTimestamp}`)
