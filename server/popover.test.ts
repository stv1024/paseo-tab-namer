import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import React from "react";
import { RenameJobs } from "../client/jobs";
import { SettingsSchema } from "../shared/settings";

const load = createRequire(process.cwd() + "/package.json");
const { act, create } = load("react-test-renderer");
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const code = buildSync({
  entryPoints: ["client/rename.tsx"],
  bundle: true,
  write: false,
  platform: "node",
  packages: "external",
  format: "cjs",
  jsx: "automatic",
}).outputFiles[0].text;

async function mount(mode = "loading", focus: string | null = "a") {
  const jobs = new RenameJobs();
  const settings = SettingsSchema.parse({
    temporaryAgent: mode !== "manual",
    provider: "fixture",
    model: "mock",
    scope: "all",
    titleLanguage: "en",
  });
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const agent = { id: "a", workspaceId: "w", title: "First", updatedAt: "now" };
  const calls: any[] = [];
  let reads = 0;
  const paseo = {
    workspaces: {
      ref: () => ({
        refresh: async () => {
          reads++;
          if (mode !== "slowModel") await ready;
          return { id: "w", projectId: "p", title: "Group", name: "Group" };
        },
      }),
    },
    agents: {
      list: async () => ({
        entries: mode === "missing" ? [] : [{ agent }],
        pageInfo: {},
      }),
      ref: () => ({ refresh: async () => ({ agent }) }),
    },
    providers: {
      waitForReady: async () => {
        await ready;
        return {
          entries: [
            {
              provider: "fixture",
              enabled: true,
              status: "ready",
              models: [{ id: "mock" }],
            },
          ],
        };
      },
    },
  };
  const mocks: Record<string, unknown> = {
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Button",
      TextInput: "Input",
      ScrollView: "Scroll",
    },
    "@getpaseo/plugin/client": {
      defineTranslations: ({ resources }: any) => resources.en,
      useTranslation: (strings: any) => ({
        locale: "en",
        t: (key: string) => strings[key],
      }),
      usePaseo: () => paseo,
      useSettings: () =>
        mode === "ready" || mode === "manual" || mode === "slowModel"
          ? { status: "ready", values: settings }
          : { status: "loading" },
      useRpc:
        ({ name }: any) =>
        async (input: any) => {
          calls.push({ name, ...input });
          switch (name) {
            case "rename.preferences":
              await ready;
              return mode === "lateManual"
                ? { ...settings, temporaryAgent: false }
                : settings;
            case "rename.temporary-candidate":
              return { jobId: "job" };
            case "rename.poll":
              return {
                status: "done",
                result: { title: "Updated", language: "en" },
              };
            case "rename.save-tab":
              agent.title = input.title;
              return { title: input.title };
            case "rename.save":
              return { title: input.title };
            default:
              throw Error(name);
          }
        },
    },
  };
  const mod = { exports: {} as any };
  new Function("module", "require", code)(
    mod,
    (k: string) => mocks[k] ?? load(k),
  );
  let tree: any;
  await act(async () => {
    tree = create(
      React.createElement(mod.exports.RenameForm, {
        client: {},
        workspaceId: "w",
        theme: { colors: {} },
        jobs,
        focus: { agentId: focus, read: () => focus },
      }),
    );
  });
  const button = (target: string) =>
    tree.root.findByProps({ accessibilityLabel: "Rename " + target }).props;
  return {
    button,
    jobs,
    calls,
    reads: () => reads,
    switchTab: () => {
      focus = "b";
    },
    close: async () => act(async () => tree.unmount()),
    finish: async () =>
      act(async () => {
        release();
        await new Promise((r) => setImmediate(r));
      }),
  };
}

for (const target of ["Workspace", "Agent"]) {
  test(
    target +
      " accepts a cold click, survives close and applies once to the original target",
    async () => {
      const ui = await mount();
      const b = ui.button(target);
      const other = ui.button(target === "Agent" ? "Workspace" : "Agent");
      assert.equal(b.disabled, false);
      await act(async () => {
        b.onPress();
        b.onPress();
        other.onPress();
      });
      const key = JSON.stringify(["w", target === "Agent" ? "a" : null]);
      assert.equal(ui.jobs.read(key)?.status, "pending");
      ui.switchTab();
      await ui.close();
      await ui.finish();
      assert.equal(ui.jobs.read(key)?.status, "done");
      assert.equal(ui.reads(), 1);
      const candidates = ui.calls.filter(
        (x) => x.name === "rename.temporary-candidate",
      );
      assert.equal(candidates.length, 1);
      assert.equal(
        candidates[0].scope,
        target === "Agent" ? "selected" : "all",
      );
      const writes = ui.calls.filter((x) => x.name.startsWith("rename.save"));
      assert.equal(writes.length, 1);
      assert.equal(writes[0].agentId, target === "Agent" ? "a" : undefined);
      assert.equal(
        writes[0].expectedTitle,
        target === "Agent" ? "First" : "Group",
      );
    },
  );
}
for (const mode of ["missing", "lateManual", "ready"]) {
  test("immediate Agent click with " + mode, async () => {
    const ui = await mount(mode);
    const b = ui.button("Agent");
    assert.equal(b.disabled, false);
    await act(async () => b.onPress());
    await ui.close();
    await ui.finish();
    assert.equal(
      ui.jobs.read(JSON.stringify(["w", "a"]))?.status,
      mode === "ready" ? "done" : "error",
    );
    assert.equal(
      ui.calls.filter((x) => x.name === "rename.temporary-candidate").length,
      mode === "ready" ? 1 : 0,
    );
  });
}
test("manual mode and missing focus stay disabled", async () => {
  const manual = await mount("manual");
  assert.ok(
    manual.button("Workspace").disabled && manual.button("Agent").disabled,
  );
  await manual.close();
  const ui = await mount("loading", null);
  assert.equal(ui.button("Agent").disabled, true);
  assert.equal(ui.button("Workspace").disabled, false);
  await ui.close();
});

test("model discovery alone never locks the action and stale focus cannot submit", async () => {
  const ui = await mount("slowModel");
  const b = ui.button("Agent");
  assert.equal(b.disabled, false);
  ui.switchTab();
  await act(async () => b.onPress());
  assert.deepEqual(ui.calls, []);
  await ui.close();
  await ui.finish();
});
