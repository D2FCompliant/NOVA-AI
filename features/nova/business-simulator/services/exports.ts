import { calculate } from "../engine/financial-engine";
import { project } from "../engine/forecast-engine";
import { exchangeSchema, type Snapshot } from "../schemas/simulation";

export function encodeScenario(snapshot: Snapshot) {
  return JSON.stringify({ version: 1, scenario: snapshot }, null, 2);
}

export function decodeScenario(raw: string) {
  return exchangeSchema.parse(JSON.parse(raw)).scenario;
}

export function download(filename: string, data: BlobPart, mime: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJSON(snapshot: Snapshot) {
  download("nova-scenario.json", encodeScenario(snapshot), "application/json");
}

type Cell = string | number | null;
type Grid = Cell[][];

function flatten(value: unknown, path = ""): Grid {
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => flatten(child, path ? `${path}.${key}` : key));
  }
  return [[path, typeof value === "number" || typeof value === "string" ? value : value === null ? null : String(value)]];
}

function tables(snapshot: Snapshot) {
  const { data, name } = snapshot;
  const results = calculate(data);
  const forecast = project(data);
  const { rows, models, quota, ...summary } = results;
  return {
    Summary: [["Metric", "Value"], ["Scenario", name], ["Date", new Date().toISOString()], ["Currency", "EUR"],
      ...flatten(summary), ...flatten({ theoretical: quota.theoretical, capped: quota.capped, blocked: quota.blocked }, "quota")],
    Forecast: [["Month", "Users", "Revenue EUR", "Expenses EUR", "AI EUR", "Profit EUR", "Cash EUR", "Cumulative EUR", "Break-even users"],
      ...forecast.map(p => [p.month, p.users, p.revenue, p.expenses, p.ai, p.profit, p.cash, p.cumulative, p.breakEven])],
    Plans: [["Plan", "Users", "MRR EUR", "AI EUR", "Requests"], ...rows.map(row => [row.plan.name, row.plan.users, row.revenue, row.ai, row.requests])],
    Models: [["Model", "Provider", "Input EUR/1M", "Output EUR/1M", "Cache EUR/1M", "Verified", "Source", "Input tokens", "Output tokens", "Monthly cost EUR"],
      ...models.map(row => [row.model.name, row.model.provider, row.model.input, row.model.output, row.model.cache, row.model.verified, row.model.source, row.input, row.output, row.cost])],
    Assumptions: [["Setting", "Value"], ...flatten(data)],
  } satisfies Record<string, Grid>;
}

function csvCell(value: Cell) {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[\s]*[=+\-@\t\r\n]/u.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function makeCSV(snapshot: Snapshot) {
  const forecast = tables(snapshot).Forecast;
  return "\ufeff" + forecast.map(row => row.map(csvCell).join(",")).join("\r\n");
}

export function exportCSV(snapshot: Snapshot) {
  download("nova-projection.csv", makeCSV(snapshot), "text/csv;charset=utf-8");
}

export async function makeWorkbook(snapshot: Snapshot) {
  const { default: writeWorkbook } = await import("write-excel-file/universal");
  const blob = await writeWorkbook(Object.entries(tables(snapshot)).map(([sheet, rows]) => ({
    sheet, stickyRowsCount: 1,
    columns: rows[0].map((_, index) => ({ width: index === 0 ? 44 : 23 })),
    data: rows.map((row, index) => index === 0
      ? row.map(value => ({ value: String(value), type: String as StringConstructor, fontWeight: "bold" as const, color: "#ffffff", backgroundColor: "#5142b8" }))
      : row),
  }))).toBlob();
  return blob.arrayBuffer();
}

export async function exportWorkbook(snapshot: Snapshot) {
  const bytes = await makeWorkbook(snapshot);
  download("nova-rapport-financier.xlsx", bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
