import { useLanguage } from "./i18n";
import { systemLanguage } from "./language";
import { languages, languageNames, outputLanguage } from "../shared/language";
import { defaultPrompt } from "../shared/templates";
import { AuthorFooter } from "./author";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import {
  useRpc,
  useSettings,
  type PluginSurfaceProps,
} from "@getpaseo/plugin/client";
import { SettingsCard, SettingsSelect } from "@getpaseo/plugin/client/ui";
import {
  renameSettings,
  SettingsSchema,
  type Settings,
} from "../shared/settings";
import { modelsRpc, type Provider } from "../shared/contracts";
import { Button, Choices, Field, Note } from "./ui";

export function SettingsScreen(props: PluginSurfaceProps) {
  const { t } = useLanguage();
  const [resetRevision, setResetRevision] = useState<string>();
  const state = useSettings(renameSettings);
  const confirm =
    state.status === "invalid" && resetRevision === state.revision;
  const [saved, setSaved] = useState(false);
  if (state.status !== "ready")
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Note theme={props.theme} error={state.status !== "loading"}>
          {state.status === "loading" ? t("loadingSettings") : state.error}
        </Note>
        {state.status !== "loading" && (
          <Button
            theme={props.theme}
            onPress={() => {
              void state.reload();
            }}
          >
            {t("reload")}
          </Button>
        )}
        {state.status === "invalid" && (
          <Button
            theme={props.theme}
            onPress={() => {
              if (confirm) void state.reset();
              setResetRevision(confirm ? undefined : state.revision);
            }}
          >
            {confirm ? t("confirmReset") : t("resetAll")}
          </Button>
        )}
        {confirm && (
          <Button
            theme={props.theme}
            onPress={() => setResetRevision(undefined)}
          >
            {t("cancel")}
          </Button>
        )}
      </View>
    );
  return (
    <SettingsForm
      key={state.revision}
      {...props}
      saved={saved}
      values={state.values}
      save={async (values) => {
        const ok = await state.save(values, state.revision);
        if (ok) setSaved(true);
        return ok;
      }}
      saving={state.saving}
      saveError={state.saveError}
    />
  );
}
function SettingsForm({
  theme,
  layout,
  values,
  save,
  saving,
  saveError,
  saved,
}: PluginSurfaceProps & {
  values: Settings;
  save(v: Settings): Promise<boolean>;
  saving: boolean;
  saveError: string | null;
  saved: boolean;
}) {
  const { t, clientLanguage } = useLanguage();
  const [target, setTarget] = useState<"workspace" | "agent">("workspace");
  const [draft, setDraft] = useState(values);
  const device = systemLanguage();
  const language = outputLanguage(draft.titleLanguage, {
    systemLanguage: device,
    clientLanguage,
  });
  const [numbers, setNumbers] = useState({
    maxInputTokens: String(values.maxInputTokens),
    maxTitleChars: String(values.maxTitleChars),
    timeoutSeconds: String(values.timeoutSeconds),
  });
  const changed =
    (Object.keys(values) as (keyof Settings)[]).some(
      (key) => draft[key] !== values[key],
    ) ||
    (Object.keys(numbers) as (keyof typeof numbers)[]).some(
      (key) => numbers[key] !== String(values[key]),
    );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const listModels = useRpc(modelsRpc);
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [listError, setListError] = useState("");
  const loadModels = (refresh: boolean) => {
    setListError("");
    void listModels({ refresh })
      .then(setProviders)
      .catch((e) => setListError(String(e.message ?? e)));
  };
  useEffect(() => loadModels(false), []);
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setError("");
    setDraft((d) => ({ ...d, [key]: value }));
    setNotice("");
  };
  const saveNow = async () => {
    setError("");
    if (draft.promptMode === "custom" && !draft.prompt.trim()) {
      setError(t("empty"));
      return;
    }
    const parsed = SettingsSchema.safeParse({
      ...draft,
      ...Object.fromEntries(
        Object.entries(numbers).map(([k, v]) => [
          k,
          v.trim() ? Number(v) : NaN,
        ]),
      ),
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("\n"),
      );
      return;
    }
    if (await save(parsed.data)) setNotice(t("saved"));
  };
  const c = theme.colors;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.surface0 }}
      contentContainerStyle={{
        padding: layout.compact ? 16 : 28,
        gap: 20,
        maxWidth: 880,
        width: "100%",
      }}
    >
      <Text style={{ color: c.foreground, fontSize: 26, fontWeight: "700" }}>
        {t("settingsTitle")}
      </Text>
      <Note theme={theme}>{t("host")}</Note>
      {saved && !changed && <Note theme={theme}>{t("lastSaved")}</Note>}
      <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "600" }}>
        {t("modelSection")}
      </Text>
      <Choices
        theme={theme}
        value={draft.temporaryAgent ? "on" : "off"}
        onChange={(v) => update("temporaryAgent", v === "on")}
        options={[
          { value: "on", label: t("enabled") },
          { value: "off", label: t("manual") },
        ]}
      />
      <ModelPicker
        providers={providers}
        provider={draft.provider}
        model={draft.model}
        thinkingOptionId={draft.thinkingOptionId}
        onChange={(next) => {
          setDraft((d) => ({ ...d, ...next }));
          setNotice("");
        }}
      />
      <Note theme={theme}>
        {providers ? t("providers") : t("loadingProviders")}
      </Note>
      {!!listError && (
        <Note theme={theme} error>
          {listError}
        </Note>
      )}
      <Button theme={theme} onPress={() => loadModels(true)}>
        {t("refreshProviders")}
      </Button>
      <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "600" }}>
        {t("context")}
      </Text>
      <Field
        theme={theme}
        label={t("inputTokens")}
        value={numbers.maxInputTokens}
        onChange={(v) => setNumbers((n) => ({ ...n, maxInputTokens: v }))}
      />
      <Note theme={theme}>{t("budgetHelp")}</Note>
      <Choices
        theme={theme}
        value={draft.scope}
        onChange={(v) => update("scope", v)}
        options={[
          { value: "latest", label: t("defaultLatest") },
          { value: "all", label: t("defaultAll") },
        ]}
      />
      <Choices
        theme={theme}
        value={draft.includeAssistant ? "both" : "user"}
        onChange={(v) => update("includeAssistant", v === "both")}
        options={[
          { value: "both", label: t("both") },
          { value: "user", label: t("user") },
        ]}
      />
      <Note theme={theme}>{t("sourceHelp")}</Note>
      <Field
        theme={theme}
        label={t("length")}
        value={numbers.maxTitleChars}
        onChange={(v) => setNumbers((n) => ({ ...n, maxTitleChars: v }))}
      />
      <Field
        theme={theme}
        label={t("timeout")}
        value={numbers.timeoutSeconds}
        onChange={(v) => setNumbers((n) => ({ ...n, timeoutSeconds: v }))}
      />
      <View style={{ gap: 12 }} pointerEvents={saving ? "none" : "auto"}>
        <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "600" }}>
          {t("preferences")}
        </Text>
        <SettingsCard>
          <SettingsSelect
            label={t("language")}
            value={draft.titleLanguage}
            options={[
              {
                value: "auto",
                label: `${t("auto")} · ${languageNames[device]}`,
              },
              {
                value: "paseo",
                label: `${t("paseo")} · ${languageNames[clientLanguage]}`,
              },
              ...languages.map((value) => ({
                value,
                label: languageNames[value],
              })),
            ]}
            onValueChange={(value) => update("titleLanguage", value)}
          />
        </SettingsCard>
        <Choices
          theme={theme}
          value={draft.promptMode}
          onChange={(v) => update("promptMode", v)}
          options={[
            { value: "builtin", label: t("builtin") },
            { value: "custom", label: t("custom") },
          ]}
        />
        {draft.promptMode === "custom" ? (
          <>
            <Note theme={theme}>{t("languageHelp")}</Note>
            <Field
              theme={theme}
              label={t("customLabel")}
              multiline
              disabled={saving}
              value={draft.prompt}
              onChange={(v) => update("prompt", v)}
            />
          </>
        ) : (
          <>
            <Note theme={theme}>{t("previewTemplate")}</Note>
            <Choices<"workspace" | "agent">
              theme={theme}
              small
              value={target}
              onChange={setTarget}
              options={[
                { value: "workspace", label: "Workspace" },
                { value: "agent", label: "Agent" },
              ]}
            />
            <Text
              selectable
              style={{
                color: c.foreground,
                backgroundColor: c.surface1,
                padding: 12,
                lineHeight: 21,
                borderRadius: 8,
              }}
            >
              {defaultPrompt(language, target)}
            </Text>
          </>
        )}
        {(draft.promptMode === "custom" || !!draft.prompt) && (
          <Note theme={theme}>{t("keepDraft")}</Note>
        )}
      </View>
      {changed && <Note theme={theme}>{t("pending")}</Note>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Button
          theme={theme}
          disabled={saving || draft.promptMode === "builtin"}
          onPress={() => update("promptMode", "builtin")}
        >
          {t("resetPrompt")}
        </Button>
        <Button
          theme={theme}
          disabled={saving}
          primary
          onPress={() => {
            void saveNow();
          }}
        >
          {saving ? t("saving") : t("save")}
        </Button>
      </View>
      {(error || saveError) && (
        <Note theme={theme} error>
          {error || saveError}
        </Note>
      )}
      {!!notice && <Note theme={theme}>{notice}</Note>}
      <AuthorFooter colors={theme.colors} />
    </ScrollView>
  );
}

const UNSET = "";
function ModelPicker({
  providers,
  provider,
  model,
  thinkingOptionId,
  onChange,
}: {
  providers: Provider[] | null;
  provider: string;
  model: string;
  thinkingOptionId: string;
  onChange(next: {
    provider: string;
    model: string;
    thinkingOptionId: string;
  }): void;
}) {
  const { t } = useLanguage();
  const list = providers ?? [];
  const current = list.find((p) => p.id === provider);
  const models = current?.models ?? [];
  const currentModel = models.find((m) => m.id === model);
  const thinking = currentModel?.thinkingOptions ?? [];
  // Keep a saved value selectable even when the host no longer lists it.
  const missing = (value: string, known: boolean) =>
    value && !known ? [{ value, label: `${value} (${t("unavailable")})` }] : [];
  const pickModel = (p: Provider | undefined, id: string) =>
    onChange({
      provider: p?.id ?? provider,
      model: id,
      thinkingOptionId: UNSET,
    });
  return (
    <SettingsCard>
      <SettingsSelect
        label={t("provider")}
        value={provider}
        disabled={!providers}
        options={[
          ...(provider ? [] : [{ value: UNSET, label: t("choose") }]),
          ...missing(provider, !!current),
          ...list.map((p) => ({
            value: p.id,
            label: p.ready
              ? p.label
              : `${p.label} (${p.error ?? t("notReady")})`,
          })),
        ]}
        onValueChange={(id) => {
          const p = list.find((x) => x.id === id);
          const m = p?.models.find((x) => x.isDefault) ?? p?.models[0];
          pickModel(p, m?.id ?? UNSET);
        }}
      />
      <SettingsSelect
        label={t("model")}
        value={model}
        disabled={!current}
        options={[
          ...(model ? [] : [{ value: UNSET, label: t("choose") }]),
          ...missing(model, !!currentModel),
          ...models.map((m) => ({ value: m.id, label: m.label })),
        ]}
        onValueChange={(id) => pickModel(current, id)}
      />
      {thinking.length > 0 && (
        <SettingsSelect
          label={t("thinking")}
          hint={t("thinkingHelp")}
          value={thinkingOptionId}
          options={[
            { value: UNSET, label: t("modelDefault") },
            ...thinking.map((t) => ({ value: t.id, label: t.label })),
          ]}
          onValueChange={(id) =>
            onChange({ provider, model, thinkingOptionId: id })
          }
        />
      )}
    </SettingsCard>
  );
}
