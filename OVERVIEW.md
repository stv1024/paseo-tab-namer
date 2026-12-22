# Tab Namer

**Rename the focused Agent or the whole workspace.** Open ✨ **Tab Namer** in the workspace header. Click **重命名 Workspace** or **重命名 Agent** in the popover to generate and apply a name. For **Workspace**, choose the most recently updated Tab, all Tabs or a specific Tab as the source. The Command Center action **根据当前 Tab** also renames the workspace.

Choose an enabled provider and model in settings. **更多 → 预览 Workspace** or **预览 Agent** previews the input without calling a model. Each rename button reads the conversation again and tries to apply the generated name. To rename manually, edit the name and click **应用** or press Enter. Requires Paseo 0.16.0 or later. The UI and default prompt are in Simplified Chinese. You can edit the prompt to change the output language.

## Popover actions

- **当前 Agent** (Current Tab) reads only the focused Agent's conversation and changes only its Paseo display title. This requires an identifiable, unarchived Agent in the workspace, excluding naming helpers.
- **Workspace** changes only the workspace name. When a terminal or file has focus, the layout API is missing, or the Agent cannot be identified, the Agent button asks you to focus a valid Agent. The most recently updated Tab may differ from the focused one.

You can close the popover or switch Tabs or workspaces after submitting. Only the original target can change. Keep the client running and reopen the same target to see progress or the outcome. Reloading the app or plugin can interrupt the job. Saving a Tab title requires an absolute path to the host's Paseo CLI in `PASEO_CLI`. Failed checks never redirect a write to the workspace. If a name changed elsewhere or a write is uncertain, click **刷新状态** (Refresh) to check it. Another client can still make a change between the last check and the write.

For workspaces with a project, the server permits three concurrent preview or generation jobs, one per workspace. For projectless workspaces (无项目), the same limits apply separately in each app instance. Keep the app running. Clients share no lock. Tab saves require the host CLI in both cases.

## What the model receives

A background helper sends the prompt and selected conversation text to your chosen provider. It excludes tool logs, reasoning and raw images. The default budget of 128,000 uses UTF-8 bytes plus a margin. Long Tabs retain their opening and most recent messages. The server tries to delete the helper and falls back to archiving it. Projectless mode attempts to archive it directly.

Built by Stephen Zhou · [Follow on X](https://x.com/stv1024) · [More Paseo plugins](https://paseo.sh/plugins/stv1024)
