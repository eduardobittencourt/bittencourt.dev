import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { cases, t } from "../src/content";
import { ORIGIN } from "./setup/server";

const ROOT = path.join(__dirname, "..");
const SERVED = path.join(ROOT, "public/evidencia");

/** Teto por arquivo servido, igual ao declarado em `scripts/evidencias.ts`. */
const TETO_KB = 90;

const FAIXAS = ["larga", "estreita"] as const;
const FORMATOS = ["avif", "jpg"] as const;

const declaradas = cases.flatMap((item) =>
  item.evidence.map((evidence) => ({ caso: item.id, evidence })),
);

describe("cada evidência aponta para arquivo que existe", () => {
  /**
   * Um caminho digitado errado não quebra o build, não aparece em log e não
   * muda nada na máquina de quem escreveu. Ele apenas serve imagem quebrada a
   * quem visita, no lugar exato em que o case afirma que a coisa foi bem-feita.
   */
  const esperados = declaradas.flatMap(({ caso, evidence }) =>
    FAIXAS.flatMap((faixa) =>
      FORMATOS.map((formato) => ({
        rotulo: `${caso} / ${evidence.file} / ${faixa}.${formato}`,
        arquivo: path.join(SERVED, `${evidence.file}-${faixa}.${formato}`),
      })),
    ),
  );

  it.each(esperados)("$rotulo existe", ({ arquivo }) => {
    expect(
      statSync(arquivo, { throwIfNoEntry: false })?.isFile() ?? false,
      `ausente: ${path.relative(ROOT, arquivo)}`,
    ).toBe(true);
  });
});

describe("as dimensões declaradas são as do arquivo", () => {
  /**
   * As dimensões existem para reservar o espaço antes de a imagem chegar. Se
   * elas divergirem do arquivo, o espaço reservado é o errado e o texto pula
   * quando a imagem carrega — na conexão de quem visita, nunca na de quem
   * desenvolve. Reenquadrar um recorte e esquecer de atualizar o conteúdo é
   * exatamente como isso acontece.
   */
  const pares = declaradas.flatMap(({ caso, evidence }) =>
    FAIXAS.map((faixa) => ({
      rotulo: `${caso} / ${evidence.file} / ${faixa}`,
      arquivo: path.join(SERVED, `${evidence.file}-${faixa}.avif`),
      declarado: evidence[faixa],
    })),
  );

  it.each(pares)("$rotulo confere", async ({ arquivo, declarado }) => {
    const { width, height } = await sharp(arquivo).metadata();
    expect({ width, height }).toEqual({
      width: declarado.width,
      height: declarado.height,
    });
  });
});

describe("nenhum derivado passa do teto", () => {
  const servidos = readdirSync(SERVED).filter((file) =>
    /\.(avif|jpg)$/.test(file),
  );

  it("existe ao menos um derivado para medir", () => {
    expect(servidos.length).toBeGreaterThan(0);
  });

  it.each(servidos)("%s cabe no teto", (file) => {
    const kb = statSync(path.join(SERVED, file)).size / 1024;
    expect(kb, `${file} — ${kb.toFixed(0)} KB`).toBeLessThanOrEqual(TETO_KB);
  });
});

describe("legenda e texto alternativo vivem no conteúdo", () => {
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

  const textos = declaradas.flatMap(({ evidence }) => [
    t(evidence.alt),
    t(evidence.caption),
  ]);

  it.each(uiFiles.map((file) => ({ rel: path.relative(ROOT, file), file })))(
    "$rel não escreve legenda nem texto alternativo",
    ({ rel, file }) => {
      const source = readFileSync(file, "utf8");
      const offenders = textos.filter((value) => source.includes(value));
      expect(offenders, `${rel}: ${offenders.join(" | ")}`).toEqual([]);
    },
  );

  it("nenhuma legenda repete o texto alternativo da mesma evidência", () => {
    const iguais = declaradas
      .filter(({ evidence }) => t(evidence.alt) === t(evidence.caption))
      .map(({ caso, evidence }) => `${caso}/${evidence.file}`);

    expect(iguais, iguais.join(", ")).toEqual([]);
  });
});

describe("cada faixa entrega só os seus bytes", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch();
  }, 60_000);

  afterAll(async () => {
    await browser?.close();
  });

  async function requests(route: string, width: number) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    const page = await context.newPage();
    const seen: string[] = [];
    page.on("request", (request) => seen.push(request.url()));

    await page.goto(new URL(route, ORIGIN).toString(), {
      waitUntil: "networkidle",
    });
    await context.close();
    return seen;
  }

  const comEvidencia = cases.find((item) => item.evidence.length > 0)!;
  const rota = `/trabalho/${comEvidencia.id}`;

  it("em 360px o navegador busca só os recortes estreitos", async () => {
    const seen = await requests(rota, 360);
    expect(seen.filter((url) => /-estreita\.(avif|jpg)/.test(url)).length)
      .toBeGreaterThan(0);
    expect(seen.filter((url) => /-larga\.(avif|jpg)/.test(url))).toEqual([]);
  }, 60_000);

  it("em 1440px o navegador busca só os recortes largos", async () => {
    const seen = await requests(rota, 1440);
    expect(seen.filter((url) => /-larga\.(avif|jpg)/.test(url)).length)
      .toBeGreaterThan(0);
    expect(seen.filter((url) => /-estreita\.(avif|jpg)/.test(url))).toEqual([]);
  }, 60_000);

  /**
   * A rota inicial é a única tela em que o visitante ainda não decidiu se fica.
   * Ela entra e sai desta mudança com o mesmo peso.
   */
  it.each([360, 1440])(
    "a rota inicial não pede imagem de case em %ipx",
    async (width) => {
      const seen = await requests("/", width);
      expect(seen.filter((url) => url.includes("/evidencia/"))).toEqual([]);
    },
    60_000,
  );

  /**
   * O retrato é a lente sobre a pessoa. Numa página de case a página não está
   * falando da pessoa — e os bytes dele não têm por que viajar.
   */
  it.each(cases.map((item) => item.id))(
    "a página de %s não pede o retrato de destaque",
    async (id) => {
      const seen = await requests(`/trabalho/${id}`, 1440);
      expect(
        seen.filter((url) => /retrato-(alta|larga)\.(avif|jpg)/.test(url)),
      ).toEqual([]);
    },
    60_000,
  );
});
