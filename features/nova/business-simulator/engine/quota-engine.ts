export function control(rows: { cost: number; budget: number; requests: number; users: number }[], global: number | null, controlled: boolean) {
  const theoretical = rows.reduce((sum, row) => sum + row.cost, 0);
  const planLimited = rows.map(row => Math.min(row.cost, row.budget));
  const beforeGlobal = planLimited.reduce((sum, value) => sum + value, 0);
  const scale = global === null || beforeGlobal === 0 ? 1 : Math.min(1, global / beforeGlobal);
  const limited = planLimited.map(cost => cost * scale);
  const capped = limited.reduce((sum, value) => sum + value, 0);
  const budget = global ?? rows.reduce((sum, row) => sum + row.budget, 0);
  const actual = controlled ? capped : theoretical;
  return {
    theoretical, capped, actual, limited, savings: theoretical - capped,
    factors: rows.map((row, i) => controlled && row.cost > 0 ? limited[i] / row.cost : 1),
    blocked: rows.reduce((sum, row, i) => sum + (row.cost > 0 ? row.requests * (1 - limited[i] / row.cost) : 0), 0),
    affected: rows.reduce((sum, row, i) => sum + (row.cost > 0 && (limited[i] < row.cost || row.cost >= row.budget) ? row.users : 0), 0),
    remaining: Math.max(0, budget - actual), budget,
    utilization: budget ? theoretical / budget : theoretical > 0 ? Infinity : 0,
    alerts: [50, 75, 90, 100].filter(level => theoretical > 0 && theoretical >= budget * level / 100),
  };
}
