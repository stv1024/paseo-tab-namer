import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
// No CLI here, so the helper agent is archived instead of deleted on the daemon.
process.env.PASEO_CLI = join(tmpdir(), "missing-paseo-cli.exe");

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
    { id: "b", name: "notes", title: null, project: "无项目" },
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
  [null, "无项目"],
  ["  ", "无项目"],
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
        `项目：${label}\n当前名称（仅供参考）：原名称`,
      ),
    );
    assert.doesNotMatch(job.result.prompt, /null|undefined/);
    assert.match(job.result.prompt, /修复登录重定向循环/);
    const local = await tryProjectlessRename(
      context.paseo as unknown as PaseoApi,
      { workspaceId: "w", scope: "latest", kind: "preview" },
      SettingsSchema.parse({}),
      () => assert.fail("preview must not generate"),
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

for (const scenario of [
  "success",
  "projectless",
  "model failure",
  "apply failure",
  "concurrent rename",
] as const) {
  test(`automatic apply: ${scenario}`, async () => {
    const handlers = new Map<
      string,
      (input: any, context: any) => Promise<any>
    >();
    const writes: string[] = [];
    let title = "原名称",
      requests = 0;
    const dispose = contribute({
      registerSettings: () => ({
        read: async () => ({
          status: "ready",
          values: SettingsSchema.parse({ provider: "claude", model: "haiku" }),
        }),
      }),
      handle: (contract: { name: string }, handler: any) =>
        handlers.set(contract.name, handler),
    } as unknown as PluginServerContext);
    const context = {
      paseo: {
        providers: { waitForReady: async () => ({ entries: [] }) },
        workspaces: {
          ref: () => ({
            refresh: async () => ({
              id: "w",
              name: "branch",
              title,
              projectId: scenario === "projectless" ? null : "p",
              projectDisplayName: scenario === "projectless" ? null : "Project",
            }),
            setTitle: async (next: string) => {
              if (scenario === "apply failure") throw new Error("write failed");
              writes.push(next);
              title = next;
            },
            agents: {
              create: async () => ({
                id: "helper",
                run: async (text: string) => {
                  requests++;
                  assert.match(
                    text,
                    scenario === "projectless"
                      ? /项目：无项目\n/
                      : /项目：Project\n/,
                  );
                  assert.doesNotMatch(text, /null|undefined/);
                  if (scenario === "concurrent rename")
                    title = "其他窗口的新名称";
                  return scenario === "model failure"
                    ? { status: "error", error: "unavailable", final: null }
                    : {
                        status: "idle",
                        lastMessage: `修复登录跳转 ${requests}`,
                        final: null,
                      };
                },
                archive: async () => {},
              }),
            },
          }),
        },
        agents: {
          list: async () => ({
            entries: [
              {
                agent: {
                  id: "n",
                  workspaceId: "w",
                  title: "Tab Namer",
                  labels: { "tab-namer": "generator" },
                },
              },
              { agent: { id: "a", workspaceId: "w", title: "session" } },
            ],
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
                    item: { type: "user_message", text: "修复登录跳转" },
                  },
                ],
              }),
            },
          }),
        },
      },
    };
    const run = async () => {
      const { jobId } = await handlers.get("rename.start")!(
        { workspaceId: "w", scope: "latest", kind: "generate" },
        context,
      );
      for (let i = 0; i < 100; i++) {
        const job = await handlers.get("rename.poll")!({ jobId }, context);
        if (job.status === "done" || job.status === "error") return job;
        await new Promise((r) => setTimeout(r, 5));
      }
      throw new Error("job did not finish");
    };
    try {
      if (scenario === "projectless") {
        const result = await tryProjectlessRename(
          context.paseo as unknown as PaseoApi,
          { workspaceId: "w", scope: "latest", kind: "generate" },
          SettingsSchema.parse({ provider: "claude", model: "haiku" }),
          () => {},
        );
        assert.equal(result?.title, title);
        assert.deepEqual(writes, ["修复登录跳转 1"]);
        return;
      }
      const job = await run();
      if (scenario === "success") {
        assert.equal(job.status, "done");
        assert.equal(title, job.result.title);
        assert.deepEqual(writes, ["修复登录跳转 1"]);
        const again = await run();
        assert.equal(again.status, "done");
        assert.equal(title, "修复登录跳转 2");
        assert.deepEqual(writes, ["修复登录跳转 1", "修复登录跳转 2"]);
      } else {
        assert.equal(job.status, "error");
        assert.equal(job.result, undefined);
        assert.deepEqual(writes, []);
        assert.equal(
          title,
          scenario === "concurrent rename" ? "其他窗口的新名称" : "原名称",
        );
        if (scenario === "apply failure")
          assert.match(job.error, /自动应用失败/);
        if (scenario === "concurrent rename")
          assert.match(job.error, /其他窗口/);
      }
    } finally {
      dispose();
    }
  });
}
