---
title: "Multi-Entity Tile para Home Assistant"
summary: "Card Lovelace sem dependências em runtime que estende o hui-tile-card nativo para combinar entidades independentes de ícone, título, estados e controles, com observadores de condição deduplicados, cores de estado no local e editor visual nativo."
publishedAt: 2026-12-27
updatedAt: 2026-12-27
status: "in-use"
disciplines:
  - home-assistant
  - typescript
  - homelab
repos:
  - label: "multi-entity-tile-ha"
    url: "https://github.com/eduardobittencourt/multi-entity-tile-ha"
    status: "public"
updates:
  - date: 2026-12-26
    note: "Publicada a versão 0.3.0 com cores por estado e regras ordenadas color_rules, visibilidade e filtros hide_unknown/hide_unavailable por estado, colunas configuráveis de controles (features_columns de 1 a 4), importação de YAML do Tile nativo, duplicação de linhas, pré-visualização ao vivo de condições, avisos de entidades ausentes, migração para TypeScript estrito e benchmarks com 100 cards no Home Assistant."
  - date: 2026-12-21
    note: "Publicada a versão 0.2.0 com painel de Interações usando seletores nativos ui_action, painel dedicado de Estados exibidos com atributos filtrados por entidade e reordenação por arraste/teclado, delegação para hass.localize e rastreamento de sun.sun e zone."
  - date: 2026-12-21
    note: "Publicada a versão 0.1.2 mantendo controles visíveis vinculados às entidades corretas após mudanças de visibilidade, preservando botões legados desabilitados enquanto uma ação roda e adicionando captura anotada e galeria com seis exemplos em YAML."
  - date: 2026-11-29
    note: "Publicada a versão 0.1.1 alinhando o editor visual ao editor nativo do Tile, permitindo grupos de controles abaixo do cabeçalho após um recurso inline e preservando condições salvas caso o editor nativo de visibilidade falhe ao carregar."
  - date: 2026-11-29
    note: "Publicada a versão inicial 0.1.0 do custom:multi-entity-tile com fontes independentes para ícone, título, estados e recursos nativos do Tile, visibilidade por controle, filtragem seletiva de hass e traduções em inglês e português do Brasil."
---

O card Tile nativo do Home Assistant amarra ícone, título, linha de estado, ação de toque e controles a uma única entidade. Na prática, equipamentos e cômodos raramente cabem em uma só entidade. Uma mesa com regulagem de altura expõe um `cover` para posição, uma `lock` para o teclado físico, um sensor de altura e três `button` para memórias. Uma lava e seca divide fase do ciclo, progresso, tempo restante, seletor de programa, chave e botão de iniciar entre meia dúzia de entidades. Espalhar tudo em vários cards Tile desperdiça espaço no painel, e recriar um clone visual do zero acaba se distanciando do espaçamento, dos ícones, dos temas e dos widgets nativos a cada atualização do frontend.

O [multi-entity-tile-ha](https://github.com/eduardobittencourt/multi-entity-tile-ha) (`v0.3.0`) resolve isso estendendo diretamente o elemento nativo `hui-tile-card` do Home Assistant. Ele permite ligar entidades separadas ao ícone (`icon_entity`), ao título (`title_entity`), ao alvo de detalhes (`more_info_entity`), aos estados exibidos (`states`) e a grupos de controles nativos (`controls`), com condições de visibilidade por item e cores condicionais de estado. Exige Home Assistant `2026.11.3` ou superior e instala por **Configurações > Marketplace** como um único arquivo JavaScript pronto, sem dependências em runtime.

![Anatomia de um Multi-Entity Tile no Home Assistant mostrando fontes separadas para ícone, título, linha de estados, controle inline e controles condicionais](./multi-entity-tile-anatomy.png)

## Arquitetura e os cinco custom elements

O card é compilado a partir de 19 módulos TypeScript estritos em `src/` para um único bundle IIFE versionado (`multi-entity-tile.js`) via `esbuild`. Os nomes dos custom elements ficam isolados em `src/tags.ts`, nenhum módulo importa o ponto de entrada em runtime e o Oxlint bloqueia `any` explícito, erros de corretude e ciclos de importação. O TypeScript roda com `strict`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly` e `verbatimModuleSyntax`.

![Arquitetura do Multi-Entity Tile mostrando filtragem seletiva de hass, observadores deduplicados no ConditionPool, subclasse de hui-tile-card e wrappers de controle por entidade](./architecture.svg)

Em execução, o bundle registra cinco custom elements dentro do frontend do Home Assistant:

| Elemento | Módulo | Papel |
| --- | --- | --- |
| `multi-entity-tile` | `src/multi-entity-tile.ts` | Elemento público do card. Valida YAML, filtra atualizações de `hass`, gerencia observadores de visibilidade e cor, informa o tamanho na grade e monta o renderizador interno. |
| `multi-entity-tile-renderer` | `src/runtime/tile-renderer.ts` | Subclasse do `hui-tile-card` nativo. Traduz as fontes multi-entidade para configuração de Tile, renderiza linhas de estado customizadas, atualiza cores no local e ajusta colunas de controles. |
| `multi-entity-tile-feature` | `src/runtime/feature.ts` | Wrapper montado dentro de `hui-card-features`. Delega recursos nativos ao `hui-card-feature` com contexto explícito `{ entity_id }` ou renderiza `ha-control-button` para controles legados. |
| `multi-entity-tile-visibility` | `src/visibility/observer.ts` | Observador oculto que reaproveita o mixin nativo de condições do `hui-card`, com avaliador próprio de fallback quando o mixin não está disponível. |
| `multi-entity-tile-editor` | `src/editor/editor.ts` | Editor visual registrado sob demanda na primeira chamada a `getConfigElement()`, reutilizando os editores nativos de formulário, ordenação, recursos e visibilidade do HA. |

O card executa integralmente na sessão autenticada do Lovelace, não faz requisições externas, valida configurações em runtime (`validateConfig`, `validateState`, `validateControl`) e grava textos do usuário via APIs do DOM (`textContent`, propriedades e atributos) sem interpolar `innerHTML`. Os templates estáticos em `src/editor/templates.ts` são construídos uma vez por sessão do navegador e clonados por cada instância do editor.

### Tamanho do bundle

`scripts/bundle.ts` empacota `src/multi-entity-tile.ts` com `esbuild` mirando `es2022` e gera source maps externos apenas para o mapeamento local de cobertura. O comando `npm run size` mede em memória as quatro combinações de minificação e tree shaking (os valores brutos incluem o cabeçalho gerado e excluem source maps):

| Minify | Tree shaking | Bytes brutos | Bytes gzip |
| --- | --- | ---: | ---: |
| `false` | `false` | 148.658 | 32.119 |
| `false` | `true` | 148.406 | 32.095 |
| `true` | `false` | 82.985 | 24.316 |
| `true` | `true` | 82.895 | 24.298 |

O `multi-entity-tile.js` distribuído ativa minificação e tree shaking (`82.895` bytes brutos, `24.298` bytes em gzip).

## Subclasse de `hui-tile-card` e controles em múltiplas colunas

Quando o primeiro card entra na página, `loadNativeTile()` chama `window.loadCardHelpers()` se `hui-tile-card` ainda não estiver registrado, cria um card Tile mínimo para disparar o carregamento da classe nativa e aguarda `customElements.whenDefined("hui-tile-card")`. Em seguida, `registerTileRenderer` registra `multi-entity-tile-renderer` herdando desse construtor nativo.

Com isso, o card herda visual, variáveis de tema, ícones e ações padrão do Tile nativo e só intervém nos pontos em que o Home Assistant pressupõe uma única entidade:

- `configure()` define o `entity` do Tile interno como `icon_entity` (com fallback para `entity`), mantendo ícone e cor padrão vinculados à entidade do ícone. `willUpdate()` resolve o título de `title_entity` via `hass.formatEntityName()` e `configureMoreInfo()` direciona ações `more-info` sem entidade explícita para `more_info_entity`.
- `configureStates()` deixa o Tile nativo desenhar a própria linha de estado quando todos os itens apontam para a entidade do ícone sem rótulo, cor, visibilidade ou filtro de valor. Nos demais casos, oculta a linha nativa e insere um único `<span>` gerenciado pelo adaptador no slot `secondary` de `ha-tile-info`, montando um `<state-display>` por estado visível separado por ` · `. Como o `<state-display>` do HA acessa `stateObj.entity_id` sem checar indefinidos e lança exceção quando uma entidade some, `#syncStateField()` remove o elemento sempre que `stateObj` fica ausente.
- Cada grupo de controles é encapsulado em `multi-entity-tile-feature` (`entityFeature()`), repassando `{ entity_id: control.entity }` ao `hui-card-feature` nativo para que sliders, seletores, chaves, travas e botões operem sobre qualquer entidade dentro do mesmo Tile. Controles legados (`button`, `toggle`, `action`, `more-info`) renderizam `ha-control-button` ocupando toda a largura da coluna, e um `WeakMap` (`pendingLegacyActions`) mantém um botão em execução desabilitado mesmo se uma mudança de visibilidade remontar o Tile no meio da chamada.
- No construtor do renderizador, envolver `_featureLayout` e `_featureRows` habilita colunas configuráveis (`features_columns` de `1` a `4`, ou automático: até 3 colunas abaixo de um controle inline e 1 coluna nos layouts `bottom` e `vertical`). Quando há menos controles visíveis do que `features_columns`, a grade encolhe para a quantidade visível para aproveitar a largura total. Como o CSS nativo do Home Assistant declara grades apenas até duas colunas, `updated()` aplica `gridTemplateColumns` com `repeat(N, minmax(0px, 1fr))` sempre que `features.columns > 2`.

Usar hooks internos traz um limite explícito: se uma versão futura do Home Assistant renomear ou remover `_featureLayout` ou `_featureRows`, as colunas customizadas recuam para o layout padrão do Tile até o adaptador ser atualizado.

![Seis cards Multi-Entity Tile capturados no Home Assistant cobrindo robô aspirador, lava e seca, impressora 3D, carro elétrico, inversor solar com bateria e purificador de ar](./multi-entity-tile-examples.png)

## Filtragem seletiva de `hass` e pool deduplicado de observadores

O Home Assistant entrega uma nova referência de `hass` a todos os cards sempre que qualquer entidade da instalação muda de estado. Repassar cada snapshot sem critério para o Tile interno e para vários observadores de condição pesa rápido em dashboards grandes.

`MultiEntityTile` filtra atualizações em duas camadas:

1. O card rastreia somente os IDs exibidos pelo Tile montado (`entity`, `icon_entity`, `title_entity`, `more_info_entity`, `states` visíveis e `controls` visíveis). Mudanças em entidades não relacionadas, ou usadas apenas por itens ocultos, não escrevem em `tile.hass`. Estados com `hide_unknown` ou `hide_unavailable` (que não estejam ocultos por `visibility`) ficam numa lista separada (`#valueFilterEntityIds`) e só são reavaliados quando a própria entidade muda.
2. `ConditionPool` (`src/visibility/pool.ts`) deduplica observadores `multi-entity-tile-visibility` por card usando `JSON.stringify([meta.entity, conditions])`. Regras de `visibility` de estados, `visibility` de controles e `color_rules` condicionais com o mesmo contexto de entidade e a mesma lista de condições compartilham um único observador.

`src/visibility/dependencies.ts` extrai as dependências exatas de cada grupo: ramos aninhados de `and`/`or`/`not`, entidade implícita do item, `entity_id`, `entity`, `zone`, `sun.sun` para condições `sun`, referências de entidade em `above` e `below` (ignorando decimais entre aspas como `"0.5"`) e comparações de entidade em `state`/`state_not`. Grupos com condições `location` acompanham `person.*` e as `zone.*` citadas diretamente, ou todas as `zone.*` quando há `active_zone` ou seletores por área, etiqueta, andar ou dispositivo. Todos os cards compartilham um cache `WeakMap<HomeAssistant["states"], { people, zones }>`, varrendo cada snapshot de `hass.states` uma única vez por atualização no painel inteiro. Mudanças de contexto compartilhado (`locale`, `language`, `localize`, `entities`, `devices`, `areas`, `floors`, `services`, `config`, `user`, `connected`, `themes`, `connection`) continuam chegando ao Tile e aos observadores.

`multi-entity-tile-visibility` herda o mixin condicional do protótipo de `hui-card` (`_conditionsVisible`, `setupConditionalListeners`) quando disponível, cobrindo todos os tipos nativos de condição do Home Assistant (`state`, `numeric_state`, `user`, `screen`, `time`, `location`, `template`, `sun`, `zone`, `device`, `and`, `or`, `not`). Na ausência desse mixin, usa um avaliador de três estados (`true`, `false`, `undefined`) para `state`, `numeric_state`, `user`, `screen` (com listeners `matchMedia`), `and`, `or` e `not`. Resultados indeterminados permanecem ocultos, e negar `undefined` continua retornando `undefined`.

A máscara de visibilidade coloca os controles na frente e os estados em seguida:

- Quando só o resultado de regras de cor muda, o card chama `tile.refreshColors(changed)` sem gravar `tile.hass` nem remontar nós do DOM.
- Quando apenas estados aparecem ou somem, o card chama `tile.setVisibleStates()` para atualizar o slot secundário no local mantendo o Tile e os controles montados.
- Quando controles visíveis mudam, o card remonta o Tile para impedir que widgets nativos reaproveitados por posição mantenham vínculos de entidades antigas, e dispara `card-updated` se o tamanho na grade mudar para que o layout Sections recalcule a altura.

## Cores de estado no local sem `card-mod` nem Jinja

Cada item em `states` aceita uma cor padrão `color` e uma lista ordenada `color_rules` (`src/state-colors.ts`). Uma regra combina uma cor com uma comparação de valor bruto (`eq`, `ne`, `contains`, `below`, `above`, `gte`, `lte`, `between: [min, max]`) ou com uma lista de `conditions` nativas do Home Assistant (os dois formatos não se misturam na mesma regra). As cores aceitam 28 nomes de tema e paleta do HA (resolvidos para variáveis CSS como `var(--success-color, #4caf50)`) ou códigos hexadecimais `#RGB`/`#RRGGBB`.

```yaml title="Cores de estado combinando condição nativa de recarga com faixas numéricas"
type: custom:multi-entity-tile
entity: sensor.car_battery
states:
  - entity: sensor.car_battery
    label: Bateria
    color: success
    color_rules:
      - conditions:
          - condition: state
            entity_id: binary_sensor.car_charging
            state: "on"
        color: blue
      - eq: unavailable
        color: grey
      - below: 20
        color: red
      - between: [20, 50]
        color: amber
```

Comparações de valor avaliam o estado bruto, o atributo selecionado ou timestamps normalizados (`last_changed`/`last-changed`, `last_updated`/`last-updated`) antes da localização e da formatação de unidade. A primeira regra atendida vence. Rótulos, separadores ` · ` e o ícone do Tile mantêm suas próprias cores, e `refreshColors()` aplica `style.color` direto no `<state-display>` renderizado, sem templates Jinja no servidor nem CSS injetado com `card-mod`.

## Editor visual, pré-visualização ao vivo e importação de Tile nativo

O editor visual (`src/editor/editor.ts`) reaproveita os próprios componentes do Home Assistant: `ha-form`, `ha-sortable`, `hui-card-features-editor` e um carregador sob demanda para `hui-card-visibility-editor` (`src/editor/visibility-loader.ts`). Rótulos padrão delegam para `hass.localize` em todos os idiomas suportados pelo HA, enquanto os textos específicos do card têm suporte a inglês (`en`) e português do Brasil (`pt-BR`).

O editor organiza a configuração em painéis separados de **Estados exibidos**, **Controles** e **Interações** (seletores `ui_action` para toque, toque longo e toque duplo no card e no ícone), com seleção de atributos filtrada pela entidade, reordenação por arraste e teclado, duplicação de linha em um clique e indicador **Regra ativa** no editor de cores. Ao trocar a entidade de um controle para outra que não suporta os recursos atuais, o `FormDraft` mantém publicado o último controle válido no card até você remover ou substituir os recursos incompatíveis.

Cada linha de estado ou controle também mantém um observador no `ConditionPool` do editor para exibir o selo **Oculto agora**, enquanto `src/editor/missing-entities.ts` confere as entidades referenciadas nos alvos do card, estados, controles, `visibility` e `color_rules` e exibe um banner de aviso e selos nas linhas afetadas sem impedir edição ou salvamento. Valores literais em `state` e `state_not` ficam de fora de propósito para evitar falsos avisos em strings comuns de estado.

O modo de edição exibe todos os estados e controles por padrão para facilitar o ajuste de itens ocultos. Ativar **Pré-visualizar condições ao vivo** (`src/runtime/preview-conditions.ts`) registra um clone da `CardConfig` em um mapa em memória durante a sessão atual; qualquer card em preview conectado cuja configuração coincida via `sameConfig()` passa a avaliar `visibility` e `hide_unknown`/`hide_unavailable` em tempo real mantendo o conteúdo `inert`, sem alterar o YAML salvo.

Para migrar um card existente, **Importar de Tile nativo** (`src/import-tile.ts`) aceita YAML de um card `type: tile` (ou JSON quando o editor YAML do HA não está disponível). A conversão transforma `state_content` em `states[]`, move `features[]` nativos para um grupo em `controls[]` (adicionando `features_position: bottom` quando omitido em cards não verticais para manter o empilhamento nativo, deixando listas com recursos `custom:...` intactas em `features`) e descarta chaves `__proto__`, `constructor` e `prototype` na clonagem.

## Benchmarks

### Benchmark ao vivo no Home Assistant (100 cards)

Medido em uma instância real do Home Assistant `2026.12.3` com Chromium headless (`1440x1000`, 5 execuções intercaladas por painel, 15 execuções no total, 0 erros de página). Cada painel renderizou 100 cards distribuídos em 10 seções (25 luzes, 25 interruptores, 35 sensores numéricos e 15 sensores binários). Os valores são medianas por métrica e variam conforme hardware, navegador e número de entidades:

| Métrica | Tile nativo (100 cards) | Multi-Entity Tile (paridade 1:1) | Multi-Entity Tile (modo completo) |
| --- | ---: | ---: | ---: |
| Carga até 100 cards desenhados | 1.166 ms | 1.166 ms (0 ms) | 1.364 ms (+198 ms) |
| JS na thread principal (`ScriptDuration`) | 218 ms | 228 ms (+10 ms) | 278 ms (+60 ms) |
| Layout / Recalc Style | 60 / 67 ms | 63 / 68 ms | 90 / 101 ms |
| Total Blocking Time (TBT) | 295 ms | 303 ms (+8 ms) | 484 ms (+189 ms) |
| Heap JS pós-GC | 20,97 MB | 21,18 MB (+0,21 MB) | 22,80 MB (+1,83 MB) |
| Nós DOM + Shadow DOM | 20.606 | 21.006 (+400) | 28.313 (+7.707) |
| 200 atualizações `hass` não relacionadas | 94,6 ms | 101,9 ms | 108,8 ms |
| 200 atualizações `hass` de entidades exibidas | 83,4 ms | 83,4 ms | 83,3 ms |

No modo completo, cada um dos 100 cards usou um `icon_entity` separado, 2 itens em `states` (`hide_unknown` / `hide_unavailable`, regras de valor e `conditions` nativas de cor), 3 itens em `controls` (2 condicionais) e `features_columns` em múltiplas colunas: 200 estados, 300 controles e 300 grupos de condição na mesma tela. Em paridade 1:1, o tempo de carga igualou o Tile nativo e as 200 atualizações de entidades exibidas ficaram dentro de 0,1 ms nos três painéis.

### Benchmark sintético determinístico (CI)

Como tempos de relógio oscilam entre runners de CI, `npm run benchmark` (`test/benchmark.ts`) executa o `multi-entity-tile.js` minificado no Chromium headless e valida contagens exatas de operações ao longo de 1.000 snapshots de `hass` em um card com 8 grupos de visibilidade (9 controles, com 2 dividindo a primeira condição):

| Cenário (1.000 snapshots de `hass`) | Escritas de `hass` no Tile | Avaliações de condição |
| --- | ---: | ---: |
| Atualizações não relacionadas (`sensor.other`) | 0 | 0 |
| Atualizações de controle oculto (`switch.item_0`) | 0 | 0 |
| Atualizações só na condição (resultado inalterado) | 0 | 1.000 |
| Atualizações da entidade principal (`light.desk`) | 1.000 | 0 |

O script também confirma que existem apenas 8 elementos observadores e 8 listeners nativos para os 9 controles, que o renderizador continua montado ao longo das 4.000 atualizações e que os dois controles ligados à primeira condição aparecem assim que `binary_sensor.gate_0` vai para `on`.

## Testes, mapeamento de cobertura e CI

O Node.js 24 executa os testes em TypeScript diretamente (`node --test test/*.test.ts`), sem empacotador extra para testes. O repositório tem 114 testes distribuídos em 8 arquivos: 76 testes em Chromium headless no `test/tile.test.ts` rodando sobre o bundle minificado e elementos sintéticos do Home Assistant (`test/tile-fixture.ts`), mais 38 testes unitários e de ferramentas em Node cobrindo validação de configuração (`config.test.ts`), importação de Tile nativo (`import-tile.test.ts`), regras de cor (`state-colors.test.ts`), integridade do bundle (`build.test.ts`), cobertura mapeada (`coverage.test.ts`) e automação de releases (`release-checks.test.ts`, `publish-release.test.ts`).

Os exemplos inválidos de estados e controles em `test/tile.test.ts` usam `@ts-expect-error` para que `npm run check` garanta erro de compilação no `tsc` enquanto o Chromium confirma a rejeição em runtime no bundle final.

```sh title="Comandos locais de validação, cobertura, tamanho de bundle e benchmark sintético"
npm ci --ignore-scripts
npm run check           # oxlint + tsc + node --check + checagem de bundle desatualizado
npm test                # build + 114 testes em Node e Chromium headless
npm run test:coverage   # cobertura Node + cobertura do navegador não minificada via v8-to-istanbul
npm run size            # tamanhos bruto e gzip nas combinações de minify e tree shaking
npm run benchmark       # checagem determinística de contagem de operações em 1.000 snapshots
```

A minificação pode juntar instruções executadas e não executadas na mesma linha e mascarar trechos sem cobertura no V8. Por isso, `npm run test:coverage` roda primeiro a suíte inteira contra o bundle minificado, coleta cobertura Node de `scripts/*.ts`, repete `test/tile.test.ts` sobre `.build/coverage.js` (gerado sem minificação a partir do mesmo ponto de entrada), remapeia os intervalos do V8 para `src/*.ts` com `v8-to-istanbul` (`test/coverage.ts`) e junta os dois LCOV para o SonarQube Cloud.

No GitHub Actions, todas as actions de terceiros são fixadas por SHA completo com allowlist ativa, as dependências instalam com `npm ci --ignore-scripts`, os workflows declaram `permissions: contents: read` e `persist-credentials: false`, e o CodeQL aplica as consultas `security-extended` em JavaScript, TypeScript e workflows. A análise do SonarQube roda apenas em refs confiáveis do próprio repositório com `-Dsonar.qualitygate.wait=true`, e as releases passam por `scripts/verify-release-checks.ts`, que confere os App IDs do GitHub e o sucesso dos workflows na `main` para o commit exato da tag antes de publicar o `multi-entity-tile.js`.
