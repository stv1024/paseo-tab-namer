<p align="center">
  <img src="docs/images/banner.png" alt="Tab Namer for Paseo. Name the workspace Offline maps or the focused Agent Cache map tiles." width="100%" />
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a> · Paseo 0.16.0+ · <a href="CHANGELOG.md">Changelog</a>
</p>

**Tab Namer** changes one display name at a time in [Paseo](https://github.com/getpaseo/paseo). Name the whole workspace after a project, like **Offline maps**, or give the focused Agent a specific task title, like **Cache map tiles**. Your folder and Git branch stay the same.

> **Temporary Agents are on by default.** With a provider and model selected, a rename button sends selected conversation text to the provider and applies the generated title without another confirmation. The temporary Agent may follow instructions in that text and run tools. Its archived history may retain the input.
>
> **To work without a model**, select **Manual only** and click **Save settings**. In 0.5.1 these controls are **仅手动改名** and **保存设置**. Previews and manual edits still work. Jobs already submitted can continue.

## Installation

```sh
paseo plugin install npm:paseo-tab-namer
```

Update with `paseo plugin update tab-namer`. The focused Agent action requires a client that reports focus and a host with the Paseo CLI.

**Published 0.5.1** uses Chinese controls and a Simplified Chinese prompt by default. The npm commands above install or update to the published release. In 0.5.1, specify another language in **命名偏好（语言、风格及选题）** and click **保存设置**.

## Candidate guide (unreleased)

The steps and screenshots below show the candidate in Paseo 0.22.4 Web with sample data. The banner and registry cover are illustrations.

Open ✨ **Tab Namer** in the workspace header. On narrow screens, open **…** (Workspace actions) first. The screenshot shows both actions enabled with a local mock provider. The warning above them describes an unintended archive request triggered by an instruction in a past conversation.

<img src="docs/images/rename.jpg" width="390" alt="Two enabled rename buttons. A short line connects Rename Workspace to its source options and name. Current Agent name is outside the group." />

**Rename Workspace** on the left uses the source in the group below it. Choose **Latest Tab**, **All Tabs** or **Pick Tab**. **Rename Agent** on the right always uses the focused Agent’s conversation, even if you pick a different Tab for the workspace.

| Target | Example title | Conversation source |
| --- | --- | --- |
| **Workspace** | Offline maps | Most recently updated Tab, all Tabs or one selected Tab |
| **Current Agent** | Cache map tiles | Only the focused Agent’s conversation |

- **Edit manually** by changing **Workspace name** or **Current Agent name**. Use one line of up to 120 characters. Click **Apply** or press Enter.
- **Preview** under **More** with **Preview Workspace** or **Preview Agent**. This shows the input without sending it to a model or changing a name.
- **Generate and apply** with **Rename Workspace** or **Rename Agent**. Choose a provider and model in settings first.

Previews use only unarchived Tabs in this workspace, excluding legacy naming helpers. The latest Tab may differ from the focused one. Previews require a user message and never change names. If focus cannot be verified, the Agent entry asks you to focus a valid Agent.

**Command Center** rename commands always target the workspace. Search with `Tab Namer · Choose a workspace to rename`, or use `Tab Namer · Rename current workspace`. The command `Tab Namer · Name workspace from current Tab` preselects the current conversation. Use `Tab Namer settings` for preferences.

### Saving and conflicts

- You can close the popover or switch Tabs or workspaces after submitting. Only the original target can change. Keep the client running and reopen the same target to see progress or the outcome. Reloading the app or plugin can interrupt the job.
- Both manual and automatic **focused Agent** saves require the host's Paseo CLI. `PASEO_CLI` must contain its absolute path. Tab Namer verifies the host with `status --json`, checks the Agent, workspace and original title with `ls -g --background --json`, then uses `paseo agent update <agent-id> --name <title>` and reads the title back. A missing CLI or failed check never redirects the write to the workspace.
- If another window renamed the target or a write could not be confirmed, choose **Refresh** and check the actual title before retrying.

## Security boundary

On Paseo 0.22.1 the plugin creates a regular background Agent with no preapproved tools and asks the daemon to deny permission requests. OMP must advertise and use `ask` mode. The plugin rejects providers that only advertise high-privilege modes. The provider may still run built-in, MCP or host tools without asking. Prompts and response checks cannot prevent or undo those actions. Manual edits and previews create no helper.

Where both host and provider advertise the [proposed tool-free Agent contract](https://github.com/getpaseo/paseo/pull/10394), the plugin requests that policy and stops if verification fails. This path has only been tested with synthetic fixtures.

Clicking an enabled generation button sends selected text to the configured provider. The fixed system instructions are separate. The user turn wraps escaped JSON data in task reminders. The candidate requires one JSON object with a single `title` field, treats the decoded title as literal single-line text and attempts to archive the helper after generation. Its history may retain the input.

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
| Title language | Follow system | Use the device language, follow Paseo or choose a fixed language |
| Naming preferences | Built-in | Preview separate Workspace and Agent templates |

<details>
<summary><b>About the input budget</b></summary>

Tokenizers differ between models, so the budget counts **UTF-8 bytes + 256** for the system prompt and the selected messages. This is usually well above the real token count: 128,000 typically holds a few tens of thousands of real tokens.

Short Tabs are included in full. When the total goes over budget, each Tab keeps roughly its first 25% and its most recent 75%, and the budget is split fairly across Tabs (short Tabs give back what they don't use). Very long Tabs are read page by page, with a page limit. Up to 100 Tabs per run. The preview always says whether anything was cut.

</details>

### Choose a title language

Open **Settings** → **Naming preferences**. New installations use **Follow system** and **Built-in**. The **Title language** selector shows the resolved language next to each automatic option.

![Candidate settings with Follow system · English selected and the built-in Workspace template.](docs/images/settings.jpg)

| Selection | Language used for the title |
| --- | --- |
| **Follow system** (default) | The first language reported by the browser or device starting the job. On a German device, titles default to German even if Paseo displays English. |
| **Follow Paseo** | The interface language reported by Paseo. If Paseo falls back to English on a Traditional Chinese device, this option requests English. |
| A specific language | The same language across all clients using this host. |

The ten choices are English, Simplified Chinese, Traditional Chinese, Japanese, Korean, German, French, Spanish, Brazilian Portuguese and Russian. An unavailable or unsupported language falls back to English. The plugin controls follow Paseo and are available in English and Chinese. The title language takes priority over language requests in custom text.

Switch between **Workspace** and **Agent** under **Template preview**. Click **Save settings** to apply the choice across this host. To check the actual input without calling a model, open **More** in the rename panel and select **Preview Workspace** or **Preview Agent**.

If the host returns a different language or an older plugin omits the language, the client stops before applying the generated title. Check the plugin versions and settings on both sides, reload and preview again. This check compares template languages. It cannot guarantee the model will follow the prompt.

- On upgrade, unmarked text matching either old Chinese default exactly uses the built-in template. Edited text and explicitly marked custom prompts are preserved. If your old prompt specified a language, check **Title language** as well.
- Select **Custom** to edit style and focus. Switching to **Built-in** and saving keeps your text. Select **Custom** again to retrieve it.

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
