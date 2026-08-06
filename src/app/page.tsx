import type { Metadata } from "next";
import { ViewTransition } from "react";

import { CaseList } from "@/components/case-list";
import { casesByDate, siteContent, t } from "@/content";
import { personJsonLd } from "@/lib/person";

export const metadata: Metadata = {
  title: `${siteContent.level} — ${siteContent.name}`,
  description: t(siteContent.credibility),
  alternates: { canonical: "/" },
};

/**
 * O case em destaque é o `project-rs`: é o mais forte narrativamente e o único
 * que carrega resultado e encerramento na mesma frase.
 */
const FEATURED = "project-rs";

export default function WorkLens() {
  return (
    <ViewTransition enter="lens" exit="lens" default="none">
      <div className="flex flex-col gap-8">
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />

        <div className="flex flex-col gap-5">
          <h1 className="max-w-reading text-display text-balance">
            {t(siteContent.thesis)}
          </h1>

          {/*
            Sem este parágrafo, quem chega procurando carreira vê trabalho
            freelance e vai embora antes de trocar de lente.
          */}
          <p className="max-w-reading text-lead text-quiet">
            {t(siteContent.credibility)}
          </p>
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-label uppercase text-quiet">
            Projetos entregues sozinho
          </h2>
          {/* o destaque abre a lista; os demais seguem do mais recente ao mais antigo */}
          <CaseList
            cases={[
              ...casesByDate.filter((item) => item.id === FEATURED),
              ...casesByDate.filter((item) => item.id !== FEATURED),
            ]}
            featuredId={FEATURED}
          />
        </section>
      </div>
    </ViewTransition>
  );
}
