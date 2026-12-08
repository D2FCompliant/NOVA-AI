import type { Plan, Simulation } from "../schemas/simulation";
import { callCost, tokensFor } from "./token-calculator";

export function normalize(weights: Record<string, number>): Record<string, number> {
  const entries = Object.entries(weights);
  if (!entries.length) return {};
  const sum = entries.reduce((total, [, value]) => total + value, 0);
  let assigned = 0;
  return Object.fromEntries(entries.map(([id, value], index) => {
    const units = index === entries.length - 1 ? 10000 - assigned
      : Math.min(10000 - assigned, Math.floor(10000 * (sum ? value / sum : 1 / entries.length) + 1e-9));
    assigned += units;
    return [id, units / 100];
  }));
}

export function adjust(weights: Record<string, number>, id: string, value: number) {
  const others = Object.fromEntries(Object.entries(weights).filter(([key]) => key !== id));
  if (!Object.keys(others).length) return { [id]: 100 };
  const scaled = Object.fromEntries(Object.entries(normalize(others)).map(([key, weight]) => [key, weight * (100 - value) / 100]));
  return normalize({ [id]: value, ...scaled });
}

export function route(data: Simulation, plan: Plan | undefined, tokens: ReturnType<typeof tokensFor>) {
  const { router, models } = data;
  const key = router.mode === "task" && plan ? `task-${plan.task}` : router.mode === "plan" && plan ? `plan-${plan.id}` : router.mode === "custom" ? "custom" : "";
  const weights = router.overrides[key] ?? router.weights;
  const eligible = models.flatMap(model => {
    if (!model.active || model.direct || (plan?.models.length && !plan.models.includes(model.id))) return [];
    if (router.mode === "provider" && router.provider !== model.provider) return [];
    const cost = callCost(tokens, model);
    if (cost === null || (router.mode === "budget" && cost > router.maxCallCost)) return [];
    return [{ model, cost }];
  });
  const configured = eligible.filter(({ model }) => (weights[model.id] ?? 0) > 0);
  const selected = configured.length ? configured : eligible;
  const normalized = normalize(Object.fromEntries(selected.map(({ model }) => [model.id, configured.length ? weights[model.id] : 1])));
  return selected.map(row => ({ ...row, share: normalized[row.model.id] / 100 }));
}
