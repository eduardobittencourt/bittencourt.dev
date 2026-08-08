# public-surface

## Purpose

Definir as rotas públicas do site — as duas lentes e as páginas de case — e o que cada uma precisa
oferecer para ser encontrada, compartilhada por link e lida corretamente por quem chega direto nela.

## Requirements

### Requirement: Cada lente é uma rota, não um estado de componente

As lentes SHALL ser rotas distintas: `/` apresenta `Trabalho` e `/carreira` apresenta `Carreira`.
Alternar de lente MUST alterar a URL, MUST ser reversível pelo botão de voltar do navegador, e cada
lente MUST poder ser aberta diretamente por link.

Estado de componente tornaria impossível mandar para um recrutador um link que já abre na trajetória,
quebraria o botão voltar e deixaria metade do conteúdo fora dos índices de busca.

#### Scenario: Entrada direta na carreira

- **WHEN** o visitante abre `/carreira` diretamente
- **THEN** a lente `Carreira` é a lente corrente
- **AND** a moldura é renderizada normalmente

#### Scenario: Voltar após trocar de lente

- **WHEN** o visitante troca de lente e aciona o botão voltar
- **THEN** a lente anterior volta a ser a corrente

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

### Requirement: O case em destaque mostra o resultado na primeira tela

A rota `/` MUST destacar um case e, quando esse case declara resultado
conhecido, MUST apresentá-lo sem exigir navegação. Quando o resultado é
declarado ausente, a superfície MUST omiti-lo, sem texto de espaço reservado.

O resultado é o fato que decide se vale a conversa — um número de arrecadação
convence mais rápido que qualquer descrição de mecanismo. Escondê-lo atrás de um
clique gasta a única tela em que o visitante ainda não decidiu se fica.

#### Scenario: Destaque com resultado conhecido

- **WHEN** `/` é renderizada e nenhuma interação acontece
- **THEN** o resultado do case em destaque está presente no conteúdo

#### Scenario: Destaque com resultado ausente

- **WHEN** o case em destaque declara resultado ausente
- **THEN** nenhuma seção de resultado é apresentada para ele em `/`
- **AND** nenhum texto de espaço reservado aparece no lugar

### Requirement: Cada rota descreve a si mesma

Toda rota pública MUST declarar título e descrição próprios, e MUST oferecer imagem de compartilhamento
própria. O site SHALL publicar dados estruturados de pessoa contendo nome, cargo, empregador,
localidade e perfis externos.

#### Scenario: Título por rota

- **WHEN** cada rota pública é renderizada
- **THEN** seu título é distinto do das demais
- **AND** sua descrição é distinta do das demais

#### Scenario: Compartilhamento de um case

- **WHEN** a URL de um case é compartilhada
- **THEN** os metadados apresentados trazem o título daquele case

### Requirement: Somente o domínio de produção é indexável

O site MUST derivar sua URL absoluta de configuração explícita, sem valor padrão. Quando essa URL não
for o domínio de produção, o site MUST instruir os robôs a não indexarem.

Prévia de deploy indexada concorre com o site real por conteúdo duplicado, e o sintoma só aparece no
resultado de busca, semanas depois.

#### Scenario: Ambiente de prévia

- **WHEN** a URL configurada não é o domínio de produção
- **THEN** a indexação é bloqueada para todos os robôs

#### Scenario: Configuração ausente

- **WHEN** a URL absoluta do site não está configurada
- **THEN** o build falha

### Requirement: As rotas em português não mudam quando o inglês entrar

A estrutura de rotas SHALL acomodar um segundo idioma sob prefixo próprio, sem alterar nem redirecionar
os endereços em português já publicados.

#### Scenario: Endereços preservados

- **WHEN** o suporte a inglês for acrescentado em um lote futuro
- **THEN** `/`, `/carreira` e `/trabalho/<identificador>` continuam servindo o português nos mesmos
  endereços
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
