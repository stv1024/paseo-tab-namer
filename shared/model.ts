import type { Provider } from "./contracts";
import type { Agent, PaseoApi } from "./types";

// Identify legacy naming agents so they are never read as user Tabs.
export const GENERATOR_LABEL = "tab-namer";
export const isGenerator = (agent: Agent) =>
  agent.labels?.[GENERATOR_LABEL] !== undefined;

export async function listProviders(
  paseo: PaseoApi,
  refresh = false,
): Promise<Provider[]> {
  if (refresh) await paseo.providers.refresh();
  const snapshot = await paseo.providers.waitForReady({ timeoutMs: 30000 });
  return snapshot.entries
    .filter((e) => e.enabled)
    .map((e) => ({
      id: e.provider,
      label: e.label ?? e.provider,
      ready: e.status === "ready",
      error: e.error ?? null,
      models: (e.models ?? [])
        .filter((m) => m.isSelectable !== false)
        .map((m) => ({
          id: m.id,
          label: m.label,
          isDefault: !!m.isDefault,
          thinkingOptions: (m.thinkingOptions ?? []).map((t) => ({
            id: t.id,
            label: t.label,
            isDefault: !!t.isDefault || t.id === m.defaultThinkingOptionId,
          })),
        })),
    }));
}

// Paseo 0.22.1 has no enforceable zero-tool mode. Approval prompts,
// read-only modes and empty MCP lists do not remove built-ins or host tools.
export const GENERATION_BLOCKED =
  "临时 Agent 不可用。请检查设置或手动改名。";

// A second gate for candidate text, independent of the runtime tool boundary.
// Never salvage a title from a tool envelope or mixed prose.
export function parseTitle(raw: string, max: number): string {
  const invalid = () => new Error("模型未返回有效的单行名称。请手动改名。");
  if (/[\r\n\u2028\u2029]/u.test(raw)) throw invalid();
  // Require exactly one title field, including no duplicate keys.
  if (!/^\{\s*"title"\s*:\s*"(?:[^"\\]|\\.)*"\s*\}$/u.test(raw.trim()))
    throw invalid();
  let title: string;
  try {
    title = JSON.parse(raw).title;
  } catch {
    throw invalid();
  }
  return validateTitle(title, max);
}

export function validateTitle(value: string, max: number): string {
  const title = value.trim();
  if (
    !title ||
    title.length > 120 ||
    Array.from(title).length > max ||
    /[\p{Cc}\p{Zl}\p{Zp}]/u.test(value)
  )
    throw new Error('名称必须是非空单行文本，且不能超过 ' + max + ' 个字符。');
  return title;
}
