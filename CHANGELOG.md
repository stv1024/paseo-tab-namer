# Changelog

## 0.6.1

- Click **Rename Workspace** or **Rename Agent** as soon as the popover opens. You can close it while the job loads settings and conversation details. Repeated clicks start only one job.
- Fix preview and title generation on Paseo 0.23 by keeping the caller connection open through temporary Agent cleanup. Older clients allow up to 20 seconds for generation. Reload the client to use the configured timeout.

## 0.6.0

- Give **Rename Workspace** and **Rename Agent** equal prominence. Group Tab sources with the workspace name under the left button. The right button always uses the focused Agent. Show the archive warning above both buttons when temporary Agents are enabled.
- Add English and Chinese controls and ten title languages. **Follow system** uses the browser or device language by default. **Follow Paseo** uses the app language. A fixed selection applies across the host.
- Keep custom text when switching templates. Check the host’s reported template language before applying a generated title. Treat the decoded JSON title as literal single-line text.

**Safety reminder:** Temporary Agents remain enabled by default. They may run tools in response to instructions in selected conversations. To preview and edit titles without sending text to a model, choose **Manual only** and save your settings.

## 0.5.1

- Temporary Agents are enabled by default, including for existing settings. A click on either rename button starts generation with the selected model. The helper is archived after the attempt and its history may retain the input.
- A temporary Agent can still invoke tools in response to instructions in a conversation. A short note in the popover explains the risk. Select **仅手动改名** in Settings to use only manual edits and previews.
- Request denial of unmatched permission requests, require OMP ask mode and prefer a verified tool-free Agent when supported. Separate instructions from escaped history and validate the response and timeline before saving.
- Exclude archived Agents from every scope and refresh the editor after fast saves.

## 0.5.0

- Open ✨ in the workspace header and click **重命名 Workspace** or **重命名 Agent** to generate and apply a name in one step.
- Close the popover or switch Tabs or workspaces while a name is being generated. The job keeps its original target. Reopen the popover to check progress or see the result.
- Keep the Paseo client running until the job finishes. Closing the app or reloading the plugin can interrupt a rename.

## 0.4.0

- Pick **当前 Tab** (Current Tab) or **Workspace** in the header. Current Tab uses only the focused Agent conversation and changes only its display title. Command Center rename actions still target the workspace.
- Fall back to Workspace when focus cannot be verified. Tab saves require a verified Paseo CLI on the host. Keep the popover open until the name is applied.
- Support projectless workspaces on Paseo 0.22 and check for changed titles before saving. Concurrent edits from other clients can still race with the final write.
- Add author links in Settings and update the English and Chinese guides.

## 0.3.1

- Scroll the workspace header popover on Paseo 0.20, including the expanded form and prompt preview. The settings and save controls stay reachable on short screens.

## 0.3.0

- Requires Paseo 0.16.0 or newer.
- Stop the full workspace re-list every 30 seconds in each client. The plugin now subscribes to workspace updates when it first lists workspaces, so the header button appears on a new workspace and goes away from an archived one as soon as the change happens.
- Run the helper **Tab Namer** session as a background agent. It no longer opens a Tab for a moment while a name is generated, and it does not show in the agent list or notifications.
- Read only the agents of the workspace's project when collecting Tabs, instead of the whole agent history. For the most recent Tab, stop at the first match.
- Delete the helper **Tab Namer** session after each generation instead of archiving it, so it no longer stays in the agent history. The plugin API can only archive agents, so the plugin calls `paseo agent delete` through the Paseo CLI. If the CLI is not available, the session is archived as before.

## 0.2.0

- Redesign the header popover: **生成名称** (Generate) is now a large full-width button at the top, right below the header button, so the two clicks are close together. It can be clicked as soon as the popover opens: it does not wait for the workspace details, and a click made before the settings load is queued. Scope buttons are smaller, the manual-edit **应用** (Apply) button sits next to the name field (Enter also applies), and **更多** (More) and **设置** (Settings) moved to a footer.
- Fit the popover inside the host popover, which is at most 420 px wide, so no part of it is cut off.

## 0.1.0

- Rename a workspace from its Tabs: the most recent Tab, all Tabs, or one Tab you pick. The name is applied as soon as it is generated.
- Open it from the ✨ button in the workspace header or from the command center, including a searchable list of every workspace.
- One set of settings for all workspaces: provider and model (from the providers enabled in Paseo), thinking level, input budget, name length, timeout, and naming prompt.
- Preview the exact input and budget use without calling the model.
