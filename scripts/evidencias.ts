/**
 * Gera os arquivos de evidência servidos a partir dos originais versionados.
 *
 * As fontes destas capturas são frágeis: um projeto arquivado que só existe
 * enquanto alguém o mantém rodando, um site de cliente que muda sem aviso, um
 * painel atrás de autenticação. Por isso a captura é ato manual e raro, e o que
 * entra aqui é só a derivação — que lê exclusivamente de `assets/evidencia/` e
 * não toca a rede.
 *
 * Cada evidência declara uma faixa larga e uma faixa estreita, e cada faixa é
 * uma REGIÃO DIFERENTE do trabalho, não o mesmo enquadramento em outro tamanho.
 * Um print de site desktop reduzido à largura de um celular não fica pequeno,
 * fica ilegível: o texto dentro dele some antes de a imagem encolher.
 *
 *   pnpm evidencias
 */
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SOURCE = path.join(process.cwd(), "assets/evidencia");
const OUT = path.join(process.cwd(), "public/evidencia");

/** Teto por arquivo servido. O retrato de destaque, em AVIF, ocupa 58 KB. */
const TETO_KB = 90;

type Recorte = {
  /** arquivo em `assets/evidencia`, sem extensão */
  origem: string;
  /** recorte no original, em pixels; omitido usa o quadro inteiro */
  box?: { left: number; top: number; width: number; height: number };
  /** largura de saída; a altura sai da proporção do recorte */
  largura: number;
  /**
   * Qualidade do JPEG, quando a padrão não cabe no teto. Existe só para o
   * fallback: o AVIF é o arquivo que a maioria recebe, e reduzir a qualidade
   * dele custaria legibilidade a quase todo mundo para poupar bytes de quase
   * ninguém. Reduzir aqui é a segunda saída, depois de apertar o recorte e
   * antes de reduzir a largura — que é o que apaga os rótulos.
   */
  qualidadeJpeg?: number;
};

type Evidencia = {
  /** nome base dos arquivos servidos */
  nome: string;
  larga: Recorte;
  estreita: Recorte;
};

/**
 * A faixa larga sai de uma captura desktop; a estreita, da renderização móvel
 * do próprio site, quando ela existe.
 *
 * O painel do Payload não tem versão móvel, e as duas faixas dele vêm de
 * viewports estreitos do próprio painel — 640px, onde ele recolhe a barra
 * lateral e empilha a prévia. Não é um corte de uma tela maior: em 1600px o
 * painel mostra tudo ao mesmo tempo, e tudo ao mesmo tempo, reduzido à coluna
 * lateral de ~500px, não se lê.
 */
const evidencias: Evidencia[] = [
  {
    nome: "rs-topo",
    larga: { origem: "rs-topo-larga", largura: 1200 },
    // fotografia de água barrenta é textura de alta entropia: comprime pior que
    // qualquer interface, e é a única faixa que precisa ceder largura pelo teto
    estreita: { origem: "rs-topo-estreita", largura: 820 },
  },
  {
    nome: "rs-formulario",
    larga: {
      origem: "rs-formulario-larga",
      // A coluna lateral do desktop tem ~500 CSS px. O original é a seção
      // inteira, a 1440 CSS px: encolhida para a coluna, os rótulos do
      // formulário somem. O recorte isola a coluna dos campos, que é o que a
      // legenda afirma, e chega à coluna a 0,76 do tamanho original.
      box: { left: 1240, top: 60, width: 1320, height: 950 },
      largura: 1200,
    },
    estreita: {
      origem: "rs-formulario-estreita",
      // tira o respiro acima do título e abaixo do botão
      box: { left: 0, top: 90, width: 1170, height: 2210 },
      largura: 1000,
    },
  },
  {
    nome: "smarters-painel",
    larga: {
      origem: "smarters-painel-larga",
      // a fotografia do cliente dentro da prévia é o que pesa; cortar a barriga
      // dela mantém o quadro no teto sem tirar nada do que a legenda afirma
      box: { left: 0, top: 0, width: 1280, height: 1360 },
      largura: 1000,
    },
    estreita: { origem: "smarters-painel-estreita", largura: 1000 },
  },
  {
    nome: "smarters-publico",
    larga: { origem: "smarters-publico-larga", largura: 1200 },
    estreita: { origem: "smarters-publico-estreita", largura: 1000 },
  },
  /**
   * O ColorShelf é a primeira interface aqui densa o bastante para que recortar
   * a captura desktop não resolva a faixa estreita: qualquer região que ainda
   * afirme alguma coisa cobre mais de 500 CSS px do aplicativo, e espremida na
   * coluna de 360px o rótulo dentro dela vira borrão. As duas faixas estreitas
   * vêm, então, da renderização móvel do próprio produto — que é a regra desta
   * lista, e não a exceção.
   *
   * As larguras móveis não mostram a mesma coisa que as desktop, e é esse o
   * ponto: em 390px a coleção empilha os estojos em largura cheia, e a
   * organização troca a grade inteira por linhas, colunas e vagas em número,
   * mais a primeira linha de células em tamanho grande.
   *
   * Todos os originais foram capturados em densidade 2.
   */
  {
    nome: "colorshelf-colecao",
    larga: { origem: "colorshelf-colecao-larga", largura: 1200 },
    estreita: { origem: "colorshelf-colecao-estreita", largura: 820 },
  },
  {
    nome: "colorshelf-grade",
    larga: {
      origem: "colorshelf-grade-larga",
      // seis das nove linhas capturadas. A grade inteira estoura o teto, e
      // aqui cortar linha é barato: o que a legenda afirma é que cada célula
      // carrega um índice, e isso a sexta linha já provou seis vezes.
      box: { left: 0, top: 0, width: 1730, height: 1471 },
      largura: 1200,
      // 42 células com borda arredondada e texto por cima: o JPEG gasta o teto
      // inteiro nas bordas, e o AVIF entrega o mesmo quadro por dois terços
      qualidadeJpeg: 54,
    },
    estreita: { origem: "colorshelf-grade-estreita", largura: 820 },
  },
];

async function derivar(nome: string, faixa: string, recorte: Recorte) {
  const origem = path.join(SOURCE, `${recorte.origem}.png`);

  if (!existsSync(origem)) {
    throw new Error(
      `evidência "${nome}" (faixa ${faixa}): original ausente em ${path.relative(process.cwd(), origem)}`,
    );
  }

  const base = sharp(origem);
  const recortado = recorte.box ? base.extract(recorte.box) : base;

  const { width, height } = recorte.box ?? (await base.metadata());
  const altura = Math.round((height! / width!) * recorte.largura);

  for (const formato of ["avif", "jpeg"] as const) {
    const pipeline = recortado
      .clone()
      .resize({ width: recorte.largura, height: altura });

    const arquivo = path.join(
      OUT,
      `${nome}-${faixa}.${formato === "jpeg" ? "jpg" : formato}`,
    );

    const { size } = await (formato === "avif"
      ? // texto de interface dentro da imagem esfarela antes da fotografia;
        // por isso a qualidade aqui é maior que a do retrato
        pipeline.avif({ quality: 68 })
      : // o JPEG é a rede de segurança de um navegador sem AVIF, não o arquivo
        // que a maioria recebe; qualidade alta aqui gasta o teto à toa
        pipeline.jpeg({
          quality: recorte.qualidadeJpeg ?? 74,
          progressive: true,
          mozjpeg: true,
        })
    ).toFile(arquivo);

    const kb = size / 1024;
    const alerta = kb > TETO_KB ? `  ← acima do teto de ${TETO_KB} KB` : "";
    console.log(
      `${path.basename(arquivo).padEnd(30)} ${recorte.largura}x${altura}  ${kb.toFixed(0)} KB${alerta}`,
    );
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });

  for (const evidencia of evidencias) {
    await derivar(evidencia.nome, "larga", evidencia.larga);
    await derivar(evidencia.nome, "estreita", evidencia.estreita);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
