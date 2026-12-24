import assert from "node:assert/strict";
import { test } from "node:test";
import contribute from "../index.server";
import {
  listWorkspaces,
  loadDetail,
  saveProjectlessTitle,
  tryProjectlessRename,
} from "../client/workspaces";
import { detailRpc, listRpc } from "../shared/contracts";
import { SettingsSchema } from "../shared/settings";
import type { PaseoApi } from "../shared/types";
import type { PluginServerContext } from "@getpaseo/plugin/server";

function registerHandlers() {
  const handlers = new Map<
    string,
    (input: any, context: any) => Promise<any>
  >();
  const server = {
    registerSettings: () => ({
      read: async () => ({
        status: "ready",
        revision: "one",
        values: SettingsSchema.parse({}),
      }),
    }),
    handle: (contract: { name: string }, handler: any) =>
      handlers.set(contract.name, handler),
    on: () => () => {},
  } as unknown as PluginServerContext;
  const dispose = contribute(server);
  return { handlers, dispose };
}

test("mixed workspace list and details keep project labels and isolate Tabs", async (t) => {
  const { handlers, dispose } = registerHandlers();
  t.after(dispose);
  const entries = [
    { id: "a", name: "main", projectId: "p", projectDisplayName: "Project" },
    { id: "b", name: "notes", projectId: null, projectDisplayName: null },
  ];
  const context = {
    paseo: {
      workspaces: {
        list: async () => ({ entries, pageInfo: {} }),
        ref: (id: string) => ({
          refresh: async () => entries.find((w) => w.id === id),
        }),
      },
      agents: {
        list: async () => ({
          entries: entries.map(({ id }) => ({
            agent: {
              id: `tab-${id}`,
              workspaceId: id,
              updatedAt: "2026-12-21",
            },
          })),
          pageInfo: {},
        }),
      },
    },
  };
  const list = listRpc.output.parse(
    await handlers.get(listRpc.name)!({}, context),
  );
  assert.deepEqual(list, [
    { id: "a", name: "main", title: null, project: "Project" },
    { id: "b", name: "notes", title: null, project: "" },
  ]);
  const app = context.paseo as unknown as PaseoApi;
  assert.deepEqual(await listWorkspaces(app), list);
  for (const workspace of list) {
    const detail = detailRpc.output.parse(
      await handlers.get(detailRpc.name)!(
        { workspaceId: workspace.id },
        context,
      ),
    );
    assert.deepEqual(detail.workspace, workspace);
    assert.deepEqual(await loadDetail(app, workspace.id), {
      ...detail,
      projectless: workspace.id === "b",
    });
    assert.deepEqual(
      detail.agents.map((a) => a.id),
      [`tab-${workspace.id}`],
    );
  }
});

test("a pending Workspace save excludes competing saves and generation", async (t) => {
  const { handlers, dispose } = registerHandlers();
  t.after(dispose);
  let title = "before";
  const context = {
    paseo: {
      workspaces: {
        ref: () => ({
          refresh: async () => ({ id: "w", title }),
          setTitle: async (name: string) => {
            title = name;
          },
        }),
      },
    },
  };
  const input = { workspaceId: "w", title: "first", expectedTitle: title };
  const first = handlers.get("rename.save")!(input, context);
  const competing = ["rename.save-tab", "rename.save", "rename.start"].map(
    (method) =>
      assert.rejects(
        handlers.get(method)!({ ...input, title: "second" }, context),
        /正在处理/,
      ),
  );
  await Promise.all([first, ...competing]);
  assert.equal(title, "first");

  const app = context.paseo as unknown as PaseoApi;
  const next = { ...input, expectedTitle: title, title: "second" };
  const cancelled = saveProjectlessTitle(app, next, () => false);
  await Promise.all([
    assert.rejects(cancelled, /目标已切换/),
    assert.rejects(
      saveProjectlessTitle(app, next, () => true),
      /正在处理/,
    ),
  ]);
  assert.equal(title, "first");
  await saveProjectlessTitle(app, next, () => true);
  assert.equal(title, "second");
});

for (const [projectDisplayName, label] of [
  ["Project", "Project"],
  ["无项目", "无项目"],
  [null, ""],
  ["  ", ""],
] as const) {
  test(`preview and guarded save with project ${JSON.stringify(projectDisplayName)}`, () =>
    checkPreviewAndSave(projectDisplayName, label));
}

async function checkPreviewAndSave(
  projectDisplayName: string | null,
  label: string,
) {
  const { handlers, dispose } = registerHandlers();
  const writes: string[] = [];
  let currentTitle = "原名称";
  const workspace = () => ({
    id: "w",
    name: "branch",
    title: currentTitle,
    projectId: projectDisplayName === null ? null : "p",
    projectDisplayName,
  });
  const context = {
    paseo: {
      workspaces: {
        list: async () => ({ entries: [workspace()], pageInfo: {} }),
        ref: () => ({
          refresh: async () => workspace(),
          setTitle: async (title: string) => {
            writes.push(title);
            currentTitle = title;
          },
        }),
      },
      agents: {
        list: async () => ({
          entries: [{ agent: { id: "a", workspaceId: "w", title: "session" } }],
          pageInfo: {},
        }),
        ref: () => ({
          timeline: {
            refetch: async () => ({
              error: null,
              hasOlder: false,
              entries: [
                {
                  seqStart: 1,
                  item: { type: "user_message", text: "修复登录重定向循环" },
                },
              ],
            }),
          },
        }),
      },
    },
  };
  try {
    const list = listRpc.output.parse(
      await handlers.get(listRpc.name)!({}, context),
    );
    assert.deepEqual(list, [
      { id: "w", name: "branch", title: "原名称", project: label },
    ]);
    const { jobId } = await handlers.get("rename.start")!(
      { workspaceId: "w", scope: "latest", kind: "preview" },
      context,
    );
    let job;
    for (let i = 0; i < 100; i++) {
      job = await handlers.get("rename.poll")!({ jobId }, context);
      if (job.status === "done" || job.status === "error") break;
      await new Promise((r) => setTimeout(r, 5));
    }
    assert.equal(job.status, "done");
    assert.ok(
      job.result.prompt.includes(
        JSON.stringify({ project: label, name: "原名称" }),
      ),
    );
    assert.doesNotMatch(job.result.prompt, /null|undefined/);
    assert.match(job.result.prompt, /修复登录重定向循环/);
    const local = await tryProjectlessRename(
      context.paseo as unknown as PaseoApi,
      { workspaceId: "w", scope: "latest", kind: "preview" },
      SettingsSchema.parse({}),
    );
    assert.deepEqual(
      local,
      projectDisplayName === null ? job.result : undefined,
    );
    assert.deepEqual(writes, []);
    await assert.rejects(
      handlers.get("rename.save")!(
        { workspaceId: "w", title: "新名称", expectedTitle: "过期名称" },
        context,
      ),
      /其他窗口/,
    );
    assert.deepEqual(writes, []);
    assert.deepEqual(
      await handlers.get("rename.save")!(
        { workspaceId: "w", title: "新名称", expectedTitle: "原名称" },
        context,
      ),
      { title: "新名称" },
    );
    assert.deepEqual(writes, ["新名称"]);
  } finally {
    dispose();
  }
}
