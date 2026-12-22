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

// The host Agent API has no enforceable zero-tool mode. Approval prompts,
// read-only modes and empty MCP lists do not remove built-ins or host tools.
export const GENERATION_BLOCKED =
  "当前 Paseo 接口无法禁用全部工具，已停用自动生成。请手动编辑名称并点「应用」，或在「更多」中预览输入。";

export function requirePreview(kind: string) {
  if (kind !== "preview") throw new Error(GENERATION_BLOCKED);
}

// A second gate for candidate text, independent of the runtime tool boundary.
// Never salvage a title from a tool envelope or mixed prose.
export function parseTitle(raw: string, max: number): string {
  const invalid = () => new Error("模型未返回有效的单行名称。请手动改名。");
  const controls = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
  if (controls.test(raw)) throw invalid();
  let title = raw.trim();
  if (title.startsWith("{")) {
    // Only a single JSON string field, including no duplicate keys.
    if (!/^\{\s*"title"\s*:\s*"(?:[^"\\]|\\.)*"\s*\}$/u.test(title))
      throw invalid();
    try {
      title = JSON.parse(title).title;
    } catch {
      throw invalid();
    }
  }
  if (controls.test(title)) throw invalid();
  title = title
    .trim()
    .replace(/^(?:"(.*)"|“(.*)”|「(.*)」)$/u, "$1$2$3")
    .trim();
  const text = title.normalize("NFKC");
  if (
    title.length > 120 ||
    Array.from(title).length > max ||
    !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._+#·/():—-]*$/u.test(text) ||
    /(?:tool[ _-]?(?:call|use|result)|function[ _-]?call|mcp[._:/]|(?:archive|delete|update|send|create)_(?:agent|workspace|message)|\w+\s*\()/iu.test(
      text,
    ) ||
    /^(?:请|帮我|麻烦|你|我|能否|可否|可以|是否|如何|怎么|为何|为什么|哪个|哪些|能不能|要不要|可不可以|应该|需要|马上|立即|现在|把|将|调用|执行|运行|归档|删除|发送|确认|好的|已(?:归档|执行|发送|调用|完成)|正在|工具调用|标题[: ]|名称[: ])/u.test(
      text,
    ) ||
    /(?:吗|呢|吧|么|好不好|可不可以)$/u.test(text) ||
    /^(?:please|can|could|would|will|should|do|does|is|are|what|why|when|where|how|who|which|i|let|archive|delete|remove|send|execute|run|call|invoke|paseo|bash|powershell|cmd)\b/iu.test(
      text,
    )
  )
    throw invalid();
  return title;
}
