import type { RenameJobs, Outcome } from "./jobs";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
  saveTabRpc,
  startRpc,
  type Selection,
} from "../shared/contracts";
import { renameSettings } from "../shared/settings";
import { isGenerator } from "../shared/model";
import {
  listWorkspaces,
  loadDetail,
  tryProjectlessRename,
  saveProjectlessTitle,
} from "./workspaces";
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
type Props = PluginHostProps & {
  workspaceId: string;
  openSettings(): void;
  jobs: RenameJobs;
  agent?: boolean;
  initialAgentId?: string;
  focus?: { agentId: string | null; read(): string | null };
};

export function RenameForm(props: Props) {
  const { jobs, workspaceId, agent, focus } = props;
  const tabId = agent ? focus?.agentId : undefined;
  const id = JSON.stringify([workspaceId, tabId]);
  // The pending view replaces Editor. Keep the user's source for another generation.
  const [source, setSource] = useState<Selection>();
  const job = useSyncExternalStore(jobs.subscribe, () => jobs.read(id));
  if (agent && !tabId)
    return <Note theme={props.theme}>请先聚焦一个可用的 Agent。</Note>;
  if (job?.status === "pending")
    return (
      <View style={{ gap: 10 }}>
        <Note theme={props.theme}>
          {tabId ? "当前 Agent" : "Workspace"} · {job.message}
        </Note>
        <Note theme={props.theme}>可关闭弹窗，任务会在后台继续。</Note>
      </View>
    );
  return (
    <Editor
      key={id}
      {...props}
      tabId={tabId || undefined}
      id={id}
      outcome={job}
      source={source}
      remember={setSource}
    />
  );
}

function Editor({
  workspaceId,
  theme,
  openSettings,
  initialAgentId,
  focus,
  tabId,
  jobs,
  id,
  outcome,
  source,
  remember,
}: Props & {
  tabId?: string;
  id: string;
  outcome?: Outcome;
  source?: Selection;
  remember(source: Selection): void;
}) {
  const preferences = useSettings(renameSettings);
  const paseo = usePaseo();
  const start = useRpc(startRpc),
    poll = useRpc(pollRpc),
    save = useRpc(saveRpc),
    saveTab = useRpc(saveTabRpc);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  // Gate submission and UI updates only. The job owns the captured IDs and title.
  const current = () =>
    mounted.current && (!focus || focus.agentId === focus.read());
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selection, setSelection] = useState<Selection>(
    source ?? {
      workspaceId,
      scope: initialAgentId ? "selected" : "latest",
      agentId: initialAgentId,
    },
  );
  const [scopeTouched, setScopeTouched] = useState(
    !!source || !!initialAgentId,
  );
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [usage, setUsage] = useState("");
  const [prompt, setPrompt] = useState("");
  const [previousTitle, setPreviousTitle] = useState("");
  const [showMore, setShowMore] = useState(false);
  const scope =
    scopeTouched || preferences.status !== "ready"
      ? selection.scope
      : preferences.values.scope;
  const scopeReady = preferences.status !== "loading";
  const tab = detail?.agents.find((a) => a.id === tabId);
  const expectedTitle = tabId ? tab?.rawTitle : detail?.workspace.title;
  const currentTitle = tabId
    ? tab?.title
    : (expectedTitle ?? detail?.workspace.name);
  const edited = !!detail && !!title.trim() && title.trim() !== currentTitle;
  useLayoutEffect(() => {
    mounted.current = true;
    void act("reload", outcome);
    return () => {
      mounted.current = false;
    };
  }, [paseo, workspaceId]);

  function clearCandidate() {
    setPreviousTitle("");
    setPrompt("");
    setStats(null);
    setUsage("");
    setNotice("");
  }

  async function apply(name: string, expectedTitle: string | null) {
    const input = saveRpc.input.parse({
      workspaceId,
      title: name,
      expectedTitle,
    });
    if (tabId) {
      // Verify the nullable title on the app connection, including projectless Tabs.
      const ref = paseo.agents.ref(tabId);
      const check = async (expected: string | null) => {
        const agent = (await ref.refresh())?.agent;
        if (
          !agent ||
          agent.id !== tabId ||
          agent.workspaceId !== workspaceId ||
          agent.archivedAt ||
          isGenerator(agent) ||
          (agent.title ?? null) !== expected
        )
          throw new Error("Tab 已变化或名称已在其他窗口中修改。请刷新状态。");
      };
      await check(expectedTitle);
      const result = await saveTab({ ...input, agentId: tabId });
      await check(result.title);
      return result;
    }
    return detail?.projectless
      ? saveProjectlessTitle(paseo, input)
      : save(input);
  }
  async function act(
    kind: "preview" | "generate" | "save" | "reload",
    last?: Outcome,
  ) {
    if (inFlight.current || !current()) return;
    inFlight.current = true;
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      if (kind === "reload") {
        const d = await loadDetail(paseo, workspaceId);
        if (!current()) return;
        const active = d.agents.find((a) => a.id === tabId && !a.archived);
        if (tabId && !active) {
          throw new Error("当前 Agent 不可用或已归档。请切换到有效的 Agent。");
        }
        setDetail(d);
        setTitle(active?.title ?? d.workspace.title ?? d.workspace.name);
        clearCandidate();
        if (last?.status === "error") setError(last.message);
        if (
          last?.status === "done" &&
          last.title === (active ? active.rawTitle : d.workspace.title)
        ) {
          const r = last.candidate;
          if (r) {
            setStats(r.stats);
            setPreviousTitle(last.title);
            setUsage(
              `模型：${r.model}${r.inputTokens != null ? ` · 实际输入 ${r.inputTokens.toLocaleString()} tokens` : ""}${r.outputTokens != null ? ` · 输出 ${r.outputTokens} tokens` : ""}`,
            );
          }
          setNotice(
            !r
              ? "名称已保存。"
              : r.stats.truncated
                ? "已自动应用（上下文已截取）。"
                : "已自动应用。",
          );
        }
        return;
      }
      if (!detail || expectedTitle === undefined) return;
      if (kind !== "preview" && !tabId) remember({ ...selection, scope });
      if (kind === "save") {
        await jobs.submit(id, "正在应用名称…", () =>
          apply(title, expectedTitle),
        );
        return;
      }
      const input = startRpc.input.parse({
        ...(tabId
          ? { workspaceId, target: "tab", scope: "selected", agentId: tabId }
          : { ...selection, scope }),
        kind: kind === "generate" ? "candidate" : "preview",
        ...(previousTitle ? { previousTitle } : {}),
      });
      if (kind === "generate") {
        await jobs.submit(id, "正在读取所选 Tab…", async (progress) => {
          const candidate = await execute(input, progress);
          if (!candidate.title) throw new Error("未生成名称。");
          progress("正在应用名称…");
          return {
            ...(await apply(candidate.title, expectedTitle)),
            candidate,
          };
        });
        return;
      }
      const r = await execute(input, (message) => {
        if (current()) setNotice(message);
      });
      if (!current()) return;
      setStats(r.stats);
      setPrompt(r.prompt ?? "");
      setUsage(`模型：${r.model}`);
      setNotice("输入已准备好，尚未调用模型。");
    } catch (e) {
      if (current()) {
        clearCandidate();
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      inFlight.current = false;
      if (current()) setBusy("");
    }
  }
  async function execute(
    input: Parameters<typeof start>[0],
    progress: (message: string) => void,
  ) {
    if (detail?.projectless) {
      progress("正在读取所选 Tab…");
      const result = await tryProjectlessRename(
        paseo,
        input,
        preferences.status === "ready" ? preferences.values : undefined,
        () => {
          progress("上下文已准备好，正在等待模型…");
        },
      );
      if (result) return result;
    }
    const { jobId } = await start(input);
    const deadline = Date.now() + 8 * 60 * 1000;
    while (true) {
      const job = await poll({ jobId });
      if (job.status === "error") throw new Error(job.error);
      if (job.status === "done" && job.result) return job.result;
      if (Date.now() > deadline)
        throw new Error("等待任务超时，请稍后重新打开。");
      progress(
        job.status === "reading"
          ? "正在读取所选 Tab…"
          : "上下文已准备好，正在等待模型…",
      );
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const c = theme.colors;
  return (
    <View style={{ gap: 14, width: "100%" }}>
      <Button
        theme={theme}
        large
        primary
        disabled={!!busy || !scopeReady || !detail?.agents.length}
        onPress={() => {
          void act("generate");
        }}
      >
        {busy === "generate"
          ? "正在生成…"
          : previousTitle
            ? "再次生成"
            : "生成名称"}
      </Button>
      <Text
        numberOfLines={1}
        style={{ color: c.foregroundMuted, fontSize: 13, lineHeight: 20 }}
      >
        {tabId
          ? tab
            ? `当前 Agent · ${tab.title}`
            : "当前 Agent"
          : `Workspace${detail ? " · " + detail.workspace.project : ""}`}
      </Text>
      {detail ? (
        <>
          {!tabId && (
            <>
              <Choices
                theme={theme}
                small
                disabled={!!busy}
                value={scope}
                onChange={(scope) => {
                  setScopeTouched(true);
                  setSelection((s) => ({
                    ...s,
                    scope,
                    agentId: s.agentId ?? detail.agents[0]?.id,
                  }));
                  clearCandidate();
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
                        clearCandidate();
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
            </>
          )}
          <Field
            theme={theme}
            label="名称"
            value={title}
            onChange={(value) => {
              clearCandidate();
              setTitle(value);
            }}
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
              jobs.clear(id);
              void act("reload");
            }}
          >
            {detail ? "刷新状态" : "重试"}
          </Button>
        </View>
      ) : (
        <Note theme={theme}>
          {notice ||
            (detail ? "生成后会直接应用新名称。" : "正在加载 workspace…")}
        </Note>
      )}
      {detail && showMore && (
        <View style={{ gap: 10 }}>
          {!tabId && scope === "latest" && (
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
  props: PluginScreenProps & { jobs: RenameJobs; openSettings(): void },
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
