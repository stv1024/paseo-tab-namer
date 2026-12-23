import type { z } from "zod";
import {
  detailRpc,
  listRpc,
  type saveRpc,
  type startRpc,
} from "../shared/contracts";
import { runRename, saveTitle, workspaceDetail } from "../shared/rename";
import { GENERATION_BLOCKED } from "../shared/model";
import { hostSupportsToolFree } from "../shared/temporary";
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

async function localJob<T>(workspaceId: string, run: () => Promise<T>) {
  if (localJobs.has(workspaceId) || localJobs.size >= 3)
    throw new Error("已有命名任务正在处理，请稍后重试。");
  localJobs.add(workspaceId);
  try {
    return await run();
  } finally {
    localJobs.delete(workspaceId);
  }
}

export function saveProjectlessTitle(
  paseo: PaseoApi,
  input: z.infer<typeof saveRpc.input>,
  current?: () => boolean,
) {
  return localJob(input.workspaceId, () => saveTitle(paseo, input, current));
}

// Return undefined for a project-owned workspace so its job runs on the server.
export async function tryProjectlessRename(
  paseo: PaseoApi,
  input: z.infer<typeof startRpc.input>,
  settings: Settings | undefined,
) {
  if (
    input.kind !== "preview" &&
    (input.kind !== "candidate" || !hostSupportsToolFree(paseo))
  )
    throw new Error(GENERATION_BLOCKED);
  const { workspaceId } = input;
  const w = await workspaceFor(paseo, workspaceId);
  if (w.projectId !== null) return;
  if (!settings) throw new Error("设置无效，请打开 Tab Namer 设置修复。");
  return localJob(workspaceId, () => runRename(paseo, input, settings));
}
