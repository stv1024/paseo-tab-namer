import { registerButtons } from "./client/header";
import { RenameJobs } from "./client/jobs";
import { ScrollView } from "@getpaseo/plugin/client/ui";
import { useMemo, useSyncExternalStore } from "react";
import { observeFocus } from "./client/focus";
import type {
  PluginClientContext,
  PluginScreenProps,
  PluginButtonContentProps,
} from "@getpaseo/plugin/client";
import { RenameForm, RenameScreen } from "./client/rename";
import { SettingsScreen } from "./client/settings";
export default function contribute(client: PluginClientContext) {
  const jobs = new RenameJobs();
  const openSettings = () => client.openSettings("rename-settings");
  const Screen = (props: PluginScreenProps) => (
    <RenameScreen {...props} jobs={jobs} openSettings={openSettings} />
  );
  const popover = (agent: boolean) => (props: PluginButtonContentProps) => {
    const focus = useMemo(
      () => observeFocus(client, props.workspaceId),
      [props.workspaceId],
    );
    const agentId = useSyncExternalStore(focus.subscribe, focus.read);
    return (
      <ScrollView
        style={{
          width: props.layout.compact ? "100%" : 392,
          maxWidth: "100%",
          minHeight: 0,
          flex: 1,
        }}
        contentContainerStyle={{ padding: 12 }}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        <RenameForm
          key={JSON.stringify([props.workspaceId, agentId])}
          {...props}
          jobs={jobs}
          focus={{ agentId, read: focus.read }}
          agent={agent}
          workspaceId={props.workspaceId}
          openSettings={() => {
            props.close();
            openSettings();
          }}
        />
      </ScrollView>
    );
  };
  client.addScreen({ id: "rename", title: "Tab Namer", Component: Screen });
  client.addSettingsScreen({
    id: "rename-settings",
    title: "Tab Namer",
    icon: "Sparkles",
    Component: SettingsScreen,
  });
  client.addCommandCenterItem({
    id: "rename-any",
    title: "Tab Namer：选择 workspace 重命名",
    icon: "Sparkles",
    context: "global",
    keywords: ["rename", "name", "workspace", "重命名", "名称"],
    onSelect({ openScreen }) {
      openScreen({ screenId: "rename" });
    },
  });
  client.addCommandCenterItem({
    id: "rename-workspace",
    title: "Tab Namer：重命名当前 workspace",
    icon: "Sparkles",
    context: "workspace",
    keywords: ["rename", "name", "重命名", "名称"],
    onSelect({ workspace, openScreen }) {
      openScreen({ screenId: "rename", params: { workspaceId: workspace.id } });
    },
  });
  client.addCommandCenterItem({
    id: "rename-agent",
    title: "Tab Namer：根据当前 Tab",
    icon: "Sparkles",
    context: "agent",
    keywords: ["rename", "name", "重命名"],
    onSelect({ workspace, agent, openScreen }) {
      openScreen({
        screenId: "rename",
        params: { workspaceId: workspace.id, agentId: agent.id },
      });
    },
  });
  client.addCommandCenterItem({
    id: "rename-settings",
    title: "Tab Namer 设置",
    icon: "Settings",
    context: "global",
    keywords: ["rename", "prompt", "tokens", "重命名"],
    onSelect: openSettings,
  });
  return registerButtons(client, popover);
}
