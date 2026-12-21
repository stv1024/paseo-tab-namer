import type { z } from "zod";
import { detailRpc, listRpc, type startRpc } from "../shared/contracts";
import { runRename, workspaceDetail } from "../shared/rename";
import type { Settings } from "../shared/settings";
import { workspaceFor, workspaces, workspaceSummary } from "../shared/source";
import type { PaseoApi } from "../shared/types";

// In 0.22.1 the app opts into projectless_workspaces, but the plugin server
// connection does not. List and resolve workspaces through the app's SDK.
export async function listWorkspaces(paseo: PaseoApi) {
  return listRpc.output.parse((await workspaces(paseo)).map(workspaceSummary));
}

export async function loadDetail(paseo: PaseoApi, workspaceId: string) {
  const w = await workspaceFor(paseo, workspaceId);
  return {
    ...detailRpc.output.parse(await workspaceDetail(paseo, w)),
    projectless: w.projectId === null,
  };
}

const localJobs = new Set<string>();

// A click can precede the first detail response. Return undefined for a
// project-owned workspace so its job still runs on the server.
export async function tryProjectlessRename(
  paseo: PaseoApi,
  input: z.infer<typeof startRpc.input>,
  settings: Settings | undefined,
  onGenerating: () => void,
) {
  const { workspaceId } = input;
  const w = await workspaceFor(paseo, workspaceId);
  if (w.projectId !== null) return;
  if (!settings) throw new Error("设置无效，请打开 Tab Namer 设置修复。");
  if (localJobs.has(workspaceId) || localJobs.size >= 3)
    throw new Error("已有命名任务正在处理，请稍后重试。");
  localJobs.add(workspaceId);
  try {
    return await runRename(paseo, input, settings, w, onGenerating);
  } finally {
    localJobs.delete(workspaceId);
  }
}
