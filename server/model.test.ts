import assert from "node:assert/strict";
import { test } from "node:test";
import { listProviders, parseTitle } from "../shared/model";
import type { PaseoApi } from "../shared/types";

test("title parsing accepts plain and JSON names, rejects bad output", () => {
  assert.equal(parseTitle("“修复登录跳转”", 30), "修复登录跳转");
  assert.equal(parseTitle('{"title":"修复登录"}', 30), "修复登录");
  for (const text of ["", "a\nb", "x".repeat(31), "```标题```", "{bad json}"])
    assert.throws(() => parseTitle(text, 30));
});
test("provider list keeps enabled providers and selectable models", async () => {
  const paseo = {
    providers: {
      waitForReady: async () => ({
        entries: [
          {
            provider: "claude",
            label: "Claude",
            status: "ready",
            enabled: true,
            models: [
              { id: "haiku", label: "Haiku", isDefault: true },
              { id: "hidden", label: "Hidden", isSelectable: false },
            ],
          },
          { provider: "off", status: "ready", enabled: false, models: [] },
          {
            provider: "codex",
            status: "error",
            enabled: true,
            error: "未登录",
          },
        ],
      }),
    },
  } as unknown as PaseoApi;
  assert.deepEqual(await listProviders(paseo), [
    {
      id: "claude",
      label: "Claude",
      ready: true,
      error: null,
      models: [
        { id: "haiku", label: "Haiku", isDefault: true, thinkingOptions: [] },
      ],
    },
    { id: "codex", label: "codex", ready: false, error: "未登录", models: [] },
  ]);
});
