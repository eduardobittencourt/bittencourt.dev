---
title: "Local Home Assistant control for Lumina Go projectors"
summary: "Self-contained Home Assistant integration for Magcubic HY300 Pro and H726 projectors running Lumina Go, combining the local port 8899 HTTP API, a pure-Python ADB-over-TLS client for ground-truth media telemetry, and native infrared power-on."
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
    note: "Released 0.2.1 with HACS default-catalog preparation, GitHub Actions CI (ruff, bandit, pytest), Hassfest and HACS validation workflows, and manifest, brand asset, and translation parity tests."
  - date: 2026-12-15
    note: "Released 0.2.0 adding native Home Assistant infrared emitter power-on support (NEC 0x00/0x14 at 38 kHz) via infrared.async_send_command with customizable hex codes and a fallback power-on entity."
  - date: 2026-12-15
    note: "Released 0.1.1 through 0.1.3 aligning entities to verified H726 hardware capabilities, gating motorized-focus controls to h726-2 and s950-2, adding live MediaSession now-playing metadata over ADB-over-TLS, and bundling local Lumina Go brand icons."
  - date: 2026-12-15
    note: "Released 0.1.0 with Zeroconf discovery, the local port 8899 HTTP client, a pure-Python ADB-over-TLS (STLS) telemetry client, and the android-adb-boot helper APK."
---

Budget Android smart projectors such as the Magcubic HY300 Pro (`H726 Standard`, Lumina Go `v3.0.0`) ship with a built-in web remote service called Lumina Go on TCP port `8899`. The web interface works on a phone, yet the projector has no native Home Assistant integration, hides current volume, Bluetooth, and playback state from its HTTP API, and cuts both Wi-Fi and Bluetooth completely when powered off.

I built [lumina-go-ha](https://github.com/eduardobittencourt/lumina-go-ha) (`v0.2.1`, targeting Home Assistant `2025.3.0` or newer with zero extra PyPI dependencies in `manifest.json`) to control the projector completely locally. Core control and Zeroconf discovery use the projector's HTTP API on port `8899`, an optional pure-Python ADB-over-TLS (`STLS`) client adds ground-truth audio, Bluetooth, foreground app, and MediaSession now-playing telemetry without an external `adb-server` container, and Home Assistant's native `infrared` platform (introduced in Home Assistant `2026.4`; earlier versions back to `2025.3.0` must upgrade or use the fallback `power_on_entity`) sends the NEC power signal when the projector is off.

## Architecture and transport split

`__init__.py` sets up one `LuminaGoCoordinator` per config entry across seven entity platforms (`media_player`, `remote`, `switch`, `button`, `text`, `sensor`, and `binary_sensor`). Changing options reloads the entry in place, and unloading cancels any active boot-polling background task so reloads leave no dangling coroutines.

![Architecture of the Lumina Go Home Assistant integration showing local HTTP control on TCP 8899, optional pure-Python ADB-over-TLS telemetry on TCP 5555, and optional Home Assistant infrared power-on using NEC 0x00/0x14](./architecture.svg)

| Path | Endpoint | Modules | Role |
| --- | --- | --- | --- |
| Discovery and ID | mDNS `_luminago._tcp.local.`, SSDP `UDP 1900` | `config_flow.py`, `api.py` | Automatic LAN discovery, manual setup, reconfigure, and persistent UPnP UDN lookup |
| Local HTTP API | Projector `TCP 8899` (`/api/v1/*`) | `api.py`, `coordinator.py` | 10 s availability poll, allowlisted remote commands, absolute volume, toggles, built-in launches, text input |
| ADB-over-TLS (opt.) | Projector `TCP 5555` (`STLS` / TLS 1.3) | `adb_tls.py`, `coordinator.py` | Ground-truth volume, mute, audio output, Bluetooth state, foreground app, MediaSession metadata, custom app launch |
| Power on (opt.) | HA `infrared` emitter or fallback entity | `coordinator.py`, `config_flow.py` | Sends NEC `0x00` / `0x14` (38 kHz) via `infrared.async_send_command` or invokes a fallback script, button, or switch |

## Discovery and the local HTTP API

`manifest.json` registers `_luminago._tcp.local.` for Zeroconf discovery, and `config_flow.py` also supports manual IP and port entry plus a Reconfigure step when a projector changes address. Some H726 units report generic board names in `/api/v1/device`, so `_build_unique_id` avoids `device.name`. It uses a formatted MAC address if present, otherwise runs a best-effort unicast SSDP `M-SEARCH` to `UDP 1900` (`async_probe_upnp_udn`, 1.2 s timeout off the event loop via `asyncio.to_thread`) to read the projector's persistent UPnP UDN, falling back to `<model>_<host>`.

`LuminaGoClient` talks to `http://<host>:8899/api/v1` with a 5 s timeout (`HTTP_TIMEOUT_SECONDS`) on a 10 s poll interval (`SCAN_INTERVAL`):

| Endpoint | Method | Validation and usage |
| --- | --- | --- |
| `/api/v1/device` | `GET` | Reads `name`, `model`, `model_label`, `version`, `ip`, `ble_connections`, `capabilities`, and advertised `commands` |
| `/api/v1/command` | `POST` | Sends uppercase commands matching `^[A-Z0-9_]{1,64}$` with optional `long_press: true`; always checked against `BLOCKED_COMMANDS`, and checked against advertised `commands` when that cached list is non-empty |
| `/api/v1/setting` | `POST` | Sets bounded integers (`volume_percent`, `brightness_percent`, `digital_zoom` 0 to 100; `sleep_timer` 0 to 240; mode enums 0 to 10); rejects booleans |
| `/api/v1/toggle` | `POST` | Sets allowlisted boolean toggles (`bluetooth`, `button_sound`, `auto_keystone`, `auto_focus`, `auto_four_corner`, `screen_recognition`, `intelligent_obstacle`, `auto_timezone`, `hdmi_cec`); excludes `wifi` |
| `/api/v1/launch` | `POST` | Opens 30 allowlisted built-in targets, 14 exposed as default `media_player` sources |
| `/api/v1/text` | `POST` | Types up to 255 characters into the currently focused field on screen |
| `/api/v1/mouse` | `POST` | Supports allowlisted pointer actions (`move`, `click`, `right_click`, `scroll`, `hscroll`, `down`, `up`) in `LuminaGoClient` |

Every command sent through `/api/v1/command` goes through `api.py` validation before leaving Home Assistant. Unconditionally, `BLOCKED_COMMANDS` rejects 11 destructive or factory commands regardless of what the projector advertises: `FACTORY_RESET`, `FACTORY_TEST`, `CLR_DATA`, `STRESS_TEST`, `PIC_TEST`, `PIC_WHITE`, `PIC_BLACK`, `PIC_CLEAR`, `PIC_LIGHT`, `CALIBRATION`, and `BRC_PAIR`. Second, when the cached `/api/v1/device` payload includes a non-empty `commands` list, `api.py` rejects commands outside that advertised list (if `commands` is missing or empty, well-formed commands outside `BLOCKED_COMMANDS` are still sent). On the toggle endpoint, `wifi` stays omitted from `ALLOWED_TOGGLES` so an automation cannot sever LAN access.

The `remote` entity maps `remote.send_command` options straight onto `/api/v1/command`, translating any positive `hold_secs` into `long_press: true` and spacing sequences with `delay_secs` (default `0.35` s) and `num_repeats`.

### Handling the 15-second shutdown countdown and cold boot

On H726 / Lumina Go `v3.0.0` hardware, sending `POWER` starts a 15-second shutdown countdown on screen while port `8899` keeps answering HTTP requests. With naive polling, the next 10-second refresh sees `GET /api/v1/device` succeed and flips the `media_player` back to `on` right before the power cuts.

`LuminaGoCoordinator` avoids that bounce with two bounded optimistic windows:

- On `async_power_off`, the coordinator sends `POWER`, immediately publishes `online=False`, and holds an optimistic `OFF` window for 25 s (`SHUTDOWN_OPTIMISTIC_WINDOW`). As soon as a poll sees `:8899` fail, the window clears early.
- On `async_power_on`, cold boot takes roughly 36 to 45 s before `:8899` starts answering. The coordinator publishes `online=True` for up to 75 s (`BOOT_OPTIMISTIC_WINDOW`) and launches a background task (`_async_wait_for_boot`) that polls `/api/v1/device` every 4 s (`BOOT_POLL_INTERVAL_SECONDS`), clearing the optimistic window and forcing a full refresh as soon as the projector replies.

## Pure-Python ADB-over-TLS telemetry

The Lumina Go HTTP API covers sending commands, absolute volume writes, Bluetooth toggling, and launching 14 built-in sources (`HDMI / Input`, `YouTube`, `Netflix`, `Disney+`, `Prime Video`, `Spotify`, `HBO Max`, `Apple TV`, `AirPlay`, `Miracast`, `Screencast`, `USB`, `Browser`, and `All Apps`). It gives almost no state back. Without another channel, Home Assistant cannot read the real volume percentage, mute flag, active audio output (`speaker` vs `hdmi`), actual Bluetooth state, foreground app, or whether media is playing or paused, and `/api/v1/launch` cannot open sideloaded Android apps such as SmartTube or Stremio.

To avoid running a separate `adb-server` container or Home Assistant add-on just to read a few lines of `dumpsys` output, `adb_tls.py` implements Android 11+ Wireless Debugging (`STLS`) directly in Python using `asyncio` and `cryptography` (both already present in Home Assistant Core).

Each ADB poll opens a short-lived TCP connection to the configured ADB port (default `5555`, 5 s timeout) guarded by an `asyncio.Lock`:

1. The client sends the 24-byte-header `A_CNXN` banner (`host::features=shell_v2,cmd,stat_v2`).
2. When `adbd` replies with `A_STLS`, the client echoes `A_STLS` (`0x01000000`), upgrades the socket in place with `writer.start_tls` at `TLSVersion.TLSv1_3`, and waits for the encrypted `A_CNXN` reply.
3. `_build_ssl_context_sync` runs in `asyncio.to_thread`, generating a self-signed X.509 client certificate from the paired RSA private key PEM stored in Options, loading it via temporary `0o600` files that are unlinked immediately in a `finally` block. If the device asks for legacy `A_AUTH` or closes the TLS handshake, the client raises `AdbTlsAuthError`.
4. After `A_CNXN` is accepted, the client opens one `shell:` stream (`A_OPEN`, `A_WRTE`, `A_OKAY`, `A_CLSE`) to fetch all telemetry in a single round trip. In `v0.2.1`, TLS encrypts the shell stream only when `adbd` negotiates `A_STLS`; if a daemon replies directly with `A_CNXN` without `A_STLS`, `writer.start_tls` is skipped and the shell stream runs over the plaintext TCP connection.

```sh title="Single batched shell command executed by AdbTlsClient.async_poll_state"
echo __VOL__; dumpsys audio | grep -A 8 '^- STREAM_MUSIC:';
echo __BT__; settings get global bluetooth_on;
echo __FOCUS__; dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' | head -n 4;
echo __MEDIA__; dumpsys media_session | grep -E 'package=|active=|state=PlaybackState|metadata:' | head -n 40;
echo __POWER__; dumpsys power | grep -m 1 'mWakefulness='
```

`parse_adb_poll_output` splits the response on those five markers and feeds `LuminaGoData`:

- `__VOL__` extracts `streamVolume` (or falls back to `volume is X in range [lo..hi]`), `Muted: true/false`, and `Devices:` (`speaker`, `hdmi`, etc.). When `media_player.volume_mute` runs with real ADB mute state available, the entity skips toggling `VOL_MUTE` if the projector is already in the requested mute state.
- `__BT__` reads `0` or `1` from `settings get global bluetooth_on`. Once real Bluetooth state is present, `LuminaGoBluetoothSwitch.assumed_state` flips to `False` and reports the live Android setting.
- `__FOCUS__` parses the foreground package name from `mCurrentFocus` or `mFocusedApp` and maps it to a friendly label via user-configured custom apps first, then `KNOWN_PACKAGE_LABELS` (covering YouTube, Netflix, Disney+, Prime Video, Spotify, HBO Max, Apple TV, Chrome, AirPlay, Miracast, Magcubic Home, Projectivy Launcher, and Android Settings).
- `__MEDIA__` parses every `MediaSession` block for `package=`, `active=`, `PlaybackState` (mapping `PLAYING`, `BUFFERING`, `FAST_FORWARDING`, and `REWINDING` to `playing`, `PAUSED` to `paused`, `STOPPED` and `NONE` to `stopped`, plus millisecond position converted to seconds), and `metadata: size=..., description=...`. Session selection ranks `active=true` ahead of inactive sessions and `playing` ahead of `paused` and `stopped`, so an idle or errored background session such as `com.android.bluetooth` does not hide active YouTube playback. Metadata descriptions split with `rsplit(", ", 2)` so commas inside video titles like `Wait, What?!` stay intact while artist and album still separate cleanly.
- `__POWER__` records `mWakefulness`.

When ADB is temporarily unreachable or authentication fails, `LuminaGoCoordinator` backs off exponentially from 15 s (`ADB_BACKOFF_BASE_SECONDS`) up to 120 s (`ADB_BACKOFF_MAX_SECONDS`) while keeping HTTP control working.

Options also accept custom Android apps in `Label=com.package.name` format. Those entries append to `media_player.source_list` when ADB is enabled and launch via `monkey -p <package> -c android.intent.category.LAUNCHER 1`. Both `config_flow.py` and `AdbTlsClient.async_launch_package` enforce `^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$` before opening a socket, blocking shell metacharacters.

### Keeping wireless ADB alive across cold boots

Android resets `adb_wifi_enabled` after a full power cycle, which would drop ADB telemetry every time the projector turns back on. The repository includes a small standalone helper APK under `android-adb-boot/` built from three Java files (`AdbSettings.java`, `BootReceiver.java`, and `EnableAdbJob.java`) with `aapt2`, `javac`, `d8`, `zipalign`, and `apksigner` targeting API 30 to 34.

After sideloading the APK and granting `WRITE_SECURE_SETTINGS` once over ADB, `BootReceiver` triggers on `BOOT_COMPLETED` (and `MY_PACKAGE_REPLACED`), writes `adb_enabled=1` and `adb_wifi_enabled=1` via `Settings.Global`, and schedules `EnableAdbJob` through `JobScheduler` (`NETWORK_TYPE_ANY`, 120 s override deadline) to reapply both flags once Wi-Fi comes up.

## Power-on via native Home Assistant infrared

Once the 15-second shutdown countdown finishes on an H726 / HY300 Pro projector, the unit powers down its Wi-Fi and BLE radios completely. No Wake-on-LAN packet or HTTP request can wake it.

To avoid custom IR scripts or raw Broadlink Base64 strings on Home Assistant `2026.4` or newer, `manifest.json` declares `after_dependencies: ["infrared"]` and the options flow provides a native `EntitySelector` filtered to `domain="infrared"` and `device_class="emitter"`. When you pick any Home Assistant infrared emitter (such as an ESPHome IR blaster exposed on the `infrared` platform), `LuminaGoCoordinator._async_send_infrared_power` builds an `infrared_protocols.commands.nec.NECCommand` at `38000` Hz and sends it through `infrared.async_send_command`. On older Home Assistant releases (back to the `2025.3.0` minimum), native `infrared` emitters are unavailable, so operators either upgrade to `2026.4+` or configure the fallback entity below.

The default power code is verified on Magcubic HY300 Pro (`H726`) hardware: standard NEC `0x00FF14EB`, entered as address `0x00` and command `0x14`. Both fields accept decimal or `0x`-prefixed hex in Options (`0` to `0xFFFF` for address, `0` to `0xFF` for command) for other Lumina Go models. For setups without a native `infrared` emitter entity, Options also accepts a fallback `power_on_entity` (`script`, `button`, `switch`, or `input_button`). `MediaPlayerEntityFeature.TURN_ON` is advertised only when an IR emitter or fallback entity is configured, and `async_power_on` ignores duplicate calls while the projector is already online or booting.

## Entity surface and H726 capability alignment

The integration exposes entities across seven Home Assistant platforms, with English and Brazilian Portuguese translations (`en.json`, `pt-BR.json`) and local brand icons (`brand/icon.png` at 256x256 and `brand/icon@2x.png` at 512x512 for Home Assistant 2026.3+):

| Platform | Entities | Notes |
| --- | --- | --- |
| `media_player` | Primary TV entity (`_attr_name = None`) | Power off, conditional power on, absolute volume (`0` to `100%`), step/mute, transport controls, 14 built-in sources plus custom ADB apps, live `MediaSession` metadata |
| `remote` | `Remote` | Allowlisted commands with `long_press` (`hold_secs > 0`), `delay_secs`, `num_repeats`, safety blocklist, and motorized-focus guard |
| `switch` | `Bluetooth` (`config`) | Calls `/api/v1/toggle`; drops `assumed_state` when ADB reports `bluetooth_on` |
| `button` | `Input source`, `Bluetooth speaker mode`, `Screenshot`, `Settings`; plus `Auto focus`, `Focus +`, `Focus -` on motorized-focus models | Disabled when offline; focus buttons appear only on `h726-2` and `s950-2` |
| `text` | `Send text` | Types up to 255 characters via `/api/v1/text` and clears the field after sending |
| `sensor` | `Firmware`, `Model`; plus `Active app`, `Audio output` when ADB is enabled (`diagnostic`) | `Active app` resolves custom labels and `KNOWN_PACKAGE_LABELS` |
| `binary_sensor` | `ADB connected` (`diagnostic`, `connectivity`) | Created only when ADB-over-TLS is enabled |

Testing `v0.1.0` directly on a manual-focus `h726-1` unit caught several mismatches between what `/api/v1/device` advertises and what the hardware safely does. On `h726-1`, sending `FOCUS_UP` or `FOCUS_DOWN` opened screen-mirroring views, and sending `AUTO_FOCUS` entered optical calibration and wiped manual keystone alignment. In `v0.1.1`, I removed the unverified brightness `number` platform, the keystone and zoom buttons, and six unverified toggle switches (`auto_keystone`, `auto_focus`, `hdmi_cec`, `button_sound`, `intelligent_obstacle`, and `screen_recognition`), kept only verified controls, and gated both the focus buttons and focus commands in `coordinator.async_send_command` behind `MOTORIZED_FOCUS_MODELS` (`h726-2`, `s950-2`).

`diagnostics.py` passes the coordinator snapshot through `async_redact_data`, redacting `host`, `adb_private_key`, `mac`, `upnp_udn`, and `ip` before export.

## Offline test suite and CI

The repository includes 20 pytest cases across five test modules (`test_api.py`, `test_adb_tls.py`, `test_config_flow.py`, `test_entities.py`, and `test_manifest.py`). Every test runs offline using synthetic `aiohttp` handlers, `pytest-homeassistant-custom-component`, documentation IPs (`192.0.2.x`), and a real in-process TLS 1.3 synthetic `adbd` peer built with a throwaway RSA-2048 key.

The suite exercises all six HTTP POST endpoints and safety rejections, full `STLS` TLS 1.3 handshake and shell framing, shell-injection rejection in `async_launch_package`, `MediaSession` parsing with commas in titles and background error sessions, manual and Zeroconf config flows, options validation, model-gated focus controls, native `infrared.async_send_command` NEC `0x00`/`0x14` emission, diagnostics redaction, and Hassfest/HACS metadata rules (`manifest.json` key ordering, `hacs.json`, PNG icon dimensions, and translation key parity).

```sh title="Run the local test, lint, and security suite"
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

GitHub Actions runs the same `ruff`, `bandit`, and `pytest` checks in `ci.yml` on Python 3.14 alongside `home-assistant/actions/hassfest` and `hacs/action` in `validate.yml`.
