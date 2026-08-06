import Link from "next/link";
import { ViewTransition } from "react";

import { formatPeriod, t, type WorkCase } from "@/content";

/**
 * O item em destaque abre com a narrativa completa; os demais entregam a
 * primeira frase. Quem chega decidindo se vale a conversa lê um case inteiro
 * sem clicar em nada.
 */
export function CaseList({
  cases,
  featuredId,
}: {
  cases: WorkCase[];
  featuredId: string;
}) {
  return (
    <ul className="flex flex-col">
      {cases.map((item) => {
        const featured = item.id === featuredId;

        return (
          <li
            key={item.id}
            className={[
              "border-t border-hair last:border-b",
              featured ? "bg-field -mx-4 px-4 py-5 sm:-mx-6 sm:px-6" : "py-4",
            ].join(" ")}
          >
            <Link
              href={`/trabalho/${item.id}`}
              className="group flex flex-col gap-1.5"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <ViewTransition
                  name={`case-${item.id}`}
                  share="morph"
                  default="none"
                >
                  <span className="text-lead font-semibold underline decoration-transparent underline-offset-4 transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] group-hover:decoration-ink">
                    {t(item.title)}
                  </span>
                </ViewTransition>
                <span className="text-label text-quiet tabular-nums">
                  {formatPeriod(item.period)}
                </span>
              </span>

              <span className="max-w-reading text-body text-quiet">
                {featured ? t(item.delivery) : t(item.problem)}
              </span>

              {/*
                O resultado é o fato mais forte que um case tem, e é o que
                decide se vale a conversa. Na primeira tela ele vem junto —
                não escondido atrás de um clique.
              */}
              {featured && item.outcome.kind === "known" ? (
                <span className="max-w-reading text-body font-semibold">
                  {t(item.outcome.text)}
                </span>
              ) : null}

              {featured ? (
                <span className="mt-1.5 self-start border border-ink px-2 py-0.5 text-label uppercase">
                  {t(item.proof)}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
