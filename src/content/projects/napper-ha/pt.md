---
title: "Engenharia reversa da API do Napper para o Home Assistant"
summary: "Integração não oficial do Home Assistant construída sobre o contrato REST da versão 6.89.0 do Napper, com login sem senha por OTP, rotação de refresh token de uso único, coordenador de duas cadências para múltiplos bebês, 63 entidades por bebê e 32 ações."
publishedAt: 2026-12-27
updatedAt: 2026-12-27
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - python
  - homelab
repos:
  - label: "napper-ha"
    url: "https://github.com/eduardobittencourt/napper-ha"
    status: "public"
updates:
  - date: 2026-12-17
    note: "Endurecimento do repositório com dependências de CI travadas por hash, Gitleaks, CodeQL, quality gate no SonarCloud (acima de 90% de cobertura de branches), empacotamento determinístico em ZIP para o HACS (napper.zip) e release gate por commit."
  - date: 2026-12-16
    note: "Publicada a versão 0.1.1 passando a ler a agenda ativa do dia em GET /today/{babyId}/{now} em vez de /predict-schedule e calculando next_wake_window a partir de last_awake quando previousWakeWindow não vem na resposta."
  - date: 2026-12-16
    note: "Publicada a versão 0.1.0 voltada para a API 6.89.0 do Napper, com login por e-mail e OTP, rotação de token sob lock, cinco plataformas de entidades, 32 ações napper.*, diagnósticos com redação de dados pessoais e traduções em inglês e português do Brasil."
---

O aplicativo Napper registra sonecas, sono noturno, mamadas, fraldas, medidas de crescimento e janelas de vigília, recalculando a previsão das próximas sonecas e do horário de dormir conforme novos eventos entram. Como o Napper não oferece API pública nem integração oficial, toda essa rotina ficava presa no celular. Trazer o estado de sono, a agenda prevista e os registros para o Home Assistant permite exibir a linha do tempo em tablets pela casa, disparar ou encerrar timers por botões Zigbee físicos e alimentar automações no quarto do bebê.

O resultado é o [napper-ha](https://github.com/eduardobittencourt/napper-ha), uma integração customizada para Home Assistant `2026.9.0` ou superior instalável pelo HACS (`v0.1.1`, sem dependências extras no PyPI). Trata-se de um projeto comunitário independente, sem vínculo, autorização ou endosso da Napper AB, que conversa diretamente com a API REST privada da versão `6.89.0` do aplicativo.

## Arquitetura e polling em duas cadências

O código em `custom_components/napper/` separa transporte HTTP, máquina de estados pura de sono, coordenador de polling, plataformas de entidades e ações de escrita em camadas isoladas.

![Arquitetura da integração Napper no Home Assistant mostrando config flow, entidades, 32 ações napper.*, coordenador em duas cadências com máquina de estados TodayStore, NapperClient com rotação de token sob lock e chamadas HTTPS REST para api.napper.app](./architecture.svg)

| Camada | Módulos | Papel |
| --- | --- | --- |
| HTTP e codecs de fio | `api/client.py`, `api/models.py`, `api/exceptions.py` | Cabeçalhos `6.89.0`, decodificação JSON em `text/plain`, rotação sob lock, retentativas `429`/5xx e modelos tipados |
| Máquina de estados | `state.py` | Derivação pura equivalente ao `TodayStore` (`derive_baby_snapshot`) |
| Coordenador | `coordinator.py` | Polling rápido (`60 s` padrão) e lento (`15 min`) para todos os bebês da conta |
| Setup e diagnóstico | `config_flow.py`, `diagnostics.py` | Login por e-mail e OTP, reautenticação, intervalo de polling (`30` a `3600 s`) e redação de PII |
| Entidades e ações | `binary_sensor.py`, `sensor.py`, `switch.py`, `select.py`, `button.py`, `services.py` | 63 entidades por bebê em cinco plataformas e 32 ações `napper.*` |

O `NapperDataUpdateCoordinator` divide os endpoints em duas cadências para manter o estado de sono atualizado sem sobrecarregar consultas de histórico:

1. O polling rápido (padrão de `60 s`, ajustável de `30` a `3600 s` em passos de 5 segundos nas opções da integração) chama `GET /logs-by-day/{babyId}/{YYYY-MM-DD}`, `GET /today/{babyId}/{now}` e `GET /babies/{babyId}/statuses` em paralelo para cada bebê da conta.
2. O polling lento (`15 min`, ou sob demanda logo após escritas relevantes via `mark_slow_stale()`) recarrega `GET /babies` e nove endpoints secundários por bebê: `/schedule-alternatives`, `/sleep-patterns-v2`, `/sleep-stats`, `/nap-transitions`, `/measurement`, `/sleep-cues`, `/routines`, `/routine-logs` e `/logs-summary`.

Cada chamada lenta passa pelo wrapper `_safe()`. Se algum endpoint secundário falhar por erro transitório, ele devolve um valor padrão vazio sem derrubar os sensores de sono em andamento; já qualquer `NapperAuthError` sobe imediatamente para disparar o fluxo de reautenticação do Home Assistant.

## Mapeando a API REST não oficial do Napper 6.89.0

Todas as requisições vão por HTTPS para `https://api.napper.app` reutilizando o `aiohttp.ClientSession` compartilhado do Home Assistant. Não existe WebSocket nem canal SSE; no celular, o app recebe notificações push silenciosas para invalidar cache e recorre a polling REST.

A maioria dos endpoints devolve JSON válido com o cabeçalho `Content-Type: text/plain; charset=utf-8`. Helpers comuns de `response.json()` rejeitam esse tipo de conteúdo por padrão, então `parse_json_response` em `api/client.py` lê a resposta como texto e chama `json.loads`, encapsulando listas JSON de topo em `{"items": parsed}`.

Toda chamada inclui os cabeçalhos esperados pelo cliente Android `6.89.0`, com um UUID estável gerado uma vez por entrada de configuração e o campo `local-timestamp` em ISO-8601 com fuso horário local e milissegundos:

```text
Authorization: Bearer <idToken>
Content-Type: application/json
source: APP
version: 6.89.0
native-version: 6.89.0
device: <stable-uuid>
platform: android
language: en
locale: en-US
local-timestamp: 2026-12-16T14:30:00.000-03:00
```

### Login sem senha por OTP e rotação de token de uso único

A autenticação não usa senha fixa e passa por cinco endpoints sob `/auth`:

| Método | Caminho | Comportamento |
| --- | --- | --- |
| `POST` | `/auth/send-otp` | Envia código de uso único para o e-mail da conta (`useDeviceId: false`, `source: "APP"`) |
| `POST` | `/auth/email-login` | Troca `email` e `otp` por `item.idToken` (com `sub` e `exp`) e `item.refreshToken` |
| `POST` | `/auth/refresh-token` | Troca `{"idToken", "refreshToken"}` por um novo par e invalida o refresh token anterior |
| `GET` | `/auth/device-status` | Indica se a sessão atual do dispositivo segue ativa |
| `POST` | `/auth/signout` | Encerra a sessão do `refreshToken` informado |

Como `/auth/refresh-token` invalida o refresh token antigo a cada renovação, duas chamadas simultâneas sobre um token expirado entrariam em condição de corrida e derrubariam a sessão. `NapperClient.refresh_tokens` serializa a rotação atrás de um `asyncio.Lock` e confere novamente o token dentro do lock para que chamadas enfileiradas reutilizem o par recém-renovado. Antes de atualizar `self._tokens` em memória, o cliente chama `on_tokens_updated` para gravar `id_token`, `refresh_token` e `token_expiry` na entrada de configuração do Home Assistant, evitando perder um token de uso único em caso de queda ou reinício.

A renovação roda de forma proativa quando faltam menos de 7 dias para `exp` (com prazo padrão de 30 dias se `exp` vier ausente) e tenta novamente uma vez ao receber HTTP `401`. Falhas permanentes de renovação (`401`, `403`, ou `400` com mensagem contendo `"refresh token"` ou `"token-mismatch"`) levantam `NapperAuthError`, convertido pelo coordenador em `ConfigEntryAuthFailed` para abrir o fluxo nativo de reautenticação preservando o `device_id` salvo.

Falhas temporárias passam por um laço limitado a quatro tentativas com timeout de `15 s` por requisição. Respostas `5xx` e erros de rede aguardam `0,4`, `0,9` e `1,5 s`. Para HTTP `429`, o cliente extrai o tempo de espera do cabeçalho `Retry-After`, do campo JSON `retryAfterMs` ou de `<N> seconds` na mensagem de erro, usando `2 s` como padrão e falhando com `NapperRateLimitError` quando o atraso pedido passa de `60 s`.

### Peculiaridades do formato de fio nos registros

Gravar eventos em `PUT /logs/{babyId}` (cobrindo 11 categorias ativas: `WOKE_UP`, `NAP`, `BED_TIME`, `NIGHT_WAKING`, `BOTTLE`, `NURSING`, `PUMPING`, `SOLIDS`, `CHANGED_DIAPER`, `TEMPERATURE` e `MEDICINE`) exigiu reproduzir cinco regras do aplicativo em `api/models.py`:

- `WOKE_UP` e `BED_TIME` usam identificadores diários determinísticos (`LOG_<YYYY-MM-DD>_WOKE_UP` e `LOG_<YYYY-MM-DD>_BED_TIME`), fazendo um novo `PUT` no mesmo dia sobrescrever o anterior. As outras nove categorias usam `LOG_<uuid4>_<CATEGORY>`.
- Comentários vão codificados em percent-encoding na escrita (`quote(text, safe="")`) e decodificados na leitura (`unquote`).
- Um `BED_TIME` registrado depois da meia-noite (`start.hour < 12`) é ancorado no fio às `23:59:59.999` do dia anterior, guardando os minutos passados em `startMinutesAfterMidnight`. Na leitura, `reconstruct_bedtime_from_wire` recompõe o horário real somando `timedelta(minutes=startMinutesAfterMidnight, milliseconds=1)`.
- Apesar dos nomes no JSON, `breastLeftMinutes` e `breastRightMinutes` nos registros de `NURSING` trafegam em segundos.
- Pausas de soneca e amamentação serializam `start` e `end` em milissegundos epoch (mais `breast` opcional em amamentação), mas o parser aceita tanto milissegundos epoch quanto ISO-8601. Sonecas puladas são gravadas como `NAP` com `skipped: true` e ficam de fora do sono ativo e dos totais diários.

## Máquina de estados de sono e o achado do `/today` na `v0.1.1`

`derive_baby_snapshot` em `state.py` implementa sem efeitos colaterais a mesma lógica do `TodayStore` do aplicativo. Ela combina `logs`, `openLogsPreviousDay` e `logsPreviousDay` retornados por `GET /logs-by-day/{babyId}/{YYYY-MM-DD}`, remove duplicatas por ID e ordena do mais recente para o mais antigo pelo horário `start` do evento (nunca por `createdAt`). A virada entre modo diurno e noturno segue a regra do app:

```python
is_daymode = (woke_up_today is not None and bedtime_today is None) or (
    bedtime_prev is None and bedtime_today is None and woke_up_prev is not None
)
```

Contas recém-criadas sem marcadores de sono começam com `is_daymode = True`. Combinando esse sinal com sonecas abertas, pausas em aberto, `bedTimePreviousDay` e despertares noturnos abertos, o snapshot deriva os mesmos cinco estados do app: `awake`, `napping`, `nap_paused`, `night_sleeping` e `night_waking`.

Na versão inicial `v0.1.0`, o coordenador buscava as previsões em `GET /predict-schedule/{babyId}/{now}`. Ao comparar os sensores do Home Assistant com a tela do aplicativo ao longo do dia, ficou visível uma divergência: `/predict-schedule` devolvia projeções desatualizadas em relação à linha do tempo ativa exibida na tela inicial do Napper.

Na `v0.1.1`, o polling rápido passou a consultar `GET /today/{babyId}/{now}`, que traz os `scheduleItems` ativos junto com os logs do dia e mantém `next_nap`, `next_nap_end`, `next_nap_duration` e `next_bedtime` iguais aos do app. A troca revelou um detalhe adicional: diferente de `/predict-schedule`, `/today` pode omitir o campo `previousWakeWindow`. Para cobrir esse caso, `derive_baby_snapshot` usa `previousWakeWindow` quando presente e, na ausência dele, calcula `next_wake_window` em minutos arredondando a diferença entre `last_awake` e `next_nap.time` (ou `next_bedtime.time` quando não restam mais sonecas no dia).

## Entidades para múltiplos bebês e 32 ações `napper.*`

`GET /babies` lista todos os perfis visíveis para a conta, tanto de responsáveis principais quanto de cuidadores compartilhados (`isOwner: false`). A integração cria um dispositivo no Home Assistant por bebê (`identifiers={(DOMAIN, baby_id)}`) e evita chamar endpoints exclusivos de proprietário como `GET /babies/{babyId}/caregiver-passes`, que devolvem HTTP `401` para cuidadores compartilhados.

Cada bebê recebe 63 entidades distribuídas em cinco plataformas (39 habilitadas por padrão e 24 desabilitadas por padrão no registro de entidades para manter os painéis limpos):

| Plataforma | Quantidade | Entidades e estado padrão |
| --- | --- | --- |
| `binary_sensor` | 7 (todos ativos) | `sleeping`, `night_sleeping`, `day_mode`, `napping`, `nap_paused`, `night_waking`, `nursing` |
| `sensor` | 42 (26 ativos, 16 opt-in) | Ativos: 9 sensores de sono e agenda (`sleep_state`, `current_sleep_start`, `last_awake`, `next_nap`, `next_nap_end`, `next_nap_duration`, `next_wake_window`, `next_bedtime`, `scheduled_wake_up`), 12 sensores de último evento (acordar, dormir, soneca, despertar noturno, fralda e conteúdo, alimentação, amamentação, mamadeira, sólidos, temperatura, medicamento) e 5 totais do dia. Opt-in: horários por tipo de fralda (úmida, seca, suja, mista), extração de leite, totais de sólidos e leite extraído, peso/altura/perímetro cefálico, progresso da rotina noturna, médias de sono, transições de soneca e sinais de sono |
| `switch` | 5 (todos ativos) | Status em andamento do bebê: `status_teething`, `status_fever`, `status_common_cold`, `status_upset_tummy`, `status_traveling` |
| `select` | 1 (ativo) | `schedule_alternative`, selecionando alternativas da agenda diária via `POST /schedule-alternatives/{babyId}/{YYYY-MM-DD}` |
| `button` | 8 (todos opt-in) | Atalhos de um clique desabilitados por padrão para evitar toques acidentais: `start_nap`, `pause_resume_nap`, `end_nap`, `skip_next_nap`, `log_wake_up`, `log_bedtime`, `start_night_waking`, `end_night_waking` |

Para automações e botões personalizados, `services.py` registra 32 ações no domínio `napper` na inicialização da integração e remove o registro quando a última entrada configurada é descarregada:

- Onze ações de sono: `start_nap`, `pause_nap`, `resume_nap`, `end_nap`, `log_nap`, `skip_nap`, `log_bedtime`, `log_wake_up`, `start_night_waking`, `end_night_waking`, `log_night_waking`.
- Seis ações de amamentação: `start_nursing`, `switch_nursing_breast` (acumulando os segundos decorridos no lado anterior), `pause_nursing`, `resume_nursing`, `end_nursing`, `log_nursing`.
- Três ações de alimentação e extração: `log_bottle` (`FORMULA`, `BREAST_MILK`, `OTHER`), `log_solids`, `log_pumping`.
- Três ações de fralda e saúde: `log_diaper` (`WET`, `DIRTY`, `MIXED`, `DRY`, aceitando também `POOP` convertido para `DIRTY`, com peso opcional), `log_temperature`, `log_medicine` (usando o campo dedicado `medicineName`).
- Três ações de consulta e edição de logs: `update_log` (atualizando campos específicos de um log recente sem perder os demais atributos), `delete_log` (com `cascade_night_wakings` opcional) e `get_logs` (`SupportsResponse.ONLY`, consultando `/logs-between-days` ou o cache recente com filtro opcional de categoria).
- Seis ações de crescimento, sinais, status e rotina: `log_measurement`, `delete_measurement`, `set_sleep_cues`, `set_baby_status`, `clear_baby_status` e `toggle_bedtime_routine_item`.

Em contas com um único bebê, as ações resolvem o alvo automaticamente. Havendo mais de um bebê configurado, `resolve_baby_target` exige `device_id` ou `baby_id` explícito e levanta `HomeAssistantError` quando ambos faltam. Ações de timer (`pause_nap`, `resume_nap`, `end_nap`, `end_night_waking` e controles de amamentação) forçam um refresh único se o registro não estiver no cache local, rejeitam horários invertidos ou timers já encerrados e nunca recorrem a gravar `WOKE_UP` quando o fechamento de uma soneca falha. Toda escrita dispara atualização imediata do coordenador e marca os dados lentos como expirados quando altera medidas, sinais de sono ou rotina.

```yaml title="Alternar timer de soneca a partir de um botão Zigbee no quarto"
alias: Botão do quarto alterna soneca no Napper
trigger:
  - trigger: state
    entity_id: event.nursery_button
    not_from:
      - unavailable
      - unknown
    not_to:
      - unavailable
      - unknown
condition:
  - condition: state
    entity_id: event.nursery_button
    attribute: event_type
    state: single
action:
  - if:
      - condition: state
        entity_id: binary_sensor.baby_napping
        state: "off"
      - condition: state
        entity_id: binary_sensor.baby_nap_paused
        state: "off"
    then:
      - action: napper.start_nap
        data:
          how_baby_slept: IN_BED
    else:
      - action: napper.end_nap
        data:
          how_baby_woke: WOKE_UP_NATURALLY
```

## Privacidade, redação em diagnósticos e limites conhecidos

Como registros de cuidados infantis carregam dados pessoais e observações em texto livre, `diagnostics.py` aplica `async_redact_data` sobre os campos da entrada de configuração (`email`, `id_token`, `refresh_token`, `user_id`, `device_id`, `id`, `baby_id`, `name`, `comment`, `medicine_name`, `photo` e `birthday`). Para cada bebê, o arquivo de diagnóstico inclui apenas um resumo anônimo indexado por `baby_index` com contadores, flags booleanas, estado de sono, categorias de status ativas e nomes das alternativas de agenda, deixando de fora logs brutos e comentários. Os logs de depuração também omitem cabeçalhos Bearer, códigos OTP e corpos brutos de resposta.

Alguns limites decorrem da própria plataforma externa:

- O Napper não disponibiliza API pública oficial. Caminhos, cabeçalhos e regras de campo seguem o contrato da versão `6.89.0` e podem quebrar se o aplicativo mudar o protocolo.
- Todas as leituras usam polling em nuvem, sem WebSocket nem SSE. Eventos lançados no aplicativo do celular aparecem no Home Assistant no próximo ciclo rápido (até `60 s` por padrão), enquanto escritas feitas pelo Home Assistant atualizam imediatamente.
- O fuso horário configurado no Home Assistant precisa bater com o fuso usado no aplicativo móvel para manter alinhados os cortes de dia em `/logs-by-day`, a ancoragem de `BED_TIME` após a meia-noite e os horários de `/today/{babyId}/{now}`.
- Recursos restritos ao dono da conta (como gerenciamento de passes de cuidador) ficam de fora para que contas compartilhadas operem sem erros `401`.

## Suíte de testes offline e disciplina de CI

O repositório reúne 33 testes offline em pytest divididos em seis módulos (`test_api_client.py`, `test_config_flow.py`, `test_entities_and_coordinator.py`, `test_integration_and_services.py`, `test_models_and_state.py` e `test_tooling.py`), além de `tests/test_release_gate.cjs` executado pelo runner nativo do Node. Todas as fixtures são sintéticas e sanitizadas, cobrindo decodificação JSON em `text/plain`, rotação de token sob lock com persistência antes da retentativa, limites de `429`, ida e volta de `BED_TIME` após a meia-noite, virada noturna de sono, validação de alvo em contas com vários bebês e redação em diagnósticos sem acessar `api.napper.app`.

A cobertura de branches vem ativada no `pyproject.toml` com piso de `90%` (`--cov-fail-under=90`). A CI instala arquivos de requisitos travados por hash em Python `3.14` (`requirements-build.txt`, `requirements-test.txt` e `requirements-sonar.txt`), fixa todas as GitHub Actions de terceiros por SHA completo de commit e roda Ruff, Bandit, Gitleaks, `scripts/check_repository.py`, `hassfest`, `hacs/action`, CodeQL (`security-extended` para `python` e `actions`) e SonarCloud recebendo os relatórios de cobertura de Python (`coverage.xml`) e JavaScript (`coverage-js.lcov`):

```sh title="Rodar todas as verificações locais no napper-ha"
ruff check .
ruff format --check .
bandit -r custom_components/napper
python scripts/check_repository.py
node --test tests/test_release_gate.cjs
pytest --cov-fail-under=90
```

As releases são empacotadas de forma determinística pelo `scripts/package_release.py` em `dist/napper.zip` e `dist/SHA256SUMS`, conferidas contra a árvore revisada por `scripts/check_repository.py --archive dist/napper.zip` e protegidas pelo `scripts/release_gate.cjs`, que exige sucesso nos seis jobs de push (`secrets`, `python`, `package`, `SonarQube scan`, `hacs` e `hassfest`) exatamente no commit da `main` antes de criar o rascunho de release no GitHub.
