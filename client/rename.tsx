import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View, Pressable } from "react-native";
import {
  usePaseo,
  useRpc,
  useSettings,
  type PluginHostProps,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import {
  pollRpc,
  saveRpc,
  startRpc,
  type Selection,
} from "../shared/contracts";
import { renameSettings } from "../shared/settings";
import { saveTitle } from "../shared/rename";
import { listWorkspaces, loadDetail, tryProjectlessRename } from "./workspaces";
import { Button, Choices, Field, Note } from "./ui";

type Detail = Awaited<ReturnType<typeof loadDetail>>;
type Stats = {
  budgetTokens: number;
  maxInputTokens: number;
  messages: number;
  sessions: number;
  truncated: boolean;
  warnings: string[];
};
export function RenameForm({
  workspaceId,
  theme,
  openSettings,
  initialAgentId,
}: PluginHostProps & {
  workspaceId: string;
  openSettings(): void;
  initialAgentId?: string;
}) {
  const preferences = useSettings(renameSettings);
  const paseo = usePaseo();
  const start = useRpc(startRpc),
    poll = useRpc(pollRpc),
    save = useRpc(saveRpc);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selection, setSelection] = useState<Selection>({
    workspaceId,
    scope: initialAgentId ? "selected" : "latest",
    agentId: initialAgentId,
  });
  const [scopeTouched, setScopeTouched] = useState(!!initialAgentId);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [usage, setUsage] = useState("");
  const [prompt, setPrompt] = useState("");
  const [previousTitle, setPreviousTitle] = useState("");
  const [showMore, setShowMore] = useState(false);
  // Until the user picks a scope, follow the saved default. Generating does
  // not need the workspace detail, so a click only waits for these settings.
  const scope =
    scopeTouched || preferences.status !== "ready"
      ? selection.scope
      : preferences.values.scope;
  const scopeReady = preferences.status !== "loading";
  const [queued, setQueued] = useState(false);
  useEffect(() => {
    if (queued && scopeReady) {
      setQueued(false);
      void act("generate");
    }
  }, [queued, scopeReady]);
  // A generation can finish before the first detail load does.
  const generated = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    void loadDetail(paseo, workspaceId)
      .then((d) => {
        if (!active) return;
        const title = generated.current;
        setDetail(title ? { ...d, workspace: { ...d.workspace, title } } : d);
        setTitle(title ?? d.workspace.title ?? d.workspace.name);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [paseo, workspaceId]);
  async function act(kind: "preview" | "generate" | "save" | "reload") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      if (kind === "reload") {
        const d = await loadDetail(paseo, workspaceId);
        setDetail(d);
        setTitle(d.workspace.title ?? d.workspace.name);
        setPreviousTitle("");
        setPrompt("");
        setStats(null);
      }
      if (kind === "preview" || kind === "generate") {
        const input = startRpc.input.parse({
          ...selection,
          scope,
          kind,
          ...(previousTitle ? { previousTitle } : {}),
        });
        const r = await execute(input);
        if (r && mounted.current) {
          setStats(r.stats);
          if (kind === "preview") {
            setPrompt(r.prompt ?? "");
            setUsage(`模型：${r.model}`);
            setNotice("输入已准备好，尚未调用模型。");
          } else {
            generated.current = r.title!;
            setTitle(r.title!);
            setDetail((current) =>
              current
                ? {
                    ...current,
                    workspace: { ...current.workspace, title: r.title! },
                  }
                : current,
            );
            setPreviousTitle(r.title!);
            setPrompt("");
            setUsage(
              `模型：${r.model}${r.inputTokens != null ? ` · 实际输入 ${r.inputTokens.toLocaleString()} tokens` : ""}${r.outputTokens != null ? ` · 输出 ${r.outputTokens} tokens` : ""}`,
            );
            setNotice(
              r.stats.truncated
                ? "已自动应用（上下文已截取）。"
                : "已自动应用。",
            );
          }
        }
      }
      if (kind === "save" && detail) {
        const input = saveRpc.input.parse({
          workspaceId,
          title: title.trim(),
          expectedTitle: detail.workspace.title,
        });
        const r = detail.projectless
          ? await saveTitle(paseo, input)
          : await save(input);
        setDetail({
          ...detail,
          workspace: { ...detail.workspace, title: r.title },
        });
        setTitle(r.title);
        setNotice("名称已保存。");
      }
    } catch (e) {
      if (mounted.current) {
        setError(e instanceof Error ? e.message : String(e));
        setNotice("");
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy("");
    }
  }
  async function execute(input: Parameters<typeof start>[0]) {
    if (!detail || detail.projectless) {
      setNotice("正在读取所选 Tab…");
      const result = await tryProjectlessRename(
        paseo,
        input,
        preferences.status === "ready" ? preferences.values : undefined,
        () => setNotice("上下文已准备好，正在等待模型…"),
      );
      if (result) return result;
    }
    const { jobId } = await start(input);
    const deadline = Date.now() + 8 * 60 * 1000;
    while (mounted.current) {
      const job = await poll({ jobId });
      if (!mounted.current) return;
      if (job.status === "error") throw new Error(job.error);
      if (job.status === "done" && job.result) return job.result;
      if (Date.now() > deadline)
        throw new Error("等待任务超时，请稍后重新打开。");
      setNotice(
        job.status === "reading"
          ? "正在读取所选 Tab…"
          : "上下文已准备好，正在等待模型…",
      );
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const c = theme.colors;
  const currentTitle = detail
    ? (detail.workspace.title ?? detail.workspace.name)
    : "";
  const edited = !!detail && !!title.trim() && title.trim() !== currentTitle;
  return (
    <View style={{ gap: 14, width: "100%" }}>
      {/* A large primary action at the very top, right under the header
          button that opens the popover, so the second click needs no aim. */}
      <Button
        theme={theme}
        large
        primary
        disabled={!!busy || queued || (!!detail && !detail.agents.length)}
        onPress={() => {
          if (scopeReady) void act("generate");
          else setQueued(true);
        }}
      >
        {busy === "generate" || queued
          ? "正在生成…"
          : previousTitle
            ? "再次生成"
            : "生成名称"}
      </Button>
      <Text
        numberOfLines={1}
        style={{ color: c.foregroundMuted, fontSize: 13, lineHeight: 20 }}
      >
        Tab Namer{detail ? ` · ${detail.workspace.project}` : ""}
      </Text>
      {detail ? (
        <>
          <Choices
            theme={theme}
            small
            disabled={!!busy || queued}
            value={scope}
            onChange={(scope) => {
              setScopeTouched(true);
              setSelection((s) => ({
                ...s,
                scope,
                agentId: s.agentId ?? detail.agents[0]?.id,
              }));
              setStats(null);
              setPrompt("");
              setPreviousTitle("");
            }}
            options={[
              { value: "latest", label: "最近 Tab" },
              { value: "all", label: `全部 Tab (${detail.agents.length})` },
              { value: "selected", label: "指定 Tab" },
            ]}
          />
          {scope === "selected" && (
            <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
              {detail.agents.map((a) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`选择 Tab ${a.title}`}
                  key={a.id}
                  disabled={!!busy}
                  onPress={() => {
                    setSelection((s) => ({ ...s, agentId: a.id }));
                    setPreviousTitle("");
                    setPrompt("");
                    setStats(null);
                  }}
                  style={{
                    padding: 10,
                    borderWidth: 1,
                    borderRadius: 6,
                    marginBottom: 6,
                    borderColor:
                      selection.agentId === a.id ? c.accent : c.border,
                  }}
                >
                  <Text style={{ color: c.foreground }}>{a.title}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <Field
            theme={theme}
            label="名称"
            value={title}
            onChange={setTitle}
            disabled={!!busy}
            onSubmit={() => {
              if (edited) void act("save");
            }}
            accessory={
              edited ? (
                <Button
                  theme={theme}
                  disabled={!!busy}
                  onPress={() => {
                    void act("save");
                  }}
                >
                  {busy === "save" ? "正在应用…" : "应用"}
                </Button>
              ) : undefined
            }
          />
        </>
      ) : null}
      {error ? (
        <View style={{ gap: 8, alignItems: "flex-start" }}>
          <Note theme={theme} error>
            {error}
          </Note>
          <Button
            theme={theme}
            small
            disabled={!!busy}
            onPress={() => {
              void act("reload");
            }}
          >
            {detail ? "刷新状态" : "重试"}
          </Button>
        </View>
      ) : (
        <Note theme={theme}>
          {notice ||
            (queued
              ? "正在准备…"
              : detail
                ? "生成后会直接应用新名称。"
                : "正在加载 workspace…")}
        </Note>
      )}
      {detail && showMore && (
        <View style={{ gap: 10 }}>
          {scope === "latest" && (
            <Note theme={theme}>
              最近 Tab：{detail.agents[0]?.title ?? "无 Tab"}
            </Note>
          )}
          <View style={{ alignItems: "flex-start" }}>
            <Button
              theme={theme}
              small
              disabled={!!busy || !scopeReady || !detail.agents.length}
              onPress={() => {
                void act("preview");
              }}
            >
              {busy === "preview" ? "正在读取…" : "预览输入"}
            </Button>
          </View>
          {stats && (
            <View
              style={{
                backgroundColor: c.surface1,
                padding: 12,
                borderRadius: 8,
                gap: 6,
              }}
            >
              <Note theme={theme}>
                保守预算 {stats.budgetTokens.toLocaleString()} /{" "}
                {stats.maxInputTokens.toLocaleString()}
              </Note>
              <Note theme={theme}>
                {stats.sessions} 个 Tab · 已读取 {stats.messages} 条文字消息 ·{" "}
                {stats.truncated
                  ? "已截取：保留开头和近期内容"
                  : "所选 Tab 文字完整纳入"}
              </Note>
              <Note theme={theme}>{usage}</Note>
              {stats.warnings.map((w, i) => (
                <Note key={i} theme={theme}>
                  {w}
                </Note>
              ))}
            </View>
          )}
          {!!prompt && (
            <View style={{ gap: 8 }}>
              <Note theme={theme}>
                以下为本次准备的输入。生成时会重新读取 Tab 中的最新内容。
              </Note>
              <ScrollView
                style={{
                  maxHeight: 260,
                  borderWidth: 1,
                  borderColor: c.border,
                  borderRadius: 8,
                }}
                nestedScrollEnabled
              >
                <Text
                  selectable
                  style={{
                    color: c.foregroundMuted,
                    fontSize: 12,
                    lineHeight: 18,
                    padding: 12,
                  }}
                >
                  {prompt}
                </Text>
              </ScrollView>
              <View style={{ alignItems: "flex-start" }}>
                <Button theme={theme} small onPress={() => setPrompt("")}>
                  收起预览
                </Button>
              </View>
            </View>
          )}
        </View>
      )}
      {/* Rarely used actions stay out of the way, at the bottom. */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          borderTopWidth: 1,
          borderTopColor: c.border,
          paddingTop: 8,
          marginHorizontal: -4,
        }}
      >
        {detail ? (
          <Button
            theme={theme}
            small
            ghost
            onPress={() => setShowMore((value) => !value)}
          >
            {showMore ? "收起" : "更多"}
          </Button>
        ) : (
          <View />
        )}
        <Button
          theme={theme}
          small
          ghost
          disabled={!!busy}
          onPress={openSettings}
        >
          设置
        </Button>
      </View>
    </View>
  );
}
export function RenameScreen(
  props: PluginScreenProps & { openSettings(): void },
) {
  const paseo = usePaseo();
  const [workspaces, setWorkspaces] = useState<Detail["workspace"][]>([]);
  const [selected, setSelected] = useState(props.params.workspaceId ?? "");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setSelected(props.params.workspaceId ?? "");
  }, [props.params.workspaceId]);
  useEffect(() => {
    let active = true;
    void listWorkspaces(paseo)
      .then((w) => {
        if (active) setWorkspaces(w);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [paseo, selected]);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: props.theme.colors.surface0 }}
      contentContainerStyle={{
        padding: props.layout.compact ? 16 : 28,
        gap: 18,
        maxWidth: 920,
        width: "100%",
      }}
    >
      {selected ? (
        <>
          <Button theme={props.theme} onPress={() => setSelected("")}>
            选择其他 workspace
          </Button>
          <RenameForm
            key={`${selected}:${selected === props.params.workspaceId ? (props.params.agentId ?? "") : ""}`}
            {...props}
            workspaceId={selected}
            initialAgentId={
              selected === props.params.workspaceId
                ? props.params.agentId
                : undefined
            }
          />
        </>
      ) : (
        <>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text
              style={{
                color: props.theme.colors.foreground,
                fontSize: 24,
                fontWeight: "700",
              }}
            >
              Tab Namer
            </Text>
            <Button theme={props.theme} onPress={props.openSettings}>
              设置
            </Button>
          </View>
          <Field
            theme={props.theme}
            label="搜索 workspace"
            value={query}
            onChange={setQuery}
          />
          {workspaces
            .filter((w) =>
              `${w.title ?? w.name} ${w.project}`
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((w) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                onPress={() => setSelected(w.id)}
                style={{
                  padding: 14,
                  gap: 5,
                  backgroundColor: props.theme.colors.surface1,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    color: props.theme.colors.foreground,
                    fontWeight: "600",
                  }}
                >
                  {w.title ?? w.name}
                </Text>
                <Note theme={props.theme}>{w.project}</Note>
              </Pressable>
            ))}
          {!!error && (
            <Note theme={props.theme} error>
              {error}
            </Note>
          )}
        </>
      )}
    </ScrollView>
  );
}
