import { t, type Evidence } from "@/content";

/**
 * Cada faixa é uma região diferente do trabalho, não o mesmo enquadramento em
 * outro tamanho — por isso `<picture>` com `media`, e não o pipeline de imagem
 * do framework: ele resolve largura e densidade do mesmo quadro, e o que aqui
 * muda é o quadro. As fontes por `media` também garantem que o navegador busque
 * uma faixa e ignore a outra.
 *
 * As dimensões vão em cada `<source>`, e não só na imagem: sem isso o navegador
 * reservaria em toda largura o espaço da faixa estreita, e o texto pularia
 * quando a larga chegasse.
 *
 * A imagem nunca sangra. A paleta do site é monocromática e vive de cinco
 * tokens; um print de marca de cliente é, por construção, o objeto mais alto da
 * tela. O que impede o sequestro é o enquadramento — traço em volta, papel em
 * volta do traço, largura presa à coluna.
 */
export function CaseEvidence({ item }: { item: Evidence }) {
  const base = `/evidencia/${item.file}`;

  return (
    <figure className="lateral flex flex-col gap-2">
      <picture>
        <source
          media="(min-width: 640px)"
          type="image/avif"
          srcSet={`${base}-larga.avif`}
          width={item.larga.width}
          height={item.larga.height}
        />
        <source
          media="(min-width: 640px)"
          type="image/jpeg"
          srcSet={`${base}-larga.jpg`}
          width={item.larga.width}
          height={item.larga.height}
        />
        <source
          type="image/avif"
          srcSet={`${base}-estreita.avif`}
          width={item.estreita.width}
          height={item.estreita.height}
        />
        <img
          src={`${base}-estreita.jpg`}
          alt={t(item.alt)}
          width={item.estreita.width}
          height={item.estreita.height}
          loading="lazy"
          decoding="async"
          className="h-auto w-full border border-hair"
        />
      </picture>

      <figcaption className="max-w-reading text-small text-quiet">
        {t(item.caption)}
      </figcaption>
    </figure>
  );
}
