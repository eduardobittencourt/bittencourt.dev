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

A coluna lateral não é moldura: quem a ocupa depende da rota. O retrato é a lente
sobre a pessoa e fica nas duas lentes; a página de um case não está falando da
pessoa, e ali a lateral é a evidência daquele case — ou nada, quando não há.

As lentes são rotas, não estado de componente: link direto funciona, botão
voltar funciona, e busca indexa as duas. A moldura vive no `layout.tsx` e não
remonta na navegação — o que faz a permanência exigida pelo desenho ser uma
propriedade da arquitetura, e não disciplina manual.

## Rodando

Requer Node 24+ (exigência do Portless), pnpm e uma devbox com o proxy Portless
já configurado em modo LAN.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Abra https://bittencourt.local.

O endereço não é conveniência: `NEXT_PUBLIC_SITE_URL` alimenta o `metadataBase` e
decide a indexação, então desenvolver numa porta e documentar outro domínio
deixaria as duas coisas verificadas contra uma origem que a sessão local não usa.
Com a rota nomeada, o que o servidor gera coincide com o que o navegador abriu — e
o site abre de um celular real da LAN, que é onde o retrato some e a coluna de
evidência se reorganiza.

O projeto registra apenas a rota `bittencourt`; ele não inicia, para nem
reconfigura o proxy compartilhado, que é infraestrutura da devbox e serve outros
projetos. Para o acesso por outros dispositivos, a rede precisa resolver mDNS e
cada aparelho precisa confiar na autoridade certificadora do Portless — as duas
coisas são configuração de máquina e de rede, não deste repositório.
`portless doctor` é o diagnóstico.

Para rodar sem o proxy:

```bash
pnpm dev:direct
```

O Next.js sobe na porta que ele mesmo informa. É escape de diagnóstico, não o
fluxo padrão: se precisar de URLs absolutas coerentes com esse endereço, ajuste
`NEXT_PUBLIC_SITE_URL` no `.env.local` enquanto durar a sessão.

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

## Evidência visual dos cases

Um case pode declarar até duas evidências — imagem do trabalho entregue, com
legenda obrigatória. A legenda não é acessório: ela é o que amarra a imagem à
prova que o case já declara. `Velocidade sob pressão` não fotografa, então a
imagem mostra que a coisa existiu e era inteira, e é o texto ao lado que informa
em quanto tempo. Um case sem material capturável fica sem evidência declarada,
como já acontece com resultado ausente — nunca com composição inventada.

Cada evidência tem **recorte próprio por faixa de largura**, e cada recorte é uma
região diferente do trabalho, não o mesmo enquadramento em outro tamanho. Isso é
o ponto todo: a coluna lateral do desktop tem cerca de 500px, e um print feito a
1440px encolhido para ela perde o texto de dentro antes de ficar pequeno. O
mesmo vale, com folga maior, para 360px.

### Capturar é manual; derivar é script

```bash
pnpm evidencias
```

O script lê apenas `assets/evidencia/` e nunca toca a rede. A captura fica de
fora dele de propósito, por dois motivos:

- as fontes são frágeis — um projeto arquivado que só existe enquanto alguém o
  mantém rodando, um site de cliente que muda sem aviso, um painel atrás de
  autenticação. Um build amarrado a qualquer uma delas quebra sozinho;
- capturar um painel administrativo exige credencial, e um script que aceita
  credencial é uma credencial esperando para ser versionada por engano.

Para recapturar: abrir a fonte no navegador, enquadrar a região no viewport em
que ela é legível — não no maior disponível —, salvar o PNG em
`assets/evidencia/<nome>-<faixa>.png` e rodar o comando. As caixas de recorte e
as larguras de saída são declaradas em `scripts/evidencias.ts`.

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
| Arquivo de evidência referenciado existe | imagem quebrada no lugar em que o case afirma capricho |
| Dimensão declarada igual à do arquivo | texto pulando quando a imagem chega, só na conexão alheia |
| Teto de bytes por derivado | a página de case engorda sem ninguém notar |
| Cada faixa entrega só os seus bytes | recorte de desktop viajando para um celular |
| Nenhuma imagem de case em `/` | a primeira tela perde o peso que a fazia rápida |
| Retrato ausente nas páginas de case | bytes de uma imagem que a rota não usa |

Todos compartilham a mesma característica: o sintoma não aparece em nenhuma tela
durante o desenvolvimento.

## Movimento

Uma curva e três degraus de duração, declarados como tokens. A troca de lente é
um atravessamento; a entrada em um case é um morph do mesmo elemento. A moldura
é ancorada e não participa de transição alguma.

Sem biblioteca de animação: `<ViewTransition>` do React e CSS. Sem suporte do
navegador, o site funciona e apenas não anima; sob `prefers-reduced-motion`, a
navegação continua instantânea e completa.
