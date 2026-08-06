# local-development

## Purpose

Definir o contrato do ambiente de desenvolvimento local: o endereço canônico e estável em que o site
roda na devbox, o escape de diagnóstico sem proxy, a origem que o Next.js aceita em desenvolvimento, o
valor local do ambiente de exemplo e a fronteira entre o que este repositório faz e o que pertence à
máquina e à rede.

## Requirements

### Requirement: Comando principal publica o site em endereço nomeado

O projeto SHALL definir `pnpm dev` como a execução do servidor de desenvolvimento do Next.js por meio da
instalação local do Portless, registrada sob o nome explícito `bittencourt`. Com o proxy compartilhado da
devbox em modo LAN, o site MUST ficar disponível em `https://bittencourt.local`.

O nome MUST ser declarado explicitamente no comando versionado, e não inferido do diretório, do nome do
pacote ou do worktree, para que a URL canônica seja um contrato legível e verificável no repositório.

#### Scenario: Desenvolvedor inicia o site

- **WHEN** `pnpm dev` é executado na raiz do repositório com o proxy Portless da devbox configurado
- **THEN** o servidor de desenvolvimento do Next.js inicia por meio do Portless
- **AND** a aplicação é registrada sob a rota `bittencourt`
- **AND** fica disponível em `https://bittencourt.local`

#### Scenario: Nome da rota é explícito no repositório

- **WHEN** o script `dev` do `package.json` é inspecionado
- **THEN** ele invoca a versão local do Portless
- **AND** declara `bittencourt` como nome explícito da aplicação

### Requirement: Portless é dependência declarada do repositório

O projeto SHALL declarar o Portless em `devDependencies` com versão fixa, de modo que uma instalação
limpa do repositório contenha o CLI necessário e o comportamento esperado fique registrado no lockfile.

O comando principal MUST NOT depender de uma instalação global da máquina para funcionar.

#### Scenario: Instalação limpa do repositório

- **WHEN** o repositório é clonado e `pnpm install` é executado
- **THEN** o CLI do Portless está disponível para o script `dev`
- **AND** a versão instalada é a versão fixada no `package.json`

### Requirement: Comando direto para diagnóstico

O projeto SHALL definir `pnpm dev:direct` como a execução direta do servidor de desenvolvimento do
Next.js, sem passar pelo Portless. Esse comando MUST ser documentado como escape de diagnóstico, e não
como fluxo padrão de desenvolvimento.

#### Scenario: Desenvolvedor contorna o Portless

- **WHEN** `pnpm dev:direct` é executado na raiz do repositório
- **THEN** o Next.js inicia no endereço com porta que ele mesmo informa
- **AND** nenhum processo do Portless é iniciado por esse comando

### Requirement: O repositório não administra o proxy compartilhado

O proxy Portless é infraestrutura da devbox, compartilhada com outros projetos. Os scripts do
repositório MUST NOT iniciar, parar ou reconfigurar o proxy, e MUST NOT exigir alteração em outro
repositório.

#### Scenario: Script não contém administração do proxy

- **WHEN** os scripts `dev` e `dev:direct` são inspecionados
- **THEN** nenhum deles contém comando para iniciar, parar ou reconfigurar o proxy Portless
- **AND** nenhum deles impõe o modo LAN a cada inicialização

### Requirement: O Next.js aceita a origem de desenvolvimento nomeada

O projeto SHALL declarar `bittencourt.local` entre as origens de desenvolvimento permitidas do Next.js,
para que os recursos de desenvolvimento e as requisições de recarga sejam aceitos quando o site é aberto
por esse hostname. O projeto SHALL declarar também os subdomínios prefixados por worktree
(`*.bittencourt.local`), porque o Portless mantém o prefixo de worktree mesmo com o nome explícito.

A permissão MUST se limitar ao nome deste projeto: nenhuma origem de outro projeto e nenhum curinga que
alcance domínios fora de `bittencourt.local`.

#### Scenario: Recursos de desenvolvimento carregam pelo hostname

- **WHEN** o site é acessado por `https://bittencourt.local` durante uma sessão de `pnpm dev`
- **THEN** os recursos de desenvolvimento e as requisições de recarga do Next.js são aceitos para esse host

#### Scenario: Sessão iniciada de um worktree

- **WHEN** `pnpm dev` é executado a partir de um worktree do repositório
- **AND** o site é aberto no subdomínio prefixado que o Portless registrou
- **THEN** os recursos de desenvolvimento do Next.js são aceitos para esse host

### Requirement: Ambiente de exemplo usa a URL local canônica

O `.env.example` SHALL trazer `NEXT_PUBLIC_SITE_URL=https://bittencourt.local` preenchido como valor de
desenvolvimento local, de modo que copiá-lo para `.env.local` produza uma sessão local funcional sem
edição manual.

Isso MUST NOT alterar a validação do ambiente nem introduzir valor padrão no código: o esquema continua
sem padrão, e a ausência da variável continua quebrando o build. `https://bittencourt.dev` MUST
permanecer documentado como a única origem indexável.

#### Scenario: Primeira sessão local após clonar

- **WHEN** `.env.example` é copiado para `.env.local` sem edição
- **AND** `pnpm dev` é executado
- **THEN** `NEXT_PUBLIC_SITE_URL` vale `https://bittencourt.local`
- **AND** as URLs absolutas geradas pelo servidor coincidem com a origem aberta no navegador

#### Scenario: Ambiente local não é indexável

- **WHEN** o `robots.txt` é servido em uma sessão local
- **THEN** ele bloqueia todos os robôs, porque a origem não é `https://bittencourt.dev`

### Requirement: Documentação descreve o fluxo e a fronteira

O `README.md` SHALL documentar `pnpm dev` como fluxo padrão em `https://bittencourt.local`,
`pnpm dev:direct` como escape de diagnóstico, e MUST identificar como responsabilidades externas ao
repositório: o ciclo de vida do proxy da devbox, o modo LAN, a resolução mDNS e a confiança na
autoridade certificadora local nos outros dispositivos.

#### Scenario: Desenvolvedor lê como rodar o projeto

- **WHEN** a seção de execução local do README é lida
- **THEN** ela orienta executar `pnpm dev`
- **AND** apresenta `https://bittencourt.local` como endereço principal
- **AND** documenta o comando direto para diagnóstico

#### Scenario: Fronteira da configuração da máquina fica explícita

- **WHEN** os pré-requisitos do desenvolvimento local são lidos
- **THEN** fica explícito que o projeto não inicia nem reconfigura o proxy compartilhado
- **AND** fica explícito que a resolução mDNS e a confiança na CA em outros dispositivos são ações
  externas ao repositório
