import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

/**
 * O Satori não enxerga variável de CSS: os valores precisam ser literais aqui.
 * A duplicação fica concentrada neste arquivo, e um teste compara cada valor
 * com o token de mesmo papel — porque o sintoma de divergência é um link
 * compartilhado com a identidade antiga, que não aparece em tela nenhuma
 * durante o desenvolvimento.
 */
export const OG_COLORS = {
  paper: "#fcfcfb",
  ink: "#101014",
  quiet: "#666569",
  hair: "#d5d5d1",
} as const;

export function ogImage({
  eyebrow,
  title,
  footer,
}: {
  eyebrow: string;
  title: string;
  footer: string;
}) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: OG_COLORS.paper,
          color: OG_COLORS.ink,
          padding: 72,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 26,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: OG_COLORS.quiet,
          }}
        >
          {eyebrow}
        </div>

        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.08 }}>
          {title}
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 28,
            color: OG_COLORS.quiet,
            borderTop: `2px solid ${OG_COLORS.hair}`,
            paddingTop: 24,
          }}
        >
          {footer}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
