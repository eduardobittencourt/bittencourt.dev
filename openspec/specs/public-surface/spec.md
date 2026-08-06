# public-surface

## Purpose

Definir as rotas públicas do site — as duas lentes e as páginas de case — e o que cada uma precisa
oferecer para ser encontrada, compartilhada por link e lida corretamente por quem chega direto nela.

## Requirements

### Requirement: Cada lente é uma rota, não um estado de componente

As lentes SHALL ser rotas distintas: `/` apresenta `Trabalho` e `/carreira` apresenta `Carreira`.
Alternar de lente MUST alterar a URL, MUST ser reversível pelo botão de voltar do navegador, e cada
lente MUST poder ser aberta diretamente por link.

Estado de componente tornaria impossível mandar para um recrutador um link que já abre na trajetória,
quebraria o botão voltar e deixaria metade do conteúdo fora dos índices de busca.

#### Scenario: Entrada direta na carreira

- **WHEN** o visitante abre `/carreira` diretamente
- **THEN** a lente `Carreira` é a lente corrente
- **AND** a moldura é renderizada normalmente

#### Scenario: Voltar após trocar de lente

- **WHEN** o visitante troca de lente e aciona o botão voltar
- **THEN** a lente anterior volta a ser a corrente

### Requirement: Cada case tem página e endereço próprios

Todo case SHALL ter uma página em `/trabalho/<identificador>`, com endereço estável ao longo do tempo.
Um identificador desconhecido MUST resultar em resposta 404.

O uso real é direto: quando um cliente pede um exemplo de trabalho, o link enviado precisa abrir aquele
case, sem instrução de navegação.

#### Scenario: Case existente

- **WHEN** `/trabalho/project-rs` é requisitado
- **THEN** a página do case é renderizada com problema, restrição, entrega e resultado

#### Scenario: Case inexistente

- **WHEN** um identificador de case desconhecido é requisitado
- **THEN** a resposta é 404

#### Scenario: Cases publicados neste lote

- **WHEN** as rotas de case são enumeradas
- **THEN** existem exatamente três: `project-rs`, `smarters` e `lilele`

### Requirement: A lente inicial carrega a credibilidade de carreira

A rota `/` MUST apresentar, sem exigir troca de lente, o nível profissional corrente, o empregador
atual e a evidência de trajetória — as empresas e marcas relevantes.

Um recrutador que chega em `/` vê primeiro trabalho freelance. Se a página não disser que existe uma
carreira de onze anos atrás daquilo, ele sai antes de descobrir a outra lente.

#### Scenario: Leitura da rota inicial sem interação

- **WHEN** `/` é renderizada e nenhuma interação acontece
- **THEN** o nível profissional corrente e o empregador atual estão presentes no conteúdo
- **AND** ao menos uma referência de trajetória anterior está presente

### Requirement: O case em destaque mostra o resultado na primeira tela

A rota `/` MUST destacar um case e, quando esse case declara resultado
conhecido, MUST apresentá-lo sem exigir navegação. Quando o resultado é
declarado ausente, a superfície MUST omiti-lo, sem texto de espaço reservado.

O resultado é o fato que decide se vale a conversa — um número de arrecadação
convence mais rápido que qualquer descrição de mecanismo. Escondê-lo atrás de um
clique gasta a única tela em que o visitante ainda não decidiu se fica.

#### Scenario: Destaque com resultado conhecido

- **WHEN** `/` é renderizada e nenhuma interação acontece
- **THEN** o resultado do case em destaque está presente no conteúdo

#### Scenario: Destaque com resultado ausente

- **WHEN** o case em destaque declara resultado ausente
- **THEN** nenhuma seção de resultado é apresentada para ele em `/`
- **AND** nenhum texto de espaço reservado aparece no lugar

### Requirement: Cada rota descreve a si mesma

Toda rota pública MUST declarar título e descrição próprios, e MUST oferecer imagem de compartilhamento
própria. O site SHALL publicar dados estruturados de pessoa contendo nome, cargo, empregador,
localidade e perfis externos.

#### Scenario: Título por rota

- **WHEN** cada rota pública é renderizada
- **THEN** seu título é distinto do das demais
- **AND** sua descrição é distinta do das demais

#### Scenario: Compartilhamento de um case

- **WHEN** a URL de um case é compartilhada
- **THEN** os metadados apresentados trazem o título daquele case

### Requirement: Somente o domínio de produção é indexável

O site MUST derivar sua URL absoluta de configuração explícita, sem valor padrão. Quando essa URL não
for o domínio de produção, o site MUST instruir os robôs a não indexarem.

Prévia de deploy indexada concorre com o site real por conteúdo duplicado, e o sintoma só aparece no
resultado de busca, semanas depois.

#### Scenario: Ambiente de prévia

- **WHEN** a URL configurada não é o domínio de produção
- **THEN** a indexação é bloqueada para todos os robôs

#### Scenario: Configuração ausente

- **WHEN** a URL absoluta do site não está configurada
- **THEN** o build falha

### Requirement: As rotas em português não mudam quando o inglês entrar

A estrutura de rotas SHALL acomodar um segundo idioma sob prefixo próprio, sem alterar nem redirecionar
os endereços em português já publicados.

#### Scenario: Endereços preservados

- **WHEN** o suporte a inglês for acrescentado em um lote futuro
- **THEN** `/`, `/carreira` e `/trabalho/<identificador>` continuam servindo o português nos mesmos
  endereços
