import { useLanguage } from "./i18n";
import { requestLanguages, verifyLanguage } from "./language";
import { outputLanguage } from "../shared/language";
import {
  applyCandidate,
  streamRename,
  type RenameJobs,
  type Outcome,
} from "./jobs";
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
  type PluginClientContext,
  type PluginHostProps,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import {
  candidateRpc,
  pollRpc,
  saveRpc,
  saveTabRpc,
  startRpc,
  type Selection,
} from "../shared/contracts";
import {
  readPreferences,
  renameSettings,
  type Settings,
} from "../shared/settings";
import { launchFor } from "../shared/temporary";
import { GENERATION_BLOCKED, isGenerator } from "../shared/model";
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
  client: PluginClientContext;
  workspaceId: string;
  openSettings(): void;
  jobs: RenameJobs;
  initialAgentId?: string;
  focus?: { agentId: string | null; read(): string | null };
};

type Target = "workspace" | "agent";
const DEFAULT_TARGET = "workspace";
const ACTION_GAP = 8;
function jobKey(workspaceId: string, agentId?: string | null) {
  return JSON.stringify([workspaceId, agentId]);
}

export function RenameForm(props: Props) {
  const { t } = useLanguage();
  const { jobs, workspaceId, focus } = props;
  const workspaceKey = jobKey(workspaceId);
  const agentKey = focus?.agentId
    ? jobKey(workspaceId, focus.agentId)
    : undefined;
  const [source, setSource] = useState<Selection>();
  const latest = () => jobs.latest(workspaceKey, agentKey);
  const job = useSyncExternalStore(jobs.subscribe, () =>
    jobs.read(latest() ?? workspaceKey),
  );
  const agentJob = !!agentKey && latest() === agentKey;
  if (job?.status === "pending")
    return (
      <View style={{ gap: 10 }}>
        <Note theme={props.theme}>
          {agentJob ? t("activeAgent") : "Workspace"} 路 {job.message}
        </Note>
        <Note theme={props.theme}>{t("background")}</Note>
      </View>
    );
  return (
    <Editor
      {...props}
      lastTarget={agentJob ? "agent" : "workspace"}
      outcome={job}
      source={source}
      remember={setSource}
    />
  );
}

function Editor({
  client,
  workspaceId,
  theme,
  openSettings,
  initialAgentId,
  focus,
  jobs,
  lastTarget,
  outcome,
  source,
  remember,
}: Props & {
  lastTarget: Target;
  outcome?: Outcome;
  source?: Selection;
  remember(source: Selection): void;
}) {
  const { t, clientLanguage, diagnostic } = useLanguage();
  const preferences = useSettings(renameSettings);
  const readPrefs = useRpc(readPreferences);
  const paseo = usePaseo();
  const start = useRpc(startRpc),
    startCandidate = useRpc(candidateRpc),
    poll = useRpc(pollRpc),
    save = useRpc(saveRpc),
    saveTab = useRpc(saveTabRpc);
  const prefs = preferences.status === "ready" ? preferences.values : undefined;
  const [supported, setSupported] = useState<boolean>();
  useEffect(() => {
    let current = true;
    setSupported(undefined);
    if (prefs)
      void launchFor(paseo, prefs)
        .then((ok) => {
          if (current) setSupported(!!ok);
        })
        .catch(() => {
          if (current) setSupported(false);
        });
    return () => {
      current = false;
    };
  }, [paseo, prefs?.provider, prefs?.model, prefs?.temporaryAgent]);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  // Gate submission and UI updates only. The job owns the captured IDs and title.
  const current = () =>
    mounted.current && (!focus || focus.agentId === focus.read());
  const loading = useRef<Promise<Detail> | null>(null);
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
  const [titles, setTitles] = useState({ workspace: "", agent: "" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [usage, setUsage] = useState("");
  const [prompt, setPrompt] = useState("");
  const [previous, setPrevious] = useState<{ target: Target; title: string }>();
  const [showMore, setShowMore] = useState(false);
  const scope =
    scopeTouched || preferences.status !== "ready"
      ? selection.scope
      : preferences.values.scope;
  const scopeReady = preferences.status !== "loading";
  const tab = detail?.agents.find(
    (a) => a.id === focus?.agentId && !a.archived,
  );
  const label = (target: Target) =>
    target === "agent" ? "Agent" : "Workspace";
  // A fast save can finish in the same render batch as its pending update.
  // Refresh on the settled result even when the editor never unmounted.
  useLayoutEffect(() => {
    mounted.current = true;
    void act("reload", lastTarget, outcome);
    return () => {
      mounted.current = false;
    };
  }, [paseo, workspaceId, outcome]);

  function clearCandidate() {
    setPrevious(undefined);
    setPrompt("");
    setStats(null);
    setUsage("");
    setNotice("");
  }

  async function apply(
    name: string,
    expectedTitle: string | null,
    projectless: boolean,
    tabId?: string,
  ) {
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
          throw new Error(t("tabChanged"));
      };
      await check(expectedTitle);
      const result = await saveTab({ ...input, agentId: tabId });
      await check(result.title);
      return result;
    }
    return projectless ? saveProjectlessTitle(paseo, input) : save(input);
  }
  // Accept the click before the editor is ready. The job keeps the original
  // target and the in-flight load even when the editor immediately unmounts.
  function generate(target: Target) {
    if (
      !current() ||
      generationDisabled(target) ||
      (inFlight.current && !loading.current)
    )
      return;
    const tabId = target === "agent" ? focus?.agentId : undefined;
    if (target === "agent" && !tabId) return;
    // A second press can arrive before React renders the pending view.
    const visible = jobs.latest(
      jobKey(workspaceId),
      jobKey(workspaceId, focus?.agentId),
    );
    if (visible && jobs.read(visible)?.status === "pending") return;
    const snapshot = loading.current ?? detail;
    const previousTitle =
      previous?.target === target ? previous.title : undefined;
    if (scopeTouched) remember({ ...selection, scope });
    void jobs.submit(
      jobKey(workspaceId, tabId),
      t("reading"),
      async (progress) => {
        const [d, settings] = await Promise.all([
          snapshot,
          prefs ?? readPrefs({}),
        ]);
        // Both runRename paths validate the provider and model at launch.
        // The editor's discovery request only drives the idle hint.
        if (!settings.temporaryAgent) throw new Error(t("manual"));
        if (!settings.provider || !settings.model)
          throw new Error(t("chooseModel"));
        if (!d || d.workspace.id !== workspaceId)
          throw new Error(t("tabChanged"));
        const active = d.agents.find((a) => a.id === tabId && !a.archived);
        const expected = tabId ? active?.rawTitle : d.workspace.title;
        if (expected === undefined) throw new Error(t("tabChanged"));
        if (!d.agents.length) throw new Error(t("none"));
        const input = startRpc.input.parse({
          ...(tabId
            ? { workspaceId, target: "tab", scope: "selected", agentId: tabId }
            : { ...selection, scope: scopeTouched ? scope : settings.scope }),
          ...requestLanguages(settings.titleLanguage, clientLanguage),
          kind: "candidate",
          ...(previousTitle ? { previousTitle } : {}),
        });
        const candidate = await execute(input, progress, d, settings);
        verifyLanguage(
          outputLanguage(settings.titleLanguage, input),
          candidate.language,
        );
        return applyCandidate(candidate, settings.maxTitleChars, (title) =>
          apply(title, expected, d.projectless, tabId ?? undefined),
        );
      },
    );
  }

  async function act(
    kind: "preview" | "save" | "reload",
    target: Target = DEFAULT_TARGET,
    last?: Outcome,
  ) {
    if (inFlight.current || !current()) return;
    inFlight.current = true;
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      if (kind === "reload") {
        loading.current = loadDetail(paseo, workspaceId);
        const d = await loading.current;
        if (!current()) return;
        const active = d.agents.find(
          (a) => a.id === focus?.agentId && !a.archived,
        );
        setDetail(d);
        setTitles({
          workspace: d.workspace.title ?? d.workspace.name,
          agent: active?.title ?? "",
        });
        clearCandidate();
        if (last?.status === "error")
          setError(label(target) + " 路 " + diagnostic(last.message));
        if (
          last?.status === "done" &&
          last.title ===
            (target === "agent" ? active?.rawTitle : d.workspace.title)
        ) {
          const r = last.candidate;
          if (r) {
            setStats(r.stats);
            setPrevious({ target, title: last.title });
            setUsage(
              `${t("model")} 路 ${r.model || t("unset")}${r.inputTokens != null ? ` 路 ${t("input")} ${r.inputTokens.toLocaleString()} tokens` : ""}${r.outputTokens != null ? ` 路 ${t("output")} ${r.outputTokens} tokens` : ""}`,
            );
          }
          setNotice(
            label(target) +
              " 路 " +
              (!r
                ? t("savedTitle")
                : r.stats.truncated
                  ? t("appliedShort")
                  : t("applied")),
          );
        }
        return;
      }
      // Agent actions never fall through to Workspace, even on a stale click.
      if (!detail || (target === "agent" && !tab)) return;
      const tabId = target === "agent" ? tab?.id : undefined;
      const expectedTitle = tabId ? tab?.rawTitle : detail.workspace.title;
      if (expectedTitle === undefined) return;
      const id = jobKey(workspaceId, tabId);
      const previousTitle =
        previous?.target === target ? previous.title : undefined;
      if (kind !== "preview") remember({ ...selection, scope });
      if (kind === "save") {
        await jobs.submit(id, t("applying"), () =>
          apply(titles[target], expectedTitle, detail.projectless, tabId),
        );
        return;
      }
      if (!prefs) throw new Error(t("invalid"));
      const input = startRpc.input.parse({
        ...(tabId
          ? { workspaceId, target: "tab", scope: "selected", agentId: tabId }
          : { ...selection, scope }),
        ...requestLanguages(prefs.titleLanguage, clientLanguage),
        kind: "preview",
        ...(previousTitle ? { previousTitle } : {}),
      });
      const expectedLanguage = outputLanguage(prefs.titleLanguage, input);
      const r = await execute(
        input,
        (message) => {
          if (current()) setNotice(message);
        },
        detail,
        prefs,
      );
      if (!current()) return;
      verifyLanguage(expectedLanguage, r.language);
      setStats(r.stats);
      setPrompt(r.prompt ?? "");
      setUsage(`${t("model")} 路 ${r.model || t("unset")}`);
      setNotice(label(target) + t("ready"));
    } catch (e) {
      if (current()) {
        clearCandidate();
        setError(diagnostic(e instanceof Error ? e.message : String(e)));
      }
    } finally {
      if (kind === "reload") loading.current = null;
      inFlight.current = false;
      if (current()) setBusy("");
    }
  }
  async function execute(
    input: Parameters<typeof start>[0],
    progress: (message: string) => void,
    loaded: Detail,
    settings: Settings,
  ) {
    if (input.kind !== "preview" && input.kind !== "candidate")
      throw new Error(GENERATION_BLOCKED);
    if (loaded.projectless) {
      progress(t("reading"));
      const result = await tryProjectlessRename(paseo, input, settings);
      if (result) return result;
    }
    const request =
      typeof client.subscribe === "function"
        ? { ...input, stream: true as const }
        : input;
    const { jobId, stream } =
      input.kind === "candidate"
        ? await startCandidate(request)
        : await start(request);
    const timeoutMs = (settings.timeoutSeconds + 120) * 1000;
    if (stream) {
      progress(t("reading"));
      return streamRename(
        client,
        jobId,
        () => progress(t("waiting")),
        timeoutMs,
        t("timedOut"),
      );
    }
    // An older plugin server ignores the stream flag and starts a polling job.
    const deadline = Date.now() + timeoutMs;
    while (true) {
      const job = await poll({ jobId });
      if (job.status === "error") throw new Error(job.error);
      if (job.status === "done" && job.result) return job.result;
      if (Date.now() > deadline) throw new Error(t("timedOut"));
      progress(job.status === "reading" ? t("reading") : t("waiting"));
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const c = theme.colors;
  const targets: Target[] = focus
    ? [DEFAULT_TARGET, "agent"]
    : [DEFAULT_TARGET];
  const disabled = (target: Target) =>
    !!busy ||
    !scopeReady ||
    !detail?.agents.length ||
    (target === "agent" && !tab);
  const generationDisabled = (target: Target) =>
    (!!busy && busy !== "reload") ||
    (preferences.status !== "loading" &&
      (!prefs?.temporaryAgent ||
        !prefs.provider ||
        !prefs.model ||
        supported === false)) ||
    (target === "agent" && !focus?.agentId) ||
    (!detail && !!error && busy !== "reload") ||
    (!!detail && (!detail.agents.length || (target === "agent" && !tab)));
  function titleField(target: Target, currentTitle: string) {
    const title = titles[target];
    const edited = !!title.trim() && title.trim() !== currentTitle;
    const saveTitle = () => {
      if (edited) void act("save", target);
    };
    return (
      <Field
        theme={theme}
        label={
          focus
            ? target === "agent"
              ? t("agentName")
              : t("workspaceName")
            : t("name")
        }
        value={title}
        disabled={!!busy}
        onChange={(value) => {
          clearCandidate();
          setTitles((t) => ({ ...t, [target]: value }));
        }}
        onSubmit={saveTitle}
        accessory={
          edited ? (
            <Button theme={theme} disabled={!!busy} onPress={saveTitle}>
              {t("apply")}
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <View style={{ gap: ACTION_GAP, width: "100%" }}>
      {(preferences.status === "loading" || prefs?.temporaryAgent) && (
        <Text
          style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}
        >
          {t("warning")}
        </Text>
      )}
      <View style={{ flexDirection: "row", gap: ACTION_GAP }}>
        {targets.map((target) => (
          <View key={target} style={{ flex: 1, minWidth: 0 }}>
            <Button
              theme={theme}
              primary
              large
              disabled={generationDisabled(target)}
              onPress={() => generate(target)}
            >
              {focus
                ? t("rename") + label(target)
                : previous
                  ? t("again")
                  : t("generate")}
            </Button>
            {focus && detail && target === "workspace" && (
              <View
                pointerEvents="none"
                accessible={false}
                style={{
                  position: "absolute",
                  top: "100%",
                  left: "50%",
                  marginLeft: -1,
                  width: 2,
                  height: ACTION_GAP,
                  backgroundColor: c.accent,
                }}
              />
            )}
          </View>
        ))}
      </View>
      {detail ? (
        <>
          <View
            style={
              focus
                ? {
                    gap: 6,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: c.border,
                    backgroundColor: c.surface2,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                  }
                : { gap: 8 }
            }
          >
            <View style={{ gap: 5 }}>
              <Note theme={theme}>{t("source")}</Note>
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
                  { value: "latest", label: t("latest") },
                  {
                    value: "all",
                    label: `${t("all")} (${detail.agents.length})`,
                  },
                  { value: "selected", label: t("selected") },
                ]}
              />
              {scope === "selected" && (
                <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                  {detail.agents.map((a) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t("pick")} ${a.title}`}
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
            </View>
            {titleField(
              "workspace",
              detail.workspace.title ?? detail.workspace.name,
            )}
          </View>
          {focus &&
            (tab ? (
              titleField("agent", tab.title)
            ) : (
              <Note theme={theme}>{t("focus")}</Note>
            ))}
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
              jobs.clear(
                jobKey(
                  workspaceId,
                  lastTarget === "agent" ? focus?.agentId : undefined,
                ),
              );
              void act("reload");
            }}
          >
            {detail ? t("refresh") : t("retry")}
          </Button>
        </View>
      ) : (
        <Note theme={theme}>
          {notice ||
            (!detail
              ? t("loading")
              : !scopeReady
                ? t("loadingSettings")
                : !prefs?.temporaryAgent
                  ? t("manualHint")
                  : !prefs.provider || !prefs.model
                    ? t("chooseModel")
                    : supported === undefined
                      ? t("loadingProviders")
                      : supported
                        ? t("automatic")
                        : t("unavailableModel"))}
        </Note>
      )}
      {detail && showMore && (
        <View style={{ gap: 10 }}>
          {scope === "latest" && (
            <Note theme={theme}>
              {t("latest")} 路 {detail.agents[0]?.title ?? t("none")}
            </Note>
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {targets.map((target) => (
              <Button
                key={target}
                theme={theme}
                small
                disabled={disabled(target)}
                onPress={() => void act("preview", target)}
              >
                {focus ? t("preview") + label(target) : t("previewInput")}
              </Button>
            ))}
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
                {t("budget")} {stats.budgetTokens.toLocaleString()} /{" "}
                {stats.maxInputTokens.toLocaleString()}
              </Note>
              <Note theme={theme}>
                {stats.sessions} {t("tabCount")} 路 {stats.messages}{" "}
                {t("messageCount")} 路{" "}
                {stats.truncated ? t("shortened") : t("complete")}
              </Note>
              <Note theme={theme}>{usage}</Note>
              {stats.warnings.map((w, i) => (
                <Note key={i} theme={theme}>
                  {diagnostic(w)}
                </Note>
              ))}
            </View>
          )}
          {!!prompt && (
            <View style={{ gap: 8 }}>
              <Note theme={theme}>{t("previewHelp")}</Note>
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
                  {t("hidePreview")}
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
          paddingTop: 4,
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
            {showMore ? t("less") : t("more")}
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
          {t("settings")}
        </Button>
      </View>
    </View>
  );
}
export function RenameScreen(
  props: PluginScreenProps & Pick<Props, "client" | "jobs" | "openSettings">,
) {
  const paseo = usePaseo();
  const { t } = useLanguage();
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
            {t("other")}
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
              {t("settings")}
            </Button>
          </View>
          <Field
            theme={props.theme}
            label={t("search")}
            value={query}
            onChange={setQuery}
          />
          {workspaces
            .filter((w) =>
              `${w.title ?? w.name} ${w.project || t("noProject")}`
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
                <Note theme={props.theme}>{w.project || t("noProject")}</Note>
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
