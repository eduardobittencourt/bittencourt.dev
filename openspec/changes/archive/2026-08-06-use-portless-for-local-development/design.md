## Context

Ver `proposal.md` — Why. O que importa aqui é o estado da devbox e o que ele impõe ao repositório.

O proxy Portless já roda nesta máquina em modo LAN. `portless doctor` reporta versão `0.15.5`,
`Mode: HTTPS, .local, LAN`, CA local confiada pelo sistema e IP de LAN registrado. Os outros três
projetos do `~/workspace` já registram rotas nele: Colorshelf (`portless run --name colorshelf next dev`,
com `portless: "colorshelf"` no `package.json`), Lilele (`portless --name lilele next dev`) e Smarters
(`portless --name smarters next dev --webpack`, ali como comando secundário `dev:portless`).

Duas restrições deste repositório em particular moldam o desenho:

- `AGENTS.md` é reescrito pelo `next dev` (bloco `nextjs-agent-rules`) e não documenta comandos. A
  documentação de fluxo vive no `README.md`, ao contrário da Lilele, que mantém a tabela de comandos nos
  dois arquivos.
- A suíte de testes sobe o servidor de produção (`tests/setup/server.ts`) e lê o HTML servido. A guarda
  deste contrato, porém, é estática: lê arquivos do repositório, não a aplicação rodando.

## Goals / Non-Goals

**Goals:**

- Tornar `https://bittencourt.local` o endereço canônico do desenvolvimento local.
- Fazer o comando habitual `pnpm dev` registrar a rota com nome explícito, sem inferência.
- Fixar o comportamento no lockfile, não em estado global da máquina.
- Manter um caminho trivial de execução sem Portless para diagnóstico.
- Alinhar `.env.example` e README à URL local real.

**Non-Goals:**

- Instalar, configurar ou administrar o serviço Portless da devbox.
- Configurar certificados, mDNS, firewall ou conectividade de dispositivos da LAN.
- Alterar outro repositório do `~/workspace`.
- Alterar `AGENTS.md`, o comportamento de produção ou as variáveis da Vercel.
- Tornar a suíte de testes dependente de uma sessão Portless ativa.

## Decisions

### `pnpm dev` passa a ser o caminho com Portless; `dev:direct` é o escape

O script `dev` executa o Portless com o nome `bittencourt` e passa `next dev` como comando filho.
`dev:direct` executa `next dev` puro.

Alternativa considerada: manter `dev` direto e adicionar `dev:portless`, como o Smarters faz. Rejeitada
porque nesta devbox o Portless é o modo habitual e o proxy já está no ar; deixar o comando antigo como
padrão faria o endereço nomeado ser sempre o caminho que ninguém digita. A Lilele e o Colorshelf, os dois
projetos mais recentes a mexer nisso, convergiram para `dev` + `dev:direct` — é esse o padrão a seguir.

### O nome é explícito no comando versionado

A rota é declarada como `bittencourt`, e não inferida do diretório (`eduardobittencourt`) ou do nome do
pacote (`bittencourt-dev`). Os três nomes divergem, então a inferência produziria um hostname que não é o
documentado no `.env.example` desde antes desta mudança.

Alternativa considerada: renomear o diretório ou o pacote para casar com a inferência. Rejeitada — muda
mais coisa do que resolve, e o nome explícito no `package.json` é o contrato mais legível de qualquer
forma.

### Forma do comando: `portless --name bittencourt next dev`

`portless --name <name> <cmd>` é a forma que a Lilele e o Smarters usam e continua suportada no CLI
`0.15.5` (o parser aceita `--name` tanto na raiz quanto em `run`). O `--help` do CLI documenta hoje a
forma posicional `portless <name> <cmd>`.

Alternativa considerada: a forma posicional. Rejeitada por consistência com os outros projetos — a
posicional exige que o nome não colida com um subcomando, e a flag torna o papel do argumento explícito.
Alternativa considerada: o campo `portless: "bittencourt"` no `package.json`, como o Colorshelf faz.
Rejeitada como redundante: a flag já resolve, e configuração em dois lugares é onde nasce divergência.

### O projeto não inicia o proxy

O script não contém `portless proxy start --lan`. O Portless auto-inicia o proxy na primeira execução, se
preciso, e a decisão de manter o modo LAN ativo pertence à devbox — que compartilha esse proxy com outros
três projetos.

Alternativa considerada: encadear `portless proxy start --lan` antes do Next.js. Rejeitada: um repositório
não deve impor configuração global compartilhada a cada `pnpm dev`. Foi exatamente essa a correção que o
Colorshelf fez em `2026-07-28-use-shared-portless-proxy`.

### A versão fixada é a da devbox: `0.15.5`

O Portless entra em `devDependencies` com versão exata. A devbox roda `0.15.5`; os outros projetos fixaram
`0.15.4` quando essa era a versão da máquina. O princípio replicado é "a mesma versão da devbox", não o
número literal — copiar `0.15.4` faria o repositório nascer atrasado.

Alternativa considerada: `^0.15.4`, como no Colorshelf. Rejeitada: em `0.x` o intervalo de compatibilidade
do semver não é garantia real, e o valor de fixar está justamente em o lockfile descrever sem ambiguidade
o CLI que produziu o comportamento verificado.

### `allowedDevOrigins` cobre o hostname e o prefixo de worktree

`next.config.ts` declara `["bittencourt.local", "*.bittencourt.local"]`. O `--name` sobrescreve o nome
base, mas o Portless continua prefixando o subdomínio quando roda em um worktree — o Colorshelf
documentou esse caso no próprio `next.config.ts`.

Alternativa considerada: só `bittencourt.local`, como na Lilele. Rejeitada porque este ambiente cria
worktrees com facilidade, e o sintoma da falta é ruim de diagnosticar: a página abre e só os recursos de
desenvolvimento são recusados. O curinga permanece contido no domínio do próprio projeto.

### `.env.example` passa a vir preenchido

O arquivo hoje traz `NEXT_PUBLIC_SITE_URL=` vazio, com o valor local só nos comentários. Passa a trazer
`https://bittencourt.local`, e o comentário deixa de listar `http://localhost:3000` como opção principal.

Isso não enfraquece a guarda que motivou o valor vazio: quem valida é o esquema em `src/lib/env.ts`, que
continua sem padrão, e o Next.js não lê `.env.example` — só `.env.local`. Esquecer de criar o `.env.local`
continua quebrando o build com o nome da variável. O que muda é que `cp .env.example .env.local` passa a
produzir uma sessão local correta, com `metadataBase` e Open Graph coerentes com a origem que o navegador
realmente abriu.

### A guarda de contrato é um teste estático novo

`tests/local-development.test.ts` lê `package.json`, `next.config.ts`, `.env.example` e `README.md`. Não
sobe servidor, não fala com o proxy e não depende de sessão Portless ativa — logo roda no CI igual à
Lilele, que verifica esse mesmo conjunto em `tests/project-conventions.test.ts`.

Alternativa considerada: verificar de verdade que `https://bittencourt.local` responde. Rejeitada: isso
testaria a devbox, não o repositório, e falharia em qualquer máquina sem o proxy — inclusive no CI.

## Risks / Trade-offs

- [O serviço Portless da devbox não está ativo ou não está em modo LAN] → `pnpm dev` ainda inicia o
  Portless, mas a disponibilidade para outros dispositivos depende de configuração externa, documentada
  como pré-requisito no README. `portless doctor` é o diagnóstico.
- [Outro processo já registrou a rota `bittencourt`] → o Portless recusa o conflito; o nome explícito
  torna o diagnóstico determinístico em vez de a rota mudar em silêncio.
- [Um dispositivo da LAN não confia na CA local] → o acesso HTTPS exibe alerta; instalar a CA é ação
  operacional fora deste repositório.
- [`.local` depende de mDNS] → o projeto garante o nome pedido ao Portless, não a resolução na rede.
- [`dev:direct` usa uma origem diferente da do `.env.local`] → é escape de diagnóstico; quem precisar de
  URLs absolutas coerentes com `localhost` ajusta `NEXT_PUBLIC_SITE_URL` temporariamente. O README diz
  isso.
- [A suíte exige build feito com a origem de produção] → `NEXT_PUBLIC_SITE_URL` é embutida em tempo de
  build, então `tests/setup/server.ts` passar a variável no `next start` não tem efeito: os testes de
  indexação comparam contra `https://bittencourt.dev`. É acoplamento pré-existente, mas esta mudança o
  agrava, porque `cp .env.example .env.local` agora produz a origem local. Decisão explícita: deixar como
  está nesta mudança — `NEXT_PUBLIC_SITE_URL=https://bittencourt.dev pnpm build` antes de `pnpm test` é o
  contorno, e a correção (falhar cedo com mensagem clara) fica para uma mudança própria.
- [A versão fixada diverge da devbox no futuro] → o CLI local do repositório é quem roda, então o
  comportamento continua o do lockfile; a divergência aparece na próxima atualização deliberada, não em
  uma sessão qualquer.

## Migration Plan

1. Adicionar e fixar o Portless em `devDependencies`; atualizar o lockfile.
2. Trocar os scripts, `allowedDevOrigins`, `.env.example` e o README.
3. Adicionar a guarda de contrato e rodar os portões de qualidade.
4. Verificar manualmente que `pnpm dev` publica `https://bittencourt.local` e, de um celular da mesma
   LAN, que a página abre — que é onde o retrato some e a coluna de evidência se reorganiza.

Rollback: restaurar `dev` para `next dev`, remover `dev:direct`, `allowedDevOrigins`, a dependência e a
guarda, e voltar o `.env.example` e o README. Sem migração de dados e sem efeito em produção.

## Open Questions

Nenhuma. A configuração do serviço Portless na devbox já está feita e é externa a este repositório.
