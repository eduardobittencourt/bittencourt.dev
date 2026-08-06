import { cases } from "./cases";
import { roles } from "./roles";
import type { Evidence, Localized, Period, Role, WorkCase } from "./schema";
import { siteContent } from "./site";

export type { Evidence, Localized, Period, Role, WorkCase };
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

/**
 * O case em destaque é o `project-rs`: é o mais forte narrativamente e o único
 * que carrega resultado e encerramento na mesma frase.
 */
export const featuredCaseId = "project-rs";

/**
 * A ordem em que a lente `Trabalho` apresenta os cases — o destaque abre, os
 * demais seguem do mais recente ao mais antigo. Vive aqui porque a navegação
 * entre cases precisa da mesma ordem: se cada superfície derivasse a sua, o
 * "próximo" do rodapé apontaria para outro lugar que a lista.
 */
export const casesInLensOrder: WorkCase[] = [
  ...casesByDate.filter((item) => item.id === featuredCaseId),
  ...casesByDate.filter((item) => item.id !== featuredCaseId),
];

export function findCase(id: string): WorkCase | undefined {
  return cases.find((item) => item.id === id);
}

/** Vizinhos na ordem da lente. Ausentes nas pontas, e é assim que ficam. */
export function caseNeighbours(id: string): {
  previous?: WorkCase;
  next?: WorkCase;
} {
  const index = casesInLensOrder.findIndex((item) => item.id === id);
  return {
    previous: casesInLensOrder[index - 1],
    next: casesInLensOrder[index + 1],
  };
}

export const currentRole: Role = rolesByDate[0];
