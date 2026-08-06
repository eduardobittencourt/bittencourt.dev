import { z } from "zod";

/**
 * Sem valor padrão, de propósito: um esquecimento quebra o build em vez de cair
 * em localhost — ou, pior, de publicar uma prévia indexável cujo sintoma só
 * aparece no resultado de busca, semanas depois.
 */
const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url("informe a URL absoluta do site"),
});

const parsed = schema.safeParse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Variáveis de ambiente inválidas:\n${issues}`);
}

export const env = parsed.data;

export const PRODUCTION_ORIGIN = "https://bittencourt.dev";

export const siteUrl = new URL(env.NEXT_PUBLIC_SITE_URL);

/** Só o domínio de produção é indexável. Qualquer outro bloqueia todos os robôs. */
export const isProductionOrigin = siteUrl.origin === PRODUCTION_ORIGIN;
