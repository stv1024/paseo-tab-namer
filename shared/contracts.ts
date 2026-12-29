import { defineRpc, defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";
import { languages } from "./language";

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string().nullable(),
  project: z.string(),
});
export const SelectionSchema = z.object({
  workspaceId: z.string().min(1),
  // Absent for Workspace, even when its source is one specific Tab.
  target: z.literal("tab").optional(),
  agentId: z.string().optional(),
  scope: z.enum(["latest", "all", "selected"]),
  // The host chooses the source. Never accept a client template or override.
  systemLanguage: z.enum(languages).optional().catch("en"),
  clientLanguage: z.enum(languages).optional().catch("en"),
});
export type Selection = z.infer<typeof SelectionSchema>;
export const StatsSchema = z.object({
  budgetTokens: z.number(),
  maxInputTokens: z.number(),
  messages: z.number(),
  sessions: z.number(),
  truncated: z.boolean(),
  warnings: z.array(z.string()),
});
export const listRpc = defineRpc({
  name: "rename.list",
  input: z.object({}),
  output: z.array(WorkspaceSchema),
});
export const detailRpc = defineRpc({
  name: "rename.detail",
  input: z.object({ workspaceId: z.string() }),
  output: z.object({
    workspace: WorkspaceSchema,
    agents: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        updatedAt: z.string(),
        rawTitle: z.string().nullable(),
        archived: z.boolean(),
      }),
    ),
  }),
});
const saveInput = z.object({
  workspaceId: z.string().min(1),
  title: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[^\u0000-\u001f\u007f]*$/, "名称必须是单行文本。"),
  expectedTitle: z.string().nullable(),
});
export const saveRpc = defineRpc({
  name: "rename.save",
  input: saveInput.strict(),
  output: z.object({ title: z.string() }),
});
export const saveTabRpc = defineRpc({
  name: "rename.save-tab",
  input: saveInput
    .extend({ agentId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/) })
    .strict(),
  output: z.object({ title: z.string() }),
});
const OptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  isDefault: z.boolean(),
});
export const ProviderSchema = z.object({
  id: z.string(),
  label: z.string(),
  ready: z.boolean(),
  error: z.string().nullable(),
  models: z.array(
    OptionSchema.extend({ thinkingOptions: z.array(OptionSchema) }),
  ),
});
export type Provider = z.infer<typeof ProviderSchema>;
export const modelsRpc = defineRpc({
  name: "rename.models",
  input: z.object({ refresh: z.boolean().default(false) }),
  output: z.array(ProviderSchema),
});
export const startRpc = defineRpc({
  name: "rename.start",
  input: SelectionSchema.extend({
    kind: z.enum(["preview", "generate", "candidate"]),
    stream: z.literal(true).optional(),
    previousTitle: z.string().max(120).optional(),
  }).refine(
    (input) =>
      !input.target ||
      (input.scope === "selected" &&
        !!input.agentId &&
        input.kind !== "generate"),
    "请选择当前 Tab。",
  ),
  output: z.object({ jobId: z.string(), stream: z.literal(true).optional() }),
});
// Do not mix clients and servers with different tool policies.
export const candidateRpc = defineRpc({
  name: "rename.temporary-candidate",
  input: startRpc.input.refine((input) => input.kind === "candidate"),
  output: startRpc.output,
});
export const pollRpc = defineRpc({
  name: "rename.poll",
  input: z.object({ jobId: z.string() }),
  output: z.object({
    status: z.enum(["reading", "generating", "done", "error"]),
    error: z.string().optional(),
    result: z
      .object({
        title: z.string().optional(),
        prompt: z.string().optional(),
        language: z.enum(languages).optional(),
        stats: StatsSchema,
        model: z.string(),
        inputTokens: z.number().nullable().optional(),
        outputTokens: z.number().nullable().optional(),
      })
      .optional(),
  }),
});

export const runSubscription = defineSubscription({
  name: "rename.run",
  input: pollRpc.input,
  event: pollRpc.output,
});
