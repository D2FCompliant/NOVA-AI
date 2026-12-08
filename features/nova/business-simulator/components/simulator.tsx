"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownToLine, ArrowLeftRight, Bot, ChevronRight, CircleDollarSign, Cpu, Database,
  FlaskConical, Globe2, LayoutDashboard, Menu, Moon, ReceiptText, Server, Settings2, ShieldCheck,
  Sparkles, Sun, TrendingUp, UsersRound, Wallet, X,
} from "lucide-react";
import { calculate } from "../engine/financial-engine";
import { defaults as defaultsForReset } from "../scenarios/defaults";
import { useSimulator } from "../stores/simulator";
import { CostControl, Forecast, Profitability, Settings } from "./analysis-views";
import { Agents, Expenses, Infrastructure, Plans, Router, Usage } from "./configuration";
import { Dashboard } from "./dashboard";
import { formatters, translator } from "./presentation";
import { Reports, Scenarios, templateLabel, templates } from "./scenario-views";
import { Button, Select } from "./ui";

const nav = [
  { group: ["PILOTAGE", "OVERVIEW"], links: [
    ["dashboard", "Vue d’ensemble", "Executive Dashboard", LayoutDashboard],
    ["plans", "Utilisateurs & offres", "Users & Subscriptions", UsersRound],
    ["usage", "Usage IA", "AI Usage", Cpu],
    ["router", "Smart Router", "Smart Router", ArrowLeftRight],
    ["agents", "Agents & workflows", "Agents & Workflows", Bot],
  ] },
  { group: ["FINANCES", "FINANCE"], links: [
    ["infrastructure", "Infrastructure", "Infrastructure", Server],
    ["expenses", "Charges d’exploitation", "Operating Expenses", ReceiptText],
    ["profitability", "Rentabilité", "Profitability", CircleDollarSign],
    ["forecast", "Prévisions financières", "Financial Forecast", TrendingUp],
  ] },
  { group: ["SIMULATION", "SIMULATION"], links: [
    ["scenarios", "Scénarios", "Scenarios", FlaskConical],
    ["controls", "Contrôle des coûts", "Cost Control", ShieldCheck],
    ["reports", "Rapports", "Reports", ArrowDownToLine],
    ["settings", "Paramètres", "Settings", Settings2],
  ] },
] as const;

type Section = typeof nav[number]["links"][number][0];
const sections = {
  plans: Plans, usage: Usage, router: Router, agents: Agents, infrastructure: Infrastructure,
  expenses: Expenses, profitability: Profitability, forecast: Forecast, scenarios: Scenarios,
  controls: CostControl, reports: Reports, settings: Settings,
};

const descriptions: Record<Section, [string, string]> = {
  dashboard: ["Simulez les revenus, les coûts IA et la rentabilité de votre plateforme.", "Simulate your platform’s revenue, AI costs and profitability."],
  plans: ["Configurez les prix, les volumes et les quotas de vos offres NOVA.", "Set pricing, volumes and quotas for your NOVA plans."],
  usage: ["Estimez la consommation de tokens et gérez vos tarifs modèles.", "Estimate token consumption and manage model prices."],
  router: ["Répartissez les appels et comparez les stratégies multi-modèles.", "Allocate calls and compare multi-model strategies."],
  agents: ["Mesurez le surcoût des agents, outils et workflows.", "Measure incremental agent, tool and workflow costs."],
  infrastructure: ["Dimensionnez les ressources et leurs budgets mensuels.", "Size resources and their monthly budgets."],
  expenses: ["Renseignez les charges récurrentes et les paramètres de paiement.", "Set recurring expenses and payment assumptions."],
  profitability: ["Analysez vos marges, votre trésorerie et votre seuil de rentabilité.", "Review margins, cash and your break-even point."],
  forecast: ["Projetez les revenus, les coûts et la croissance de votre clientèle.", "Project revenue, costs and customer growth."],
  scenarios: ["Composez et comparez vos hypothèses de simulation.", "Create and compare your simulation assumptions."],
  controls: ["Mesurez l’effet des plafonds sur la dépense IA et les demandes.", "Measure how limits affect AI spending and requests."],
  reports: ["Téléchargez les résultats et le rapport financier de la simulation.", "Download simulation results and the financial report."],
  settings: ["Personnalisez la langue, le thème et la devise.", "Choose your language, theme and display currency."],
};

const links = nav.flatMap(group => [...group.links]);

function fromHash(): Section {
  const key = window.location.hash.slice(1);
  return links.find(([section]) => section === key)?.[0] ?? "dashboard";
}

export function Simulator() {
  const { data, update, language, theme, name, activeId, scenarios, load, setLanguage, setTheme } = useSimulator();
  const [section, setSection] = useState<Section>("dashboard");
  const [menu, setMenu] = useState(false);
  const [ready, setReady] = useState(false);
  const t = translator(language);
  const f = formatters(language, data.settings);
  const r = useMemo(() => calculate(data), [data]);
  const selected = links.find(([key]) => key === section)!;
  const Page = section === "dashboard" ? null : sections[section];
  useEffect(() => {
    const sync = () => setSection(fromHash());
    const boot = () => { sync(); setReady(true); };
    void Promise.resolve(useSimulator.persist.rehydrate()).then(boot, boot);
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);
  useEffect(() => {
    if (!menu) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  function go(next: Section) {
    if (window.location.hash !== `#${next}`) window.location.hash = next;
    setSection(next); setMenu(false); window.scrollTo({ top: 0 });
  }
  const scenarioOptions = [...scenarios, ...templates];
  const scenarioValue = scenarioOptions.some(item => item.id === activeId) ? activeId! : "";
  return <div className="app-shell" data-theme={theme} data-ready={ready}>
    <a className="skip-link" href="#main-content">{t("Aller au contenu", "Skip to content")}</a>
    {menu && <button type="button" className="mobile-overlay" aria-label={t("Fermer la navigation", "Close navigation")} onClick={() => setMenu(false)} />}
    <aside id="sidebar" className={`sidebar ${menu ? "sidebar-open" : ""}`}>
      <a href="#dashboard" className="brand" onClick={event => { event.preventDefault(); go("dashboard"); }}>
        <span className="brand-mark"><Sparkles size={22} strokeWidth={1.9} /></span>
        <span><strong>NOVA <em>AI</em></strong><small>D2F TECHNOLOGY</small></span>
      </a>
      <div className="workspace"><span className="workspace-icon"><Activity size={17} /></span><div><b>Business Simulator</b><small>{t("Espace administration", "Administration workspace")}</small></div><ChevronRight size={14} className="workspace-chevron" /></div>
      <nav aria-label={t("Navigation principale", "Main navigation")}>
        {nav.map(({ group, links }) => <div className="nav-group" key={group[0]}>
          <div className="nav-label">{t(group[0], group[1])}</div>
          {links.map(([key, fr, en, Icon]) => <a className={`nav-item ${section === key ? "active" : ""}`} href={`#${key}`}
            aria-current={section === key ? "page" : undefined} key={key} onClick={event => { event.preventDefault(); go(key); }}>
            <Icon size={17} strokeWidth={1.8} /><span>{t(fr, en)}</span>{section === key && <span className="nav-indicator" />}
          </a>)}
        </div>)}
      </nav>
      <div className="sidebar-footer"><div className="system-indicator"><span />{t("Mode simulation", "Simulation mode")}</div><small>The Enterprise AI Operating System</small></div>
    </aside>
    <div className="main-column">
      <header className="topbar">
        <div className="breadcrumbs">
          <Button variant="ghost" className="menu-button" aria-label={menu ? t("Fermer le menu", "Close menu") : t("Ouvrir le menu", "Open menu")} aria-expanded={menu} aria-controls="sidebar" onClick={() => setMenu(!menu)}>{menu ? <X size={21} /> : <Menu size={21} />}</Button>
          <span>NOVA AI</span><ChevronRight size={13} /><span className="breadcrumb-admin">Administration</span><ChevronRight size={13} className="breadcrumb-admin" /><b>Business Simulator</b>
        </div>
        <div className="top-actions">
          <span className="sync-status" title={t("Persistance locale dans ce navigateur", "Local storage in this browser")}><Database size={13} />{t("Espace local", "Local workspace")}</span>
          <Button variant="ghost" className="language-button" aria-label={t("Passer en anglais", "Switch to French")} onClick={() => setLanguage(language === "fr" ? "en" : "fr")}><Globe2 size={16} /><span>{language.toUpperCase()}</span></Button>
          <Button variant="ghost" aria-label={theme === "dark" ? t("Activer le thème clair", "Use light theme") : t("Activer le thème sombre", "Use dark theme")} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</Button>
          <span className="avatar" title="D2F Technology">D2</span>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="content">
        <div className="page-heading">
          <div className="title-block">
            <div className="eyebrow"><span className="tiny-spark"><Sparkles size={13} /></span>NOVA AI <span className="eyebrow-divider" /> {t("ESPACE FINANCE", "FINANCE WORKSPACE")}</div>
            <h1>{section === "dashboard" ? "Business Simulator" : t(selected[1], selected[2])}</h1>
            <p>{t(...descriptions[section])}</p>
          </div>
          {section === "dashboard" && <div className="hero-actions">
            <Select compact label={t("Scénario actif", "Active scenario")} value={scenarioValue} options={[["", name || t("Scénario de référence", "Baseline scenario")], ...scenarioOptions.map(item => [item.id, templateLabel(item, t)] as const)]}
              onChange={id => {
                const snapshot = scenarioOptions.find(item => item.id === id);
                if (snapshot) load({ ...snapshot, name: templateLabel(snapshot, t) });
                else load({ id: "baseline", name: "", data: defaultsForReset() });
              }} />
            <Button variant="primary" onClick={() => go("reports")}><ArrowDownToLine size={16} />{t("Exporter", "Export")}</Button>
          </div>}
        </div>
        {Page ? <Page key={section} data={data} update={update} r={r} t={t} f={f} /> : <Dashboard data={data} result={r} t={t} f={f} open={go} />}
        <footer className="content-footer"><span>D2F Technology · NOVA AI</span><span><Wallet size={13} />{t("Simulation financière", "Financial simulation")} · {data.settings.currency}</span></footer>
      </main>
    </div>
  </div>;
}
