## MODIFIED Requirements

### Requirement: A moldura persiste e só o miolo troca

A moldura SHALL conter a identidade (retrato em miniatura, nome e nível profissional), o seletor de
lentes e o rodapé de contato, e MUST permanecer montada ao navegar entre as lentes e ao entrar em uma
página de case. Somente a região de conteúdo MUST ser substituída.

A coluna lateral MUST NOT fazer parte da moldura persistente. Ela SHALL ser preenchida pela rota
corrente: as lentes a preenchem com o retrato, e uma página de case a preenche com a evidência daquele
case, ou com nada quando o case não declara evidência. A troca do que ocupa a lateral MUST NOT remontar
a identidade, o seletor de lentes nem o rodapé.

Essa permanência é a ideia central da direção: o visitante nunca perde o ponto de referência nem
precisa reconstruir onde está. O retrato, porém, nunca foi o ponto de referência — ele é a lente sobre
a pessoa, e numa página de case a página não está falando da pessoa.

#### Scenario: Troca de lente

- **WHEN** o visitante navega de `Trabalho` para `Carreira`
- **THEN** a barra de identidade, o seletor de lentes e o rodapé permanecem os mesmos elementos
- **AND** apenas a região de conteúdo é substituída

#### Scenario: Entrada em um case

- **WHEN** o visitante abre a página de um case a partir da lente `Trabalho`
- **THEN** a moldura permanece visível e montada
- **AND** o seletor de lentes continua alcançável sem voltar

#### Scenario: A lateral acompanha a rota

- **WHEN** o visitante navega de uma lente para uma página de case com evidência
- **THEN** a coluna lateral deixa de apresentar o retrato
- **AND** passa a apresentar a evidência daquele case
- **AND** a identidade, o seletor de lentes e o rodapé não são remontados

#### Scenario: Case sem evidência

- **WHEN** o visitante abre a página de um case que não declara evidência
- **THEN** nenhuma coluna lateral é apresentada
- **AND** a moldura permanece visível e montada

### Requirement: A moldura se recompõe por largura sem perder função

A moldura SHALL adotar três composições, e nenhuma delas MUST remover acesso a identidade, lentes ou
contato:

- em largura igual ou maior que 1024px, conteúdo e coluna lateral ficam lado a lado e a moldura é
  estática;
- entre 640px e 1024px, o conteúdo ocupa coluna única e a lateral passa a faixa larga;
- abaixo de 640px, a barra de identidade e o seletor de lentes ficam fixos ao topo e o conteúdo rola
  sob eles.

Abaixo de 640px não existe coluna lateral. O que a lateral apresentaria SHALL passar a integrar o fluxo
de leitura do conteúdo, quando for evidência de case, ou ser omitido, quando for o retrato de destaque.

#### Scenario: Contato alcançável em qualquer largura

- **WHEN** o site é renderizado em 360px, 768px e 1440px de largura
- **THEN** identidade, seletor de lentes e endereço de e-mail estão presentes e acionáveis nas três

#### Scenario: Evidência no fluxo de leitura em largura pequena

- **WHEN** uma página de case com evidência é renderizada em 360px
- **THEN** cada evidência aparece no fluxo do conteúdo, intercalada ao texto
- **AND** nenhuma evidência fica fora da área rolável

### Requirement: O retrato grande não é entregue ao mobile

Abaixo de 640px o retrato de destaque MUST NOT ser renderizado, e seus bytes MUST NOT ser baixados. A
presença humana no mobile é cumprida pelo retrato em miniatura da barra de identidade.

Esconder por CSS não satisfaz este requisito: a imagem continuaria sendo transferida em conexão móvel
para nunca aparecer.

#### Scenario: Nenhuma transferência do retrato grande no mobile

- **WHEN** a página é carregada em viewport de 360px
- **THEN** nenhuma requisição é feita para os arquivos do retrato de destaque

#### Scenario: Retrato em miniatura permanece

- **WHEN** a página é carregada em viewport de 360px
- **THEN** o retrato em miniatura da barra de identidade é renderizado

#### Scenario: Nenhuma transferência do retrato em página de case

- **WHEN** uma página de case é carregada em qualquer largura
- **THEN** nenhuma requisição é feita para os arquivos do retrato de destaque
