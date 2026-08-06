import { currentRole, siteContent, t } from "@/content";
import { siteUrl } from "./env";

const [city, state] = siteContent.location.split(",").map((part) => part.trim());

/** Dados estruturados de pessoa — como recrutador e busca leem o site. */
export const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: siteContent.name,
  url: siteUrl.toString(),
  jobTitle: t(currentRole.title),
  description: t(siteContent.credibility),
  worksFor: { "@type": "Organization", name: currentRole.company },
  address: {
    "@type": "PostalAddress",
    addressLocality: city,
    addressRegion: state,
    addressCountry: "BR",
  },
  email: "mailto:eduardo@bittencourt.dev",
  sameAs: siteContent.contacts
    .filter((contact) => contact.href.startsWith("http"))
    .map((contact) => contact.href),
} as const;
