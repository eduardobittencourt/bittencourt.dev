---
title: "Local and cloud video for Tuya cameras in Home Assistant"
summary: "Pure-Python Home Assistant integration in the default HACS catalog, tested on devices like the Positivo Smart Câmera Wi-Fi com Bateria and the Maxi-Cosi See Pro baby monitor, speaking Tuya 3.3 and 3.4 encrypted LAN signaling, AES/KCP media, MQTT wake, and WebRTC."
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
    note: "Added automatic pruning of stale camera devices from the Home Assistant device registry on refresh and enabled manual deletion for unconfigured cameras while blocking removal of active ones."
  - date: 2026-12-21
    note: "Released 0.5.1 restoring direct WebRTC playback with mono 8 kHz PCMU or PCMA audio on persistent LAN cameras while keeping the parallel AAC FFmpeg relay for HLS and recordings."
  - date: 2026-12-21
    note: "Released 0.5.0 with protocol 3.4 LAN media and persistent TCP 6668 signaling, conservative H.264 Main Level 5.1 to 3.1 SPS normalization, directional PTZ and baby-monitor entities, faster 3.3 battery snapshots with a three-second post-snapshot telemetry window, corrected battery scaling, and wake activity counters."
  - date: 2026-10-26
    note: "Released 0.4.0 (after 0.4.0b1 and 0.4.0b2) moving LAN signaling, AES/KCP media, MQTT wake, and WebRTC into pure Python tasks, removing the Go binary and loopback IPC, pinning aiortc for PyAV 19 compatibility, and renaming the integration domain to tuya_camera."
  - date: 2026-10-23
    note: "Released 0.3.4 with native protocol 3.3 LAN signaling and AES/KCP media, corrected 8 kHz PCM16 audio and H.264 clocks, removed the standalone add-on and ONVIF gateway, and joined the default HACS catalog."
  - date: 2026-10-12
    note: "Released 0.3.3 fixing local sensor registration and shipping schema-driven LAN controls and telemetry without cloud fallback."
  - date: 2026-10-05
    note: "Released 0.3.0 through 0.3.2 replacing the standalone add-on, ONVIF, and MediaMTX stack with a managed integration, bounded FFmpeg snapshot probing, and single-manifest HACS discovery."
  - date: 2026-09-26
    note: "Started the project as a Home Assistant add-on and Go bridge exposing Tuya mobile cameras over ONVIF and RTSP."
---

Many Tuya Smart and Smart Life Wi-Fi cameras, such as the Positivo Casa Inteligente Smart Câmera Wi-Fi com Bateria (`11188736`) and the Maxi-Cosi See Pro baby monitor, lock live video and settings inside the mobile app. They skip ONVIF completely, and connecting them to Home Assistant usually meant creating a Tuya Developer Portal project, copying device IDs and local keys by hand, or stacking separate add-ons, MediaMTX, and ONVIF gateways just to get a choppy stream without sound.

[tuya-camera-ha](https://github.com/eduardobittencourt/tuya-camera-ha) solves this as a pure-Python custom integration in the default HACS catalog (`v0.5.1`). It targets Home Assistant `2026.9` or newer on Linux with FFmpeg, `tinytuya==1.22.0`, `paho-mqtt>=2.1.0`, and an immutable upstream `aiortc` commit pinned for PyAV 19 compatibility. You sign in through the Home Assistant UI with a Tuya Smart or Smart Life account, and the integration discovers the cameras, speaks Tuya protocol `3.3` and `3.4` encrypted LAN signaling and AES/KCP media where supported, wakes sleeping battery models over MQTT, and exposes native camera entities alongside schema-driven local controls.

## From add-on bridge to pure-Python integration

The integration went through three architectures between September and December 2026 before landing on its current shape:

| Stage | Releases | Runtime layout |
| --- | --- | --- |
| Standalone add-on | Initial prototype (2026-09-26) | Home Assistant Supervisor add-on, Go media bridge, and ONVIF/MediaMTX gateway |
| Managed Go binary | `0.3.0b1` to `0.3.4` | Custom integration downloading checksum-pinned Linux amd64/AArch64 Go binaries, private loopback RTSP, FFmpeg relay, and loopback HTTP IPC for shared LAN DPs |
| Pure Python | `0.4.0b1` to `0.5.1` | All signaling, AES/KCP media, MQTT wake, and WebRTC run as asyncio tasks inside `custom_components/tuya_camera`; HACS distributes a single Python ZIP |

Dropping the Go executable in `0.4.0` removed cross-architecture binary builds, startup binary verification, and the loopback IPC hop between Python entities and the Go LAN socket. One Python `LanSignaling` connection now owns both DP controls and media negotiation, while FFmpeg stays limited to snapshot decoding and on-demand stream adaptation. At the same time, the integration domain and package were renamed from `tuya_camera_bridge` to `tuya_camera` (`tuya_camera.zip`).

## Architecture and transport ownership

`__init__.py` sets up one `MediaRuntime` (`media/runtime.py`), one `FfmpegRelay` (`transcoder.py`), and one `LocalCamera` (`lan.py`) per discovered camera under an account config entry. Account login and camera discovery run through a vendored `tuya-mobile` client (`api.py`), which uses the account password once during login and stores only the resulting session tokens (`sid`, `ecode`, `uid`) and device provisioning metadata in Home Assistant's private config entry.

![Architecture of the Tuya Camera Home Assistant integration showing protocol 3.3 and 3.4 LAN signaling on TCP 6668, UDP AES/KCP media, Tuya cloud login and MQTT/aiortc wake signaling, and parallel direct RTSP WebRTC and FFmpeg AAC relay playback paths](./architecture.svg)

| Path | Endpoint | Modules | Role |
| --- | --- | --- | --- |
| Account and provisioning | Regional Tuya mobile HTTPS API | `api.py`, `region.py`, `vendor/tuya_mobile` | App-namespace login (`Tuya Smart` or `Smart Life`), camera discovery, local key and DP schema fetch |
| LAN signaling and media | Camera `TCP 6668` + `UDP` | `media/lan.py`, `media/crypto.py`, `media/kcp.py` | Protocol `3.3`/`3.4` framing, session key negotiation, SDP/STUN ICE, HMAC-SHA1 UDP, and KCP reassembly |
| Local controls and telemetry | Shared `TCP 6668` or TinyTuya | `lan.py`, `entity.py`, platform modules | Schema-driven DP discovery, allowlisted commands, and local-only state updates |
| Cloud wake and WebRTC | Tuya MQTT `TLS 8883` + STUN/TURN | `media/cloud.py` | Sleeping-camera wake, trickle-ICE WebRTC via `aiortc`, and H.265 `fmp4Stream` data channel |
| Loopback playback | `127.0.0.1` RTSP and HTTP | `media/rtsp.py`, `media/h264.py`, `transcoder.py`, `camera.py` | Direct H.264/G.711 RTSP for WebRTC and parallel AAC MPEG-TS FFmpeg relay for HLS and recordings |

On unload or Home Assistant shutdown, `RuntimeData.stop()` cancels owned tasks, closes sockets and loopback listeners, and terminates FFmpeg process groups. When the final viewer leaves a `MediaSource`, cleanup runs to completion even if the caller task gets cancelled, preventing a subsequent request from attaching to a half-closed session. Since December 27, 2026 (`main`), refreshing an account also prunes cameras removed or re-paired in the Tuya app from Home Assistant's device registry and enables manual deletion of stale devices while blocking deletion of active ones.

## Encrypted LAN signaling, AES/KCP media, and DP entities

During setup, the integration discovers cameras in categories `sp` and `dghsxj` (and probes uncategorized devices with `smartlife.m.rtc.config.get`), then resolves each camera's private IPv4 address locally using TinyTuya's UDP scanner or an exact MAC lookup in `/proc/net/arp`. `lan.py` accepts only RFC1918 IPv4 addresses and rejects DNS names, WAN hosts, loopback addresses, and cloud metadata endpoints.

### Protocol 3.3 and 3.4 on TCP 6668

`media/lan.py` and `media/crypto.py` speak Tuya's `0x55AA` / `0xAA55` framing on TCP port `6668` with AES-ECB payloads (the fixed wire format expected by camera firmware):

- Protocol `3.3` encrypts signaling frames directly with the camera's 16-byte static local key and checks integrity with CRC32. Because static keys and CRC framing cannot prove freshness against replay, protocol `3.3` cameras belong on a trusted, isolated LAN and open TCP `6668` on demand.
- Protocol `3.4` runs a three-step session-key handshake on connect (`cmd 3` sends a 16-byte client nonce, `cmd 4` returns the camera's 16-byte nonce plus HMAC-SHA256 of the client nonce, and `cmd 5` proves the client knows the camera nonce). Both sides derive the session key with raw AES-ECB over `local_nonce XOR remote_nonce`, and every frame carries an HMAC-SHA256 trailer.
- Always-on protocol `3.4` cameras, like the Maxi-Cosi See Pro, keep one shared persistent TCP `6668` connection with seven-second heartbeats, reused across DP controls, snapshots, and live streams. Wired `3.3` cameras use short connections outside playback, and battery models such as the Positivo Smart Câmera Wi-Fi com Bateria (`11188736`) open the socket only during active media or command windows.

### UDP AES/KCP media transport

When a viewer opens a LAN stream, `LanSession` sends a `cmd 32` SDP offer (`a=rtpmap:6001 AES/KCP 330`, `ice-ufrag`, `ice-pwd`, and a random 16-byte `aes-key`) along with a host UDP candidate over TCP `6668`. After the camera answers with its own credentials and UDP port, `LanSession` completes STUN Binding ICE checks directly on the LAN.

Every media datagram on that UDP socket carries a trailing 20-byte HMAC-SHA1 tag computed with the negotiated `aes-key`, checked before any bytes enter the transport parser. Inside the authenticated datagrams sits `media/kcp.py`, an independent Python implementation of the KCP wire format (`skywind3000/kcp`) configured in message mode with no FEC, a 512-segment receive window, a 1376-byte MSS, a 4 MiB reassembly ceiling, and at most 20 retransmissions across up to 8 conversations.

Each reassembled KCP message is AES-CBC encrypted with a random 16-byte IV and PKCS7 padding (`seal` / `open_media_packet`). After sending the MD5 firmware login token (`media_password||local_key`) and five startup packets, the camera streams H.264 video frames (`0x10003`) on a monotonic 90 kHz clock and audio frames (`0x10005`). `open_media_packet` distinguishes RTP-wrapped G.711 audio (payload type `0` for `PCMU/8000/1`, payload type `8` for `PCMA/8000/1`, requiring a non-zero SSRC) from legacy raw little-endian PCM, which gets byte-swapped into network-byte-order `L16/8000/1`.

### Schema-driven DP entities and TinyTuya

Entities are registered across seven Home Assistant platforms (`camera`, `switch`, `select`, `number`, `sensor`, `binary_sensor`, and `button`). A schema declaration alone is never enough to create an active entity: `async_setup_confirmed_entities` waits for a valid camera DP report matching the declared type, range, or enum before exposing it, and disables previously registered unconfirmed entities while keeping their IDs and user overrides intact.

| Platform | Exposed entities (when reported by the camera) |
| --- | --- |
| `camera` | Live video, fresh JPEG snapshots, transport state, and `media_activity` counters |
| `switch` | Motion, PIR, person, sound, and cry detection; temperature alarms; lullaby; privacy; recording; indicator; image flip; OSD; WDR; tracking; zones; siren; keep-awake |
| `select` | Night vision, motion/sound sensitivity, recording mode, anti-flicker, working/light modes, and lullaby mode/control/track/playback |
| `number` | Speaker volume, PIR sensitivity, low-battery threshold, motion alarm interval, and low/high temperature thresholds |
| `sensor` | Battery, power source, SD card status and formatting progress, temperature, humidity, and cry translation phase/result |
| `binary_sensor` | LAN connection plus ten-second pulses for fresh motion, sound, and cry reports (disabled by default on battery cameras) |
| `button` | Stateless LAN PTZ directions (`ptz_control`) and `ptz_stop` when declared writable in the schema |

On cameras using the Python LAN media path, `MediaLANDevice` shares the `LanSignaling` socket so entity commands and reports ride over TCP `6668` without opening a competing connection or issuing `UPDATEDPS` queries mid-stream. Other control profiles use `tinytuya==1.22.0` behind a thread-local log filter that suppresses TinyTuya debug lines containing keys or payloads. Local controls and telemetry never fall back to the cloud, and destructive functions like SD formatting, factory reset, and unidentified raw alarm commands stay blocked.

## Cloud signaling, MQTT wake, and WebRTC

Cameras without a supported LAN media path use `media/cloud.py`, which fetches `smartlife.m.rtc.config.get` and the regional MQTT broker (`mobileMqttsUrl`) over `TLS 8883` using `paho-mqtt`. Each broker connection generates a fresh client ID suffix (`<package>_mb_<random>_DEFAULT`) so opening Home Assistant does not kick the vendor mobile app or another camera session off the account.

A LAN authentication or negotiation failure never silently falls back to cloud video. Cloud signaling does step in when a sleeping LAN camera refuses TCP `6668`: `MediaRuntime._open()` publishes a wake payload (the CRC32 of the camera's local key) to MQTT topic `m/w/<camera_id>` and polls LAN TCP `6668` for up to 12 seconds. If the camera still has not opened its LAN port, it starts a short `CloudSession` media wake until the first video frame arrives, then closes the cloud session and connects over LAN.

For cloud-streamed cameras, `CloudSession` negotiates trickle-ICE WebRTC through `aiortc`. H.264 cameras use a narrowly isolated raw RTP receiver hook on `RTCRtpReceiver` that preserves `aiortc`'s RTCP and NACK handling. H.265 cameras (`codecType == 4`) open Tuya's `fmp4Stream` data channel, send `{"type": "codec", "msg": ""}`, and unpack HEVC video and audio (including Tuya codec `101` L16 PCM) into the same `MediaSource` pipeline.

Because the published `aiortc 1.15.0` release is incompatible with Home Assistant's PyAV 19 (`av==19.1.0`), `manifest.json` pins `aiortc` to immutable upstream commit `10ccd168528d93996d013d0ecfae679c3a764b68`. Installing the integration therefore requires reachability to both GitHub and PyPI without downgrading Home Assistant's bundled PyAV.

## Playback architecture: SPS normalization, direct WebRTC, and AAC relay

Inside `media/rtsp.py`, one `MediaSource` shares a single camera session among every active consumer through bounded 512-packet queues, disconnecting slow readers so memory stays flat. Two specific quirks shaped how streams leave `MediaSource`.

### Lowering overstated H.264 Main Level 5.1 SPS headers

Several Tuya 720p cameras advertise H.264 Main profile Level `5.1` (`4d 00 33`) in their SPS NAL units even though the actual bitstream is 720p at 30 fps or less and fits well inside Level `3.1` (`1f`). Strict WebRTC decoders reject Level `5.1` outright.

`media/h264.py` (`normalize_sps`) parses the Exp-Golomb fields of each SPS NAL unit and rewrites byte 3 from `0x33` to `0x1f` without re-encoding, strictly when all checks pass:

- NAL length between 5 and 256 bytes, header type SPS (`39`, `71`, or `103`), and profile/level prefix `4d 00 33`.
- Resolution exactly `80 x 45` macroblocks (`1280 x 720`), `frame_mbs_only_flag = 1`, `direct_8x8_inference_flag = 1`, and at most 5 reference frames.
- Valid VUI timing at `<= 30 fps` (`scale <= 60 * tick`, allowing `fixed_frame_rate_flag = 0` for VFR cameras) and a single VCL HRD schedule capped at 14 Mbps for both bit rate and CPB size.

Any SPS outside those bounds passes through untouched.

### Direct WebRTC with G.711 alongside a parallel AAC FFmpeg relay

Home Assistant's HLS and recording `stream` worker silently drops G.711 (`PCMU`/`PCMA`) audio, while WebRTC cards and browsers handle H.264 with mono 8 kHz `PCMU` or `PCMA` directly and fall back to MSE when forced through an incompatible audio path. Starting in `0.5.1`, `tuya_camera` serves both paths in parallel off the same `MediaSource` session:

1. `RtspServer(..., direct=True)` binds a direct loopback RTSP listener lazily on first lookup for persistent LAN cameras sending H.264 and mono `PCMU/8000/1` or `PCMA/8000/1`. `TuyaCamera.stream_source()` returns this `127.0.0.1` URL (random 24-byte path, ephemeral port) so WebRTC providers negotiate native audio without transcoding. The server caps pending handshakes at 8 (5-second `DESCRIBE` timeout, up to 1-second wait for a free slot before returning `503`), active direct viewers at 4, and playback start at 10 seconds. If a camera switches audio codec mid-stream (for example to `L16`), `_adapt_g711` converts samples via `audioop-lts` so existing direct readers keep their negotiated G.711 format while matching G.711 packets pass through unchanged.
2. `FfmpegRelay` (`transcoder.py`) runs in parallel for HLS and recordings. `TuyaCamera.async_create_stream()` always points Home Assistant's shared `Stream` object at `FfmpegRelay`'s loopback HTTP endpoint (`http://127.0.0.1:<port>/<token>.ts`), even while direct WebRTC viewers are connected. `FfmpegRelay` reads from the separate internal loopback RTSP server (up to 32 clients) and spawns Home Assistant's FFmpeg on demand (capped at 4 concurrent FFmpeg slots and 16 HTTP clients):

```sh title="FFmpeg relay pipeline spawned on demand by transcoder.py (H.264 passthrough)"
ffmpeg -hide_banner -loglevel error -nostdin \
  -fflags +nobuffer -flags +low_delay \
  -fpsprobesize 0 -analyzeduration 500000 -probesize 512000 \
  -rtsp_transport tcp -timeout 35000000 -i rtsp://127.0.0.1:<internal_port>/<path> \
  -map 0:v:0 -map 0:a:0? \
  -c:v copy -c:a aac -ac 1 -ar 16000 -b:a 48k \
  -f mpegts -mpegts_flags +resend_headers -muxdelay 0 pipe:1
```

When a camera delivers H.265, `FfmpegRelay` replaces `-c:v copy` with software `libx264` (`-preset ultrafast -tune zerolatency -pix_fmt yuv420p -vf scale=-2:720,fps=15 -g 30 -b:v 1200k`). Snapshots invoke a short-lived video-only FFmpeg decode (`-frames:v 1 -f image2pipe -c:v mjpeg`) and verify the JPEG `0xFF 0xD8` marker; stale cached images are never returned to mask an offline camera.

## Battery camera wake, snapshots, and diagnostics

Battery cameras introduce tight timing and power constraints that wired cameras never hit. Home Assistant enforces a ten-second deadline on camera image requests, and waking a sleeping Tuya camera over MQTT can consume most of that budget.

- On `3.3` battery cameras such as the Positivo Smart Câmera Wi-Fi com Bateria (`11188736`), `FfmpegRelay` enables `fast_snapshot` (`-analyzeduration 1 -probesize 32 -threads 1`, video-only, `-fpsprobesize 0`) so FFmpeg decodes the first frame immediately after the camera starts streaming.
- After returning a snapshot on a `3.3` battery camera, `MediaRuntime._finish_snapshot` holds the open socket for up to three seconds if `wireless_electricity` has not arrived yet, avoiding extra `UPDATEDPS` queries that break video on `3.3` firmware while letting a viewer reuse the connection. On fresh `3.4` battery connections, missing read-only scalars are requested once (`cmd 18`) before the media offer.
- Standby performs zero LAN discovery, polling, or heartbeats. Last valid readings remain visible through `RestoreEntity` with their original `last_observed` timestamps and `connection_active: false`. Battery models also skip automatic recovery snapshots after media errors (`_needs_probe()` stays `False` when idle) so Home Assistant's polling loop never wakes a sleeping unit.
- Writing a setting to a sleeping camera serializes behind a shared wake operation (`battery_control` on `3.4` reserves TCP `6668` without starting LAN video; `3.3` holds a bounded video-only `control_session`) and waits for a fresh matching DP report before confirming the state.
- `sensor.py` corrects battery schemas that declare `scale: 1` and `max: 100` while already reporting whole percentages, undoing the earlier 10x division once during state restoration via `battery_scale: 0`.

To help spot whether dashboard previews or automations are draining a battery camera, each camera entity exposes `media_activity` counters alongside `cloud_wakes` in `extra_state_attributes` (starting at zero and resetting on reload, without waking the camera when read):

| Attribute / counter | What it counts |
| --- | --- |
| `media_activity.image_requests` | Fresh JPEG requests, including dashboard previews |
| `media_activity.recovery_snapshots` | Automatic image probes after a media error or 45-second video stall (skipped on battery cameras) |
| `media_activity.media_starts` | Attempts to open a shared `MediaSource` camera session |
| `media_activity.control_cloud_wakes` | Cloud wake attempts triggered when a LAN setting write cannot reach the camera directly |
| `cloud_wakes` | Media wake attempts sent over Tuya MQTT |

## Hardware compatibility and known limits

Physical compatibility documented in the repository comes from direct hardware validation; synthetic peers do not certify retail models.

| Model | Protocol / firmware | Confirmed hardware scope |
| --- | --- | --- |
| Positivo Casa Inteligente Smart Câmera Wi-Fi com Bateria (`11188736`) | Protocol `3.3`, firmware `1.1.48` | Tuya Smart account discovery, local H.264/PCM media, cloud HEVC/PCM media, live video and audio, fresh snapshots (including `fast_snapshot` and the post-snapshot telemetry window), LAN settings and telemetry, reload, and standby restoration |
| Maxi-Cosi See Pro | Protocol `3.4` (persistent LAN) | Shared `TCP 6668` signaling, UDP AES/KCP LAN media, H.264 Main Level `5.1` to `3.1` SPS normalization, direct mono 8 kHz G.711 WebRTC alongside the parallel AAC HLS relay, and baby-monitor entities (PTZ, temperature, humidity, cry detection, and lullabies) exercised live on `0.5.0`, `0.5.1`, and `main` |

Known limits remain documented in the repository:

- Retail model coverage is still narrow; account discovery alone does not guarantee playback support, and OEM-branded app logins, interactive MFA/captcha, two-way audio (talkback), NVRs, and doorbells are not supported.
- Internet access to Tuya is still required for authentication, cloud wake on sleeping cameras, and cloud-routed streams; fully offline daily operation is not established.
- Private Tuya mobile APIs can change without notice, and `manifest.json` pins `aiortc` to a GitHub commit archive, so installation needs access to both GitHub and PyPI.
- Software H.265-to-H.264 transcoding via `libx264` can load small Home Assistant hosts, and a cold battery camera's first snapshot can still exceed Home Assistant's ten-second image timeout.
- Multi-day idle/wake reliability and long-term battery endurance have not been measured.

## Offline test suite and CI discipline

The repository collects 258 pytest cases across 15 Python modules (`248` fast offline tests under `-m 'not media'` and `10` end-to-end `-m media` tests) plus a Node test suite (`tests/test_release_gate.cjs`) covering release gating. None of the tests contact Tuya servers or touch real hardware.

- Protocol and lifecycle tests (`test_python_transport.py`, `test_python_runtime.py`, `test_python_webrtc.py`, `test_lan.py`, `test_lan_connect.py`, `test_integration.py`) cover `3.3` and `3.4` framing, AES padding corruption, KCP loss/reordering/retransmission limits, SPS `5.1 -> 3.1` bounds, direct RTSP slot exhaustion and G.711 mid-stream adaptation, interrupted final-reader cleanup, and stale device pruning.
- End-to-end `-m media` tests spin up a synthetic Tuya TCP/UDP AES/KCP camera and exercise real FFmpeg, MediaMTX `1.21.1`, go2rtc `1.9.14`, and the loopback-only `scripts/webrtc_probe.py` across H.264, H.265 data channels, HLS, native G.711 WebRTC, and shared-socket DP commands.

CI builds a hash-locked CPython `3.14.8+` environment on Linux x86-64 using `uv` with build isolation disabled for four hash-verified source exceptions (`aiortc`, `pyric`, `pyturbojpeg`, and `tuya-mobile`), runs Ruff, pytest, release packaging (`scripts/package_release.py`), strict ZIP verification (`scripts/check_repository.py --archive dist/tuya_camera.zip`, checking member bytes, `SHA256SUMS`, path escapes, and symlinks), `gitleaks`, daily HACS and `hassfest` validation, and SonarQube Cloud quality gates combining Python, media, and JavaScript LCOV coverage:

```sh title="Reproduce the hash-locked test environment and checks locally"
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

Fork pull requests run the test suites without scanner credentials, while same-repository PRs enforce both the Actions `SonarQube scan` job and the native `SonarCloud Code Analysis` check before merge.
