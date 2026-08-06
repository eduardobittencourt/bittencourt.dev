import { z } from "zod";

/**
 * Texto voltado ao visitante. O português é obrigatório; o inglês entra em um
 * lote futuro apenas preenchendo valores, sem mudar a forma do dado nem tocar
 * em componente.
 */
export const localized = z.object({
  pt: z.string().min(1, "o português é obrigatório"),
  en: z.string().min(1).optional(),
});

export type Localized = z.infer<typeof localized>;

const yearMonth = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "use o formato AAAA-MM");

/**
 * A vigência é derivada da ausência de `end`. Um "hoje" escrito à mão continua
 * correto na tela por meses depois de deixar de ser verdade.
 */
export const period = z
  .object({ start: yearMonth, end: yearMonth.optional() })
  .refine((p) => !p.end || p.end >= p.start, {
    message: "o fim não pode ser anterior ao início",
  });

export type Period = z.infer<typeof period>;

export const link = z.object({
  label: z.string().min(1),
  href: z.string().url(),
});

export const role = z.object({
  id: z.string().min(1),
  company: z.string().min(1),
  title: localized,
  period,
  place: z.string().optional(),
  summary: localized,
});

export type Role = z.infer<typeof role>;

/**
 * Resultado ausente é declarado, nunca preenchido com texto vago. A união
 * discriminada torna o meio-termo impossível de escrever.
 */
export const outcome = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("known"), text: localized }),
  z.object({ kind: z.literal("absent"), reason: localized }),
]);

const dimensions = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/**
 * A legenda não é acessório: ela é o que amarra a imagem à prova que o case já
 * declara. Nem toda prova fotografa — "velocidade sob pressão" é propriedade
 * temporal, e quem informa o tempo é o texto ao lado. Por isso ela é
 * obrigatória, e por isso é distinta do texto alternativo: o alternativo
 * descreve para quem não vê, a legenda faz o argumento.
 *
 * As dimensões são declaradas para que o espaço seja reservado antes de a
 * imagem chegar. Elas diferem por faixa porque cada faixa é uma região
 * diferente do original, e não o mesmo enquadramento em outro tamanho.
 */
export const evidence = z.object({
  file: z.string().regex(/^[a-z0-9-]+$/, "o nome vira caminho de arquivo"),
  alt: localized,
  caption: localized,
  larga: dimensions,
  estreita: dimensions,
});

export type Evidence = z.infer<typeof evidence>;

export const workCase = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "o identificador vira URL"),
  title: localized,
  client: localized,
  period,
  solo: z.boolean(),
  problem: localized,
  constraint: localized,
  delivery: localized,
  outcome,
  proof: localized,
  stack: z.array(z.string().min(1)).min(1),
  links: z.array(link).default([]),
  /**
   * O teto de duas é decisão editorial virada em impossibilidade de escrever:
   * com três, a página de case vira galeria e o texto — que é o que fecha
   * contrato — passa a disputar atenção com o material de apoio. A ausência é o
   * padrão porque um case precisa continuar válido sem imagem; o contrário
   * pressionaria a inventar evidência onde não há.
   */
  evidence: z.array(evidence).max(2).default([]),
});

export type WorkCase = z.infer<typeof workCase>;

export const contact = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

export const site = z.object({
  name: z.string().min(1),
  level: z.string().min(1),
  currentTitle: z.string().min(1),
  currentEmployer: z.string().min(1),
  location: z.string().min(1),
  yearsOfCareer: z.number().int().positive(),
  thesis: localized,
  credibility: localized,
  careerThesis: localized,
  brands: z.array(z.string().min(1)).min(1),
  contacts: z.array(contact).min(1),
  portraitAlt: localized,
});

export type Site = z.infer<typeof site>;
