---
title: "Engenharia reversa e CLI LAN para a Anycubic Kobra X"
summary: "Como mapeei os protocolos locais da Anycubic Kobra X (SSDP, bootstrap AES-128-CBC, MQTT 3.1.1 sobre mTLS e HTTP-FLV) e construí uma CLI Python sem daemon para scripts humanos e agentes de IA fatiarem, mapearem cores, imprimirem e inspecionarem a mesa localmente."
publishedAt: 2026-10-07
updatedAt: 2026-12-22
status: "in-use"
disciplines:
  - 3d-printing
  - reverse-engineering
  - python
  - homelab
repos:
  - label: "kobra-lan-cli"
    url: "https://github.com/eduardobittencourt/kobra-lan-cli"
    status: "public"
updates:
  - date: 2026-12-22
    note: "Qualificado o firmware 2.0.3.0 da Kobra X para operações somente leitura (doctor, status, slots list, light status, camera status/snapshot/pipe em modo direto, files list/info/preview e print watch em repouso), confirmando que armazenamento e Wi-Fi continuam push-only."
  - date: 2026-12-07
    note: "Qualificado o suporte nativo a Windows amd64 em CI offline via kobra_lan/fs.py, adicionados binários standalone --onefile via PyInstaller para cinco alvos desktop com publicação travada por 7 provas e preparada a versão 0.8.0 no código-fonte (v0.7.0 segue como a última tag publicada)."
  - date: 2026-12-05
    note: "Adicionado o tier experimental somente leitura (--experimental-model) para modelos da família LAN (20024 a 20029) e generalizado o slots list para caixa integrada, carretel único e ACE externo."
  - date: 2026-12-04
    note: "Adicionada a extração em Python puro de previews PNG armazenados (files preview) e a captura passiva de diagnósticos de armazenamento e Wi-Fi no print watch."
  - date: 2026-11-29
    note: "Adicionado o controle do LED da câmara (light status, on e off), telemetria enriquecida de ventoinhas e velocidade e qualificação no firmware 2.0.2.8."
  - date: 2026-11-27
    note: "Publicada a versão 0.7.0 com descoberta SSDP somente leitura (printer discover), matriz qualificada de nove execuções de print start e suporte validado para leitura LAN em macOS arm64."
  - date: 2026-11-25
    note: "Adicionado o acesso local à câmera via HTTP-FLV (camera status, snapshot e pipe) e validada ao vivo a exclusão protegida de arquivos armazenados (files delete --execute)."
  - date: 2026-11-24
    note: "Concluída a primeira impressão multicolorida de quatro cores ponta a ponta pela CLI usando slots list, gcode inspect e --slot-map."
  - date: 2026-11-02
    note: "Adicionado o pareamento LAN direto com confiança explícita no fingerprint TLS e o pipeline de pacotes .deb testados em Debian 13 e Ubuntu 24.04."
---

Operar uma Anycubic Kobra X sem depender da nuvem costuma exigir a interface gráfica do slicer aberta ou uma ponte rodando em paralelo, como KX-Bridge, Moonraker ou Home Assistant. Eu queria uma CLI local que servisse para scripts no terminal e permitisse que agentes de IA conduzissem o ciclo inteiro de impressão na minha rede: fatiar em modo headless, consultar os filamentos carregados, mapear cores e materiais para os slots certos, subir o G-code sem alterar seus bytes, iniciar a impressão com as calibrações adequadas, acompanhar cada fase e inspecionar o resultado pela câmera.

Como não existe SDK oficial para o modo LAN da Kobra X, construir o [kobra-lan-cli](https://github.com/eduardobittencourt/kobra-lan-cli) começou pela engenharia reversa do protocolo. Combinei a inspeção estática dos binários Linux do `AnycubicSlicerNext` (`1:2.0.0.6`), referências abertas da comunidade (`stribor/anycubic_kobrax`, `KX-Bridge` e `Nino6689/anycubic-lan`) e sondas somente leitura contra a minha Kobra X física nos firmwares `2.0.2.2`, `2.0.2.8` e `2.0.3.0`. O cliente resultante é escrito em Python (`>= 3.11`), depende apenas de `cryptography>=41`, roda sem daemon e oferece texto legível por padrão ou `--json` versão 1 para automação.

## Como o protocolo LAN foi mapeado

Uma varredura em 17 portas TCP comuns na Kobra X em modo LAN mostrou exatamente três portas abertas (`9883`, `18088` e `18910`), somadas ao multicast `UDP 1900`. Todo o resto recusou conexão.

Para descobrir o que cada porta falava sem chutar comandos destrutivos na impressora, inspecionei três bibliotecas instaladas junto com o `AnycubicSlicerNext` (`1:2.0.0.6`):

- `/usr/lib/libmach_mqtt.so` expõe os structs C++ de controle e telemetria refletidos com Boost.PFR (`mach_mqtt::FDM::Control::*` e `Report::*`). Dali saíram o catálogo exato de ações LAN, os dois únicos campos de URL (`fileUploadurl` e `rtspUrl`) e as grafias próprias do firmware, como `tempature`, `peripherie` e a alternância entre `modelId` e `modeId`.
- `/usr/lib/libWorkbench.so` embute o bundle web V3 da interface (`lanTopic_v3.js`, `addPrinter_vue.js`, `printerList_vue.js` e `ssdp.js`). Essa leitura revelou a lista completa de tópicos de consulta LAN, o erro `code 19002` tratado como `pinter_limit_reached` (limite de clientes pareados na impressora, incluindo o erro de digitação no bundle) e o fato de o cliente oficial nunca chamar `accountDeleteUrl` ao remover uma impressora.
- `/usr/lib/libssdplib.so` revelou por que buscas SSDP genéricas não encontravam nada: a impressora ignora `ST: ssdp:all` e responde apenas ao cabeçalho proprietário `ST: ac:3dprinter:fdm`.

![Arquitetura local ligando operador ou agente de IA, AnycubicSlicerNext em modo headless, kobra-lan CLI e Anycubic Kobra X em quatro protocolos LAN](./lan-architecture.svg)

| Protocolo e porta | Direção | Uso na CLI |
| --- | --- | --- |
| `UDP 1900` (SSDP) | Multicast `239.255.255.250` | Descoberta somente leitura (`ST: ac:3dprinter:fdm`, `ctrlType=lan`) com validação estrita do IP de origem |
| `TCP 18910` (HTTP) | Cliente para impressora | Identidade em `/info`, pareamento inicial em `/ctrl` e upload multipart em `/gcode_upload?s=<token>` |
| `TCP 9883` (MQTT/TLS) | Sessão mTLS com pin SHA-256 | Telemetria, inventário de slots, lista e previews de arquivos, controle de luz, início e ciclo de vida de impressão |
| `TCP 18088` (HTTP-FLV) | Impressora para cliente | Fluxo local de vídeo 1280×720 em `/live/<token>` usado por `camera snapshot` e `camera pipe` |

## SSDP, bootstrap AES-128-CBC e MQTT 3.1.1 sobre socket TLS

Com o `ST: ac:3dprinter:fdm` descoberto no `libssdplib.so`, a Kobra X passou a responder em unicast na porta `1900` com `USN: uuid:fdm:<mac>` e um cabeçalho `LOCATION` carregando os metadados na query string (`http://<ip>:18910/info?cn=<codigo>&ctrlType=lan&deviceName=...&ip=<ip>&modelId=20030&...`). A resposta não inclui a versão do firmware e vaza o código de vínculo de nuvem (`cn`). Por isso, `printer discover` exige que tanto o host de `LOCATION` quanto o parâmetro `ip` batam com o remetente UDP, omite `LOCATION` e `cn` da saída, marca `firmware_verified: false` e nunca inicia pareamento sozinho. Em VLANs roteadas ou redes com isolamento de clientes, o operador informa o IPv4 diretamente em `printer pair`.

O pareamento inicial na porta `18910` segue um esquema em duas etapas fixado pelo firmware. Primeiro, `GET /info` devolve um `token` de pelo menos 32 caracteres e o caminho `ctrlInfoUrl` (`http://<ip>:18910/ctrl`). O cliente parte esse `token` ao meio:

- Os primeiros 16 caracteres (`token[:16]`) são codificados em UTF-8 para assinar `POST /ctrl` com dois MD5 encadeados em hexadecimal minúsculo: `inner = md5(token[:16].encode("utf-8")).hexdigest()` e `sign = md5((inner + ts + nonce).encode("utf-8")).hexdigest()`, onde `ts` é o timestamp em milissegundos convertido em string decimal, `nonce` tem seis caracteres alfanuméricos e `did` é um UUID em maiúsculas.
- Os 16 caracteres seguintes (`token[16:32].encode("utf-8")`) funcionam como chave AES-128-CBC de 16 bytes para decifrar `data.info` (em base64) usando `data.token.encode("utf-8")` da resposta como IV de 16 bytes e padding PKCS#7.

O JSON decifrado entrega `deviceId`, `modelId` (ou `modeId`), `username`, `password`, `devicecrt` e `devicepk`. Como a troca HTTP em `/ctrl` não é autenticada e CBC não provê autenticidade, o pareamento só deve acontecer em uma rede local confiável. Na etapa seguinte, `observe_fingerprint` abre uma conexão TLS pura na porta `9883` com o certificado de cliente, sem enviar `CONNECT`, usuário ou senha, lê o certificado DER da impressora e exige confirmação explícita do SHA-256 no terminal (ou `--trust-sha256` com 64 dígitos hexadecimais, sem flag `--yes`). Só depois dessa confirmação e de uma consulta autenticada de status o perfil é publicado atomicamente em `~/.config/kobra-lan/profiles/<nome>/config.json` (arquivos `0600`, diretórios `0700`, rejeitando symlinks).

Na porta `9883`, em vez de depender de `paho-mqtt`, implementei um subconjunto síncrono de MQTT 3.1.1 diretamente sobre `ssl.SSLContext` e `socket` em `kobra_lan/mqtt.py` (montando pacotes `0x10 CONNECT`, `0x82 SUBSCRIBE`, `0x30 PUBLISH` e `0xE0 DISCONNECT`). Isso permite conferir o SHA-256 do certificado DER com `hmac.compare_digest` antes de serializar usuário e senha no `CONNECT`, e garante que nenhuma reconexão ou retry silencioso aconteça em comandos físicos.

Os comandos seguem o tópico `anycubic/anycubicCloud/v1/slicer/printer/<model_id>/<printer_id>/<kind>`, enquanto o cliente assina `anycubic/anycubicCloud/v1/printer/+/<model_id>/<printer_id>/#`. As sondas ao vivo revelaram uma peculiaridade do firmware `2.0.2.2`: ao receber uma consulta com um `msgid`, a impressora responde primeiro com um ACK em `/response` carregando o mesmo `msgid` (`code: 0`), mas publica o `/<kind>/report` em seguida com um `msgid` próprio diferente. No método `query`, quando `require_fresh=False` e o report devolve o mesmo `msgid` da consulta, ele é aceito diretamente sem esperar ACK nem checar timestamp; já para reports não correlacionados (ou quando `require_fresh=True`), o cliente descarta mensagens retidas (com `require_fresh=True`), exige a correlação ou o ACK prévio em `/response` e valida o frescor do timestamp do report antes de devolvê-lo.

## Fluxo ponta a ponta para humanos e agentes de IA

O fatiamento fica fora da CLI usando o binário oficial do `AnycubicSlicerNext` sem interface gráfica (`env -u DISPLAY`), apontando para os perfis JSON da Kobra X e gravando overrides pontuais de preenchimento, paredes ou suportes em um arquivo temporário quando necessário. Como o slicer pode encerrar com código `0` sem gravar G-code, a automação valida `result.json` (`return_code: 0` e `sliced_plates` não vazio) e a presença de cada `plate_<N>.gcode`.

A partir do `.gcode` fatiado, um humano ou agente executa cinco etapas explícitas. Colocando `--json` antes do subcomando, cada resposta sai em um único documento JSON no formato `{"schema_version":1,"ok":true,"result":{...}}`:

```sh title="Fluxo completo de inspeção, mapeamento de cores, upload e início revisado"
# 1. Inspecionar o G-code localmente (sem rede nem escrita de estado)
./kobra-lan --json gcode inspect plate_1.gcode --name bench-part.gcode

# 2. Ler os quatro slots carregados na impressora (materiais, cores RGB/hex e disponibilidade)
./kobra-lan --json --printer bench slots list

# 3. Enviar os bytes originais do arquivo, conferindo o SHA-256 inspecionado
./kobra-lan --json --printer bench files upload plate_1.gcode \
  --name bench-part.gcode --sha256 FILE_SHA256 --execute

# 4. Montar o plano somente leitura com mapeamento de cores e opções de preparação
./kobra-lan --json --printer bench print plan plate_1.gcode \
  --name bench-part.gcode \
  --slot-map 0=1 --slot-map 1=2 \
  --auto-leveling on --vibration-compensation off --flow-calibration off

# 5. Iniciar a impressão com o hash exato do plano revisado
./kobra-lan --json --printer bench print start plate_1.gcode \
  --name bench-part.gcode \
  --slot-map 0=1 --slot-map 1=2 \
  --auto-leveling on --vibration-compensation off --flow-calibration off \
  --plan-sha256 PLAN_SHA256 --execute
```

`gcode inspect` lê cada declaração `; paint_info =` e os índices de ferramenta `T<n>` do G-code sem abrir conexão. Do outro lado, `slots list` consulta `multiColorBox/getInfo` (onde a caixa integrada de quatro slots da Kobra X aparece com `id: -1` e `ams_index` de `0` a `3`, com status `5` para slot carregado) e devolve material, cor RGB e hexadecimal, percentual restante e `available_for_start`.

O agente cruza esses dois JSONs para montar `--slot-map PAINT_INDEX=SLOT`. No protocolo de `print/start`, `kobra_lan/start.py` envia `url: ""` (sinalizando arquivo já presente no armazenamento interno), o `md5` e o tamanho exato do arquivo, `ams_settings.use_ams: true` com o array `ams_box_mapping` (`paint_index`, `ams_index`, `paint_color`, `ams_color` em RGBA e `material_type`) e `task_settings` contendo os três inteiros de preparação (`auto_leveling`, `vibration_compensation` e `flow_calibration`).

Três regras do desenho evitam que um script ou agente acione hardware por engano ou repita comandos perigosos:

- Toda operação física ou destrutiva (`files upload`, `files delete`, `print start`, `print pause`, `print resume` e `print cancel`) exige `--execute`. No upload e no início de impressão, o comando exige também `--sha256` ou `--plan-sha256` calculados na etapa anterior; se o arquivo, o mapeamento de slots, o material ou qualquer uma das três opções de calibração mudar, o hash muda e o envio falha.
- Todas as operações de escrita compartilham um lock por dispositivo (`.device.lock`) dentro de `--state-dir`, mas apenas `files upload` e `print start` gravam marcadores duráveis de tentativa (como `starts/<device>/<attempt_id>.attempt`) e recibos `.json` antes de publicar na rede. Reimpressões intencionais do mesmo arquivo precisam apontar explicitamente para a tentativa anterior via `--reprint-from`. Já `print pause`, `print resume`, `print cancel`, `files delete` e `light on`/`off` preservam os recibos existentes sem criar novos marcadores; após um resultado incerto nesses comandos, o operador ou agente deve consultar o estado atual da impressora (`status`, `files list` ou `light status`) para confirmar o que aconteceu.
- Nenhuma mutação faz retry automático. Se a conexão cair ou o protocolo devolver algo inesperado depois que o pacote saiu, o comando devolve status explícito de incerteza (`start_uncertain`, `control_uncertain_no_retry` ou `delete_uncertain_no_retry`), preserva a evidência parcial segura em `result` e exige nova leitura antes de qualquer ação.

Os códigos de saída seguem um contrato fixo para automação:

| Código | Erro JSON | Significado |
| --- | --- | --- |
| `0` | nenhum | Operação concluída ou confirmação observada |
| `2` | `invalid_arguments` ou `validation_failed` | Argumentos inválidos, recusa de confiança TLS, modelo fora da qualificação ou hash divergente |
| `3` | `operation_failed` ou `diagnostic_failed` | Falha de rede, I/O, dependência ausente ou verificação de `doctor` com erro operacional |
| `130` | `interrupted` | Interrupção manual (`SIGINT`) em comandos contínuos ou após publicação |

## Câmera HTTP-FLV, LED da câmara, `print watch` e previews

Com a impressão em andamento, o monitoramento contínuo e a inspeção visual rodam localmente em paralelo:

```sh title="Acompanhar em um terminal enquanto outro controla a luz, captura foto e extrai o preview"
# Terminal 1: acompanhar o progresso continuamente até o fim ou timeout
./kobra-lan --printer bench print watch

# Terminal 2 (em paralelo): acender o LED da câmara, capturar foto e extrair o preview ativo
./kobra-lan --printer bench light on
./kobra-lan --printer bench camera snapshot --output /tmp/bed.jpg --overwrite
./kobra-lan --printer bench files preview --active --output /tmp/plate.png --overwrite
```

A investigação da câmera trouxe uma surpresa no protocolo: embora o campo na telemetria `info` se chame `urls.rtspUrl`, na Kobra X ele aponta para `http://<ip>:18088/live/<token>` servindo um fluxo HTTP-FLV v1 somente de vídeo em 1280×720. O firmware expõe comandos MQTT `video/startCapture` (passando pelos estados `initSuccess`, `joinSuccess` e `pushStarted`) e `video/stopCapture` (`pushStopped`), mas um teste de cold-start logo após reiniciar a impressora sem abrir app nem slicer mostrou que o stream direto já nasce disponível no boot.

Por isso, `camera snapshot` e `camera pipe` validam que a URL anunciada aponta estritamente para o IPv4 pareado na porta `18088` em `/live/<token>`, desabilitam proxies e redirecionamentos e tentam primeiro a leitura direta somente leitura (`direct`). Apenas quando essa leitura falha (e `--no-start-capture` não foi passado) a CLI envia um único `video/startCapture` e tenta `video/stopCapture` na saída como limpeza de melhor esforço. Em `camera snapshot`, os bytes FLV validados vão para o `ffmpeg` via `stdin`, de modo que a URL com token nunca aparece em `argv`, logs ou exceções.

![Snapshot 1280x720 capturado localmente da Anycubic Kobra X com kobra-lan camera snapshot sobre HTTP-FLV](./camera-snapshot.jpg)

Para inspecionar a mesa no escuro, `light on` e `light off` acionam o LED da câmara (`type: 3`, `brightness: 100` ou `0`) tanto em repouso quanto durante a impressão. Como é uma ação reversível e não afeta o movimento dos eixos, o comando dispensa `--execute`, mas mantém `.device.lock`, consulta prévia (`light/query`) para evitar publicações redundantes e confirmação pós-ACK. Na verificação ao vivo no firmware `2.0.2.8`, o próprio `camera snapshot` em modo `direct` confirmou o acionamento óptico: o JPEG 1280×720 saltou de 6.547 bytes no escuro para 36.766 bytes com o LED aceso.

Os previews de arquivos vieram da inspeção do tópico `file/fileDetails`, que retorna em base64 duas imagens PNG distintas quando o fatiador as embutiu no G-code: `png_image` (vista de topo da mesa em `512×512`) e `thumbnail` (miniatura isométrica em `260×260`). `files preview` decodifica e valida assinatura PNG, chunks `IHDR`/`IDAT`/`IEND`, CRCs, dimensões máximas (`4096×4096`) e teto de buffer descomprimido (`64 MiB`) em Python puro, sem binários externos, aceitando um arquivo armazenado ou `--active`.

![Comparação lado a lado dos dois PNGs extraídos por kobra-lan files preview no firmware 2.0.2.8: vista de topo da mesa em 512x512 à esquerda e miniatura isométrica em 260x260 à direita](./file-previews.png)

No `print watch`, o acompanhamento cobre preparação (`auto_leveling`, `vibrating`, `flow_calibrating`), troca de filamento, impressão, pausa, retomada e parada, com tolerância limitada de relógio (`±5 s`), guarda contra regressões de fase e gravação de observações locais consultáveis offline em `jobs list` e `jobs info`. Uma sonda em todas as nove consultas MQTT somente leitura em repouso no firmware `2.0.2.8` (`info/query`, `info/net`, `status/query`, `print/query`, `print/getSliceParam`, `peripherie/query`, `light/query`, `multiColorBox/getInfo` e `file/listLocal`), seguida de checagens de `status/query` e `print/query` em repouso no `2.0.3.0`, mostrou que `storage_total`, `storage_used` e `wifi_signal` nunca são retornados sob demanda; eles chegam apenas como eventos push-only em `print/report` e `buried/report` durante transições de impressão. Assim, `status` degrada esses campos para `null` em repouso, enquanto `print watch` os captura passivamente quando aparecem.

## O que o firmware não expõe e a matriz de qualificação real

Parte importante da engenharia reversa foi provar o que o firmware stock da Kobra X simplesmente não oferece na LAN, para a CLI não inventar abstrações frágeis:

- Download de arquivos armazenados (`files download`): no `libmach_mqtt.so`, os structs `mach_mqtt::FDM::Control` cobrem apenas `listLocal`, `listUdisk`, `fileDetails`, `deleteLocal`, `renameFile`, `listVideo` e `deleteVideo`, e `getDownloadUrls` no `libWorkbench.so` chama apenas endpoints REST da nuvem. Nas sondas ao vivo, `GET /gcode_upload?s=<token>` devolveu `code 19004` (`Only POST method is allowed`), dezenas de rotas candidatas nas portas `18910` e `18088` retornaram `404`, ações MQTT candidatas devolveram apenas ACK vazio sem `/file/report` e `fileKey` no `listLocal` revelou ser somente `md5(filename)`.
- Telemetria de energia e potência: inspeção de `libmach_mqtt.so` e `libWorkbench.so`, somada a sondas em `info/statistic-query`, `properties/read`, `tempature/query` e tópicos candidatos, confirmou que não existe leitura de watts, corrente, kWh nem PWM do aquecedor na LAN. As referências a `energy` na interface são apenas o timeout de suspensão da tela em `option_settings`, e `info/statistic-query` expõe somente contadores acumulados (`print_count`, `print_total_minutes` e material consumido).
- Resultado terminal e histórico no firmware: o firmware `2.0.2.2` reporta `task_id: "-1"` e deixa `last_project` vazio tanto após conclusão normal quanto após cancelamento. Por isso, `print watch` e `jobs info` registram o resultado terminal como `unknown` em vez de supor sucesso.
- Revogação de credenciais e primeiro boot: como o cliente oficial nunca chama `accountDeleteUrl`, `printer remove` apaga apenas o perfil local (`device_credentials_revoked: false`), e o código `19002` no `/ctrl` orienta alternar o modo LAN no painel para limpar clientes antigos. A exigência de conta Anycubic no assistente inicial pós-reset de fábrica não foi testada de forma destrutiva e segue registrada como não verificada.

Todas as regras de compatibilidade ficam centralizadas em `kobra_lan/qualification.py`, separando código implementado, cobertura offline e evidência em hardware real por meio de flags como `hardware_start_validated`, `hardware_camera_validated`, `hardware_light_validated` e `hardware_preview_validated`:

| Alvo e firmware | Nível | Evidência observada em hardware |
| --- | --- | --- |
| Kobra X (`20030`), firmware `2.0.2.2` | `qualified` | Ciclo completo: descoberta SSDP, pareamento, `slots list`, upload, exclusão, `print start` em quatro cores e matriz de nove execuções, reimpressão, `print watch`, `pause`/`resume`/`cancel` e câmera com cold-start |
| Kobra X (`20030`), firmware `2.0.2.8` | `qualified` | Leitura (`doctor`, `status`, `slots list`, `files list`/`info`), `light status`/`on`/`off` com confirmação óptica, câmera (`status`/`snapshot`/`pipe`) e `files preview` (`512×512` e `260×260`); mutações de impressão aguardam rodada dedicada |
| Kobra X (`20030`), firmware `2.0.3.0` | `qualified` | Leitura (`doctor`, `status`, `slots list`, `light status`, `files list`/`info`, `print watch` em repouso), câmera direta somente leitura (`status`/`snapshot`/`pipe`) e `files preview` (`512×512` e `260×260`); `light on`/`off` e mutações de impressão ou arquivos aguardam verificação ao vivo |
| Família LAN (`20024` a `20029`) | `experimental_readonly` | Opt-in via `--experimental-model` para Kobra 3, Kobra S1, Kobra 3 Max, Kobra 3 V2, Kobra 4 e Kobra S1 Max; permite apenas leitura (incluindo `slots list` para carretel único e ACE externo) e bloqueia mutações com saída `2` |

Na qualificação de `print start` na Kobra X (`2.0.2.2`), depois da primeira impressão de quatro cores ponta a ponta, uma matriz de nove peças pequenas de teste validou `PLA High Speed` nos quatro slots integrados (`1` a `4`), remapeamento cruzado (`0=2, 1=1`, observando os três ciclos completos de `filament_cutting`, `extfilbox_filament_unfeeding`, `extfilbox_filament_feeding` e `nozzle_purging`), índices esparsos (`0=1, 2=3`), índice único não-zero (`2=3`), as três variações de flags isoladas de preparação em `0=1` (pulando nivelamento, rodando compensação de vibração em ~96 s e calibração de fluxo em ~138 s) e `PETG` no slot `4` (`0=4`). Um achado útil dessa matriz veio da oitava execução: ao mapear dois índices de cor para o mesmo slot físico (`0=1, 1=1`, ambos apontando para `ams_index: 0`), o firmware `2.0.2.2` pulou nativamente todas as três trocas de filamento sem acionar corte nem purga.

## Testes offline, empacotamento e plataformas

O repositório mantém 488 testes unitários offline distribuídos em 27 módulos em `tests/`, usando transportes sintéticos sem precisar da impressora conectada. A suíte cobre os parsers de SSDP, MQTT, HTTP-FLV e PNG, decodificação AES-128-CBC (com vetor independente gerado via OpenSSL), rejeição de certificado alterado antes do envio de credenciais, publicação atômica sob `KeyboardInterrupt`, segurança de sistema de arquivos multiplataforma e concorrência de `.device.lock` em `kobra_lan/fs.py`, regras de qualificação, empacotamento de binários standalone e publicação multi-artefato, além da geração offline de completadores para `bash` (inclusive Bash 3.2), `zsh` e `fish`.

```sh title="Rodar a suíte offline no checkout local"
uv sync --locked
uv run --no-build python -m unittest discover -s tests
```

As dependências de desenvolvimento e CI ficam travadas por hash em `uv.lock` e `requirements-runtime.txt`, e o script `scripts/check_python.py` valida a instalação do pacote fora do checkout usando `--no-index --require-hashes --only-binary=:all:`. A partir da `0.8.0`, o fluxo de release no GitHub constrói tanto o pacote `.deb` quanto cinco arquivos de binário standalone `--onefile` gerados com PyInstaller (`linux_amd64`, `linux_arm64`, `macos_arm64`, `macos_x86_64` e `windows_amd64`), sem exigir Python instalado no sistema. O PyInstaller fica isolado no grupo opcional `packaging`, mantendo `cryptography>=41` como única dependência de runtime. A publicação exige sete provas vinculadas por digest: instalação, atualização, remoção e limpeza do `.deb` em containers descartáveis de Debian 13 e Ubuntu 24.04 (`amd64`), mais `scripts/accept_binary.py` nos cinco alvos standalone (rodando os binários Linux em containers `debian:12-slim` sem Python e com `--network none`). Com todas as sete provas aprovadas, o workflow publica os seis artefatos junto com um `SHA256SUMS` unificado. Como os binários standalone não têm assinatura digital, usuários de macOS limpam `com.apple.quarantine` após conferir o `SHA256SUMS` e usuários de Windows recebem o aviso do SmartScreen na primeira execução.

A versão `0.8.0` está preparada no código-fonte da branch `main` (até o commit `0f36320`, que também qualifica o firmware `2.0.3.0` para leitura), enquanto `v0.7.0` continua sendo a última tag e o último pacote `.deb` publicado no GitHub Releases. Por isso, os exemplos de shell POSIX acima usam `./kobra-lan` diretamente de um checkout da `main` em Linux ou macOS, já que o pacote `0.7.0` publicado antecede `light`, `files preview`, qualificação nos firmwares `2.0.2.8` e `2.0.3.0`, `--experimental-model`, suporte a Windows `amd64` e os binários standalone. No Windows, após instalar o checkout em um ambiente virtual Python `>= 3.11`, substitua `./kobra-lan` por `.venv\Scripts\kobra-lan.exe` e troque `\` pela quebra de linha do PowerShell (`` ` ``) nos comandos multilinha. Ao usar o pacote `0.7.0`, troque `./kobra-lan` por `kobra-lan` nos comandos da base `0.7.0`.

```sh title="Verificar e instalar o pacote .deb publicado (baseline 0.7.0)"
sha256sum --check SHA256SUMS
sudo apt install ./kobra-lan-cli_0.7.0-1_all.deb
kobra-lan --version
```

Além de Linux `amd64`, checkouts de código-fonte e instalações locais por wheel/venv contam com CI nativo em macOS Apple Silicon (`arm64`, Python `>= 3.11`, incluindo testes de completadores em `zsh` e Bash 3.2) e Windows (`amd64`, Python `>= 3.11`). No Windows, `kobra_lan/fs.py` usa `ctypes` da biblioteca padrão para DACLs protegidas de `TokenUser`/`TokenOwner`, recusa de symlinks e junctions NTFS, travas `LockFileEx` e escrita binária `O_BINARY` sem dependências extras, salvando perfis e estado em `%USERPROFILE%\.config\kobra-lan` e `%USERPROFILE%\.local\share\kobra-lan\uploads`. O macOS `arm64` também tem verificação LAN somente leitura (`doctor`, `status`, `slots list` e `camera status`) contra a Kobra X física; execuções ao vivo no Windows, operações de escrita no macOS e testes em hardware dos binários standalone (incluindo `linux_arm64` e `macos_x86_64`) seguem fora da matriz verificada em hardware até passarem por rodadas dedicadas.
