"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * As duas lentes ficam sempre visíveis. Esconder uma atrás de menu faria o
 * leitor errado ir embora achando que o site não tem o que ele procura.
 */
const lenses = [
  { href: "/", label: "Trabalho" },
  { href: "/carreira", label: "Carreira" },
] as const;

export function LensSwitch() {
  const pathname = usePathname();

  return (
    <nav aria-label="Lentes" className="flex border border-ink">
      {lenses.map((lens) => {
        const current =
          lens.href === "/"
            ? pathname === "/" || pathname.startsWith("/trabalho")
            : pathname.startsWith(lens.href);

        return (
          <Link
            key={lens.href}
            href={lens.href}
            aria-current={current ? "page" : undefined}
            className={[
              "px-3.5 py-1.5 text-label transition-colors duration-[var(--duration-exit)] ease-[var(--ease-site)]",
              "border-ink [&+&]:border-l",
              current
                ? "bg-ink text-paper"
                : "bg-paper text-ink hover:bg-field",
            ].join(" ")}
          >
            {lens.label}
          </Link>
        );
      })}
    </nav>
  );
}
