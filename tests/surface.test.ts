import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import {
  caseIds,
  cases,
  currentRole,
  findCase,
  siteContent,
  t,
} from "../src/content";
import { ORIGIN } from "./setup/server";

const ROOT = path.join(__dirname, "..");

/**
 * Estes testes leem o HTML servido: é a única forma de verificar o que chega ao
 * navegador, e não o que a árvore de componentes promete entregar.
 */
const pages = new Map<string, string>();

async function load(route: string): Promise<string> {
  if (!pages.has(route)) {
    const response = await fetch(new URL(route, ORIGIN));
    expect(response.status, `${route} respondeu ${response.status}`).toBe(200);
    pages.set(route, await response.text());
  }
  return pages.get(route)!;
}

const routes = ["/", "/carreira", ...caseIds.map((id) => `/trabalho/${id}`)];

beforeAll(async () => {
  await Promise.all(routes.map(load));
});

describe("a lente inicial carrega a credibilidade de carreira", () => {
  it("traz o nível profissional corrente", async () => {
    expect(await load("/")).toContain(siteContent.level);
  });

  it("traz o empregador atual", async () => {
    expect(await load("/")).toContain(currentRole.company);
  });

  it("traz ao menos uma marca da trajetória anterior", async () => {
    const home = await load("/");
    const found = siteContent.brands.filter((brand) => home.includes(brand));
    expect(found.length, "nenhuma marca anterior aparece em /").toBeGreaterThan(
      0,
    );
  });

  /**
   * O nome do produto vive em dois pontos do conteúdo — o título do case e esta
   * frase. O esperado é lido do case, nunca escrito aqui: assim a divergência
   * entre os dois quebra a suíte em vez de chegar à tela.
   */
  it("nomeia o produto próprio com o nome que o case declara", async () => {
    const proprio = findCase("colorshelf")!;
    expect(t(siteContent.credibility)).toContain(t(proprio.title));
    expect(await load("/")).toContain(t(proprio.title));
  });

  it("mostra o resultado do case em destaque sem exigir navegação", async () => {
    const home = await load("/");
    const destacado = cases.filter(
      (item) => item.outcome.kind === "known" && home.includes(t(item.title)),
    );
    const comResultado = destacado.filter(
      (item) =>
        item.outcome.kind === "known" && home.includes(t(item.outcome.text)),
    );
    expect(
      comResultado.length,
      "nenhum resultado de case aparece em /",
    ).toBeGreaterThan(0);
  });

  it("não apresenta resultado de case que o declara ausente", async () => {
    const home = await load("/");
    for (const item of cases) {
      if (item.outcome.kind === "absent") {
        expect(home).not.toContain(t(item.outcome.reason));
      }
    }
  });

  it("publica dados estruturados de pessoa", async () => {
    const home = await load("/");
    expect(home).toContain('"@type":"Person"');
    expect(home).toContain(currentRole.company);
  });
});

describe("a moldura está em toda página", () => {
  const sample = ["/", "/carreira", "/trabalho/project-rs"];

  it.each(sample)("%s traz identidade, lentes e contato", async (route) => {
    const source = await load(route);
    expect(source).toContain(siteContent.name);
    expect(source).toContain(">Trabalho<");
    expect(source).toContain(">Carreira<");
    for (const contact of siteContent.contacts) {
      expect(source, `falta ${contact.href}`).toContain(contact.href);
    }
  });

  it.each(sample)("%s marca a lente corrente", async (route) => {
    expect(await load(route)).toContain('aria-current="page"');
  });

  it.each(sample)("%s ancora a moldura fora da transição", async (route) => {
    const source = await load(route);
    expect(source).toContain("frame-top");
    expect(source).toContain("frame-bottom");
  });

  /**
   * A coluna lateral deixou de ser moldura: quem a ocupa depende da rota. O
   * retrato é a lente sobre a pessoa e ancora nas duas lentes; a página de um
   * case não está falando da pessoa, e ali a lateral é a evidência — ou nada.
   */
  it.each(["/", "/carreira"])("%s ancora o retrato na lateral", async (route) => {
    expect(await load(route)).toContain("frame-side");
  });

  it.each(caseIds.map((id) => `/trabalho/${id}`))(
    "%s não traz o retrato na lateral",
    async (route) => {
      expect(await load(route)).not.toContain("frame-side");
    },
  );
});

describe("o retrato de destaque não chega ao mobile", () => {
  it("não existe como elemento de imagem em página alguma", async () => {
    for (const route of routes) {
      const source = await load(route);
      expect(source, route).not.toMatch(/<img[^>]+retrato-(alta|larga)/);
      expect(source, route).not.toMatch(/srcset="[^"]*retrato-(alta|larga)/);
    }
  });

  it("é declarado apenas dentro de media query", () => {
    const css = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
    const beforeQuery = css.slice(0, css.indexOf("@media (min-width: 640px)"));
    expect(beforeQuery).not.toContain("retrato-larga");
    expect(beforeQuery).not.toContain("retrato-alta");
  });

  it("a miniatura continua sendo entregue", async () => {
    expect(await load("/")).toContain("retrato-avatar");
  });
});

describe("rotas de case", () => {
  it.each(caseIds)("/trabalho/%s responde 200", async (id) => {
    expect(await load(`/trabalho/${id}`)).toBeTruthy();
  });

  it("identificador desconhecido responde 404", async () => {
    const response = await fetch(new URL("/trabalho/nao-existe", ORIGIN));
    expect(response.status).toBe(404);
  });

  /**
   * O formato de case é um formato de encomenda, e o visitante procura por quem
   * encomendou no mesmo lugar em todos eles. Um case de iniciativa própria que
   * deixasse esse lugar vazio seria lido, pela vizinhança, como trabalho pago.
   */
  it.each(caseIds)(
    "/trabalho/%s declara a origem do trabalho antes do período",
    async (id) => {
      const item = findCase(id)!;
      const page = await load(`/trabalho/${id}`);

      const origem = page.indexOf(t(item.client));
      expect(origem, `origem do trabalho ausente em ${id}`).toBeGreaterThan(-1);
      expect(origem).toBeLessThan(page.indexOf("Período"));
    },
  );

  it("case sem resultado omite a seção de resultado", async () => {
    const ausente = cases.find((item) => item.outcome.kind === "absent")!;
    expect(ausente, "nenhum case declara resultado ausente").toBeDefined();
    expect(await load(`/trabalho/${ausente.id}`)).not.toContain("O resultado");
  });

  it("case com resultado apresenta a seção", async () => {
    expect(await load("/trabalho/project-rs")).toContain("O resultado");
  });
});

describe("metadados", () => {
  const titleOf = (source: string) =>
    source.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";

  it("cada rota tem título distinto e não vazio", async () => {
    const titles = await Promise.all(
      routes.map(async (route) => titleOf(await load(route))),
    );

    for (const title of titles) expect(title.length).toBeGreaterThan(0);
    expect(new Set(titles).size, titles.join(" | ")).toBe(titles.length);
  });

  it("cada rota tem descrição distinta", async () => {
    const descriptions = await Promise.all(
      routes.map(
        async (route) =>
          (await load(route)).match(
            /<meta name="description" content="([^"]*)"/,
          )?.[1] ?? "",
      ),
    );

    for (const value of descriptions) expect(value.length).toBeGreaterThan(0);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("a página de case traz o título do case", async () => {
    expect(titleOf(await load("/trabalho/smarters"))).toContain("smarters");
  });
});

describe("indexação", () => {
  it("o domínio de produção libera os robôs e aponta o sitemap", async () => {
    const response = await fetch(new URL("/robots.txt", ORIGIN));
    const body = await response.text();
    expect(body).toContain("Allow: /");
    expect(body).toContain("sitemap.xml");
  });

  it("o sitemap lista todas as rotas públicas", async () => {
    const body = await (await fetch(new URL("/sitemap.xml", ORIGIN))).text();
    for (const route of routes) {
      expect(body, `falta ${route}`).toContain(
        new URL(route, "https://bittencourt.dev").toString(),
      );
    }
  });
});

describe("tipografia", () => {
  it("a família de texto é servida pelo projeto", async () => {
    const home = await load("/");
    // os arquivos vêm da própria origem, não de CDN de fonte
    expect(home).toMatch(
      /<link[^>]+rel="preload"[^>]+href="\/_next\/static\/media\/[^"]+\.woff2"/,
    );
    expect(home).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    // e a variável entra pela classe gerada pelo next/font no <html>
    expect(home).toMatch(/<html[^>]+class="[^"]*variable[^"]*"/);
  });

  it("a pilha de fallback não nomeia fonte proprietária", () => {
    const css = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
    const stack = css.match(/--font-sans:\s*([^;]+);/)?.[1] ?? "";
    expect(stack).toContain("--font-text");
    for (const proprietary of ["Optima", "Gill Sans", "Helvetica", "Didot"]) {
      expect(stack).not.toContain(proprietary);
    }
  });
});
