<p align="center">
  <img src="assets/banner.png" alt="OpenCode usage panel for DeepSeek Harness" width="100%" />
</p>

<h1 align="center">OpenCode usage panel</h1>

<p align="center">
  See your OpenCode Go 5-hour / weekly / monthly usage, recent usage and per-model spend without leaving DeepSeek Harness.
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <b>English</b>
</p>

<p align="center">
  <a href="https://github.com/xkxkiscoder/dsh-opencode-quota/actions/workflows/ci.yml"><img alt="ci" src="https://github.com/xkxkiscoder/dsh-opencode-quota/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="dsh 0.2–0.4" src="https://img.shields.io/badge/dsh-0.2%E2%80%930.4-0ea97a" />
  <a href="https://github.com/xkxkiscoder/dsh-opencode-quota"><img alt="stars" src="https://img.shields.io/github/stars/xkxkiscoder/dsh-opencode-quota?style=social" /></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-blue" /></a>
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="powered by dsh" src="https://img.shields.io/badge/powered_by_dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white" /></a>
</p>

---

> **About this fork**: This project is forked from [miko-cn/dsh-commandcode-quota](https://github.com/miko-cn/dsh-commandcode-quota) (the original "Command Code usage panel" by Miko), and keeps the MIT license. This fork replaces the Command Code `/alpha/*` data source with OpenCode Console and OpenCode Go: it shows 5-hour / weekly / monthly usage, last-30-day usage and per-model spend, drops the original plan tiers, Command Code windows and monthly budget card, and renames the package to `dsh-opencode-quota`. Both plugins use different routes and Settings section ids, so they can coexist in one DSH profile. Thanks to the original author.

## What is it

If you use OpenCode Go, you probably open the Console a few times a day to check "how much of the 5-hour / weekly / monthly allowance is left, what did I spend recently, which model is the most expensive".

This plugin moves that into DeepSeek Harness, and also folds in **Command Code** usage (same plugin, same capsule, switch any time):

- **one Settings page with three tabs**: **Usage** (source picker, 5-hour / weekly / monthly usage, recent usage, per-model spend top 5, Command Code plan tier), **Interface** (show/hide, capsule style, rail window toggles, mini capsule, refresh interval), **Query** (both sources' API keys);
- **two data sources**: OpenCode and Command Code. **Click the logo on the capsule** to switch source, or **click the dots at the bottom of the panel** (the console link is on the right); the preference is saved in the browser;
- **two capsule styles** (switch in **Settings → Interface**, takes effect immediately): the default **desktop floating** capsule is draggable, shows three progress bars for 5-hour / weekly / monthly usage with reset countdowns, and can switch to a compact (mini) mode; the **right-side docked** rail is a slim vertical capsule pinned inside the window's right edge that rests as a narrow strip showing only the three vertical usage columns, melting open on hover — it shows the three windows by default, each item is used %, a vertical progress column, and a window tag (5H / W / M), with the three columns stacked top to bottom rather than side by side, and per-window toggles in Settings (at least one stays on);
- click the capsule for the full panel (the docked rail opens it to the left, melting in with the same droplet animation); no second login, no tab switching.

## What it looks like

<p align="center">
  <img src="assets/preview-popover.png" alt="Popover and floating capsule" width="45%" />
  &nbsp;
  <img src="assets/preview-settings.png" alt="Settings page" width="50%" />
</p>

<p align="center"><sub>Desktop floating capsule: left, the panel · right, Settings → OpenCode</sub></p>

<p align="center">
  <img src="assets/preview-rail.png" alt="Right-side docked capsule (collapsed strip)" width="39%" />
  &nbsp;
  <img src="assets/preview-rail-expanded.png" alt="Right-side docked capsule (expanded on hover)" width="39%" />
</p>

<p align="center"><sub>Right-side docked capsule: collapsed by default into a narrow strip hugging the right edge with only the three vertical usage columns visible (left); on hover it melts open into the full capsule with percentages and tags (right)</sub></p>

<p align="center">
  <img src="assets/preview-rail-popover.png" alt="Panel opened from the docked capsule" width="56%" />
</p>

<p align="center"><sub>Clicking the docked capsule opens the full panel to its left, and the panel itself melts in with the same droplet animation</sub></p>

## Get started in a minute

### 1. Install

Compatible with DSH `0.2.0` through `0.4.x` (`engines.dsh` is `>=0.2.0 <0.5.0-0`), including `0.4.0-alpha.1`.

This plugin is **not published on npm by this repository** — install it from the GitHub source or a GitHub Release:

1. Copy the repository URL: `https://github.com/xkxkiscoder/dsh-opencode-quota`
2. Open DSH → **Plugins → Add plugin**, paste that URL and install. DSH pulls the source from GitHub into the current profile.
3. Alternatively, download the packaged `dsh-opencode-quota.tgz` from [GitHub Releases](https://github.com/xkxkiscoder/dsh-opencode-quota/releases/latest) and install it.

**Do not install by package name from npm**: the `dsh-opencode-quota` package on npm belongs to another author and is not published by this repository. Do not use Discover either: the `market/index.json` in this repo depends on npm publish timestamps, which this fork cannot publish under that package name, so that index is not usable.

### 2. Add an API key (permissions matter)

- **Settings → Query → API key · OpenCode**, or open the floating capsule and paste it right there (the capsule shows the field when no key is configured);
- or set the `OPENCODE_API_KEY` environment variable (aliases: `OPENCODE_API_TOKEN`, `OC_API_KEY`, `OPENCODE_GO_API_KEY`, `OPENCODEGO_API_KEY`, `OPENCODE_CONSOLE_TOKEN`).

**Key permissions are the usual pitfall.** OpenCode's usage export requires `usage:read`, and Go usage needs an active Go subscription. A regular member key gets **403** from the export and can only call `/api/v2/me`. Use either:

- an **Owner / Admin personal key**, or
- a **service-account key**;

and tick **Usage: Read** when creating it (`Read only` and `Full access` both include this scope).

Keys saved from Settings go only into the DSH credential store and are never sent to the browser. You can also put a key directly in the plugin config's `apiKey` (not recommended, since it ends up in a config file).

### 3. Reload the page

An "OpenCode" tab appears in Settings, and a usage capsule shows up. By default it's the desktop floating capsule at the bottom right — drag it wherever you like. You can also switch to the right-side docked rail in **Settings → Interface**.

### 4. Optional: configure Command Code

In **Settings → Query → API key · Command Code**, paste and save a Command Code API key (or use the `COMMAND_CODE_API_KEY` environment variable / aliases `COMMANDCODE_API_KEY`, `COMMAND_API_KEY`, or `~/.commandcode/auth.json`, `~/.dsh/.credentials.yaml`). Then click the logo on the capsule or the dots at the bottom of the panel to switch to Command Code. Both sources cache and refresh independently.

## What the numbers mean

### 5-hour / weekly / monthly usage

The three windows come from OpenCode Go's `GET https://opencode.ai/inference/go/v1/usage`, called with the same Go key (a personal key or a service-account key works). It returns three meters:

| Meter | Meaning | Reset |
| --- | --- | --- |
| `rolling` | rolling 5-hour window, 20% of the monthly allowance | five hours after first use; before it starts, five hours from now |
| `weekly` | weekly window, 50% of the monthly allowance | Monday 00:00 UTC |
| `monthly` | monthly allowance | your billing cycle, shown as `resetsAt` |

The panel and capsule show each meter's `percent` (the used percentage sits below its progress bar; in the expanded panel and the Settings usage card each meter shows the percentage only once) and a countdown to `resetsAt`; `status: rate-limited` is marked red as "rate-limited". This endpoint needs an active Go subscription; without one it returns 403 / EntitlementError and the panel says the windows are unreadable instead of showing 0%.

### Recent usage

Usage comes from the `GET /api/v2/usage/export` CSV, summarized over the last 30 days:

| Number | Meaning |
| --- | --- |
| Requests | sum of `requests` |
| Spend | sum of `cost_usd` (`cost_micro_cents` is kept for reconciliation) |
| Tokens | `input_tokens` / `output_tokens` / cache read and write tokens |
| Active days | distinct `day` values with requests |

`usageRange` controls whether the API returns `7d` / `30d` / `90d` of raw data; the panel summarizes the latest 30 days available (default `90d`, so a whole UTC month is always covered).

### Account

`GET /api/v2/me` works with any valid key. The panel uses it for the account name (`account`) and the key prefix (`credential.key_prefix`); the workspace, role and scope list are no longer shown in Settings (the report still carries those fields).

### Command Code source

The Command Code fetching logic is ported from [miko-cn/dsh-commandcode-quota](https://github.com/miko-cn/dsh-commandcode-quota) (MIT) and keeps the same report shape:

- **Usage windows**: **5-hour** and **weekly** plus a third **monthly** bar that shows the credits used percentage (resets at the end of each billing period, with time tick and reset countdown); a plan without 5-hour / weekly windows shows a note;
- **Billing period**: requests, success rate, cost, tokens;
- **Plan**: auto-detected tier, overridable in **Settings → Usage → Plan** (shown while Command Code is the active source; `individual-go` / `goat` / `pro` / `max` / `ultra` / `teams-pro` / `provider`, …);
- the capsule and the rail draw three bars (5H / W / M); the threshold tint considers credits and both windows.

### The capsule

You can switch the capsule style in **Settings → Interface** (takes effect immediately; the preference is saved locally in the browser and kept with the browser/DSH profile):

- **Desktop floating** (default): draggable, position remembered; three progress bars for 5-hour / weekly / monthly usage; supports a compact (mini) mode.
- **Right-side docked**: a slim vertical rail pinned inside the window's right edge, vertically centered, and it does not scroll with the page. **Collapsed by default** into a narrow strip flush with the right border that shows only the three vertical usage columns; moving the pointer over it (or keyboard focus) melts it open into the full capsule with percentages and window tags (5H / W / M), and it collapses again on mouse leave; it stays open while the panel is open. Its usage bars are always vertical columns — each item reads used %, a bottom-up vertical progress column, then the window tag, and the three columns are stacked top to bottom, never side by side (there is no horizontal variant). It shows the 5-hour / weekly / monthly windows by default; each can be toggled on or off in Settings (at least one stays on). Not draggable, no mini mode.

Both styles share:

- the same **Show** toggle (hides whichever capsule style is active);
- the same active source (`ocq.source`): click the logo on the capsule or the dots at the bottom of the panel to switch; both sources share the same interface settings and refresh interval;
- automatic loading on startup (skeleton bars first, never silently empty) and refresh when you switch back to DSH;
- the background refresh interval (default 5 minutes, configurable 1–10 minutes in Settings) and the same data source;
- click to open the full panel (the docked rail opens it to the left, and the panel melts in with the same droplet animation), Escape or click the mask to close; the panel is a fixed size and switches sources in place with the content sliding in from the right;
- amber at 70% and red at 90% based on any visible window's usage.

## FAQ

**Do I need another account?**
No — your existing OpenCode Console account is enough, but the key must belong to an Owner / Admin or a service account with `Usage: Read`.

**Is my API key uploaded anywhere?**
No. The key is only used by the DSH host process; the browser only receives the shaped numbers.

**Why do I see 403 / no usage?**
A regular member key can only call `/api/v2/me`; `/api/v2/usage/export` returns 403 for members. Switch to an Owner / Admin personal key or a service-account key, created with Usage: Read (`Read only` / `Full access` both qualify).

**When do the three windows reset?**
The rolling 5-hour window starts at first use; the weekly window resets Monday 00:00 UTC; the monthly one follows your billing cycle. The countdowns use the API's `resetsAt` directly.

**The numbers differ from the Console website.**
The panel summarizes the CSV export and the website can lag a few minutes; hit refresh or reopen the panel to force the latest values.

**The capsule disappeared.**
Open **Settings → Interface** and turn "Show the floating widget" back on. This toggle applies to both the desktop floating capsule and the right-side docked rail.

**Where did the settings go?**
Settings now has three tabs: "Usage" (the numbers, source picker and Command Code plan), "Interface" (capsule style, rail windows, mini mode, refresh interval) and "Query" (both API keys). The source picker lives only on Usage and takes effect immediately.

**I see `Failed to load plugins` on startup.**
A 1.0.2 issue (an undeclared client service); fixed in 1.0.4 — upgrade to the latest version.

**Does it hammer the API?**
Opening the panel or the Settings page shows the data already on hand and refreshes in the background (without bypassing the Host cache); after that it refreshes every minute while open, and every 5 minutes by default in the background capsule (1–10 minutes, configurable in Settings); nothing runs while the page is hidden. Each refresh calls at most 3 OpenCode endpoints: `/api/v2/me`, `/api/v2/usage/export`, `/inference/go/v1/usage`.

Once the Host cache (`cacheMs` / `commandCodeCacheMs`, 45 s by default) has expired, a plain GET returns the previous report immediately with `stale: true` and revalidates in the background; the client keeps showing the old numbers and fetches again a few seconds later to pick up the fresh report. Only the very first load (no report yet) shows a loading state; clicking Refresh or passing `?refresh=1` waits for the upstream result.

**Is there a Chinese UI?**
Yes. UI text follows the DSH language setting (Chinese and English are bundled), and this README has a [Chinese version](README.md).

## Configuration

The capsule UI style (desktop floating / right-side docked), which windows the docked rail shows, the active source (`ocq.source`) and the Command Code plan override (`ocq.cc.plan`) are local browser preferences — switch them in **Settings → Interface / Usage**. There is no profile config for them.

The settings below are profile-level; you usually do not need to change them. To tune them, add to the profile's `cordis.patch.yml`:

```yaml
- id: opencode-quota
  name: 'dsh-opencode-quota'
  config:
    apiKey: ''                 # empty = auto-detect; prefer the Settings page
    apiKeyEnv: OPENCODE_API_KEY
    apiBase: https://opencode.ai/console
    goApiBase: https://opencode.ai/inference/go
    cacheMs: 45000             # cache TTL; once expired the old report is returned while revalidating
    timeoutMs: 15000
    usageRange: '90d'          # export range: 7d / 30d / 90d
    # Command Code (second data source)
    commandCodeApiKey: ''      # empty = auto-detect; prefer the Settings page
    commandCodeApiKeyEnv: COMMAND_CODE_API_KEY
    commandCodeApiBase: https://api.commandcode.ai
    commandCodePlanOverride: '' # empty = auto-detect the plan
    commandCodeCacheMs: 45000
    commandCodeTimeoutMs: 12000
```

<details>
<summary>API key lookup order</summary>

1. The key saved from the Settings page (DSH credential store, `OPENCODE_API_KEY`)
2. Environment variable `OPENCODE_API_KEY` (renameable via `apiKeyEnv`)
3. Alias variables `OPENCODE_API_TOKEN`, `OC_API_KEY`, `OPENCODE_GO_API_KEY`, `OPENCODEGO_API_KEY`, `OPENCODE_CONSOLE_TOKEN`
4. OpenCode CLI `auth.json` (`~/.local/share/opencode/`, `~/.config/opencode/`, `~/.opencode/`; on Windows also `%APPDATA%\opencode\`)
5. `~/.dsh/.credentials.yaml`

</details>

<details>
<summary>Command Code API key lookup order</summary>

1. Plugin config `commandCodeApiKey`
2. DSH credential store: `COMMAND_CODE_API_KEY` (renameable via `commandCodeApiKeyEnv`), `COMMANDCODE_API_KEY`, `COMMAND_API_KEY`
3. Command Code CLI login files `~/.commandcode/auth.json`, `~/.commandcode/credentials.json`
4. `~/.dsh/.credentials.yaml`

</details>

## How it works

```mermaid
flowchart LR
  subgraph Browser[DSH Web UI]
    S[Settings · OpenCode]
    C[Floating capsule + panel]
  end
  subgraph Host[DSH Host]
    R[HOST routes<br/>/dsh-opencode/api/*]
    K[(DSH credential store)]
  end
  OC[opencode.ai<br/>/console/api/v2/me · usage/export<br/>/inference/go/v1/usage]

  S -->|read / save key| R
  C -->|read report| R
  R -->|Bearer key| OC
  K --> R
```

The host process calls OpenCode Console's endpoints with the API key, shapes one report and serves it on same-origin routes; the page only reads that report. Both routes go through DSH's request gate, and the key never reaches the browser.

| Route | Purpose |
| --- | --- |
| `GET /dsh-opencode/api/report` | workspace / role, three usage windows, recent usage, per-model spend (`?refresh=1` bypasses cache) |
| `GET /dsh-opencode/api/key` | whether a key is configured, its source, whether it is writable (never the value) |
| `POST /dsh-opencode/api/key` | save / clear the key (into the DSH credential store) |
| `GET /dsh-opencode/api/commandcode/report` | Command Code report: credits, 5-hour / weekly windows, billing period, plan (`?refresh=1` bypasses cache, `?plan=<id>` overrides the tier) |
| `GET /dsh-opencode/api/commandcode/key` | whether the Command Code key is configured, its source, whether it is writable (never the value) |
| `POST /dsh-opencode/api/commandcode/key` | save / clear the Command Code key (into the DSH credential store) |

The three OpenCode endpoints used:

| Endpoint | Returns | Access |
| --- | --- | --- |
| `GET /api/v2/me` | `workspace`, `credential`, `effective_role`, `permissions`, `scopes`, `key_prefix` | any valid key |
| `GET /api/v2/usage/export?range=7d\|30d\|90d[&user_id=]` | CSV: `day,user_type,user_id,user_name,provider,model,requests,input_tokens,output_tokens,cache_read_tokens,cache_write_5m_tokens,cache_write_1h_tokens,cost_micro_cents,cost_usd` | `usage:read`; 403 for member keys |
| `GET /inference/go/v1/usage` | `usage.rolling` / `weekly` / `monthly`: `status`, `percent`, `resetsAt` | a valid Go subscription key |

## Development

Plain JavaScript, no build step:

```pwsh
node --check index.js
node --check client.js
node test/test-client.mjs          # stubbed browser: slot registration, settings, capsule, popover
node test/test-host-mock.mjs       # mocked endpoints: report fields (no network)
node test/test-host-commandcode.mjs # mocked Command Code endpoints: report fields, plan override, key routes (no network)
node test/test-host.mjs <api-key>  # real API: report + key status
node scripts/check-locales.mjs     # zh/en string parity
```

README artwork is rendered by `scripts/make-assets.mjs` (needs sharp):

```pwsh
$env:SHARP_PATH='<path-to-node_modules>/sharp'; node scripts/make-assets.mjs
```

## Changelog

Release notes for each version live in [CHANGELOG.md](CHANGELOG.md); the GitHub Release page also carries them.

## Publishing

This fork publishes no npm package; users install it from the GitHub source URL:

- **CI**: syntax, manifest, client smoke test and `npm pack --dry-run` on every push / PR
- **Release**: pushing a `v*` tag packs the plugin and creates a GitHub Release with a version-free `dsh-opencode-quota.tgz`
- **Marketplace**: submission draft in [`marketplace/awesome-dsh-plugin.yml`](marketplace/awesome-dsh-plugin.yml); `market/index.json` depends on npm publish timestamps and is not usable for this fork

## Known limitations

- Usage is a per-day / per-model CSV summary; there is no per-request detail.
- Member keys get 403 on usage export; the panel then only shows `/api/v2/me` account information and the Go usage windows.
- These OpenCode Console endpoints have no public stability promise; missing fields degrade instead of breaking the panel.
- OpenCode is a third-party service; this plugin is an unofficial dashboard for it.

## License

[MIT](LICENSE)
