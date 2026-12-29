import type { Settings } from "./settings";
import type { Agent, PaseoApi } from "./types";
import type { buildContext } from "./context";
import { GENERATION_BLOCKED, GENERATOR_LABEL, parseTitle } from "./model";

// Prefer the proposed getpaseo/paseo#10394 contract. On current hosts,
// deny permission requests and choose a restrictive advertised mode.
// These controls cannot block tools the provider executes without asking.
export type Launch = { toolFree: true } | { toolFree: false; modeId?: string };

export async function launchFor(
  paseo: PaseoApi,
  settings: Settings,
): Promise<Launch | null> {
  if (
    !settings.temporaryAgent ||
    !settings.provider ||
    settings.provider.includes("/") ||
    !settings.model ||
    !paseo.providers?.waitForReady
  )
    return null;
  const { entries } = await paseo.providers.waitForReady({ timeoutMs: 10000 });
  const p = entries.find(
    (p) =>
      p.enabled &&
      p.status === "ready" &&
      p.provider === settings.provider &&
      p.models?.some(
        (m) => m.id === settings.model && m.isSelectable !== false,
      ),
  );
  if (!p) return null;
  const actions = paseo.agents as { supportsToolFree?: () => boolean };
  if (
    actions.supportsToolFree?.() === true &&
    "supportsToolFree" in p &&
    p.supportsToolFree === true
  )
    return { toolFree: true };
  const modes =
    p.modes?.filter(
      (m) =>
        !("isUnattended" in m && m.isUnattended) && m.colorTier !== "dangerous",
    ) ?? [];
  const mode =
    modes.find((m) => m.id === "ask") ??
    modes.find((m) => m.colorTier === "safe") ??
    modes.find((m) => m.colorTier === "planning") ??
    modes.find((m) => m.id === "auto" && settings.provider === "codex");
  // Never leave OMP on its default full/yolo mode.
  if (settings.provider === "omp" && mode?.id !== "ask") return null;
  if (!mode && p.modes?.length) return null;
  return { toolFree: false, modeId: mode?.id };
}

function verifySnapshot(
  snapshot: Agent | null,
  id: string,
  workspaceId: string,
  settings: Settings,
  launch: Launch,
) {
  if (
    !snapshot ||
    (launch.toolFree &&
      (!("toolFree" in snapshot) || snapshot.toolFree !== true)) ||
    (!launch.toolFree &&
      launch.modeId !== undefined &&
      snapshot.currentModeId !== launch.modeId) ||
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
  launch: Launch,
  deadline = Infinity,
) {
  function remainingMs() {
    const ms = Math.min(settings.timeoutSeconds * 1000, deadline - Date.now());
    if (ms <= 0) throw new Error("命名请求超时，请重试。");
    return ms;
  }
  // Pass no history, titles or preferences until the helper identity and
  // requested mode have been checked. Never retry a failed tool-free launch.
  const toolPolicy = launch.toolFree
    ? { preapproved: [], toolFree: true as const }
    : { preapproved: [], unmatched: "deny" as const };
  remainingMs();
  const helper = await paseo.workspaces.ref(workspaceId).agents.create({
    background: true,
    title: "Tab Namer",
    labels: { [GENERATOR_LABEL]: "generator" },
    config: {
      provider: settings.provider + "/" + settings.model,
      ...(settings.thinkingOptionId
        ? { thinkingOptionId: settings.thinkingOptionId }
        : {}),
      ...(!launch.toolFree && launch.modeId ? { modeId: launch.modeId } : {}),
      systemPrompt: context.system,
      toolPolicy,
    },
  });
  try {
    if (
      launch.toolFree &&
      (!("toolFree" in helper) || helper.toolFree !== true)
    )
      throw new Error(GENERATION_BLOCKED);
    verifySnapshot(helper.current(), helper.id, workspaceId, settings, launch);
    const result = await helper.run(context.content, {
      timeoutMs: remainingMs(),
    });
    if (
      result.status !== "idle" ||
      result.error ||
      (launch.toolFree && (!("toolFree" in helper) || helper.toolFree !== true))
    )
      throw new Error("命名未正常完成，已停止。请手动改名。");
    verifySnapshot(result.final, helper.id, workspaceId, settings, launch);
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
