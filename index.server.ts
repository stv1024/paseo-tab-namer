import type {
  PluginHandlerContext,
  PluginServerContext,
} from "@getpaseo/plugin/server";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { readPreferences, renameSettings } from "./shared/settings";
import {
  candidateRpc,
  detailRpc,
  listRpc,
  modelsRpc,
  pollRpc,
  runSubscription,
  saveRpc,
  saveTabRpc,
  startRpc,
} from "./shared/contracts";
import { workspaceFor, workspaces, workspaceSummary } from "./shared/source";
import { saveTabTitle } from "./server/cli";
import { runRename, saveTitle, workspaceDetail } from "./shared/rename";
import type { PaseoApi } from "./shared/types";
import { listProviders, GENERATION_BLOCKED } from "./shared/model";

// Before Paseo 0.23 the handler context only carried paseo.
function caller(context: PluginHandlerContext) {
  const { account, origin } = context as {
    account?: { id: string };
    origin?: { sessionId?: string; agentId?: string };
  };
  return JSON.stringify([account?.id, origin?.sessionId, origin?.agentId]);
}

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(renameSettings);
  const read = async () => {
    const s = await settings.read();
    if (s.status !== "ready")
      throw new Error("设置无效，请打开 Tab Namer 设置修复。");
    return s.values;
  };
  server.handle(readPreferences, () => read());
  const busy = new Set<string>();
  type Input = z.infer<typeof startRpc.input>;
  type Reply = z.infer<typeof pollRpc.output>;
  type Job = { owner: string; expires: number } & (
    | { input: Input }
    | { reply: Reply }
  );
  const jobs = new Map<string, Job>();
  const expire = setInterval(() => {
    const now = Date.now();
    for (const [id, job] of jobs) if (now >= job.expires) jobs.delete(id);
  }, 60000);
  function lookup(jobId: string, context: PluginHandlerContext) {
    const job = jobs.get(jobId);
    if (!job || job.owner !== caller(context) || Date.now() >= job.expires)
      throw new Error("命名任务已过期或插件已重新加载，请重试。");
    return job;
  }
  function checkAvailable(workspaceId: string) {
    if (busy.has(workspaceId))
      throw new Error("此 workspace 正在处理命名请求，请等待完成。");
    if (busy.size >= 3)
      throw new Error("已有 3 个命名任务正在运行，请稍后重试。");
  }
  async function execute(
    input: Input,
    paseo: PaseoApi,
    options: Parameters<typeof runRename>[3],
  ): Promise<Reply> {
    checkAvailable(input.workspaceId);
    busy.add(input.workspaceId);
    try {
      const s = await read();
      if (input.kind === "candidate" && !s.temporaryAgent)
        throw new Error(GENERATION_BLOCKED);
      try {
        const result = await runRename(paseo, input, s, options);
        return { status: "done", result };
      } catch (e) {
        return {
          status: "error",
          error: e instanceof Error ? e.message : "命名失败。",
        };
      }
    } finally {
      busy.delete(input.workspaceId);
    }
  }
  async function start(
    input: Input,
    context: PluginHandlerContext,
    kind: "preview" | "candidate",
  ) {
    checkAvailable(input.workspaceId);
    if (
      input.kind !== kind ||
      (kind === "candidate" && !context.paseo.providers?.waitForReady)
    )
      throw new Error(GENERATION_BLOCKED);
    const jobId = randomUUID();
    const owner = caller(context);
    // A 0.23 RPC closes its caller client on return and times out after 30s.
    // Hand off only validated data. The subscription owns the entire operation.
    if (input.stream) {
      jobs.set(jobId, { owner, input, expires: Date.now() + 60000 });
      return { jobId, stream: true as const };
    }
    // Legacy callers cannot hold a subscription. Reserve time within the
    // host's 30s RPC limit for transcript validation and helper archival.
    const reply = await execute(input, context.paseo, {
      deadline: Date.now() + 20000,
    });
    jobs.set(jobId, { owner, reply, expires: Date.now() + 10 * 60 * 1000 });
    return { jobId };
  }
  server.handle(startRpc, (input, context) => start(input, context, "preview"));
  server.handle(candidateRpc, (input, context) =>
    start(input, context, "candidate"),
  );
  server.handle(runSubscription, async ({ jobId }, context) => {
    const job = lookup(jobId, context);
    if (!("input" in job)) throw new Error("命名任务已完成。");
    // Auto-resubscription after a disconnect must never launch a second agent.
    jobs.delete(jobId);
    const reply = await execute(job.input, context.paseo, {
      onGenerating: async () => {
        await context.push({ status: "generating" });
        if (context.signal.aborted) throw new Error("命名任务已取消。");
      },
    });
    await context.push(reply);
  });
  server.handle(pollRpc, async ({ jobId }, context) => {
    const job = lookup(jobId, context);
    if (!("reply" in job)) throw new Error("命名任务尚未开始。");
    return job.reply;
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
