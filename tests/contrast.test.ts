import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * O contraste é medido sobre os tokens, não sobre captura de tela: uma
 * combinação pouco usada pode ficar ilegível por meses sem ninguém abrir
 * aquela tela.
 */

const tokens = readFileSync(
  path.join(__dirname, "../src/app/globals.css"),
  "utf8",
);

const palette = Object.fromEntries(
  [...tokens.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)].map(
    ([, name, value]) => [name, value],
  ),
);

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function ratio(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Combinações que o site realmente usa. */
const bodyPairs = [
  ["ink", "paper"],
  ["ink", "field"],
  ["quiet", "paper"],
  ["quiet", "field"],
  ["paper", "ink"],
] as const;

describe("contraste", () => {
  it("a paleta foi lida dos tokens", () => {
    expect(Object.keys(palette).sort()).toEqual([
      "field",
      "hair",
      "ink",
      "paper",
      "quiet",
    ]);
  });

  it.each(bodyPairs)(
    "%s sobre %s atinge 4,5:1 para texto corrido",
    (fg, bg) => {
      const measured = ratio(palette[fg], palette[bg]);
      expect(
        measured,
        `${fg} (${palette[fg]}) sobre ${bg} (${palette[bg]}) mede ${measured.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("o anel de foco atinge 3:1 contra o papel", () => {
    expect(ratio(palette.ink, palette.paper)).toBeGreaterThanOrEqual(3);
  });
});

/**
 * O Satori não enxerga variável de CSS, então a imagem de compartilhamento
 * repete os valores como literais. A divergência entre os dois só se manifesta
 * num link já compartilhado, com a identidade antiga — nunca em tela.
 */
describe("imagem de compartilhamento", () => {
  it("usa exatamente os mesmos valores dos tokens", async () => {
    const { OG_COLORS } = await import("../src/lib/og");
    for (const [name, value] of Object.entries(OG_COLORS)) {
      expect(palette[name], `OG_COLORS.${name}`).toBe(value);
    }
  });
});
