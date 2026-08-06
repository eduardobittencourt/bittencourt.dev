import type { Metadata } from "next";
import { ViewTransition } from "react";

import { CaseList } from "@/components/case-list";
import { Portrait } from "@/components/portrait";
import {
  casesInLensOrder,
  featuredCaseId,
  siteContent,
  t,
} from "@/content";
import { personJsonLd } from "@/lib/person";

export const metadata: Metadata = {
  title: `${siteContent.level} — ${siteContent.name}`,
  description: t(siteContent.credibility),
  alternates: { canonical: "/" },
};

export default function WorkLens() {
  return (
    <ViewTransition enter="lens" exit="lens" default="none">
      <div className="duas-colunas">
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
            {/*
              A ordem vem do conteúdo: a navegação entre cases precisa dela
              também, e duas derivações divergem no primeiro dia em que uma
              das duas muda.
            */}
            <CaseList
              cases={casesInLensOrder}
              featuredId={featuredCaseId}
            />
          </section>
        </div>

        <Portrait />
      </div>
    </ViewTransition>
  );
}
