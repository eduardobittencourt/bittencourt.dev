/**
 * Gera os recortes do retrato a partir do original versionado.
 *
 * O retrato de destaque é servido como fundo de CSS — fora do pipeline do
 * `next/image` — para que abaixo de 640px o arquivo nem chegue a ser buscado.
 * O preço disso é que os arquivos precisam ser gerados de antemão; este script
 * é o que impede que "gerar de antemão" vire trabalho manual.
 *
 *   pnpm portraits
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE = path.join(process.cwd(), "assets/retrato-original.jpg");
const OUT = path.join(process.cwd(), "public");

type Crop = {
  name: string;
  /** recorte no original, em pixels */
  box: { left: number; top: number; width: number; height: number };
  size: { width: number; height: number };
  /**
   * O olhar do retratado sai do quadro para a direita. Onde o retrato fica à
   * direita do texto, espelhar faz o olhar entrar na página em vez de sair.
   */
  mirror?: boolean;
  formats: ReadonlyArray<"avif" | "jpeg">;
};

const crops: Crop[] = [
  {
    // miniatura da barra de identidade — servida por next/image
    name: "retrato-avatar",
    box: { left: 330, top: 390, width: 820, height: 820 },
    size: { width: 320, height: 320 },
    formats: ["jpeg"],
  },
  {
    // faixa larga, entre 640px e 1024px
    name: "retrato-larga",
    box: { left: 75, top: 330, width: 1300, height: 867 },
    size: { width: 1200, height: 800 },
    formats: ["avif", "jpeg"],
  },
  {
    // destaque vertical, acima de 1024px
    name: "retrato-alta",
    box: { left: 230, top: 380, width: 1020, height: 1360 },
    size: { width: 900, height: 1200 },
    mirror: true,
    formats: ["avif", "jpeg"],
  },
];

async function main() {
  await mkdir(OUT, { recursive: true });

  for (const crop of crops) {
    for (const format of crop.formats) {
      let pipeline = sharp(SOURCE).extract(crop.box).resize(crop.size);
      if (crop.mirror) pipeline = pipeline.flop();

      const file = path.join(OUT, `${crop.name}.${format === "jpeg" ? "jpg" : format}`);
      const { size } = await (format === "avif"
        ? pipeline.avif({ quality: 62 })
        : pipeline.jpeg({ quality: 82, progressive: true, mozjpeg: true })
      ).toFile(file);

      console.log(`${path.basename(file)} — ${(size / 1024).toFixed(0)} KB`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
