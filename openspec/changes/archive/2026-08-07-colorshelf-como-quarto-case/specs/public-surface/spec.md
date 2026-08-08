## MODIFIED Requirements

### Requirement: Cada case tem página e endereço próprios

Todo case SHALL ter uma página em `/trabalho/<identificador>`, com endereço estável ao longo do tempo.
Um identificador desconhecido MUST resultar em resposta 404.

Quando o case declara evidência, a página MUST apresentá-la. A evidência MUST acompanhar o texto na
ordem de leitura, e MUST NOT ser agrupada depois da lista de tecnologias ou dos links — a imagem existe
para sustentar uma afirmação, e chega tarde demais depois de o argumento ter terminado.

O uso real é direto: quando um cliente pede um exemplo de trabalho, o link enviado precisa abrir aquele
case, sem instrução de navegação.

#### Scenario: Case existente

- **WHEN** `/trabalho/project-rs` é requisitado
- **THEN** a página do case é renderizada com problema, restrição, entrega e resultado

#### Scenario: Case inexistente

- **WHEN** um identificador de case desconhecido é requisitado
- **THEN** a resposta é 404

#### Scenario: Cases publicados

- **WHEN** as rotas de case são enumeradas
- **THEN** existem exatamente quatro: `project-rs`, `smarters`, `lilele` e `colorshelf`

#### Scenario: Evidência presente na página do case

- **WHEN** a página de um case que declara evidência é renderizada
- **THEN** cada evidência declarada está presente com sua imagem e sua legenda

#### Scenario: Posição da evidência na ordem de leitura

- **WHEN** a página de um case com evidência é renderizada em 360px
- **THEN** ao menos uma evidência aparece antes da seção de tecnologias

### Requirement: A lente inicial carrega a credibilidade de carreira

A rota `/` MUST apresentar, sem exigir troca de lente, o nível profissional corrente, o empregador
atual e a evidência de trajetória — as empresas e marcas relevantes. Ela MUST nomear também o produto
próprio em produção, e esse nome SHALL vir do mesmo registro que a lista de cases consome.

Um recrutador que chega em `/` vê primeiro trabalho freelance. Se a página não disser que existe uma
carreira de onze anos atrás daquilo, ele sai antes de descobrir a outra lente.

O autor tem três esferas — emprego, trabalho por encomenda e produto próprio — e as duas lentes
cobriam duas. A terceira não pede rota: ela não tem leitor que chegue por aqui, e uma superfície
dedicada duplicaria um site que já existe e já se mantém. O que ela pede é ser dita uma vez, no
parágrafo onde o visitante decide quem é a pessoa antes de olhar qualquer case.

#### Scenario: Leitura da rota inicial sem interação

- **WHEN** `/` é renderizada e nenhuma interação acontece
- **THEN** o nível profissional corrente e o empregador atual estão presentes no conteúdo
- **AND** ao menos uma referência de trajetória anterior está presente
- **AND** o produto próprio é nomeado

#### Scenario: Nome do produto próprio derivado do case

- **WHEN** a suíte de testes é executada
- **THEN** o nome esperado na credibilidade é obtido do case correspondente, e não escrito no teste
- **AND** uma divergência entre os dois faz a suíte falhar
