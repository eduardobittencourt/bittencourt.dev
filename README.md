# bittencourt.dev

Site pessoal de Eduardo Bittencourt. Uma moldura fixa — identidade, lentes e
contato — em que só o miolo troca.

**Produção:** https://bittencourt.dev

## A ideia

O site atende dois leitores com pressas diferentes: cliente que pode contratar
um freela e recrutador que pode chamar para entrevista. Em vez de disputarem a
mesma ordem de página, cada um tem uma lente, e nenhuma esconde a outra:

| Rota | Lente |
| --- | --- |
| `/` | Trabalho — os projetos entregues sozinho |
| `/carreira` | Carreira — a trajetória completa |
| `/trabalho/[case]` | Um case, com endereço próprio para mandar a alguém |

As lentes são rotas, não estado de componente: link direto funciona, botão
voltar funciona, e busca indexa as duas. A moldura vive no `layout.tsx` e não
remonta na navegação — o que faz a permanência exigida pelo desenho ser uma
propriedade da arquitetura, e não disciplina manual.

## Rodando

Requer Node 20+ e pnpm.

```bash
pnpm install
cp .env.example .env.local   # e preencha NEXT_PUBLIC_SITE_URL
pnpm dev
```

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | sim | URL absoluta do site. Define o `metadataBase` e decide indexação. |

Nenhuma variável tem valor padrão — um esquecimento quebra o build em vez de
cair em localhost em silêncio. O esquema vive em `src/lib/env.ts`.

Só o domínio de produção é indexável. Qualquer outro valor faz o `robots.txt`
bloquear todos os robôs, para que prévias não concorram com o site real por
conteúdo duplicado.

## Conteúdo

Cargos e cases vivem em `src/content/` como dado tipado, validado por zod no
build. Nenhum texto de conteúdo é escrito em componente, e há teste que falha se
isso acontecer.

Campos de texto têm a forma `{ pt, en? }`. Só o português está preenchido; o
inglês entra depois preenchendo valores, sem mudar a forma do dado nem tocar em
componente.

Períodos são declarados por data de início e fim opcional — "em andamento" é
derivado da ausência do fim, nunca escrito à mão, porque um "hoje" escrito
continua correto na tela por meses depois de deixar de ser verdade.

## Retrato

Os recortes em `public/` são gerados do original versionado:

```bash
pnpm portraits
```

O retrato de destaque é servido como fundo de CSS declarado dentro de
`@media (min-width: 640px)` — abaixo disso o navegador nem chega a buscar o
arquivo. `display: none` em um `<img>` não teria esse efeito: a requisição
aconteceria do mesmo jeito, em rede móvel, para nunca aparecer.

## Testes

```bash
pnpm build && pnpm test
```

A suíte precisa do build: ela sobe o servidor de produção e lê o HTML servido,
porque é a única forma de verificar o que chega ao navegador. Parte dela roda em
Chromium de verdade, medindo o layout depois da folha de estilo.

Os testes não verificam lógica — verificam que a identidade não vazou:

| Guarda | Sintoma que ela previne |
| --- | --- |
| Nenhuma cor literal em componente | duas superfícies deixam de casar, e ninguém percebe |
| Nenhum tamanho fora da escala | a hierarquia se dissolve com o tempo |
| Nenhuma duração ou curva fora dos tokens | o conjunto lê como feito por várias pessoas |
| Contraste AA sobre os tokens | texto ilegível numa combinação pouco usada |
| `OG_COLORS` igual aos tokens | link compartilhado com a identidade antiga |
| Nenhum texto de conteúdo em componente | o mesmo fato diverge entre duas páginas |
| Retrato grande ausente no mobile | bytes gastos em rede móvel para nada |
| Sem rolagem horizontal de 320 a 2560px | quebra que só aparece no aparelho de outra pessoa |

Todos compartilham a mesma característica: o sintoma não aparece em nenhuma tela
durante o desenvolvimento.

## Movimento

Uma curva e três degraus de duração, declarados como tokens. A troca de lente é
um atravessamento; a entrada em um case é um morph do mesmo elemento. A moldura
é ancorada e não participa de transição alguma.

Sem biblioteca de animação: `<ViewTransition>` do React e CSS. Sem suporte do
navegador, o site funciona e apenas não anima; sob `prefers-reduced-motion`, a
navegação continua instantânea e completa.
