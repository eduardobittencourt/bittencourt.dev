## 1. Higiene e ponto de partida

- [x] 1.1 Remover `Profile.pdf` da árvore e registrar `*.pdf` no `.gitignore` — ele contém telefone pessoal e o repositório de destino é público
- [x] 1.2 Renomear o projeto no `package.json` para `bittencourt-dev`
- [x] 1.3 Remover os SVGs de template do `create-next-app` em `public/` (`next.svg`, `vercel.svg`, `window.svg`, `file.svg`, `globe.svg`)
- [x] 1.4 Esvaziar `src/app/page.tsx` e `src/app/globals.css` do conteúdo de boilerplate, deixando o build passando com uma página mínima
- [x] 1.5 Adicionar `vitest` e `zod` como dependências e configurar o script `test`
- [x] 1.6 Ler `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md` e a página de upgrade da versão 16 antes de qualquer código de rota ou transição
- [x] 1.7 Instalar a skill `vercel-react-view-transitions` para ter as receitas de CSS e a solução de problemas à mão

## 2. Texto — o trabalho que não é código

- [x] 2.1 Escrever o case `project-rs` em português: problema, restrição, entrega, resultado, prova. Obter de Eduardo o valor arrecadado para substituir "dezenas de milhares de reais" por número
- [x] 2.2 Escrever o case `smarters`, cobrindo a exigência de publicar sem desenvolvimento e a profundidade de engenharia (contrato de conteúdo testado, versionamento, migrations, orçamento de performance)
- [x] 2.3 Escrever o case `lilele`, com o resultado declarado como ausente — o projeto está em construção
- [x] 2.4 Escrever os sete registros de trajetória (Boticário, Lemon, Loft, Nodo, nav9, Prodigious, Cigam) com cargo, período e uma linha de substância cada
- [x] 2.5 Escrever a tese da home e o parágrafo de credibilidade de carreira que `public-surface` exige em `/`, citando nível corrente, empregador atual e as marcas anteriores
- [x] 2.6 Definir a forma de apresentar o nível: "Staff Software Engineer" como identidade profissional e "Developer Specialist II no Grupo Boticário" como cargo corrente, sem sobrepor um ao outro

## 3. Modelo de conteúdo

- [x] 3.1 Declarar os esquemas zod de cargo e de case em `src/content/`, com campos de texto na forma `{ pt, en? }`
- [x] 3.2 Exigir no esquema de case: identificador, contexto, período, execução solo, problema, restrição, entrega, resultado, prova e tecnologias — com resultado ausente declarado explicitamente
- [x] 3.3 Declarar períodos por data de início e fim opcional, e derivar "em andamento" da ausência de fim
- [x] 3.4 Derivar a ordenação das datas declaradas, não da ordem no arquivo
- [x] 3.5 Fazer o build falhar quando um registro não satisfaz o esquema ou quando falta o português
- [x] 3.6 Escrever o teste que proíbe nome de empresa, cargo ou título de case escrito literalmente em componente
- [x] 3.7 Carregar os textos da seção 2 no modelo

## 4. Fundação visual

- [x] 4.1 Comparar ao menos três famílias humanistas com itálico desenhado, renderizando o texto real da home — começar por Alegreya Sans e incluir ao menos uma opção de foundry brasileira
- [x] 4.2 Travar a família escolhida e servi-la por `next/font/local`, com os arquivos versionados
- [x] 4.3 Declarar a paleta como custom properties em `app/globals.css` e expô-la ao Tailwind pelo bloco `@theme`
- [x] 4.4 Declarar a escala tipográfica nomeada e fechada, e a medida de leitura entre 60 e 75 caracteres
- [x] 4.5 Declarar `color-scheme` compatível com o tema claro único
- [x] 4.6 Escrever o teste que falha quando um componente contém valor literal de cor
- [x] 4.7 Escrever o teste que falha quando um componente usa tamanho fora da escala
- [x] 4.8 Escrever o teste de contraste que calcula cada par declarado de texto sobre fundo e falha abaixo de 4,5:1
- [x] 4.9 Escrever o teste que verifica que a família de texto é resolvida por `next/font` e que a pilha de fallback não contém fonte proprietária não servida pelo projeto

## 5. Retrato

- [x] 5.1 Escrever um script versionado que gera os três recortes a partir do original — quadrado para a miniatura, 4:5 para telas médias, 3:4 espelhado para o destaque
- [x] 5.2 Gerar os arquivos em AVIF com fallback e versioná-los em `public/`
- [x] 5.3 Aplicar o retrato de destaque como `background-image` declarado dentro de `@media (min-width: 640px)`, servido por `image-set()`
- [x] 5.4 Renderizar a miniatura da barra de identidade com `next/image`
- [x] 5.5 Escrever o teste que verifica que nenhuma requisição do retrato de destaque acontece em viewport de 360px

## 6. Moldura

- [x] 6.1 Montar a moldura em `src/app/layout.tsx`: barra de identidade, seletor de lentes e rodapé de contato
- [x] 6.2 Implementar o seletor com as duas lentes sempre visíveis, marcando a corrente visual e programaticamente
- [x] 6.3 Implementar as três composições de largura: lado a lado acima de 1024px, coluna única entre 640px e 1024px, barra fixa ao topo abaixo de 640px
- [x] 6.4 Garantir que nenhuma regra de `overflow: hidden` seja aplicada a `html` ou `body`, e usar unidades de viewport dinâmicas
- [x] 6.5 Implementar indicação de foco visível com contraste de 3:1 em todo elemento interativo
- [x] 6.6 Escrever o teste que verifica identidade, lentes e e-mail presentes e acionáveis em 360px, 768px e 1440px

## 7. Lentes e rotas

- [x] 7.1 Implementar `/` com a lente `Trabalho`: tese, credibilidade de carreira e os três cases, um deles em destaque
- [x] 7.2 Implementar `/carreira` com os sete registros de trajetória
- [x] 7.3 Verificar que trocar de lente altera a URL e que o botão voltar reverte
- [x] 7.4 Escrever o teste que verifica que `/` contém nível corrente, empregador atual e ao menos uma referência de trajetória anterior sem nenhuma interação

## 8. Páginas de case

- [x] 8.1 Implementar `/trabalho/[case]` com geração estática dos três identificadores
- [x] 8.2 Renderizar problema, restrição, entrega e resultado, omitindo a seção de resultado quando ele é declarado ausente
- [x] 8.3 Responder 404 para identificador desconhecido
- [x] 8.4 Escrever o teste que verifica que existem exatamente três rotas de case: `project-rs`, `smarters` e `lilele`

## 9. Movimento

- [x] 9.1 Declarar a curva única e no máximo três degraus de duração como tokens
- [x] 9.2 Aplicar `<ViewTransition>` na troca entre lentes, mantendo a moldura fora da transição
- [x] 9.3 Aplicar elemento compartilhado entre o item da lista e o cabeçalho do case, usando o mesmo `name`
- [x] 9.4 Garantir que nenhum elemento de conteúdo comece invisível ou fora da área visível
- [x] 9.5 Suprimir animação, deslocamento e transição de rota sob `prefers-reduced-motion: reduce`, mantendo a navegação instantânea e completa
- [x] 9.6 Escrever o teste que falha quando um componente declara duração ou curva fora dos tokens
- [x] 9.7 Escrever o teste que verifica ausência de biblioteca de animação nas dependências de execução

## 10. Metadados e indexação

- [x] 10.1 Declarar título e descrição próprios por rota, distintos entre si
- [x] 10.2 Gerar imagem de compartilhamento por rota, trazendo o título do case nas páginas de case
- [x] 10.3 Publicar dados estruturados de pessoa com nome, cargo, empregador, localidade e perfis externos
- [x] 10.4 Validar `NEXT_PUBLIC_SITE_URL` por zod sem valor padrão, falhando o build quando ausente
- [x] 10.5 Bloquear indexação para todos os robôs quando a URL configurada não é o domínio de produção

## 11. Verificação

- [x] 11.1 Verificar ausência de rolagem horizontal entre 320px e 2560px
- [x] 11.2 Verificar zoom de 200% em viewport de 1280px sem conteúdo cortado nem rolagem horizontal
- [x] 11.3 Percorrer a página inteira por tabulação e confirmar foco visível em todo elemento interativo
- [ ] 11.4 Verificar as transições no Safari — a documentação registra comportamento diferente — e confirmar que sem animação o site continua completo
- [x] 11.5 Rodar `pnpm lint`, `pnpm typecheck` e `pnpm test` com a suíte inteira passando
- [x] 11.6 Revisar cada texto público em voz alta, procurando frase que soe genérica

## 12. Publicação

- [x] 12.1 Substituir o `README.md` de boilerplate pela documentação deste projeto
- [x] 12.2 Conferir com `git log` o histórico do remoto `eduardobittencourt/bittencourt.dev` antes de sobrescrever
- [x] 12.3 Adicionar o remote e executar `git push --force` — sem deletar o repositório nem o projeto Vercel, porque o domínio carrega o e-mail em produção
- [x] 12.4 Confirmar na Vercel que o projeto reconstruiu e que `bittencourt.dev` continua servindo
- [ ] 12.5 Confirmar que `eduardo@bittencourt.dev` continua recebendo depois do deploy — MX do iCloud intactos após o deploy; falta o teste de ponta a ponta (mandar um e-mail)
