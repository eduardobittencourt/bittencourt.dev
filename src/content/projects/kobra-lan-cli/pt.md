---
title: "CLI LAN direta para a Anycubic Kobra X"
summary: "Cliente Python sem daemon para controlar a Anycubic Kobra X na rede local, projetado para scripts humanos e agentes de IA fatiarem, mapearem cores, iniciarem impressões revisadas, acompanharem o progresso e inspecionarem a mesa pela câmera."
publishedAt: 2026-10-07
updatedAt: 2026-12-05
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

Operar uma Anycubic Kobra X sem depender da nuvem costuma exigir a interface gráfica do slicer aberta ou uma ponte rodando em paralelo, como KX-Bridge, Moonraker ou Home Assistant. Eu queria uma CLI local que servisse tanto para scripts no terminal quanto para que agentes de IA conduzissem o ciclo inteiro de impressão na minha rede: fatiar um modelo em modo headless, consultar os filamentos carregados, mapear cores e materiais para os slots certos, subir o G-code sem mexer nos bytes, disparar a impressão com as calibrações adequadas, acompanhar cada fase e conferir a peça pela câmera.

O resultado é o [kobra-lan-cli](https://github.com/eduardobittencourt/kobra-lan-cli), um cliente direto escrito em Python (`>= 3.11`) cuja única dependência de execução é `cryptography>=41`. Ele roda sem daemon, entrega texto legível por padrão e aceita `--json` antes do subcomando para devolver um envelope estruturado versão 1. O fatiamento continua nas mãos do `AnycubicSlicerNext` oficial; a CLI preserva os bytes originais do `.gcode` e assume dali até a impressora.

## Arquitetura local e os quatro protocolos da Kobra X

Com o modo LAN ativado no painel da impressora, toda a comunicação acontece diretamente na rede local em quatro portas. Nenhuma requisição sai para a internet durante o uso diário.

![Arquitetura local ligando operador ou agente de IA, AnycubicSlicerNext em modo headless, kobra-lan CLI e Anycubic Kobra X em quatro protocolos LAN](./lan-architecture.svg)

| Protocolo e porta | Direção | Uso na CLI |
| --- | --- | --- |
| `UDP 1900` (SSDP) | Multicast `239.255.255.250` | Descoberta somente leitura (`ST: ac:3dprinter:fdm`, `ctrlType=lan`) com validação estrita do IP de origem |
| `TCP 18910` (HTTP) | Cliente para impressora | Identidade em `/info`, pareamento inicial em `/ctrl` e upload multipart em `/gcode_upload?s=<token>` |
| `TCP 9883` (MQTT/TLS) | Sessão mTLS com pin SHA-256 | Telemetria, inventário de slots, lista e previews de arquivos, controle de luz, início e ciclo de vida de impressão |
| `TCP 18088` (HTTP-FLV) | Impressora para cliente | Fluxo local de vídeo 1280×720 em `/live/<token>` usado por `camera snapshot` e `camera pipe` |

A descoberta em `printer discover` envia consultas SSDP limitadas no mesmo segmento de rede, confere se tanto o host de `LOCATION` quanto o parâmetro `ip` batem com o remetente UDP, omite URLs brutas e códigos de nuvem (`cn`) e nunca inicia pareamento sozinho. Em VLANs roteadas ou redes com isolamento de clientes, o operador informa o IPv4 da impressora diretamente em `printer pair`.

No pareamento inicial, o firmware define um limite que o cliente não consegue alterar: a troca HTTP em `/ctrl` não é autenticada e devolve as credenciais da impressora cifradas em AES-128-CBC com padding PKCS#7. Por isso, o pareamento deve ocorrer em uma rede local confiável. Depois de receber o certificado de cliente, `observe_fingerprint` abre uma conexão TLS na porta `9883` sem enviar `CONNECT`, usuário ou senha, lê o certificado DER da impressora e exige confirmação explícita do SHA-256 no terminal (ou `--trust-sha256` com os 64 dígitos hexadecimais, sem flag `--yes`).

Só após a confirmação do fingerprint e uma consulta autenticada de status o perfil é publicado atomicamente em `~/.config/kobra-lan/profiles/<nome>/config.json` (arquivos `0600`, diretórios `0700`, rejeitando symlinks). Toda conexão MQTT seguinte confere o pin SHA-256 antes de transmitir usuário e senha e aborta se o certificado mudar.

## Fluxo ponta a ponta para humanos e agentes de IA

O fatiamento acontece fora da CLI usando o binário oficial do `AnycubicSlicerNext` sem interface gráfica (`env -u DISPLAY`), apontando para os perfis JSON da Kobra X e gravando overrides pontuais de preenchimento, paredes ou suportes em um arquivo temporário quando necessário. Como o slicer pode encerrar com código `0` sem gerar G-code, a automação valida `result.json` (`return_code: 0` e `sliced_plates` não vazio) e a existência de cada `plate_<N>.gcode`.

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

`gcode inspect` lê cada declaração `; paint_info =` e os índices de ferramenta `T<n>` do G-code sem abrir conexão. Do outro lado, `slots list` consulta `multiColorBox/getInfo` na impressora e devolve material, cor RGB e hexadecimal, percentual restante e a flag `available_for_start` de cada slot. O agente cruza os dois JSONs para montar os pares `--slot-map PAINT_INDEX=SLOT`, inclusive quando índices não começam em zero, quando há remapeamento cruzado ou quando duas cores do G-code compartilham o mesmo slot físico.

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

## Acompanhamento, câmera, luz e previews

Com a impressão em andamento, o monitoramento e a inspeção visual seguem totalmente locais:

```sh title="Acompanhar em um terminal enquanto outro controla a luz, captura foto e extrai o preview"
# Terminal 1: acompanhar o progresso continuamente até o fim ou timeout
./kobra-lan --printer bench print watch

# Terminal 2 (em paralelo): acender o LED da câmara, capturar foto e extrair o preview ativo
./kobra-lan --printer bench light on
./kobra-lan --printer bench camera snapshot --output /tmp/bed.jpg --overwrite
./kobra-lan --printer bench files preview --active --output /tmp/plate.png --overwrite
```

`print watch` acompanha o trabalho ativo ao longo das fases de preparação (`auto_leveling`, `vibrating`, `flow_calibrating`), troca de filamento, impressão, pausa, retomada e parada. Ele aplica tolerância limitada de desvio de relógio (`±5 s`), impede regressões espúrias de fase, escreve progresso sanitizado no `stderr` (suprimível com `--quiet`) e grava observações locais consultáveis offline via `jobs list` e `jobs info`. Durante a escuta, captura passivamente diagnósticos push-only de armazenamento (`storage`) e sinal Wi-Fi (`network`) quando o firmware os publica em `print/report` ou `buried/report`.

Quando a impressora fica em ambiente escuro, `light on` e `light off` acionam o LED da câmara (`type: 3`) tanto em repouso quanto durante a impressão. Como é uma ação reversível e não afeta o movimento da impressora, o comando dispensa `--execute`, mas mantém `.device.lock`, consulta prévia (`light/query`) para evitar publicações redundantes e confirmação pós-ACK.

A câmera funciona em modo somente leitura primeiro. `camera snapshot` e `camera pipe` validam que a URL anunciada pelo MQTT aponta estritamente para `http://<ip-pareado>:18088/live/<token>`, desabilitam proxies e redirecionamentos e leem o fluxo HTTP-FLV diretamente. Nos testes após reinicialização completa da Kobra X, o firmware já entrega o stream direto sem exigir `video/startCapture`. Apenas quando a leitura direta falha (e `--no-start-capture` não foi passado) a CLI envia um único `video/startCapture` e tenta `video/stopCapture` na saída como limpeza de melhor esforço. Em `camera snapshot`, os bytes FLV validados vão para o `ffmpeg` via `stdin`, de modo que a URL com token nunca aparece em `argv`, logs ou exceções.

![Snapshot 1280x720 capturado localmente da Anycubic Kobra X com kobra-lan camera snapshot sobre HTTP-FLV](./camera-snapshot.jpg)

Para conferir o que está gravado na memória da impressora ou no trabalho atual, `files preview` consulta `file/fileDetails` via MQTT e extrai os PNGs embutidos em base64 usando apenas Python puro, sem depender de binários externos. O modo padrão (`--kind preview`) extrai o mapa de topo da mesa em `512×512` (`png_image`), enquanto `--kind thumbnail` extrai a renderização isométrica em `260×260` (`thumbnail`). Antes de gravar atomicamente, o código valida assinatura PNG, chunks `IHDR`/`IDAT`/`IEND`, CRCs, dimensões máximas (`4096×4096`) e teto de buffer descomprimido (`64 MiB`).

![Comparação lado a lado dos dois PNGs extraídos por kobra-lan files preview no firmware 2.0.2.8: vista de topo da mesa em 512x512 à esquerda e miniatura isométrica em 260x260 à direita](./file-previews.png)

## Matriz de qualificação real e limites do firmware

Todas as regras de compatibilidade ficam centralizadas em `kobra_lan/qualification.py`, separando o que está implementado e testado offline do que foi efetivamente observado em hardware real. Cada comando expõe flags como `hardware_start_validated`, `hardware_camera_validated`, `hardware_light_validated` e `hardware_preview_validated` para que scripts e agentes não confundam cobertura sintética com validação física.

| Alvo e firmware | Nível | Evidência observada em hardware |
| --- | --- | --- |
| Kobra X (`20030`), firmware `2.0.2.2` | `qualified` | Ciclo completo: descoberta SSDP, pareamento, `slots list`, upload, exclusão, `print start` em quatro cores e matriz de nove execuções, reimpressão, `print watch`, `pause`/`resume`/`cancel` e câmera com cold-start |
| Kobra X (`20030`), firmware `2.0.2.8` | `qualified` | Leitura (`doctor`, `status`, `slots list`, `files list`/`info`), `light status`/`on`/`off` com confirmação óptica, câmera (`status`/`snapshot`/`pipe`) e `files preview` (`512×512` e `260×260`); mutações de impressão aguardam rodada dedicada |
| Família LAN (`20024` a `20029`) | `experimental_readonly` | Opt-in via `--experimental-model` para Kobra 3, Kobra S1, Kobra 3 Max, Kobra 3 V2, Kobra 4 e Kobra S1 Max; permite apenas leitura (incluindo `slots list` para carretel único e ACE externo) e bloqueia mutações com saída `2` |

Na rodada de qualificação de `print start` na Kobra X (`2.0.2.2`), nove execuções reais cobriram `PLA High Speed` nos quatro slots integrados (`1` a `4`), remapeamento cruzado (`0=2, 1=1`), índices esparsos (`0=1, 2=3`), índice único não-zero (`2=3`), dois índices compartilhando o mesmo slot físico (`0=1, 1=1`, caso em que o firmware pulou nativamente todas as trocas desnecessárias de filamento), as três variações de flags isoladas de preparação em `0=1` (pulando nivelamento, rodando compensação de vibração em ~96 s e calibração de fluxo em ~138 s) e `PETG` no slot `4` (`0=4`). Combinações fora desse conjunto, como materiais mistos, múltiplos flags de calibração ativos ao mesmo tempo ou unidades ACE externas para início de impressão, continuam marcadas como `hardware_start_validated: false` ou são recusadas na validação.

As investigações diretas no firmware também registraram limites práticos que a CLI não tenta mascarar:

- Não foi encontrado nenhum endpoint LAN (HTTP nas portas `18910` e `18088` ou MQTT `file/*`) para baixar `.gcode` ou vídeos `.mp4` armazenados na impressora; o campo `fileKey` retornado em `listLocal` é apenas `md5(filename)`. Por isso, `files download` não existe.
- O firmware `2.0.2.2` publica `task_id: "-1"` e deixa `last_project` vazio tanto após conclusão normal quanto após cancelamento. Por isso, `print watch` e `jobs info` registram o resultado terminal como `unknown` em vez de supor sucesso.
- A inspeção estática do `AnycubicSlicerNext` mostrou que o cliente oficial nunca chama o campo `accountDeleteUrl` ao remover uma impressora; `printer remove` apaga apenas o perfil local e reporta `device_credentials_revoked: false`. Quando a impressora atinge o limite de clientes pareados, o provisionamento identifica o código `19002` e orienta o reset do modo LAN no painel.
- O comportamento do assistente de primeiro boot após um reset de fábrica não foi testado de forma destrutiva e permanece registrado como não verificado.

## Testes offline, empacotamento e plataformas

O repositório mantém 450 testes unitários offline distribuídos em 25 módulos em `tests/`, usando transportes sintéticos sem precisar da impressora conectada. A suíte cobre os parsers de SSDP, MQTT, HTTP-FLV e PNG, decodificação AES-128-CBC (com vetor independente gerado via OpenSSL), rejeição de certificado alterado antes do envio de credenciais, publicação atômica sob `KeyboardInterrupt`, concorrência de `.device.lock`, regras de qualificação e geração offline de completadores para `bash` (inclusive Bash 3.2), `zsh` e `fish`.

```sh title="Rodar a suíte offline no checkout local"
uv sync --locked
uv run --no-build python -m unittest discover -s tests
```

As dependências de desenvolvimento e CI ficam travadas por hash em `uv.lock` e `requirements-runtime.txt`, e o script `scripts/check_python.py` valida a instalação do pacote fora do checkout usando `--no-index --require-hashes --only-binary=:all:`. Para uso em servidor ou estação Linux, o fluxo de release no GitHub constrói um pacote `.deb` acompanhado de `SHA256SUMS` e só publica os artefatos depois de validar instalação, atualização, remoção e limpeza em containers descartáveis de Debian 13 e Ubuntu 24.04 (`amd64`).

Os exemplos acima usam `./kobra-lan` diretamente de um checkout da branch `main` (a partir do commit `bb287c7`), porque o pacote `.deb` publicado mais recente (`0.7.0`, instalado em `/usr/bin/kobra-lan`) ainda não inclui os recursos adicionados depois dessa release (`light`, `files preview`, qualificação no firmware `2.0.2.8` e `--experimental-model`). Ao usar o pacote `0.7.0`, troque `./kobra-lan` por `kobra-lan` nos comandos da base `0.7.0`.

```sh title="Verificar e instalar o pacote .deb publicado (baseline 0.7.0)"
sha256sum --check SHA256SUMS
sudo apt install ./kobra-lan-cli_0.7.0-1_all.deb
kobra-lan --version
```

No macOS (`arm64` com Python `>= 3.11`), o checkout local e o wheel contam com CI nativo (incluindo testes de completadores em `zsh` e Bash 3.2) e verificação LAN somente leitura (`doctor`, `status`, `slots list` e `camera status`) contra a Kobra X física. Operações de escrita no macOS, arquiteturas `x86_64` no Mac e Windows continuam fora da matriz qualificada até passarem por testes dedicados.
