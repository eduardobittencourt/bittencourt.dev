import { caseIds, findCase, formatPeriod, siteContent, t } from "@/content";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = `Case — ${siteContent.name}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return caseIds.map((id) => ({ case: id }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ case: string }>;
}) {
  const { case: id } = await params;
  const item = findCase(id);

  if (!item) {
    return ogImage({
      eyebrow: "Trabalho",
      title: t(siteContent.thesis),
      footer: siteContent.name,
    });
  }

  return ogImage({
    eyebrow: t(item.proof),
    title: t(item.title),
    footer: `${siteContent.name} · ${formatPeriod(item.period)}`,
  });
}
