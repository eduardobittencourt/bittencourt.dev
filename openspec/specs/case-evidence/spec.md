# case-evidence

## Purpose

Definir o que conta como evidência visual de um case — imagem amarrada à prova que o case já declara,
com legenda que completa o argumento, recorte próprio por faixa de largura e teto de bytes — para que a
única exceção ao site quase sem imagem não degrade nem a direção visual nem o custo em rede móvel.

## Requirements

### Requirement: A evidência é subordinada à prova que o case declara

Toda evidência MUST declarar uma legenda voltada ao visitante, e essa legenda SHALL sustentar a prova
que o case já declara. Uma evidência sem legenda MUST NOT existir. A legenda MUST ser distinta do texto
alternativo: o texto alternativo descreve a imagem para quem não a vê, a legenda faz o argumento.

Nem toda prova fotografa. `Velocidade sob pressão` é propriedade temporal: a imagem mostra que a coisa
existiu e era inteira, e é a legenda que informa em quanto tempo. Sem a obrigatoriedade da legenda, a
imagem vira decoração e o case perde o único elo entre o que se vê e o que se afirma.

#### Scenario: Evidência sem legenda

- **WHEN** uma evidência é declarada sem legenda
- **AND** o build é executado
- **THEN** o build falha

#### Scenario: Legenda apresentada junto da imagem

- **WHEN** uma página de case com evidência é renderizada
- **THEN** a legenda de cada evidência está presente no conteúdo
- **AND** está associada programaticamente à sua imagem

#### Scenario: Texto alternativo presente e próprio

- **WHEN** uma página de case com evidência é renderizada
- **THEN** cada imagem de evidência tem texto alternativo
- **AND** esse texto não é idêntico à legenda da mesma evidência

### Requirement: Um case declara no máximo duas evidências, e nenhuma é estado válido

Um case MUST declarar entre zero e duas evidências. Zero SHALL ser um estado legítimo e explícito, e a
superfície pública MUST omitir a região de evidência por completo — sem espaço reservado, sem moldura
vazia, sem texto de substituição.

O teto de duas é decisão editorial transformada em impossibilidade de escrever: com três, a página de
case vira galeria e o texto — que é o que fecha contrato — passa a disputar atenção com o próprio
material de apoio.

A medida de leitura MUST ser a mesma com e sem evidência. Deixar o texto se espalhar pela largura
liberada faria a página de um case sem imagem compor diferente das outras — período, execução e prova
afastados uns dos outros, filete atravessando a tela inteira — e a diferença leria como descuido, não
como ausência declarada.

#### Scenario: Terceira evidência declarada

- **WHEN** um case declara três ou mais evidências
- **AND** o build é executado
- **THEN** o build falha

#### Scenario: Case sem evidência

- **WHEN** um case sem evidência é renderizado
- **THEN** nenhuma região de evidência é apresentada
- **AND** nenhum texto ou moldura de espaço reservado aparece no lugar
- **AND** o texto ocupa a mesma medida de leitura de um case que declara evidência

### Requirement: Evidências de um mesmo case formam uma sequência legível na ordem em que aparecem

Quando um case declara duas evidências, elas MUST ser ordenadas de modo que a segunda continue o que a
primeira estabeleceu, e o conjunto SHALL sustentar a prova declarada pelo case. Duas imagens que
afirmam a mesma coisa MUST NOT ocupar as duas vagas.

O teto de duas já impede a galeria, mas não impede o desperdício: duas telas bonitas do mesmo momento do
produto gastam a única chance de mostrar amplitude. Onde a prova do case é escopo, a segunda imagem
precisa alcançar uma parte do produto que a primeira não alcança — caso contrário o case afirma
"inteiro" e ilustra "um pedaço, duas vezes".

#### Scenario: Duas evidências no mesmo case

- **WHEN** um case declara duas evidências
- **THEN** cada uma retrata uma etapa distinta do trabalho
- **AND** a leitura na ordem declarada acompanha o uso real do que foi entregue

#### Scenario: Prova que não fotografa

- **WHEN** a prova do case afirma algo que a imagem não consegue mostrar
- **THEN** a legenda declara esse aspecto em texto
- **AND** a imagem não é apresentada como se o demonstrasse sozinha

### Requirement: Cada evidência tem recorte próprio por faixa de largura

Cada evidência MUST oferecer recortes distintos por faixa de largura, e cada recorte SHALL corresponder
a uma região diferente do original — não ao mesmo enquadramento em outro tamanho. O recorte servido às
larguras menores MUST enquadrar região menor em escala maior.

Um print de site desktop reduzido à largura de um celular não é uma imagem pequena, é uma imagem
ilegível: o texto dentro dela desaparece antes de a imagem ficar pequena. Redimensionar preserva o
enquadramento e destrói a informação; recortar preserva a informação e descarta o enquadramento — que é
o que não estava sendo lido de qualquer forma.

#### Scenario: Recortes distintos por faixa

- **WHEN** os derivados de uma evidência são inspecionados
- **THEN** o recorte de largura menor não é o recorte de largura maior redimensionado

#### Scenario: Somente o recorte da faixa corrente é transferido

- **WHEN** uma página de case é carregada em viewport de 360px
- **THEN** nenhuma requisição é feita para os recortes das faixas maiores

### Requirement: Os derivados são gerados a partir de original versionado

Toda evidência MUST ter seu original versionado no repositório, e os arquivos servidos SHALL ser
derivados dele por processo repetível. A captura MUST NOT ser executada durante o build, e o processo de
derivação MUST NOT depender de serviço externo, sessão autenticada ou servidor local.

As fontes destas capturas são frágeis por natureza: um projeto arquivado que só existe enquanto alguém o
mantém rodando, um site de cliente que muda sem aviso, um painel administrativo atrás de autenticação.
Amarrar o build a qualquer uma delas significa um build que quebra sozinho, e uma evidência que não pode
mais ser regerada.

#### Scenario: Derivação sem rede

- **WHEN** o processo de derivação é executado sem acesso à rede
- **THEN** todos os derivados são produzidos a partir dos originais versionados

#### Scenario: Original ausente

- **WHEN** uma evidência é declarada e seu original não está versionado
- **THEN** o processo de derivação falha
- **AND** a mensagem nomeia a evidência e o arquivo esperado

### Requirement: Cada derivado respeita um teto de bytes

Todo arquivo de evidência servido ao visitante MUST ficar abaixo de um teto de tamanho declarado, e isso
SHALL ser verificado automaticamente. As páginas de case MUST ser a única superfície que entrega bytes
de evidência: a rota inicial MUST NOT requisitar imagem de case.

Este site já recusa entregar o retrato de destaque ao mobile. Uma exceção que entra sem teto anula a
regra que a antecede — e o sintoma nunca aparece na máquina de quem desenvolve.

#### Scenario: Derivado acima do teto

- **WHEN** um derivado de evidência excede o teto declarado
- **AND** a suíte de testes é executada
- **THEN** o teste falha
- **AND** a mensagem nomeia o arquivo e o tamanho medido

#### Scenario: A rota inicial permanece sem imagem de case

- **WHEN** a rota `/` é carregada em qualquer largura
- **THEN** nenhuma requisição é feita para arquivo de evidência de case

### Requirement: A evidência nunca é o elemento mais alto da página

A evidência MUST ser apresentada embutida na área de conteúdo, separada do papel por traço da paleta
declarada, e MUST NOT sangrar até a borda da página nem exceder a largura da coluna que a contém. Suas
dimensões MUST estar declaradas de modo que a chegada da imagem não desloque o texto já renderizado.

A identidade deste site é monocromática e vive de cinco tokens. Um print de marca de cliente — roxo
saturado, fotografia escura, gradiente — é, por construção, o objeto mais alto da tela, e nenhuma guarda
de cor literal o detecta, porque ele é raster. O que impede o sequestro é o enquadramento: a imagem lê
como espécime montado na página, não como capa.

#### Scenario: Largura da evidência

- **WHEN** uma página de case com evidência é renderizada em qualquer largura entre 320px e 2560px
- **THEN** nenhuma imagem de evidência excede a largura da coluna que a contém
- **AND** o documento não rola horizontalmente

#### Scenario: Chegada da imagem

- **WHEN** as imagens de evidência terminam de carregar
- **THEN** o texto já renderizado não muda de posição

### Requirement: A evidência mostra o que existiu, e não expõe terceiro

Uma evidência MUST retratar artefato que existiu de fato, capturado do trabalho entregue. Composição
fabricada, moldura de dispositivo simulada, conteúdo inventado ou estado de interface encenado MUST NOT
ser apresentado como evidência.

Uma evidência MUST NOT expor pessoa identificável que não seja parte do trabalho, nem dado de contato
pessoal de terceiro — nome com foto, endereço de e-mail, chave de transferência ou telefone.

O formato inteiro depende de o visitante acreditar no que lê. Um resultado ausente já é declarado em vez
de preenchido com texto vago; a imagem responde ao mesmo padrão, ou o primeiro render inventado
contamina a autoridade de tudo que está escrito ao redor. E material de campanha real frequentemente
carrega gente que consentiu em aparecer naquele contexto, naquela data, para aquele fim — nunca em um
portfólio, anos depois.

#### Scenario: Case sem material capturável

- **WHEN** um case não tem artefato que possa ser capturado
- **THEN** ele é declarado sem evidência
- **AND** nenhuma composição de substituição é produzida

#### Scenario: Região com dado pessoal de terceiro

- **WHEN** a região capturável contém pessoa identificável de terceiro ou dado de contato pessoal
- **THEN** essa região não é usada como evidência

### Requirement: A evidência não apresenta conteúdo de semente como uso real

Uma evidência MUST retratar o produto com conteúdo que um usuário real produziria. Registro de semente,
dado de carga de teste, nome gerado por automação e estado montado apenas para medir desempenho MUST
NOT aparecer em região usada como evidência.

Um estado montado por automação a partir de gesto que o produto oferece — marcar um item, preencher um
campo — MAY ser usado, desde que o conteúdo exibido seja o conteúdo real do produto e não um
preenchimento inventado para a captura.

A regra anterior já proíbe conteúdo inventado, e ainda assim esta tela passa: ninguém a fabricou, ela é
o produto lendo o próprio banco. O que ela mostra é o resíduo de quem estava trabalhando nele —
"Performance palette 36", "Performance author 4" — e isso não descreve o produto, descreve a bancada.
Um visitante que reconhece o padrão conclui que o produto está vazio; um que não reconhece conclui que
os usuários se chamam assim.

#### Scenario: Região tomada por dado de carga de teste

- **WHEN** a região capturável exibe registros gerados por automação de teste ou medição
- **THEN** essa região não é usada como evidência

#### Scenario: Estado real produzido por gesto do produto

- **WHEN** o estado da captura vem de um gesto que o produto oferece ao usuário
- **AND** o conteúdo exibido é o do próprio produto
- **THEN** a região pode ser usada como evidência
