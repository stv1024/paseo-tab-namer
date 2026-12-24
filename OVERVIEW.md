# Tab Namer

Unreleased candidate. Published 0.5.1 uses Chinese controls and a Simplified Chinese default prompt.

Give a Paseo workspace a project name such as **Offline maps**, or name the focused Agent after its task, such as **Cache map tiles**. Each save changes one display name. Your directory and Git branch stay the same.

Open ✨ **Tab Namer** in the workspace header. Edit a name and click **Apply** or press Enter. Under **More**, preview the text that would go to a model. Manual edits and previews need no model and create no temporary Agent.

- **Workspace** can use the most recently updated Tab, all Tabs or one you select. Command Center rename actions always target a workspace, even when the current Tab supplies the text.
- **Focused Agent** uses only its own conversation. The most recently updated Tab may be different. The client must identify an active Agent in this workspace. Saving its title requires the host’s absolute Paseo CLI path in `PASEO_CLI`. A failed check leaves the workspace name alone.

On narrow screens, open Tab Namer from **…** in the header. New installations use **Built-in** templates. Under **Naming preferences**, **Title language** defaults to **Follow Paseo**. Missing or unsupported client languages fall back to English. Pick one of ten languages and click **Save settings** to override language requests in custom text. Switching back to **Built-in** keeps that text.

## Generation and privacy

**Temporary Agents are enabled by default.** Select a provider and model in the host settings for Tab Namer. Clicking **Rename Workspace** or **Rename Agent** sends the selected conversation text to that provider and applies the generated name without further confirmation. A temporary Agent may follow instructions in the history and use tools without asking. Its archived history may retain the input.

To disable generation, select **Manual only** and click **Save settings**. This applies across the host. It does not cancel work already submitted.

Only unarchived conversations with eligible Agents are used. Previews exclude tool logs, reasoning and raw images. Long conversations may be shortened, keeping the opening and most recent messages. Settings control the input budget, whether to include assistant text, and the language and style of generated names.

Requires Paseo 0.16.0 or later. Keep the client running until the save finishes. You can switch tabs and return to the original target to check progress. If a save is uncertain, use **Refresh** before retrying. Another client can still change the name between the final check and the write.

Built by Stephen Zhou · [Follow on X](https://x.com/stv1024) · [More Paseo plugins](https://paseo.sh/plugins/stv1024)
