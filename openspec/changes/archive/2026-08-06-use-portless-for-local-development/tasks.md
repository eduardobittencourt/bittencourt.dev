## 1. Integração do Portless

- [x] 1.1 Adicionar `portless` às `devDependencies` com a versão exata da devbox (`0.15.5`, confirmada por
      `portless doctor`) e atualizar o `pnpm-lock.yaml`
- [x] 1.2 Alterar o script `dev` para `portless --name bittencourt next dev`, sem nenhum comando de
      administração do proxy
- [x] 1.3 Adicionar o script `dev:direct` executando `next dev` diretamente
- [x] 1.4 Declarar `allowedDevOrigins: ["bittencourt.local", "*.bittencourt.local"]` em `next.config.ts`,
      com comentário curto explicando o prefixo de worktree

## 2. Ambiente e documentação

- [x] 2.1 Preencher `NEXT_PUBLIC_SITE_URL=https://bittencourt.local` no `.env.example` e ajustar o
      comentário para apresentar essa URL como o valor local, mantendo `https://bittencourt.dev` como a
      única origem indexável
- [x] 2.2 Atualizar a seção "Rodando" do `README.md`: pré-requisito da devbox com o proxy Portless
      configurado, `pnpm dev` abrindo `https://bittencourt.local`, `pnpm dev:direct` como diagnóstico
      (com a nota sobre ajustar `NEXT_PUBLIC_SITE_URL` se precisar de URLs absolutas coerentes), e a
      fronteira explícita: o projeto não inicia nem reconfigura o proxy compartilhado, e mDNS e confiança
      na CA em outros dispositivos são externos ao repositório
- [x] 2.3 Conferir que `AGENTS.md` não foi tocado — seu conteúdo é reescrito pelo `next dev`

## 3. Guarda de contrato

- [x] 3.1 Criar `tests/local-development.test.ts` verificando estaticamente: versão fixada da dependência,
      script `dev` com o nome explícito `bittencourt`, script `dev:direct`, ausência de
      `proxy start|stop` e `--lan` nos scripts, `allowedDevOrigins` com o hostname e o curinga de
      worktree, e `NEXT_PUBLIC_SITE_URL=https://bittencourt.local` no `.env.example`
- [x] 3.2 Verificar no mesmo teste que o README documenta a URL local, o comando direto e as duas
      fronteiras (proxy compartilhado e confiança na CA)
- [x] 3.3 Confirmar que a nova suíte não sobe servidor nem depende de sessão Portless ativa

## 4. Verificação

- [x] 4.1 Executar `pnpm lint` e `pnpm typecheck`
- [x] 4.2 Executar `pnpm build && pnpm test` (a suíte existente exige o build)
- [x] 4.3 **[Ação manual fora do código]** Executar `pnpm dev` e confirmar em `portless list` que a rota
      `bittencourt` está registrada e que `https://bittencourt.local` abre o site
- [x] 4.4 **[Ação manual fora do código]** Abrir `https://bittencourt.local` de um celular da mesma LAN e
      confirmar o comportamento mobile — retrato grande ausente e coluna de evidência reorganizada
- [x] 4.5 **[Ação manual fora do código]** Executar `pnpm dev:direct` e confirmar que o Next.js sobe na
      porta local sem envolver o Portless
