import { z } from "zod";

const amount = z.number().min(0).max(1e12);
const count = amount.int();
const percent = z.number().min(0).max(100);
const days = z.number().int().min(0).max(31);
const label = z.string().trim().min(1).max(120);
const identifier = z.string().regex(/^[a-zA-Z0-9-]{1,120}$/).refine(id => !Object.hasOwn(Object.prototype, id));
export const providers = ["IONOS AI Model Hub", "OpenAI", "Anthropic", "Google Gemini", "Mistral AI", "DeepSeek", "OpenRouter", "Ollama", "vLLM privé", "Custom API"] as const;
export const taskTypes = ["Simple Chat", "Research Agent", "Data Analyst", "R Agent", "Python Agent", "Developer Agent", "Document Agent", "Multi-Agent Team", "Autonomous Workflow"] as const;

const plan = z.object({
  id: identifier, name: label, monthly: amount, annual: amount, annualShare: percent,
  users: count, messages: count, days, input: count, output: count, budget: amount,
  models: z.array(identifier).max(200), agents: count, workflows: count, storage: amount,
  compute: amount, web: count, credits: amount, agentic: percent, task: z.enum(taskTypes),
});
const model = z.object({
  id: identifier, name: label, provider: z.enum(providers), category: label,
  input: amount.nullable(), output: amount.nullable(), cache: amount.nullable(),
  direct: z.object({ meter: z.enum(["tokens", "input-output"]), inputMillions: amount, outputMillions: amount }).optional(),
  context: count, latency: amount, availability: percent, capabilities: z.string().max(400),
  tools: z.boolean(), verified: z.union([z.iso.date(), z.literal("")]),
  source: z.union([z.url({ protocol: /^https?$/ }), z.literal("")]), active: z.boolean(),
});
const resource = z.object({
  id: identifier, name: label, count, monthly: amount,
  cpu: amount, ram: amount, storage: amount, bandwidth: amount, gpu: count,
  environment: z.enum(["production", "development", "shared"]), highAvailability: z.boolean(), backup: z.boolean(),
});
const weights = z.record(identifier, percent);
const signedPercent = z.number().min(-100).max(1000);
export const simulationSchema = z.object({
  plans: z.array(plan).max(200),
  models: z.array(model).max(200),
  resources: z.array(resource).max(200),
  router: z.object({
    mode: z.enum(["global", "plan", "task", "budget", "provider", "custom"]),
    profile: z.enum(["Economy", "Balanced", "Performance", "Premium", "Custom"]),
    weights, overrides: z.record(z.string().regex(/^(?:custom|plan-[a-zA-Z0-9-]{1,120}|task-[a-zA-Z -]{1,40})$/), weights),
    provider: z.enum(providers), maxCallCost: amount, benchmark: z.union([identifier, z.literal("")]),
  }),
  tokens: z.object({
    input: count, output: count, days, usePlan: z.boolean(), history: count,
    context: count, system: count, reasoning: count, reasoningIncluded: z.boolean(),
    cache: percent, additional: amount, retries: percent,
  }),
  agents: z.record(z.enum(taskTypes), z.object({
    calls: z.number().min(1).max(1e6), missions: amount, agents: count, input: count, output: count, tools: count,
    toolUnit: amount, web: count, webUnit: amount, compute: amount, computeUnit: amount,
    cpu: amount, cpuUnit: amount, storage: amount, retries: percent, human: amount,
  })),
  expenses: z.object({
    marketing: amount, acquisition: amount, development: amount, salaries: amount,
    support: amount, accounting: amount, legal: amount, insurance: amount, licensing: amount,
    banking: amount, services: amount, other: amount, feeRate: percent, feeFixed: amount,
    investment: amount, cash: amount.nullable(), newPaying: count.nullable(), churn: percent.nullable(),
  }),
  quota: z.object({ controlled: z.boolean(), global: amount.nullable() }),
  forecast: z.object({
    horizon: z.union([z.literal(12), z.literal(24), z.literal(36), z.literal(60)]),
    profile: z.enum(["pessimistic", "realistic", "optimistic"]),
    growth: signedPercent, newUsers: count, conversion: percent, churn: percent,
    prices: signedPercent, aiPrices: signedPercent, usage: signedPercent,
    hiring: amount, marketing: signedPercent, infrastructure: signedPercent,
  }),
  settings: z.object({ currency: z.enum(["EUR", "USD", "GBP", "CHF", "CAD"]), fx: z.number().positive().max(1e6), vat: percent }),
}).superRefine((value, ctx) => {
  for (const key of ["plans", "models", "resources"] as const) {
    if (new Set(value[key].map(item => item.id)).size !== value[key].length) {
      ctx.addIssue({ code: "custom", path: [key], message: "Duplicate ID" });
    }
  }
});

export type Simulation = z.infer<typeof simulationSchema>;
export type Plan = z.infer<typeof plan>;
export type Model = z.infer<typeof model>;
export type Resource = z.infer<typeof resource>;
export type Task = typeof taskTypes[number];
export const horizonOptions = [12, 24, 36, 60] as const;
export const snapshotSchema = z.object({ id: identifier, name: label, data: simulationSchema });
export type Snapshot = z.infer<typeof snapshotSchema>;
export const exchangeSchema = z.object({ version: z.literal(1), scenario: snapshotSchema });
