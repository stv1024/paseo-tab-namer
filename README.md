<p align="center">
  <img src="docs/images/banner.png" alt="Tab Namer — automatic naming and manual editing" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/stv1024/paseo-tab-namer/releases"><img alt="Version" src="https://img.shields.io/npm/v/paseo-tab-namer?style=flat-square" /></a>
  <img alt="Paseo" src="https://img.shields.io/badge/paseo-%E2%89%A5%200.16.0-7ccba0?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-node%3Atest-555?style=flat-square" />
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" /></a>
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

---

**Tab Namer** lets you generate or manually edit the name of a workspace or the focused Agent in [Paseo](https://github.com/getpaseo/paseo) and preview selected conversations. It leaves the directory and Git branch unchanged.

> **Temporary Agents are enabled by default.** Once a provider and model are selected, a rename button generates and applies a title in one click. A temporary Agent may act on instructions in the conversation and invoke tools. Select **仅手动改名** (Manual only) and save to disable generation.

## Screenshots

<p align="center">
  <img src="docs/images/popover.png" alt="Tab Namer popover open from the workspace header" width="100%" />
  <br /><sub>On mobile and desktop, the default action on the left names the workspace. The button on the right names the focused Agent. For manual edits, click 应用 (Apply).</sub>
</p>

<p align="center">
  <img src="docs/images/settings.png" alt="Tab Namer settings screen" width="100%" />
  <br /><sub>Temporary Agent and model settings apply across the host.</sub>
</p>

> Images are illustrative mockups built from the plugin's real UI and Paseo's dark theme. Their sources are in [`docs/media-src`](docs/media-src).

## Installation

Requires **Paseo 0.16.0 or newer**. The Agent button also needs a client that exposes focused Agent information. The two buttons were tested in the Paseo 0.22.1 Web client with simulated sessions.

```sh
paseo plugin install npm:paseo-tab-namer
```

This installs the published package. To update it later, run `paseo plugin update tab-namer`.

Manual edits and previews need no model setup. Check the published version’s changelog before installing.

## Usage

Open ✨ **Tab Namer** in the workspace header. Edit **Workspace 名称** or **当前 Agent 名称** and click **应用** (Apply) or press Enter. Enter a single line of up to 120 characters. Manual edits never call a model. Use **重命名 Workspace** or **重命名 Agent** to generate a title.

| Target | Preview under **更多** (More) | What changes on manual save |
| --- | --- | --- |
| **当前 Agent** | Only the focused Agent’s conversation | Only that Agent’s display title |
| **Workspace** | Most recently updated, all or one selected Tab | Only the workspace display name |

Previews use only unarchived Tabs in this workspace, excluding legacy naming helpers. The latest Tab may differ from the focused one. Previews require a user message and never change names. If focus cannot be verified, the Agent entry asks you to focus a valid Agent.

**Command Center** rename commands always target the workspace. `Tab Namer：根据当前 Tab` preselects the current conversation as the source. Use `Tab Namer：选择 workspace 重命名` to search workspaces, `Tab Namer：重命名当前 workspace` for the current workspace or `Tab Namer 设置` for preferences.

### Saving and conflicts

- You can close the popover or switch Tabs or workspaces after submitting. Only the original target can change. Keep the client running and reopen the same target to see progress or the outcome. Reloading the app or plugin can interrupt the job.
- Both manual and automatic **Current Tab** saves require the host's Paseo CLI. `PASEO_CLI` must contain its absolute path. Tab Namer verifies the host with `status --json`, checks the Agent, workspace and original title with `ls -g --background --json`, then uses `paseo agent update <agent-id> --name <title>` and reads the title back. A missing CLI or failed check never redirects the write to the workspace.
- If another window renamed the target or a write could not be confirmed, choose **刷新状态** (Refresh) and check the actual title before retrying.

## Security boundary

On Paseo 0.22.1 the plugin creates a regular background Agent with no preapproved tools and asks the daemon to deny permission requests. OMP must advertise and use `ask` mode. The plugin rejects providers that only advertise high-privilege modes. The provider may still run built-in, MCP or host tools without asking. Prompts and response checks cannot prevent or undo those actions. Manual edits and previews create no helper.

Where both host and provider advertise the [proposed tool-free Agent contract](https://github.com/getpaseo/paseo/pull/10394), the plugin requests that policy and stops if verification fails. This path has only been tested with synthetic fixtures.

Clicking an enabled generation button sends selected text to the configured provider. The fixed system instructions are separate. The user turn wraps escaped JSON data in task reminders. Only a single JSON object with a title field is accepted. The helper is archived after the attempt. Its history may retain the input.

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
docs/media-src/    HTML sources for README images (node docs/media-src/render.mjs)
```

### Release

Releases go to npm as `paseo-tab-namer` through
[`.github/workflows/release.yml`](.github/workflows/release.yml), with npm Trusted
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
