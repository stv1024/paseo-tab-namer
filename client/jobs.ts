import type { z } from "zod";
import type { pollRpc } from "../shared/contracts";

type Candidate = NonNullable<z.infer<typeof pollRpc.output>["result"]>;
type Result = { title: string; candidate?: Candidate };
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
