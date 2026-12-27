---
title: "Vídeo local e telemetria para câmeras Motorola Nursery no Home Assistant"
summary: "Integração do Home Assistant no catálogo padrão do HACS construída a partir da engenharia reversa dos protocolos MagicP2P, telemetria TLS e FePe V3 da 5GenCare para entregar vídeo H.264/AAC local, controles por capacidade, detecções em tempo real e telemetria na LAN."
publishedAt: 2026-09-22
updatedAt: 2026-12-18
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - python
  - homelab
repos:
  - label: "motorola-nursery-ha"
    url: "https://github.com/eduardobittencourt/motorola-nursery-ha"
    status: "public"
updates:
  - date: 2026-12-18
    note: "Publicada a versão 0.8.2 adicionando timeout de 20 segundos para streams silenciosos, limitando o tempo de fechamento do túnel com fallback para abort e documentando o uso de Preload stream para abertura mais rápida do vídeo."
  - date: 2026-11-11
    note: "Publicada a versão 0.8.1 com compatibilidade para PIP1610HDCONNECT (incluindo controles PTZ inteiros anunciados pela câmera), handshake LAN curto de 92 bytes, pacotes ZIP enxutos para o HACS e ambientes de CI travados por hash."
  - date: 2026-11-01
    note: "Publicada a versão 0.8.0 com descoberta de controles por capacidade individual (incluindo eixos PTZ em vez de inferência por modelo) e controles de ajustes e canções de ninar também no modo LAN."
  - date: 2026-10-31
    note: "Publicadas as versões 0.6.0 e 0.7.0 adicionando telemetria local opt-in na TCP 2278 via F3 (X25519 + NaCl Box), suporte ao quinto campo opcional de metadados nas notificações da câmera e remoção de 16 sensores espelho duplicados."
  - date: 2026-10-27
    note: "Publicadas as versões 0.5.3 a 0.5.6 com redirecionamento de conta (-6), identificadores de dispositivo de 30 bytes e tratamento do ACK curto ok 0 dconn de 10 bytes confirmado em uma VM85CONNECT."
  - date: 2026-10-20
    note: "Integração aceita no catálogo padrão do HACS (0.5.1 e 0.5.2), cifra de vídeo movida para workers fora do event loop e carregamento inicial de telemetria e playlist em segundo plano para nunca travar o vídeo local."
  - date: 2026-09-27
    note: "Publicadas as versões 0.3.0 a 0.5.0 com sensores descobertos por capacidade, controles sob allowlist, player de 20 canções de ninar e canal persistente de detecção de movimento e som com motorola_nursery_event."
  - date: 2026-09-25
    note: "Publicada a versão 0.2.0 com login por código de seis dígitos na interface do HA, seleção de câmera, renovação sob demanda de credenciais e traduções em inglês e português do Brasil."
  - date: 2026-09-22
    note: "Publicada a versão 0.1.0 com a ponte local MagicP2P para RTSP e o relay FFmpeg sob demanda em H.264/AAC."
---

As babás eletrônicas Motorola Nursery baseadas na plataforma 5GenCare, como a VM65 Connect (`VM65CONNECT`), a PIP1610 HD Connect (`PIP1610HDCONNECT`) e a VM85 Connect (`VM85CONNECT`), prendem vídeo ao vivo, ajustes e alertas dentro do aplicativo da fabricante. A câmera roda um servidor RTSP interno na porta `6667`, mas não expõe essa porta diretamente na rede. Trazer a câmera para o Home Assistant exigiu fazer engenharia reversa do túnel MagicP2P local, buscar as credenciais pelo fluxo de código por e-mail da fabricante sem obrigar ninguém a capturar pacotes ou rodar proxy no celular e converter o áudio PCMA da câmera para AAC, permitindo reprodução nativa em HLS com som.

O resultado é o [motorola-nursery-ha](https://github.com/eduardobittencourt/motorola-nursery-ha), uma integração disponível no catálogo padrão do HACS (`v0.8.2`), voltada para Home Assistant `2026.9.3` ou superior com FFmpeg e `pynacl>=1.6.2`. Vídeo ao vivo e snapshots trafegam sempre pela rede local na porta TCP `77`. Telemetria, controles sob allowlist, canções de ninar e alertas de movimento e som usam canais TLS validados da fabricante por padrão e podem ser desviados para a rede local no modo experimental via FePe V3 (`F3`) na porta TCP `2278`.

## Arquitetura e isolamento de transportes

O arquivo `__init__.py` gerencia o ciclo de vida de cada entrada e separa vídeo local, sessão de conta e dados da câmera em fluxos independentes. As consultas iniciais de telemetria e playlist rodam em segundo plano para que respostas lentas da nuvem nunca atrasem a inicialização da câmera, e quedas na nuvem não derrubam o vídeo local.

![Arquitetura da integração Motorola Nursery no Home Assistant mostrando vídeo local MagicP2P na TCP 77, login e telemetria padrão em TLS nas portas 3388 e 2288 e modo local opcional F3 na TCP 2278](./architecture.svg)

| Caminho | Destino | Módulos | Papel |
| --- | --- | --- | --- |
| Vídeo local | Câmera `TCP 77` até RTSP interno `6667` | `protocol.py`, `bridge.py`, `transcoder.py`, `camera.py` | Túnel MagicP2P, ponte RTSP em loopback e relay FFmpeg sob demanda |
| Conta e setup | `*.moto.5gencare.com` `TCP 3388` (TLS) | `cloud.py`, `auth.py`, `config_flow.py` | Login por código de e-mail, rotação de sessão, lista de câmeras e renovação |
| Dados padrão | Servidor roteado `TCP 2288` (TLS) | `telemetry.py`, `coordinator.py`, `events.py` | Polling de 60 s, escritas sob allowlist, playlists e detecções em push |
| Dados locais (LAN) | Câmera conectando na `TCP 2278` do HA | `f3.py`, `local.py` | Listener local opcional com X25519 + NaCl Box e o mesmo parser de telemetria |

Ao descarregar a integração, o Home Assistant cancela tarefas pendentes, listeners em loopback, conexões remotas, peers locais e processos FFmpeg ativos para não deixar streams órfãos após recarregamentos.

## Engenharia reversa dos protocolos 5GenCare

Grande parte do desenho da integração nasceu de sondagens iterativas em uma Motorola Nursery VM65 Connect física (`VM65CONNECT`, hardware `V1.2.03`, firmware `V1.6.37`), cruzando casos de borda com o comportamento LAN nativo do cliente Android `2.2.18` e validando os ajustes depois em uma VM85 Connect (`VM85CONNECT`) e em uma PIP1610 HD Connect (`PIP1610HDCONNECT`). Nenhum APK, binário da fabricante ou captura bruta vai para o repositório; cada camada de protocolo é uma implementação independente em Python coberta por vetores sintéticos.

### Becos sem saída nas sondagens locais de telemetria

Assim que o vídeo local pelo MagicP2P funcionou, a primeira tentativa de tirar temperatura e sinal Wi-Fi da nuvem sondou serviços diretamente atrás do túnel na TCP `77` (em 9 de outubro de 2026, testes somente leitura na `VM65CONNECT V1.6.37`):

- Requisições RTSP `GET_PARAMETER` autenticadas para `temperature_reading` e `wifi_signal` devolviam `200 OK` com corpo vazio.
- Abrir túnel para a porta HTTP interna `9090` alcançava um serviço ativo dentro da câmera, mas todos os caminhos testados, inclusive getters de temperatura estilo Hubble, respondiam `404` ou estouravam timeout.
- Vários handshakes no túnel retornavam `ok 0 dconn` seguidos imediatamente de reset ou EOF, mostrando que a autenticação do túnel sozinha não garante que exista um serviço utilizável atrás da porta interna.

Sem uma API local de telemetria nesses serviços, o suporte inicial de sensores e controles entrou pelo canal TLS da fabricante na porta `2288`, e o modo local só saiu mais tarde ao interceptar a própria conexão de saída da câmera na porta `2278`.

### Protocolo de controle, pegadinhas de valores e o falso PTZ

No canal de controle, as mensagens são linhas ASCII terminadas em LF. Autenticar com `app <owner-id> <magic-token>` devolve `app 1 OK` (sem chamar `v3_session` nem rotacionar o token da conta), e conexões ociosas usam keepalive `ping`/`pong` (o app chega a responder `pong` com `pang`). A consulta `caplist` devolveu 43 capacidades na `VM65CONNECT V1.6.37`, cada uma com cinco campos: nome, marcador de acesso (`w` para gravável), tipo, mínimo e máximo. Leituras em lote usam `get <quantidade> <nomes...>` e escritas usam `set <nome> <valor>`.

Testes reais de leitura e escrita reversível na câmera e comparação com o aplicativo revelaram várias peculiaridades:

- `temperature_reading` chega como inteiro com sinal em décimos de °C (`-200` a `500`), enquanto os limites `temperature_low` e `temperature_high` usam °C inteiros.
- `wifi_signal` informa percentual de qualidade (`0` a `100`), não RSSI em dBm.
- `night_vision` usa `0` para desligado, `1` para ligado e `2` para automático, diferente do mapeamento de câmeras Hubble.
- Os índices `0` a `3` de `video_bitrate` correspondem a `160`, `480`, `640` e `1000 kbit/s`.
- `set existsongs 1` lista 20 arquivos MP3 embutidos, tocados via `set playing <nome>` e parados com `set audio_control 0`. Já o getter de microSD usado pelo app retornou apenas campos de áudio sem dados de armazenamento, por isso entidades de cartão ficaram de fora.

A maior armadilha foi o PTZ. As primeiras versões (`0.4.0`) expunham botões de pan/tilt na `VM65CONNECT` porque a câmera respondia aos comandos direcionais. Olhando de perto as respostas e comparando fotos antes e depois, apareceu o erro: a `VM65CONNECT` nem anunciava `pan`, `tilt` ou `ptz` no `caplist`, comandos direcionais devolviam `stop`, `origin` devolvia `0` e o enquadramento não mudava nada. A partir da `0.8.0`, botões PTZ só são criados quando capacidades graváveis individuais aparecem no `caplist`, e confirmações falsas são rejeitadas. O movimento real foi validado depois na `PIP1610HDCONNECT`, que anuncia `pan`, `tilt` e uma capacidade `ptz` inteira.

### Divergências entre modelos na `VM85CONNECT`

Quando um proprietário de `VM85CONNECT` (`V1.6.45`) testou a integração na [issue #18](https://github.com/eduardobittencourt/motorola-nursery-ha/issues/18#issuecomment-6452538946), duas premissas tiradas da `VM65CONNECT` falharam logo de cara:

1. Na `0.5.5`, o `v3_dlist` devolveu um identificador de dispositivo de 30 bytes que era rejeitado porque a validação tratava `20` como teto. Conferindo o algoritmo v1 do Android `2.2.18`, ficou claro que `20` é apenas a largura mínima de preenchimento (`%-20s`), não um limite de corte. Aceitar até 30 bytes sem truncar reproduziu exatamente os vetores nativos de `SID` para IDs de 20 e 30 bytes.
2. Na `0.5.6`, o handshake local na TCP `77` travava porque a `VM65CONNECT` envia `ok 0 dconn`, espaço, o eco do `SID` de 78 bytes e um delimitador antes de começar a cifra, enquanto a `VM85CONNECT` para nos dez bytes `ok 0 dconn` e fica esperando a primeira requisição RTSP, exatamente como a comparação insensível a maiúsculas de dez bytes no cliente Android `2.2.18`. Aceitar os dez bytes imediatamente e descartar um eco opcional de `SID` na leitura destravou o vídeo ao vivo da `VM85CONNECT` (cruzando também com a pesquisa pública do caminho WEB2 relay em [Paradox101/motorola-babycam-ha-bridge](https://github.com/Paradox101/motorola-babycam-ha-bridge/blob/main/research/docs/magic-web2-protocol.md)).

### Decifrando a sessão de saída FePe V3 (`F3`)

Com as portas locais atrás do MagicP2P esgotadas, o caminho para tirar a telemetria da nuvem passou a ser falar o próprio protocolo FePe V3 que a câmera abre na TCP `2278`. A análise da saudação de 72 bytes mostrou que sua máscara XOR fixa é uma constante pública: os primeiros 72 bytes do P-array do Blowfish. Por baixo da máscara vêm um cabeçalho de 16 bytes com `V3\0\0` em deslocamento aleatório, uma chave pública X25519 efêmera e um nonce de 24 bytes. Depois que a câmera ecoa o cabeçalho e o nonce com sua chave pública, o servidor entrega uma tabela rotativa aleatória de 1024 bytes cifrada em NaCl `Box`.

Dois outros achados permitiram rodar tudo localmente sem depender de nuvem:

- O registro da câmera não exige sessão ativa na nuvem nem captura de bootstrap: enviar um relógio UTC gerado no formato do `date` do BusyBox junto com o identificador salvo do dispositivo nos dois campos de setup MagicP2P completa a inicialização localmente.
- Notificações `sounddetect2` enviadas pela própria câmera na `VM65CONNECT V1.6.37` traziam um quinto campo opaco de metadados (uma dica de upload) ausente no canal da nuvem. O `local.py` valida o token da câmera, aceita e descarta essa dica limitada sem expô-la, responde `notify 1 1` e encaminha o evento normalizado de quatro campos para o mesmo parser.

Nos testes com a WAN da câmera bloqueada no roteador, o modo local leu todos os 24 campos da allowlist através de polls de 60 segundos, reconexões de socket e recarregamentos do Home Assistant, validou todas as 16 configurações não-áudio (com mudança visível na imagem para inversão, brilho e visão noturna) e conferiu os volumes 2 e 3 das canções de ninar acompanhando a subida do sinal AC do microfone durante ruído branco e a queda após parar a reprodução.

## Vídeo local: túnel MagicP2P, RTSP em loopback e relay FFmpeg

A abertura do vídeo começa em `protocol.py`. A partir do ID de usuário de 32 bits, do identificador do dispositivo (3 a 30 bytes) e do token MagicP2P (3 a 27 bytes), `generate_sid` monta uma chave de 32 bytes respeitando as larguras mínimas nativas de preenchimento (`20` e `27` bytes), calcula um HMAC-SHA256 sobre o identificador da câmera e produz um `SID` v1 de 78 bytes em minúsculas. `build_handshake` envia o pedido LAN nativo de 92 bytes na TCP `77`:

```text
888 06667 078 <sid-de-78-bytes>
```

Assim que os dez bytes `ok 0 dconn` chegam, `MagicP2PTunnel` libera o encaminhamento RTSP imediatamente e remove qualquer eco opcional de `SID` sob demanda na leitura, mesmo quando o eco e o prefixo da cifra chegam fragmentados ou agrupados no mesmo pacote TCP. A primeira resposta decodificada tem limite de oito segundos (`CONNECT_TIMEOUT`) para liberar handshakes travados, e streams já estabelecidos aplicam um timeout de inatividade de 20 segundos (`STREAM_IDLE_TIMEOUT`) para impedir que uma câmera que perdeu energia ou Wi-Fi sem fechar o TCP prenda um slot do `RtspBridge` indefinidamente. O fechamento do túnel também limita `wait_closed()` a oito segundos e chama `transport.abort()` se um peer inativo travar o encerramento gracioso.

Depois do handshake, `MagicCipher` mantém estados independentes de envio e recepção inicializados por um prefixo aleatório (`len(token) + 1` bytes) enviado antes do primeiro payload de cada direção. A transformação dos blocos roda em workers fora do event loop, protegida por `asyncio.Lock` por direção e `asyncio.shield` contra cancelamentos, evitando travar o Home Assistant ou corromper o estado da cifra no meio de um cancelamento.

Dois listeners privados em loopback ligam o túnel ao componente nativo `stream` do Home Assistant:

1. `RtspBridge` (`bridge.py`) escuta em `127.0.0.1` em uma porta efêmera (com limite de quatro conexões simultâneas via `asyncio.Semaphore`), traduzindo RTSP convencional sobre TCP diretamente para o `MagicP2PTunnel`.
2. `FfmpegRelay` (`transcoder.py`) escuta em uma segunda porta HTTP efêmera em `127.0.0.1`, sob um caminho aleatório de 24 bytes (`/<token>.ts`), e só inicia o FFmpeg quando há cliente assistindo.

Como a câmera entrega vídeo H.264 com áudio PCMA rejeitado por players HLS, o relay copia os quadros de vídeo sem recodificar e converte o áudio para AAC mono sob demanda:

```sh title="Pipeline FFmpeg iniciado sob demanda pelo transcoder.py"
ffmpeg -hide_banner -loglevel error -nostdin \
  -rtsp_transport tcp -i rtsp://127.0.0.1:<porta_bridge>/... \
  -map 0:v:0 -map 0:a:0? \
  -c:v copy -c:a aac -ac 1 -ar 16000 -b:a 48k \
  -f mpegts -mpegts_flags +resend_headers -muxdelay 0 pipe:1
```

Os clientes compartilham o fluxo gerenciado pelo Stream nativo do Home Assistant, entregando snapshots e reprodução HLS com áudio sem precisar de go2rtc nem add-on WebRTC separado. Ativar **Preload stream** nas configurações da entidade da câmera mantém a conexão pronta para abertura mais rápida e permite que o Home Assistant reconecte automaticamente depois de uma queda da câmera.

## Login por conta, entidades e detecções em tempo real

Ao configurar por **Configurações > Dispositivos e serviços > Adicionar integração > Motorola Nursery**, `cloud.py` abre uma conexão TLS validada em `9.moto.5gencare.com:3388`, gera uma identidade de cliente alfanumérica de 32 caracteres em maiúsculas, solicita o código de seis dígitos via `v3_otp`, autentica com `v3_loginset`, lê os registros de sete campos por câmera em `v3_dlist`, deriva o token local de RTSP (`SHA-1` do magic token concatenado com a senha RTSP compartilhada do aplicativo) e pede o IP local ou hostname da câmera. O cliente valida campos ASCII sem espaços (`atom`) e segue respostas de roteamento `-6 <host-fabricante>` por até dois saltos, desde que o destino corresponda a `*.moto.5gencare.com`.

A retomada de sessão (`v3_session`) rotaciona o token a cada chamada e invalida o anterior, por isso o novo valor é gravado na entrada de configuração antes do pedido seguinte. O código de seis dígitos nunca é salvo. Se uma conexão local de vídeo falhar em uma entrada vinculada à conta, a renovação de credenciais roda de forma serializada com intervalo mínimo entre tentativas; desconexões normais de visualizadores locais não disparam renovação, e uma recusa isolada do RTSP interno também não. Sessões rejeitadas abrem o fluxo padrão de reautenticação do Home Assistant sem disparar novos e-mails automaticamente.

A integração cria entidades em nove plataformas (`camera`, `sensor`, `binary_sensor`, `number`, `select`, `switch`, `button`, `media_player` e `event`) apenas a partir das capacidades e limites anunciados pela própria câmera:

| Plataforma | Entidades expostas | Detalhes |
| --- | --- | --- |
| `camera` | Vídeo ao vivo e snapshots | Túnel MagicP2P local + relay FFmpeg H.264/AAC |
| `sensor` | Temperatura (°C), sinal Wi-Fi (%), bitrate somente leitura (quando não há controle de qualidade anunciado) | Polling único a cada 60 s; não rotaciona a sessão da conta |
| `binary_sensor` | Movimento detectado, Som detectado | Pulso de 10 segundos com timestamp `last_detected` |
| `event` | Movimento, Som | Emite `detected` a cada notificação, mesmo dentro dos 10 segundos |
| `select` | Visão noturna (`off`/`on`/`auto`), anti-cintilação (`50`/`60 Hz`), qualidade (`160`/`480`/`640`/`1000 kbit/s`), modo de zona de movimento | Opções seguem os limites informados pela câmera |
| `number` | Brilho, volume do alto-falante, sensibilidade de movimento/som, limites de temperatura mínima/máxima | Validados contra as faixas anunciadas |
| `switch` | Inversão de imagem, alertas de temperatura baixa/alta, ativação das quatro zonas de movimento | Toda escrita faz leitura de confirmação antes de atualizar o estado no HA |
| `button` | Pan/tilt direcional e origem | Criados só quando as capacidades graváveis individuais aparecem, nunca por nome de modelo |
| `media_player` | Canções de ninar integradas (20 faixas nas câmeras testadas), parada e volume | Playlist carregada fora da telemetria, sem tocar áudio durante a descoberta |

Todos os comandos graváveis passam por uma allowlist explícita. Atualização de firmware, reset ou reinicialização, formatação de cartão, shell de depuração, envio ou exclusão de músicas e comandos arbitrários permanecem bloqueados no código.

No transporte padrão em nuvem, `events.py` mantém uma conexão TLS persistente na porta `2288` para receber movimento e som sem esperar pelo polling de 60 segundos. O listener responde aos keepalives `ping`/`pong`, reconecta com backoff limitado, valida as notificações de quatro campos (`notify <token> <tipo> <id-evento>`) contra o token da câmera, mapeia `sounddetect` e `sounddetect2` para `sound` e elimina duplicatas com um buffer circular de 128 entradas. Além dos sensores binários e entidades de evento nativas, cada detecção dispara `motorola_nursery_event` no barramento do Home Assistant contendo apenas o identificador do dispositivo, `event_type` (`motion` ou `sound`) e o horário, sem URLs de mídia, nomes de arquivo nem tokens:

```yaml title="Automação no Home Assistant encaminhando alertas de movimento ou som"
alias: Alerta da câmera do quarto
trigger:
  - trigger: event
    event_type: motorola_nursery_event
    event_data:
      event_type: motion
  - trigger: event
    event_type: motorola_nursery_event
    event_data:
      event_type: sound
action:
  - action: notify.mobile_app_celular
    data:
      title: Câmera do quarto
      message: "Detectado: {{ trigger.event.data.event_type }}."
```

## Modo experimental de telemetria local (F3 na TCP 2278)

Enquanto o vídeo na TCP `77` já é sempre local, as leituras, controles e detecções padrão ainda passam pela porta `2288` da fabricante. Como é a câmera quem abre essa conexão de saída para a porta TCP `2278`, alcançar o IP da câmera pela LAN não basta para assumir o canal.

Ao ativar **Reconfigurar > Usar leituras locais das entidades**, o módulo `local.py` sobe um listener compartilhado na porta TCP `2278` do Home Assistant e registra as credenciais já salvas da câmera sem criar sessão na nuvem. No roteador, entra uma regra de DNAT desviando apenas o tráfego de saída da câmera na TCP `2278` para o host do Home Assistant na porta `2278`, acompanhada de source NAT quando o tráfego de retorno do HA iria direto pela mesma sub-rede sem passar novamente pelo gateway.

O módulo `f3.py` negocia a saudação mascarada de 72 bytes com X25519 (prazo de 10 segundos) e a troca da tabela rotativa em NaCl `Box`, entregando o socket ao `LocalPeer` (prazo de 30 segundos para registro e setup). A partir daí, `LocalPeer` autentica a câmera contra as credenciais salvas e multiplexa heartbeats, detecções espontâneas, polling de 60 segundos, ajustes sob allowlist e canções de ninar pelo mesmo parser `TelemetryClient` do modo em nuvem. Se a câmera desconectar, a disponibilidade e o cache de capacidades são invalidados imediatamente preservando os IDs das entidades. Erros de enquadramento encerram o peer para evitar dessincronização entre pedidos e respostas, enquanto uma resposta inválida de playlist totalmente consumida tenta novamente sem derrubar leituras nem detecções.

Esse modo impõe dois limites claros de segurança e operação:

- O NaCl `Box` protege e autentica a entrega inicial da tabela de 1024 bytes, mas a cifra rotativa (`F3Cipher`) usada depois não autentica cada comando individualmente. A porta TCP `2278` precisa ficar restrita à rede da câmera e nunca deve ser exposta à internet.
- O modo local não tem fallback para a nuvem e desativa a renovação automática de credenciais. Se um reset da câmera ou revinculação de conta trocar as credenciais, é preciso refazer o login manualmente.

## Experimento em andamento: pareamento local por QR sem nuvem

O modo LAN na porta `2278` tira a telemetria em execução dos servidores da Motorola, mas na prática a câmera ainda depende de acesso à internet. Nos testes offline com a `VM65CONNECT`, o firmware continuou fazendo probes para um IP público fixo e consultando serviços externos de inicialização; quando essas checagens falham em uma rede local comum sem WAN, a câmera pode repetir descoberta DHCP, derrubar a mídia local ou se recusar a concluir um boot a frio até a internet voltar.

Uma frente experimental na branch [feat/local-pairing-beta](https://github.com/eduardobittencourt/motorola-nursery-ha/tree/feat/local-pairing-beta) (`0.9.0b6`) tenta remover tanto a conta Motorola quanto essa última dependência de internet. Em vez de fazer login na 5GenCare, o Home Assistant gera credenciais locais novas, exibe um QR code de pareamento Wi-Fi direto no fluxo de configuração (usando tema claro para a lente ler preto no branco) e abre três listeners restritos ao IP RFC1918 reservado da câmera em `bootstrap.py`:

| Porta | Ciclo de vida | Papel no provisionamento local |
| --- | --- | --- |
| `TCP 3378` | Janela de 10 minutos | Recebe o registro F3 `dreg` da câmera durante a leitura do QR |
| `TCP 4400` | Execução contínua | Fornece o relógio UTC de inicialização no formato `date` do BusyBox (`%m%d%H%M%Y.%S`) |
| `TCP 40280` | Pareamento e execução | Respondedor HTTP-DNS restrito do SDK, resolvendo apenas o seletor `<ip-ha>.5gencare.com` sem consultas externas |

Com registros locais de DNS na LAN apontando `<ip-ha>.5gencare.com` e `<ip-ha>.5gencare.com.lan` para o Home Assistant, a câmera pareada localmente conecta direto no HA na `TCP 2278`, dispensando o DNAT no roteador. A branch também traz um fluxo local de **Trocar Wi-Fi** que reaproveita as chaves salvas sem recriar a entrada nem perder os IDs das entidades.

Em uma `VM65CONNECT` física, essa beta já concluiu pareamento por QR com credenciais novas, leituras locais e vídeo H.264/AAC, e chegou a recuperar um boot a frio com WAN bloqueada quando a rede respondeu localmente ao probe de conectividade para IP público. Ainda existem barreiras de firmware impedindo um modo 100% offline pronto para qualquer LAN comum:

- O probe de conectividade para IP público fixo no firmware ainda precisa receber resposta na rede; sem esse retorno, a câmera se considera offline e pode interromper os serviços locais.
- O SDK também pode enviar consultas HTTP-DNS na `TCP 40280` direto para endereços IP públicos de resolvedores, o que overrides comuns de DNS não interceptam. Redirecionar esse tráfego para o listener do HA ainda depende de regra externa no roteador preservando o IP de origem da câmera.
- A reconexão limpa do canal local após recarregar a integração sem internet, além de testes em outros modelos e operação offline prolongada, seguem em aberto.

Se você quiser ajudar a fechar essa ponta, testar em outro modelo Motorola Nursery ou investigar as checagens de conectividade do firmware, issues e pull requests em [motorola-nursery-ha](https://github.com/eduardobittencourt/motorola-nursery-ha) na branch `feat/local-pairing-beta` são bem-vindos.

## Compatibilidade em hardware e limites conhecidos

Cada linha abaixo registra apenas o que foi testado em unidades físicas; testes sintéticos de protocolo não ampliam a compatibilidade de modelos:

| Modelo | Firmware | Escopo confirmado em hardware |
| --- | --- | --- |
| `PIP1610HDCONNECT` (HW V1.0) | `V1.2.15` | Login por código de e-mail, snapshot e HLS local em H.264/AAC, temperatura e Wi-Fi, eventos de movimento e som, ajustes anunciados, canções de ninar/volume e controles direcionais de pan/tilt (capacidade `ptz` inteira) |
| `VM65CONNECT` (HW V1.2.03) | `V1.6.37` | Login por código de e-mail, snapshot e HLS local em H.264/AAC, temperatura e Wi-Fi, eventos de movimento e som, ajustes anunciados e modo LAN local com leituras, movimento, controles e canções de ninar |
| `VM85CONNECT` | `V1.6.45` | Relato de proprietário confirmando setup por conta, conexão local e vídeo ao vivo na [issue #18](https://github.com/eduardobittencourt/motorola-nursery-ha/issues/18#issuecomment-6452538946) (checagem inicial de temperatura e movimento; áudio, controles graváveis e uso prolongado seguem sem validação) |

Alguns limites permanecem abertos por projeto ou falta de evidência em hardware:

- Não há descoberta automática de IP na rede; o endereço fixo ou hostname da câmera é informado na configuração ou reconfiguração.
- Áudio bidirecional (talkback) não é integrado, e os campos de microSD usados pelo aplicativo oficial não retornaram dados na `VM65CONNECT` testada.
- No modo LAN local, leituras, movimento, ajustes e canções de ninar com WAN bloqueada foram exercitados na `VM65CONNECT`, mas detecção de som offline (no ensaio, o alerta de som chegou logo após o fim do bloqueio de WAN), boot a frio sem internet, operação prolongada offline e PTZ físico via LAN ainda não foram validados.
- Expiração de sessão em longo prazo, recuperação após troca real de credenciais, compartilhamento de conta, uso simultâneo com o app ou múltiplas instâncias do HA e outras regiões da fabricante continuam sem verificação.

## Suíte de testes offline e disciplina de CI

O repositório reúne 351 casos coletados em pytest distribuídos em 15 módulos sob `tests/`, rodando exclusivamente com peers sintéticos, listeners em loopback e endereços reservados de documentação, sem acessar servidores da Motorola, enviar e-mails ou tocar hardware real. A suíte cobre os caminhos de ACK curto e longo do MagicP2P, IDs de 30 bytes, prefixos de cifra fragmentados, timeouts de stream silencioso e fechamento limitado de túnel, redirecionamentos `-6` no OTP, handshakes F3 e desconexões por enquadramento malformado, retirada dinâmica de capacidades, isolamento de falhas de nuvem mantendo o vídeo local ativo e limpeza completa no unload.

A CI reproduz dois ambientes inteiramente travados por hash em Linux x86-64 com Python `3.14.8` ou superior (`requirements-test-current.lock` e `requirements-test-minimum.lock`), instalando apenas wheels com exceção de dois pacotes com código-fonte verificado por hash (`mock-open` e `pyric`) e isolamento de build desabilitado:

```sh title="Instalar o ambiente atual travado por hash e rodar todas as verificações"
python3.14 -m venv .venv
.venv/bin/python -m pip install --require-hashes --only-binary=:all: -r requirements-test-build.lock
.venv/bin/python -m pip install --require-hashes --only-binary=:all: \
  --no-binary=mock-open,pyric --no-build-isolation -r requirements-test-current.lock
.venv/bin/python -m pip check
.venv/bin/ruff check custom_components tests scripts
.venv/bin/ruff format --check custom_components tests scripts
.venv/bin/bandit -q -r custom_components/motorola_nursery scripts
.venv/bin/coverage run -m pytest -q
.venv/bin/coverage report --fail-under=80
```

As releases empacotam arquivos ZIP contendo apenas a integração para o HACS, e pull requests externos executam análise estática em um fluxo aprovado pelo mantenedor para manter credenciais de scanner isoladas do código de colaboradores.
