// Structural subset of the 0.22 layout API. The 0.16 SDK has no layout.
type LayoutState = {
  focusedTabId: string | null;
  tabs: readonly {
    id: string;
    panelId: string;
    params: Readonly<Record<string, string | number | undefined>>;
  }[];
};
type Layout = {
  get(): LayoutState;
  subscribe(listener: () => void): () => void;
};
export function observeFocus(client: unknown, workspaceId: string) {
  const host = client as { workspaceLayout?(id: string): Layout };
  const layout = host.workspaceLayout?.(workspaceId);
  const available =
    typeof layout?.get === "function" && typeof layout.subscribe === "function";
  return {
    subscribe: (notify: () => void) =>
      available ? layout.subscribe(notify) : () => {},
    read: () => {
      if (!available) return null;
      const state = layout.get();
      if (!state?.focusedTabId) return null;
      const tab = state.tabs?.find((t) => t.id === state.focusedTabId);
      const id = tab?.params?.agentId;
      return tab?.panelId === "paseo/agent" &&
        typeof id === "string" &&
        id.trim()
        ? id
        : null;
    },
  };
}
