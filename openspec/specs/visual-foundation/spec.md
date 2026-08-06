# visual-foundation

## Purpose

Definir a base visual do site como código — paleta em tokens, escala tipográfica finita e tipografia
servida localmente — de modo que a elegância da direção escolhida não dependa de disciplina manual e
não possa degradar em silêncio.

## Requirements

### Requirement: A cor existe apenas como token

A paleta SHALL ser declarada uma única vez como custom properties em `app/globals.css`, expostas ao
Tailwind pelo bloco `@theme`. Nenhum componente MUST conter valor literal de cor — `#`, `rgb(`, `hsl(`,
`oklch(` ou nome de cor CSS — em classe, atributo de estilo ou desenho SVG.

A direção visual é quase sem cor: um branco de papel, um campo de realce, dois cinzas de traço e uma
tinta quase preta. Com tão poucos valores, um literal solto não é notado a olho — ele apenas faz duas
superfícies deixarem de casar. Por isso a proibição é verificada por teste, não por revisão.

#### Scenario: Cor literal em componente

- **WHEN** um arquivo de `components/` contém valor literal de cor
- **AND** a suíte de testes é executada
- **THEN** o teste falha
- **AND** a mensagem nomeia o arquivo e o valor encontrado

#### Scenario: Token declarado uma vez só

- **WHEN** a suíte de testes é executada
- **THEN** cada token de cor aparece com valor literal em exatamente um arquivo

### Requirement: A tipografia é servida pelo projeto e nunca cai em silêncio

A família tipográfica de texto SHALL ser humanista, com itálico verdadeiro desenhado — não obliquado por
sintetização — e MUST ser servida pelo próprio projeto via `next/font`, com os arquivos versionados ou
resolvidos em tempo de build. O site MUST NOT depender de CDN de fonte nem de fonte instalada na máquina
do visitante.

A personalidade da direção escolhida vem em boa parte da voz da tipografia. Uma queda silenciosa para a
grotesca padrão do sistema não gera erro, não aparece em nenhum log e destrói o projeto visualmente —
por isso a família declarada precisa ser verificável.

#### Scenario: Nenhuma família de sistema na cascata final

- **WHEN** a suíte de testes inspeciona a declaração de fontes do projeto
- **THEN** a família de texto é resolvida por `next/font`
- **AND** a pilha de fallback não contém nome de fonte proprietária não servida pelo projeto

#### Scenario: Itálico verdadeiro disponível

- **WHEN** um trecho de texto é marcado como ênfase
- **THEN** o itálico renderizado vem de um arquivo de fonte itálico carregado
- **AND** não é produzido por inclinação sintética

### Requirement: A escala tipográfica é finita e declarada

O projeto SHALL declarar uma escala de tamanhos nomeada e fechada, e todo texto MUST usar um degrau
dessa escala. Tamanhos avulsos MUST NOT aparecer em componentes.

Texto corrido SHALL ficar entre 60 e 75 caracteres por linha na largura de leitura, e rótulos em
caixa-alta MUST receber acréscimo de entreletra.

#### Scenario: Tamanho fora da escala

- **WHEN** um componente declara tamanho de fonte que não corresponde a um degrau da escala
- **AND** a suíte de testes é executada
- **THEN** o teste falha

### Requirement: O site declara um tema claro único

O site SHALL comprometer-se com um único mundo visual claro e MUST declarar `color-scheme` compatível,
para que o navegador não inverta controles nativos nem aplique escurecimento automático.

Essa é uma escolha, não uma omissão: a direção depende de uma tinta quase preta sobre papel quase branco
com contraste alto, e uma inversão ingênua desmontaria a hierarquia. Um tema escuro, se existir um dia,
será desenhado — não derivado.

#### Scenario: Preferência de sistema por tema escuro

- **WHEN** o visitante tem preferência de sistema por tema escuro
- **THEN** o site permanece no tema claro declarado
- **AND** nenhum controle nativo é renderizado com cores invertidas

### Requirement: Todo par de texto e fundo atinge contraste AA

Cada combinação de token de texto sobre token de fundo usada no site MUST atingir no mínimo 4,5:1 para
texto corrido e 3:1 para texto grande, e isso SHALL ser verificado sobre os tokens, não sobre capturas
de tela.

#### Scenario: Par de tokens abaixo do mínimo

- **WHEN** a suíte de testes calcula o contraste de cada par declarado como combinação válida
- **THEN** nenhum par de texto corrido fica abaixo de 4,5:1
- **AND** a falha nomeia o par e a razão medida
