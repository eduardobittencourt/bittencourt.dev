---
title: "Reverse engineering and building a LAN CLI for the Anycubic Kobra X"
summary: "How I mapped the Anycubic Kobra X local protocols (SSDP, AES-128-CBC bootstrap, raw MQTT 3.1.1 over mTLS, and HTTP-FLV) and built a daemonless Python CLI for human scripts and AI agents to slice, map colors, print, and inspect the bed locally."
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
    note: "Qualified Kobra X firmware 2.0.3.0 for read-only operations (doctor, status, slots list, light status, direct camera status/snapshot/pipe, files list/info/preview, and idle print watch) and confirmed storage and Wi-Fi telemetry remain push-only."
  - date: 2026-12-07
    note: "Qualified native Windows amd64 offline CI via kobra_lan/fs.py, added PyInstaller --onefile standalone binary builds across five desktop targets with 7-proof multi-asset release gating, and prepared 0.8.0 in source (v0.7.0 remains the latest tagged release)."
  - date: 2026-12-05
    note: "Added the opt-in experimental_readonly tier (--experimental-model) for known LAN-family models (20024 to 20029) and generalized slots list across onboard, single-spool, and external ACE topologies."
  - date: 2026-12-04
    note: "Added pure-Python PNG preview extraction (files preview) and passive storage and Wi-Fi diagnostics capture in print watch."
  - date: 2026-11-29
    note: "Added chamber LED control (light status, on, and off), enriched fan and print-speed telemetry, and firmware 2.0.2.8 qualification for read-only, light, camera, and preview operations."
  - date: 2026-11-27
    note: "Released 0.7.0 with read-only SSDP discovery (printer discover), a nine-run hardware print-start matrix, and macOS arm64 offline CI plus read-only LAN verification."
  - date: 2026-11-25
    note: "Added local HTTP-FLV camera access (camera status, snapshot, and pipe) and live-verified guarded stored-file deletion (files delete --execute)."
  - date: 2026-11-24
    note: "Completed the first end-to-end four-color print through the CLI using slots list, gcode inspect, and repeatable --slot-map mappings."
  - date: 2026-11-02
    note: "Added direct LAN pairing with explicit TLS fingerprint consent and a gated Debian 13 / Ubuntu 24.04 .deb release pipeline."
---

Running an Anycubic Kobra X without the cloud usually means keeping the desktop slicer open or running an extra bridge such as KX-Bridge, Moonraker, or Home Assistant. I wanted a local CLI that works for human shell scripts while letting AI agents run the full print loop on my own network: slice headlessly, inspect loaded filaments, map colors and materials to the right slots, upload the G-code without altering its bytes, start the print with explicit calibration flags, track every phase, and verify the physical result through the camera.

Because there is no official SDK for Kobra X LAN mode, building [kobra-lan-cli](https://github.com/eduardobittencourt/kobra-lan-cli) started with reverse engineering the wire protocol. I combined static inspection of the Linux `AnycubicSlicerNext` (`1:2.0.0.6`) binaries, public community protocol references (`stribor/anycubic_kobrax`, `KX-Bridge`, and `Nino6689/anycubic-lan`), and read-only live probes against my own Kobra X running firmware `2.0.2.2`, `2.0.2.8`, and `2.0.3.0`. The resulting client is pure Python (`>= 3.11`) with `cryptography>=41` as its only runtime dependency, no background daemon, readable English text by default, and a version-1 `--json` envelope for scripts and agents.

## Reverse engineering the LAN protocol

Scanning 17 common TCP ports on the Kobra X in LAN mode turned up exactly three open ports (`9883`, `18088`, and `18910`), alongside `UDP 1900` multicast. Every other port refused connections.

To map what each service accepts without firing blind mutating requests at hardware, I inspected three shared libraries shipped with `AnycubicSlicerNext` (`1:2.0.0.6`):

- `/usr/lib/libmach_mqtt.so` contains Boost.PFR-reflected C++ structs (`mach_mqtt::FDM::Control::*` and `Report::*`). That gave me the full catalog of LAN control actions, the exact two fields in `urls` (`fileUploadurl` and `rtspUrl`), and the firmware's own spelling quirks such as `tempature`, `peripherie`, and `modelId` alternating with `modeId`.
- `/usr/lib/libWorkbench.so` embeds the Workbench V3 web bundle (`lanTopic_v3.js`, `addPrinter_vue.js`, `printerList_vue.js`, and `ssdp.js`). Reading it uncovered the complete set of LAN query topics, error `code 19002` handled as `pinter_limit_reached` (paired client connection limit, typo included), and the fact that the official client never calls `accountDeleteUrl` when deleting a printer.
- `/usr/lib/libssdplib.so` explained why generic SSDP discovery found nothing: the printer ignores `ST: ssdp:all` and replies only to the proprietary search target `ST: ac:3dprinter:fdm`.

![Local LAN architecture connecting an AI agent or human operator, headless Anycubic Slicer Next CLI, kobra-lan CLI, and an Anycubic Kobra X printer over four local protocols](./lan-architecture.svg)

| Protocol and port | Direction | Role in the CLI |
| --- | --- | --- |
| `UDP 1900` (SSDP) | Multicast `239.255.255.250` | Read-only discovery (`ST: ac:3dprinter:fdm`, `ctrlType=lan`) with strict sender-IP validation |
| `TCP 18910` (HTTP) | Client to printer | Identity at `/info`, initial pairing at `/ctrl`, and multipart upload at `/gcode_upload?s=<token>` |
| `TCP 9883` (MQTT/TLS) | mTLS with SHA-256 server pin | Telemetry, filament slot inventory, file listings and previews, chamber light, print start, and lifecycle control |
| `TCP 18088` (HTTP-FLV) | Printer to client | Local 1280×720 camera stream at `/live/<token>` used by `camera snapshot` and `camera pipe` |

## SSDP discovery, AES-128-CBC bootstrap, and raw MQTT 3.1.1 over TLS

Sending `M-SEARCH` with `ST: ac:3dprinter:fdm` immediately produced unicast replies from port `1900` carrying `USN: uuid:fdm:<mac>` and a `LOCATION` header packing metadata into the query string (`http://<ip>:18910/info?cn=<cloud_code>&ctrlType=lan&deviceName=...&ip=<ip>&modelId=20030&...`). The reply omits the firmware version and includes a cloud binding code (`cn`). `printer discover` therefore checks that both the `LOCATION` host and the `ip` query parameter match the UDP sender IPv4 address, strips raw `LOCATION` URLs and `cn` from output, flags `firmware_verified: false`, and never auto-pairs. Across routed VLANs or Wi-Fi networks with client isolation, you pass the printer IPv4 directly to `printer pair`.

Initial pairing on port `18910` follows a two-step exchange fixed by the firmware. First, `GET /info` returns a `token` of at least 32 characters and `ctrlInfoUrl` (`http://<ip>:18910/ctrl`). The client splits that `token` in half:

- The first 16 characters (`token[:16]`) are UTF-8 encoded to sign `POST /ctrl` through two chained lowercase hexadecimal MD5 digests: `inner = md5(token[:16].encode("utf-8")).hexdigest()` and `sign = md5((inner + ts + nonce).encode("utf-8")).hexdigest()`, where `ts` is the millisecond timestamp formatted as a decimal string, `nonce` is a six-character alphanumeric string, and `did` is an uppercase UUID.
- The next 16 characters (`token[16:32].encode("utf-8")`) are the 16-byte AES-128-CBC key used to decrypt `data.info` (base64), with the response's `data.token.encode("utf-8")` as the 16-byte IV and PKCS#7 padding.

The decrypted JSON holds `deviceId`, `modelId` (or `modeId`), `username`, `password`, `devicecrt`, and `devicepk`. Because the HTTP `/ctrl` exchange is unauthenticated and CBC provides no authenticity, pairing belongs on a trusted LAN only. Next, `observe_fingerprint` opens a TLS-only socket on port `9883` presenting the client certificate without sending an MQTT `CONNECT` packet, username, or password, reads the server's DER certificate, and requires explicit acceptance of its SHA-256 fingerprint on the terminal (or an exact 64-hex `--trust-sha256` value, with no `--yes` bypass). Only after fingerprint consent and a pinned read-only status query does the CLI publish `~/.config/kobra-lan/profiles/<name>/config.json` atomically (`0600` files inside `0700` user-owned directories, rejecting symlink components).

On port `9883`, instead of pulling in `paho-mqtt`, I implemented a synchronous subset of MQTT 3.1.1 directly on top of `ssl.SSLContext` and `socket` in `kobra_lan/mqtt.py` (building `0x10 CONNECT`, `0x82 SUBSCRIBE`, `0x30 PUBLISH`, and `0xE0 DISCONNECT` packets). That lets the client compare the server DER SHA-256 via `hmac.compare_digest` before serializing credentials into `CONNECT`, and ensures no silent reconnect or replay can happen on a physical command.

Commands publish to `anycubic/anycubicCloud/v1/slicer/printer/<model_id>/<printer_id>/<kind>`, while the client subscribes to `anycubic/anycubicCloud/v1/printer/+/<model_id>/<printer_id>/#`. Live probes exposed a quirk of firmware `2.0.2.2`: after receiving a query with a `msgid`, the printer sends a correlated ACK on `/response` carrying that `msgid` (`code: 0`), then publishes `/<kind>/report` carrying its own different `msgid`. In `query`, when `require_fresh=False` and a report arrives with a matching `msgid`, it is accepted directly without waiting for an ACK or checking its timestamp; for uncorrelated reports (or whenever `require_fresh=True`), the client skips retained broker messages (under `require_fresh=True`), requires either a matching `msgid` or a prior `/response` ACK, and validates report timestamp freshness before returning.

## End-to-end workflow for humans and AI agents

Slicing runs outside the CLI through the official `AnycubicSlicerNext` binary with `DISPLAY` unset (`env -u DISPLAY`), pointing at the stock Kobra X JSON profiles and writing per-job overrides such as infill, wall loops, or supports to a temporary JSON copy when needed. Because the slicer can exit `0` without writing output, automation checks `result.json` (`return_code: 0` and a non-empty `sliced_plates` array) and verifies each `plate_<N>.gcode` file on disk.

From there, an operator or agent runs five explicit steps. Placing `--json` before the subcommand wraps every reply in a single `{"schema_version":1,"ok":true,"result":{...}}` document:

```sh title="Full local loop from G-code inspection through reviewed print start"
# 1. Inspect G-code locally (no network or state writes)
./kobra-lan --json gcode inspect plate_1.gcode --name bench-part.gcode

# 2. Query the four onboard filament slots (material, RGB/hex color, availability)
./kobra-lan --json --printer bench slots list

# 3. Upload exact G-code bytes after checking the inspected SHA-256
./kobra-lan --json --printer bench files upload plate_1.gcode \
  --name bench-part.gcode --sha256 FILE_SHA256 --execute

# 4. Build a read-only print plan with explicit slot mapping and prep flags
./kobra-lan --json --printer bench print plan plate_1.gcode \
  --name bench-part.gcode \
  --slot-map 0=1 --slot-map 1=2 \
  --auto-leveling on --vibration-compensation off --flow-calibration off

# 5. Start the stored file using the exact reviewed plan digest
./kobra-lan --json --printer bench print start plate_1.gcode \
  --name bench-part.gcode \
  --slot-map 0=1 --slot-map 1=2 \
  --auto-leveling on --vibration-compensation off --flow-calibration off \
  --plan-sha256 PLAN_SHA256 --execute
```

`gcode inspect` validates every `; paint_info =` declaration and extracts sorted `T<n>` tool indices offline. On the printer side, `slots list` queries `multiColorBox/getInfo` (where the Kobra X onboard four-slot box reports `id: -1`, `ams_index` `0..3`, and status `5` for a loaded slot) and returns each slot's material type, RGB and hex color, remaining percentage, and `available_for_start` flag.

An agent matches those two JSON payloads to build repeatable `--slot-map PAINT_INDEX=SLOT` arguments. On the wire, `kobra_lan/start.py` builds the `print/start` payload with `url: ""` (indicating a file already in local storage), the file `md5` and exact byte size, `ams_settings.use_ams: true` with `ams_box_mapping` (`paint_index`, `ams_index`, `paint_color`, RGBA `ams_color`, and `material_type`), and `task_settings` holding the three preparation flags (`auto_leveling`, `vibration_compensation`, and `flow_calibration`).

Three design guardrails keep scripts and agents from triggering accidental hardware actions or unsafe retries:

- Every physical or destructive command (`files upload`, `files delete`, `print start`, `print pause`, `print resume`, and `print cancel`) requires `--execute`. Upload and start also require `--sha256` or `--plan-sha256` from the preceding inspection step; changing the file, slot mapping, loaded material, or any of the three calibration flags changes the hash and fails closed.
- Mutating operations share a per-device lock (`.device.lock`) under `--state-dir`, while only `files upload` and `print start` persist durable attempt markers (such as `starts/<device>/<attempt_id>.attempt`) and JSON receipts before publishing. Intentional reprints of the same file must reference the prior attempt explicitly with `--reprint-from`. Print lifecycle controls (`print pause`, `print resume`, `print cancel`), `files delete`, and `light on`/`off` preserve existing receipts without creating new markers or receipts; after an uncertain outcome on those commands, inspect live printer state (`status`, `files list`, or `light status`) to confirm what took effect.
- No mutating command retries automatically. If the network drops or the firmware replies unexpectedly after a request has been sent, the CLI reports an explicit uncertain outcome (`start_uncertain`, `control_uncertain_no_retry`, or `delete_uncertain_no_retry`), preserves safe partial evidence inside `result`, and requires fresh inspection before taking another step.

Exit codes follow a fixed automation contract:

| Exit code | JSON error code | Meaning |
| --- | --- | --- |
| `0` | none | Command succeeded or expected post-action state observed |
| `2` | `invalid_arguments` or `validation_failed` | Invalid options, TLS trust refusal, unqualified model or firmware, or hash mismatch |
| `3` | `operation_failed` or `diagnostic_failed` | Network, I/O, missing external dependency, or operational `doctor` failure |
| `130` | `interrupted` | Manual `SIGINT` during streaming, watching, or post-publish waits |

## HTTP-FLV camera, chamber LED, `print watch`, and previews

Once a print starts, continuous progress tracking and visual checks run locally side by side:

```sh title="Watch progress in one terminal while running light, snapshot, and preview in another"
# Terminal 1: stream progress continuously until completion or timeout
./kobra-lan --printer bench print watch

# Terminal 2 (concurrently): switch the chamber LED, capture a frame, and extract the active preview
./kobra-lan --printer bench light on
./kobra-lan --printer bench camera snapshot --output /tmp/bed.jpg --overwrite
./kobra-lan --printer bench files preview --active --output /tmp/plate.png --overwrite
```

Probing the camera exposed a neat protocol quirk: even though the field in MQTT `info` is named `urls.rtspUrl`, on the Kobra X it points to `http://<ip>:18088/live/<token>` serving a video-only HTTP-FLV v1 stream at 1280×720. The protocol defines MQTT `video/startCapture` (`initSuccess` through `joinSuccess` to `pushStarted`) and `video/stopCapture` (`pushStopped`), yet a cold-start check right after a clean printer reboot with no prior app or slicer session proved the direct FLV stream is already live at boot.

Because of that, `camera snapshot` and `camera pipe` validate that the announced URL targets the exact paired IPv4 address on port `18088` under `/live/<token>`, disable proxies and redirects, and try a read-only `direct` read first. Only if that direct read fails (and `--no-start-capture` is omitted) does the CLI send one `video/startCapture` and attempt best-effort `video/stopCapture` cleanup on exit. For `camera snapshot`, validated FLV bytes pipe into `ffmpeg` over `stdin`, keeping stream URLs and tokens out of `argv`, logs, JSON output, and exceptions.

![1280x720 local camera snapshot captured from the Anycubic Kobra X with kobra-lan camera snapshot over HTTP-FLV](./camera-snapshot.jpg)

When the printer sits in a dim room, `light on` and `light off` toggle the chamber LED (`type: 3`, `brightness: 100` or `0`) while idle or printing. Because toggling a light is reversible and does not move axes, it omits `--execute`, while keeping `.device.lock`, a pre-flight `light/query` no-op check, and bounded post-ACK confirmation. On firmware `2.0.2.8`, direct `camera snapshot` served as optical proof: the 1280×720 JPEG jumped from 6,547 bytes in the dark to 36,766 bytes with the LED turned on.

Stored-file previews came out of probing `file/fileDetails`, which returns two distinct base64 PNG payloads when embedded by the slicer: `png_image` (`512×512` top-down build plate view) and `thumbnail` (`260×260` isometric render). `files preview` validates the PNG signature, `IHDR`/`IDAT`/`IEND` chunks, CRCs, maximum dimensions (`4096×4096`), and a `64 MiB` decompressed pixel limit in pure Python with zero external image tools, supporting either a stored filename or `--active`.

![Side-by-side comparison of the two PNGs extracted by kobra-lan files preview on firmware 2.0.2.8: 512x512 top-down plate view on the left and 260x260 isometric thumbnail on the right](./file-previews.png)

`print watch` tracks active jobs across preparation (`auto_leveling`, `vibrating`, `flow_calibrating`), filament changes, printing, pause, resume, and stopping, enforcing bounded clock-skew tolerance (`±5 s`), phase regression guards, and local observation persistence inspectable offline via `jobs list` and `jobs info`. Probing all nine idle read-only MQTT queries on firmware `2.0.2.8` (`info/query`, `info/net`, `status/query`, `print/query`, `print/getSliceParam`, `peripherie/query`, `light/query`, `multiColorBox/getInfo`, and `file/listLocal`), followed by idle `status/query` and `print/query` checks on `2.0.3.0`, proved that `storage_total`, `storage_used`, and `wifi_signal` are never returned on demand; they arrive only as unsolicited push-only `print/report` and `buried/report` events during print transitions. Idle `status` therefore degrades those blocks cleanly to `null`, while `print watch` captures them passively whenever they arrive.

## What the firmware does not expose and the hardware matrix

Half of the reverse-engineering work was proving what stock Kobra X firmware does not expose over LAN so the CLI never papers over missing capabilities:

- Stored-file downloads (`files download`): in `libmach_mqtt.so`, `mach_mqtt::FDM::Control` covers only `listLocal`, `listUdisk`, `fileDetails`, `deleteLocal`, `renameFile`, `listVideo`, and `deleteVideo`, and `getDownloadUrls` in `libWorkbench.so` targets cloud REST APIs only. Live read-only probes showed `GET /gcode_upload?s=<token>` returning `code 19004` (`Only POST method is allowed`), candidate download routes on ports `18910` and `18088` returning `404`, candidate MQTT `file/*` download actions returning only empty ACKs with no `/file/report`, and `listLocal`'s `fileKey` turning out to be simply `md5(filename)`.
- Power and energy telemetry: static inspection of `libmach_mqtt.so` and `libWorkbench.so` plus live probes across `info/statistic-query`, `properties/read`, `tempature/query`, and candidate power topics confirmed there is no LAN telemetry for watts, current, kWh, or heater PWM duty cycle. References to `energy` in the UI are strictly screen-sleep timeout settings in `option_settings`, and `info/statistic-query` exposes only cumulative counters (`print_count`, `print_total_minutes`, and filament used).
- Terminal job outcomes: firmware `2.0.2.2` reports `task_id: "-1"` and an empty `last_project` after both normal completion and cancellation, so `print watch` and `jobs info` record terminal outcomes as `unknown` instead of guessing.
- Credential revocation and first boot: because the official client never invokes `accountDeleteUrl`, `printer remove` deletes local profile files only (`device_credentials_revoked: false`), and `/ctrl` error `code 19002` instructs you to toggle LAN mode on the panel to clear stale paired clients. Whether a factory-reset Kobra X requires an Anycubic account during its first-boot wizard remains untested via destructive reset and is documented as unverified.

All compatibility rules live in `kobra_lan/qualification.py`, separating implemented code, offline test coverage, and live hardware evidence through flags such as `hardware_start_validated`, `hardware_camera_validated`, `hardware_light_validated`, and `hardware_preview_validated`:

| Target and firmware | Tier | Live hardware evidence |
| --- | --- | --- |
| Kobra X (`20030`), firmware `2.0.2.2` | `qualified` | Full print cycle: SSDP discovery, pairing, `slots list`, upload, delete, four-color `print start` plus a nine-run matrix, reprints, `print watch`, `pause`/`resume`/`cancel`, and cold-start camera capture |
| Kobra X (`20030`), firmware `2.0.2.8` | `qualified` | Read-only checks (`doctor`, `status`, `slots list`, `files list`/`info`), `light status`/`on`/`off` with optical snapshot confirmation, camera (`status`/`snapshot`/`pipe`), and `files preview` (`512×512` and `260×260`); print and file mutations remain unvalidated until a dedicated run |
| Kobra X (`20030`), firmware `2.0.3.0` | `qualified` | Read-only checks (`doctor`, `status`, `slots list`, `light status`, `files list`/`info`, idle `print watch`), direct read-only camera (`status`/`snapshot`/`pipe`), and `files preview` (`512×512` and `260×260`); `light on`/`off` and print or file mutations remain unvalidated until observed live |
| LAN-family models (`20024` to `20029`) | `experimental_readonly` | Opt-in via `--experimental-model` for Kobra 3, Kobra S1, Kobra 3 Max, Kobra 3 V2, Kobra 4, and Kobra S1 Max; read-only inspection only (including single-spool and external ACE `slots list`), with all mutating commands blocked with exit `2` |

After the first end-to-end four-color CLI print on firmware `2.0.2.2`, a nine-run live matrix of small test chips validated `PLA High Speed` across all four onboard slots (`1` to `4`), cross-remapped two-color mapping (`0=2, 1=1`, exercising three full `filament_cutting`, `extfilbox_filament_unfeeding`, `extfilbox_filament_feeding`, and `nozzle_purging` cycles), sparse indices (`0=1, 2=3`), a single non-zero paint index (`2=3`), the three isolated alternative preparation tuples on `0=1` (skipping auto-leveling, running ~96 s of vibration compensation, and ~138 s of flow calibration), and single-filament `PETG` on slot `4` (`0=4`). One handy finding came from the eighth run: mapping two paint indices to the same physical slot (`0=1, 1=1`, both targeting `ams_index: 0`) caused firmware `2.0.2.2` to skip all three superfluous filament changes natively with zero cutting or purging.

## Offline tests, packaging, and platforms

The repository carries 488 offline unit tests across 27 modules under `tests/`, exercising synthetic transports without touching a live printer. The suite covers SSDP, MQTT, HTTP-FLV, and PNG parsers, AES-128-CBC credential decryption against an independent OpenSSL test vector, rejecting a changed TLS server certificate before sending MQTT credentials, atomic profile publication under `KeyboardInterrupt`, cross-platform filesystem security and `.device.lock` concurrency in `kobra_lan/fs.py`, qualification rules, standalone binary packaging and multi-asset release checks, and offline shell completion generators for `bash` (including stock Bash 3.2), `zsh`, and `fish`.

```sh title="Run the offline test suite from a checkout"
uv sync --locked
uv run --no-build python -m unittest discover -s tests
```

Development and CI dependencies are hash-locked in `uv.lock` and `requirements-runtime.txt`, and `scripts/check_python.py` tests archive installation outside the checkout using `--no-index --require-hashes --only-binary=:all:`. For tagged releases starting with `0.8.0`, the GitHub release workflow builds both the Debian `.deb` package and five unsigned PyInstaller `--onefile` standalone binary archives (`linux_amd64`, `linux_arm64`, `macos_arm64`, `macos_x86_64`, and `windows_amd64`) that run without a system Python installation. PyInstaller stays isolated in a non-default `packaging` dependency group so runtime package dependencies remain `cryptography>=41`. Publication gates on seven digest-bound acceptance proofs: disposable Debian 13 and Ubuntu 24.04 (`amd64`) install, upgrade, remove, and purge checks for the `.deb`, plus `scripts/accept_binary.py` across all five binary targets (running Linux archives inside Python-free `debian:12-slim` containers with `--network none`). Once all seven proofs pass, the workflow publishes all six artifacts alongside one unified `SHA256SUMS`. Because the standalone binaries are unsigned, macOS users clear `com.apple.quarantine` after checking `SHA256SUMS` and Windows users will see a SmartScreen warning on first run.

Version `0.8.0` is prepared in source on `main` (through commit `0f36320`, which also qualifies firmware `2.0.3.0` for read-only operations), while `v0.7.0` remains the latest tagged and published `.deb` release on GitHub Releases. The POSIX shell examples above therefore use `./kobra-lan` directly from a `main` checkout on Linux or macOS, since the published `0.7.0` package predates `light`, `files preview`, firmware `2.0.2.8` and `2.0.3.0` qualification, `--experimental-model`, Windows `amd64` support, and standalone binaries. On Windows, after installing the checkout into a Python `>= 3.11` virtual environment, replace `./kobra-lan` with `.venv\Scripts\kobra-lan.exe` and use PowerShell line continuation (`` ` ``) instead of `\` for multiline commands. When using the `0.7.0` package, replace `./kobra-lan` with `kobra-lan` for commands included in `0.7.0`.

```sh title="Verify and install the published .deb package (0.7.0 baseline)"
sha256sum --check SHA256SUMS
sudo apt install ./kobra-lan-cli_0.7.0-1_all.deb
kobra-lan --version
```

Beyond Linux `amd64`, source checkouts and local wheel/venv installs are covered by native offline CI on Apple Silicon macOS (`arm64`, Python `>= 3.11`, including `zsh` and Bash 3.2 completion tests) and Windows (`amd64`, Python `>= 3.11`). On Windows, `kobra_lan/fs.py` uses stdlib `ctypes` for protected `TokenUser`/`TokenOwner` DACLs, symlink and NTFS directory-junction refusal, non-blocking `LockFileEx` locking, and `O_BINARY` image writes without adding runtime dependencies, storing profiles and state under `%USERPROFILE%\.config\kobra-lan` and `%USERPROFILE%\.local\share\kobra-lan\uploads`. Apple Silicon macOS also has live read-only LAN verification (`doctor`, `status`, `slots list`, and `camera status`) against the physical Kobra X; live Windows LAN runs, mutating runs on macOS, and live hardware runs of the standalone binaries (including `linux_arm64` and `macos_x86_64`) remain outside the hardware-observed matrix until tested separately.
