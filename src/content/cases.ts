import { z } from "zod";
import { workCase } from "./schema";

/**
 * Três cases que provam três coisas diferentes — urgência, robustez e cuidado.
 * A curadoria em três é decisão editorial: a lista respira nesse tamanho.
 */
export const cases = z.array(workCase).parse([
  {
    id: "project-rs",
    title: { pt: "Reconstruindo o Rio Grande do Sul" },
    client: { pt: "Projeto beneficente, ao lado de Cecília Dassi" },
    period: { start: "2024-05", end: "2025-02" },
    solo: true,
    problem: {
      pt: "A enchente de maio de 2024 parou o Rio Grande do Sul. Arrecadar dependia de as pessoas doarem naquela semana, disputando atenção com todo mundo pedindo ao mesmo tempo.",
    },
    constraint: {
      pt: "A restrição era o próprio desastre. Software que fica pronto em setembro não ajuda ninguém em maio.",
    },
    delivery: {
      pt: "Um site que transformou doação em troca: a pessoa doava, enviava o comprovante e recebia de volta, gratuitamente, um curso de saúde emocional da Cecília Dassi. Doar e ser cuidado no mesmo gesto. Do primeiro commit ao ar, sozinho.",
    },
    outcome: {
      kind: "known",
      text: {
        pt: "R$ 42.602 arrecadados, que chegaram a 34 famílias e voluntários. Arquivado em fevereiro de 2025, quando deixou de ser necessário.",
      },
    },
    proof: {
      pt: "Velocidade sob pressão",
    },
    stack: ["Next.js", "TypeScript", "Tailwind CSS", "Drizzle ORM"],
    links: [
      {
        label: "Código",
        href: "https://github.com/eduardobittencourt/project-rs",
      },
    ],
    /**
     * A prova deste case é velocidade, e velocidade não fotografa. As imagens
     * mostram que a coisa existiu e era inteira; quem informa em quanto tempo
     * são as legendas.
     */
    evidence: [
      {
        file: "rs-topo",
        alt: {
          pt: "Topo do site: fotografia aérea da água barrenta da enchente sobre o título, em serifa, Reconstruindo o Rio Grande do Sul",
        },
        caption: {
          pt: "A enchente foi em maio de 2024. Isto entrou no ar no mesmo mês, do primeiro commit ao deploy.",
        },
        larga: { width: 1200, height: 525 },
        estreita: { width: 820, height: 887 },
      },
      {
        file: "rs-formulario",
        alt: {
          pt: "Formulário de doação com campos de nome, e-mail e anexo de comprovante, e um botão para adicionar comprovante extra",
        },
        caption: {
          pt: "O mecanismo inteiro em uma tela: doar, anexar o comprovante, receber o curso. A caixa de quem foi atingido pela enchente libera o acesso sem doar.",
        },
        larga: { width: 1200, height: 864 },
        estreita: { width: 1000, height: 1889 },
      },
    ],
  },
  {
    id: "smarters",
    title: { pt: "smarters.ai" },
    client: {
      pt: "Smarters — agentes de conversa no WhatsApp para marcas como Visa, Netflix, Unilever e PepsiCo",
    },
    period: { start: "2025-10" },
    solo: true,
    problem: {
      pt: "O site institucional não contava mais a história da empresa. Era antigo, desorganizado, e falava num tom que a Smarters já tinha deixado para trás.",
    },
    constraint: {
      pt: "O pedido real não era um site novo — era nunca mais depender de um desenvolvedor para publicar. Uma empresa que vive de mostrar case de cliente não pode abrir chamado toda vez que fecha um.",
    },
    delivery: {
      pt: "Site em Next.js com Payload CMS: o time de marketing cria cases, histórias de sucesso e conteúdo sozinho, com prévia ao vivo antes de publicar. Por baixo, o que impede isso de quebrar — contrato de conteúdo verificado por teste, versionamento reconciliado com o que está publicado, migrations e orçamento de performance auditado na integração contínua.",
    },
    outcome: {
      kind: "known",
      text: {
        pt: "Em produção e em evolução desde então. O time publica sem passar por desenvolvimento.",
      },
    },
    proof: {
      pt: "Engenharia que sobrevive à entrega",
    },
    stack: [
      "Next.js",
      "TypeScript",
      "Payload CMS",
      "MongoDB",
      "Amazon S3",
      "Tailwind CSS",
    ],
    links: [{ label: "Ver o site", href: "https://smarters.ai/pt" }],
    /**
     * As duas imagens são uma sequência, não duas decorações: o mesmo documento
     * no painel e no ar. A do painel é cinza — o que também a torna a menos
     * agressiva das duas contra uma página monocromática.
     */
    evidence: [
      {
        file: "smarters-painel",
        alt: {
          pt: "Painel do CMS com o documento de um case publicado, contador de cem versões, data da última modificação e prévia ao vivo da página",
        },
        caption: {
          pt: "O painel onde o time de marketing publica sozinho. Cem revisões em um documento criado em julho de 2026, nenhuma delas exigindo deploy. Capturado em agosto de 2026.",
        },
        larga: { width: 1000, height: 1063 },
        estreita: { width: 1000, height: 1322 },
      },
      {
        file: "smarters-publico",
        alt: {
          pt: "A página do case no ar, com a marca do cliente sobre fotografia de produto",
        },
        caption: {
          pt: "A mesma página, no ar. Entre uma imagem e outra não há etapa de desenvolvimento.",
        },
        larga: { width: 1200, height: 683 },
        estreita: { width: 1000, height: 1110 },
      },
    ],
  },
  {
    id: "lilele",
    title: { pt: "lilele.studio" },
    client: {
      pt: "Lilele — papelaria para a primeira infância, feita sob encomenda em pequenas tiragens",
    },
    period: { start: "2026-07" },
    solo: true,
    problem: {
      pt: "A Lilele precisava vender online sem virar mais uma loja. Flashcards, cartões de caligrafia e tracker de introdução alimentar feitos em tiragem pequena não sobrevivem numa vitrine que os compara com produção em larga escala.",
    },
    constraint: {
      pt: "Um e-commerce padrão teria sido o erro: ele coloca um produto artesanal para disputar preço e prazo nas regras de quem produz aos milhares — uma disputa perdida por definição.",
    },
    delivery: {
      pt: "Um site editorial que vende: ele conta de onde vêm os produtos e por que a empresa existe, e a compra acontece dentro dessa leitura. A identidade está declarada como código, com testes que a protegem — do favicon à imagem que aparece quando o link cai no WhatsApp.",
    },
    outcome: {
      kind: "absent",
      reason: { pt: "Em construção. Ainda não há resultado para apresentar." },
    },
    proof: {
      pt: "Marca e acabamento",
    },
    stack: ["Next.js", "TypeScript", "Tailwind CSS", "Zod", "Vitest"],
    links: [{ label: "Ver o site", href: "https://lilele.studio" }],
  },
]);
