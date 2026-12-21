<p align="center">
  <img src="docs/images/banner.png" alt="Tab Namer — rename Paseo workspaces from what their Tabs are actually about" width="100%" />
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

**Tab Namer** uses a model you enable in [Paseo](https://github.com/getpaseo/paseo) to turn conversations into short names. It leaves the directory and Git branch unchanged.

> **Release status** — Published version **0.3.1** renames workspaces only. The **当前 Tab** (Current Tab) target and projectless workspace support described below are **unreleased**. If your installation has no target selector, follow the Workspace steps.

Suppose you're fixing sign-in in Tab A while Tab B just finished a deployment. In the upcoming header popover, choose **当前 Tab** to rename A. Choose **Workspace → 指定 Tab → A** to name the whole workspace from A's conversation. **最近 Tab** (Most recent) may pick B.

The controls and default prompt are in Simplified Chinese. Edit the prompt in settings to generate names in another language.

## Screenshots

<p align="center">
  <img src="docs/images/popover.png" alt="Tab Namer popover open from the workspace header" width="100%" />
  <br /><sub>Workspace naming example. This illustration predates the target selector.</sub>
</p>

<p align="center">
  <img src="docs/images/settings.png" alt="Tab Namer settings screen" width="100%" />
  <br /><sub>Settings apply to every workspace on the host: provider, model, thinking level, budget and prompt.</sub>
</p>

> Images are illustrative mockups built from the plugin's real UI and Paseo's dark theme. Their sources are in [`docs/media-src`](docs/media-src).

## Installation

Requires **Paseo 0.16.0 or newer**. Current Tab also needs a client that exposes focused Agent information. The upcoming selector was tested in the Paseo 0.22.1 Web client with simulated sessions.

```sh
paseo plugin install npm:paseo-tab-namer
```

This installs the published package. To update it later, run `paseo plugin update tab-namer`.

On first use, open **Settings → Tab Namer**, pick a **provider** and a **model**, then click **保存设置** (Save settings).

## Usage

Click **✨ Tab Namer** in the workspace header. In the **unreleased** build, check the target at the top of the popover first.

| Target | Conversation used for generation | What changes on apply |
| --- | --- | --- |
| **当前 Tab** (Current Tab) | Only the focused Agent's conversation | Only that Agent's display title in Paseo. Other Tabs and the workspace keep their names. |
| **Workspace** | Choose **最近 Tab** (most recently updated), **全部 Tab** (all) or **指定 Tab** (one you pick). These sources can include archived conversations. | Only the workspace display name. All Tab titles stay unchanged. |

**当前 Tab** is the default when Paseo identifies a focused Agent panel and the Agent belongs to this workspace, is unarchived and is not a naming helper. If focus is on a terminal or file, the layout API is missing, or the Agent cannot be matched, the control is disabled and **Workspace** is selected. Recent activity never determines focus.

1. Wait for settings and Tabs to load. Choose **更多 → 预览输入** (More → Preview input) to inspect the request without calling the model or renaming anything. Generation reads the latest conversation again and requires at least one user message.
2. Click **生成名称** (Generate). Tab Namer tries to apply the result automatically. Keep the popover or rename screen open until **已自动应用** (Applied) appears. Choose **再次生成** to try another name.
3. To rename manually, enter a single line of up to 120 characters in **名称** (Name) and click **应用** (Apply) or press Enter. Manual edits do not call the model.

**Command Center** rename commands always target the workspace. `Tab Namer：根据当前 Tab` preselects the current conversation as the source. Use `Tab Namer：选择 workspace 重命名` to search workspaces, `Tab Namer：重命名当前 workspace` for the current workspace or `Tab Namer 设置` for preferences.

### Saving and conflicts (unreleased)

- Changing the target or focus, or closing the popover, discards pending results before submission. A model call may continue and a write already submitted may finish. Check the title before retrying.
- Both automatic and manual **Current Tab** saves require the host's Paseo CLI. `PASEO_CLI` must contain its absolute path. Tab Namer verifies the host with `status --json`, checks the Agent, workspace and original title with `ls -g --background --json`, then uses `paseo agent update <agent-id> --name <title>` and reads the title back. A missing CLI or failed check never redirects the write to the workspace.
- If another window renamed the target or a write could not be confirmed, choose **刷新状态** (Refresh) and check the actual title before retrying.

## How it works

<p align="center">
  <img src="docs/images/flow.png" alt="Read Tabs → fit the budget → ask your provider → apply and clean up" width="100%" />
</p>

Generation starts a temporary background session named **Tab Namer** in the workspace. It sends the naming prompt and selected conversation text to your configured provider. The helper opens no Tab and is excluded from future selections. Tool logs, reasoning and raw images are excluded from the conversation text.

### Where jobs run (unreleased)

- **With a project**, the server handles previews and generation. It accepts up to three jobs at once, one per workspace. It tries to delete the helper through the verified CLI and falls back to archiving it.
- **Without a project** (无项目), the Paseo 0.22.1 plugin server cannot see the workspace. The app reads conversations, previews and generates names, saves workspace titles and tries to archive the helper. Keep the app running. Each app instance permits three local jobs at once, one per workspace. Clients share no lock, so avoid renaming the same workspace from two clients.
- **Current Tab** writes use the host CLI in both cases. The server guards writes per workspace. If it reports a busy workspace, wait for the current operation to finish before retrying.

## Settings

| Setting                   | Default                         | Notes                                                   |
| ------------------------- | ------------------------------- | ------------------------------------------------------- |
| Provider & model          | _not set_                       | Listed from the providers enabled on this Paseo host     |
| Thinking level            | Model default                   | Lower is usually faster; naming is a simple task         |
| Max input budget          | 128,000                         | Range 2,048–256,000; conservative upper bound            |
| Workspace source          | Most recent Tab                 | Or all Tabs                                              |
| Content                   | User + assistant text           | Or user text only                                        |
| Max name length           | 48 characters                   | 8–120                                                    |
| Request timeout           | 180 s                           | 15–600                                                   |
| Naming prompt             | Built-in Chinese prompt         | Shared by all workspaces; can be reset to the default    |

<details>
<summary><b>About the input budget</b></summary>

Tokenizers differ between models, so the budget counts **UTF-8 bytes + 256** for the system prompt and the selected messages. This is usually well above the real token count: 128,000 typically holds a few tens of thousands of real tokens. When the provider reports usage, the UI shows the real figures. Make sure the model's context window can hold the budget you set.

Short Tabs are included in full. When the total goes over budget, each Tab keeps roughly its first 25% and its most recent 75%, and the budget is split fairly across Tabs (short Tabs give back what they don't use). Very long Tabs are read page by page, with a page limit. Up to 100 Tabs per run. The preview always says whether anything was cut.

Providers such as Claude Code and Codex add their own system prompt and tool definitions, so billed input tokens are higher than the naming content itself. The prompt tells the model not to use tools. If it asks for tool permission anyway, the job stops with an error.

</details>

## Privacy

- Preview the prompt to check which conversation text and titles go to your provider. Workspace requests also include the project label and current workspace name.
- Preview never calls a model and never renames anything.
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

# Name the workspace for the current directory against your local Paseo,
# without renaming it
npm run test:smoke -- <provider>/<model>

paseo plugin install .        # install from a local checkout
paseo plugin reload tab-namer # after changes
```

When Paseo installs a plugin from Git, it bundles the source with esbuild and **does not run `npm install`**. Runtime code may only import what Paseo provides: `@getpaseo/plugin`, `react`, `react-native`, `zod` and Node built-ins. Everything in `devDependencies` is for type-checking, tests and scripts only.

```
index.client.tsx   UI entry: header button, screens, command center
index.server.ts    RPC handlers and background jobs
client/            rename popover/screen, settings screen, shared UI
server/            CLI title writes, helper cleanup and tests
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

Issues and pull requests are welcome. Before opening a PR, run `npm run typecheck` and `npm test`. For changes that affect naming quality, include before/after examples from `npm run test:smoke`.

Built by Stephen Zhou · [Follow on X](https://x.com/stv1024) · [More Paseo plugins](https://paseo.sh/plugins/stv1024)

## License

[MIT](LICENSE) © Stephen Zhou
