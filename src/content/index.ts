import { cases } from "./cases";
import { roles } from "./roles";
import type { Localized, Period, Role, WorkCase } from "./schema";
import { siteContent } from "./site";

export type { Localized, Period, Role, WorkCase };
export { siteContent, roles, cases };

export const locales = ["pt"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "pt";

/** Resolve um texto localizado, caindo no português enquanto o inglês não existe. */
export function t(value: Localized, locale: Locale = defaultLocale): string {
  return value[locale] ?? value.pt;
}

export function isOngoing(period: Period): boolean {
  return period.end === undefined;
}

const monthNames = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

function formatMonth(value: string): string {
  const [year, month] = value.split("-");
  return `${monthNames[Number(month) - 1]}/${year.slice(2)}`;
}

/** "mai/24 — fev/25" ou "out/25 — hoje", derivado, nunca escrito à mão. */
export function formatPeriod(period: Period): string {
  const start = formatMonth(period.start);
  return isOngoing(period) ? `${start} — hoje` : `${start} — ${formatMonth(period.end!)}`;
}

export function formatYears(period: Period): string {
  const start = period.start.slice(0, 4);
  if (isOngoing(period)) return `${start} —`;
  const end = period.end!.slice(0, 4);
  return start === end ? start : `${start} — ${end}`;
}

function byMostRecent(a: { period: Period }, b: { period: Period }): number {
  return b.period.start.localeCompare(a.period.start);
}

export const rolesByDate: Role[] = [...roles].sort(byMostRecent);
export const casesByDate: WorkCase[] = [...cases].sort(byMostRecent);

export const caseIds = casesByDate.map((item) => item.id);

export function findCase(id: string): WorkCase | undefined {
  return cases.find((item) => item.id === id);
}

export const currentRole: Role = rolesByDate[0];
