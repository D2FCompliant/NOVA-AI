import type { Plan, Simulation } from "../schemas/simulation";
import { calculate } from "./financial-engine";

export function project(data: Simulation) {
  const assumptions = data.forecast;
  const next = structuredClone(data);
  let cumulative = -data.expenses.investment;
  let cash = data.expenses.cash;
  return Array.from({ length: assumptions.horizon }, (_, index) => {
    const result = calculate(next);
    cumulative += result.profit;
    if (cash !== null) cash += result.profit;
    const point = { month: index + 1, revenue: result.revenue, expenses: result.total,
      profit: result.profit, cash, cumulative, ai: result.ai, users: result.users, breakEven: result.breakEven };
    const converted = next.plans.filter(p => p.monthly === 0 && p.annual === 0).reduce((total, p) => total + p.users * assumptions.conversion / 100, 0);
    const firstPaid = next.plans.find(p => p.monthly > 0 || p.annual > 0);
    const firstFree = next.plans.find(p => p.monthly === 0 && p.annual === 0);
    const firstAcquisition = firstFree ?? firstPaid;
    next.plans = next.plans.map((p): Plan => {
      const paid = p.monthly > 0 || p.annual > 0;
      const retained = p.users * (1 - (paid ? assumptions.churn : firstPaid ? assumptions.conversion : 0) / 100);
      const added = (p.id === firstAcquisition?.id ? assumptions.newUsers : 0) + (p.id === firstPaid?.id ? converted : 0);
      return { ...p, users: Math.round(retained * (1 + assumptions.growth / 100) + added),
        monthly: p.monthly * (1 + assumptions.prices / 100), annual: p.annual * (1 + assumptions.prices / 100),
        messages: data.plans.find(plan => plan.id === p.id)!.messages * (1 + assumptions.usage / 100) ** (index + 1) };
    });
    next.expenses.salaries += assumptions.hiring;
    next.expenses.marketing *= 1 + assumptions.marketing / 100;
    next.resources.forEach(r => { r.monthly *= 1 + assumptions.infrastructure / 100; });
    next.models.forEach(m => {
      if (m.input !== null) m.input *= 1 + assumptions.aiPrices / 100;
      if (m.output !== null) m.output *= 1 + assumptions.aiPrices / 100;
      if (m.cache !== null) m.cache *= 1 + assumptions.aiPrices / 100;
      if (m.direct) {
        m.direct.inputMillions *= 1 + assumptions.usage / 100;
        m.direct.outputMillions *= 1 + assumptions.usage / 100;
      }
    });
    return point;
  });
}
