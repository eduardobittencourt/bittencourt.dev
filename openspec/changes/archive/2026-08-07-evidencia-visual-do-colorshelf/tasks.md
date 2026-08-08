## 1. Originais

- [x] 1.1 Aparar as capturas para a região de trabalho e versioná-las como
      `assets/evidencia/colorshelf-{colecao,grade}-{larga,estreita}.png` — as largas do desktop, as
      estreitas da renderização móvel do produto, conforme a decisão corrigida no design.
- [x] 1.2 Conferir que nenhuma das duas exibe registro de medição, nome gerado por automação ou dado de
      contato de terceiro.

## 2. Derivação

- [x] 2.1 Acrescentar os dois registros em `scripts/evidencias.ts`, cada faixa lendo o original da sua
      própria largura, e abrir uma qualidade de JPEG por recorte para o caso em que o teto não cabe.
- [x] 2.2 Rodar `pnpm evidencias` e conferir que os oito arquivos servidos ficam abaixo do teto,
      ajustando primeiro o recorte, depois a qualidade, e só então a largura.

## 3. Conteúdo

- [x] 3.1 Declarar as duas evidências no case `colorshelf` em `src/content/cases.ts`, na ordem coleção →
      organização, com texto alternativo, legenda e as dimensões que a derivação imprimiu.
- [x] 3.2 Conferir que cada legenda faz o argumento e que nenhum texto alternativo repete a legenda.

## 4. Verificação

- [x] 4.1 Rodar `pnpm build` e a suíte completa, com os testes de referência de arquivo, de faixas e de
      teto de bytes passando para os novos registros.
- [x] 4.2 Abrir a página do case em 360px e confirmar que um índice da grade é legível sem ampliar, e
      que ao menos uma evidência aparece antes da seção de tecnologias.
- [x] 4.3 Confirmar que a rota inicial continua sem requisitar arquivo de evidência.
- [x] 4.4 Ler a página inteira e julgar se as duas imagens se comportam como espécime; se dominarem,
      apertar o recorte da segunda em vez de trocar a imagem.

## 5. Especificações

- [x] 5.1 Rodar `openspec validate evidencia-visual-do-colorshelf --strict` e corrigir o que apontar.
