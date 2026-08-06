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

#### Scenario: Cases publicados neste lote

- **WHEN** as rotas de case são enumeradas
- **THEN** existem exatamente três: `project-rs`, `smarters` e `lilele`

#### Scenario: Evidência presente na página do case

- **WHEN** a página de um case que declara evidência é renderizada
- **THEN** cada evidência declarada está presente com sua imagem e sua legenda

#### Scenario: Posição da evidência na ordem de leitura

- **WHEN** a página de um case com evidência é renderizada em 360px
- **THEN** ao menos uma evidência aparece antes da seção de tecnologias

## ADDED Requirements

### Requirement: A página de case oferece saída no próprio rodapé

Toda página de case MUST oferecer, ao fim do conteúdo, retorno à lista de projetos e acesso ao case
anterior e ao próximo, quando existirem. A ordem SHALL ser a mesma ordem derivada que a lente `Trabalho`
apresenta, e cada destino MUST ser identificado pelo título do case, não por rótulo genérico.

O primeiro e o último case da ordem MUST omitir o vizinho inexistente, sem controle desabilitado nem
espaço reservado.

Com evidência, a página de case fica várias telas mais longa, e o único link de saída existente fica no
topo. Quem terminou de ler é justamente quem está mais propenso a ler o segundo case, e hoje precisa
rolar a página inteira de volta para conseguir.

#### Scenario: Case no meio da ordem

- **WHEN** a página de um case com vizinho anterior e próximo é renderizada
- **THEN** o rodapé do conteúdo apresenta ambos os vizinhos
- **AND** cada um exibe o título do case de destino
- **AND** o retorno à lista de projetos está presente

#### Scenario: Primeiro case da ordem

- **WHEN** a página do primeiro case da ordem é renderizada
- **THEN** nenhum controle de case anterior é apresentado
- **AND** nenhum espaço reservado aparece no lugar

#### Scenario: Alcance por teclado

- **WHEN** o visitante percorre a página de um case por tabulação
- **THEN** os controles de saída do rodapé recebem foco na ordem em que aparecem na leitura
