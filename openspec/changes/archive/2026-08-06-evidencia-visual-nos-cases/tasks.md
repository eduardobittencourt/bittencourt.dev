## 1. Capturar e versionar os originais antes que as fontes sumam

- [x] 1.1 Com a cópia local do `project-rs` ainda rodando, capturar em alta resolução o topo (água
      aérea + título em serifa) e o formulário `Quer ajudar?`, no desktop e na renderização móvel do
      próprio site — a versão móvel do formulário é melhor fonte para o recorte estreito do que um
      corte do desktop
- [x] 1.2 Capturar a página pública do case da Pepsico em `smarters.ai`, desktop e renderização móvel
- [x] 1.3 Capturar o editor do Payload com a prévia ao vivo, em resolução alta o bastante para que o
      recorte estreito (só a prévia e a barra com `Versions` e data de modificação) continue nítido.
      Conferir antes de fotografar que nenhum rascunho não publicado está visível
- [x] 1.4 Versionar os originais em `assets/evidencia/` com nomes derivados do case e da evidência; não
      versionar nenhuma captura que contenha pessoa identificável de terceiro ou dado de contato pessoal
- [x] 1.5 Confirmar que os originais bastam: para cada evidência, as duas regiões de recorte previstas
      existem no arquivo versionado e continuam legíveis no tamanho de destino

## 2. Derivação dos arquivos servidos

- [x] 2.1 Criar `scripts/evidencias.ts` no molde de `scripts/portraits.ts`: tabela de caixas de recorte
      declaradas em código, `sharp`, saída AVIF e JPEG em `public/evidencia/`
- [x] 2.2 Suportar origem distinta por faixa quando a evidência tiver duas fontes (recorte largo de uma
      captura desktop, recorte estreito de uma captura móvel), com a mesma fonte usada nas duas quando
      só houver um original
- [x] 2.3 Falhar com mensagem que nomeia a evidência e o arquivo esperado quando um original não existe
- [x] 2.4 Registrar o comando `evidencias` em `package.json` e imprimir o tamanho de cada arquivo gerado
- [x] 2.5 Gerar os derivados e conferir que nenhum passa de 90 KB; se passar, apertar o recorte ou a
      qualidade antes de seguir

## 3. Esquema e conteúdo

- [x] 3.1 Declarar o esquema de evidência em `src/content/schema.ts`: nome base do arquivo, texto
      alternativo localizado, legenda localizada, dimensões de cada faixa
- [x] 3.2 Acrescentar o campo ao esquema de case com teto de dois registros e ausência como padrão
- [x] 3.3 Preencher as duas evidências de `project-rs` em `src/content/cases.ts`, com a legenda do topo
      carregando o tempo que a imagem não carrega — a enchente foi em maio de 2024 e o site entrou no ar
      no mesmo mês
- [x] 3.4 Preencher as duas evidências de `smarters`, com a legenda do editor declarando a data da
      captura e o número de revisões, de modo que a imagem se apresente como fato datado
- [x] 3.5 Deixar `lilele` sem o campo e confirmar que o build passa

## 4. Moldura e grade

- [x] 4.1 Remover o `<aside>` do retrato de `src/components/site-frame.tsx` e transformar o `<main>` em
      contêiner simples, sem declaração de colunas
- [x] 4.2 Declarar em `src/app/globals.css` a classe única de grade de duas colunas consumida pelas três
      páginas, para que a medida de leitura não divirja entre rotas
- [x] 4.3 Fazer `/` e `/carreira` renderizarem o retrato como coluna lateral, preservando
      `viewTransitionName: "frame-side"` e a âncora que impede a animação entre as duas lentes
- [x] 4.4 Confirmar que a moldura — identidade, seletor de lentes e rodapé — não remonta em nenhuma
      navegação depois da mudança

## 5. Apresentação da evidência

- [x] 5.1 Criar o componente de evidência com `<picture>`, fontes por `media`, AVIF antes de JPEG,
      `width` e `height` explícitos, `loading="lazy"` e `decoding="async"`
- [x] 5.2 Marcar com `<figure>` e `<figcaption>`, com o texto alternativo na imagem e a legenda no
      `figcaption` — nunca o mesmo texto nos dois
- [x] 5.3 Embutir a imagem na coluna com traço da paleta declarada; nenhuma cor literal, nenhum tamanho
      fora da escala, nenhuma duração fora dos tokens
- [x] 5.4 Inserir as figuras no fluxo do artigo em `src/app/trabalho/[case]/page.tsx`: a primeira após
      `O que entreguei`, a segunda após a última seção narrativa
- [x] 5.5 Aplicar a grade a partir de 1024px com texto em `col-start-1` e figuras em `col-start-2`,
      mantendo uma única posição no DOM
- [x] 5.6 Fazer o case sem evidência renderizar em coluna única, sem lateral vazia e sem espaço
      reservado

## 6. Saída no rodapé do case

- [x] 6.1 Derivar vizinho anterior e próximo da mesma ordem que a lente `Trabalho` apresenta
- [x] 6.2 Criar o componente de navegação com o título do case de destino em cada direção, mais o
      retorno à lista de projetos
- [x] 6.3 Omitir o vizinho inexistente no primeiro e no último case, sem controle desabilitado
- [x] 6.4 Conferir alcance e ordem por tabulação, com indicação de foco visível

## 7. Guardas

- [x] 7.1 Teste: todo arquivo referenciado por uma evidência existe em `public/`, em todas as faixas de
      largura declaradas, falhando com case, evidência e caminho esperado na mensagem
- [x] 7.2 Teste: nenhum derivado em `public/evidencia/` passa do teto declarado, falhando com o nome do
      arquivo e o tamanho medido
- [x] 7.3 Teste em Chromium: `/` não requisita nenhum arquivo de evidência, em nenhuma largura
- [x] 7.4 Teste em Chromium: em 360px, uma página de case requisita apenas os recortes estreitos; nas
      faixas maiores, apenas os largos
- [x] 7.5 Teste em Chromium: nenhuma página de case requisita os arquivos do retrato de destaque
- [x] 7.6 Estender a guarda de conteúdo literal para cobrir legendas e textos alternativos de evidência
- [x] 7.7 Confirmar que a suíte de rolagem horizontal de 320px a 2560px continua passando com as
      imagens no lugar

## 8. Verificação e documentação

- [x] 8.1 Ler a página de cada case em aparelho real a 360px e confirmar que o texto dentro de cada
      imagem é legível; se não for, voltar ao recorte, não construir ampliação
- [x] 8.2 Revisar as três composições — 360px, 768px e 1440px — procurando o sintoma que nenhum teste
      pega: a imagem do cliente virando o objeto mais alto da tela
- [x] 8.3 Conferir com a Smarters a autorização para mostrar o painel administrativo; se não houver,
      trocar o original pela listagem pública de casos, mantendo estrutura e legenda equivalentes
- [x] 8.4 Documentar no README o procedimento manual de captura, a razão de ele não ser script, e o
      comando de derivação
- [x] 8.5 Acrescentar ao quadro de guardas do README as linhas novas, no mesmo formato de guarda e
      sintoma que ela previne
- [x] 8.6 Rodar `pnpm build && pnpm test`, `pnpm lint` e `pnpm typecheck`
