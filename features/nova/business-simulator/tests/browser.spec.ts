import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const path = "/nova/admin/business-simulator";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", error => { throw error; });
});
test("recalculates an edited offer and persists language, theme and price", async ({ page }) => {
  await page.goto(path);
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("heading", { name: "Business Simulator", exact: true })).toBeVisible();
  const before = await page.locator(".kpi strong").first().innerText();
  await page.getByRole("link", { name: "Utilisateurs & offres" }).click();
  await page.getByRole("button", { name: "Modifier NOVA Pro" }).click();
  await page.getByLabel("Prix mensuel HT (€)", { exact: true }).fill("29.90");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.getByRole("link", { name: "Vue d’ensemble" }).click();
  await expect(page.locator(".kpi strong").first()).not.toHaveText(before);
  await page.getByRole("button", { name: "Passer en anglais" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".kpi strong").first()).toHaveText("€6,958.00");
  await page.getByRole("button", { name: "Use light theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".kpi strong").first()).toHaveText("€6,958.00");
});

test("saves, duplicates, exports and imports a scenario; downloads all data formats", async ({ page }) => {
  await page.goto(path + "#scenarios");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Enregistrer la simulation" }).click();
  await page.getByLabel("Nom du scénario", { exact: true }).fill("Plan D2F");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Plan D2F", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dupliquer Plan D2F", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Plan D2F · copie", exact: true })).toBeVisible();
  const jsonReady = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter JSON", exact: true }).click();
  const json = await jsonReady;
  const jsonContents = await readFile(await json.path());
  await page.locator('input[type="file"]').setInputFiles({ name: "scenario.json", mimeType: "application/json", buffer: jsonContents });
  await expect(page.getByRole("status")).toContainText("Scénario importé");
  await page.getByRole("link", { name: "Rapports", exact: true }).click();
  for (const [label, filename] of [["CSV", "nova-projection.csv"], ["Excel XLSX", "nova-rapport-financier.xlsx"]]) {
    const ready = page.waitForEvent("download");
    await page.getByRole("button", { name: label, exact: true }).click();
    const file = await ready;
    expect(file.suggestedFilename()).toBe(filename);
    const content = await readFile(await file.path());
    expect(content.length).toBeGreaterThan(100);
    if (label === "Excel XLSX") expect(content.subarray(0, 2).toString()).toBe("PK");
  }
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".report")).toBeVisible();
  await expect(page.getByRole("button", { name: "Imprimer / PDF" })).toBeHidden();
});

test("opens mobile navigation, changes router and forecast and checks layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path);
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("heading", { name: "Business Simulator", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await page.getByRole("link", { name: "Smart Router" }).click();
  const slider = page.getByRole("slider", { name: /Qwen3\.5-9B/ });
  await slider.focus();
  await slider.press("End");
  await expect(slider).toHaveValue("100");
  await expect(page.getByText("Total des poids · 100 %")).toBeVisible();
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await page.getByRole("link", { name: "Prévisions financières" }).click();
  await page.getByLabel("Horizon", { exact: true }).selectOption("60");
  await expect(page.getByRole("cell", { name: "M60", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("includes IONOS monthly volumes in the AI budget and saves them", async ({ page }) => {
  await page.goto(path + "#usage");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  const catalog = page.locator("section").filter({ has: page.getByRole("heading", { name: "IONOS AI Model Hub", exact: true }) });
  const reranker = catalog.getByRole("row").filter({ hasText: "Qwen3-VL Reranker-8B" });
  await expect(reranker).toContainText("0,04 €");
  const volume = catalog.getByLabel("Tokens (M / mois) · Qwen3-VL Reranker-8B", { exact: true });
  await volume.fill("50");
  await expect(reranker).toContainText("2,00 €");
  await page.reload();
  await expect(volume).toHaveValue("50");
  await page.getByRole("link", { name: "Vue d’ensemble" }).click();
  await expect(page.getByText("Coût IA · 268,08 €")).toBeVisible();
});
