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

O que separa um case que fecha contrato de uma lista de tecnologias é exatamente problema, restrição e
resultado. Deixar esses campos opcionais faria com que o primeiro case escrito com pressa definisse o
padrão de todos os outros.

#### Scenario: Case sem restrição ou sem problema

- **WHEN** um case é declarado sem o campo de problema ou sem o campo de restrição
- **THEN** o build falha

#### Scenario: Resultado ainda indisponível

- **WHEN** um case declara resultado como ausente
- **THEN** a superfície pública omite a seção de resultado
- **AND** não exibe texto de espaço reservado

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

### Requirement: O conteúdo tem forma localizável com um idioma preenchido

Todo campo de texto voltado ao visitante MUST ser declarado em uma estrutura indexada por idioma. Neste
lote apenas o português SHALL estar preenchido, e a ausência do inglês MUST NOT quebrar o build.

Acrescentar o segundo idioma depois deve ser preencher valores, nunca mudar a forma do dado nem
reescrever componentes.

#### Scenario: Idioma ausente

- **WHEN** um campo de texto tem português preenchido e inglês ausente
- **THEN** o build é bem-sucedido
- **AND** a superfície em português renderiza normalmente

#### Scenario: Português ausente

- **WHEN** um campo de texto voltado ao visitante não tem português preenchido
- **THEN** o build falha

### Requirement: Uma informação é escrita uma vez

Cada fato — nome de empresa, período, título de case, endereço de contato — MUST ter uma única origem
no conteúdo e SHALL ser consumido por todas as superfícies que precisam dele.

#### Scenario: Mesmo fato em duas superfícies

- **WHEN** o mesmo cargo aparece na lente `Carreira` e em um case
- **THEN** ambos leem o mesmo registro de origem
