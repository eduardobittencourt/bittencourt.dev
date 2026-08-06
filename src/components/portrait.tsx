import { siteContent, t } from "@/content";

/**
 * O retrato é a lente sobre a pessoa: ele ocupa a lateral em `/` e `/carreira`,
 * e não aparece na página de um case, onde a página não está falando da pessoa.
 *
 * O nome de transição o mantém imóvel na troca de lente — ele muda de página
 * sem se mover, que é a única coisa da antiga moldura que precisava sobreviver
 * à saída da lateral do layout.
 */
export function Portrait() {
  return (
    <aside
      role="img"
      aria-label={t(siteContent.portraitAlt)}
      style={{ viewTransitionName: "frame-side" }}
      className="lateral portrait w-full"
    />
  );
}
