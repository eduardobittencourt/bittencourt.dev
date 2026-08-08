## 1. Conteúdo

- [x] 1.1 Acrescentar o registro `colorshelf` em `src/content/cases.ts` com a cópia fixada em
      `design.md` — título, origem do trabalho, período aberto em `2026-06`, problema, restrição,
      entrega, resultado conhecido, prova, tecnologias e link. Sem evidência.
- [x] 1.2 Reescrever o comentário de curadoria no topo de `cases.ts`: ele declarava três provas e passa
      a declarar quatro, com o critério que admite uma nova — prova distinta das que já existem.
- [x] 1.3 Acrescentar a terceira esfera à frase final de `credibility` em `src/content/site.ts`,
      nomeando o produto próprio.

## 2. Testes

- [x] 2.1 Atualizar a asserção de cases publicados em `tests/content.test.ts` para os quatro
      identificadores esperados.
- [x] 2.2 Cobrir a origem do trabalho: todo case declara o campo, e o case de produto próprio o
      apresenta na página, na mesma posição que o cliente ocupa nos demais.
- [x] 2.3 Cobrir o nome do produto próprio na credibilidade, derivando o valor esperado do case
      correspondente em vez de escrevê-lo no teste.
- [x] 2.4 Confirmar que o teste de resultado ausente continua encontrando o `lilele` e não passa a
      depender de qual case é o ausente.

## 3. Verificação

- [x] 3.1 Rodar a suíte completa e o build, e conferir que `/trabalho/colorshelf` responde, que a rota
      entra no sitemap e que a imagem de compartilhamento do case é gerada.
- [x] 3.2 Conferir a ordem da lente `Trabalho` — destaque `project-rs`, depois `lilele`, `colorshelf` e
      `smarters` — e a navegação entre vizinhos no rodapé das páginas de case.
- [x] 3.3 Ler os quatro textos de prova em sequência e confirmar que `colorshelf` e `smarters` não
      afirmam a mesma coisa; se colidirem, ajustar a entrega do `colorshelf`, não a prova.

## 4. Especificações

- [x] 4.1 Rodar `openspec validate colorshelf-como-quarto-case --strict` e corrigir o que apontar.
