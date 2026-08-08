# content-model

## Purpose

Manter cargos e cases como dado tipado e validado, servindo de fonte única para todas as superfícies do
site, com a forma já preparada para um segundo idioma que ainda não será escrito.

## Requirements

### Requirement: Cargos e cases vivem como dado validado, não como marcação

Toda posição profissional e todo case SHALL existir como dado tipado, validado por esquema em tempo de
build. Nenhum texto de cargo, empresa, período ou case MUST estar escrito diretamente em componente ou
página.

#### Scenario: Dado que não satisfaz o esquema

- **WHEN** um registro de cargo ou de case não satisfaz o esquema declarado
- **AND** o build é executado
- **THEN** o build falha
- **AND** a mensagem nomeia o registro e o campo inválido

#### Scenario: Texto de conteúdo em componente

- **WHEN** a suíte de testes é executada
- **THEN** nenhum componente contém nome de empresa, cargo ou título de case escrito literalmente

### Requirement: Cada case declara os campos que o formato exige

Um case MUST declarar: identificador estável, cliente ou contexto, período, se foi executado sozinho,
o problema, a restrição que moldou a solução, o que foi entregue, o resultado, a prova que ele oferece,
e a lista de tecnologias. Campos de resultado ainda desconhecidos MUST ser declarados como ausentes de
forma explícita, e não preenchidos com texto vago.

Um case MAY declarar evidência visual, com no máximo dois registros. A ausência de evidência SHALL ser
o padrão do esquema, e MUST NOT exigir declaração adicional nem produzir falha de build.

O que separa um case que fecha contrato de uma lista de tecnologias é exatamente problema, restrição e
resultado. Deixar esses campos opcionais faria com que o primeiro case escrito com pressa definisse o
padrão de todos os outros. A evidência segue a lógica inversa: ela é apoio, e um case precisa continuar
válido sem ela — caso contrário o esquema pressiona a inventar imagem onde não há.

#### Scenario: Case sem restrição ou sem problema

- **WHEN** um case é declarado sem o campo de problema ou sem o campo de restrição
- **THEN** o build falha

#### Scenario: Resultado ainda indisponível

- **WHEN** um case declara resultado como ausente
- **THEN** a superfície pública omite a seção de resultado
- **AND** não exibe texto de espaço reservado

#### Scenario: Case sem evidência declarada

- **WHEN** um case é declarado sem o campo de evidência
- **THEN** o build é bem-sucedido
- **AND** o case é tratado como tendo zero evidências

#### Scenario: Evidência acima do teto

- **WHEN** um case declara mais de duas evidências
- **THEN** o build falha

### Requirement: Um case que não é encomenda declara isso onde declararia o cliente

O campo que identifica a origem do trabalho MUST ser preenchido em todo case. Quando o case não foi
encomendado por terceiro — produto do próprio autor, iniciativa própria — ele MUST declarar essa
natureza nesse campo, e MUST NOT ser deixado vago nem preenchido com um nome que se leia como cliente.

O formato de case é um formato de encomenda: problema, restrição, entrega, resultado. Ele carrega um
cliente implícito e um momento de handoff. Um produto próprio atravessa esse formato sem que nada no
esquema reclame — e o visitante, lendo a mesma moldura dos cases vizinhos, conclui que alguém pagou por
aquilo. A afirmação falsa não chega a ser escrita: ela nasce da vizinhança, e por isso precisa ser
desfeita no único campo onde o visitante procura por quem encomendou.

#### Scenario: Case de produto próprio

- **WHEN** a página de um case que não foi encomendado por terceiro é renderizada
- **THEN** o conteúdo declara que o trabalho é de iniciativa do próprio autor
- **AND** essa declaração ocupa a mesma posição que o cliente ocupa nos demais cases

#### Scenario: Origem do trabalho ausente

- **WHEN** um case é declarado sem o campo de origem do trabalho
- **AND** o build é executado
- **THEN** o build falha

### Requirement: Períodos são declarados por datas e a vigência é derivada

Todo período MUST ser declarado por data de início e data de fim opcional. A condição "em andamento"
SHALL ser derivada da ausência da data de fim, e MUST NOT ser escrita como texto no conteúdo.

Um "hoje" escrito à mão envelhece sem avisar: ele continua correto na tela por meses depois de deixar
de ser verdade.

#### Scenario: Período aberto

- **WHEN** um cargo ou case não declara data de fim
- **THEN** a superfície pública o apresenta como em andamento

#### Scenario: Ordenação

- **WHEN** cargos e cases são listados
- **THEN** a ordem é derivada das datas declaradas
- **AND** não da ordem de escrita no arquivo

### Requirement: Texto de resultado não contém fato que envelhece sem aviso

O texto de um resultado conhecido MUST NOT conter contagem que só permanece verdadeira até a próxima
alteração do trabalho descrito — número de versões publicadas, de usuários, de entradas de changelog.
Grandezas encerradas MAY ser declaradas, e a vigência SHALL continuar sendo derivada das datas.

Este conteúdo já recusa um "hoje" escrito à mão porque ele continua correto na tela meses depois de
deixar de ser verdade. Uma contagem de um trabalho em andamento é pior: ela apodrece para baixo. Seis
releases descrevem um produto ativo no mês em que a frase foi escrita e um produto abandonado um ano
depois — sem que nada no build, no teste ou na tela indique que a frase mudou de significado.

#### Scenario: Resultado de trabalho encerrado

- **WHEN** um case encerrado declara um total apurado ao fim do trabalho
- **THEN** o build é bem-sucedido

#### Scenario: Resultado de trabalho em andamento

- **WHEN** um case em andamento declara resultado conhecido
- **THEN** o texto afirma o que continua sendo verdade enquanto o trabalho existir
- **AND** não depende de contagem que precise ser revisada a cada entrega

### Requirement: O conteúdo tem forma localizável com um idioma preenchido

Todo campo de texto voltado ao visitante MUST ser declarado em uma estrutura indexada por idioma. Neste
lote apenas o português SHALL estar preenchido, e a ausência do inglês MUST NOT quebrar o build.

Legenda e texto alternativo de evidência são texto voltado ao visitante e MUST seguir a mesma forma.
O caminho do arquivo de imagem MUST NOT ser localizável: a imagem é a mesma nos dois idiomas.

Acrescentar o segundo idioma depois deve ser preencher valores, nunca mudar a forma do dado nem
reescrever componentes.

#### Scenario: Idioma ausente

- **WHEN** um campo de texto tem português preenchido e inglês ausente
- **THEN** o build é bem-sucedido
- **AND** a superfície em português renderiza normalmente

#### Scenario: Português ausente

- **WHEN** um campo de texto voltado ao visitante não tem português preenchido
- **THEN** o build falha

#### Scenario: Legenda sem português

- **WHEN** uma evidência declara legenda sem o português preenchido
- **THEN** o build falha

### Requirement: Uma informação é escrita uma vez

Cada fato — nome de empresa, período, título de case, endereço de contato — MUST ter uma única origem
no conteúdo e SHALL ser consumido por todas as superfícies que precisam dele.

Isso alcança também os textos que acompanham a evidência: legenda e texto alternativo MUST viver no
conteúdo, e MUST NOT ser escritos em componente ou página.

#### Scenario: Mesmo fato em duas superfícies

- **WHEN** o mesmo cargo aparece na lente `Carreira` e em um case
- **THEN** ambos leem o mesmo registro de origem

#### Scenario: Texto de evidência em componente

- **WHEN** a suíte de testes é executada
- **THEN** nenhum componente contém legenda ou texto alternativo de evidência escrito literalmente

### Requirement: Toda evidência referenciada aponta para arquivo que existe

Todo arquivo referenciado por uma evidência MUST existir entre os ativos servidos, em todas as faixas de
largura que o site declara, e isso SHALL ser verificado automaticamente.

Um caminho digitado errado não quebra o build, não aparece em log e não muda nada na máquina de quem
escreveu — ele apenas serve uma imagem quebrada a quem visita, exatamente no lugar onde o case afirma
que a coisa foi bem-feita.

#### Scenario: Referência sem arquivo correspondente

- **WHEN** uma evidência referencia arquivo que não existe entre os ativos servidos
- **AND** a suíte de testes é executada
- **THEN** o teste falha
- **AND** a mensagem nomeia o case, a evidência e o caminho esperado

#### Scenario: Faixa de largura sem derivado

- **WHEN** uma evidência tem derivado para uma faixa de largura e não para outra
- **AND** a suíte de testes é executada
- **THEN** o teste falha
