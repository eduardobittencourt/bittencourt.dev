# motion-system

## Purpose

Definir o movimento do site como um sistema — uma curva, poucas durações e um gesto por tipo de
transição — em vez de efeitos avulsos por seção, e garantir que nada do conteúdo dependa dele para
existir.

## Requirements

### Requirement: O movimento tem vocabulário único e declarado

O projeto SHALL declarar uma única curva de aceleração e um conjunto fechado de durações — no máximo
três degraus — como tokens. Toda animação e transição MUST usar esses valores. Curva ou duração avulsa
em componente MUST NOT existir.

"Animações amarradas" não é um efeito, é a ausência de exceções: quando cada seção inventa sua própria
curva, o conjunto lê como um site montado por várias pessoas.

#### Scenario: Duração ou curva avulsa

- **WHEN** um componente declara duração ou função de aceleração fora dos tokens
- **AND** a suíte de testes é executada
- **THEN** o teste falha
- **AND** a mensagem nomeia o arquivo e o valor

### Requirement: A troca de lente é um gesto só

A transição entre `Trabalho` e `Carreira` MUST ser um único gesto contínuo, com a moldura imóvel e
apenas o conteúdo trocando. A transição MUST NOT reposicionar, redimensionar ou repintar a barra de
identidade, o seletor de lentes ou o rodapé.

#### Scenario: Moldura imóvel durante a troca

- **WHEN** o visitante troca de lente
- **THEN** os elementos da moldura não são animados
- **AND** somente a região de conteúdo participa da transição

### Requirement: A entrada em um case preserva a continuidade

Ao navegar de uma lente para a página de um case, o case SHALL entrar como continuação da lista de onde
veio, e não como carregamento de página nova. A moldura MUST permanecer estável durante a transição.

#### Scenario: Da lista para o case

- **WHEN** o visitante aciona um case a partir da lente `Trabalho`
- **THEN** a moldura permanece estável
- **AND** a região de conteúdo transiciona para o case

### Requirement: O conteúdo existe sem o movimento

Todo conteúdo MUST estar legível e alcançável quando nenhuma animação é executada — seja por preferência
do visitante, por navegador sem suporte às APIs de transição, ou por falha de script. Nenhum elemento
MUST depender do fim de uma animação para se tornar visível.

Revelação ao rolar implementada como "começa invisível e aparece" transforma qualquer falha de
animação em página em branco.

#### Scenario: Navegador sem suporte a transições de rota

- **WHEN** a navegação ocorre em navegador que não suporta as APIs de transição usadas
- **THEN** a troca acontece sem animação
- **AND** todo o conteúdo é renderizado

#### Scenario: Estado inicial visível

- **WHEN** as animações do documento são suprimidas
- **THEN** nenhum elemento de conteúdo permanece com opacidade zero ou fora da área visível

### Requirement: A preferência por movimento reduzido desliga a animação sem remover conteúdo

Sob `prefers-reduced-motion: reduce`, toda animação decorativa, deslocamento e transição de rota MUST
ser suprimida. A troca de lente e a entrada em case MUST continuar funcionando de forma instantânea, e
nenhum conteúdo MUST deixar de ser exibido.

#### Scenario: Preferência por movimento reduzido

- **WHEN** o visitante declara preferência por movimento reduzido
- **AND** troca de lente
- **THEN** o conteúdo da nova lente é exibido sem animação
- **AND** nenhuma informação é omitida em relação ao comportamento padrão

### Requirement: O movimento não depende de biblioteca de animação

O site MUST NOT incluir biblioteca de animação em tempo de execução. O movimento SHALL ser obtido por
CSS e pelas APIs de transição da plataforma.

O conjunto de gestos aqui é pequeno e a plataforma já os cobre; a biblioteca custaria bytes em rede
móvel para produzir o mesmo resultado.

#### Scenario: Dependência de animação declarada

- **WHEN** as dependências de execução do projeto são inspecionadas
- **THEN** nenhuma biblioteca de animação está presente
