import { validateTitle } from "../shared/model";
import type { z } from "zod";
import type {
  PluginClientContext,
  PluginSubscriptionHandle,
} from "@getpaseo/plugin/client";
import { runSubscription, type pollRpc } from "../shared/contracts";

type Candidate = NonNullable<z.infer<typeof pollRpc.output>["result"]>;
type Result = { title: string; candidate?: Candidate };

// Owned by the submitted job, so closing the popover does not release the
// caller's connection while the helper is still running or being archived.
export async function streamRename(
  client: Pick<PluginClientContext, "subscribe">,
  jobId: string,
  onGenerating: () => void,
  timeoutMs: number,
  timedOut: string,
) {
  let handle: PluginSubscriptionHandle | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<Candidate>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error(timedOut)), timeoutMs);
      handle = client.subscribe(
        runSubscription,
        { jobId },
        (job) => {
          if (job.status === "generating") onGenerating();
          if (job.status === "error") reject(new Error(job.error));
          if (job.status === "done" && job.result) resolve(job.result);
        },
        { onClosed: ({ error }) => reject(error ?? new Error(timedOut)) },
      );
      handle.ready.catch(reject);
    });
  } finally {
    clearTimeout(timer);
    handle?.();
  }
}

export async function applyCandidate(
  candidate: Candidate,
  max: number,
  save: (title: string) => Promise<{ title: string }>,
): Promise<Result> {
  const title = validateTitle(candidate.title ?? "", max);
  return { ...(await save(title)), candidate };
}

export type Outcome =
  | { status: "pending"; message: string }
  | ({ status: "done" } & Result)
  | { status: "error"; message: string };

// One store per host contribution. Closing a surface only detaches its listener.
export class RenameJobs {
  private results = new Map<string, Outcome>();
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  read(key: string) {
    return this.results.get(key);
  }
  // Map insertion order follows submission. Only show jobs for visible targets.
  latest(workspace: string, agent?: string) {
    let latest: string | undefined;
    for (const [key, job] of this.results) {
      if (key !== workspace && key !== agent) continue;
      if (job.status === "pending") return key;
      latest = key;
    }
    return latest;
  }
  private publish(key: string, value: Outcome) {
    this.results.set(key, value);
    for (const listener of this.listeners) listener();
  }
  clear(key: string) {
    if (this.read(key)?.status !== "pending") this.results.delete(key);
  }
  async submit(
    key: string,
    message: string,
    run: (progress: (message: string) => void) => Promise<Result>,
  ) {
    if (this.read(key)?.status === "pending") return;
    const progress = (message: string) =>
      this.publish(key, { status: "pending", message });
    this.results.delete(key);
    progress(message);
    try {
      this.publish(key, { status: "done", ...(await run(progress)) });
    } catch (e) {
      this.publish(key, {
        status: "error",
        message: e instanceof Error ? e.message : String(e),
      });
    }
    for (const [id, value] of this.results) {
      if (this.results.size <= 64) break;
      if (id !== key && value.status !== "pending") this.results.delete(id);
    }
  }
}
