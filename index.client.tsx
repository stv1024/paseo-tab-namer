import { messages } from "./client/i18n";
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
    <RenameScreen
      {...props}
      client={client}
      jobs={jobs}
      openSettings={openSettings}
    />
  );
  const Popover = (props: PluginButtonContentProps) => {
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
        contentContainerStyle={{ paddingHorizontal: 10, paddingVertical: 8 }}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        <RenameForm
          key={JSON.stringify([props.workspaceId, agentId])}
          {...props}
          client={client}
          jobs={jobs}
          focus={{ agentId, read: focus.read }}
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
    title: messages.message("commandAny"),
    icon: "Sparkles",
    context: "global",
    keywords: ["rename", "name", "workspace", "重命名", "名称"],
    onSelect({ openScreen }) {
      openScreen({ screenId: "rename" });
    },
  });
  client.addCommandCenterItem({
    id: "rename-workspace",
    title: messages.message("commandWorkspace"),
    icon: "Sparkles",
    context: "workspace",
    keywords: ["rename", "name", "重命名", "名称"],
    onSelect({ workspace, openScreen }) {
      openScreen({ screenId: "rename", params: { workspaceId: workspace.id } });
    },
  });
  client.addCommandCenterItem({
    id: "rename-agent",
    title: messages.message("commandTab"),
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
    title: messages.message("settingsTitle"),
    icon: "Settings",
    context: "global",
    keywords: ["rename", "prompt", "tokens", "重命名"],
    onSelect: openSettings,
  });
  return registerButtons(client, Popover);
}
