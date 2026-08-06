import type { Metadata } from "next";
import { ViewTransition } from "react";

import { Portrait } from "@/components/portrait";
import { RoleList } from "@/components/role-list";
import { rolesByDate, siteContent, t } from "@/content";

export const metadata: Metadata = {
  title: "Carreira",
  description: t(siteContent.careerThesis),
  alternates: { canonical: "/carreira" },
};

export default function CareerLens() {
  return (
    <ViewTransition enter="lens" exit="lens" default="none">
      <div className="duas-colunas">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-5">
            <h1 className="max-w-reading text-display text-balance">
              {t(siteContent.careerThesis)}
            </h1>
            <p className="max-w-reading text-lead text-quiet">
              {t(siteContent.credibility)}
            </p>
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="text-label uppercase text-quiet">Trajetória</h2>
            <RoleList roles={rolesByDate} />
          </section>
        </div>

        <Portrait />
      </div>
    </ViewTransition>
  );
}
