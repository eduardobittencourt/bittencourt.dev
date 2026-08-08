## ADDED Requirements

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
