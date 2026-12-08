import type { Simulation } from "../schemas/simulation";
import { agentLoad } from "./agent-cost-engine";
import { infrastructure } from "./infrastructure-engine";
import { control } from "./quota-engine";
import { route } from "./smart-router";
import { callCost, tokensFor } from "./token-calculator";

export const fixedExpenseKeys = ["marketing", "acquisition", "development", "salaries", "support", "accounting", "legal", "insurance", "licensing", "banking", "services", "other"] as const;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const divide = (a: number, b: number) => b > 0 ? a / b : null;

export function calculate(data: Simulation) {
  const { tokens, expenses, settings } = data;
  const benchmark = data.models.find(model => model.id === data.router.benchmark && model.active && !model.direct);
  const rawRows = data.plans.map(plan => {
    const days = tokens.usePlan ? plan.days : tokens.days;
    const requests = plan.users * plan.messages * days;
    const monthlyCalls = requests * (1 + tokens.additional) * (1 + tokens.retries / 100);
    const base = tokensFor(tokens.usePlan ? plan.input : tokens.input, tokens.usePlan ? plan.output : tokens.output, tokens);
    const agent = agentLoad(data, plan, requests, days);
    const agentPrimary = requests ? monthlyCalls * agent.missions / requests : 0;
    const stages = [
      { calls: monthlyCalls - agentPrimary, tokens: base, task: "Simple Chat" as const },
      { calls: agentPrimary, tokens: base, task: plan.task },
      { calls: agent.calls, tokens: agent.tokens, task: plan.task },
    ];
    const usage = stages.map(stage => ({ ...stage, route: route(data, { ...plan, task: stage.task }, stage.tokens) }));
    const cost = sum(usage.flatMap(stage => stage.route.map(item => item.cost * item.share * stage.calls)));
    const agentAI = sum(usage[2].route.map(item => item.cost * item.share * usage[2].calls));
    const annualUsers = plan.users * plan.annualShare / 100;
    const monthlyUsers = plan.users - annualUsers;
    const revenue = plan.monthly * monthlyUsers + plan.annual / 12 * annualUsers;
    const payments = (plan.monthly > 0 ? monthlyUsers : 0) + (plan.annual > 0 ? annualUsers / 12 : 0);
    const paid = (plan.monthly > 0 ? monthlyUsers : 0) + (plan.annual > 0 ? annualUsers : 0);
    const benchmarkCost = benchmark ? stages.reduce<number | null>((total, stage) => {
      const single = callCost(stage.tokens, benchmark);
      return total === null || single === null ? null : total + single * stage.calls;
    }, 0) : null;
    return { plan, requests, revenue, payments, paid, agent, agentAI, cost, usage, benchmarkCost, budget: plan.users * (plan.budget + plan.credits) };
  });
  const quota = control(rawRows.map(row => ({ ...row, users: row.plan.users })), data.quota.global, data.quota.controlled);
  const rows = rawRows.map((row, i) => ({ ...row, factor: quota.factors[i], ai: row.cost * quota.factors[i] }));
  const models = data.models.map(model => {
    const direct = model.active ? model.direct : undefined;
    const directInput = direct?.inputMillions ?? 0;
    const directOutput = direct?.meter === "input-output" ? direct.outputMillions : 0;
    const unpriced = (directInput > 0 && model.input === null) || (directOutput > 0 && model.output === null);
    const directCost = directInput * (model.input ?? 0) + directOutput * (model.output ?? 0);
    const values = { model, cost: directCost, directCost, unpriced, calls: 0, input: directInput * 1e6, output: directOutput * 1e6, cached: 0 };
    for (const row of rows) for (const stage of row.usage) {
      const item = stage.route.find(item => item.model.id === model.id);
      if (!item) continue;
      const calls = stage.calls * item.share * row.factor;
      values.calls += calls;
      values.cost += calls * item.cost;
      values.input += calls * stage.tokens.input;
      values.output += calls * stage.tokens.output;
      values.cached += model.cache === null ? 0 : calls * stage.tokens.cached;
    }
    return values;
  });
  const users = sum(rows.map(row => row.plan.users));
  const paying = sum(rows.map(row => row.paid));
  const revenue = sum(rows.map(row => row.revenue));
  const vat = revenue * settings.vat / 100;
  const fees = (revenue + vat) * expenses.feeRate / 100 + sum(rows.map(row => row.payments)) * expenses.feeFixed;
  const directAI = sum(models.map(model => model.directCost));
  const ai = quota.actual + directAI;
  const hosting = infrastructure(data.resources);
  const tools = sum(rows.map(row => row.agent.tools * row.factor));
  const fixed = hosting + sum(fixedExpenseKeys.map(key => expenses[key]));
  const variable = ai + fees + tools;
  const total = fixed + variable;
  const technical = ai + hosting + tools;
  const profit = revenue - total;
  const contribution = revenue - variable;
  const arpu = divide(revenue, users);
  const cac = expenses.newPaying === null ? null : divide(expenses.acquisition + expenses.marketing, expenses.newPaying);
  const routedContribution = contribution + directAI;
  const marginPerPaying = divide(contribution, paying);
  const ltv = marginPerPaying === null || marginPerPaying < 0 || expenses.churn === null ? null : divide(marginPerPaying, expenses.churn / 100);
  const benchmarkCost = benchmark && rows.every(row => row.benchmarkCost !== null) ? sum(rows.map(row => row.benchmarkCost ?? 0)) : null;
  return {
    rows, models, users, paying, free: users - paying, payingShare: divide(paying, users),
    revenue, mrr: revenue, arr: revenue * 12, vat, fees, ai, directAI, hosting, tools, fixed, variable, total, technical,
    profit, contribution, operatingMargin: divide(profit, revenue), technicalMargin: divide(revenue - technical, revenue),
    arpu, costPerUser: divide(total, users), breakEven: routedContribution > 0 && users ? Math.ceil((fixed + directAI) / (routedContribution / users)) : null,
    roi: divide(profit, expenses.investment), payback: expenses.investment > 0 && profit > 0 ? expenses.investment / profit : null,
    cash: expenses.cash, runway: expenses.cash !== null && profit < 0 ? expenses.cash / -profit : null, cac, ltv,
    ltvCac: ltv === null || cac === null ? null : divide(ltv, cac), quota, benchmarkCost,
    calls: sum(models.map(model => model.calls)),
    unrouted: sum(rawRows.flatMap(row => row.usage.map(stage => stage.route.length ? 0 : stage.calls))),
    requests: sum(rows.map(row => row.requests)),
  };
}

export type Results = ReturnType<typeof calculate>;
