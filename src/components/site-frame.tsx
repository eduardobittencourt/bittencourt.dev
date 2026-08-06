import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { siteContent, t } from "@/content";

import { LensSwitch } from "./lens-switch";

/**
 * A moldura permanece montada em toda navegação: ela vive no layout, e só o
 * miolo é substituído. Os nomes de transição a mantêm ancorada — sem eles, ela
 * atravessaria junto com o conteúdo e o visitante perderia o ponto de
 * referência.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-8 px-5 pb-10 sm:px-8 lg:gap-10 lg:py-10">
      <header
        style={{ viewTransitionName: "frame-top" }}
        className="sticky top-0 z-20 -mx-5 flex flex-wrap items-center justify-between gap-4 border-b border-hair bg-paper px-5 py-4 sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:px-0 lg:py-0"
      >
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/retrato-avatar.jpg"
            alt={t(siteContent.portraitAlt)}
            width={320}
            height={320}
            priority
            className="size-11 rounded-full object-cover"
            style={{ objectPosition: "center 12%" }}
          />
          <span className="flex flex-col">
            <span className="text-body font-semibold">{siteContent.name}</span>
            <span className="text-small text-quiet">
              {siteContent.level} · {siteContent.location.split(",")[0]}
            </span>
          </span>
        </Link>

        <LensSwitch />
      </header>

      <main className="grid flex-1 gap-10 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:items-start lg:gap-14">
        <div className="min-w-0">{children}</div>

        <aside
          role="img"
          aria-label={t(siteContent.portraitAlt)}
          style={{ viewTransitionName: "frame-side" }}
          className="portrait w-full"
        />
      </main>

      <footer
        style={{ viewTransitionName: "frame-bottom" }}
        className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-hair pt-5"
      >
        {siteContent.contacts.map((contact) => (
          <a
            key={contact.href}
            href={contact.href}
            className="text-small text-ink underline decoration-hair underline-offset-4 transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)] hover:decoration-ink"
          >
            {contact.label}
          </a>
        ))}
      </footer>
    </div>
  );
}
