"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ClipboardList, Copy, Download, FileText, Plus, Printer, Save, Trash2, Upload } from "lucide-react";
import { calculate } from "../engine/financial-engine";
import { project } from "../engine/forecast-engine";
import { defaults, presets } from "../scenarios/defaults";
import { decodeScenario, exportCSV, exportJSON, exportWorkbook } from "../services/exports";
import type { Snapshot } from "../schemas/simulation";
import { useSimulator } from "../stores/simulator";
import { Trend } from "./charts";
import { forecastProfiles } from "./analysis-views";
import type { ViewProps } from "./configuration";
import { Button, Modal, Panel, Select, Table, Toggle } from "./ui";

export const templates = presets();
export function templateLabel(snapshot: Snapshot, t: ViewProps["t"]) {
  const labels: Record<string, [string, string]> = {
    "preset-prototype": ["Prototype", "Prototype"], "preset-premium": ["Offres premium", "Premium Only"],
    "preset-agentic": ["Agents intensifs", "Multi-Agent Intensive"], "preset-maximum": ["Utilisation maximale", "Maximum Usage"],
    "preset-economic": ["Routage économique", "Economic Router"], "preset-stress": ["Infrastructure sous charge", "Infrastructure Stress Test"],
  };
  return labels[snapshot.id] ? t(...labels[snapshot.id]) : snapshot.name;
}

export function Scenarios({ data, t, f }: ViewProps) {
  const { scenarios, save, load, remove, activeId, name } = useSimulator();
  const [selected, setSelected] = useState(templates[0].id);
  const [compare, setCompare] = useState<string[]>([]);
  const [editing, setEditing] = useState<"save" | "new" | false>(false);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const comparisons = useMemo(() => [...scenarios, ...templates].filter(s => compare.includes(s.id)).map(s => ({ s, result: calculate(s.data) })), [scenarios, compare]);
  const current = scenarios.find(s => s.id === activeId);
  function submit() {
    if (!draft.trim() && editing !== "save") return;
    const next = { id: editing === "save" && current ? current.id : crypto.randomUUID(),
      name: draft.trim() || current?.name || t("Simulation en cours", "Current simulation"), data: editing === "new" ? defaults() : data };
    save(next);
    load(next);
    setEditing(false);
    setMessage(t("Scénario sauvegardé dans ce navigateur.", "Scenario saved in this browser."));
  }
  return <>
    <Panel title={t("Bibliothèque de scénarios", "Scenario library")} description={t("Enregistrez des jeux d’hypothèses indépendants et comparez leurs résultats.", "Save independent sets of assumptions and compare their results.")}
      actions={<Button variant="primary" onClick={() => { setDraft(""); setEditing("new"); }}><Plus size={16} />{t("Nouveau", "New")}</Button>}>
      <div className="section-actions">
        <Button onClick={() => { setDraft(name || t("Simulation en cours", "Current simulation")); setEditing("save"); }}><Save size={15} />{t("Enregistrer la simulation", "Save current simulation")}</Button>
        <Button onClick={() => input.current?.click()}><Upload size={15} />{t("Importer JSON", "Import JSON")}</Button>
        <Button onClick={() => exportJSON({ id: activeId ?? "current", name: name || t("Simulation en cours", "Current simulation"), data })}><Download size={15} />{t("Exporter JSON", "Export JSON")}</Button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={async event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file) return;
          try {
            if (file.size > 5_000_000) throw new Error("File too large");
            const snapshot = { ...decodeScenario(await file.text()), id: crypto.randomUUID() };
            save(snapshot); load(snapshot); setMessage(t("Scénario importé.", "Scenario imported."));
          } catch { setMessage(t("Import refusé. Le fichier ne respecte pas le format NOVA v1 ou dépasse 5 Mo.", "Import refused. The file does not match NOVA v1 or exceeds 5 MB.")); }
        }} />
      </div>
      {message && <div className="notice" role="status">{message}</div>}
      <Table columns={[t("Scénario enregistré", "Saved scenario"), t("Comparer", "Compare"), t("Actions", "Actions")]}>
        {scenarios.length === 0 && <tr><td colSpan={3}>{t("Aucun scénario enregistré.", "No saved scenarios.")}</td></tr>}
        {scenarios.map(item => <tr key={item.id}>
          <td><b>{item.name}</b>{item.id === activeId && <Check size={14} className="inline-check" />}</td>
          <td><Toggle label={t(`Comparer ${item.name}`, `Compare ${item.name}`)} value={compare.includes(item.id)} onChange={value => setCompare(value ? [...compare, item.id] : compare.filter(id => id !== item.id))} /></td>
          <td><div className="row-actions"><Button onClick={() => { load(item); setMessage(t("Scénario chargé. Modifiez les hypothèses puis enregistrez.", "Scenario loaded. Edit assumptions, then save.")); }}>{t("Charger", "Load")}</Button>
            <Button variant="ghost" aria-label={t(`Dupliquer ${item.name}`, `Duplicate ${item.name}`)} onClick={() => save({ ...item, id: crypto.randomUUID(), name: `${item.name.slice(0, 105)} · ${t("copie", "copy")}` })}><Copy size={15} /></Button>
            <Button variant="ghost" aria-label={`Export JSON · ${item.name}`} onClick={() => exportJSON(item)}><Download size={15} /></Button>
            <Button variant="ghost" aria-label={t(`Supprimer ${item.name}`, `Delete ${item.name}`)} onClick={() => {
              if (window.confirm(t(`Supprimer ${item.name} ?`, `Delete ${item.name}?`))) remove(item.id);
            }}><Trash2 size={15} /></Button></div></td>
        </tr>)}
      </Table>
    </Panel>
    <Panel title={t("Scénarios prédéfinis", "Preset scenarios")}>
      <div className="section-actions">
        <Select compact label={t("Choisir un scénario", "Select preset")} value={selected} options={templates.map(s => [s.id, templateLabel(s, t)])} onChange={setSelected} />
        <Button onClick={() => {
          const snapshot = templates.find(s => s.id === selected)!;
          load({ ...snapshot, name: templateLabel(snapshot, t) }); setMessage(t("Scénario prédéfini chargé.", "Preset loaded."));
        }}>{t("Appliquer", "Apply")}</Button>
        <Toggle label={t("Inclure dans la comparaison", "Include in comparison")} value={compare.includes(selected)} onChange={value => setCompare(value ? [...compare, selected] : compare.filter(id => id !== selected))} />
      </div>
    </Panel>
    <Panel title={t("Comparaison financière", "Financial comparison")}>
      <Table columns={[t("Scénario", "Scenario"), t("Utilisateurs", "Users"), "MRR", t("Coût IA", "AI cost"), t("Dépenses", "Expenses"), t("Résultat", "Profit"), t("Marge", "Margin"), t("Seuil", "Break-even")]}>
        {[{ s: { name: t("Simulation en cours", "Current simulation"), id: "current", data }, result: calculate(data) }, ...comparisons].map(({ s, result: r }) =>
          <tr key={s.id}><td><b>{templateLabel(s, t)}</b></td><td>{f.number(r.users)}</td><td>{f.money(r.mrr)}</td><td>{f.money(r.ai)}</td><td>{f.money(r.total)}</td>
            <td>{f.money(r.profit)}</td><td>{f.percent(r.operatingMargin)}</td><td>{f.number(r.breakEven)}</td></tr>)}
      </Table>
    </Panel>
    {editing && <Modal title={editing === "new" ? t("Créer un scénario", "Create scenario") : t("Nommer la simulation", "Name simulation")} closeLabel={t("Fermer", "Close")} close={() => setEditing(false)}>
      <form onSubmit={event => { event.preventDefault(); submit(); }} className="stack">
        <label className="field"><span>{t("Nom du scénario", "Scenario name")}</span><input autoFocus required maxLength={120} value={draft} onChange={event => setDraft(event.target.value)} /></label>
        <Button type="submit" variant="primary"><Save size={15} />{t("Enregistrer", "Save")}</Button>
      </form>
    </Modal>}
  </>;
}

export function Reports({ data, r, t, f }: ViewProps) {
  const name = useSimulator(state => state.name) || t("Scénario de référence", "Baseline scenario");
  const activeId = useSimulator(state => state.activeId) ?? "current";
  const points = useMemo(() => project(data), [data]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const snapshot = { id: activeId, name, data };
  return <>
    <Panel className="no-print" title={t("Exporter la simulation", "Export simulation")}
      description={t("Le rapport ci-dessous est prêt à imprimer ou à enregistrer en PDF.", "The report below is ready to print or save as PDF.")}>
      <div className="section-actions">
        <Button variant="primary" onClick={() => window.print()}><Printer size={16} />{t("Imprimer / PDF", "Print / PDF")}</Button>
        <Button disabled={busy} onClick={async () => {
          setBusy(true); setError("");
          try { await exportWorkbook(snapshot); } catch { setError(t("Impossible de générer le classeur.", "Unable to generate workbook.")); }
          finally { setBusy(false); }
        }}><Download size={15} />{busy ? t("Génération…", "Generating…") : "Excel XLSX"}</Button>
        <Button onClick={() => exportCSV(snapshot)}><FileText size={15} />CSV</Button>
        <Button onClick={() => exportJSON(snapshot)}><ClipboardList size={15} />JSON</Button>
      </div>
      {error && <div className="notice warning" role="alert">{error}</div>}
    </Panel>
    <article className="report">
      <Panel title="D2F Technology · NOVA AI" description={`${t("Rapport financier", "Financial report")} · ${name}`}>
        <p className="report-date">{f.date(new Date())} · {data.settings.currency}</p>
        <dl className="summary-list">
          {[[t("Chiffre d’affaires HT", "Net revenue"), f.money(r.revenue)], [t("Dépenses mensuelles", "Monthly expenses"), f.money(r.total)],
            [t("Résultat mensuel", "Monthly profit"), f.money(r.profit)], [t("Marge d’exploitation", "Operating margin"), f.percent(r.operatingMargin)],
            [t("Seuil de rentabilité (utilisateurs)", "Break-even (users)"), f.number(r.breakEven)], [t("Investissement initial", "Initial investment"), f.money(data.expenses.investment)]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </Panel>
      <Panel title={t("Hypothèses de simulation", "Simulation assumptions")} description={`${t(...forecastProfiles[data.forecast.profile])} · ${data.forecast.horizon} ${t("mois", "months")}`}>
        <p>{t("Croissance mensuelle", "Monthly growth")} {f.percent(data.forecast.growth / 100)} · {t("Conversion", "Conversion")} {f.percent(data.forecast.conversion / 100)} · Churn {f.percent(data.forecast.churn / 100)} · {t("TVA", "VAT")} {f.percent(data.settings.vat / 100)}</p>
        <Table columns={[t("Offre", "Plan"), t("Utilisateurs", "Users"), t("Prix / mois", "Monthly price"), t("Messages / jour", "Messages / day"), t("Jours actifs", "Active days"), t("Budget / utilisateur", "Budget / user")]}>
          {data.plans.map(p => <tr key={p.id}><td>{p.name}</td><td>{f.number(p.users)}</td><td>{f.money(p.monthly)}</td><td>{f.number(p.messages)}</td><td>{f.number(data.tokens.usePlan ? p.days : data.tokens.days)}</td><td>{f.money(p.budget)}</td></tr>)}
        </Table>
      </Panel>
      <Panel title={t("Tarifs modèles", "Model rates")} description={t("Tarifs par million de tokens", "Rates per million tokens")}>
        <Table columns={[t("Modèle", "Model"), t("Entrée", "Input"), t("Sortie", "Output"), "Cache", t("Vérification", "Verification")]}>
          {data.models.map(m => <tr key={m.id}><td>{m.name}</td><td>{f.money(m.input)}</td><td>{m.direct?.meter === "tokens" ? "—" : f.money(m.output)}</td><td>{f.money(m.cache)}</td><td>
            {m.source ? <a href={m.source} target="_blank" rel="noreferrer">{m.verified || t("Source", "Source")}</a> : m.verified || t("Non vérifié", "Unverified")}
          </td></tr>)}
        </Table>
      </Panel>
      <Panel title={t("Projection financière", "Financial forecast")}><Trend data={points} t={t} formats={f} series={["revenue", "expenses", "profit"]} />
        <Table columns={[t("Mois", "Month"), t("Revenus", "Revenue"), t("Dépenses", "Expenses"), t("Résultat", "Profit"), t("Résultat cumulé", "Cumulative profit")]}>
          {points.map(p => <tr key={p.month}><td>M{p.month}</td><td>{f.money(p.revenue)}</td><td>{f.money(p.expenses)}</td><td>{f.money(p.profit)}</td><td>{f.money(p.cumulative)}</td></tr>)}
        </Table>
      </Panel>
      <Panel title={t("Risques et données manquantes", "Risks and missing inputs")}>
        <ul className="risk-list">
          {data.models.some(model => model.active && !model.verified) && <li>{t("Tarifs IA actifs à vérifier auprès des fournisseurs.", "Verify active AI rates with providers.")}</li>}
          {r.unrouted > 0 && <li>{f.number(r.unrouted)} {t("appels sans modèle admissible. Leur coût manque à la projection.", "calls lack an eligible model. Their cost is missing from the projection.")}</li>}
          {r.models.some(row => row.unpriced) && <li>{t("Des volumes IONOS sont déclarés avec des tarifs incomplets.", "Declared IONOS volumes have incomplete rates.")}</li>}
          {r.quota.savings > .00001 && <li>{t("Dépassement projeté des quotas", "Projected quota overrun")} · {f.money(r.quota.savings)}</li>}
          {r.cash === null && <li>{t("Trésorerie de départ absente.", "Opening cash is missing.")}</li>}
          <li>{t("Les budgets d’infrastructure sont indicatifs. Les quotas simulent la consommation.", "Infrastructure budgets are indicative. Quotas model usage.")}</li>
        </ul>
      </Panel>
    </article>
  </>;
}
