import Link from "next/link";

import { t, type WorkCase } from "@/content";

/**
 * Com evidência, a página de case fica várias telas mais longa, e o único link
 * de saída ficava no topo. Quem terminou de ler é justamente quem está mais
 * propenso a ler o segundo case — e precisava rolar a página inteira de volta
 * para conseguir.
 *
 * O vizinho inexistente some. Um controle desabilitado nas pontas anunciaria um
 * caminho que não existe, e ocuparia espaço para não levar a lugar nenhum.
 */
export function CaseNav({
  previous,
  next,
}: {
  previous?: WorkCase;
  next?: WorkCase;
}) {
  return (
    <nav
      aria-label="Outros projetos"
      className="flex flex-col gap-5 border-t border-hair pt-5"
    >
      {previous || next ? (
        <ul className="flex flex-wrap justify-between gap-x-8 gap-y-5">
          {previous ? (
            <li className="flex flex-col gap-1">
              <span className="text-label uppercase text-quiet">Anterior</span>
              <Link
                href={`/trabalho/${previous.id}`}
                className="text-lead font-semibold underline decoration-hair underline-offset-4 transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] hover:decoration-ink"
              >
                {t(previous.title)}
              </Link>
            </li>
          ) : null}

          {next ? (
            <li className="flex flex-col gap-1 sm:ml-auto sm:text-right">
              <span className="text-label uppercase text-quiet">Próximo</span>
              <Link
                href={`/trabalho/${next.id}`}
                className="text-lead font-semibold underline decoration-hair underline-offset-4 transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] hover:decoration-ink"
              >
                {t(next.title)}
              </Link>
            </li>
          ) : null}
        </ul>
      ) : null}

      <Link
        href="/"
        className="self-start text-label uppercase text-quiet underline decoration-hair underline-offset-4 transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] hover:decoration-ink hover:text-ink"
      >
        Todos os projetos
      </Link>
    </nav>
  );
}
