"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Banknote, ChartNoAxesCombined, CircleDollarSign, Cpu, Users, Wallet } from "lucide-react";
import type { Results } from "../engine/financial-engine";
import { project } from "../engine/forecast-engine";
import type { Simulation } from "../schemas/simulation";
import { Bars, Donut, Trend } from "./charts";
import type { Formats, Translate } from "./presentation";
import { Button, Info, Panel, Select } from "./ui";

export function Dashboard({ data, result: r, t, f, open }: {
  data: Simulation; result: Results; t: Translate; f: Formats; open: (key: "forecast" | "profitability" | "usage") => void;
}) {
  const [period, setPeriod] = useState(12);
  const [pie, setPie] = useState<"expenses" | "users">("expenses");
  const [trend, setTrend] = useState<"cashflow" | "profit" | "tokens">("cashflow");
  const forecast = useMemo(() => project({ ...data, forecast: { ...data.forecast, horizon: period === 24 ? 24 : 12 } }).slice(0, period), [data, period]);
  const kpis = [
    { icon: CircleDollarSign, color: "purple", label: t("Revenus mensuels", "Monthly revenue"), value: f.money(r.mrr), detail: `ARR · ${f.money(r.arr)}`, arrow: ArrowUpRight },
    { icon: Wallet, color: "blue", label: t("Dépenses mensuelles", "Monthly expenses"), value: f.money(r.total), detail: `${t("Coût IA", "AI cost")} · ${f.money(r.ai)}`, arrow: ArrowDownLeft },
    { icon: ChartNoAxesCombined, color: r.profit < 0 ? "red" : "green", label: t("Résultat mensuel", "Monthly profit"), value: f.money(r.profit), detail: `${t("Marge", "Margin")} · ${f.percent(r.operatingMargin)}`, arrow: r.profit < 0 ? ArrowDownLeft : ArrowUpRight },
    { icon: Users, color: "pink", label: t("Utilisateurs actifs", "Active users"), value: f.number(r.users), detail: `${f.number(r.paying)} ${t("payants", "paying")} · ${f.percent(r.payingShare)}`, arrow: null },
  ];
  const pieData = pie === "expenses" ? [
    { name: t("Modèles IA", "AI models"), value: r.ai },
    { name: t("Infrastructure", "Infrastructure"), value: r.hosting },
    { name: t("Charges opérationnelles", "Operating expenses"), value: Math.max(0, r.fixed - r.hosting + r.tools) },
    { name: t("Frais de paiement", "Payment fees"), value: r.fees },
  ] : [{ name: t("Utilisateurs gratuits", "Free users"), value: r.free }, { name: t("Utilisateurs payants", "Paying users"), value: r.paying }];
  const tokenData = r.models.map(row => ({ name: row.model.name, value: row.input + row.output,
    detail: `${t("Entrée", "Input")} ${f.number(row.input)} · ${t("Sortie", "Output")} ${f.number(row.output)}` }));
  return <>
    <div className="section-kicker"><span />{t("VUE D’ENSEMBLE FINANCIÈRE", "FINANCIAL OVERVIEW")}</div>
    <div className="kpi-grid">
      {kpis.map(({ icon: Icon, arrow: Arrow, ...kpi }) => <article className="kpi panel" key={kpi.label}>
        <div className="kpi-top"><div className={`tile-icon ${kpi.color}`}><Icon size={19} strokeWidth={1.8} /></div>
          {Arrow && <Arrow size={17} className="kpi-arrow" />}</div>
        <div className="kpi-label">{kpi.label}</div><strong title={kpi.value}>{kpi.value}</strong><span className="kpi-detail">{kpi.detail}</span>
      </article>)}
    </div>
    {r.unrouted > 0 && <div className="notice warning" role="status">{t("Routage incomplet", "Incomplete routing")} · {f.number(r.unrouted)} {t("appels sans modèle tarifé admissible", "calls without an eligible priced model")}</div>}
    {r.models.some(row => row.unpriced) && <div className="notice warning" role="status">{t("Certains volumes IONOS ont un tarif incomplet. Leur coût total est sous-estimé.", "Some IONOS volumes lack a complete rate. Their total cost is underestimated.")}</div>}
    <div className="overview-grid">
      <Panel title={t("Performance financière", "Financial performance")} description={t("Projection des revenus et dépenses mensuels", "Projected monthly revenue and expenses")}
        actions={<Select compact label={t("Période du graphique", "Chart period")} value={period} options={[[6, t("6 mois", "6 months")], [12, t("12 mois", "12 months")], [24, t("24 mois", "24 months")]]} onChange={setPeriod} />}>
        <div className="tabs-inline" aria-label={t("Série graphique", "Chart series")}>
          {([["cashflow", t("Revenus & dépenses", "Revenue & expenses")], ["profit", t("Résultat", "Profit")], ["tokens", "Tokens"]] as const)
            .map(([key, label]) => <button type="button" key={key} aria-pressed={trend === key} onClick={() => setTrend(key)}>{label}</button>)}
        </div>
        {trend === "tokens" ? <Bars data={tokenData} format={f.number} height={289} /> : <Trend data={forecast} formats={f} t={t} series={trend === "profit" ? ["profit"] : ["revenue", "expenses"]} height={244} />}
      </Panel>
      <Panel title={t("Répartition", "Breakdown")} description={pie === "expenses" ? t("Structure des coûts mensuels", "Monthly cost structure") : t("Composition de la clientèle", "Customer mix")}
        actions={<Select compact label={t("Type de répartition", "Breakdown type")} value={pie} options={[["expenses", t("Dépenses", "Expenses")], ["users", t("Utilisateurs", "Users")]]} onChange={setPie} />}>
        <Donut data={pieData} center={pie === "expenses" ? f.compact(r.total) : f.number(r.users)}
          caption={pie === "expenses" ? t("Total mensuel", "Monthly total") : t("Utilisateurs", "Users")} format={pie === "expenses" ? f.money : f.number} inactive={t("Aucune donnée", "No data")} />
      </Panel>
    </div>
    <div className="overview-grid">
      <Panel title={<><Cpu size={17} /> {t("Consommation IA par modèle", "AI usage by model")}</>} description={t("Coûts du routage et des volumes déclarés", "Routing and declared usage costs")}
        actions={<Button variant="ghost" onClick={() => open("usage")} aria-label={t("Ouvrir Usage IA", "Open AI usage")}><ArrowRight size={17} /></Button>}>
        <Bars data={r.models.filter(row => row.calls > 0 || row.directCost > 0).map(row => ({ name: row.model.name, value: row.cost, detail: `${f.number(row.calls)} ${t("appels", "calls")}` }))} format={f.money} />
      </Panel>
      <Panel title={<><Banknote size={17} /> {t("Rentabilité", "Profitability")}</>} description={t("Indicateurs unitaires et seuil d’équilibre", "Unit economics and break-even")}
        actions={<Button variant="ghost" onClick={() => open("profitability")} aria-label={t("Ouvrir Rentabilité", "Open profitability")}><ArrowRight size={17} /></Button>}>
        <div className="summary-list">
          <div><span>{t("Marge technique", "Technical margin")}</span><b>{f.percent(r.technicalMargin)}</b></div>
          <div><span>ARPU <Info text={t("Revenu mensuel HT divisé par tous les utilisateurs.", "Monthly net revenue divided by all users.")} /></span><b>{f.money(r.arpu)}</b></div>
          <div><span>{t("Coût moyen / utilisateur", "Average cost / user")}</span><b>{f.money(r.costPerUser)}</b></div>
          <div><span>{t("Seuil d’équilibre", "Break-even")}</span><b>{f.number(r.breakEven)}{r.breakEven !== null && t(" utilisateurs", " users")}</b></div>
        </div>
      </Panel>
    </div>
    <Panel title={t("Coût IA par abonnement", "AI cost by subscription")} description={t("Dépense mensuelle des offres actives", "Monthly spend for configured plans")}
      actions={<Button onClick={() => open("forecast")}>{t("Projection détaillée", "Full forecast")}<ArrowRight size={15} /></Button>}>
      <Bars data={r.rows.map(row => ({ name: row.plan.name, value: row.ai }))} format={f.money} height={Math.max(150, r.rows.length * 26)} />
    </Panel>
    <Panel title={t("Capital et trésorerie", "Capital and cash")}>
      <div className="summary-list">
        <div><span>{t("ROI mensuel", "Monthly ROI")}</span><b>{f.percent(r.roi)}</b></div>
        <div><span>{t("Trésorerie actuelle", "Current cash")}</span><b>{f.money(r.cash)}</b></div>
        <div><span>{t("Autonomie de trésorerie", "Cash runway")}</span><b>{f.number(r.runway)}{r.runway !== null && t(" mois", " months")}</b></div>
      </div>
    </Panel>
  </>;
}
