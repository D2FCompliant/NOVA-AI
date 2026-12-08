"use client";

import { useState } from "react";
import { Copy, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { fixedExpenseKeys, type Results } from "../engine/financial-engine";
import { defaults, makeModel, makePlan, makeResource, profiles } from "../scenarios/defaults";
import { adjust, normalize, route } from "../engine/smart-router";
import { tokensFor } from "../engine/token-calculator";
import { providers, taskTypes, type Simulation, type Task } from "../schemas/simulation";
import { IonosPanel } from "./ionos-panel";
import type { Formats, Translate } from "./presentation";
import { Button, Modal, Num, Panel, Select, Table, Text, Toggle } from "./ui";

export type ViewProps = { data: Simulation; update: (change: (data: Simulation) => void) => void; r: Results; t: Translate; f: Formats };
type NumberField<T> = readonly [keyof T, string, string, number?, number?, number?];

function EditNumbers<T extends object>({ data, fields, change, t }: {
  data: T; fields: readonly NumberField<T>[]; change: (key: keyof T, value: number | null) => void; t: Translate;
}) {
  return <div className="form-grid">{fields.map(([key, fr, en, max, step, min]) => <Num key={String(key)} label={t(fr, en)}
    value={typeof data[key] === "number" ? data[key] : null} max={max} min={min} step={step} onChange={value => change(key, value)} />)}</div>;
}
const defaultsToZero = (value: number | null) => value ?? 0;

export function Plans({ data, update, r, t, f }: ViewProps) {
  const [id, select] = useState<string>();
  const selected = data.plans.find(plan => plan.id === id);
  const fields = [
    ["monthly", "Prix mensuel HT (€)", "Monthly price before tax (€)"], ["annual", "Prix annuel HT (€)", "Annual price before tax (€)"],
    ["annualShare", "Abonnés facturés à l’année (%)", "Annually billed subscribers (%)", 100], ["users", "Utilisateurs", "Users", 1e12, 1],
    ["messages", "Messages par jour", "Messages per day", 1e12, 1], ["days", "Jours actifs", "Active days", 31, 1],
    ["input", "Tokens entrants moyens", "Average input tokens", 1e12, 1], ["output", "Tokens sortants moyens", "Average output tokens", 1e12, 1],
    ["budget", "Budget IA / utilisateur (€)", "AI budget / user (€)"], ["credits", "Crédits / utilisateur (€)", "Extra credits / user (€)"],
    ["agents", "Agents autorisés", "Agent allowance", 1e12, 1], ["workflows", "Workflows autorisés", "Workflow allowance", 1e12, 1],
    ["storage", "Stockage (Go)", "Storage (GB)"], ["compute", "Quota R/Python (h)", "R/Python allowance (h)"],
    ["web", "Recherches Web autorisées", "Web search allowance", 1e12, 1], ["agentic", "Demandes agentiques (%)", "Agentic requests (%)", 100],
  ] as const;
  return <Panel title={t("Catalogue d’abonnements", "Subscription catalog")}
    description={t("La facturation annuelle est lissée sur douze mois.", "Annual billing is spread over twelve months.")}
    actions={<Button variant="primary" disabled={data.plans.length >= 200} onClick={() => {
      const newId = crypto.randomUUID(); update(d => d.plans.push(makePlan(newId, t("Nouvelle offre", "New plan")))); select(newId);
    }}><Plus size={16} />{t("Ajouter une offre", "Add plan")}</Button>}>
    <Table columns={[t("Offre", "Plan"), t("Utilisateurs", "Users"), t("Prix / mois", "Monthly price"), "MRR", t("Coût IA", "AI cost"), t("Actions", "Actions")]}>
      {r.rows.map(row => <tr key={row.plan.id}>
        <td><b>{row.plan.name}</b></td><td>{f.number(row.plan.users)}</td><td>{f.money(row.plan.monthly)}</td><td>{f.money(row.revenue)}</td><td>{f.money(row.ai)}</td>
        <td><div className="row-actions"><Button variant="ghost" aria-label={t(`Modifier ${row.plan.name}`, `Edit ${row.plan.name}`)} onClick={() => select(row.plan.id)}><SlidersHorizontal size={16} /></Button>
          <Button variant="ghost" disabled={data.plans.length >= 200} aria-label={t(`Dupliquer ${row.plan.name}`, `Duplicate ${row.plan.name}`)} onClick={() => {
            const copy = crypto.randomUUID(); update(d => {
              d.plans.push({ ...structuredClone(row.plan), id: copy, name: `${row.plan.name.slice(0, 105)} · ${t("copie", "copy")}` });
              if (d.router.overrides[`plan-${row.plan.id}`]) d.router.overrides[`plan-${copy}`] = { ...d.router.overrides[`plan-${row.plan.id}`] };
            }); select(copy);
          }}><Copy size={16} /></Button>
          <Button variant="ghost" aria-label={t(`Supprimer ${row.plan.name}`, `Delete ${row.plan.name}`)} onClick={() => {
            if (window.confirm(t(`Supprimer ${row.plan.name} ?`, `Delete ${row.plan.name}?`))) update(d => {
              d.plans = d.plans.filter(plan => plan.id !== row.plan.id); delete d.router.overrides[`plan-${row.plan.id}`];
            });
          }}><Trash2 size={16} /></Button></div></td>
      </tr>)}
    </Table>
    {selected && <Modal title={selected.name} close={() => select(undefined)} closeLabel={t("Fermer", "Close")}>
      <Text label={t("Nom de l’offre", "Plan name")} value={selected.name} onChange={name => update(d => { d.plans.find(p => p.id === id)!.name = name; })} />
      <EditNumbers data={selected} fields={fields} change={(key, value) => update(d => { d.plans.find(p => p.id === id)![key as typeof fields[number][0]] = defaultsToZero(value); })} t={t} />
      <Select label={t("Type de tâche agentique", "Agentic task type")} value={selected.task} options={taskTypes.map(task => [task, task])}
        onChange={task => update(d => { d.plans.find(p => p.id === id)!.task = task; })} />
      <fieldset><legend>{t("Modèles autorisés · aucun coché = tous", "Allowed models · none checked = all")}</legend>
        <div className="check-grid">{data.models.filter(model => !model.direct).map(model => <Toggle key={model.id} label={model.name} value={selected.models.includes(model.id)} onChange={value => update(d => {
          const plan = d.plans.find(p => p.id === id)!;
          plan.models = value ? [...plan.models, model.id] : plan.models.filter(mid => mid !== model.id);
        })} />)}</div></fieldset>
    </Modal>}
  </Panel>;
}

export function Usage({ data, update, r, t, f }: ViewProps) {
  const [id, select] = useState<string>();
  const selected = data.models.find(model => model.id === id);
  const modelFields = [
    ["input", "Entrée (€/1 M)", "Input (€/1M)"], ["output", "Sortie (€/1 M)", "Output (€/1M)"], ["cache", "Cache (€/1 M)", "Cache (€/1M)"],
    ["context", "Fenêtre de contexte", "Context window", 1e12, 1], ["latency", "Latence (ms)", "Latency (ms)"],
    ["availability", "Disponibilité (%)", "Availability (%)", 100],
  ] as const;
  const tokenFields = [
    ["input", "Tokens entrants", "Input tokens", 1e12, 1], ["output", "Tokens sortants", "Output tokens", 1e12, 1], ["days", "Jours actifs", "Active days", 31, 1],
    ["history", "Historique conversationnel", "Conversation history", 1e12, 1], ["context", "Contexte documentaire", "Document context", 1e12, 1],
    ["system", "System prompt", "System prompt", 1e12, 1], ["reasoning", "Tokens de raisonnement", "Reasoning tokens", 1e12, 1],
    ["cache", "Part de l’entrée en cache (%)", "Cached input share (%)", 100], ["additional", "Appels supplémentaires / demande", "Additional calls / request"], ["retries", "Taux de nouvelle tentative (%)", "Retry rate (%)", 100],
  ] as const;
  const tokens = tokensFor(data.tokens.input, data.tokens.output, data.tokens);
  const routePreview = route(data, undefined, tokens);
  return <>
    <IonosPanel data={data} update={update} r={r} t={t} f={f} />
    <Panel title={t("Calculateur de tokens", "Token calculator")} description={t("Les montants sont calculés en EUR avant conversion d’affichage.", "Amounts are calculated in EUR before display conversion.")}>
      <div className="check-grid">
        <Toggle label={t("Utiliser les tokens et jours propres à chaque offre", "Use plan-specific token counts and active days")} value={data.tokens.usePlan} onChange={value => update(d => { d.tokens.usePlan = value; })} />
        <Toggle label={t("Raisonnement déjà inclus en sortie", "Reasoning already included in output")} value={data.tokens.reasoningIncluded} onChange={value => update(d => { d.tokens.reasoningIncluded = value; })} />
      </div>
      <EditNumbers data={data.tokens} fields={tokenFields} change={(key, value) => update(d => { d.tokens[key as typeof tokenFields[number][0]] = defaultsToZero(value); })} t={t} />
      <div className="notice"><b>{t("Estimation par appel", "Per-call estimate")} · {routePreview.length ? f.micro(routePreview.reduce((sum, row) => sum + row.cost * row.share, 0)) : f.money(null)}</b>
        <span>{t("((entrée hors cache × tarif d’entrée) + (entrée en cache × tarif cache) + (sortie × tarif de sortie)) ÷ 1 000 000. Sans tarif cache, toute l’entrée est facturée au tarif standard. Le raisonnement est ajouté seulement s’il est hors sortie.", "((uncached input × input rate) + (cached input × cache rate) + (output × output rate)) ÷ 1,000,000. With no cache rate, all input is billed at the regular rate. Reasoning is added only when excluded from output.")}</span>
        <span>{t("Entrée effective", "Effective input")} {f.number(tokens.input)} · {t("Sortie effective", "Effective output")} {f.number(tokens.output)} · {t("Part cachable", "Cacheable input")} {f.number(tokens.cached)}</span>
      </div>
    </Panel>
    <Panel title={t("Catalogue des modèles", "Model registry")} description={t("Tarifs indicatifs de simulation. Les champs sans prix restent indisponibles pour le routage.", "Indicative simulation rates. Models without complete prices are unavailable for routing.")}
      actions={<Button variant="primary" disabled={data.models.length >= 200} onClick={() => {
        const newId = crypto.randomUUID(); update(d => d.models.push(makeModel(newId, t("Nouveau modèle", "New model")))); select(newId);
      }}><Plus size={16} />{t("Ajouter", "Add")}</Button>}>
      <Table columns={[t("Modèle", "Model"), t("Fournisseur", "Provider"), t("Entrée / 1 M", "Input / 1M"), t("Sortie / 1 M", "Output / 1M"), t("Appels", "Calls"), t("Coût IA", "AI cost"), t("Statut tarif", "Rate status"), t("Actions", "Actions")]}>
        {r.models.map(row => <tr key={row.model.id}><td><b>{row.model.name}</b></td><td>{row.model.provider}</td><td>{f.money(row.model.input)}</td><td>{row.model.direct?.meter === "tokens" ? "—" : f.money(row.model.output)}</td>
          <td>{f.number(row.calls)}</td><td>{f.money(row.cost)}</td><td><span className="pill">{row.model.verified || t("Non vérifié", "Unverified")}</span></td>
          <td><div className="row-actions"><Button variant="ghost" aria-label={t(`Modifier ${row.model.name}`, `Edit ${row.model.name}`)} onClick={() => select(row.model.id)}><SlidersHorizontal size={16} /></Button>
            <Button variant="ghost" aria-label={t(`Supprimer ${row.model.name}`, `Delete ${row.model.name}`)}
              title={data.plans.some(p => p.models.includes(row.model.id)) ? t("Retirez le modèle des offres avant de le supprimer.", "Remove the model from plans before deleting it.") : undefined}
              disabled={data.plans.some(p => p.models.includes(row.model.id))} onClick={() => {
              update(d => {
                d.models = d.models.filter(model => model.id !== row.model.id);
                delete d.router.weights[row.model.id]; d.router.weights = normalize(d.router.weights);
                for (const key of Object.keys(d.router.overrides)) { delete d.router.overrides[key][row.model.id]; d.router.overrides[key] = normalize(d.router.overrides[key]); }
                if (d.router.benchmark === row.model.id) d.router.benchmark = "";
              });
            }}><Trash2 size={16} /></Button></div></td></tr>)}
      </Table>
      {selected && <Modal title={selected.name} close={() => select(undefined)} closeLabel={t("Fermer", "Close")}>
        <div className="form-grid">
          {([["name", "Nom", "Name"], ["category", "Catégorie", "Category"], ["capabilities", "Capacités", "Capabilities"], ["verified", "Tarif vérifié le", "Rate checked on"], ["source", "Source tarifaire (URL)", "Pricing source (URL)"]] as const).map(([key, fr, en]) => <Text key={key} label={t(fr, en)} value={selected[key]} max={key === "capabilities" ? 400 : undefined} type={key === "verified" ? "date" : key === "source" ? "url" : "text"} onChange={value => update(d => { d.models.find(m => m.id === selected.id)![key] = value; })} />)}
          <Select label={t("Fournisseur", "Provider")} value={selected.provider} options={providers.map(provider => [provider, provider])} onChange={value => update(d => { d.models.find(m => m.id === selected.id)!.provider = value; })} />
        </div>
        <EditNumbers data={selected} fields={selected.direct?.meter === "tokens" ? modelFields.filter(([key]) => key !== "output" && key !== "cache") : selected.direct ? modelFields.filter(([key]) => key !== "cache") : modelFields} t={t} change={(key, value) => update(d => {
          const model = d.models.find(m => m.id === selected.id)!;
          if ((key === "input" || key === "output" || key === "cache") && model[key] !== value) {
            model[key] = value;
            model.verified = "";
          }
          if (key === "context" || key === "latency" || key === "availability") model[key] = defaultsToZero(value);
        })} />
        <div className="check-grid">{([["active", t("Actif", "Active")], ["tools", t("Support des outils", "Tool support")]] as const).map(([key, label]) => <Toggle key={key} label={label} value={selected[key]} onChange={value => update(d => { d.models.find(m => m.id === selected.id)![key] = value; })} />)}</div>
        <small>ID · {selected.id}</small>
      </Modal>}
    </Panel>
  </>;
}

export function Router({ data, update, r, t, f }: ViewProps) {
  const mode = data.router.mode;
  const [scope, setScope] = useState("");
  const scopes = mode === "plan" ? data.plans.map(plan => [`plan-${plan.id}`, plan.name] as const) : mode === "task" ? taskTypes.map(task => [`task-${task}`, task] as const) : [];
  const scoped = scopes.find(([key]) => key === scope)?.[0] ?? scopes[0]?.[0];
  const key = mode === "custom" ? "custom" : scoped;
  const routable = data.models.filter(model => !model.direct);
  const modelIds = routable.map(model => model.id);
  const raw = (key ? data.router.overrides[key] : undefined) ?? data.router.weights;
  const weights = normalize(Object.fromEntries(modelIds.map(id => [id, raw[id] ?? 0])));
  const base = tokensFor(data.tokens.input, data.tokens.output, data.tokens);
  const previewPlan = mode === "task" && scoped
    ? { ...makePlan("preview", "Preview"), task: scoped.slice("task-".length) as Task }
    : data.plans.find(plan => `plan-${plan.id}` === scoped);
  const preview = route(data, previewPlan, base);
  const unit = preview.length ? preview.reduce((sum, row) => sum + row.cost * row.share, 0) : null;
  function commit(weights: Record<string, number>, profile: Simulation["router"]["profile"]) {
    update(d => {
      if (key) d.router.overrides[key] = weights;
      else {
        d.router.profile = profile;
        d.router.weights = weights;
      }
    });
  }
  const matchedProfile = (Object.keys(profiles) as (keyof typeof profiles)[]).find(profile => {
    const expected = normalize(Object.fromEntries(modelIds.map(id => [id, (profiles[profile] as Record<string, number>)[id] ?? 0])));
    return modelIds.every(id => expected[id] === weights[id]);
  });
  return <>
    <div className="metric-grid">{[
      [t("Coût / appel", "Cost / call"), f.micro(unit)], [t("Coût / 1 000 appels", "Cost / 1,000 calls"), f.money(unit === null ? null : unit * 1000)],
      [t("Coût / 1 million d’appels", "Cost / million calls"), f.money(unit === null ? null : unit * 1e6)],
      [t("Coût mensuel du routage", "Monthly routing cost"), f.money(r.quota.actual)],
    ].map(([label, value]) => <div className="metric panel" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <Panel title={t("Routage pondéré", "Weighted routing")} description={t("Les poids admissibles sont renormalisés après application des règles.", "Eligible weights are renormalized after applying routing rules.")}>
      <div className="form-grid">
        <Select label={t("Mode de routage", "Routing mode")} value={mode} options={[["global", "Global"], ["plan", t("Par abonnement", "Per subscription")], ["task", t("Par type de tâche", "By task type")], ["budget", t("Par budget", "By budget")], ["provider", t("Par fournisseur", "By provider")], ["custom", t("Personnalisé", "Custom")]]}
          onChange={value => update(d => { d.router.mode = value; })} />
        <Select label={t("Profil", "Profile")} value={key && data.router.overrides[key] ? matchedProfile ?? "Custom" : data.router.profile} options={["Economy", "Balanced", "Performance", "Premium", "Custom"].map(profile => [profile as Simulation["router"]["profile"], profile])} onChange={profile => {
          if (profile === "Custom") commit(weights, profile);
          else commit(normalize(Object.fromEntries(routable.map(m => [m.id, (profiles[profile] as Record<string, number>)[m.id] ?? 0]))), profile);
        }} />
        {scoped && <Select label={t("Périmètre", "Scope")} value={scoped} options={scopes} onChange={setScope} />}
        {mode === "provider" && <Select label={t("Fournisseur", "Provider")} value={data.router.provider} options={providers.map(provider => [provider, provider])} onChange={value => update(d => { d.router.provider = value; })} />}
        {mode === "budget" && <Num label={t("Coût maximal / appel (€)", "Maximum cost / call (€)")} value={data.router.maxCallCost} onChange={value => update(d => { d.router.maxCallCost = defaultsToZero(value); })} />}
        <Select label={t("Modèle de comparaison", "Benchmark model")} value={data.router.benchmark} options={[["", t("Aucun", "None")], ...routable.map(model => [model.id, model.name] as const)]}
          onChange={value => update(d => { d.router.benchmark = value; })} />
      </div>
      <div className="router-sliders">{routable.map(model => <label key={model.id} className="slider-row"><span>{model.name}</span><input type="range" min="0" max="100" step=".01" value={weights[model.id]} onChange={event => commit(adjust(weights, model.id, event.target.valueAsNumber), "Custom")} /><b>{f.number(weights[model.id])} %</b></label>)}</div>
      <div className="notice"><b>{t("Total des poids", "Total weight")} · {f.number(Object.values(weights).reduce((sum, weight) => sum + weight, 0))} %</b>
        <span>{t("Coût du modèle unique", "Single-model cost")} {f.money(r.benchmarkCost)} · {t("Économie de routage", "Routing savings")} {f.money(r.benchmarkCost === null ? null : r.benchmarkCost - r.quota.theoretical)}</span>
        {r.unrouted > 0 && <span>{f.number(r.unrouted)} {t("appels sans modèle admissible", "calls without an eligible model")}</span>}
      </div>
    </Panel>
    <Panel title={t("Consommation par modèle", "Usage by model")}><Table columns={[t("Modèle", "Model"), t("Appels", "Calls"), t("Entrée", "Input"), t("Sortie", "Output"), "Cache", t("Coût", "Cost")]}>
      {r.models.filter(row => !row.model.direct).map(row => <tr key={row.model.id}><td>{row.model.name}</td><td>{f.number(row.calls)}</td><td>{f.number(row.input)}</td><td>{f.number(row.output)}</td><td>{f.number(row.cached)}</td><td>{f.money(row.cost)}</td></tr>)}</Table></Panel>
  </>;
}

export function Agents({ data, update, r, t, f }: ViewProps) {
  const [task, setTask] = useState<Task>("Research Agent");
  const config = data.agents[task];
  const fields = [
    ["calls", "Appels IA totaux / mission", "Total AI calls / mission", 1e6, 1, 1],
    ["missions", "Missions quotidiennes / offre (0 = utiliser la part)", "Daily missions / plan (0 = use share)"],
    ["agents", "Agents par mission", "Agents per mission", 1e12, 1],
    ["input", "Tokens entrants / étape", "Input tokens / step", 1e12, 1], ["output", "Tokens sortants / étape", "Output tokens / step", 1e12, 1],
    ["tools", "Appels d’outils / mission", "Tool calls / mission", 1e12, 1], ["toolUnit", "Coût par appel d’outil (€)", "Cost per tool call (€)"],
    ["web", "Recherches Web / mission", "Web searches / mission", 1e12, 1], ["webUnit", "Coût par recherche (€)", "Cost per search (€)"],
    ["compute", "Temps R/Python / mission (h)", "R/Python time / mission (h)"], ["computeUnit", "Coût horaire R/Python (€)", "R/Python hourly cost (€)"],
    ["cpu", "Temps CPU / mission (h)", "CPU time / mission (h)"], ["cpuUnit", "Coût CPU horaire (€)", "CPU hourly cost (€)"],
    ["storage", "Stockage par mission (€)", "Storage per mission (€)"], ["retries", "Nouvelles tentatives (%)", "Retry rate (%)", 100],
    ["human", "Validation humaine / mission (€)", "Human review / mission (€)"],
  ] as const;
  return <>
    <Panel title={t("Configuration des missions", "Mission configuration")} description={t("Le premier appel est inclus dans la demande. Seuls les appels suivants s’ajoutent.", "The initial call is included in the request. Only subsequent calls are added.")}>
      <Select label={t("Type de mission", "Mission type")} value={task} options={taskTypes.map(type => [type, type])} onChange={setTask} />
      <EditNumbers data={config} fields={fields} change={(key, value) => update(d => { d.agents[task][key] = value ?? (key === "calls" ? 1 : 0); })} t={t} />
    </Panel>
    <Panel title={t("Coût par mission et abonnement", "Cost per mission and plan")}>
      <Table columns={[t("Offre", "Plan"), t("Type", "Type"), t("Part agentique", "Agentic share"), t("Missions", "Missions"), t("Appels ajoutés", "Additional calls"), t("Surcoût / mission", "Extra / mission"), t("Surcoût mensuel", "Monthly extra")]}>
        {r.rows.map(row => <tr key={row.plan.id}><td>{row.plan.name}</td><td>{row.plan.task}</td><td>{f.percent(row.plan.agentic / 100)}</td>
          <td>{f.number(row.agent.missions * row.factor)}</td><td>{f.number(row.agent.calls * row.factor)}</td>
          <td>{f.micro(row.agent.missions ? (row.agentAI + row.agent.tools) / row.agent.missions : null)}</td>
          <td>{f.money((row.agentAI + row.agent.tools) * row.factor)}</td></tr>)}
      </Table>
    </Panel>
  </>;
}

const originalResources = defaults().resources;
const resourceNames: Record<string, string> = { server: "Server", database: "PostgreSQL / Redis", storage: "Storage and backups", workers: "R/Python workers", security: "Security, CDN and domain", monitoring: "Monitoring", rag: "RAG and embeddings", web: "Web search and APIs" };

export function Infrastructure({ data, update, r, t, f }: ViewProps) {
  const [id, select] = useState<string>();
  const [resourceType, setResourceType] = useState<"custom" | "balancer" | "gpu" | "worker" | "database" | "backup" | "server">("custom");
  const resourceTypes = [
    ["custom", t("Ressource personnalisée", "Custom resource")], ["balancer", t("Répartiteur de charge", "Load balancer")],
    ["gpu", "GPU"], ["worker", t("Worker R/Python", "R/Python worker")],
    ["database", t("Base de données", "Database")], ["backup", t("Sauvegarde", "Backup")], ["server", t("Serveur", "Server")],
  ] as const;
  const selected = data.resources.find(resource => resource.id === id);
  const display = (resource: Simulation["resources"][number]) => t(resource.name, resource.name === originalResources.find(defaultResource => defaultResource.id === resource.id)?.name ? resourceNames[resource.id] ?? resource.name : resource.name);
  const fields = [
    ["count", "Quantité", "Quantity", 1e12, 1], ["monthly", "Coût unitaire mensuel (€)", "Monthly unit cost (€)"],
    ["cpu", "vCPU", "vCPU"], ["ram", "RAM (Go)", "RAM (GB)"], ["storage", "Stockage (Go)", "Storage (GB)"],
    ["bandwidth", "Bande passante (Go)", "Bandwidth (GB)"], ["gpu", "GPU", "GPUs", 1e12, 1],
  ] as const;
  return <Panel title={t("Infrastructure IONOS", "IONOS infrastructure")}
    description={t("Budgets indicatifs de simulation. Total mensuel", "Indicative simulation budgets. Monthly total") + ` · ${f.money(r.hosting)}`}
    actions={<div className="section-actions resource-actions">
      <Select compact label={t("Type de ressource", "Resource type")} value={resourceType} options={resourceTypes} onChange={setResourceType} />
      <Button variant="primary" disabled={data.resources.length >= 200} onClick={() => {
        const newId = crypto.randomUUID();
        const resource = makeResource(newId, resourceTypes.find(([type]) => type === resourceType)![1]);
        resource.gpu = resourceType === "gpu" ? 1 : 0;
        resource.backup = resourceType === "backup";
        update(d => d.resources.push(resource)); select(newId);
      }}><Plus size={16} />{t("Ajouter", "Add")}</Button>
    </div>}>
    <Table columns={[t("Ressource", "Resource"), t("Quantité", "Quantity"), t("Coût unitaire", "Unit cost"), t("Total mensuel", "Monthly total"), t("Actions", "Actions")]}>
      {data.resources.map(resource => <tr key={resource.id}><td><b>{display(resource)}</b></td><td>{f.number(resource.count)}</td><td>{f.money(resource.monthly)}</td><td>{f.money(resource.monthly * resource.count)}</td>
        <td><div className="row-actions"><Button variant="ghost" onClick={() => select(resource.id)} aria-label={t(`Modifier ${display(resource)}`, `Edit ${display(resource)}`)}><SlidersHorizontal size={16} /></Button>
          <Button variant="ghost" onClick={() => update(d => { d.resources = d.resources.filter(r => r.id !== resource.id); })} aria-label={t(`Supprimer ${display(resource)}`, `Delete ${display(resource)}`)}><Trash2 size={16} /></Button></div></td></tr>)}
    </Table>
    {selected && <Modal title={display(selected)} close={() => select(undefined)} closeLabel={t("Fermer", "Close")}>
      <Text label={t("Nom de la ressource", "Resource name")} value={selected.name} onChange={value => update(d => { d.resources.find(r => r.id === selected.id)!.name = value; })} />
      <EditNumbers data={selected} fields={fields} change={(key, value) => update(d => { d.resources.find(r => r.id === selected.id)![key as typeof fields[number][0]] = defaultsToZero(value); })} t={t} />
      <Select label={t("Environnement", "Environment")} value={selected.environment} options={[["shared", t("Partagé", "Shared")], ["production", "Production"], ["development", t("Développement", "Development")]]}
        onChange={value => update(d => { d.resources.find(r => r.id === selected.id)!.environment = value; })} />
      <div className="check-grid">{([["highAvailability", t("Haute disponibilité", "High availability")], ["backup", t("Sauvegardes", "Backups")]] as const).map(([key, label]) => <Toggle key={key} label={label} value={selected[key]} onChange={value => update(d => { d.resources.find(r => r.id === selected.id)![key] = value; })} />)}</div>
    </Modal>}
  </Panel>;
}

const expenseLabels: Record<typeof fixedExpenseKeys[number], [string, string]> = {
  marketing: ["Marketing", "Marketing"], acquisition: ["Acquisition client", "Customer acquisition"], development: ["Développement", "Development"], salaries: ["Salaires", "Payroll"],
  support: ["Support", "Support"], accounting: ["Comptabilité", "Accounting"], legal: ["Juridique", "Legal"], insurance: ["Assurances", "Insurance"],
  licensing: ["Licences", "Licenses"], banking: ["Frais bancaires", "Bank charges"], services: ["Services externes", "External services"], other: ["Autres dépenses", "Other expenses"],
};
export function Expenses({ data, update, r, t, f }: ViewProps) {
  const fees = [["feeRate", "Commission de paiement (%)", "Payment percentage fee (%)", 100], ["feeFixed", "Frais fixes par paiement (€)", "Fixed fee per payment (€)"],
    ["investment", "Investissement initial (€)", "Initial investment (€)"], ["cash", "Trésorerie actuelle (€)", "Current cash (€)"],
    ["newPaying", "Nouveaux clients payants / mois", "New paying customers / month", 1e12, 1],
    ["churn", "Churn mensuel (%)", "Monthly churn (%)", 100]] as const;
  return <>
    <Panel title={t("Charges mensuelles", "Monthly overhead")} description={`${t("Charges hors infrastructure", "Overhead excluding infrastructure")} · ${f.money(r.fixed - r.hosting)}`}>
      <EditNumbers data={data.expenses} fields={fixedExpenseKeys.map(key => [key, `${expenseLabels[key][0]} (€)`, `${expenseLabels[key][1]} (€)`])}
        change={(key, value) => update(d => { d.expenses[key as typeof fixedExpenseKeys[number]] = defaultsToZero(value); })} t={t} />
    </Panel>
    <Panel title={t("Paiements, capital et acquisition", "Payments, capital and acquisition")} description={t("Renseignez les données facultatives pour calculer la trésorerie, le CAC et la LTV.", "Enter optional inputs to calculate runway, CAC and LTV.")}>
      <EditNumbers data={data.expenses} fields={fees} change={(key, value) => update(d => {
        if (key === "cash" || key === "churn" || key === "newPaying") d.expenses[key] = value;
        if (key === "feeRate" || key === "feeFixed" || key === "investment") d.expenses[key] = defaultsToZero(value);
      })} t={t} />
      <div className="notice">{t("Frais de paiement projetés", "Projected payment fees")} · {f.money(r.fees)}</div>
    </Panel>
  </>;
}
