import { siteContent, t } from "@/content";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = `Carreira — ${siteContent.name}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({
    eyebrow: "Carreira",
    title: t(siteContent.careerThesis),
    footer: `${siteContent.name} · ${siteContent.level}`,
  });
}
