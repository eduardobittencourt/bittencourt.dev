import { siteContent, t } from "@/content";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = `${siteContent.name} — ${siteContent.level}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({
    eyebrow: siteContent.level,
    title: t(siteContent.thesis),
    footer: `${siteContent.name} · ${siteContent.location}`,
  });
}
