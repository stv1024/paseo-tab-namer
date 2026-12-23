import type { Settings } from "./settings";
import type { Agent, PaseoApi } from "./types";
import type { buildContext } from "./context";
import { GENERATION_BLOCKED, GENERATOR_LABEL, parseTitle } from "./model";

// Optional contract proposed by getpaseo/paseo#10394. Never infer support from
// a version, provider name, approval mode or the absence of advertised tools.
export function hostSupportsToolFree(paseo: PaseoApi) {
  const actions = paseo.agents as
    | { supportsToolFree?: () => boolean }
    | undefined;
  return actions?.supportsToolFree?.() === true;
}

export async function canGenerate(paseo: PaseoApi, settings: Settings) {
  if (
    !hostSupportsToolFree(paseo) ||
    !settings.provider ||
    settings.provider.includes("/") ||
    !settings.model
  )
    return false;
  const { entries } = await paseo.providers.waitForReady({ timeoutMs: 10000 });
  return entries.some(
    (p) =>
      p.enabled &&
      p.status === "ready" &&
      p.provider === settings.provider &&
      "supportsToolFree" in p &&
      p.supportsToolFree === true &&
      p.models?.some(
        (m) => m.id === settings.model && m.isSelectable !== false,
      ),
  );
}

function verifySnapshot(
  snapshot: Agent | null,
  id: string,
  workspaceId: string,
  settings: Settings,
) {
  if (
    !snapshot ||
    !("toolFree" in snapshot) ||
    snapshot.toolFree !== true ||
    snapshot.id !== id ||
    snapshot.workspaceId !== workspaceId ||
    snapshot.provider !== settings.provider ||
    snapshot.model !== settings.model ||
    snapshot.labels?.[GENERATOR_LABEL] !== "generator" ||
    snapshot.background !== true ||
    snapshot.archivedAt ||
    snapshot.pendingPermissions.length
  )
    throw new Error(GENERATION_BLOCKED);
}

export async function generateTitle(
  paseo: PaseoApi,
  workspaceId: string,
  settings: Settings,
  context: ReturnType<typeof buildContext>,
) {
  if (!(await canGenerate(paseo, settings)))
    throw new Error(GENERATION_BLOCKED);
  // Pass no conversation, style preference, prior candidate or workspace name
  // until the returned handle AND the host snapshot confirm the tool policy.
  const toolPolicy = { preapproved: [], toolFree: true as const };
  const helper = await paseo.workspaces.ref(workspaceId).agents.create({
    background: true,
    title: "Tab Namer",
    labels: { [GENERATOR_LABEL]: "generator" },
    config: {
      provider: settings.provider + "/" + settings.model,
      ...(settings.thinkingOptionId
        ? { thinkingOptionId: settings.thinkingOptionId }
        : {}),
      systemPrompt: context.system,
      toolPolicy,
    },
  });
  try {
    if (!("toolFree" in helper) || helper.toolFree !== true)
      throw new Error(GENERATION_BLOCKED);
    verifySnapshot(helper.current(), helper.id, workspaceId, settings);
    const result = await helper.run(context.content, {
      timeoutMs: settings.timeoutSeconds * 1000,
    });
    if (result.status !== "idle" || result.error || helper.toolFree !== true)
      throw new Error("命名未正常完成，已停止。请手动改名。");
    verifySnapshot(result.final, helper.id, workspaceId, settings);
    // Reject mixed transcripts, including tool attempts followed by a valid title.
    const page = await helper.timeline.refetch({
      direction: "tail",
      limit: 100,
      projection: "canonical",
    });
    if (
      page.error ||
      page.hasOlder ||
      page.hasNewer ||
      page.staleCursor ||
      page.entries.some(
        ({ item }) =>
          ![
            "user_message",
            "assistant_message",
            "reasoning",
            "turn_started",
            "turn_completed",
          ].includes(item.type),
      )
    )
      throw new Error("命名记录不完整或包含工具请求，已停止。");
    const messages = page.entries.filter(
      ({ item }) => item.type === "assistant_message",
    );
    const answer = messages[0]?.item;
    const raw = result.lastMessage;
    if (
      messages.length !== 1 ||
      answer?.type !== "assistant_message" ||
      answer.text !== raw ||
      !raw?.trim().startsWith("{")
    )
      throw new Error("未收到唯一的 JSON 标题。请手动改名。");
    return {
      title: parseTitle(raw, settings.maxTitleChars),
      inputTokens: result.final?.lastUsage?.inputTokens ?? null,
      outputTokens: result.final?.lastUsage?.outputTokens ?? null,
    };
  } finally {
    // Archive only the newly created helper. A failure blocks applying the name.
    await helper.archive();
  }
}
