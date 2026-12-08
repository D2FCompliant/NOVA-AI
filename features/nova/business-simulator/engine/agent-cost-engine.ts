import type { Plan, Simulation } from "../schemas/simulation";
import { tokensFor } from "./token-calculator";

export function agentLoad(data: Simulation, plan: Plan, requests: number, days: number) {
  const agent = data.agents[plan.task];
  const missions = Math.min(requests, agent.missions > 0 ? agent.missions * days : requests * plan.agentic / 100);
  const calls = missions * (agent.calls - 1) * (1 + agent.retries / 100);
  const tools = missions * (agent.tools * agent.toolUnit + agent.web * agent.webUnit +
    agent.compute * agent.computeUnit + agent.cpu * agent.cpuUnit + agent.storage + agent.human);
  return { missions, calls, tools, tokens: tokensFor(agent.input, agent.output, data.tokens) };
}
