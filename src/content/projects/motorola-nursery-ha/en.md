---
title: "Local video and telemetry for Motorola Nursery cameras in Home Assistant"
summary: "Home Assistant integration in the default HACS catalog built by reverse-engineering 5GenCare's MagicP2P, TLS telemetry, and FePe V3 protocols to stream local H.264/AAC video, expose capability-based controls and detections, and move telemetry onto the LAN."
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
    note: "Released 0.8.2 adding a 20-second idle timeout for established camera streams, bounding tunnel close teardown with an abort fallback, and documenting Home Assistant Preload stream setup for faster live viewing."
  - date: 2026-11-11
    note: "Released 0.8.1 with PIP1610HDCONNECT compatibility (including camera-advertised integer PTZ controls), the 92-byte short native LAN video handshake, integration-only HACS ZIP assets, and hash-locked CI environments."
  - date: 2026-11-01
    note: "Released 0.8.0 with per-capability control discovery (including per-axis PTZ instead of model-name inference) and shared setting and lullaby controls over incoming LAN connections."
  - date: 2026-10-31
    note: "Released 0.6.0 and 0.7.0 adding opt-in incoming LAN telemetry on TCP 2278 over F3 (X25519 + NaCl Box), accepting the optional fifth metadata field on camera detection frames, and removing 16 duplicate setting-mirror sensors."
  - date: 2026-10-27
    note: "Released 0.5.3 through 0.5.6 with account OTP host redirects (-6), 30-byte device IDs, and ten-byte ok 0 dconn short-ACK handling confirmed on a VM85CONNECT."
  - date: 2026-10-20
    note: "Accepted into the default HACS catalog (0.5.1 and 0.5.2), moved stream cipher transforms to executor workers, and moved initial telemetry and playlist fetches to the background so cloud delays never hold up local video."
  - date: 2026-09-27
    note: "Released 0.3.0 through 0.5.0 adding capability-based sensors, allowlisted controls, a 20-track lullaby player, and persistent real-time motion and sound detections with motorola_nursery_event."
  - date: 2026-09-25
    note: "Released 0.2.0 with in-UI six-digit email-code login, camera selection, on-demand credential renewal, and English and Brazilian Portuguese translations."
  - date: 2026-09-22
    note: "Released 0.1.0 with the local MagicP2P-to-RTSP bridge and on-demand H.264/AAC FFmpeg relay."
---

Motorola Nursery baby monitors built on the 5GenCare platform, including the VM65 Connect (`VM65CONNECT`), PIP1610 HD Connect (`PIP1610HDCONNECT`), and VM85 Connect (`VM85CONNECT`), lock live video, controls, and alerts inside the vendor app. The cameras run an internal RTSP service on port `6667`, but it is not exposed directly on the network. Reaching it from Home Assistant meant reverse-engineering the local MagicP2P tunnel, pulling credentials through the vendor's email-code flow instead of forcing packet captures or phone proxies, and transcoding the camera's PCMA audio so Home Assistant's native HLS player works with sound.

The result is [motorola-nursery-ha](https://github.com/eduardobittencourt/motorola-nursery-ha), a custom integration available in the default HACS catalog (`v0.8.2`). It targets Home Assistant `2026.9.3` or newer with FFmpeg and `pynacl>=1.6.2`. Live video and snapshots travel strictly over the LAN on TCP port `77`. Telemetry, allowlisted controls, lullabies, and real-time motion/sound detections default to certificate-verified vendor TLS channels and can optionally move onto the local network through an experimental FePe V3 (`F3`) listener on TCP port `2278`.

## Architecture and transport isolation

`__init__.py` owns each config entry's runtime and separates video, account sessions, and camera data into independent paths. Initial telemetry and lullaby playlist requests run in the background so slow vendor responses never delay camera startup, and a cloud outage never interrupts local playback.

![Architecture of the Motorola Nursery Home Assistant integration showing local MagicP2P video on TCP 77, default cloud setup and telemetry on TLS ports 3388 and 2288, and optional incoming LAN telemetry on TCP 2278 over F3](./architecture.svg)

| Path | Endpoint | Modules | Role |
| --- | --- | --- | --- |
| Local video | Camera `TCP 77` to internal RTSP `6667` | `protocol.py`, `bridge.py`, `transcoder.py`, `camera.py` | MagicP2P tunnel, loopback RTSP bridge, and on-demand FFmpeg relay |
| Account setup | `*.moto.5gencare.com` `TCP 3388` (TLS) | `cloud.py`, `auth.py`, `config_flow.py` | Email-code login, session rotation, device listing, and credential renewal |
| Default camera data | Routed vendor host `TCP 2288` (TLS) | `telemetry.py`, `coordinator.py`, `events.py` | 60-second telemetry poll, allowlisted writes, playlists, and push detections |
| Incoming LAN data | Camera-initiated `TCP 2278` redirected to HA | `f3.py`, `local.py` | Optional local listener using X25519 + NaCl Box and the shared telemetry parser |

On entry unload, Home Assistant cancels entry-owned tasks, loopback listeners, remote sockets, local peer sessions, and running FFmpeg processes so reloads leave no orphan streams behind.

## Reverse-engineering the 5GenCare protocols

Most of the integration's design came out of iterative protocol probes on a physical Motorola Nursery VM65 Connect (`VM65CONNECT`, hardware `V1.2.03`, firmware `V1.6.37`), cross-checking edge cases against the Android `2.2.18` native LAN behavior and later confirming fixes on a VM85 Connect (`VM85CONNECT`) and a PIP1610 HD Connect (`PIP1610HDCONNECT`). No vendor binaries, APKs, or raw captures live in the repository; every protocol layer is an independent Python implementation backed by synthetic test vectors.

### Dead ends on local telemetry probes

Once local video over MagicP2P worked, the first attempt to pull temperature and Wi-Fi readings off the cloud probed services directly behind the camera's TCP `77` tunnel (October 9, 2026, read-only probes on `VM65CONNECT V1.6.37`):

- Authenticated RTSP `GET_PARAMETER` requests for `temperature_reading` and `wifi_signal` returned `200 OK` with an empty body.
- Tunneling to internal HTTP port `9090` reached a live service inside the camera, but every tested getter path, including Hubble-style temperature endpoints, returned `404` or timed out.
- Several tunnel handshakes returned `ok 0 dconn` and immediately dropped with reset or EOF, confirming that tunnel authentication alone does not prove an internal port is usable.

Because those local surfaces exposed no working telemetry API, initial sensor and control support went through the vendor's TLS control channel on port `2288`, and local telemetry later came from intercepting the camera's own outbound port `2278` connection instead.

### Control protocol, value quirks, and the false-PTZ trap

On the control channel, lines are LF-terminated ASCII. Authenticating with `app <owner-id> <camera-magic-token>` returns `app 1 OK` (without calling `v3_session` or rotating account tokens), and idle links use `ping`/`pong` keepalives (the mobile app even answers `pong` with `pang`). Querying `caplist` returned 43 capabilities on `VM65CONNECT V1.6.37`, each carrying five fields: name, access marker (`w` for writable), type, minimum, and maximum. Batch reads use `get <count> <name> ...` and writes use `set <name> <value>`.

Testing live reads and reversible writes against the camera and app exposed several non-obvious mappings:

- `temperature_reading` arrives as a signed integer in tenths of °C (`-200` to `500`), while `temperature_low` and `temperature_high` alert thresholds are whole °C.
- `wifi_signal` reports quality percentage (`0` to `100`), not RSSI in dBm.
- `night_vision` maps `0` to off, `1` to on, and `2` to automatic, which differs from older Hubble cameras.
- `video_bitrate` indices `0` through `3` correspond to `160`, `480`, `640`, and `1000 kbit/s`.
- `set existsongs 1` returns 20 built-in MP3 filenames, played with `set playing <name>` and stopped with `set audio_control 0`. The microSD getter used by the app returned only audio fields and no storage metadata, so storage entities stay omitted.

The biggest trap was PTZ. Early `0.4.0` releases exposed pan/tilt buttons on `VM65CONNECT` because the camera replied to directional commands. Checking the replies and comparing before/after snapshots caught the bug: `VM65CONNECT` never advertised `pan`, `tilt`, or `ptz` in `caplist`, directional commands echoed `stop`, `origin` echoed `0`, and the framing never moved. Starting in `0.8.0`, the integration creates PTZ buttons strictly from advertised writable capabilities and rejects false acknowledgements. Real directional pan/tilt was later validated on `PIP1610HDCONNECT`, which advertises writable `pan`, `tilt`, and an integer `ptz` capability.

### Cross-model surprises on `VM85CONNECT`

When a `VM85CONNECT` (`V1.6.45`) owner tested the integration in [issue #18](https://github.com/eduardobittencourt/motorola-nursery-ha/issues/18#issuecomment-6452538946), two assumptions from `VM65CONNECT` broke immediately:

1. In `0.5.5`, `v3_dlist` returned a 30-byte SID device value that failed validation because the initial parser treated `20` as a hard upper bound. Checking the Android `2.2.18` v1 SID algorithm showed `20` is only the minimum padding width (`%-20s`), not a truncation limit. Raising the accepted input bound to 30 bytes without changing the HMAC algorithm matched the native SID vectors for both 20- and 30-byte IDs.
2. In `0.5.6`, the local handshake on TCP `77` stalled because `VM65CONNECT` sends `ok 0 dconn`, a space, the 78-byte echoed `SID`, and a delimiter before media bytes begin, while `VM85CONNECT` sends only the ten-byte `ok 0 dconn` prefix and waits for the first RTSP request, matching Android `2.2.18`'s ten-byte case-insensitive comparison. Switching the handshake to accept `ok 0 dconn` immediately and strip an optional `SID` echo lazily on receive unblocked `VM85CONNECT` live video (cross-checked alongside complementary WEB2 relay research in [Paradox101/motorola-babycam-ha-bridge](https://github.com/Paradox101/motorola-babycam-ha-bridge/blob/main/research/docs/magic-web2-protocol.md)).

### Cracking the outbound FePe V3 (`F3`) session

With local MagicP2P probes exhausted, moving telemetry off the cloud meant speaking the camera's own outbound FePe V3 protocol on TCP `2278`. Analyzing the 72-byte greeting revealed that its fixed XOR mask is a public constant: the first 72 bytes of the Blowfish P-array. Underneath the mask sits a 16-byte header containing `V3\0\0` at a random offset, an ephemeral X25519 public key, and a 24-byte nonce. After the camera echoes the header and nonce with its own public key, the server encrypts a random 1024-byte rolling table using NaCl `Box`.

Two more findings made local operation self-contained:

- Camera registration needed no active cloud session and no captured vendor bootstrap payload: sending a generated UTC timestamp in BusyBox `date` format together with the saved device identifier in both MagicP2P setup fields completed initialization locally.
- Camera-originated `sounddetect2` notifications on `VM65CONNECT V1.6.37` carried a fifth opaque metadata field (an upload hint) absent from the app-facing cloud stream. `local.py` validates the camera token, accepts and discards that bounded hint without exposing it, acknowledges with `notify 1 1`, and routes the normalized four-field event through the shared parser.

Live validation with the camera's WAN blocked at the router read all 24 allowlisted fields across 60-second polls, socket reconnects, and Home Assistant reloads, verified all 16 non-audio settings (with visible image changes for inversion, brightness, and night vision), and checked lullaby speaker levels 2 and 3 by watching the camera microphone's AC signal rise during white-noise playback and drop back after stop.

## Local video: MagicP2P tunnel, loopback RTSP, and FFmpeg relay

Opening a video stream starts in `protocol.py`. Given the account's 32-bit user ID, device identifier (3 to 30 bytes), and MagicP2P token (3 to 27 bytes), `generate_sid` derives a 32-byte key using the native minimum padding widths (`20` and `27` bytes), computes an HMAC-SHA256 digest over the device identifier, and assembles a 78-byte lowercase v1 `SID`. `build_handshake` sends the 92-byte native LAN request on TCP `77`:

```text
888 06667 078 <78-byte-sid>
```

Once the ten-byte `ok 0 dconn` acknowledgement arrives, `MagicP2PTunnel` begins forwarding RTSP immediately and strips any optional `SID` echo on receive, even when the echo and initial cipher prefix arrive split or coalesced across TCP reads. The first decoded response carries an eight-second timeout (`CONNECT_TIMEOUT`) so stalled handshakes release quickly, and established streams carry a 20-second idle timeout (`STREAM_IDLE_TIMEOUT`) so a camera that loses power or Wi-Fi without closing TCP cannot hold an `RtspBridge` slot indefinitely. Closing a tunnel also bounds `wait_closed()` to eight seconds and calls `transport.abort()` if a dead peer stalls graceful teardown.

After the handshake, `MagicCipher` maintains independent send and receive byte-rolling states seeded by a random prefix (`len(token) + 1` bytes) prepended to the first packet in each direction. Stream transforms run inside executor workers protected by per-direction `asyncio.Lock` instances and `asyncio.shield` on cancellation so heavy video chunks never block Home Assistant's event loop or corrupt cipher state mid-cancel.

Two private loopback listeners sit between the tunnel and Home Assistant's native `stream` component:

1. `RtspBridge` (`bridge.py`) listens on `127.0.0.1` on an ephemeral port (capped at four concurrent connections via an `asyncio.Semaphore`), forwarding conventional RTSP over TCP straight through `MagicP2PTunnel`.
2. `FfmpegRelay` (`transcoder.py`) listens on a second ephemeral `127.0.0.1` HTTP port under a random 24-byte URL path (`/<token>.ts`) and spawns FFmpeg only when a viewer requests the stream.

Because the camera sends H.264 video paired with PCMA audio that HLS clients reject, the relay copies video frames untouched and transcodes audio to mono AAC on the fly:

```sh title="FFmpeg relay pipeline spawned on demand by transcoder.py"
ffmpeg -hide_banner -loglevel error -nostdin \
  -rtsp_transport tcp -i rtsp://127.0.0.1:<bridge_port>/... \
  -map 0:v:0 -map 0:a:0? \
  -c:v copy -c:a aac -ac 1 -ar 16000 -b:a 48k \
  -f mpegts -mpegts_flags +resend_headers -muxdelay 0 pipe:1
```

Viewers share Home Assistant's native Stream pipeline, so snapshots and HLS playback with audio work without go2rtc or a separate WebRTC add-on. Enabling **Preload stream** in the camera entity settings keeps the connection warm for faster live viewing and lets Home Assistant reconnect automatically after a camera outage.

## Account setup, entities, and real-time detections

Adding the integration through **Settings > Devices & services > Add integration > Motorola Nursery** opens certificate-verified TLS to `9.moto.5gencare.com:3388` (`cloud.py`). It generates a fresh 32-character uppercase alphanumeric client identity, requests a six-digit email code via `v3_otp`, exchanges it with `v3_loginset`, fetches the seven-field camera records with `v3_dlist`, derives the local RTSP access token (`SHA-1` of the camera's magic token concatenated with the application's shared RTSP password), and asks for the camera's local IP address or hostname. `cloud.py` enforces strict ASCII token validation (`atom`) and follows `-6 <vendor-host>` account-routing replies up to two hops as long as the redirected host matches `*.moto.5gencare.com`.

Session resumption (`v3_session`) rotates the cloud token on every call, invalidating the previous token, so the integration persists the replacement to the config entry before issuing the next request. The six-digit email code is never stored. If a local video connection fails on an account-linked entry, credential renewal runs serialized behind a cooldown; ordinary local viewer disconnects never trigger renewal, and an internal RTSP rejection alone does not trigger it either. Rejected cloud sessions open Home Assistant's standard reauthentication flow without sending unsolicited email codes.

Once connected, the integration exposes entities across nine platforms (`camera`, `sensor`, `binary_sensor`, `number`, `select`, `switch`, `button`, `media_player`, and `event`) strictly from capabilities and bounds advertised by the camera itself:

| Platform | Exposed entities | Notes |
| --- | --- | --- |
| `camera` | Live video and snapshots | Local MagicP2P + FFmpeg H.264/AAC relay |
| `sensor` | Temperature (°C), Wi-Fi signal (%), read-only bitrate (when no quality control is advertised) | Shared 60-second poll; does not rotate account sessions |
| `binary_sensor` | Motion detected, Sound detected | 10-second pulse with `last_detected` timestamp |
| `event` | Motion, Sound | Emits `detected` on every notification, even inside the 10-second window |
| `select` | Night vision (`off`/`on`/`auto`), anti-flicker (`50`/`60 Hz`), video quality (`160`/`480`/`640`/`1000 kbit/s`), motion-zone mode | Options follow camera-advertised bounds |
| `number` | Brightness, speaker volume, motion/sound sensitivity, low/high temperature thresholds | Validated against advertised min/max ranges |
| `switch` | Image inversion, low/high temperature alerts, four motion-zone toggles | Every write reads back before updating HA state |
| `button` | Directional pan/tilt and origin | Created only when individual writable PTZ capabilities are advertised, never inferred from model names |
| `media_player` | Built-in lullabies (20 tracks on tested units), stop, and volume | Playlist loads separately from telemetry without playing audio during discovery |

Controls stay behind a strict allowlist. Firmware updates, factory reset/reboot, storage formatting, debug shell access, custom song upload or deletion, and arbitrary protocol commands are blocked in code.

In default cloud mode, `events.py` holds one persistent certificate-verified TLS socket to port `2288` so motion and sound notifications arrive immediately instead of waiting for the 60-second poll. The listener answers `ping`/`pong` keepalives, reconnects with bounded backoff, validates four-field notifications (`notify <token> <type> <event-id>`) against the camera token, maps both `sounddetect` and `sounddetect2` to `sound`, and deduplicates replays with a 128-entry ring buffer. Alongside the binary sensors and native event entities, each detection fires a privacy-minimized `motorola_nursery_event` on the Home Assistant event bus carrying only the device identifier, `event_type` (`motion` or `sound`), and timestamp, with no media URLs, filenames, or tokens:

```yaml title="Home Assistant automation forwarding camera detections to a phone"
alias: Nursery motion or sound alert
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
  - action: notify.mobile_app_phone
    data:
      title: Nursery camera
      message: "Detected {{ trigger.event.data.event_type }}."
```

## Experimental incoming LAN mode (F3 on TCP 2278)

While video on TCP `77` is always local, default readings, controls, and detections still depend on vendor port `2288`. Because the camera initiates its control connection outward to TCP `2278`, ordinary LAN reachability to the camera IP is not enough to intercept it.

Enabling **Reconfigure > Use local entity readings** opens one shared listener in `local.py` on Home Assistant's TCP port `2278` and registers the saved camera credentials without creating a cloud session. On the router, you add a DNAT rule redirecting only the camera's outgoing TCP `2278` traffic to the Home Assistant host on port `2278`, plus source NAT if Home Assistant would otherwise reply directly on the same subnet and bypass the redirecting gateway.

`f3.py` negotiates the 72-byte masked X25519 greeting (10-second handshake deadline) and NaCl `Box` rolling table exchange, then hands the socket to `LocalPeer` (30-second registration/setup deadline). From there, `LocalPeer` authenticates the camera against the saved credentials and multiplexes heartbeats, unsolicited detections, 60-second telemetry polls, allowlisted setting writes, and lullaby commands through the same `TelemetryClient` parser used in cloud mode. On disconnect, cached capabilities and availability invalidate immediately while preserving entity IDs. Framing errors close the peer to prevent request/response desynchronization, whereas a fully consumed invalid playlist reply retries on its own without dropping readings or events.

Two security and operational boundaries come with this mode:

- NaCl `Box` protects and authenticates the initial 1024-byte rolling table, but the legacy rolling cipher (`F3Cipher`) that follows does not authenticate each individual message. Keep TCP `2278` restricted to the camera network and never publish it to the internet.
- Local mode has no cloud fallback and disables automatic credential renewal. If a factory reset or account relink rotates the camera's credentials, you refresh them manually by re-running account setup.

## Ongoing experiment: zero-cloud local QR pairing

Incoming LAN mode takes runtime telemetry off Motorola's servers, yet the camera still depends on internet reachability in practice. During offline testing on `VM65CONNECT`, the firmware kept probing a hardcoded public IP and querying external initialization services; when those reachability checks fail on an ordinary LAN without WAN, the camera can repeat DHCP discovery, interrupt local media, or refuse to finish a cold boot until internet access returns.

An active experiment on the [feat/local-pairing-beta](https://github.com/eduardobittencourt/motorola-nursery-ha/tree/feat/local-pairing-beta) branch (`0.9.0b6`) tries to remove both the Motorola account and that last internet dependency. Instead of signing in to 5GenCare, Home Assistant generates fresh local credentials, displays a black-on-white Wi-Fi pairing QR code inside the config flow (light theme recommended for the lens), and exposes three source-restricted bootstrap listeners in `bootstrap.py` for the camera's reserved RFC1918 address:

| Listener port | Lifecycle | Role in local provisioning |
| --- | --- | --- |
| `TCP 3378` | 10-minute pairing window | Accepts F3 `dreg` enrollment from the camera during QR setup |
| `TCP 4400` | Runtime | Serves the UTC startup clock in BusyBox `date` format (`%m%d%H%M%Y.%S`) |
| `TCP 40280` | Pairing and runtime | Bounded SDK HTTP-DNS responder resolving only the camera's HA selector (`<ha-ip>.5gencare.com`), with no upstream queries |

With local LAN DNS overrides pointing `<ha-ip>.5gencare.com` and `<ha-ip>.5gencare.com.lan` to Home Assistant, a locally paired camera connects straight to Home Assistant on `TCP 2278` without a gateway DNAT rule. The branch also includes a local **Change Wi-Fi** flow that reuses the saved camera keys without replacing the entry or losing entity IDs.

On a physical `VM65CONNECT`, this beta already completed fresh-credential QR enrollment, local readings, and H.264/AAC video, and recovered from a WAN-blocked cold boot when the network supplied a local answer to the camera's public-IP connectivity probe. Three open hurdles still stand between that routing-assisted proof and a self-contained offline setup on an ordinary LAN:

- The camera's hardcoded public-IP reachability probe still has to be answered or bypassed on the network; without a response, the firmware treats itself as offline and can drop local services.
- The SDK can send its `TCP 40280` HTTP-DNS requests directly to hardcoded public resolver IPs, which ordinary DNS overrides cannot redirect. Intercepting them still requires external router forwarding that preserves the camera's source address.
- Reconnecting incoming control cleanly after an integration reload while offline, along with other models and prolonged offline uptime, still needs investigation.

If you want to help push this across the finish line, test on another Motorola Nursery model, or investigate the firmware's reachability checks, issues and pull requests on [motorola-nursery-ha](https://github.com/eduardobittencourt/motorola-nursery-ha) against `feat/local-pairing-beta` are welcome.

## Hardware compatibility and known limits

Each entry below records behavior tested on physical hardware; synthetic protocol tests do not extend retail-model compatibility:

| Model | Firmware | Confirmed hardware scope |
| --- | --- | --- |
| `PIP1610HDCONNECT` (HW V1.0) | `V1.2.15` | Email-code login, local H.264/AAC snapshot and HLS playback, temperature and Wi-Fi readings, motion/sound events, advertised settings, lullaby playback/volume, and directional pan/tilt controls (integer `ptz` capability) |
| `VM65CONNECT` (HW V1.2.03) | `V1.6.37` | Email-code login, local H.264/AAC snapshot and HLS playback, temperature and Wi-Fi readings, motion/sound events, advertised settings, and incoming LAN readings, motion, controls, and lullabies |
| `VM85CONNECT` | `V1.6.45` | Owner-reported account setup, local connection, and live video in [issue #18](https://github.com/eduardobittencourt/motorola-nursery-ha/issues/18#issuecomment-6452538946) (initial temperature and motion check; audio, writable controls, and prolonged use remain unvalidated) |

Several limits remain open by design or lack physical hardware evidence:

- Automatic camera IP discovery is not implemented; you enter the camera's static IP or hostname during setup or reconfiguration.
- Two-way talkback is not integrated, and microSD endpoints used by the vendor app returned no data on the tested `VM65CONNECT`.
- In incoming LAN mode, WAN-blocked readings, motion, settings, and lullabies were exercised on `VM65CONNECT`, while offline sound detections (sound arrived right after the WAN block expired in testing), cold boot while offline, prolonged offline operation, and physical PTZ over incoming LAN still need hardware validation.
- Long-term session expiry, real-world credential rotation recovery, account sharing, concurrent phone or multi-HA sessions, and other vendor regions remain unverified.

## Offline test suite and CI hygiene

The repository ships 351 collected pytest cases across 15 modules under `tests/`, exercising synthetic peers, loopback listeners, and reserved documentation addresses without contacting Motorola servers, sending email, or touching real hardware. The suite covers MagicP2P short and long ACK paths, 30-byte device IDs, fragmented cipher prefixes, silent-stream timeouts and bounded tunnel teardown, `-6` OTP redirects, F3 handshakes and malformed-frame disconnects, capability withdrawal, cloud-outage isolation while local video keeps playing, and clean entry unload.

CI reproduces two complete hash-locked environments on Linux x86-64 with Python `3.14.8` or newer (`requirements-test-current.lock` and `requirements-test-minimum.lock`), installing wheels only except for two hash-verified source exceptions (`mock-open` and `pyric`) with build isolation disabled:

```sh title="Install the current hash-locked environment and run all checks"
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

Releases package integration-only ZIP assets for HACS, and external pull requests run static analysis through a maintainer-approved workflow so scanner credentials stay isolated from contributor code.
