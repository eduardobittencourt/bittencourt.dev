import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import { CaseEvidence } from "@/components/case-evidence";
import { CaseNav } from "@/components/case-nav";
import { caseIds, caseNeighbours, findCase, formatPeriod, t } from "@/content";

export function generateStaticParams() {
  return caseIds.map((id) => ({ case: id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/trabalho/[case]">): Promise<Metadata> {
  const { case: id } = await params;
  const item = findCase(id);
  if (!item) return {};

  return {
    title: t(item.title),
    description: t(item.problem),
    alternates: { canonical: `/trabalho/${item.id}` },
  };
}

export default async function CasePage({
  params,
}: PageProps<"/trabalho/[case]">) {
  const { case: id } = await params;
  const item = findCase(id);
  if (!item) notFound();

  const { previous, next } = caseNeighbours(item.id);

  /**
   * A narrativa até a entrega abre a página. A evidência entra depois dela
   * porque é o que ela sustenta — agrupada no fim, chegaria depois de o
   * argumento ter terminado.
   */
  const opening = [
    { label: "O problema", text: t(item.problem) },
    { label: "A restrição", text: t(item.constraint) },
    { label: "O que entreguei", text: t(item.delivery) },
  ];

  const [firstEvidence, secondEvidence] = item.evidence;

  return (
    <ViewTransition enter="lens" exit="lens" default="none">
      <article className="duas-colunas">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <Link
              href="/"
              className="self-start text-label uppercase text-quiet underline decoration-hair underline-offset-4 transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] hover:decoration-ink hover:text-ink"
            >
              ← Todos os projetos
            </Link>

            <ViewTransition
              name={`case-${item.id}`}
              share="morph"
              default="none"
            >
              <h1 className="text-display text-balance">{t(item.title)}</h1>
            </ViewTransition>

            <p className="max-w-reading text-lead text-quiet">
              {t(item.client)}
            </p>

            <dl className="flex flex-wrap gap-x-8 gap-y-2 border-y border-hair py-3 text-small">
              <div className="flex gap-2">
                <dt className="text-quiet">Período</dt>
                <dd className="tabular-nums">{formatPeriod(item.period)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-quiet">Execução</dt>
                {/*
                  "do briefing ao deploy" pressupõe quem encomendou. Um case de
                  produto próprio não teve briefing, e a linha afirmaria em
                  silêncio o contrário do que o case diz logo acima.
                */}
                <dd>{item.solo ? "Sozinho, de ponta a ponta" : "Em time"}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-quiet">Prova</dt>
                <dd>{t(item.proof)}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-6">
            {opening.map((section) => (
              <section key={section.label} className="flex flex-col gap-1.5">
                <h2 className="text-label uppercase text-quiet">
                  {section.label}
                </h2>
                <p className="max-w-reading text-body">{section.text}</p>
              </section>
            ))}
          </div>
        </div>

        {firstEvidence ? <CaseEvidence item={firstEvidence} /> : null}

        <div className="flex flex-col gap-6">
          {item.outcome.kind === "known" ? (
            <section className="flex flex-col gap-1.5">
              <h2 className="text-label uppercase text-quiet">O resultado</h2>
              <p className="max-w-reading text-body">{t(item.outcome.text)}</p>
            </section>
          ) : (
            <p className="max-w-reading text-small text-quiet italic">
              {t(item.outcome.reason)}
            </p>
          )}
        </div>

        {secondEvidence ? <CaseEvidence item={secondEvidence} /> : null}

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-label uppercase text-quiet">Construído com</h2>
            <p className="text-body">{item.stack.join(" · ")}</p>
          </div>

          {item.links.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {item.links.map((linkItem) => (
                <a
                  key={linkItem.href}
                  href={linkItem.href}
                  className="border border-ink px-3 py-1.5 text-label uppercase transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] hover:bg-ink hover:text-paper"
                >
                  {linkItem.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <CaseNav previous={previous} next={next} />
      </article>
    </ViewTransition>
  );
}
