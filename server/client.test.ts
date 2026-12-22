import assert from "node:assert/strict";
import { test } from "node:test";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { registerButtons } from "../client/header";
import { RenameJobs } from "../client/jobs";

test("submitted rename survives detach, rejects duplicate and reports outcome by target", async () => {
  const jobs = new RenameJobs();
  const messages: string[] = [];
  const listen = () =>
    jobs.subscribe(() => {
      const state = jobs.read("A");
      if (state) messages.push(state.status);
    });
  const close = listen();
  let finish!: () => void;
  const reply = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const writes: string[] = [];
  const pending = jobs.submit("A", "reading", async (progress) => {
    await Promise.resolve();
    progress("generating");
    await reply;
    writes.push("A");
    return { title: "new" };
  });
  close();
  await Promise.resolve();
  assert.deepEqual(jobs.read("A"), {
    status: "pending",
    message: "generating",
  });
  jobs.clear("A");
  await jobs.submit("A", "duplicate", async () => {
    writes.push("duplicate");
    return { title: "wrong" };
  });
  assert.equal(jobs.read("B"), undefined);
  const detach = listen();
  finish();
  await pending;
  detach();
  assert.deepEqual(writes, ["A"]);
  assert.deepEqual(messages, ["pending", "done"]);
  assert.deepEqual(jobs.read("A"), { status: "done", title: "new" });
  await jobs.submit("B", "start", async () => {
    throw new Error("conflict");
  });
  assert.deepEqual(jobs.read("B"), { status: "error", message: "conflict" });
  assert.equal(jobs.read("A")?.status, "done");
});

test("popover only restores the workspace or its focused Agent", async () => {
  const jobs = new RenameJobs();
  await jobs.submit("W", "save", async () => ({ title: "workspace" }));
  await jobs.submit("A", "save", async () => ({ title: "agent" }));
  assert.equal(jobs.latest("W", "A"), "A");
  assert.equal(jobs.latest("W", "B"), "W");
  assert.equal(jobs.latest("W"), "W");
  assert.equal(jobs.latest("other", "B"), undefined);
  await jobs.submit("W", "again", async () => ({ title: "changed" }));
  assert.equal(jobs.latest("W", "A"), "W");
});

test("single header button survives duplicate upserts, stale pages, disposal and remount", async () => {
  const active = new Set<string>();
  let subscribed = false;
  let notify!: (update: unknown) => void;
  let resolve!: (page: unknown) => void;
  const client = {
    addHeaderButton({ id, workspaceId }: { id: string; workspaceId: string }) {
      const key = workspaceId + "/" + id;
      assert.equal(active.has(key), false);
      active.add(key);
      return {
        remove() {
          assert.ok(active.delete(key));
        },
      };
    },
    paseo: {
      workspaces: {
        subscribe(fn: typeof notify) {
          subscribed = true;
          notify = fn;
          return () => {
            subscribed = false;
          };
        },
        list: () =>
          new Promise((done) => {
            resolve = done;
          }),
      },
    },
  } as unknown as PluginClientContext;
  const mount = () =>
    registerButtons(client, () => {
      throw new Error("unexpected render");
    });
  const upsert = { kind: "upsert", workspace: { id: "w" } };
  const page = { entries: [{ id: "w" }], pageInfo: { hasMore: false } };
  const dispose = mount();
  notify(upsert);
  notify(upsert);
  assert.deepEqual([...active], ["w/tab-namer"]);
  notify({ kind: "remove", id: "w" });
  resolve(page);
  await Promise.resolve();
  assert.equal(active.size, 0);
  notify(upsert);
  dispose();
  assert.equal(subscribed, false);
  assert.equal(active.size, 0);
  const again = mount();
  notify(upsert);
  assert.equal(active.size, 1);
  again();
  resolve(page);
  await Promise.resolve();
  assert.equal(active.size, 0);
});
