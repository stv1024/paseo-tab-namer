import type { PluginServerContext } from "@getpaseo/plugin/server";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { renameSettings } from "./shared/settings";
import {
  candidateRpc,
  detailRpc,
  listRpc,
  modelsRpc,
  pollRpc,
  saveRpc,
  saveTabRpc,
  startRpc,
} from "./shared/contracts";
import { workspaceFor, workspaces, workspaceSummary } from "./shared/source";
import { saveTabTitle } from "./server/cli";
import { runRename, saveTitle, workspaceDetail } from "./shared/rename";
import type { PaseoApi } from "./shared/types";
import { listProviders, GENERATION_BLOCKED } from "./shared/model";

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(renameSettings);
  const read = async () => {
    const s = await settings.read();
    if (s.status !== "ready")
      throw new Error("设置无效，请打开 Tab Namer 设置修复。");
    return s.values;
  };
  const busy = new Set<string>();
  type Job = z.infer<typeof pollRpc.output> & { createdAt: number };
  const jobs = new Map<string, Job>();
  const expire = setInterval(() => {
    const now = Date.now();
    for (const [id, job] of jobs)
      if (
        now - job.createdAt > 10 * 60 * 1000 &&
        ["done", "error"].includes(job.status)
      )
        jobs.delete(id);
  }, 60000);
  async function start(
    input: z.infer<typeof startRpc.input>,
    paseo: PaseoApi,
    kind: "preview" | "candidate",
  ) {
    const now = Date.now();
    for (const [id, job] of jobs)
      if (now - job.createdAt > 10 * 60 * 1000) jobs.delete(id);
    if (busy.has(input.workspaceId))
      throw new Error("此 workspace 正在处理命名请求，请等待完成。");
    if (busy.size >= 3)
      throw new Error("已有 3 个命名任务正在运行，请稍后重试。");
    if (
      input.kind !== kind ||
      (kind === "candidate" && !paseo.providers?.waitForReady)
    )
      throw new Error(GENERATION_BLOCKED);
    const s = await read();
    if (kind === "candidate" && !s.temporaryAgent)
      throw new Error(GENERATION_BLOCKED);
    if (busy.has(input.workspaceId) || busy.size >= 3)
      throw new Error("已有命名任务正在处理，请稍后重试。");
    busy.add(input.workspaceId);
    const jobId = randomUUID();
    const job: Job = { status: "reading", createdAt: now };
    jobs.set(jobId, job);
    void (async () => {
      try {
        job.result = await runRename(paseo, input, s, () => {
          job.status = "generating";
        });
        job.status = "done";
      } catch (e) {
        job.status = "error";
        job.error = e instanceof Error ? e.message : "命名失败。";
      } finally {
        busy.delete(input.workspaceId);
      }
    })();
    return { jobId };
  }
  server.handle(startRpc, (input, { paseo }) => start(input, paseo, "preview"));
  server.handle(candidateRpc, (input, { paseo }) =>
    start(input, paseo, "candidate"),
  );
  server.handle(pollRpc, async ({ jobId }) => {
    const job = jobs.get(jobId);
    if (!job) throw new Error("命名任务已过期或插件已重新加载，请重试。");
    return job;
  });
  server.handle(listRpc, async (_, { paseo }) =>
    (await workspaces(paseo)).map(workspaceSummary),
  );
  server.handle(detailRpc, async ({ workspaceId }, { paseo }) =>
    workspaceDetail(paseo, await workspaceFor(paseo, workspaceId)),
  );
  async function write(
    workspaceId: string,
    apply: () => Promise<{ title: string }>,
  ) {
    if (busy.has(workspaceId))
      throw new Error("此 workspace 正在处理命名请求，请等待完成。");
    busy.add(workspaceId);
    try {
      return await apply();
    } finally {
      busy.delete(workspaceId);
    }
  }
  server.handle(saveRpc, (input, { paseo }) =>
    write(input.workspaceId, () => saveTitle(paseo, input)),
  );
  server.handle(saveTabRpc, (input, { paseo }) =>
    write(input.workspaceId, () => saveTabTitle(paseo, input)),
  );
  server.handle(modelsRpc, ({ refresh }, { paseo }) =>
    listProviders(paseo, refresh),
  );
  return () => {
    clearInterval(expire);
    jobs.clear();
    busy.clear();
  };
}
