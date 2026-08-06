import { z } from "zod";
import { role } from "./schema";

/**
 * A ordem aqui não importa: a apresentação deriva das datas declaradas.
 */
export const roles = z.array(role).parse([
  {
    id: "boticario",
    company: "Grupo Boticário",
    title: { pt: "Developer Specialist II" },
    period: { start: "2026-03" },
    place: "Porto Alegre",
    summary: { pt: "Engenharia de produto." },
  },
  {
    id: "lemon",
    company: "Lemon Energia",
    title: { pt: "Staff Software Engineer" },
    period: { start: "2023-04", end: "2026-02" },
    summary: {
      pt: "Liderança técnica do time de front-end. Construí o funil de vendas da empresa, conectado a landing pages que o marketing editava sozinho, e depois o aplicativo oficial da Lemon — Remix sobre AWS Lambda, PWA com casca nativa nas lojas. Também o backoffice do time de atendimento, o design system e a cultura de testes automatizados.",
    },
  },
  {
    id: "loft",
    company: "Loft",
    title: { pt: "Engenheiro de software sênior" },
    period: { start: "2021-09", end: "2023-03" },
    summary: {
      pt: "Produto e ferramentas internas em React e Next.js, dentro de um monorepo compartilhado por toda a empresa. Automatizei o cálculo de comissionamento na compra de um imóvel e coordenei a mitigação de incidentes com impacto em toda a estrutura.",
    },
  },
  {
    id: "nodo",
    company: "Nodo Brasil",
    title: { pt: "Desenvolvedor front-end sênior" },
    period: { start: "2021-02", end: "2021-08" },
    place: "Porto Alegre",
    summary: {
      pt: "Aplicações em React, Vue, React Native e Svelte para a Twism, fintech americana. Criei a landing page do produto e um widget de alta performance para integrar às principais plataformas de e-commerce — Wix, Shopify, BigCommerce e WooCommerce.",
    },
  },
  {
    id: "nav9",
    company: "nav9",
    title: { pt: "Tech Lead front-end" },
    period: { start: "2019-04", end: "2021-02" },
    place: "Pelotas",
    summary: {
      pt: "Liderança técnica de projetos para clientes nacionais e internacionais, em educação, agronegócio, entretenimento e finanças. Desenvolvi as landing pages da Playlist de Estimação, do Spotify, e do Tudum, da Netflix. Apresentei e conduzi diversas edições do Pelotas JS.",
    },
  },
  {
    id: "prodigious",
    company: "Prodigious BR",
    title: { pt: "Desenvolvedor front-end" },
    period: { start: "2017-08", end: "2019-04" },
    place: "Pelotas",
    summary: {
      pt: "Atuação exclusiva na conta da Toyota: portal principal, e-commerce e o sistema de customização de veículos. Preparei o portal para o lançamento do Yaris no Brasil.",
    },
  },
  {
    id: "cigam",
    company: "Cigam Gestor",
    title: { pt: "Analista de suporte técnico" },
    period: { start: "2015-11", end: "2017-08" },
    summary: {
      pt: "Começo de tudo: banco de dados, análise de código-fonte e análise fiscal.",
    },
  },
]);
