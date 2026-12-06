import type { CollectionEntry } from "astro:content";

export type Locale = "en" | "pt";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALES: readonly Locale[] = ["en", "pt"] as const;

export const UI = {
  en: {
    siteDescription:
      "Engineering notes and build guides by Eduardo Bittencourt on home automation, embedded hardware, 3D-printed parts, and protocol reverse engineering.",
    nav: {
      projects: "Projects",
      about: "About",
      rss: "RSS",
      primaryAria: "Primary",
      languageAria: "Language",
    },
    home: {
      title: "Eduardo Bittencourt",
      bio: "I'm a software engineer documenting home automation, embedded hardware, parametric 3D-printed parts, and local integrations. I update each guide below as the work changes.",
      aboutLink: "Career & selected work",
      allFilter: "All",
      filterAria: "Filter by discipline",
      empty: "No guides published yet.",
      updatedPrefix: "Updated",
    },
    project: {
      statusLabel: "Status",
      publishedLabel: "Published",
      updatedLabel: "Updated",
      sourceLabel: "Source",
      plannedRepoNote: "repo being prepared",
      tocTitle: "On this page",
      updatesTitle: "Updates",
      backToProjects: "All projects",
      navAria: "Guide navigation",
      otherLangNotice: "Ler em português",
    },
    about: {
      pageTitle: "About",
      heading: "About",
      experienceTitle: "Experience",
      selectedWorkTitle: "Independent work",
      contactTitle: "Contact",
      present: "Present",
    },
    status: {
      "in-use": "In use",
      "in-progress": "In progress",
      lab: "Lab",
      archived: "Archived",
    },
    disciplines: {
      hardware: "hardware",
      esphome: "esphome",
      "home-assistant": "home-assistant",
      "3d-printing": "3d-printing",
      "reverse-engineering": "reverse-engineering",
      homelab: "homelab",
      cpp: "c++",
      python: "python",
      rust: "rust",
    } as Record<string, string>,
  },
  pt: {
    siteDescription:
      "Notas e guias de engenharia de Eduardo Bittencourt sobre automação residencial, hardware embarcado, peças impressas em 3D e engenharia reversa de protocolos.",
    nav: {
      projects: "Projetos",
      about: "Sobre",
      rss: "RSS",
      primaryAria: "Navegação principal",
      languageAria: "Idioma",
    },
    home: {
      title: "Eduardo Bittencourt",
      bio: "Sou engenheiro de software e documento aqui projetos de automação residencial, hardware embarcado, peças paramétricas em 3D e integrações locais. Atualizo cada guia conforme o projeto avança.",
      aboutLink: "Carreira e projetos",
      allFilter: "Todos",
      filterAria: "Filtrar por disciplina",
      empty: "Nenhum guia publicado ainda.",
      updatedPrefix: "Atualizado em",
    },
    project: {
      statusLabel: "Status",
      publishedLabel: "Publicado em",
      updatedLabel: "Atualizado em",
      sourceLabel: "Código",
      plannedRepoNote: "repositório em preparação",
      tocTitle: "Nesta página",
      updatesTitle: "Atualizações",
      backToProjects: "Todos os projetos",
      navAria: "Navegação do guia",
      otherLangNotice: "Read in English",
    },
    about: {
      pageTitle: "Sobre",
      heading: "Sobre",
      experienceTitle: "Experiência",
      selectedWorkTitle: "Projetos independentes",
      contactTitle: "Contato",
      present: "Atual",
    },
    status: {
      "in-use": "Em uso",
      "in-progress": "Em andamento",
      lab: "Laboratório",
      archived: "Arquivado",
    },
    disciplines: {
      hardware: "hardware",
      esphome: "esphome",
      "home-assistant": "home-assistant",
      "3d-printing": "impressão-3d",
      "reverse-engineering": "engenharia-reversa",
      homelab: "homelab",
      cpp: "c++",
      python: "python",
      rust: "rust",
    } as Record<string, string>,
  },
} as const;

export function parseProjectId(id: string): { slug: string; locale: Locale } {
  const parts = id.split("/");
  const locale = (parts[1] === "pt" ? "pt" : "en") as Locale;
  return { slug: parts[0], locale };
}

export function homePath(locale: Locale): string {
  return locale === "en" ? "/" : "/pt";
}

export function aboutPath(locale: Locale): string {
  return locale === "en" ? "/about" : "/pt/sobre";
}

export function projectPath(slug: string, locale: Locale): string {
  return locale === "en" ? `/${slug}` : `/pt/${slug}`;
}

export function rssPath(locale: Locale): string {
  return locale === "en" ? "/rss.xml" : "/pt/rss.xml";
}

export function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pt-BR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatYearMonth(ym: string, locale: Locale): string {
  const [year, month] = ym.split("-").map(Number);
  const date = new Date(Date.UTC(year, (month ?? 1) - 1, 1));
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pt-BR", {
    year: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

export function disciplineLabel(tag: string, locale: Locale): string {
  return UI[locale].disciplines[tag] ?? tag;
}

export function sortProjects(
  entries: CollectionEntry<"projects">[],
): CollectionEntry<"projects">[] {
  return [...entries].sort((a, b) => {
    const aTime = (a.data.updatedAt ?? a.data.publishedAt).getTime();
    const bTime = (b.data.updatedAt ?? b.data.publishedAt).getTime();
    return bTime - aTime;
  });
}
