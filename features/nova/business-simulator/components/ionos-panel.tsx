import { ExternalLink, Plus, Server } from "lucide-react";
import { installIonosCatalog, ionosCatalog, ionosProvider, ionosSource } from "../scenarios/ionos-catalog";
import type { ViewProps } from "./configuration";
import { Button, Num, Panel, Table } from "./ui";

const catalogIds = new Set(ionosCatalog().map(model => model.id));

export function IonosPanel({ data, r, update, t, f }: ViewProps) {
  const rows = r.models.filter(({ model }) => model.provider === ionosProvider && catalogIds.has(model.id));
  const missing = data.models.length < 200 && data.models.filter(model => catalogIds.has(model.id)).length < catalogIds.size;
  const cost = rows.reduce((sum, row) => sum + row.cost, 0);
  const rate = (value: number | null) => value === null ? "—" : `${f.number(value)} €`;
  const directRows = rows.filter(row => row.model.direct);
  return <Panel title={<><Server size={17} /> IONOS AI Model Hub</>}
    description={t("Tarifs publics IONOS France en EUR. Volumes mensuels exprimés en millions de tokens.", "IONOS France public rates in EUR. Monthly volumes are in millions of tokens.")}
    actions={missing && <Button onClick={() => update(installIonosCatalog)}><Plus size={15} />{t("Ajouter le catalogue IONOS", "Add IONOS catalog")}</Button>}>
    <div className="ionos-source">
      <span>{t("Budget mensuel IONOS", "Monthly IONOS budget")} <strong>{f.money(cost)}</strong></span>
      <a href={ionosSource} target="_blank" rel="noreferrer">{t("Tarifs officiels", "Official pricing")} <ExternalLink size={13} /></a>
    </div>
    <Table columns={[t("Modèle", "Model"), t("Catégorie", "Category"), t("Tarif entrée / 1 M", "Input per 1M"), t("Tarif sortie / 1 M", "Output per 1M"),
      t("Entrée (M / mois)", "Input (M / month)"), t("Sortie (M / mois)", "Output (M / month)"), t("Coût / mois", "Monthly cost")]}>
      {rows.map(({ model, input, output, cost, unpriced }) => {
        const single = model.direct?.meter === "tokens";
        return <tr key={model.id}>
          <td><b>{model.name}</b></td><td>{model.category}</td><td>{rate(model.input)}</td><td>{single ? "—" : rate(model.output)}</td>
          <td>{f.number(input / 1e6)}</td><td>{single ? "—" : f.number(output / 1e6)}</td>
          <td>{unpriced ? t("Tarif incomplet", "Incomplete rate") : f.money(cost)}</td>
        </tr>;
      })}
    </Table>
    {directRows.length > 0 && <>
      <h3 className="ionos-heading">{t("Volumes hors routage", "Volumes outside routing")}</h3>
      <p className="ionos-caption">{t("Les volumes des LLM proviennent du Smart Router. Les volumes ci-dessous s’ajoutent au budget IA et suivent la croissance d’utilisation dans les prévisions.", "LLM volumes come from Smart Router. The volumes below add to the AI budget and follow usage growth in forecasts.")}</p>
      <div className="ionos-volumes">
        {directRows.map(({ model }) => {
          const direct = model.direct!;
          function change(key: "inputMillions" | "outputMillions", value: number | null) {
            update(next => {
              const workload = next.models.find(item => item.id === model.id)?.direct;
              if (workload) workload[key] = value ?? 0;
            });
          }
          return <div className="ionos-workload" key={model.id}>
            <b>{model.name}</b>
            <div className="form-grid">
              <Num label={direct.meter === "tokens" ? t(`Tokens (M / mois) · ${model.name}`, `Tokens (M / month) · ${model.name}`) : t(`Entrée (M / mois) · ${model.name}`, `Input (M / month) · ${model.name}`)}
                value={direct.inputMillions} onChange={value => change("inputMillions", value)} />
              {direct.meter === "input-output" && <Num label={t(`Sortie (M / mois) · ${model.name}`, `Output (M / month) · ${model.name}`)}
                value={direct.outputMillions} onChange={value => change("outputMillions", value)} />}
            </div>
          </div>;
        })}
      </div>
    </>}
  </Panel>;
}
