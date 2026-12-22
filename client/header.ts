import type {
  PluginClientContext,
  PluginButtonContentProps,
} from "@getpaseo/plugin/client";

export function registerButtons(
  client: PluginClientContext,
  popover: (
    agent: boolean,
  ) => (props: PluginButtonContentProps) => React.JSX.Element,
) {
  const entries = [
    {
      id: "tab-namer",
      title: "重命名 Workspace",
      icon: "FolderPen",
      Content: popover(false),
    },
    {
      id: "tab-namer-agent",
      title: "重命名当前 Agent",
      icon: "Bot",
      Content: popover(true),
    },
  ];
  const buttons = new Map<
    string,
    ReturnType<typeof client.addHeaderButton>[]
  >();
  let disposed = false;
  // Ignore stale list entries if a workspace disappears during initial paging.
  let removed: Set<string> | undefined = new Set();
  const addButton = (workspaceId: string) => {
    if (disposed || removed?.has(workspaceId) || buttons.has(workspaceId))
      return;
    buttons.set(
      workspaceId,
      entries.map(({ id, title, icon, Content }) =>
        client.addHeaderButton({
          id,
          workspaceId,
          button: { title, icon, behavior: { kind: "popover", Content } },
        }),
      ),
    );
  };
  const removeButton = (workspaceId: string) => {
    buttons.get(workspaceId)?.forEach((button) => button.remove());
    buttons.delete(workspaceId);
  };
  // Live updates add and remove buttons, so the list is read only once.
  const unsubscribe = client.paseo.workspaces.subscribe((update) => {
    if (update.kind === "upsert") {
      removed?.delete(update.workspace.id);
      addButton(update.workspace.id);
    } else {
      removed?.add(update.id);
      removeButton(update.id);
    }
  });
  void (async () => {
    let cursor: string | undefined;
    do {
      // `subscribe` on the first page makes the daemon stream workspace
      // updates to the handler above; without it the handler gets nothing.
      const page = await client.paseo.workspaces.list({
        page: { limit: 100, ...(cursor ? { cursor } : {}) },
        ...(cursor === undefined ? { subscribe: {} } : {}),
      });
      page.entries.forEach((w) => addButton(w.id));
      cursor = page.pageInfo.hasMore
        ? (page.pageInfo.nextCursor ?? undefined)
        : undefined;
    } while (cursor && !disposed);
  })()
    .finally(() => {
      removed = undefined;
    })
    .catch((error: unknown) =>
      console.error("[tab-namer] cannot list workspaces", error),
    );
  return () => {
    disposed = true;
    unsubscribe();
    for (const id of buttons.keys()) removeButton(id);
  };
}
