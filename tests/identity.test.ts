import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guardas de identidade. Nenhuma delas verifica lógica — todas verificam que a
 * identidade não vazou do arquivo de tokens para dentro dos componentes. O que
 * elas têm em comum é que o sintoma não aparece em nenhuma tela durante o
 * desenvolvimento: duas superfícies apenas deixam de casar, e ninguém percebe.
 */

const ROOT = path.join(__dirname, "..");
const TOKEN_FILE = path.join(ROOT, "src/app/globals.css");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(entry) ? [full] : [];
  });
}

/** Todo arquivo de interface: componentes e páginas. O arquivo de tokens fica de fora. */
const uiFiles = [
  ...walk(path.join(ROOT, "src/components")),
  ...walk(path.join(ROOT, "src/app")),
].filter((file) => !file.endsWith("globals.css"));

function read(file: string) {
  return { rel: path.relative(ROOT, file), source: readFileSync(file, "utf8") };
}

describe("cor", () => {
  const literals =
    /(#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|lab|color-mix)\(|\b(?:black|white|silver|gray|grey|maroon|olive|lime|aqua|teal|navy|fuchsia|purple)\b)/;

  it.each(uiFiles.map(read))(
    "$rel não declara cor literal",
    ({ rel, source }) => {
      const offenders = source
        .split("\n")
        .map((line, index) => ({ line, number: index + 1 }))
        .filter(({ line }) => literals.test(line))
        .map(({ line, number }) => `${rel}:${number} — ${line.trim()}`);

      expect(offenders, offenders.join("\n")).toEqual([]);
    },
  );

  it("cada token de cor tem valor literal em um único arquivo", () => {
    const tokens = readFileSync(TOKEN_FILE, "utf8").matchAll(
      /--color-([a-z-]+):\s*(#[0-9a-fA-F]{3,8});/g,
    );
    const values = [...tokens].map(([, name, value]) => ({ name, value }));

    expect(values.length).toBeGreaterThan(0);

    for (const { value } of values) {
      const elsewhere = uiFiles.filter((file) =>
        readFileSync(file, "utf8").includes(value),
      );
      expect(elsewhere, `${value} aparece fora dos tokens`).toEqual([]);
    }
  });
});

describe("escala tipográfica", () => {
  /** Os degraus declarados no bloco @theme. Nada fora deles. */
  const scale = ["display", "title", "lead", "body", "small", "label"];

  it("os degraus estão declarados nos tokens", () => {
    const tokens = readFileSync(TOKEN_FILE, "utf8");
    for (const step of scale) {
      expect(tokens).toContain(`--text-${step}:`);
    }
  });

  it.each(uiFiles.map(read))(
    "$rel não usa tamanho fora da escala",
    ({ rel, source }) => {
      // utilitários de tamanho padrão do Tailwind e valores arbitrários
      const offenders = [
        ...source.matchAll(
          /\btext-(xs|sm|base|lg|xl|[2-9]xl|\[[^\]]*\])(?![\w-])/g,
        ),
      ].map((match) => `${rel} — ${match[0]}`);

      expect(offenders, offenders.join("\n")).toEqual([]);
    },
  );
});

describe("movimento", () => {
  it("a curva é única e as durações são no máximo três", () => {
    const tokens = readFileSync(TOKEN_FILE, "utf8");
    const curves = [...tokens.matchAll(/--ease-[a-z-]+:/g)];
    const durations = [...tokens.matchAll(/--duration-[a-z-]+:/g)];

    expect(curves).toHaveLength(1);
    expect(durations.length).toBeLessThanOrEqual(3);
  });

  it.each(uiFiles.map(read))(
    "$rel não declara duração ou curva avulsa",
    ({ rel, source }) => {
      // remove primeiro os usos legítimos, para não confundir o token com o valor
      const remaining = source
        .replace(/duration-\[var\(--duration-[a-z-]+\)\]/g, "")
        .replace(/ease-\[var\(--ease-[a-z-]+\)\]/g, "");

      const offenders = [
        ...remaining.matchAll(/\bduration-[\w[\].]+/g),
        ...remaining.matchAll(/\bease-[\w[\].]+/g),
        ...remaining.matchAll(/cubic-bezier\(/g),
        ...remaining.matchAll(/\b\d+ms\b/g),
      ].map((match) => `${rel} — ${match[0]}`);

      expect(offenders, offenders.join("\n")).toEqual([]);
    },
  );

  it("nenhuma biblioteca de animação nas dependências de execução", () => {
    const pkg = JSON.parse(
      readFileSync(path.join(ROOT, "package.json"), "utf8"),
    );
    const banned = [
      "framer-motion",
      "motion",
      "gsap",
      "@react-spring/web",
      "react-spring",
      "animejs",
      "lenis",
      "@studio-freight/lenis",
      "auto-animate",
      "@formkit/auto-animate",
    ];

    const found = banned.filter((name) => name in (pkg.dependencies ?? {}));
    expect(found, found.join(", ")).toEqual([]);
  });
});

describe("rolagem", () => {
  it("nem html nem body suprimem rolagem", () => {
    // sem os comentários: o que vale é a declaração, não a prosa que a explica
    const declarations = readFileSync(TOKEN_FILE, "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    expect(declarations).not.toMatch(
      /\b(?:html|body)[^{]*\{[^}]*overflow[^}]*hidden/,
    );
  });

  it("o site usa unidade de viewport dinâmica, não altura fixa de tela", () => {
    const frame = readFileSync(
      path.join(ROOT, "src/components/site-frame.tsx"),
      "utf8",
    );
    expect(frame).toContain("min-h-dvh");
    expect(frame).not.toMatch(/\bh-screen\b/);
  });
});
