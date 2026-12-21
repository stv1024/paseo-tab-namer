# Tab Namer

**Rename the focused Agent or the whole workspace.** Open ✨ in the workspace header and check the target before generating. For **Workspace**, choose the most recently updated Tab, all Tabs or a specific Tab as the source. The Command Center action **根据当前 Tab** also renames the workspace.

Choose an enabled provider and model in settings. **更多 → 预览输入** previews the input without calling a model. **生成名称** reads the conversation again and tries to apply the generated name. To rename manually, edit the name and click **应用** or press Enter. Requires Paseo 0.16.0 or later. The UI and default prompt are in Simplified Chinese. You can edit the prompt to change the output language.

## Header targets

- **当前 Tab** (Current Tab) reads only the focused Agent's conversation and changes only its Paseo display title. This is the default for an identifiable, unarchived Agent in the workspace, excluding naming helpers.
- **Workspace** changes only the workspace name. When a terminal or file has focus, the layout API is missing, or the Agent cannot be identified, Tab Namer disables Current Tab and selects Workspace. The most recently updated Tab may differ from the focused one.

Keep the popover open. Switching targets or focus discards results before submission. Saving a Tab title requires an absolute path to the host's Paseo CLI in `PASEO_CLI`. Failed checks never redirect a write to the workspace. If a name changed elsewhere or a write is uncertain, click **刷新状态** (Refresh) to check it. Another client can still make a change between the last check and the write.

For workspaces with a project, the server permits three concurrent preview or generation jobs, one per workspace. For projectless workspaces (无项目), the same limits apply separately in each app instance. Keep the app running. Clients share no lock. Tab saves require the host CLI in both cases.

## What the model receives

A background helper sends the prompt and selected conversation text to your chosen provider. It excludes tool logs, reasoning and raw images. The default budget of 128,000 uses UTF-8 bytes plus a margin. Long Tabs retain their opening and most recent messages. The server tries to delete the helper and falls back to archiving it. Projectless mode attempts to archive it directly.

Built by Stephen Zhou · [Follow on X](https://x.com/stv1024) · [More Paseo plugins](https://paseo.sh/plugins/stv1024)
