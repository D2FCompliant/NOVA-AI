import { describe, expect, it } from "vitest";
import { agentLoad } from "../engine/agent-cost-engine";
import { calculate } from "../engine/financial-engine";
import { project } from "../engine/forecast-engine";
import { adjust, normalize, route } from "../engine/smart-router";
import { callCost, tokensFor } from "../engine/token-calculator";
import { defaults, makePlan, makeResource, presets } from "../scenarios/defaults";
import { installIonosCatalog } from "../scenarios/ionos-catalog";
import { simulationSchema } from "../schemas/simulation";
import { decodeScenario, encodeScenario, makeCSV, makeWorkbook } from "../services/exports";

function reference() {
  const data = defaults();
  data.plans = [{ ...makePlan("pro", "Pro"), users: 1000, monthly: 19.90, messages: 50, days: 30 }];
  data.resources = [makeResource("reference", "Infrastructure", 150)];
  return data;
}

describe("token pricing and routing", () => {
  it("prices cache as a subset and includes reasoning only once", () => {
    const data = defaults();
    const config = { ...data.tokens, history: 200, context: 100, system: 50, reasoning: 250, cache: 20 };
    const model = { ...data.models[0], cache: .05 };
    const tokens = tokensFor(2000, 1000, config);
    expect(tokens).toEqual({ input: 2350, output: 1250, cached: 470 });
    expect(callCost(tokens, model)).toBeCloseTo((1880 * .1 + 470 * .05 + 1250 * .15) / 1e6, 10);
    expect(callCost(tokens, { ...model, cache: null })).toBeCloseTo((2350 * .1 + 1250 * .15) / 1e6, 10);
    expect(tokensFor(2000, 1000, { ...config, reasoningIncluded: true }).output).toBe(1000);
    expect(callCost(tokens, { ...model, output: null })).toBeNull();
  });

  it("keeps the requested weights normalized and scopes eligibility", () => {
    const data = reference();
    const tokens = tokensFor(2000, 1000, data.tokens);
    expect(route(data, data.plans[0], tokens).map(row => row.share)).toEqual([.7, .25, .05]);
    const moved = adjust({ qwen9: 70, gptoss: 25, qwen397: 5 }, "qwen9", 80);
    expect(moved.qwen9).toBe(80);
    expect(Object.values(moved).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 8);
    expect(Object.values(normalize({ a: 0, b: 0, c: 0 })).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 8);
    data.router.mode = "plan";
    data.router.overrides["plan-pro"] = { gptoss: 100 };
    expect(route(data, data.plans[0], tokens)[0].model.id).toBe("gptoss");
    data.models.find(model => model.id === "gptoss")!.active = false;
    data.plans[0].models = ["gptoss"];
    expect(route(data, data.plans[0], tokens)).toEqual([]);
  });

  it("uses the simple route for regular calls and the task route for agentic calls", () => {
    const data = reference();
    data.router.mode = "task";
    data.router.overrides["task-Simple Chat"] = { qwen9: 100 };
    data.router.overrides["task-Research Agent"] = { qwen397: 100 };
    data.plans[0].agentic = 10;
    data.plans[0].task = "Research Agent";
    const r = calculate(data);
    expect(r.models.find(row => row.model.id === "qwen9")?.calls).toBeCloseTo(1350000);
    expect(r.models.find(row => row.model.id === "qwen397")?.calls).toBeCloseTo(750000);
  });

  it("adds only steps beyond the initial request", () => {
    const data = reference();
    const plan = data.plans[0];
    plan.agentic = 10;
    plan.task = "Research Agent";
    const load = agentLoad(data, plan, 1_500_000, 30);
    expect(load.missions).toBe(150_000);
    expect(load.calls).toBe(600_000);
    expect(calculate(data).calls).toBeCloseTo(2_100_000);
    data.agents["Research Agent"].calls = 1;
    expect(calculate(data).calls).toBeCloseTo(1_500_000);
  });
});

describe("financial engine", () => {
  it("matches the mandatory 1,000-user fixture", () => {
    const r = calculate(reference());
    expect(r.calls).toBeCloseTo(1_500_000);
    expect(r.revenue).toBeCloseTo(19_900);
    expect(r.models.find(m => m.model.id === "qwen9")?.cost).toBeCloseTo(367.5);
    expect(r.models.find(m => m.model.id === "gptoss")?.cost).toBeCloseTo(356.25);
    expect(r.models.find(m => m.model.id === "qwen397")?.cost).toBeCloseTo(360);
    expect(r.ai).toBeCloseTo(1083.75);
    expect(r.hosting).toBe(150);
    expect(r.technical).toBeCloseTo(1233.75);
    expect(r.revenue - r.technical).toBeCloseTo(18666.25);
  });

  it("separates VAT and prorates annual revenue and payment counts", () => {
    const data = reference();
    data.plans[0].annual = 120;
    data.plans[0].annualShare = 100;
    data.settings.vat = 20;
    const r = calculate(data);
    expect(r.mrr).toBe(10_000);
    expect(r.arr).toBe(120_000);
    expect(r.vat).toBe(2000);
    expect(r.fees).toBeCloseTo(12_000 * .025 + 1000 / 12 * .25);
    expect(r.operatingMargin).toBeCloseTo(r.profit / r.revenue);
    expect(r.breakEven).toBe(Math.ceil(r.fixed / (r.contribution / 1000)));
  });

  it("supports profitability, deficits, zero users and missing metrics", () => {
    const data = reference();
    expect(calculate(data).profit).toBeGreaterThan(0);
    data.plans[0].monthly = 0;
    data.expenses.cash = 3000;
    const loss = calculate(data);
    expect(loss.profit).toBeLessThan(0);
    expect(loss.revenue).toBe(0);
    expect(loss.operatingMargin).toBeNull();
    expect(loss.breakEven).toBeNull();
    expect(loss.runway).toBeCloseTo(3000 / -loss.profit);
    data.plans = [];
    expect(calculate(data)).toMatchObject({ users: 0, calls: 0, arpu: null, ai: 0, cac: null, ltv: null });
  });

  it("applies both quotas only in controlled mode and reconciles per-model costs", () => {
    const data = reference();
    data.plans[0].budget = .50;
    data.quota.global = 200;
    expect(calculate(data).ai).toBeCloseTo(1083.75);
    data.quota.controlled = true;
    const r = calculate(data);
    expect(r.ai).toBeCloseTo(200);
    expect(r.models.reduce((sum, model) => sum + model.cost, 0)).toBeCloseTo(200);
    expect(r.quota.alerts).toEqual([50, 75, 90, 100]);
    expect(r.quota.blocked).toBeGreaterThan(0);
    expect(r.quota.affected).toBe(1000);
  });

  it("projects one million users without per-user iteration or state mutation", () => {
    const data = reference();
    data.plans[0].users = 1_000_000;
    data.forecast.horizon = 60;
    const saved = structuredClone(data);
    const forecast = project(data);
    expect(forecast).toHaveLength(60);
    expect(forecast[0]).toMatchObject({ users: 1_000_000, revenue: 19_900_000, cash: null });
    expect(forecast.every(p => Number.isFinite(p.profit))).toBe(true);
    expect(data).toEqual(saved);
  });
});

describe("scenario exchange", () => {
  it("keeps the 15 presets independent", () => {
    const all = presets();
    expect(all).toHaveLength(15);
    all[0].data.models[0].input = 99;
    expect(all[1].data.models[0].input).toBe(.10);
    expect(presets()[0].data.models[0].input).toBe(.10);
  });

  it("round trips valid scenarios and rejects malformed inputs", () => {
    const scenario = { id: "reference", name: "Reference", data: reference() };
    expect(decodeScenario(encodeScenario(scenario))).toEqual(scenario);
    scenario.data.plans[0].monthly = -1;
    expect(() => decodeScenario(encodeScenario(scenario))).toThrow();
    expect(() => decodeScenario("{}")).toThrow();
    expect(simulationSchema.safeParse(defaults()).success).toBe(true);
  });

  it("writes numeric forecast rows to CSV and emits a zipped XLSX", async () => {
    const scenario = { id: "reference", name: "Reference", data: reference() };
    expect(makeCSV(scenario)).toContain("1,1000,19900,");
    const file = await makeWorkbook(scenario);
    expect([...new Uint8Array(file).slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(file.byteLength).toBeGreaterThan(4000);
  });
});

describe("IONOS catalog", () => {
  it("prices direct workloads separately from routed quotas and scales forecasts", () => {
    const data = reference();
    const meter = (id: string) => data.models.find(model => model.id === id)!.direct!;
    meter("ionos-ocr").inputMillions = 10;
    meter("ionos-ocr").outputMillions = 5;
    meter("ionos-bge").inputMillions = 50;
    meter("ionos-bge").outputMillions = 100;
    data.quota.controlled = true;
    data.quota.global = 0;
    const result = calculate(data);
    expect(result.ai).toBe(4);
    expect(result.directAI).toBe(4);
    expect(result.quota.actual).toBe(0);
    expect(result.calls).toBe(0);
    expect(result.models.find(row => row.model.id === "ionos-bge")?.output).toBe(0);
    expect(project(data)[1].ai).toBeCloseTo(4.04);
  });

  it("updates a legacy catalog without pricing user edits as official or duplicating entries", () => {
    const data = defaults();
    data.models = data.models.filter(model => !model.id.startsWith("ionos-"));
    const previous = data.models.find(model => model.id === "qwen9")!;
    Object.assign(previous, { name: "Qwen 9B", input: .20, verified: "", source: "" });
    const untouched = data.models.find(model => model.id === "gptoss")!;
    Object.assign(untouched, { name: "GPT-OSS 120B", verified: "", source: "" });
    installIonosCatalog(data);
    installIonosCatalog(data);
    expect(data.models).toHaveLength(defaults().models.length);
    expect(previous).toMatchObject({ id: "qwen9", name: "Qwen3.5-9B", input: .20, verified: "" });
    expect(untouched).toMatchObject({ id: "gptoss", name: "gpt-oss-120b", verified: "2026-12-08" });
    expect(data.router.weights.qwen9).toBe(70);
  });
});
