"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Globe2, Moon, Sun } from "lucide-react";
import { project } from "../engine/forecast-engine";
import { outlooks } from "../scenarios/defaults";
import { horizonOptions, type Simulation } from "../schemas/simulation";
import { useSimulator } from "../stores/simulator";
import { Trend } from "./charts";
import type { ViewProps } from "./configuration";
import { Button, Num, Panel, Select, Table, Toggle } from "./ui";

export function Profitability({ r, t, f }: ViewProps) {
  const units = r.breakEven === null ? f.number(null) : `${f.number(r.breakEven)} ${t("utilisateurs", "users")}`;
  const months = (value: number | null) => value === null ? f.number(null) : `${f.number(value)} ${t("mois", "months")}`;
  const groups = [
    [t("Revenus et clientèle", "Revenue and customers"), [
      [t("Chiffre d’affaires HT", "Net revenue"), f.money(r.revenue)], ["MRR", f.money(r.mrr)], ["ARR", f.money(r.arr)], [t("TVA collectée", "VAT collected"), f.money(r.vat)],
      [t("Utilisateurs", "Users"), f.number(r.users)], [t("Gratuits", "Free"), f.number(r.free)], [t("Payants", "Paying"), f.number(r.paying)], [t("Part payante", "Paid share"), f.percent(r.payingShare)], ["ARPU", f.money(r.arpu)],
    ]],
    [t("Coûts et résultat", "Costs and profit"), [
      [t("Modèles IA", "AI models"), f.money(r.ai)], [t("Hébergement", "Hosting"), f.money(r.hosting)], [t("Outils agentiques", "Agent tools"), f.money(r.tools)],
      [t("Coût technique", "Technical cost"), f.money(r.technical)], [t("Frais de paiement", "Payment fees"), f.money(r.fees)], [t("Coûts fixes", "Fixed costs"), f.money(r.fixed)],
      [t("Coûts variables", "Variable costs"), f.money(r.variable)], [t("Charges totales", "Total operating expenses"), f.money(r.total)],
      [t("Contribution", "Contribution margin"), f.money(r.contribution)], [t("Résultat d’exploitation", "Operating profit"), f.money(r.profit)],
      [t("Marge technique", "Technical margin"), f.percent(r.technicalMargin)], [t("Marge d’exploitation", "Operating margin"), f.percent(r.operatingMargin)],
    ]],
    [t("Capital et économie unitaire", "Capital and unit economics"), [
      [t("Coût moyen / utilisateur", "Average cost / user"), f.money(r.costPerUser)], [t("Seuil de rentabilité", "Break-even"), units],
      [t("ROI mensuel", "Monthly ROI"), f.percent(r.roi)], [t("Retour sur investissement", "Payback period"), months(r.payback)], [t("Trésorerie", "Cash"), f.money(r.cash)],
      [t("Autonomie de trésorerie", "Cash runway"), months(r.runway)], ["CAC", f.money(r.cac)], ["LTV", f.money(r.ltv)], ["LTV / CAC", f.number(r.ltvCac)],
    ]],
  ] as const;
  return <div className="finance-grid">{groups.map(([title, rows]) => <Panel key={title} title={title}><dl className="summary-list">{rows.map(([name, value]) =>
    <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></Panel>)}</div>;
}

export function Forecast({ data, update, t, f }: ViewProps) {
  const points = useMemo(() => project(data), [data]);
  const last = points.at(-1)!;
  const recovery = points.find(point => point.cumulative >= 0);
  const fields = [
    ["growth", "Croissance mensuelle (%)", "Monthly growth (%)", -100, 1000],
    ["newUsers", "Nouveaux utilisateurs / mois", "New users / month", 0, 1e12, 1],
    ["conversion", "Conversion gratuite → payante (%)", "Free → paid conversion (%)", 0, 100],
    ["churn", "Churn payant mensuel (%)", "Monthly paid churn (%)", 0, 100],
    ["prices", "Évolution mensuelle des prix (%)", "Monthly price change (%)", -100, 1000],
    ["aiPrices", "Évolution des tarifs IA (%)", "AI pricing change (%)", -100, 1000],
    ["usage", "Évolution de l’utilisation (%)", "Usage change (%)", -100, 1000],
    ["hiring", "Hausse mensuelle de la masse salariale (€)", "Monthly payroll increase (€)", 0, 1e12],
    ["marketing", "Évolution du marketing (%)", "Marketing change (%)", -100, 1000],
    ["infrastructure", "Évolution de l’infrastructure (%)", "Infrastructure change (%)", -100, 1000],
  ] as const;
  const [series, setSeries] = useState<"activity" | "cash">("activity");
  return <>
    <Panel title={t("Projection financière", "Financial forecast")} description={t("Le premier mois reprend la simulation en cours.", "The first month uses the current simulation.")}
      actions={<Select compact label={t("Horizon", "Horizon")} value={data.forecast.horizon} options={horizonOptions.map(months => [months, `${months} ${t("mois", "months")}`])} onChange={horizon => update(d => { d.forecast.horizon = horizon; })} />}>
      <div className="tabs-inline"><button type="button" aria-pressed={series === "activity"} onClick={() => setSeries("activity")}>{t("Activité", "Activity")}</button>
        <button type="button" aria-pressed={series === "cash"} onClick={() => setSeries("cash")}>{t("Capital", "Capital")}</button></div>
      <Trend data={points} t={t} formats={f} series={series === "activity" ? ["revenue", "expenses", "profit"] : data.expenses.cash === null ? ["cumulative"] : ["cash", "cumulative"]} />
      <div className="notice"><span>{t("Investissement initial", "Initial investment")} · {f.money(data.expenses.investment)}</span>
        <span>{t("Résultat cumulé final", "Final cumulative profit")} · {f.money(last.cumulative)}</span>
        <span>{t("Récupération de l’investissement", "Investment recovery")} · {recovery ? `M${recovery.month}` : t("Hors période", "Outside forecast")}</span></div>
    </Panel>
    <Panel title={t("Hypothèses de croissance", "Growth assumptions")} actions={<Select compact label={t("Scénario de croissance", "Growth scenario")} value={data.forecast.profile}
      options={[["pessimistic", t("Pessimiste", "Pessimistic")], ["realistic", t("Réaliste", "Realistic")], ["optimistic", t("Optimiste", "Optimistic")]]}
      onChange={profile => update(d => { d.forecast = { ...d.forecast, ...outlooks[profile], profile }; })} />}>
      <div className="form-grid">{fields.map(([key, fr, en, min, max, step]) => <Num key={key} label={t(fr, en)} value={data.forecast[key]} min={min} max={max} step={step} onChange={value => update(d => { d.forecast[key] = value ?? 0; })} />)}</div>
    </Panel>
    <Panel title={t("Détail mensuel", "Monthly detail")}><Table columns={[t("Mois", "Month"), t("Utilisateurs", "Users"), t("Revenus", "Revenue"), t("Dépenses", "Expenses"), t("IA", "AI"), t("Résultat", "Profit"), t("Trésorerie", "Cash"), t("Cumul", "Cumulative"), t("Seuil (utilisateurs)", "Break-even (users)")]}>
      {points.map(point => <tr key={point.month}><td>M{point.month}</td><td>{f.number(point.users)}</td><td>{f.money(point.revenue)}</td><td>{f.money(point.expenses)}</td><td>{f.money(point.ai)}</td><td>{f.money(point.profit)}</td>
        <td>{f.money(point.cash)}</td><td>{f.money(point.cumulative)}</td><td>{f.number(point.breakEven)}</td></tr>)}</Table></Panel>
  </>;
}

export function CostControl({ data, update, r, t, f }: ViewProps) {
  const q = r.quota;
  return <>
    <Panel title={t("Politique de consommation", "Usage policy")} description={t("Projection des quotas pour les appels routés.", "Quota projection for routed requests.")}>
      <div className="form-grid">
        <Select label={t("Mode de consommation", "Usage mode")} value={data.quota.controlled ? "controlled" : "unrestricted"}
          options={[["unrestricted", t("Consommation libre", "Unrestricted usage")], ["controlled", t("Consommation plafonnée", "Controlled usage")]]}
          onChange={mode => update(d => { d.quota.controlled = mode === "controlled"; })} />
        <Num label={t("Plafond global mensuel (€)", "Global monthly cap (€)")} value={data.quota.global} placeholder={t("Sans plafond global", "No global cap")}
          onChange={value => update(d => { d.quota.global = value; })} />
      </div>
      {r.directAI > 0 && <div className="notice">{t("Budget IA hors routage, en plus de ces plafonds", "AI budget outside routing, in addition to these caps")} · {f.money(r.directAI)}</div>}
      <div className="thresholds">{[50, 75, 90, 100].map(level => <span key={level} className={q.alerts.includes(level) ? "threshold reached" : "threshold"}>
        {q.alerts.includes(level) ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />} {level} %
      </span>)}</div>
      <div className={`notice ${q.alerts.includes(100) ? "warning" : ""}`}><b>{t("Utilisation théorique du budget", "Theoretical budget usage")} · {q.utilization === Infinity ? t("Budget nul avec consommation", "Usage with zero budget") : f.percent(q.utilization)}</b>
        <span>{t("Risque de dépassement", "Overrun risk")} · {q.savings > .00001 ? t("Dépassement projeté", "Projected overspend") : t("Aucun dépassement projeté", "No projected overspend")}</span></div>
    </Panel>
    <Panel title={t("Effet des quotas", "Quota impact")}>
      <dl className="summary-list">
        {[[t("Coût théorique", "Theoretical cost"), f.money(q.theoretical)], [t("Coût plafonné", "Capped cost"), f.money(q.capped)],
          [t("Économie potentielle", "Potential savings"), f.money(q.savings)], [t("Demandes potentiellement bloquées", "Potentially blocked requests"), f.number(q.blocked)],
          [t("Utilisateurs atteignant leur quota", "Users reaching quota"), f.number(q.affected)], [t("Budget restant", "Remaining budget"), f.money(q.remaining)],
          [t("Crédits supplémentaires nécessaires", "Extra credits needed"), f.money(q.savings)]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </Panel>
    <Panel title={t("Quotas par abonnement", "Quotas by subscription")}>
      <Table columns={[t("Offre", "Plan"), t("Budget", "Budget"), t("Théorique", "Theoretical"), t("Plafonné", "Capped"), t("Utilisation théorique", "Theoretical utilization")]}>
        {r.rows.map((row, i) => <tr key={row.plan.id}><td>{row.plan.name}</td><td>{f.money(row.budget)}</td><td>{f.money(row.cost)}</td>
          <td>{f.money(q.limited[i])}</td><td>{row.budget > 0 ? f.percent(row.cost / row.budget) : row.cost > 0 ? t("Budget nul", "Zero budget") : "0 %"}</td></tr>)}
      </Table>
    </Panel>
  </>;
}

export function Settings({ data, update, t }: ViewProps) {
  const language = useSimulator(state => state.language);
  const theme = useSimulator(state => state.theme);
  const setLanguage = useSimulator(state => state.setLanguage);
  const setTheme = useSimulator(state => state.setTheme);
  const currencies = ["EUR", "USD", "GBP", "CHF", "CAD"] as const;
  return <>
    <Panel title={t("Préférences d’affichage", "Display preferences")}>
      <div className="form-grid">
        <div><Globe2 size={18} className="form-icon" /><Select label={t("Langue", "Language")} value={language} options={[["fr", "Français"], ["en", "English"]]} onChange={setLanguage} /></div>
        <div>{theme === "dark" ? <Moon size={18} className="form-icon" /> : <Sun size={18} className="form-icon" />}
          <Select label={t("Thème", "Theme")} value={theme} options={[["dark", t("Sombre", "Dark")], ["light", t("Clair", "Light")]]} onChange={setTheme} /></div>
      </div>
    </Panel>
    <Panel title={t("Devises et TVA", "Currency and VAT")} description={t("Les hypothèses tarifaires sont en EUR. La devise de présentation utilise un taux saisi manuellement.", "Pricing inputs use EUR. Display currency uses a manually entered rate.")}>
      <div className="form-grid">
        <Select label={t("Devise d’affichage", "Display currency")} value={data.settings.currency} options={currencies.map(currency => [currency, currency])}
          onChange={value => update(d => { d.settings.currency = value; if (value === "EUR") d.settings.fx = 1; })} />
        {data.settings.currency !== "EUR" && <Num label={`${data.settings.currency} / EUR`} value={data.settings.fx} min={.000001} max={1e6} onChange={value => update(d => { d.settings.fx = value ?? 1; })} />}
        <Num label={t("TVA (%)", "VAT (%)")} value={data.settings.vat} max={100} onChange={value => update(d => { d.settings.vat = value ?? 0; })} />
      </div>
    </Panel>
    <Panel title={t("Préférences de calcul", "Calculation preferences")}>
      <Toggle label={t("Appliquer les plafonds de consommation", "Apply usage caps")} value={data.quota.controlled} onChange={value => update(d => { d.quota.controlled = value; })} />
      <div className="section-actions"><Button onClick={() => {
        if (data.settings.currency !== "EUR" || data.settings.vat) update(d => { d.settings = { currency: "EUR", fx: 1, vat: 0 }; });
      }}>{t("Réinitialiser devise et TVA", "Reset currency and VAT")}</Button></div>
    </Panel>
  </>;
}

export const forecastProfiles: Record<Simulation["forecast"]["profile"], [string, string]> = {
  pessimistic: ["Pessimiste", "Pessimistic"], realistic: ["Réaliste", "Realistic"], optimistic: ["Optimiste", "Optimistic"],
};
