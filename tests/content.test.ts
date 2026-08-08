import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  caseIds,
  cases,
  casesByDate,
  formatPeriod,
  isOngoing,
  roles,
  rolesByDate,
  siteContent,
  t,
} from "../src/content";
import { workCase } from "../src/content/schema";

const ROOT = path.join(__dirname, "..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(entry) ? [full] : [];
  });
}

const uiFiles = [
  ...walk(path.join(ROOT, "src/components")),
  ...walk(path.join(ROOT, "src/app")),
];

describe("fonte única", () => {
  /**
   * O mesmo fato escrito em dois lugares diverge no primeiro dia em que um dos
   * dois é atualizado.
   */
  const forbidden = [
    ...roles.map((role) => role.company),
    ...roles.map((role) => t(role.title)),
    ...cases.map((item) => t(item.title)),
    siteContent.name,
    siteContent.currentTitle,
    siteContent.currentEmployer,
  ];

  it.each(uiFiles.map((file) => ({ rel: path.relative(ROOT, file), file })))(
    "$rel não escreve conteúdo literalmente",
    ({ rel, file }) => {
      const source = readFileSync(file, "utf8");
      const offenders = forbidden.filter((value) => source.includes(value));
      expect(offenders, `${rel}: ${offenders.join(", ")}`).toEqual([]);
    },
  );
});

describe("esquema", () => {
  it.each(["client", "problem", "constraint", "delivery", "proof", "outcome"])(
    "rejeita case sem %s",
    (field) => {
      const incompleto: Record<string, unknown> = { ...cases[0] };
      delete incompleto[field];
      expect(workCase.safeParse(incompleto).success).toBe(false);
    },
  );

  it("rejeita texto sem português", () => {
    const invalido = { ...cases[0], problem: { en: "only english" } };
    expect(workCase.safeParse(invalido).success).toBe(false);
  });

  it("aceita texto com português e sem inglês", () => {
    expect(workCase.safeParse(cases[0]).success).toBe(true);
  });

  it("rejeita período com fim anterior ao início", () => {
    const invalido = {
      ...cases[0],
      period: { start: "2025-01", end: "2024-01" },
    };
    expect(workCase.safeParse(invalido).success).toBe(false);
  });
});

describe("períodos", () => {
  it("vigência deriva da ausência de fim", () => {
    expect(isOngoing({ start: "2026-03" })).toBe(true);
    expect(isOngoing({ start: "2023-04", end: "2026-02" })).toBe(false);
  });

  it('nenhum conteúdo escreve "hoje" à mão', () => {
    const sources = ["cases.ts", "roles.ts", "site.ts"].map((file) =>
      readFileSync(path.join(ROOT, "src/content", file), "utf8"),
    );
    for (const source of sources) {
      expect(source).not.toMatch(/["']\s*hoje\s*["']/i);
    }
  });

  it("o período em andamento é apresentado como tal", () => {
    expect(formatPeriod({ start: "2025-10" })).toMatch(/hoje$/);
  });
});

describe("ordenação", () => {
  it("cargos saem do mais recente para o mais antigo", () => {
    const starts = rolesByDate.map((role) => role.period.start);
    expect(starts).toEqual([...starts].sort().reverse());
  });

  it("cases saem do mais recente para o mais antigo", () => {
    const starts = casesByDate.map((item) => item.period.start);
    expect(starts).toEqual([...starts].sort().reverse());
  });

  it("a ordem não é a ordem de escrita", () => {
    expect(casesByDate.map((item) => item.id)).not.toEqual(
      cases.map((item) => item.id),
    );
  });
});

describe("resultado ausente", () => {
  it("é declarado, não preenchido com texto vago", () => {
    const emConstrucao = cases.find((item) => item.outcome.kind === "absent");
    expect(emConstrucao).toBeDefined();
    expect(emConstrucao!.outcome.kind).toBe("absent");
  });
});

describe("cases publicados", () => {
  it("são exatamente quatro, com os identificadores esperados", () => {
    expect([...caseIds].sort()).toEqual([
      "colorshelf",
      "lilele",
      "project-rs",
      "smarters",
    ]);
  });
});
