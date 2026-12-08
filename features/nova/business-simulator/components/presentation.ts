import type { Simulation } from "../schemas/simulation";

export type Lang = "fr" | "en";
export type Translate = (fr: string, en: string) => string;
export function translator(language: Lang): Translate { return (fr, en) => language === "fr" ? fr : en; }

export function formatters(language: Lang, { currency, fx }: Simulation["settings"]) {
  const locale = language === "fr" ? "fr-FR" : "en-GB";
  const missing = language === "fr" ? "Non calculable" : "Unavailable";
  const monetary = (digits: number) => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: digits, minimumFractionDigits: digits });
  const value = monetary(2);
  const tiny = monetary(6);
  const compact = new Intl.NumberFormat(locale, { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 });
  const numeric = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const percentage = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  return {
    money: (amount: number | null) => amount === null ? missing : value.format(amount * fx),
    micro: (amount: number | null) => amount === null ? missing : tiny.format(amount * fx),
    compact: (amount: number) => compact.format(amount * fx),
    number: (amount: number | null) => amount === null ? missing : numeric.format(amount),
    percent: (amount: number | null) => amount === null || !Number.isFinite(amount) ? missing : percentage.format(amount),
    date: (date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date),
  };
}

export type Formats = ReturnType<typeof formatters>;
