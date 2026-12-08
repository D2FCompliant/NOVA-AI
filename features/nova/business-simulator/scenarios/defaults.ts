import { ionosCatalog } from "./ionos-catalog";
import { taskTypes, type Model, type Plan, type Resource, type Simulation, type Snapshot } from "../schemas/simulation";

export function makePlan(id: string, name: string): Plan {
  return { id, name, monthly: 0, annual: 0, annualShare: 0, users: 0, messages: 3, days: 22,
    input: 2000, output: 1000, budget: 0, models: [], agents: 0, workflows: 0, storage: 0,
    compute: 0, web: 0, credits: 0, agentic: 0, task: "Simple Chat" };
}

export function makeModel(id: string, name: string): Model {
  return { id, name, provider: "Custom API", category: "LLM", input: null, output: null, cache: null,
    context: 0, latency: 0, availability: 0, capabilities: "", tools: false, verified: "", source: "", active: false };
}

export function makeResource(id: string, name: string, monthly = 0): Resource {
  return { id, name, count: 1, monthly, cpu: 0, ram: 0, storage: 0, bandwidth: 0, gpu: 0,
    environment: "shared", highAvailability: false, backup: false };
}

export const profiles = {
  Economy: { qwen9: 85, nemo: 15 },
  Balanced: { qwen9: 70, gptoss: 25, qwen397: 5 },
  Performance: { qwen9: 30, gptoss: 50, qwen397: 20 },
  Premium: { gptoss: 25, qwen397: 75 },
};

export const outlooks = {
  pessimistic: { growth: 2, newUsers: 5, conversion: 1, churn: 5, prices: 0, aiPrices: 2, usage: 2, hiring: 20, marketing: 2, infrastructure: 2 },
  realistic: { growth: 5, newUsers: 15, conversion: 2, churn: 2, prices: 0, aiPrices: 0, usage: 1, hiring: 0, marketing: 1, infrastructure: 1 },
  optimistic: { growth: 8, newUsers: 30, conversion: 4, churn: 1, prices: 0, aiPrices: -1, usage: 1, hiring: 10, marketing: 1, infrastructure: 1 },
};

export function defaults(): Simulation {
  const agent = { calls: 5, missions: 0, agents: 1, input: 2000, output: 1000, tools: 0, toolUnit: 0,
    web: 0, webUnit: 0, compute: 0, computeUnit: 0, cpu: 0, cpuUnit: 0, storage: 0, retries: 0, human: 0 };
  return {
    plans: [
      { ...makePlan("free", "NOVA Free"), users: 500, budget: .10 },
      { ...makePlan("plus", "NOVA Plus"), monthly: 9.90, annual: 118.80, users: 300, messages: 20, budget: 2 },
      { ...makePlan("pro", "NOVA Pro"), monthly: 19.90, annual: 238.80, users: 100, messages: 50, budget: 5, agentic: 10, task: "Research Agent" },
      { ...makePlan("business", "NOVA Business"), monthly: 49.90, annual: 598.80, users: 20, messages: 80, budget: 15, agentic: 10, task: "Autonomous Workflow" },
    ],
    models: [...ionosCatalog(), { ...makeModel("nemo", "Mistral Nemo"), provider: "IONOS AI Model Hub", input: .15, output: .15, active: true }],
    resources: [makeResource("server", "Serveur", 31.68), makeResource("database", "PostgreSQL / Redis", 20),
      makeResource("storage", "Stockage et sauvegardes", 10), makeResource("workers", "Workers R/Python", 40),
      makeResource("security", "Sécurité, CDN et domaine", 10), makeResource("monitoring", "Monitoring", 10),
      makeResource("rag", "RAG et embeddings", 20), makeResource("web", "Recherche Web et API", 20)],
    router: { mode: "global", profile: "Balanced", weights: { ...profiles.Balanced }, overrides: {}, provider: "IONOS AI Model Hub", maxCallCost: .001, benchmark: "qwen397" },
    tokens: { input: 2000, output: 1000, days: 22, usePlan: true, history: 0, context: 0, system: 0, reasoning: 0, reasoningIncluded: false, cache: 0, additional: 0, retries: 0 },
    agents: Object.fromEntries(taskTypes.map(task => [task, { ...agent, calls: task === "Simple Chat" ? 1 : 5 }])) as Simulation["agents"],
    expenses: { marketing: 100, acquisition: 0, development: 0, salaries: 0, support: 0, accounting: 0,
      legal: 0, insurance: 0, licensing: 0, banking: 0, services: 0, other: 30, feeRate: 2.5,
      feeFixed: .25, investment: 5000, cash: null, newPaying: null, churn: null },
    quota: { controlled: false, global: null },
    forecast: { horizon: 12, profile: "realistic", ...outlooks.realistic },
    settings: { currency: "EUR", fx: 1, vat: 0 },
  };
}

export function presets(): Snapshot[] {
  const scaled = [10, 100, 500, 1000, 5000, 10000, 50000, 100000, 1000000].map(total => {
    const data = defaults();
    const parts = [0.55, 0.32, 0.11];
    data.plans.forEach((p, i) => { p.users = i < 3 ? Math.floor(total * parts[i]) : total - data.plans.slice(0, 3).reduce((sum, plan) => sum + plan.users, 0); });
    return { id: `preset-${total}`, name: `${total.toLocaleString("fr-FR")} clients`, data };
  });
  const examples = [
    ["prototype", "Prototype", (d: Simulation) => d.plans.forEach((p, i) => { p.users = i === 0 ? 5 : 0; })],
    ["premium", "Premium Only", (d: Simulation) => { d.plans = d.plans.slice(2); }],
    ["agentic", "Multi-Agent Intensive", (d: Simulation) => d.plans.slice(2).forEach(p => { p.agentic = 80; p.task = "Multi-Agent Team"; d.agents[p.task].calls = 12; })],
    ["maximum", "Maximum Usage", (d: Simulation) => d.plans.forEach(p => { p.days = 31; p.messages *= 3; })],
    ["economic", "Economic Router", (d: Simulation) => { d.router.profile = "Economy"; d.router.weights = { ...profiles.Economy }; }],
    ["stress", "Infrastructure Stress Test", (d: Simulation) => d.resources.forEach(r => { r.count = 20; })],
  ] as const;
  const custom = examples.map(([id, name, apply]) => {
    const data = defaults();
    apply(data);
    return { id: `preset-${id}`, name, data };
  });
  return [custom[0], ...scaled, ...custom.slice(1)];
}
