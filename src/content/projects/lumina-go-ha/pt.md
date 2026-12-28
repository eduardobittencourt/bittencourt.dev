---
title: "Controle local de projetores Lumina Go no Home Assistant"
summary: "Integração autocontida do Home Assistant para projetores Magcubic HY300 Pro e H726 rodando Lumina Go, combinando a API HTTP local na porta 8899, um cliente ADB-over-TLS em Python puro para telemetria real de mídia e acionamento nativo via infrared."
publishedAt: 2026-12-27
updatedAt: 2026-12-27
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - python
  - homelab
repos:
  - label: "lumina-go-ha"
    url: "https://github.com/eduardobittencourt/lumina-go-ha"
    status: "public"
updates:
  - date: 2026-12-16
    note: "Publicada a versão 0.2.1 preparando o repositório para o catálogo padrão do HACS, com CI no GitHub Actions (ruff, bandit, pytest), workflows do Hassfest e HACS e testes de manifesto, ícones de marca e paridade de traduções."
  - date: 2026-12-15
    note: "Publicada a versão 0.2.0 adicionando suporte nativo à plataforma infrared do Home Assistant para ligar o projetor (NEC 0x00/0x14 em 38 kHz via infrared.async_send_command), com códigos hexadecimais configuráveis e entidade alternativa."
  - date: 2026-12-15
    note: "Publicadas as versões 0.1.1 a 0.1.3 alinhando entidades às capacidades reais do H726, restringindo comandos de foco motorizado a h726-2 e s950-2, expondo metadados de MediaSession ao vivo via ADB-over-TLS e incluindo ícones locais da marca Lumina Go."
  - date: 2026-12-15
    note: "Publicada a versão 0.1.0 com descoberta Zeroconf, cliente HTTP local na porta 8899, cliente ADB-over-TLS (STLS) em Python puro e o aplicativo auxiliar android-adb-boot."
---

Projetores Android acessíveis como o Magcubic HY300 Pro (`H726 Standard`, firmware Lumina Go `v3.0.0`) trazem um controle remoto web local chamado Lumina Go na porta TCP `8899`. Ele funciona no navegador do celular, mas o projetor não tem integração nativa com o Home Assistant, omite volume atual, Bluetooth e estado de reprodução na API HTTP e desliga completamente Wi-Fi e Bluetooth quando entra em standby.

Criei o [lumina-go-ha](https://github.com/eduardobittencourt/lumina-go-ha) (`v0.2.1`, voltado para Home Assistant `2025.3.0` ou superior sem dependências PyPI extras no `manifest.json`) para controlar o projetor de forma totalmente local. O controle principal e a descoberta Zeroconf falam com a API HTTP na porta `8899`, um cliente ADB-over-TLS (`STLS`) opcional em Python puro traz telemetria real de áudio, Bluetooth, app ativo e metadados de `MediaSession` sem depender de um container `adb-server` externo, e a plataforma `infrared` nativa do Home Assistant (introduzida no Home Assistant `2026.4`; instalações anteriores até `2025.3.0` precisam atualizar ou usar a entidade alternativa `power_on_entity`) envia o sinal NEC de energia quando o projetor está desligado.

## Arquitetura e divisão de transportes

O `__init__.py` sobe um `LuminaGoCoordinator` por entrada de configuração atendendo sete plataformas de entidades (`media_player`, `remote`, `switch`, `button`, `text`, `sensor` e `binary_sensor`). Alterações nas opções recarregam a entrada no lugar, e o descarregamento cancela qualquer tarefa em segundo plano que esteja aguardando o boot do projetor.

![Arquitetura da integração Lumina Go no Home Assistant mostrando controle HTTP local na TCP 8899, telemetria opcional via ADB-over-TLS em Python puro na TCP 5555 e ligamento nativo via infrared com código NEC 0x00/0x14](./architecture.svg)

| Caminho | Destino | Módulos | Papel |
| --- | --- | --- | --- |
| Descoberta e ID | mDNS `_luminago._tcp.local.`, SSDP `UDP 1900` | `config_flow.py`, `api.py` | Descoberta automática na LAN, setup manual, reconfiguração e leitura do UPnP UDN persistente |
| API HTTP local | Projetor `TCP 8899` (`/api/v1/*`) | `api.py`, `coordinator.py` | Polling de 10 s, comandos sob allowlist, volume absoluto, toggles, apps nativos e envio de texto |
| ADB-over-TLS (opc.) | Projetor `TCP 5555` (`STLS` / TLS 1.3) | `adb_tls.py`, `coordinator.py` | Volume real, mudo, saída de áudio, estado do Bluetooth, app ativo, metadados de mídia e apps customizados |
| Ligar energia (opc.) | Emissor `infrared` do HA ou entidade fallback | `coordinator.py`, `config_flow.py` | Envia NEC `0x00` / `0x14` (38 kHz) via `infrared.async_send_command` ou aciona script, botão ou switch |

## Descoberta e API HTTP local

O `manifest.json` registra o serviço `_luminago._tcp.local.` para descoberta automática via Zeroconf, e o `config_flow.py` também oferece configuração manual por IP e porta além do fluxo de reconfiguração quando o endereço muda. Como algumas unidades H726 devolvem nomes genéricos de placa no campo `name` de `/api/v1/device`, `_build_unique_id` ignora `device.name`. A função prioriza um endereço MAC formatado se disponível; caso contrário, dispara um `M-SEARCH` SSDP unicast para `UDP 1900` (`async_probe_upnp_udn`, limite de 1,2 s fora do event loop via `asyncio.to_thread`) para obter o UDN UPnP persistente, usando `<model>_<host>` apenas como último recurso.

O `LuminaGoClient` consulta `http://<host>:8899/api/v1` com timeout de 5 s (`HTTP_TIMEOUT_SECONDS`) em um intervalo de polling de 10 s (`SCAN_INTERVAL`):

| Endpoint | Método | Validação e uso |
| --- | --- | --- |
| `/api/v1/device` | `GET` | Lê `name`, `model`, `model_label`, `version`, `ip`, `ble_connections`, `capabilities` e a lista de `commands` anunciados |
| `/api/v1/command` | `POST` | Envia comandos em maiúsculas no padrão `^[A-Z0-9_]{1,64}$` com `long_press: true` opcional; sempre bloqueado contra `BLOCKED_COMMANDS` e validado contra `commands` anunciados quando essa lista em cache não está vazia |
| `/api/v1/setting` | `POST` | Grava inteiros com faixa limitada (`volume_percent`, `brightness_percent`, `digital_zoom` de 0 a 100; `sleep_timer` de 0 a 240; enums de modo de 0 a 10); rejeita booleanos |
| `/api/v1/toggle` | `POST` | Alterna opções booleanas sob allowlist (`bluetooth`, `button_sound`, `auto_keystone`, `auto_focus`, `auto_four_corner`, `screen_recognition`, `intelligent_obstacle`, `auto_timezone`, `hdmi_cec`); exclui `wifi` |
| `/api/v1/launch` | `POST` | Abre 30 alvos nativos liberados na allowlist, sendo 14 expostos como fontes padrão do `media_player` |
| `/api/v1/text` | `POST` | Digita até 255 caracteres direto no campo em foco na tela do projetor |
| `/api/v1/mouse` | `POST` | Suporta ações de ponteiro liberadas (`move`, `click`, `right_click`, `scroll`, `hscroll`, `down`, `up`) no `LuminaGoClient` |

Todo comando destinado a `/api/v1/command` passa pela validação de `api.py` antes de sair do Home Assistant. De forma incondicional, `BLOCKED_COMMANDS` bloqueia 11 comandos destrutivos ou de fábrica independentemente do que o projetor anunciar: `FACTORY_RESET`, `FACTORY_TEST`, `CLR_DATA`, `STRESS_TEST`, `PIC_TEST`, `PIC_WHITE`, `PIC_BLACK`, `PIC_CLEAR`, `PIC_LIGHT`, `CALIBRATION` e `BRC_PAIR`. Além disso, quando o payload em cache de `/api/v1/device` inclui uma lista `commands` não vazia, `api.py` recusa comandos fora dessa lista anunciada (se `commands` estiver ausente ou vazia, comandos bem-formados fora de `BLOCKED_COMMANDS` ainda são enviados). No endpoint de toggles, `wifi` fica de fora de `ALLOWED_TOGGLES` para impedir que uma automação derrube o próprio acesso na rede local.

A entidade `remote` traduz as opções de `remote.send_command` diretamente para `/api/v1/command`, convertendo qualquer `hold_secs` positivo em `long_press: true` e espaçando sequências com `delay_secs` (padrão de `0,35` s) e `num_repeats`.

### Contagem regressiva de 15 segundos ao desligar e boot a frio

No hardware H726 com Lumina Go `v3.0.0`, enviar `POWER` abre uma contagem regressiva de 15 segundos na tela enquanto a porta `8899` continua respondendo normalmente. Com polling direto, a consulta seguinte de 10 segundos ainda encontra `/api/v1/device` no ar e joga o `media_player` de volta para `on` segundos antes de o aparelho apagar.

O `LuminaGoCoordinator` evita esse vai e vem com duas janelas otimistas limitadas:

- Em `async_power_off`, o coordenador envia `POWER`, publica `online=False` imediatamente e mantém a janela otimista de desligamento por 25 s (`SHUTDOWN_OPTIMISTIC_WINDOW`). Assim que a porta `8899` realmente deixa de responder, a janela se encerra antes do prazo.
- Em `async_power_on`, o boot a frio leva cerca de 36 a 45 s até a porta `8899` voltar ao ar. O coordenador publica `online=True` por até 75 s (`BOOT_OPTIMISTIC_WINDOW`) e dispara uma tarefa em segundo plano (`_async_wait_for_boot`) consultando `/api/v1/device` a cada 4 s (`BOOT_POLL_INTERVAL_SECONDS`), encerrando a janela otimista e atualizando os dados assim que o projetor responde.

## Telemetria com ADB-over-TLS em Python puro

A API HTTP do Lumina Go resolve o envio de comandos, ajuste de volume absoluto, troca do Bluetooth e abertura das 14 fontes nativas (`HDMI / Input`, `YouTube`, `Netflix`, `Disney+`, `Prime Video`, `Spotify`, `HBO Max`, `Apple TV`, `AirPlay`, `Miracast`, `Screencast`, `USB`, `Browser` e `All Apps`). Em contrapartida, devolve quase nenhum estado. Sem outro canal, o Home Assistant fica sem saber o percentual real de volume, se o áudio está mutado, qual saída está ativa (`speaker` ou `hdmi`), o estado verdadeiro do Bluetooth, o aplicativo aberto ou o que está tocando, e `/api/v1/launch` também não abre apps instalados por fora como SmartTube ou Stremio.

Para dispensar um container `adb-server` ou um add-on só para ler poucas linhas de `dumpsys`, o `adb_tls.py` implementa o protocolo de depuração sem fio do Android 11+ (`STLS`) direto em Python sobre `asyncio` e `cryptography`, ambos já presentes no Home Assistant Core.

Cada coleta abre uma conexão TCP curta na porta ADB configurada (padrão `5555`, timeout de 5 s), serializada por um `asyncio.Lock`:

1. O cliente envia o banner `A_CNXN` com cabeçalho de 24 bytes (`host::features=shell_v2,cmd,stat_v2`).
2. Quando o `adbd` responde com `A_STLS`, o cliente devolve `A_STLS` (`0x01000000`), promove o socket no lugar com `writer.start_tls` exigindo `TLSVersion.TLSv1_3` e aguarda o `A_CNXN` cifrado.
3. `_build_ssl_context_sync` roda via `asyncio.to_thread`, gera um certificado cliente X.509 autoassinado a partir da chave privada RSA pareada salva nas opções em formato PEM e carrega o par por arquivos temporários com permissão `0o600`, apagados imediatamente no bloco `finally`. Se o aparelho pedir `A_AUTH` legado ou fechar o handshake TLS, o cliente levanta `AdbTlsAuthError`.
4. Assim que o `A_CNXN` é aceito, o cliente abre um único stream `shell:` (`A_OPEN`, `A_WRTE`, `A_OKAY`, `A_CLSE`) e coleta toda a telemetria de uma vez. Na `v0.2.1`, o stream de shell só trafega sob TLS quando o `adbd` negocia `A_STLS`; se o daemon responder diretamente com `A_CNXN` sem `A_STLS`, o `writer.start_tls` é pulado e o stream `shell:` roda sobre a conexão TCP em texto claro.

```sh title="Comando único em lote executado por AdbTlsClient.async_poll_state"
echo __VOL__; dumpsys audio | grep -A 8 '^- STREAM_MUSIC:';
echo __BT__; settings get global bluetooth_on;
echo __FOCUS__; dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' | head -n 4;
echo __MEDIA__; dumpsys media_session | grep -E 'package=|active=|state=PlaybackState|metadata:' | head -n 40;
echo __POWER__; dumpsys power | grep -m 1 'mWakefulness='
```

A função `parse_adb_poll_output` separa a saída pelos cinco marcadores e preenche `LuminaGoData`:

- `__VOL__` extrai `streamVolume` (ou recorre a `volume is X in range [lo..hi]`), `Muted: true/false` e `Devices:` (`speaker`, `hdmi` etc.). Quando `media_player.volume_mute` roda com o estado real de mudo vindo do ADB, a entidade evita disparar `VOL_MUTE` à toa se o projetor já estiver no estado pedido.
- `__BT__` lê `0` ou `1` de `settings get global bluetooth_on`. Com esse dado ativo, `LuminaGoBluetoothSwitch.assumed_state` passa para `False` e exibe o valor real do Android.
- `__FOCUS__` lê o pacote em primeiro plano em `mCurrentFocus` ou `mFocusedApp` e traduz para um nome legível usando primeiro os apps customizados do usuário e depois `KNOWN_PACKAGE_LABELS` (cobrindo YouTube, Netflix, Disney+, Prime Video, Spotify, HBO Max, Apple TV, Chrome, AirPlay, Miracast, Magcubic Home, Projectivy Launcher e Android Settings).
- `__MEDIA__` varre cada sessão de `MediaSession` buscando `package=`, `active=`, `PlaybackState` (`PLAYING`, `BUFFERING`, `FAST_FORWARDING` e `REWINDING` viram `playing`; `PAUSED` vira `paused`; `STOPPED` e `NONE` viram `stopped`, com a posição em milissegundos convertida para segundos) e `metadata: size=..., description=...`. A escolha prioriza sessões com `active=true` sobre inativas e `playing` sobre `paused` e `stopped`, evitando que uma sessão ociosa ou com erro em segundo plano como `com.android.bluetooth` mascare a reprodução do YouTube. O campo `description` é dividido com `rsplit(", ", 2)` para preservar vírgulas dentro do título do vídeo (como `Wait, What?!`) sem quebrar artista e álbum.
- `__POWER__` captura `mWakefulness`.

Se o ADB ficar indisponível ou falhar na autenticação, o `LuminaGoCoordinator` aplica backoff exponencial de 15 s (`ADB_BACKOFF_BASE_SECONDS`) até 120 s (`ADB_BACKOFF_MAX_SECONDS`), mantendo o controle via HTTP funcionando normalmente.

Nas opções da integração também dá para cadastrar apps Android customizados no formato `Label=com.package.name`. Quando o ADB está ativo, esses nomes entram no `source_list` do `media_player` e abrem via `monkey -p <pacote> -c android.intent.category.LAUNCHER 1`. Tanto o `config_flow.py` quanto `AdbTlsClient.async_launch_package` validam o pacote com a regex `^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$` antes de abrir o socket, barrando metacaracteres de shell.

### Mantendo o ADB sem fio ativo após boot a frio

O Android desativa `adb_wifi_enabled` depois de um desligamento completo, o que derrubaria a telemetria ADB toda vez que o projetor religasse. O repositório inclui um APK auxiliar mínimo em `android-adb-boot/`, compilado a partir de três classes Java (`AdbSettings.java`, `BootReceiver.java` e `EnableAdbJob.java`) com `aapt2`, `javac`, `d8`, `zipalign` e `apksigner` mirando API 30 a 34.

Depois de instalar o APK e conceder `WRITE_SECURE_SETTINGS` uma única vez por ADB, o `BootReceiver` roda em `BOOT_COMPLETED` (e `MY_PACKAGE_REPLACED`), aplica `adb_enabled=1` e `adb_wifi_enabled=1` em `Settings.Global` e agenda o `EnableAdbJob` via `JobScheduler` (`NETWORK_TYPE_ANY`, limite de 120 s) para reaplicar os dois valores assim que o Wi-Fi sobe.

## Ligando o projetor via infrared nativo do Home Assistant

Quando os 15 segundos da contagem de desligamento terminam no H726 / HY300 Pro, os rádios Wi-Fi e BLE ficam completamente cortados. Nenhum pacote Wake-on-LAN ou chamada HTTP acorda o aparelho.

Para dispensar scripts manuais de infravermelho ou códigos Base64 colados em automações no Home Assistant `2026.4` ou superior, o `manifest.json` declara `after_dependencies: ["infrared"]` e a tela de opções exibe um `EntitySelector` filtrado para `domain="infrared"` e `device_class="emitter"`. Escolhendo qualquer emissor infravermelho nativo do Home Assistant (como um emissor ESPHome exposto na plataforma `infrared`), o método `_async_send_infrared_power` monta um `infrared_protocols.commands.nec.NECCommand` em `38000` Hz e dispara o pulso via `infrared.async_send_command`. Em versões anteriores do Home Assistant (até o mínimo `2025.3.0`), emissores `infrared` nativos não existem, sendo necessário atualizar para `2026.4+` ou configurar a entidade alternativa abaixo.

O código padrão foi verificado em hardware no Magcubic HY300 Pro (`H726`): NEC padrão `0x00FF14EB`, configurado como endereço `0x00` e comando `0x14`. Os dois campos aceitam valores decimais ou hexadecimais com prefixo `0x` nas opções (`0` a `0xFFFF` para endereço, `0` a `0xFF` para comando) para cobrir outros modelos Lumina Go. Quem não tiver uma entidade `infrared` nativa pode indicar uma entidade alternativa em `power_on_entity` (`script`, `button`, `switch` ou `input_button`). O recurso `MediaPlayerEntityFeature.TURN_ON` só aparece quando o emissor IR ou a entidade alternativa está configurada, e `async_power_on` ignora acionamentos repetidos enquanto o projetor já estiver ligado ou no meio do boot.

## Entidades e alinhamento ao hardware H726

A integração cria entidades em sete plataformas do Home Assistant, com traduções em inglês e português do Brasil (`en.json`, `pt-BR.json`) e ícones locais da marca (`brand/icon.png` em 256x256 e `brand/icon@2x.png` em 512x512 para Home Assistant 2026.3+):

| Plataforma | Entidades | Detalhes |
| --- | --- | --- |
| `media_player` | Entidade principal de TV (`_attr_name = None`) | Desligar, ligar condicional, volume absoluto (`0` a `100%`), passo/mudo, controles de mídia, 14 fontes nativas mais apps ADB customizados e metadados de `MediaSession` |
| `remote` | `Remote` | Comandos sob allowlist com `long_press` (`hold_secs > 0`), `delay_secs`, `num_repeats`, lista de bloqueio e proteção de foco motorizado |
| `switch` | `Bluetooth` (`config`) | Chama `/api/v1/toggle`; desativa `assumed_state` quando o ADB informa `bluetooth_on` |
| `button` | `Input source`, `Bluetooth speaker mode`, `Screenshot`, `Settings`; mais `Auto focus`, `Focus +` e `Focus -` em modelos com foco motorizado | Indisponíveis com o projetor desligado; botões de foco só aparecem em `h726-2` e `s950-2` |
| `text` | `Send text` | Envia até 255 caracteres por `/api/v1/text` e limpa o campo após o envio |
| `sensor` | `Firmware`, `Model`; mais `Active app` e `Audio output` com ADB ativo (`diagnostic`) | `Active app` resolve nomes customizados e `KNOWN_PACKAGE_LABELS` |
| `binary_sensor` | `ADB connected` (`diagnostic`, `connectivity`) | Criado apenas quando o ADB-over-TLS está habilitado |

Testar a versão `0.1.0` em uma unidade física `h726-1` (foco manual) mostrou que expor tudo o que `/api/v1/device` anuncia trazia efeitos colaterais reais. No `h726-1`, `FOCUS_UP` e `FOCUS_DOWN` abriam telas de espelhamento e `AUTO_FOCUS` entrava na calibração óptica apagando o ajuste manual de keystone. Na `0.1.1`, removi a plataforma `number` de brilho, os botões de keystone e zoom e seis switches sem suporte verificado (`auto_keystone`, `auto_focus`, `hdmi_cec`, `button_sound`, `intelligent_obstacle` e `screen_recognition`), mantendo apenas controles confirmados e restringindo os botões e comandos remotos de foco no `coordinator.async_send_command` aos modelos em `MOTORIZED_FOCUS_MODELS` (`h726-2` e `s950-2`).

O módulo `diagnostics.py` passa o retrato do coordenador por `async_redact_data`, ocultando `host`, `adb_private_key`, `mac`, `upnp_udn` e `ip` antes de exportar o JSON.

## Suíte de testes offline e CI

O repositório reúne 20 testes em pytest distribuídos em cinco módulos (`test_api.py`, `test_adb_tls.py`, `test_config_flow.py`, `test_entities.py` e `test_manifest.py`). Toda a suíte roda offline contra servidores `aiohttp` sintéticos, `pytest-homeassistant-custom-component`, endereços reservados de documentação (`192.0.2.x`) e um servidor sintético `adbd` em TLS 1.3 rodando no próprio processo com chave RSA-2048 descartável.

Os testes cobrem todos os seis endpoints HTTP POST e suas travas de segurança, o handshake completo `STLS` em TLS 1.3 e enquadramento de shell, rejeição de injeção de shell em `async_launch_package`, parsing de `MediaSession` com vírgulas no título e sessões com erro em segundo plano, fluxos manual, Zeroconf e de opções, restrição de foco por modelo, emissão nativa via `infrared.async_send_command` com NEC `0x00`/`0x14`, redação de diagnósticos e regras de metadados do Hassfest e HACS (ordenação das chaves de `manifest.json`, `hacs.json`, dimensões dos PNGs de marca e paridade das traduções).

```sh title="Rodar localmente a suíte de testes, lint e segurança"
uv venv .venv --python 3.14
uv pip install --python .venv/bin/python \
  pytest-homeassistant-custom-component==0.13.375 \
  infrared-protocols==10.1.0 \
  ruff==0.17.5 \
  bandit==1.9.4
.venv/bin/pytest
.venv/bin/ruff check .
.venv/bin/bandit -r custom_components/lumina_go
```

O GitHub Actions executa os mesmos passos de `ruff`, `bandit` e `pytest` em `ci.yml` com Python 3.14, junto com `home-assistant/actions/hassfest` e `hacs/action` em `validate.yml`.
