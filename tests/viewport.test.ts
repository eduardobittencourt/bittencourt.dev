import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { caseIds } from "../src/content";
import { ORIGIN } from "./setup/server";

/**
 * O que estes testes verificam não é visível em nenhuma árvore de componentes:
 * é o resultado do layout depois de o navegador aplicar a folha de estilo.
 */
let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const routes = ["/", "/carreira", ...caseIds.map((id) => `/trabalho/${id}`)];

async function measure(
  route: string,
  viewport: { width: number; height: number },
  deviceScaleFactor = 1,
) {
  const context = await browser.newContext({ viewport, deviceScaleFactor });
  const page = await context.newPage();
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.goto(new URL(route, ORIGIN).toString(), {
    waitUntil: "networkidle",
  });

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyOverflow: getComputedStyle(document.body).overflow,
    htmlOverflow: getComputedStyle(document.documentElement).overflow,
  }));

  await context.close();
  return { ...metrics, requests };
}

describe("nada rola horizontalmente", () => {
  const widths = [320, 375, 640, 768, 1024, 1440, 2560];

  it.each(widths)("em %ipx de largura", async (width) => {
    const { scrollWidth, clientWidth } = await measure("/", {
      width,
      height: 900,
    });
    expect(scrollWidth, `${width}px: ${scrollWidth} > ${clientWidth}`).toBeLessThanOrEqual(
      clientWidth,
    );
  });

  it.each(routes)("em %s a 375px", async (route) => {
    const { scrollWidth, clientWidth } = await measure(route, {
      width: 375,
      height: 812,
    });
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
});

describe("zoom de 200 por cento", () => {
  it("não corta conteúdo nem produz rolagem horizontal", async () => {
    // zoom de 200% equivale a metade da largura de layout
    const { scrollWidth, clientWidth } = await measure("/", {
      width: 640,
      height: 512,
    });
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
});

describe("rolagem nunca é suprimida", () => {
  it.each([375, 1440])("em %ipx nem html nem body escondem overflow", async (width) => {
    const { bodyOverflow, htmlOverflow } = await measure("/", {
      width,
      height: 700,
    });
    expect(bodyOverflow).not.toContain("hidden");
    expect(htmlOverflow).not.toContain("hidden");
  });
});

describe("o retrato de destaque não é transferido no mobile", () => {
  it("nenhuma requisição do retrato grande a 360px", async () => {
    const { requests } = await measure("/", { width: 360, height: 740 });
    const portrait = requests.filter((url) =>
      /retrato-(alta|larga)\.(avif|jpg)/.test(url),
    );
    expect(portrait, portrait.join(", ")).toEqual([]);
  });

  it("é transferido a partir de 640px", async () => {
    const { requests } = await measure("/", { width: 900, height: 900 });
    const portrait = requests.filter((url) => /retrato-larga\./.test(url));
    expect(portrait.length).toBeGreaterThan(0);
  });

  it("a miniatura é transferida em qualquer largura", async () => {
    const { requests } = await measure("/", { width: 360, height: 740 });
    const avatar = requests.filter((url) => url.includes("retrato-avatar"));
    expect(avatar.length).toBeGreaterThan(0);
  });
});

describe("navegação por teclado", () => {
  it("todo elemento interativo recebe foco visível", async () => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    const page = await context.newPage();
    await page.goto(new URL("/", ORIGIN).toString());

    const interactive = await page.locator("a[href], button").count();
    expect(interactive).toBeGreaterThan(0);

    const focused: string[] = [];
    const outlines: string[] = [];

    for (let step = 0; step < interactive; step += 1) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        return {
          tag: el.tagName,
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
        };
      });
      if (info) {
        focused.push(info.tag);
        outlines.push(info.outline);
      }
    }

    await context.close();

    expect(focused.length).toBe(interactive);
    for (const outline of outlines) {
      expect(outline).not.toContain("none");
      expect(outline).not.toBe("solid 0px");
    }
  });
});

describe("movimento reduzido", () => {
  it("a troca de lente continua completa e instantânea", async () => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.goto(new URL("/", ORIGIN).toString());

    await page.getByRole("link", { name: "Carreira" }).click();
    await page.waitForURL("**/carreira");

    // nenhum conteúdo fica dependendo do fim de uma animação para existir
    const invisible = await page.evaluate(() => {
      const elements = [...document.querySelectorAll("main *")];
      return elements.filter((el) => {
        const style = getComputedStyle(el);
        return style.opacity === "0" || style.visibility === "hidden";
      }).length;
    });

    expect(await page.locator("h1").innerText()).not.toBe("");
    expect(invisible).toBe(0);

    await context.close();
  });
});
