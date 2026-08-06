## Why

O repositório é hoje um `create-next-app` intocado, e não existe nenhuma página pública que apresente
Eduardo Bittencourt — Staff Software Engineer com onze anos de carreira, hoje Developer Specialist II no
Grupo Boticário, e autor de três projetos entregues sozinho como freela. Sem essa página, dois públicos
com decisões concretas a tomar não têm onde olhar: **clientes** que podem contratar um freela e
**recrutadores** que podem chamar para entrevista.

Os dois leem com pressas diferentes e disputam a mesma ordem de página. A solução escolhida resolve essa
disputa sem esconder nada de ninguém: uma moldura fixa com duas lentes — `Trabalho` e `Carreira` — em que
só o miolo troca, e cada case com URL própria para ser enviado a um cliente sem instrução de navegação.

## What Changes

- Substituição integral da página de boas-vindas do Next.js pelo site pessoal em português.
- **Fundação visual**: paleta de tokens quase sem cor, tipografia humanista servida localmente por
  `next/font`, escala tipográfica declarada. A tipografia carrega a personalidade da direção escolhida —
  trocá-la por uma grotesca genérica derruba o projeto inteiro, então ela vira requisito, não preferência.
- **Moldura persistente**: barra de identidade (avatar, nome, nível), seletor de lentes e rodapé de contato
  vivem no layout e não re-renderizam na troca de lente.
- **Duas lentes como rotas**, não como estado de componente: `/` mostra Trabalho, `/carreira` mostra a
  trajetória. Link direto, botão voltar e indexação passam a funcionar.
- **Páginas próprias de case** em `/trabalho/[case]`, com `project-rs`, `smarters` e `lilele`.
- **Modelo de conteúdo tipado** como fonte única de cargos e cases, com a forma preparada para um segundo
  idioma sem reescrita.
- **Sistema de movimento** unificado: uma curva, poucos degraus de duração, transição de rota como gesto
  único, e desligamento completo sob `prefers-reduced-motion`.
- **Responsividade honesta**: a moldura permanece em toda largura; o retrato grande **desaparece no
  mobile** (o avatar da barra cumpre a presença humana); nada de `overflow: hidden` no `body`, para não
  quebrar zoom de 200% nem a barra de URL do Safari.
- Metadados públicos: `metadata` por rota, imagem de compartilhamento e dados estruturados de pessoa.

### Non-goals deste lote

- **Inglês.** O primeiro lote é só português. O modelo de conteúdo e as rotas nascem preparados para
  `/en`, mas nenhuma tradução é escrita agora.
- **README do perfil do GitHub.** Vive em outro repositório e tem conteúdo desacoplado deste site.
- **Formulário de contato, blog, analytics, tema escuro alternável.** Fora do lote.
- **Sessão de fotos nova.** O lote usa o retrato existente, recortado.

## Capabilities

### New Capabilities

- `visual-foundation`: tokens de cor e tipografia, escala tipográfica, tipografia servida localmente,
  e os testes que impedem valor literal fora dos tokens.
- `site-shell`: a moldura persistente (identidade, lentes, rodapé), seu comportamento em cada largura,
  e as regras de rolagem e zoom que a mantêm utilizável.
- `content-model`: cargos e cases como dado tipado e validado, fonte única para todas as superfícies,
  com forma preparada para localização.
- `public-surface`: rotas das duas lentes, páginas de case, metadados, imagem de compartilhamento e
  dados estruturados.
- `motion-system`: vocabulário único de movimento, transição entre lentes e entre lente e case, e
  o comportamento sob `prefers-reduced-motion`.

### Modified Capabilities

Nenhuma. `openspec/specs/` está vazio — este é o primeiro conjunto de capacidades do projeto.

## Impact

- **Código**: `src/app/page.tsx`, `src/app/layout.tsx` e `src/app/globals.css` são reescritos; entram
  `src/app/carreira/`, `src/app/trabalho/[case]/`, `src/components/`, `src/content/` e `src/lib/`.
- **Assets**: entram os recortes do retrato em `public/`; saem os SVGs de template do `create-next-app`
  (`next.svg`, `vercel.svg`, `window.svg`, `file.svg`, `globe.svg`).
- **Dependências**: uma família tipográfica licenciada ou de licença aberta, servida por `next/font`;
  `zod` para validar o conteúdo e as variáveis de ambiente; `vitest` para os testes de identidade e de
  contrato de conteúdo. Nenhuma biblioteca de animação — o movimento é CSS e View Transitions nativos.
- **Repositório e deploy**: este repositório passa a ser `bittencourt.dev` e é publicado por `push --force`
  sobre o repositório homônimo existente, preservando o projeto Vercel e o DNS do domínio. O
  `Profile.pdf` na raiz **contém telefone pessoal** e precisa sair da árvore antes de qualquer push.
- **Documentação**: `README.md` deixa de ser o boilerplate do `create-next-app` e passa a documentar
  este projeto.
