## Why

`pnpm dev` ainda executa `next dev` direto e entrega o site em uma porta numérica, enquanto os outros
projetos da devbox — Colorshelf, Lilele e Smarters — já registram uma rota no proxy Portless
compartilhado e abrem em um endereço `.local` estável. O `.env.example` deste repositório já documenta
`https://bittencourt.local` como URL local, mas nada no projeto produz esse endereço: a linha descreve
uma máquina que ninguém configurou aqui.

O custo não é estético. `NEXT_PUBLIC_SITE_URL` alimenta o `metadataBase`, e este site tem duas guardas
que dependem da origem — a decisão de indexação em `src/lib/env.ts` e as URLs absolutas de Open Graph.
Desenvolver em `localhost:3000` e documentar `bittencourt.local` deixa as duas verificadas contra um
endereço que a sessão local não usa. Um endereço estável também é o que permite abrir o site em um
celular real da LAN, que é onde o retrato some e a coluna de evidência se reorganiza.

## What Changes

- `pnpm dev` passa a executar o Next.js **através do Portless**, sob o nome explícito `bittencourt`,
  publicando `https://bittencourt.local`.
- Novo `pnpm dev:direct` executa `next dev` sem proxy, como escape de diagnóstico.
- O Portless entra em `devDependencies` fixado na versão da devbox, para que o comportamento fique no
  lockfile em vez de depender de estado não declarado da máquina.
- `next.config.ts` declara `bittencourt.local` em `allowedDevOrigins`.
- `.env.example` passa a trazer `NEXT_PUBLIC_SITE_URL=https://bittencourt.local` preenchido, em vez de
  um valor vazio que exige edição manual antes do primeiro `pnpm dev`.
- O README descreve o fluxo local com Portless, o comando direto, e onde termina a responsabilidade do
  repositório — o proxy é infraestrutura da devbox.
- Nova guarda de teste fixa o contrato: dependência, nome da rota, ausência de administração do proxy,
  origem permitida e URL do ambiente de exemplo.

Nenhuma mudança de produção, de build ou de conteúdo. Não é breaking: quem não tiver a devbox
configurada continua tendo `pnpm dev:direct`.

## Capabilities

### New Capabilities

- `local-development`: o contrato do ambiente de desenvolvimento local — endereço canônico via Portless,
  comando direto de diagnóstico, fronteira entre repositório e infraestrutura da devbox, e a URL do
  ambiente de exemplo.

### Modified Capabilities

Nenhuma. As capacidades existentes (`content-model`, `motion-system`, `public-surface`, `site-shell`,
`visual-foundation`) descrevem o que chega ao navegador e não mudam de comportamento.

## Impact

- `package.json`: nova `devDependency` e os scripts `dev` e `dev:direct`.
- `pnpm-lock.yaml`: atualizado pela instalação.
- `next.config.ts`: `allowedDevOrigins`.
- `.env.example`: valor local preenchido.
- `README.md`: seção "Rodando" e pré-requisitos.
- `tests/`: nova suíte de contrato do desenvolvimento local.
- `AGENTS.md` **não** é tocado: seu conteúdo é reescrito pelo `next dev` e não documenta comandos.
- Fora do repositório: o serviço Portless da devbox em modo LAN, a resolução mDNS e a confiança na CA
  local nos dispositivos permanecem responsabilidade da máquina e da rede.
