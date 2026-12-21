import assert from "node:assert/strict";
import { test } from "node:test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { observeFocus } from "../client/focus";
import { saveTabRpc, saveRpc, startRpc } from "../shared/contracts";
import { SettingsSchema } from "../shared/settings";
import { runRename } from "../shared/rename";
import type { PaseoApi, Workspace } from "../shared/types";
import { saveTabTitle } from "./cli";

test("focused panel is authoritative, never activity, tab IDs or other panel params", () => {
  let focusedTabId = "opaque";
  let notify: (() => void) | undefined;
  const layout = {
    get: () => ({
      focusedTabId,
      tabs: [
        { id: "agent_A", panelId: "paseo/agent", params: { agentId: "B" } },
        { id: "opaque", panelId: "paseo/agent", params: { agentId: "A" } },
        { id: "file", panelId: "paseo/file", params: { agentId: "B" } },
      ],
    }),
    subscribe(fn: () => void) {
      notify = fn;
      return () => {
        notify = undefined;
      };
    },
  };
  const focus = observeFocus({ workspaceLayout: () => layout }, "w");
  assert.equal(focus.read(), "A");
  const seen: unknown[] = [];
  const dispose = focus.subscribe(() => seen.push(focus.read()));
  for (const id of ["agent_A", "file", "missing", "opaque"]) {
    focusedTabId = id;
    notify?.();
  }
  dispose();
  assert.deepEqual(seen, ["B", null, null, "A"]);
  assert.equal(notify, undefined);
  assert.equal(observeFocus({}, "w").read(), null);
});

const selection = {
  workspaceId: "w",
  agentId: "A",
  target: "tab",
  scope: "selected",
  kind: "candidate",
} as const;
const request = {
  workspaceId: "w",
  agentId: "A",
  title: '导出 "日历" & 50%',
  expectedTitle: "old",
};

test("invalid source/target combinations cannot trigger Workspace writes", () => {
  for (const patch of [
    { scope: "all" },
    { scope: "latest" },
    { agentId: undefined },
    { kind: "generate" },
  ])
    assert.equal(
      startRpc.input.safeParse({ ...selection, ...patch }).success,
      false,
    );
  assert.equal(saveRpc.input.safeParse(request).success, false);
  for (const patch of [
    { agentId: "--host" },
    { title: "X\nY" },
    { title: " " },
    { title: "x".repeat(121) },
  ])
    assert.equal(
      saveTabRpc.input.safeParse({ ...request, ...patch }).success,
      false,
    );
});

for (const projectId of ["p", null]) {
  test(`Tab preview and generation use only A, never apply from the job (project ${projectId})`, async () => {
    const w = {
      id: "w",
      name: "private-workspace",
      projectId,
      projectDisplayName: "private-project",
    } as Workspace;
    const seen: string[] = [];
    const api = {
      workspaces: {
        ref: () => ({
          refresh: async () => w,
          setTitle: async () => assert.fail("Workspace write"),
          agents: {
            create: async () => ({
              archive: async () => {},
              run: async (prompt: string) => {
                seen.push(prompt);
                return { status: "idle", lastMessage: "candidate" };
              },
            }),
          },
        }),
      },
      agents: {
        list: async () => ({
          entries: ["B", "A"].map((id) => ({
            agent: { id, title: "title-" + id, workspaceId: "w" },
          })),
          pageInfo: {},
        }),
        ref: (id: string) => ({
          timeline: {
            refetch: async () => {
              assert.equal(id, "A");
              return {
                entries: [
                  {
                    seqStart: 1,
                    item: { type: "user_message", text: "AlphaOnly" },
                  },
                ],
              };
            },
          },
        }),
      },
    } as unknown as PaseoApi;
    const settings = SettingsSchema.parse({
      provider: "mock",
      model: "test",
      thinkingOptionId: "low",
    });
    const preview = await runRename(
      api,
      { ...selection, kind: "preview" },
      settings,
      w,
      () => assert.fail(),
    );
    assert.match(preview.prompt!, /AlphaOnly/);
    assert.doesNotMatch(preview.prompt!, /title-B|private-|为工作区生成/);
    const result = await runRename(api, selection, settings, w, () => {});
    assert.deepEqual(seen, [preview.prompt]);
    assert.equal(result.title, "candidate");
  });
}

process.env.PASEO_CLI = join(tmpdir(), "test-cli");
process.env.PASEO_HOME = tmpdir();
const api = {
  agents: { ref: () => ({ address: { serverId: "host", agentId: "A" } }) },
} as unknown as PaseoApi;
for (const scenario of [
  "success",
  "host",
  "prefix",
  "foreign workspace",
  "archived",
  "generator",
  "other title",
  "missing",
  "malformed",
  "failure",
  "bad response",
  "bad readback",
]) {
  test(`guarded CLI save: ${scenario}`, async () => {
    let writes = 0;
    const exec = async (cmd: string, args: string[]) => {
      assert.equal(cmd, process.env.PASEO_CLI);
      assert.deepEqual(args.slice(0, 2), ["--home", tmpdir()]);
      const json = (r: unknown) => ({ stdout: JSON.stringify(r), stderr: "" });
      switch (args[2]) {
        case "status":
          return json({
            serverId: scenario === "host" ? "other" : "host",
            home: tmpdir(),
          });
        case "ls":
          return json(
            scenario === "missing"
              ? []
              : scenario === "malformed"
                ? {}
                : [
                    {
                      id: scenario === "prefix" ? "ABC" : "A",
                      workspaceId:
                        scenario === "foreign workspace" ? "other" : "w",
                      name:
                        scenario === "other title"
                          ? "external"
                          : writes && scenario !== "bad readback"
                            ? request.title
                            : "old",
                      archivedAt: scenario === "archived" ? "yes" : null,
                      labels:
                        scenario === "generator"
                          ? { "tab-namer": "generator" }
                          : {},
                    },
                  ],
          );
        case "agent":
          writes++;
          assert.deepEqual(args.slice(2), [
            "agent",
            "update",
            "A",
            "--name",
            request.title,
            "--json",
          ]);
          if (scenario === "failure") throw new Error("timeout");
          return json({
            agentId: scenario === "bad response" ? "B" : "A",
            name: request.title,
          });
        default:
          throw new Error("unexpected CLI call");
      }
    };
    const saving = saveTabTitle(api, request, exec);
    if (scenario === "success")
      assert.deepEqual(await saving, { title: request.title });
    else await assert.rejects(saving, /CLI|核实|其他窗口/);
    assert.equal(
      writes,
      ["success", "failure", "bad response", "bad readback"].includes(scenario)
        ? 1
        : 0,
    );
  });
}
