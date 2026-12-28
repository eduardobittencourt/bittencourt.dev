---
title: "Vídeo local e em nuvem para câmeras Tuya no Home Assistant"
summary: "Integração em Python puro para Home Assistant no catálogo padrão do HACS, validada em câmeras como a Positivo Smart Câmera Wi-Fi com Bateria e a babá eletrônica Maxi-Cosi See Pro, falando sinalização LAN cifrada Tuya 3.3 e 3.4, mídia AES/KCP, despertar via MQTT e WebRTC."
publishedAt: 2026-12-27
updatedAt: 2026-12-27
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - python
  - homelab
repos:
  - label: "tuya-camera-ha"
    url: "https://github.com/eduardobittencourt/tuya-camera-ha"
    status: "public"
updates:
  - date: 2026-12-27
    note: "Adicionada a remoção automática de dispositivos obsoletos do registro do Home Assistant ao atualizar a conta, além de permitir excluir manualmente câmeras que saíram da configuração mantendo bloqueadas as que seguem ativas."
  - date: 2026-12-21
    note: "Publicada a versão 0.5.1 restaurando reprodução WebRTC direta com áudio PCMU ou PCMA mono em 8 kHz em câmeras LAN persistentes, mantendo o relay FFmpeg em AAC em paralelo para HLS e gravações."
  - date: 2026-12-21
    note: "Publicada a versão 0.5.0 com mídia LAN no protocolo 3.4 e sinalização persistente na TCP 6668, normalização conservadora de SPS H.264 Main Level 5.1 para 3.1, entidades de PTZ e babá eletrônica, snapshots mais rápidos em câmeras a bateria 3.3 com janela de três segundos para telemetria, correção de escala da bateria e contadores de atividade."
  - date: 2026-10-26
    note: "Publicada a versão 0.4.0 (após 0.4.0b1 e 0.4.0b2) migrando sinalização LAN, mídia AES/KCP, despertar MQTT e WebRTC para tarefas em Python puro, removendo o binário Go e o IPC em loopback, travando o commit compatível do aiortc para PyAV 19 e renomeando o domínio para tuya_camera."
  - date: 2026-10-23
    note: "Publicada a versão 0.3.4 com sinalização LAN nativa no protocolo 3.3 e mídia AES/KCP, correção do relógio H.264 e áudio PCM16 em 8 kHz, remoção do add-on avulso e gateway ONVIF e entrada no catálogo padrão do HACS."
  - date: 2026-10-12
    note: "Publicada a versão 0.3.3 corrigindo o registro de sensores locais e entregando controles e telemetria LAN guiados por schema sem fallback para nuvem."
  - date: 2026-10-05
    note: "Publicadas as versões 0.3.0 a 0.3.2 substituindo add-on, ONVIF e MediaMTX por uma integração gerenciada, sondagem limitada de snapshots no FFmpeg e descoberta de manifesto único no HACS."
  - date: 2026-09-26
    note: "Início do projeto como add-on do Home Assistant e ponte em Go expondo câmeras móveis Tuya via ONVIF e RTSP."
---

Muitas câmeras Wi-Fi compatíveis com Tuya Smart e Smart Life, como a Positivo Casa Inteligente Smart Câmera Wi-Fi com Bateria (`11188736`) e a babá eletrônica Maxi-Cosi See Pro, prendem vídeo ao vivo e ajustes dentro do aplicativo da fabricante. Elas não oferecem ONVIF, e integrá-las ao Home Assistant costumava exigir criar um projeto no Tuya Developer Portal, copiar IDs e chaves locais na mão ou empilhar add-ons separados, MediaMTX e gateways ONVIF para conseguir um vídeo instável e sem som.

O [tuya-camera-ha](https://github.com/eduardobittencourt/tuya-camera-ha) resolve isso como uma integração em Python puro no catálogo padrão do HACS (`v0.5.1`). Ela pede Home Assistant `2026.9` ou superior em Linux com FFmpeg, `tinytuya==1.22.0`, `paho-mqtt>=2.1.0` e um commit imutável do `aiortc` fixado para compatibilidade com PyAV 19. O login é feito pela interface do Home Assistant com a conta Tuya Smart ou Smart Life; a partir daí, a integração descobre as câmeras, fala sinalização LAN cifrada e mídia AES/KCP nos protocolos `3.3` e `3.4` quando suportados, acorda modelos a bateria via MQTT e expõe câmeras nativas junto com controles locais guiados por schema.

## Do add-on com ponte em Go à integração em Python puro

Entre setembro e dezembro de 2026, o projeto passou por três desenhos até chegar à estrutura atual:

| Fase | Versões | Arquitetura de execução |
| --- | --- | --- |
| Add-on avulso | Protótipo inicial (2026-09-26) | Add-on do Supervisor, ponte de mídia em Go e gateway ONVIF/MediaMTX |
| Binário Go gerenciado | `0.3.0b1` a `0.3.4` | Integração baixando binários Go travados por checksum (Linux amd64/AArch64), RTSP privado em loopback, relay FFmpeg e IPC HTTP para DPs locais |
| Python puro | `0.4.0b1` a `0.5.1` | Toda sinalização, mídia AES/KCP, despertar MQTT e WebRTC rodam em tarefas asyncio dentro de `custom_components/tuya_camera`, distribuídas em um único ZIP pelo HACS |

Remover o executável Go na `0.4.0` eliminou builds por arquitetura, verificação de binário na inicialização e o salto de IPC em loopback entre as entidades Python e o socket LAN em Go. Uma única conexão `LanSignaling` em Python passou a cuidar tanto dos controles DP quanto da negociação de mídia, deixando o FFmpeg restrito à decodificação de snapshots e à adaptação de stream sob demanda. No mesmo ciclo, o domínio e o pacote mudaram de `tuya_camera_bridge` para `tuya_camera` (`tuya_camera.zip`).

## Arquitetura e isolamento de transportes

O arquivo `__init__.py` cria um `MediaRuntime` (`media/runtime.py`), um `FfmpegRelay` (`transcoder.py`) e um `LocalCamera` (`lan.py`) por câmera descoberta na entrada da conta. Login e descoberta passam pelo cliente `tuya-mobile` embutido (`api.py`), que usa a senha da conta uma única vez na autenticação e guarda apenas os tokens de sessão (`sid`, `ecode`, `uid`) e os metadados de provisionamento na entrada privada do Home Assistant.

![Arquitetura da integração Tuya Camera no Home Assistant mostrando sinalização LAN nos protocolos 3.3 e 3.4 na TCP 6668, mídia UDP AES/KCP, login e despertar via nuvem Tuya com MQTT e aiortc, e caminhos paralelos de WebRTC direto via RTSP e relay FFmpeg em AAC](./architecture.svg)

| Caminho | Destino | Módulos | Papel |
| --- | --- | --- | --- |
| Conta e provisionamento | API HTTPS móvel regional da Tuya | `api.py`, `region.py`, `vendor/tuya_mobile` | Login por namespace do app (`Tuya Smart` ou `Smart Life`), descoberta de câmeras, chave local e schema DP |
| Sinalização e mídia LAN | Câmera `TCP 6668` + `UDP` | `media/lan.py`, `media/crypto.py`, `media/kcp.py` | Enquadramento `3.3`/`3.4`, negociação de chave de sessão, SDP/STUN ICE, UDP com HMAC-SHA1 e remontagem KCP |
| Controles e telemetria locais | `TCP 6668` compartilhada ou TinyTuya | `lan.py`, `entity.py`, plataformas | Descoberta de DPs por schema, comandos sob allowlist e estado estritamente local |
| Despertar e WebRTC em nuvem | MQTT Tuya `TLS 8883` + STUN/TURN | `media/cloud.py` | Despertar de câmeras dormindo, WebRTC trickle-ICE com `aiortc` e canal de dados `fmp4Stream` para H.265 |
| Reprodução em loopback | RTSP e HTTP em `127.0.0.1` | `media/rtsp.py`, `media/h264.py`, `transcoder.py`, `camera.py` | RTSP direto H.264/G.711 para WebRTC e relay FFmpeg MPEG-TS em AAC paralelo para HLS e gravações |

Ao descarregar a integração ou desligar o Home Assistant, `RuntimeData.stop()` cancela tarefas próprias, fecha sockets e listeners em loopback e encerra grupos de processos FFmpeg. Quando o último leitor sai de um `MediaSource`, o fechamento termina até o fim mesmo se a tarefa chamadora for cancelada, evitando que o próximo pedido reutilize uma sessão pela metade. Desde 27 de dezembro de 2026 (`main`), atualizar a conta também limpa do registro de dispositivos do Home Assistant as câmeras removidas ou repareadas no app Tuya e libera a exclusão manual de dispositivos obsoletos sem permitir apagar câmeras ainda ativas.

## Sinalização LAN cifrada, mídia AES/KCP e entidades DP

Na configuração, a integração procura câmeras nas categorias `sp` e `dghsxj` (sondando dispositivos sem categoria com `smartlife.m.rtc.config.get`) e resolve o IPv4 privado de cada unidade na rede local pelo scanner UDP do TinyTuya ou por correspondência exata de MAC em `/proc/net/arp`. O módulo `lan.py` aceita apenas endereços IPv4 RFC1918, recusando nomes DNS, endereços WAN, loopback e endpoints de metadados.

### Protocolos 3.3 e 3.4 na porta TCP 6668

Os módulos `media/lan.py` e `media/crypto.py` falam o enquadramento `0x55AA` / `0xAA55` da Tuya na porta TCP `6668` com payloads AES-ECB (o formato fixo exigido pelo firmware das câmeras):

- O protocolo `3.3` cifra os quadros diretamente com a chave local estática de 16 bytes e verifica integridade por CRC32. Como chave estática e CRC não impedem replay de pacotes, câmeras `3.3` precisam ficar em uma LAN isolada e confiável, abrindo a TCP `6668` apenas sob demanda.
- O protocolo `3.4` executa um handshake em três passos na conexão (`cmd 3` envia um nonce de 16 bytes do cliente, `cmd 4` devolve o nonce da câmera com o HMAC-SHA256 do nonce do cliente e `cmd 5` confirma o nonce da câmera). Os dois lados derivam a chave de sessão com AES-ECB bruto sobre `local_nonce XOR remote_nonce`, e cada quadro passa a levar um HMAC-SHA256 no rodapé.
- Câmeras `3.4` sempre ligadas, como a Maxi-Cosi See Pro, mantêm uma conexão TCP `6668` persistente com heartbeats a cada sete segundos, compartilhada entre controles DP, snapshots e vídeo ao vivo. Câmeras `3.3` com fio usam conexões curtas fora do streaming, e modelos a bateria como a Positivo Smart Câmera Wi-Fi com Bateria (`11188736`) só abrem o socket durante janelas de mídia ou comando.

### Transporte de mídia UDP AES/KCP

Ao iniciar um stream LAN, `LanSession` envia por `cmd 32` uma oferta SDP (`a=rtpmap:6001 AES/KCP 330`, `ice-ufrag`, `ice-pwd` e uma `aes-key` aleatória de 16 bytes) acompanhada do candidato UDP local na TCP `6668`. Depois que a câmera responde com suas credenciais e porta UDP, `LanSession` fecha as verificações STUN Binding ICE direto na rede local.

Todo datagrama UDP nesse socket carrega um HMAC-SHA1 de 20 bytes ao final, calculado com a `aes-key` negociada e verificado antes de passar qualquer byte ao parser. Por dentro dos datagramas autenticados roda `media/kcp.py`, uma implementação independente em Python do formato KCP (`skywind3000/kcp`) em modo mensagem, sem FEC, com janela de recepção de 512 segmentos, MSS de 1376 bytes, teto de 4 MiB por mensagem remontada e limite de 20 retransmissões em até 8 conversas.

Cada mensagem remontada pelo KCP vem cifrada em AES-CBC com IV aleatório de 16 bytes e preenchimento PKCS7 (`seal` / `open_media_packet`). Após enviar o token MD5 de login exigido pelo firmware (`media_password||local_key`) e cinco pacotes de inicialização, a câmera envia quadros H.264 (`0x10003`) em um relógio monotônico de 90 kHz e quadros de áudio (`0x10005`). A função `open_media_packet` diferencia áudio G.711 encapsulado em RTP (payload type `0` para `PCMU/8000/1` e `8` para `PCMA/8000/1`, exigindo SSRC diferente de zero) do PCM bruto little-endian legado, que tem a ordem de bytes invertida para `L16/8000/1`.

### Entidades DP guiadas por schema e TinyTuya

As entidades cobrem sete plataformas do Home Assistant (`camera`, `switch`, `select`, `number`, `sensor`, `binary_sensor` e `button`). Constar no schema não basta para expor uma entidade ativa: `async_setup_confirmed_entities` exige um relato DP válido da própria câmera dentro do tipo, faixa ou enum declarados, desativando entidades antigas sem confirmação enquanto preserva seus IDs e ajustes do usuário.

| Plataforma | Entidades expostas (quando relatadas pela câmera) |
| --- | --- |
| `camera` | Vídeo ao vivo, snapshots JPEG novos, estado do transporte e contadores `media_activity` |
| `switch` | Detecção de movimento, PIR, pessoa, som e choro; alarmes de temperatura; canção de ninar; privacidade; gravação; LED indicador; inversão de imagem; OSD; WDR; rastreamento; zonas; sirene; manter acordada |
| `select` | Visão noturna, sensibilidade de movimento/som, modo de gravação, anti-cintilação, modos de operação/luz e modo/controle/faixa/reprodução de canção de ninar |
| `number` | Volume do alto-falante, sensibilidade PIR, limite de bateria baixa, intervalo de alarme e limites mínimo/máximo de temperatura |
| `sensor` | Bateria, fonte de energia, estado e progresso de formatação do cartão SD, temperatura, umidade e fase/resultado de tradução de choro |
| `binary_sensor` | Conexão LAN e pulsos de dez segundos para movimento, som e choro novos (desativados por padrão em câmeras a bateria) |
| `button` | Direções PTZ sem estado (`ptz_control`) e `ptz_stop` quando declarados como graváveis no schema |

Nas câmeras atendidas pelo caminho LAN em Python, `MediaLANDevice` compartilha o socket `LanSignaling` para trafegar comandos e relatos pela TCP `6668` sem abrir uma segunda conexão nem enviar consultas `UPDATEDPS` durante o vídeo. Outros perfis de controle usam `tinytuya==1.22.0` atrás de um filtro de log por thread que suprime mensagens de debug da biblioteca contendo chaves ou payloads. Controles e telemetria locais nunca caem para a nuvem, e funções destrutivas como formatação de SD, reset de fábrica e comandos brutos de alarme sem semântica ficam bloqueadas.

## Sinalização em nuvem, despertar MQTT e WebRTC

Câmeras sem caminho de mídia LAN compatível usam `media/cloud.py`, que consulta `smartlife.m.rtc.config.get` e o broker MQTT regional (`mobileMqttsUrl`) em `TLS 8883` com `paho-mqtt`. Cada conexão ao broker gera um sufixo aleatório de client ID (`<package>_mb_<random>_DEFAULT`) para não derrubar o aplicativo no celular nem outras sessões da conta.

Uma falha de autenticação ou negociação na LAN nunca desvia o vídeo silenciosamente para a nuvem. A sinalização em nuvem entra quando uma câmera LAN dormindo recusa a TCP `6668`: `MediaRuntime._open()` publica o pacote de despertar (o CRC32 da chave local) no tópico MQTT `m/w/<camera_id>` e tenta abrir a TCP `6668` por até 12 segundos. Se a porta local continuar fechada, sobe uma `CloudSession` curta até receber o primeiro quadro de vídeo, fecha a sessão em nuvem e reconecta pela LAN.

Nas câmeras transmitidas pela nuvem, `CloudSession` negocia WebRTC com trickle ICE pelo `aiortc`. Câmeras H.264 usam um gancho isolado de recepção RTP bruta em `RTCRtpReceiver` que preserva o tratamento de RTCP e NACK do `aiortc`. Já câmeras H.265 (`codecType == 4`) abrem o canal de dados `fmp4Stream`, enviam `{"type": "codec", "msg": ""}` e entregam HEVC e áudio (incluindo o codec Tuya `101` em L16 PCM) ao mesmo pipeline de `MediaSource`.

Como o `aiortc 1.15.0` publicado é incompatível com o PyAV 19 do Home Assistant (`av==19.1.0`), `manifest.json` trava o `aiortc` no commit imutável `10ccd168528d93996d013d0ecfae679c3a764b68`. A instalação exige acesso tanto ao GitHub quanto ao PyPI, sem rebaixar o PyAV empacotado pelo Home Assistant.

## Arquitetura de reprodução: normalização SPS, WebRTC direto e relay AAC

Dentro de `media/rtsp.py`, um `MediaSource` compartilha uma única sessão de câmera entre todos os leitores por meio de filas individuais limitadas a 512 pacotes, desconectando leitores lentos para não inflar memória. Duas particularidades definiram como o vídeo sai do `MediaSource`.

### Rebaixando cabeçalhos SPS H.264 Main Level 5.1 inflados

Várias câmeras Tuya 720p anunciam perfil H.264 Main Level `5.1` (`4d 00 33`) nas unidades NAL de SPS, mesmo gerando vídeo 720p a no máximo 30 fps totalmente dentro do Level `3.1` (`1f`). Decodificadores WebRTC rígidos recusam Level `5.1` de imediato.

O módulo `media/h264.py` (`normalize_sps`) lê os campos Exp-Golomb de cada SPS e reescreve o byte 3 de `0x33` para `0x1f` sem recodificar, apenas quando todas as condições batem:

- Tamanho do NAL entre 5 e 256 bytes, tipo SPS (`39`, `71` ou `103`) e prefixo de perfil/nível `4d 00 33`.
- Resolução exata de `80 x 45` macroblocos (`1280 x 720`), `frame_mbs_only_flag = 1`, `direct_8x8_inference_flag = 1` e no máximo 5 quadros de referência.
- Temporização VUI válida em `<= 30 fps` (`scale <= 60 * tick`, aceitando `fixed_frame_rate_flag = 0` em câmeras VFR) e um único perfil VCL HRD limitado a 14 Mbps de bitrate e buffer CPB.

Qualquer SPS fora dessas regras segue intacto.

### WebRTC direto em G.711 em paralelo ao relay FFmpeg em AAC

O worker de HLS e gravação do componente `stream` do Home Assistant descarta áudio G.711 (`PCMU`/`PCMA`), enquanto navegadores e o cartão WebRTC Camera reproduzem H.264 com `PCMU` ou `PCMA` mono em 8 kHz nativamente e caem para MSE quando não conseguem negociar áudio compatível. A partir da `0.5.1`, o `tuya_camera` entrega os dois fluxos em paralelo sobre a mesma sessão de `MediaSource`:

1. `RtspServer(..., direct=True)` sobe um listener RTSP direto em loopback sob demanda na primeira consulta de uma câmera LAN persistente com H.264 e `PCMU/8000/1` ou `PCMA/8000/1` mono. `TuyaCamera.stream_source()` retorna essa URL em `127.0.0.1` (caminho aleatório de 24 bytes e porta efêmera) para que provedores WebRTC negociem áudio direto sem transcodificação. O servidor limita a 8 handshakes pendentes (prazo de 5 segundos para `DESCRIBE`, aguardando até 1 segundo por vaga antes de responder `503`), 4 leitores diretos simultâneos e 10 segundos para iniciar `PLAY`. Se a câmera trocar o codec de áudio no meio da sessão (por exemplo para `L16`), `_adapt_g711` converte as amostras via `audioop-lts` para preservar o formato G.711 negociado, enquanto pacotes G.711 compatíveis passam sem alteração.
2. `FfmpegRelay` (`transcoder.py`) roda em paralelo para HLS e gravações. `TuyaCamera.async_create_stream()` aponta sempre o objeto `Stream` compartilhado do Home Assistant para o endpoint HTTP em loopback do `FfmpegRelay` (`http://127.0.0.1:<porta>/<token>.ts`), inclusive enquanto clientes WebRTC assistem pelo RTSP direto. O `FfmpegRelay` lê do servidor RTSP interno separado (até 32 clientes) e dispara o FFmpeg do Home Assistant sob demanda (limite de 4 processos simultâneos e 16 clientes HTTP):

```sh title="Pipeline FFmpeg aberto sob demanda pelo transcoder.py (cópia direta de H.264)"
ffmpeg -hide_banner -loglevel error -nostdin \
  -fflags +nobuffer -flags +low_delay \
  -fpsprobesize 0 -analyzeduration 500000 -probesize 512000 \
  -rtsp_transport tcp -timeout 35000000 -i rtsp://127.0.0.1:<porta_interna>/<caminho> \
  -map 0:v:0 -map 0:a:0? \
  -c:v copy -c:a aac -ac 1 -ar 16000 -b:a 48k \
  -f mpegts -mpegts_flags +resend_headers -muxdelay 0 pipe:1
```

Quando a câmera envia H.265, o `FfmpegRelay` troca `-c:v copy` por codificação `libx264` em software (`-preset ultrafast -tune zerolatency -pix_fmt yuv420p -vf scale=-2:720,fps=15 -g 30 -b:v 1200k`). Snapshots disparam uma decodificação curta apenas de vídeo (`-frames:v 1 -f image2pipe -c:v mjpeg`) e verificam a assinatura JPEG `0xFF 0xD8`; imagens antigas em cache nunca mascaram uma câmera desconectada.

## Despertar, snapshots e diagnóstico de câmeras a bateria

Câmeras a bateria impõem limites de prazo e consumo que não aparecem em câmeras com fio. O Home Assistant corta pedidos de imagem em dez segundos, e acordar uma câmera Tuya dormindo via MQTT consome boa parte dessa janela.

- Em câmeras a bateria `3.3`, como a Positivo Smart Câmera Wi-Fi com Bateria (`11188736`), o `FfmpegRelay` liga `fast_snapshot` (`-analyzeduration 1 -probesize 32 -threads 1`, somente vídeo e `-fpsprobesize 0`) para o FFmpeg entregar o primeiro quadro logo que o stream abre.
- Depois de devolver o snapshot em uma câmera a bateria `3.3`, `MediaRuntime._finish_snapshot` mantém a mesma conexão aberta por até três segundos se `wireless_electricity` ainda não tiver chegado, evitando consultas `UPDATEDPS` que quebram vídeo no firmware `3.3` enquanto permite reaproveitar o socket caso alguém abra a câmera nesse intervalo. Em conexões novas `3.4` a bateria, os sensores somente leitura faltantes são consultados uma vez (`cmd 18`) antes da oferta de mídia.
- Em standby não há descoberta LAN, polling nem heartbeat. As últimas leituras válidas permanecem disponíveis via `RestoreEntity` com seu `last_observed` original e `connection_active: false`. Modelos a bateria também pulam snapshots automáticos de recuperação após erros de mídia (`_needs_probe()` fica `False` em repouso) para que o polling do Home Assistant não acorde a câmera sozinho.
- Escrever um ajuste em uma câmera dormindo passa por uma fila serializada de despertar (`battery_control` na `3.4` reserva a TCP `6668` sem iniciar vídeo LAN; na `3.3` usa uma sessão limitada `control_session` só de vídeo) e exige um relato DP novo correspondente para confirmar o estado.
- `sensor.py` corrige schemas de bateria que declaram `scale: 1` e `max: 100` mas já reportam percentuais inteiros, desfazendo a divisão anterior por dez uma única vez na restauração de estado via `battery_scale: 0`.

Para investigar se prévias de painel ou automações estão acordando uma câmera a bateria, cada entidade de câmera expõe contadores em `media_activity` junto com `cloud_wakes` nos atributos de estado (zerados no recarregamento e lidos sem tocar a câmera):

| Atributo / contador | O que registra |
| --- | --- |
| `media_activity.image_requests` | Pedidos de snapshot JPEG novo, incluindo prévias de dashboard |
| `media_activity.recovery_snapshots` | Sondagens automáticas de imagem após erro ou 45 segundos sem vídeo (puladas em câmeras a bateria) |
| `media_activity.media_starts` | Tentativas de abrir uma sessão compartilhada no `MediaSource` |
| `media_activity.control_cloud_wakes` | Tentativas de despertar pela nuvem quando uma escrita LAN não alcança a câmera direto |
| `cloud_wakes` | Tentativas de despertar de mídia enviadas pelo MQTT da Tuya |

## Compatibilidade em hardware e limites conhecidos

A compatibilidade registrada no repositório vem de validação direta em hardware físico; peers sintéticos não comprovam suporte a outros modelos comerciais.

| Modelo | Protocolo / firmware | Escopo confirmado em hardware |
| --- | --- | --- |
| Positivo Casa Inteligente Smart Câmera Wi-Fi com Bateria (`11188736`) | Protocolo `3.3`, firmware `1.1.48` | Descoberta de conta Tuya Smart, mídia local H.264/PCM, mídia em nuvem HEVC/PCM, vídeo e áudio ao vivo, snapshots novos (incluindo `fast_snapshot` e janela pós-snapshot), ajustes e telemetria LAN, recarregamento e restauração em standby |
| Maxi-Cosi See Pro | Protocolo `3.4` (LAN persistente) | Sinalização compartilhada na `TCP 6668`, mídia LAN UDP AES/KCP, normalização de SPS H.264 `5.1` para `3.1`, WebRTC direto com G.711 mono em 8 kHz em paralelo ao relay AAC para HLS e entidades de babá eletrônica (PTZ, temperatura, umidade, choro e canções de ninar) verificadas em uso nas versões `0.5.0`, `0.5.1` e `main` |

Os limites conhecidos seguem abertos na documentação do repositório:

- A cobertura de modelos comerciais ainda é pequena; aparecer na descoberta da conta não garante reprodução, e logins de apps OEM de terceiros, MFA/captcha interativo, áudio bidirecional (talkback), NVRs e campainhas não são suportados.
- Acesso à internet para a Tuya continua necessário para login, despertar em nuvem de câmeras dormindo e streams via nuvem; operação diária 100% offline não está estabelecida.
- APIs móveis privadas da Tuya podem mudar sem aviso, e o `manifest.json` trava `aiortc` em um arquivo de commit no GitHub, exigindo acesso ao GitHub e ao PyPI na instalação.
- A conversão de H.265 para H.264 via `libx264` em software pesa na CPU de hosts modestos, e o primeiro snapshot de uma câmera a bateria fria ainda pode estourar o limite de dez segundos do Home Assistant.
- A estabilidade em ciclos prolongados de repouso/despertar e a autonomia real de bateria em vários dias continuam sem medição.

## Suíte de testes offline e disciplina de CI

O repositório reúne 258 casos coletados em pytest distribuídos por 15 módulos Python (`248` testes rápidos offline sob `-m 'not media'` e `10` testes ponta a ponta `-m media`), além de uma suíte Node (`tests/test_release_gate.cjs`) para o portão de release. Nenhum teste fala com servidores da Tuya nem depende de hardware físico.

- Os testes de protocolo e ciclo de vida (`test_python_transport.py`, `test_python_runtime.py`, `test_python_webrtc.py`, `test_lan.py`, `test_lan_connect.py`, `test_integration.py`) cobrem enquadramento `3.3` e `3.4`, corrupção de preenchimento AES, perda/reordenação/retransmissão no KCP, limites de reescrita SPS `5.1 -> 3.1`, esgotamento de vagas do RTSP direto, adaptação G.711 no meio do stream, fechamento após cancelamento do último leitor e limpeza de dispositivos obsoletos.
- Os testes `-m media` sobem uma câmera Tuya TCP/UDP AES/KCP sintética e exercitam FFmpeg real, MediaMTX `1.21.1`, go2rtc `1.9.14` e a sonda restrita a loopback `scripts/webrtc_probe.py` cobrindo H.264, canal de dados H.265, HLS, WebRTC com G.711 nativo e comandos DP no mesmo socket.

A CI monta um ambiente CPython `3.14.8+` travado por hash em Linux x86-64 usando `uv` com isolamento de build desativado para quatro pacotes de código-fonte verificados por hash (`aiortc`, `pyric`, `pyturbojpeg` e `tuya-mobile`), roda Ruff, pytest, empacotamento (`scripts/package_release.py`), verificação estrita do ZIP (`scripts/check_repository.py --archive dist/tuya_camera.zip`, validando bytes, `SHA256SUMS`, escapes de caminho e symlinks), `gitleaks`, validações diárias do HACS e `hassfest` e quality gate no SonarQube Cloud combinando cobertura Python, mídia e JavaScript LCOV:

```sh title="Reproduzir localmente o ambiente travado por hash e as verificações"
uv venv --python 3.14
uv pip install --require-hashes --only-binary=:all: -r requirements-build.txt
uv pip install --require-hashes --only-binary=:all: \
  --no-binary=aiortc,pyric,pyturbojpeg,tuya-mobile \
  --no-build-isolation -r requirements-test.txt
.venv/bin/ruff check custom_components tests scripts
.venv/bin/pytest -m 'not media'
.venv/bin/python scripts/package_release.py
.venv/bin/python scripts/check_repository.py --archive dist/tuya_camera.zip
node --test tests/test_release_gate.cjs
```

Pull requests de forks executam as suítes de teste sem acesso às credenciais de análise, enquanto PRs do próprio repositório exigem tanto o job `SonarQube scan` no GitHub Actions quanto o check nativo `SonarCloud Code Analysis` antes do merge.
