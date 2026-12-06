import type { Locale } from "../lib/i18n";

export interface RoleEntry {
  company: string;
  title: Record<Locale, string>;
  start: string;
  end?: string;
  place?: string;
  summary: Record<Locale, string>;
}

export interface SelectedWorkEntry {
  name: string;
  url?: string;
  year: string;
  summary: Record<Locale, string>;
}

export const PROFILE = {
  name: "Eduardo Bittencourt",
  location: {
    en: "Porto Alegre, Brazil",
    pt: "Porto Alegre, RS",
  },
  intro: {
    en: "I'm a software engineer with 11 years of experience building web products, design systems, and internal platforms. Today I'm a Developer Specialist II at Grupo Boticário. Before that, I was Staff Software Engineer at Lemon Energia and Senior Software Engineer at Loft, after agency work for Toyota, Spotify, and Netflix.",
    pt: "Sou engenheiro de software há 11 anos, trabalhando com produtos web, design systems e plataformas internas. Hoje sou Developer Specialist II no Grupo Boticário. Antes disso, fui Staff Software Engineer na Lemon Energia e Engenheiro de Software Sênior na Loft, depois de começar em agência atendendo Toyota, Spotify e Netflix.",
  },
  homelabNote: {
    en: "Outside of work, I run my own product (colorshelf.app) and take on occasional end-to-end web projects. In my free time, I work on my homelab, Home Assistant integrations, ESP32 firmware, and parametric 3D-printed parts.",
    pt: "Fora do expediente, mantenho no ar um produto próprio (colorshelf.app) e pego projetos web pontuais de ponta a ponta. No tempo livre, mexo com homelab, integrações para Home Assistant, firmware em ESP32 e peças paramétricas impressas em 3D.",
  },
  contacts: [
    { label: "eduardo@bittencourt.dev", href: "mailto:eduardo@bittencourt.dev" },
    { label: "GitHub", href: "https://github.com/eduardobittencourt" },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/eduardobittencourt08/",
    },
  ],
  roles: [
    {
      company: "Grupo Boticário",
      title: {
        en: "Developer Specialist II",
        pt: "Developer Specialist II",
      },
      start: "2026-03",
      place: "Porto Alegre",
      summary: {
        en: "Product engineering.",
        pt: "Engenharia de produto.",
      },
    },
    {
      company: "Lemon Energia",
      title: {
        en: "Staff Software Engineer",
        pt: "Staff Software Engineer",
      },
      start: "2023-04",
      end: "2026-02",
      summary: {
        en: "Technical lead for the front-end team. Built the sales funnel connected to landing pages marketing could edit on their own, then the official Lemon app (Remix on AWS Lambda, shipped as a PWA wrapped for app stores). Also built the customer support backoffice and the design system, and established the team's automated testing culture.",
        pt: "Liderança técnica do time de front-end. Construí o funil de vendas conectado a landing pages que o marketing editava sozinho, e depois o aplicativo oficial da Lemon (Remix sobre AWS Lambda, PWA com casca nativa nas lojas). Também fiz o backoffice de atendimento, o design system e estruturei a cultura de testes automatizados.",
      },
    },
    {
      company: "Loft",
      title: {
        en: "Senior Software Engineer",
        pt: "Engenheiro de software sênior",
      },
      start: "2021-09",
      end: "2023-03",
      summary: {
        en: "Product and internal tools in React and Next.js inside a company-wide monorepo. Automated real estate commission calculations and coordinated mitigation for company-wide incidents.",
        pt: "Produto e ferramentas internas em React e Next.js, dentro de um monorepo compartilhado por toda a empresa. Automatizei o cálculo de comissionamento na compra de imóveis e coordenei a mitigação de incidentes com impacto em toda a estrutura.",
      },
    },
    {
      company: "Nodo Brasil",
      title: {
        en: "Senior Front-end Developer",
        pt: "Desenvolvedor front-end sênior",
      },
      start: "2021-02",
      end: "2021-08",
      place: "Porto Alegre",
      summary: {
        en: "Applications in React, Vue, React Native, and Svelte for Twism, a US fintech. Built the product landing page and a high-performance embeddable widget for Wix, Shopify, BigCommerce, and WooCommerce.",
        pt: "Aplicações em React, Vue, React Native e Svelte para a Twism, fintech americana. Criei a landing page do produto e um widget de alta performance integrado a Wix, Shopify, BigCommerce e WooCommerce.",
      },
    },
    {
      company: "nav9",
      title: {
        en: "Front-end Tech Lead",
        pt: "Tech Lead front-end",
      },
      start: "2019-04",
      end: "2021-02",
      place: "Pelotas",
      summary: {
        en: "Technical leadership on projects in education, agribusiness, entertainment, and finance. Built the landing pages for Spotify's Playlist de Estimação and Netflix's Tudum, and co-hosted Pelotas JS meetups.",
        pt: "Liderança técnica de projetos em educação, agronegócio, entretenimento e finanças. Desenvolvi as landing pages da Playlist de Estimação, do Spotify, e do Tudum, da Netflix. Também apresentei e conduzi edições do Pelotas JS.",
      },
    },
    {
      company: "Prodigious BR",
      title: {
        en: "Front-end Developer",
        pt: "Desenvolvedor front-end",
      },
      start: "2017-08",
      end: "2019-04",
      place: "Pelotas",
      summary: {
        en: "Worked exclusively on Toyota Brazil: main portal, e-commerce, vehicle configurator, and the Yaris launch.",
        pt: "Atuação exclusiva na conta da Toyota: portal principal, e-commerce, configurador de veículos e lançamento do Yaris no Brasil.",
      },
    },
    {
      company: "Cigam Gestor",
      title: {
        en: "Technical Support Analyst",
        pt: "Analista de suporte técnico",
      },
      start: "2015-11",
      end: "2017-08",
      summary: {
        en: "Where it started: databases, source-code debugging, and fiscal analysis.",
        pt: "Começo de tudo: banco de dados, análise de código-fonte e análise fiscal.",
      },
    },
  ] satisfies RoleEntry[],
  selectedWork: [
    {
      name: "colorshelf.app",
      url: "https://colorshelf.app",
      year: "2026",
      summary: {
        en: "My own SaaS product for alcohol marker artists. Models Ohuhu marker sets and generates printable index grids and color theory palettes, with accounts, billing, and three languages.",
        pt: "Produto próprio para artistas que desenham com marcadores Ohuhu. Modela os estojos, gera grades imprimíveis com o índice de cada marcador e paletas por teoria de cor, com conta, assinatura e três idiomas.",
      },
    },
    {
      name: "smarters.ai",
      url: "https://smarters.ai",
      year: "2026",
      summary: {
        en: "Company website in Next.js and Payload CMS so marketing can publish customer cases with live preview, backed by content contract tests and CI performance budgets.",
        pt: "Site institucional em Next.js com Payload CMS para o time de marketing publicar cases com prévia ao vivo. Inclui contratos de conteúdo testados e orçamento de performance em CI.",
      },
    },
    {
      name: "lilele.studio",
      url: "https://lilele.studio",
      year: "2026",
      summary: {
        en: "Editorial storefront for small-batch early childhood stationery, with its visual identity defined in code and checked by automated tests.",
        pt: "Site editorial de vendas para papelaria artesanal de primeira infância, com identidade declarada em código e protegida por testes.",
      },
    },
    {
      name: "Reconstruindo o Rio Grande do Sul",
      year: "2024",
      summary: {
        en: "Charity campaign run with Cecília Dassi during the May 2024 floods. Built the site solo and raised R$ 42,602 for 34 families and volunteers.",
        pt: "Campanha beneficente ao lado de Cecília Dassi durante a enchente de maio de 2024. Construí o site sozinho e a ação arrecadou R$ 42.602 para 34 famílias e voluntários.",
      },
    },
  ] satisfies SelectedWorkEntry[],
} as const;
