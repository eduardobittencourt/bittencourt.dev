import type { Metadata } from "next";

import { SiteFrame } from "@/components/site-frame";
import { siteContent, t } from "@/content";
import { siteUrl } from "@/lib/env";

import { cabin } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: `${siteContent.name} — ${siteContent.level}`,
    template: `%s — ${siteContent.name}`,
  },
  description: t(siteContent.thesis),
  authors: [{ name: siteContent.name, url: siteUrl.toString() }],
  openGraph: {
    type: "profile",
    locale: "pt_BR",
    siteName: siteContent.name,
    url: siteUrl.toString(),
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={cabin.variable}>
      <body>
        <SiteFrame>{children}</SiteFrame>
      </body>
    </html>
  );
}
