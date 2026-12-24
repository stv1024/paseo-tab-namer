<p align="center">
  <img src="docs/images/banner.png" alt="Tab Namer for Paseo. Name the workspace Offline maps or the focused Agent Cache map tiles." width="100%" />
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a> · Paseo 0.16.0+ · <a href="CHANGELOG.md">Changelog</a>
</p>

**Tab Namer** changes one display name at a time in [Paseo](https://github.com/getpaseo/paseo). Name the whole workspace after a project, like **Offline maps**, or give the focused Agent a specific task title, like **Cache map tiles**. Your folder and Git branch stay the same.

> **Temporary Agents are on by default.** With a provider and model selected, a rename button sends selected conversation text to the provider and applies the generated title without another confirmation. The temporary Agent may follow instructions in that text and run tools. Its archived history may retain the input.
>
> **To work without a model**, select **仅手动改名** (Manual only) in settings and click **保存设置** (Save settings). Previews and manual edits still work. Jobs already submitted can continue.

## Installation

```sh
paseo plugin install npm:paseo-tab-namer
```

Update with `paseo plugin update tab-namer`. The focused Agent action requires a client that reports focus and a host with the Paseo CLI.

**Published 0.5.1** has Chinese controls and a Simplified Chinese naming prompt. The instructions below use the labels from that release. **Unreleased** changes place Workspace first on the left and require a single JSON object whose decoded `title` is treated as literal single-line text.

## Usage

Open ✨ **Tab Namer** in the workspace header. Choose which name to change.

| Target | Example title | Conversation source |
| --- | --- | --- |
| **Workspace** | Offline maps | Most recently updated Tab, all Tabs or one selected Tab |
| **当前 Agent** (Focused Agent) | Cache map tiles | Only the focused Agent’s conversation |

- **Edit manually** by changing **Workspace 名称** or **当前 Agent 名称**. Use one line of up to 120 characters. Click **应用** (Apply) or press Enter.
- **Preview** under **更多** (More) with **预览 Workspace** or **预览 Agent**. This shows the input without sending it to a model or changing a name.
- **Generate and apply** with **重命名 Workspace** or **重命名 Agent**. Choose a provider and model in settings first.

Previews use only unarchived Tabs in this workspace, excluding legacy naming helpers. The latest Tab may differ from the focused one. Previews require a user message and never change names. If focus cannot be verified, the Agent entry asks you to focus a valid Agent.

**Command Center** rename commands always target the workspace. `Tab Namer：根据当前 Tab` preselects the current conversation as the source. Use `Tab Namer：选择 workspace 重命名` to search workspaces, `Tab Namer：重命名当前 workspace` for the current workspace or `Tab Namer 设置` for preferences.

### Saving and conflicts

- You can close the popover or switch Tabs or workspaces after submitting. Only the original target can change. Keep the client running and reopen the same target to see progress or the outcome. Reloading the app or plugin can interrupt the job.
- Both manual and automatic **focused Agent** saves require the host's Paseo CLI. `PASEO_CLI` must contain its absolute path. Tab Namer verifies the host with `status --json`, checks the Agent, workspace and original title with `ls -g --background --json`, then uses `paseo agent update <agent-id> --name <title>` and reads the title back. A missing CLI or failed check never redirects the write to the workspace.
- If another window renamed the target or a write could not be confirmed, choose **刷新状态** (Refresh) and check the actual title before retrying.

## Security boundary

On Paseo 0.22.1 the plugin creates a regular background Agent with no preapproved tools and asks the daemon to deny permission requests. OMP must advertise and use `ask` mode. The plugin rejects providers that only advertise high-privilege modes. The provider may still run built-in, MCP or host tools without asking. Prompts and response checks cannot prevent or undo those actions. Manual edits and previews create no helper.

Where both host and provider advertise the [proposed tool-free Agent contract](https://github.com/getpaseo/paseo/pull/10394), the plugin requests that policy and stops if verification fails. This path has only been tested with synthetic fixtures.

Clicking an enabled generation button sends selected text to the configured provider. The fixed system instructions are separate. The user turn wraps escaped JSON data in task reminders. The plugin asks for one JSON object with a single `title` field and attempts to archive the helper after generation. Its history may retain the input.

- **With a project**, the server handles up to three preview or naming jobs concurrently, one per workspace.
- **Without a project**, the app reads conversations, previews input, requests titles and saves workspace names. Each app instance permits three concurrent jobs, one per workspace. Clients share no lock.
- Agent saves use the host CLI in both cases.

## Settings

| Setting                   | Default                         | Notes                                                   |
| ------------------------- | ------------------------------- | ------------------------------------------------------- |
| Temporary Agent | On | Select Manual only to disable generation. Submitted jobs continue. |
| Provider & model          | _not set_                       | Listed from the providers enabled on this Paseo host     |
| Thinking level            | Model default                   | Provided by the selected model         |
| Max input budget          | 128,000                         | Range 2,048–256,000; conservative upper bound            |
| Workspace source          | Most recent Tab                 | Or all Tabs                                              |
| Content                   | User + assistant text           | Or user text only                                        |
| Max name length           | 48 characters                   | 8–120                                                    |
| Request timeout           | 180 s                           | 15–600                                                   |
| Naming prompt             | Built-in Chinese prompt         | Shared by all workspaces; can be reset to the default    |

<details>
<summary><b>About the input budget</b></summary>

Tokenizers differ between models, so the budget counts **UTF-8 bytes + 256** for the system prompt and the selected messages. This is usually well above the real token count: 128,000 typically holds a few tens of thousands of real tokens.

Short Tabs are included in full. When the total goes over budget, each Tab keeps roughly its first 25% and its most recent 75%, and the budget is split fairly across Tabs (short Tabs give back what they don't use). Very long Tabs are read page by page, with a page limit. Up to 100 Tabs per run. The preview always says whether anything was cut.

</details>

### Naming preferences in other languages

In 0.5.1, paste one example into **命名偏好（语言、风格及选题）** and save. This host-wide preference guides generation for both targets. It leaves the interface language unchanged.

<details>
<summary>Ten suggested templates</summary>

| Locale | Naming preference |
| --- | --- |
| `en` | Write a short English title for the latest agreed goal. Keep key product names. |
| `zh-Hans` | 用简体中文概括最近确认的目标，标题简短，保留关键产品名。 |
| `zh-Hant` | 用繁體中文簡述最近確認的目標，標題要簡短，保留重要的產品名稱。 |
| `ja` | 直近で合意した目標を短い日本語のタイトルにまとめ、重要な製品名を残してください。 |
| `ko` | 최근에 합의한 목표를 짧은 한국어 제목으로 요약하고 주요 제품명은 유지하세요. |
| `de` | Fasse das zuletzt vereinbarte Ziel in einem kurzen deutschen Titel zusammen. Behalte wichtige Produktnamen bei. |
| `fr` | Résume le dernier objectif convenu dans un titre court en français. Conserve les noms de produits importants. |
| `es` | Resume el último objetivo acordado en un título breve en español. Conserva los nombres de los productos clave. |
| `pt-BR` | Resuma o último objetivo acordado em um título curto em português do Brasil. Mantenha os nomes dos produtos principais. |
| `ru` | Сформулируй последнюю согласованную цель в виде короткого заголовка на русском языке. Сохрани названия ключевых продуктов. |

</details>

**Planned, unreleased** — select the interface language and default template from the Paseo client language, falling back to English when a translation is missing. Registry descriptions are separate from the plugin interface.

## Privacy

- Workspace previews include the project label, workspace name, selected conversation titles and text. Tool logs, reasoning and raw images are excluded.

- The plugin stores no credentials. Settings live in Paseo host settings.
- The server expires job results about ten minutes after the job starts.

## Limitations

- Paseo doesn't let plugins add items to the native workspace context menu or rename dialog, so Tab Namer adds a header button and command-center entries instead. It does not use the sidebar, so it takes no space in the mobile workspace list.
- Names can only be based on history Paseo still has. Anything the host already discarded can't be recovered.
- Paseo has no atomic compare-and-set for names, so a change made in the instant between the check and the write can still be overwritten.

## Development

```sh
npm ci
npm run typecheck
npm test                      # node:test suite under server/

npm run test:smoke            # synthetic fixtures only, no daemon or model

paseo plugin install .        # install from a local checkout
paseo plugin reload tab-namer # after changes
```

When Paseo installs a plugin from Git, it bundles the source with esbuild and **does not run `npm install`**. Runtime code may only import what Paseo provides: `@getpaseo/plugin`, `react`, `react-native`, `zod` and Node built-ins. Everything in `devDependencies` is for type-checking, tests and scripts only.

```
index.client.tsx   UI entry: header button, screens, command center
index.server.ts    RPC handlers and background jobs
client/            rename popover/screen, settings screen, shared UI
server/            CLI title writes and isolation tests
shared/            RPC contracts, settings, Tab reading, budgeting and naming
docs/media-src/    SVG and HTML artwork (node docs/media-src/render.mjs)
```

Set `CHROME` to a local Chrome Headless Shell executable and run `node docs/media-src/render.mjs` to rebuild the icon, README banner and registry artwork. The names in the artwork are examples. See `docs/media-src/README.md` in the repository for the screenshot checklist.

### Release

Releases go to npm as `paseo-tab-namer` through
`.github/workflows/release.yml`, with npm Trusted
Publishing (no npm token). Bump `version` in `package.json`, add a `CHANGELOG.md`
section, then commit, tag and push:

```sh
npm run typecheck && npm test && npm run pack:npm   # check the packed file list
git push origin main
git tag -a v0.1.0 -m "Tab Namer 0.1.0" && git push origin v0.1.0
```

The tag push publishes the tarball. Then create the GitHub release from the tag.
The official registry opens a bump PR for each new npm version.

## Contributing

Issues and pull requests are welcome. Before opening a PR, run `npm run typecheck` and `npm test`. Run `npm run test:smoke` for changes to the security boundary.

Built by Stephen Zhou · [Follow on X](https://x.com/stv1024) · [More Paseo plugins](https://paseo.sh/plugins/stv1024)

## License

[MIT](LICENSE) © Stephen Zhou
