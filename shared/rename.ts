import type { z } from "zod";
import { agentsFor, prepare, workspaceFor, workspaceSummary } from "./source";
import { generate, type DiscardAgent } from "./model";
import type { PaseoApi, Workspace } from "./types";
import type { pollRpc, saveRpc, startRpc } from "./contracts";
import type { Settings } from "./settings";

export async function workspaceDetail(paseo: PaseoApi, w: Workspace) {
  return {
    workspace: workspaceSummary(w),
    agents: (await agentsFor(paseo, w)).map((a) => ({
      id: a.id,
      title: a.title ?? a.id,
      rawTitle: a.title ?? null,
      archived: !!a.archivedAt,
      updatedAt: a.updatedAt,
    })),
  };
}

export async function saveTitle(
  paseo: PaseoApi,
  { workspaceId, title, expectedTitle }: z.infer<typeof saveRpc.input>,
  current?: () => boolean,
) {
  const w = await workspaceFor(paseo, workspaceId);
  if (current && !current()) throw new Error("命名目标已切换。");
  if ((w.title ?? null) !== expectedTitle)
    throw new Error("名称已在其他窗口中修改。请重新加载后再保存。");
  if (/[\r\n\u0000-\u001F]/.test(title))
    throw new Error("名称必须是单行文本。");
  await paseo.workspaces.ref(workspaceId).setTitle(title);
  if ((await workspaceFor(paseo, workspaceId)).title !== title)
    throw new Error("无法确认 workspace 名称。请刷新状态。");
  return { title };
}

export async function runRename(
  paseo: PaseoApi,
  input: z.infer<typeof startRpc.input>,
  settings: Settings,
  initial: Workspace,
  onGenerating: () => void,
  discard?: DiscardAgent,
): Promise<NonNullable<z.infer<typeof pollRpc.output>["result"]>> {
  const c = await prepare(paseo, input, settings, input.previousTitle);
  const model =
    settings.provider && settings.model
      ? `${settings.provider}/${settings.model}`
      : "尚未选择";
  if (input.kind === "preview")
    return { prompt: c.system + "\n\n" + c.content, stats: c.stats, model };
  onGenerating();
  const generated = await generate(
    paseo,
    input.workspaceId,
    settings,
    c,
    discard,
  );
  // The client job submits a guarded save against the title seen at click time.
  // Older clients requested automatic Workspace writes with "generate".
  if (input.kind === "candidate" || input.target === "tab")
    return { ...generated, stats: c.stats, model };
  const current = await workspaceFor(paseo, input.workspaceId);
  if ((current.title ?? null) !== (initial.title ?? null))
    throw new Error("生成期间名称已在其他窗口中修改。请重新加载后再生成。");
  try {
    await paseo.workspaces.ref(input.workspaceId).setTitle(generated.title);
  } catch {
    throw new Error(
      "名称已生成，但自动应用失败。请重新加载确认当前名称后重试。",
    );
  }
  return { ...generated, stats: c.stats, model };
}
