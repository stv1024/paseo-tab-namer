# Changelog

## Unreleased — security fix

- **Automatic generation is disabled on Paseo 0.22.1.** Earlier versions including 0.4.0 and 0.5.0 could pass historical instructions to a tool-enabled Agent. Stop using automatic naming on those versions. Rolling back to 0.4.0 does not resolve the risk.
- Require the proposed tool-free Agent contract for generation. Reject unsupported hosts and providers before reading conversations or creating helpers. Isolate historical data in escaped JSON and repeat the naming task after it. Both buttons remain visible. Use the name fields and **应用** for manual edits or **更多** for previews. Refresh all clients after upgrading, including those with projectless workspaces.
- Exclude archived Agents from every preview scope. Refresh the editor after a fast manual save.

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
