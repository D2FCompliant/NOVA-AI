import type { Model, Simulation } from "../schemas/simulation";

export function tokensFor(input: number, output: number, config: Simulation["tokens"]) {
  const totalInput = input + config.history + config.context + config.system;
  return {
    input: totalInput, output: output + (config.reasoningIncluded ? 0 : config.reasoning),
    cached: totalInput * config.cache / 100,
  };
}

export function callCost(tokens: ReturnType<typeof tokensFor>, model: Model) {
  if (model.input === null || model.output === null) return null;
  const cached = model.cache === null ? 0 : tokens.cached;
  return ((tokens.input - cached) * model.input + cached * (model.cache ?? model.input) + tokens.output * model.output) / 1e6;
}
