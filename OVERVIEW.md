# Tab Namer

**Automatic generation stays disabled on Paseo 0.22.1.** The two buttons require the proposed tool-free Agent capability on both the host and the provider. This experimental path has only been tested with synthetic fixtures. If supported, clicking an enabled button sends selected conversations to a temporary Agent and applies a validated title. The archived helper may retain the input.

Open ✨ **Tab Namer**, edit either name and click **应用** (Apply) or press Enter. No model setup is needed. Use **更多 → 预览 Workspace** or **预览 Agent** to inspect the input without calling a model or renaming anything. Workspace previews use the latest, all or one selected unarchived Tab. The Command Center action **根据当前 Tab** preselects a Tab for the workspace preview. Requires Paseo 0.16.0 or later.

## Popover actions

- **当前 Agent** (Current Tab) reads only the focused Agent's conversation and changes only its Paseo display title. This requires an identifiable, unarchived Agent in the workspace, excluding naming helpers.
- **Workspace** changes only the workspace name. When a terminal or file has focus, the layout API is missing, or the Agent cannot be identified, the Agent button asks you to focus a valid Agent. The most recently updated Tab may differ from the focused one.

You can close the popover or switch Tabs or workspaces after submitting. Only the original target can change. Keep the client running and reopen the same target to see progress or the outcome. Reloading the app or plugin can interrupt the job. Saving a Tab title requires an absolute path to the host's Paseo CLI in `PASEO_CLI`. Failed checks never redirect a write to the workspace. If a name changed elsewhere or a write is uncertain, click **刷新状态** (Refresh) to check it. Another client can still make a change between the last check and the write.

For workspaces with a project, the server permits three concurrent preview jobs, one per workspace. For projectless workspaces (无项目), the same limits apply separately in each app instance. Keep the app running. Clients share no lock. Tab saves require the host CLI in both cases.

## Preview content

Previews include the prompt and selected conversation text. They exclude tool logs, reasoning and raw images. The default budget of 128,000 counts UTF-8 bytes plus a margin. Long conversations retain their opening and most recent messages.

Built by Stephen Zhou · [Follow on X](https://x.com/stv1024) · [More Paseo plugins](https://paseo.sh/plugins/stv1024)
