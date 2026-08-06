import localFont from "next/font/local";

/**
 * Cabin — humanista, desenhada por Pablo Impallari a partir de Edward Johnston
 * e Eric Gill, com itálico desenhado (não obliquado).
 *
 * Escolhida em comparação com Alegreya Sans e Source Sans 3, renderizando o
 * texto real do site. O desempate foi nos algarismos: o site tem período em
 * toda linha de carreira e um valor em reais no card de destaque, e a Cabin
 * mantém a coluna estável.
 *
 * O nome do export vira o nome da família no CSS — o `next/font/local` deriva
 * dele e não oferece opção de nomear. Por isso ele diz qual é a fonte, e não o
 * papel dela: quem inspeciona o site precisa conseguir responder "que fonte é
 * essa?". O papel fica no token `--font-text`, que sobrevive a uma troca.
 *
 * Servida pelo próprio projeto: sem CDN de fonte, sem depender do que está
 * instalado na máquina de quem visita, e sem queda silenciosa para a grotesca
 * do sistema.
 */
export const cabin = localFont({
  variable: "--font-text",
  display: "swap",
  preload: true,
  src: [
    { path: "./fonts/cabin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/cabin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/cabin-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/cabin-700.woff2", weight: "700", style: "normal" },
  ],
});
