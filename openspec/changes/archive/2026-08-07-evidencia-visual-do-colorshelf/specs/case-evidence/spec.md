## ADDED Requirements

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
