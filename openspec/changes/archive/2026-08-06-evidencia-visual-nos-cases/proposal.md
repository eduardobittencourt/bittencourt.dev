## Why

A tese do site promete "a marca, a interface, a engenharia". Hoje a única prova de marca e interface é
a tipografia do próprio site — o que funciona apenas para quem tem repertório para notar. Quem chega em
`/` é o cliente que pode contratar um freela, e ele está avaliando alguém que faz sites sem ver site
nenhum.

Ao mesmo tempo, o site tem exatamente uma imagem, por decisão declarada e verificada por teste. Colocar
prints aqui não é acrescentar conteúdo: é decidir que tipo de site isto é. A aposta desta mudança é que
dá para ganhar a prova sem perder a direção, contanto que a imagem entre subordinada ao texto,
amarrada à prova que o case já declara, e sujeita à mesma disciplina de bytes que o retrato.

## What Changes

- Cada case pode declarar **até duas evidências visuais**. A ausência é um estado legítimo e declarado,
  como já acontece com o resultado — a Lilele entra sem nenhuma e a página não ganha buraco nem
  espaço reservado.
- Cada evidência carrega **legenda obrigatória que amarra a imagem à `proof` do case**. A legenda não é
  acessório: para `project-rs`, a prova é velocidade, e velocidade não fotografa — quem carrega o tempo
  é o texto ao lado da imagem.
- Cada evidência tem **recorte próprio por faixa de largura**, não um arquivo redimensionado. No
  desktop entra a região ampla; no mobile, uma região menor em escala maior. Um print de site desktop
  reduzido a 390px é mancha ilegível, e o mesmo vale para o painel administrativo que é a evidência mais
  forte do lote.
- A **moldura passa a ceder a coluna direita** nas páginas de case: o retrato é a lente sobre a pessoa,
  a página de case é a lente sobre o trabalho. A moldura continua sem remontar entre navegações.
- A página de case ganha **navegação para o case anterior e o próximo no rodapé**. É consequência
  direta desta mudança: com imagens, a página fica longa o bastante para que o único link de saída,
  hoje no topo, deixe de ser alcançável.
- Os derivados de imagem são **gerados por script a partir de originais versionados**, no mesmo molde de
  `scripts/portraits.ts`. Capturar é ato manual e raro; recortar e converter não pode virar trabalho
  manual.
- A rota `/` **não muda**: segue sem imagem de case. O orçamento de bytes da primeira tela fica
  intocado.

## Capabilities

### New Capabilities

- `case-evidence`: o que conta como evidência visual de um case — vínculo obrigatório com a prova
  declarada, legenda como parte do argumento, recorte por faixa de largura, teto de bytes, derivação a
  partir de original versionado, e as duas proibições que sustentam a honestidade do formato: nada
  fabricado e nada que exponha pessoa de terceiro.

### Modified Capabilities

- `content-model`: o esquema de case ganha o campo de evidência, com teto de duas e ausência válida por
  padrão. Nenhum caminho de arquivo ou texto de legenda pode nascer em componente.
- `site-shell`: a coluna lateral deixa de ser sempre o retrato e passa a depender da rota, sem que a
  moldura remonte. A regra de bytes que hoje protege o mobile do retrato ganha equivalente para as
  evidências.
- `public-surface`: a página de case apresenta as evidências na ordem de leitura e oferece navegação
  entre cases no rodapé.

## Impact

- **Conteúdo**: `src/content/schema.ts` e `src/content/cases.ts` — campo novo, preenchido em
  `project-rs` e `smarters`, ausente em `lilele`.
- **Interface**: `src/components/` ganha o componente de evidência e o de navegação entre cases;
  `src/app/trabalho/[case]/page.tsx` passa a compor as duas colunas; `src/components/site-frame.tsx` e
  `src/app/layout.tsx` deixam de assumir que a lateral é sempre o retrato.
- **Ativos**: `assets/` passa a versionar as capturas originais; `public/` recebe os derivados;
  `scripts/` ganha o script de derivação e `package.json` o comando correspondente.
- **Testes**: guardas novas para arquivo referenciado que não existe, teto de bytes por derivado, e a
  permanência da rota `/` sem imagem de case. A guarda existente de conteúdo literal em componente passa
  a cobrir legendas e textos alternativos.
- **Dependências**: nenhuma nova. `sharp` e `playwright` já são dependências de desenvolvimento.
- **Externo**: a evidência do case `smarters` inclui o painel administrativo do cliente. Mostrar
  backoffice depende de autorização do cliente, e o plano alternativo — a listagem pública de casos
  publicados pelo time — prova o mesmo fato sem essa dependência.
