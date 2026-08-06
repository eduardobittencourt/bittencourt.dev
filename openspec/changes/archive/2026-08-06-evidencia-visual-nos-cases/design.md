## Context

Ver `proposal.md` — Why. O que restringe a solução é o estado atual:

- A grade de duas colunas mora em `SiteFrame`, dentro de `layout.tsx`. O `<aside>` do retrato é irmão de
  `{children}` e carrega `viewTransitionName: "frame-side"`, ancorado por CSS para não animar.
- O retrato é servido como `background-image` dentro de `@media (min-width: 640px)` — fora do
  `next/image` — justamente para que abaixo de 640px o arquivo não seja buscado.
- `scripts/portraits.ts` já estabelece o molde: original versionado em `assets/`, caixas de recorte
  declaradas em código, derivados AVIF e JPEG em `public/`, comando em `package.json`. As três caixas
  são **regiões diferentes** do original, não o mesmo enquadramento em três tamanhos.
- A suíte proíbe cor literal, tamanho fora da escala e texto de conteúdo em componente, e mede o layout
  em Chromium de verdade entre 320px e 2560px.
- `sharp` e `playwright` já são dependências de desenvolvimento. Nenhuma dependência nova é necessária.

Uma restrição externa vale registrar: as fontes das capturas são frágeis. O `project-rs` está arquivado
e só existe enquanto uma cópia local roda; o site da Smarters muda sem aviso; o painel administrativo
exige sessão autenticada. Nada disso pode entrar no caminho do build.

## Goals / Non-Goals

**Goals:**

- Uma única posição no DOM para cada evidência, servindo tanto a coluna lateral do desktop quanto o
  fluxo de leitura do mobile — sem duplicar marcação, bytes ou conteúdo para leitor de tela.
- Direção de arte por faixa de largura: o navegador busca o recorte da faixa corrente e nenhum outro.
- Derivação reproduzível sem rede, sem sessão e sem servidor local.
- A rota `/` sai desta mudança com exatamente o mesmo peso com que entrou.

**Non-Goals:**

- Ampliação, lightbox ou visualização em tela cheia. Se o recorte estreito não é legível sozinho, o
  recorte está errado — a saída é recortar de novo, não construir um visualizador.
- Miniatura de case na lente `Trabalho`.
- Evidência em `/carreira`.
- Terceira faixa de largura. Duas regiões de recorte cobrem as três composições da moldura.
- Captura automatizada em integração contínua.
- Preencher legendas em inglês. A forma do dado aceita o segundo idioma; os valores ficam para o lote
  que trouxer o inglês inteiro.

## Decisions

### A página de case passa a ser dona da própria grade; a moldura para de renderizar a lateral

`<main>` em `SiteFrame` deixa de declarar `lg:grid-cols-[...]` e de conter o `<aside>`. Passa a ser um
contêiner simples, e cada rota declara a grade que precisa:

```
/ e /carreira                          /trabalho/[case]  (≥1024px)
┌──────────────────┬────────────────┐  ┌──────────────────┬────────────────┐
│ conteúdo         │ retrato        │  │ título, dl       │ ┌────────────┐ │
│                  │ frame-side     │  │ problema         │ │ figura 1   │ │
│                  │ (ancorado)     │  │ restrição        │ └────────────┘ │
│                  │                │  │ entrega          │ ┌────────────┐ │
│                  │                │  │ resultado        │ │ figura 2   │ │
│                  │                │  │ stack, links     │ └────────────┘ │
│                  │                │  │ vizinhos         │                │
└──────────────────┴────────────────┘  └──────────────────┴────────────────┘
        col 1              col 2            col-start-1        col-start-2
```

Alternativa considerada e recusada: **rota paralela** (`@aside`) preenchendo a lateral por rota. Mantém
a lateral no layout e é idiomática, mas resolve um problema que deixa de existir assim que a página é
dona da própria grade — e não resolve o problema real, que é a evidência precisar estar em uma posição
no DOM e em duas posições visuais.

Alternativa considerada e recusada: **layout lendo o segmento corrente**. Exigiria fronteira de cliente
na moldura, que hoje é inteiramente servidor.

O custo é a definição da grade existir em duas rotas. Mitigação: uma única classe declarada em
`globals.css`, consumida pelas três páginas, para que a medida de leitura não divirja entre rotas.

### Uma posição no DOM, duas posições visuais, via `col-start`

A evidência é escrita **inline no fluxo do artigo**, na posição em que faz sentido ler:

- figura 1 logo após `O que entreguei`;
- figura 2 após a última seção narrativa — `O resultado` quando existe, `O que entreguei` quando não.

Abaixo de 1024px isso já é o comportamento final: uma coluna, figura intercalada ao texto, exatamente
onde o argumento a pede. A partir de 1024px o `<article>` vira grade de duas colunas, todo filho de
texto recebe `col-start-1` e toda figura recebe `col-start-2`. As linhas fluem sozinhas: a figura sobe
para a lateral sem sair do lugar que ocupa na leitura.

Alternativa considerada e recusada: renderizar a evidência duas vezes e esconder uma por largura. Um
`<picture>` escondido por CSS continua sendo buscado — o mesmo erro que o retrato foi desenhado para
evitar — e duplica conteúdo para tecnologia assistiva.

Consequência aceita: a lateral **não** é fixa durante a rolagem. Duas figuras empilhadas com legenda
passam de 800px de altura; um elemento fixo mais alto que a janela nunca gruda e lê como defeito.

### `<picture>` com `media`, não `next/image`

`next/image` resolve densidade e largura do **mesmo** enquadramento. O que esta mudança precisa é
direção de arte: regiões diferentes do original por faixa. Isso é `<picture>` com `<source media>`, que
garante que o navegador busque só a fonte correspondente:

```
<picture>
  <source media="(min-width: 640px)" type="image/avif" srcset="…-larga.avif">
  <source media="(min-width: 640px)" type="image/jpeg" srcset="…-larga.jpg">
  <source type="image/avif" srcset="…-estreita.avif">
  <img src="…-estreita.jpg" width height loading="lazy" decoding="async" alt>
</picture>
```

Duas regiões × dois formatos = quatro arquivos por evidência. `width` e `height` explícitos reservam o
espaço antes da imagem chegar. `loading="lazy"` é seguro inclusive para a primeira figura no desktop:
imagem já dentro da janela não é adiada por `lazy`, então não há pop-in.

### Captura é manual e documentada; derivação é script

`scripts/evidencias.ts` espelha `scripts/portraits.ts` — tabela de caixas de recorte, `sharp`, AVIF e
JPEG, comando `pnpm evidencias`. Lê apenas de `assets/evidencia/`, nunca da rede.

**Nenhum script de captura entra no repositório.** A captura da Smarters exige sessão autenticada no
painel do cliente, e um script que aceita credencial é uma credencial esperando para ser versionada por
engano. O procedimento de captura vira parágrafo no README; o original PNG é o contrato.

Corolário de ordem: os originais do `project-rs` precisam ser versionados **antes** de a cópia local ser
desligada. Isso é a primeira tarefa, não a última.

### O teto de bytes vira número declarado e verificado

O retrato de destaque em AVIF, a 900×1200, ocupa 58 KB. O teto por derivado fica em **90 KB**, e o teste
falha nomeando arquivo e tamanho. Na prática isso põe a página de case em ≤180 KB de imagem no desktop e
menos que isso no mobile, onde os recortes são menores.

### O que a evidência faz na transição de rota

O retrato mantém `frame-side` e a âncora que já tem — entre as duas lentes ele continua imóvel. A
evidência não recebe nome de transição próprio: entra junto com o miolo, pela classe `lens` que já
existe. Assim nenhum gesto novo é inventado, o vocabulário de movimento continua com uma curva e três
durações, e nada do conteúdo depende de animação para existir.

O morph do título entre a lista e o case (`case-<id>`) permanece intocado.

## Risks / Trade-offs

- **A imagem do cliente sequestra a página** — a paleta da Smarters é roxo saturado sobre preto contra
  cinco tokens monocromáticos → nunca sangrar; embutir na coluna com traço da paleta em volta; preferir
  o recorte do painel administrativo, que é cinza, ao recorte da marca, que é roxo. Nenhuma guarda
  automática detecta isso: a revisão em 360px, 768px e 1440px é obrigatória antes de fechar.
- **O recorte estreito fica ilegível assim mesmo** → o critério de aceite é ler o texto dentro da imagem
  em um aparelho real a 360px. Falhou, recorta região menor. Não existe plano B por ampliação.
- **A fonte do `project-rs` desaparece** — site arquivado, rodando localmente por enquanto → versionar
  os originais como primeira tarefa, antes de qualquer código.
- **Mostrar o backoffice da Smarters pode não estar autorizado** → plano alternativo já identificado: a
  listagem pública de casos publicados pelo time prova o mesmo fato sem depender de autorização. Troca
  o arquivo em `assets/`, não a estrutura.
- **A captura do painel envelhece** — `Versions 100` e a data de modificação são verdade de um instante
  → a legenda declara a data, de modo que a imagem se apresente como fato datado e não como afirmação
  sobre o presente.
- **A definição da grade diverge entre rotas** → uma classe única em `globals.css`; a suíte já mede
  largura de leitura e rolagem horizontal nas três composições.
- **A página de case fica mais pesada do que qualquer coisa já servida por este site** — é o custo
  aceito da mudança, e por isso o teto por arquivo e a proibição de imagem de case em `/` são requisito,
  não recomendação.

## Migration Plan

Não há dado persistido nem endereço público alterado. A mudança é aditiva: cases sem evidência renderizam
como hoje, menos a coluna do retrato. Reverter é remover o campo do conteúdo — o esquema tem ausência
como padrão, então nenhum case quebra ao perder as imagens.

A ordem que importa é a de captura: originais versionados primeiro, esquema depois, interface por
último.

## Open Questions

- O teto de 90 KB por derivado sai da referência do retrato. Depois dos primeiros derivados reais pode
  ficar claro que 70 KB já basta para os recortes estreitos, e apertar o teto é melhor que mantê-lo
  folgado. Ajustar o número não muda esquema, layout nem tarefas.
- Qual das duas evidências da Smarters entra em `assets/` depende da resposta do cliente sobre mostrar o
  painel. As duas alternativas têm o mesmo formato, a mesma quantidade de arquivos e a mesma legenda em
  estrutura — só o conteúdo do PNG muda.
