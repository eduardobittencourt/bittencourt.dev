import { site } from "./schema";

/**
 * O nível é a identidade profissional; o cargo é o fato corrente. Os dois
 * convivem sem que um se apresente como o outro.
 */
export const siteContent = site.parse({
  name: "Eduardo Bittencourt",
  level: "Staff Software Engineer",
  currentTitle: "Developer Specialist II",
  currentEmployer: "Grupo Boticário",
  location: "Porto Alegre, Rio Grande do Sul",
  yearsOfCareer: 11,

  thesis: {
    pt: "Faço a coisa inteira: a marca, a interface, a engenharia — e o que mantém isso de pé depois que eu saio.",
  },

  /**
   * Quem chega em `/` vê trabalho freelance primeiro. Sem este parágrafo, um
   * recrutador sai antes de descobrir que existe uma carreira de onze anos
   * atrás daquilo.
   *
   * A frase final nomeia as três esferas — emprego, encomenda e produto
   * próprio. As lentes cobrem só as duas primeiras, e a terceira não pede rota:
   * ela pede ser dita uma vez, aqui, onde o visitante decide quem é a pessoa
   * antes de olhar case algum.
   */
  credibility: {
    pt: "Onze anos construindo produto. Comecei em agência, atendendo Toyota, Spotify e Netflix; passei por produto na Loft e na Lemon Energia, onde fui Staff Software Engineer; hoje sou Developer Specialist II no Grupo Boticário. Fora do expediente, entrego sites inteiros sozinho — da marca ao deploy — e mantenho no ar um produto meu, o colorshelf.app, com assinatura.",
  },

  careerThesis: {
    pt: "Onze anos em três atos: agência, produto, e agora os dois ao mesmo tempo.",
  },

  brands: ["Netflix", "Spotify", "Toyota"],

  contacts: [
    { label: "eduardo@bittencourt.dev", href: "mailto:eduardo@bittencourt.dev" },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/eduardobittencourt08/",
    },
    { label: "GitHub", href: "https://github.com/eduardobittencourt" },
  ],

  portraitAlt: {
    pt: "Eduardo Bittencourt, de terno de linho claro, olhando para o lado e sorrindo, em um jardim",
  },
});
