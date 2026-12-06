---
title: "Direct LAN CLI for the Anycubic Kobra X"
summary: "A daemonless Python CLI for operating an Anycubic Kobra X on a local network, built for both shell scripts and AI agents to slice, map filament colors, start reviewed prints, monitor progress, and inspect the bed over the local camera."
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

Running an Anycubic Kobra X without the cloud usually means keeping the desktop slicer open or running an extra bridge such as KX-Bridge, Moonraker, or Home Assistant. I wanted a local CLI that works for human shell scripts while letting AI agents run the full print loop on my own network: slice a model headlessly, inspect loaded filaments, map colors and materials to the right slots, upload the G-code without altering its bytes, start the print with explicit calibration flags, track every phase, and verify the physical result through the camera.

That became [kobra-lan-cli](https://github.com/eduardobittencourt/kobra-lan-cli), a direct Python (`>= 3.11`) client with `cryptography>=41` as its only runtime dependency. There is no background daemon. Commands print readable English text by default and accept `--json` before the subcommand to return a version-1 machine envelope. Slicing stays in the official `AnycubicSlicerNext` binary; the CLI preserves the sliced `.gcode` bytes and handles everything between the G-code file and the printer.

## Local architecture and the four Kobra X protocols

Once LAN mode is enabled on the printer touchscreen, all traffic stays on the local network across four ports. Normal operation makes zero cloud or telemetry requests.

![Local LAN architecture connecting an AI agent or human operator, headless Anycubic Slicer Next CLI, kobra-lan CLI, and an Anycubic Kobra X printer over four local protocols](./lan-architecture.svg)

| Protocol and port | Direction | Role in the CLI |
| --- | --- | --- |
| `UDP 1900` (SSDP) | Multicast `239.255.255.250` | Read-only discovery (`ST: ac:3dprinter:fdm`, `ctrlType=lan`) with strict sender-IP validation |
| `TCP 18910` (HTTP) | Client to printer | Identity at `/info`, initial pairing at `/ctrl`, and multipart upload at `/gcode_upload?s=<token>` |
| `TCP 9883` (MQTT/TLS) | mTLS with SHA-256 server pin | Telemetry, filament slot inventory, file listings and previews, chamber light, print start, and lifecycle control |
| `TCP 18088` (HTTP-FLV) | Printer to client | Local 1280×720 camera stream at `/live/<token>` used by `camera snapshot` and `camera pipe` |

`printer discover` sends bounded SSDP probes on the local subnet, accepts a reply only when both the `LOCATION` host and the `ip` query parameter match the UDP source IPv4 address, strips raw `LOCATION` URLs and cloud binding codes (`cn`), and never auto-pairs. Across routed VLANs or Wi-Fi networks with client isolation, you pass the printer IPv4 address directly to `printer pair`.

Initial pairing inherits a constraint fixed by the printer firmware: the HTTP `/ctrl` exchange is unauthenticated and returns the printer's credential bundle encrypted with AES-128-CBC and PKCS#7 padding. Pairing should therefore happen only on a trusted LAN. After receiving the provisioned client certificate, `observe_fingerprint` opens a TLS-only connection to port `9883` without sending an MQTT `CONNECT` packet, username, or password, reads the server's DER certificate, and requires explicit acceptance of its SHA-256 fingerprint on the terminal (or an exact 64-hex `--trust-sha256` value for unattended setup, with no `--yes` bypass).

Only after fingerprint consent and a pinned read-only status check does the CLI publish `~/.config/kobra-lan/profiles/<name>/config.json` atomically (`0600` files inside `0700` user-owned directories, rejecting symlink components). Every subsequent MQTT connection verifies the saved SHA-256 pin before sending credentials and aborts if the certificate changes.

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

`gcode inspect` validates every `; paint_info =` declaration and extracts sorted `T<n>` tool indices offline. On the printer side, `slots list` queries `multiColorBox/getInfo` and returns each slot's material type, RGB and hex color, remaining percentage, and `available_for_start` flag. An agent matches the two JSON payloads to build repeatable `--slot-map PAINT_INDEX=SLOT` arguments, including non-zero paint indices, cross-remapped colors, sparse subsets, or multiple paint indices sharing one physical spool.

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

## Monitoring, camera, chamber light, and previews

Once a print starts, tracking progress and checking the physical build plate stay local:

```sh title="Watch progress in one terminal while running light, snapshot, and preview in another"
# Terminal 1: stream progress continuously until completion or timeout
./kobra-lan --printer bench print watch

# Terminal 2 (concurrently): switch the chamber LED, capture a frame, and extract the active preview
./kobra-lan --printer bench light on
./kobra-lan --printer bench camera snapshot --output /tmp/bed.jpg --overwrite
./kobra-lan --printer bench files preview --active --output /tmp/plate.png --overwrite
```

`print watch` tracks an active print continuously across preparation phases (`auto_leveling`, `vibrating`, `flow_calibrating`), filament changes, printing, pause, resume, and stopping. It enforces bounded clock-skew tolerance (`±5 s`), guards against backward phase regressions, streams sanitized progress to `stderr` (`--quiet` suppresses it), and saves local observations under `--state-dir` for offline inspection with `jobs list` and `jobs info`. While listening, it also captures push-only `storage` and `network` (Wi-Fi RSSI) fields passively whenever the firmware emits `print/report` or `buried/report`.

When the printer sits in a dim room, `light on` and `light off` toggle the chamber LED (`type: 3`) while idle or printing. Because toggling a light is reversible and does not move axes or affect an active print, it omits `--execute`, while still keeping `.device.lock`, a pre-flight `light/query` no-op check, and bounded post-ACK confirmation.

Camera capture takes a read-only-first path. `camera snapshot` and `camera pipe` validate that the MQTT-announced URL uses plain `http` against the exact paired IPv4 address on port `18088` with path `/live/<token>`, disable proxies and redirects, and try a direct HTTP-FLV read first. Live cold-start tests after a full printer reboot confirmed that the Kobra X serves the direct stream immediately without needing `video/startCapture`. Only if the direct read fails (and `--no-start-capture` is omitted) does the CLI send one `video/startCapture` and run best-effort `video/stopCapture` cleanup on exit. For `camera snapshot`, validated FLV bytes pipe into `ffmpeg` over `stdin`, so stream URLs and tokens never appear in `argv`, logs, JSON output, or exceptions.

![1280x720 local camera snapshot captured from the Anycubic Kobra X with kobra-lan camera snapshot over HTTP-FLV](./camera-snapshot.jpg)

To inspect a stored file or the currently running job visually, `files preview` queries `file/fileDetails` over MQTT and decodes the embedded base64 PNGs in pure Python with zero external image tools. The default `--kind preview` extracts the `512×512` top-down build plate image (`png_image`), while `--kind thumbnail` extracts the `260×260` isometric render (`thumbnail`). Before writing atomically without following symlinks, the decoder validates the PNG signature, `IHDR`/`IDAT`/`IEND` chunks, CRCs, maximum dimensions (`4096×4096`), and a `64 MiB` decompressed pixel limit.

![Side-by-side comparison of the two PNGs extracted by kobra-lan files preview on firmware 2.0.2.8: 512x512 top-down plate view on the left and 260x260 isometric thumbnail on the right](./file-previews.png)

## Hardware qualification matrix and firmware limits

Compatibility rules live in one registry (`kobra_lan/qualification.py`) that keeps implemented code, offline tests, and live hardware observations separate. Every command reports flags such as `hardware_start_validated`, `hardware_camera_validated`, `hardware_light_validated`, and `hardware_preview_validated` so scripts and agents never mistake synthetic test coverage for physical proof.

| Target and firmware | Tier | Live hardware evidence |
| --- | --- | --- |
| Kobra X (`20030`), firmware `2.0.2.2` | `qualified` | Full print cycle: SSDP discovery, pairing, `slots list`, upload, delete, four-color `print start` plus a nine-run matrix, reprints, `print watch`, `pause`/`resume`/`cancel`, and cold-start camera capture |
| Kobra X (`20030`), firmware `2.0.2.8` | `qualified` | Read-only checks (`doctor`, `status`, `slots list`, `files list`/`info`), `light status`/`on`/`off` with optical snapshot confirmation, camera (`status`/`snapshot`/`pipe`), and `files preview` (`512×512` and `260×260`); print and file mutations remain unvalidated until a dedicated run |
| LAN-family models (`20024` to `20029`) | `experimental_readonly` | Opt-in via `--experimental-model` for Kobra 3, Kobra S1, Kobra 3 Max, Kobra 3 V2, Kobra 4, and Kobra S1 Max; read-only inspection only (including single-spool and external ACE `slots list`), with all mutating commands blocked with exit `2` |

During the Kobra X (`2.0.2.2`) print-start qualification session, nine live runs verified `PLA High Speed` across all four onboard slots (`1` to `4`), cross-remapped two-color mapping (`0=2, 1=1`), sparse indices (`0=1, 2=3`), single non-zero paint index (`2=3`), shared physical slot mapping (`0=1, 1=1`, where the firmware skipped all superfluous filament swaps natively), the three alternative single-flag preparation tuples on `0=1` (skipping auto-leveling, observing ~96 s of vibration compensation, and ~138 s of flow calibration), and single-filament `PETG` on slot `4` (`0=4`). Unobserved combinations such as mixed materials, multiple simultaneous calibration flags, or external ACE starts stay marked `hardware_start_validated: false` or fail validation.

Direct firmware investigations also documented four boundaries the CLI refuses to paper over:

- Stock firmware `2.0.2.2` exposes no LAN download endpoint on HTTP ports `18910` or `18088` or over MQTT `file/*` for stored `.gcode` or timelapse `.mp4` files; `listLocal`'s `fileKey` is simply `md5(filename)`. `files download` is therefore omitted.
- Firmware `2.0.2.2` reports `task_id: "-1"` and an empty `last_project` after both normal completion and cancellation, so `print watch` and `jobs info` report terminal outcomes as `unknown` instead of guessing.
- Static inspection of `AnycubicSlicerNext` showed that the official client never calls the `accountDeleteUrl` field during printer removal; `printer remove` deletes local profile files only and reports `device_credentials_revoked: false`. When the printer hits its paired-client limit, provisioning detects error code `19002` and directs you to toggle or reset LAN mode on the panel.
- Whether a factory-reset Kobra X requires an Anycubic account during its first-boot wizard before LAN mode can be toggled has not been tested via destructive reset and remains documented as unverified.

## Offline tests, packaging, and platforms

The repository carries 450 offline unit tests across 25 modules under `tests/`, exercising synthetic transports without touching a live printer. The suite covers SSDP, MQTT, HTTP-FLV, and PNG parsers, AES-128-CBC credential decryption against an independent OpenSSL test vector, rejecting a changed TLS server certificate before sending MQTT credentials, atomic profile publication under `KeyboardInterrupt`, `.device.lock` concurrency, qualification rules, and offline shell completion generators for `bash` (including stock Bash 3.2), `zsh`, and `fish`.

```sh title="Run the offline test suite from a checkout"
uv sync --locked
uv run --no-build python -m unittest discover -s tests
```

Development and CI dependencies are hash-locked in `uv.lock` and `requirements-runtime.txt`, and `scripts/check_python.py` tests archive installation outside the checkout using `--no-index --require-hashes --only-binary=:all:`. For Linux hosts, the GitHub release workflow builds a `.deb` package with `SHA256SUMS` and publishes assets only after disposable Debian 13 and Ubuntu 24.04 (`amd64`) containers pass install, upgrade, remove, and purge checks.

The command examples above use `./kobra-lan` directly from a `main` checkout (commit `bb287c7` or later), because the latest published `.deb` release (`0.7.0`, installed at `/usr/bin/kobra-lan`) predates `light`, `files preview`, firmware `2.0.2.8` qualification, and `--experimental-model`. When using the `0.7.0` package, replace `./kobra-lan` with `kobra-lan` for commands included in `0.7.0`.

```sh title="Verify and install the published .deb package (0.7.0 baseline)"
sha256sum --check SHA256SUMS
sudo apt install ./kobra-lan-cli_0.7.0-1_all.deb
kobra-lan --version
```

On Apple Silicon macOS (`arm64`, Python `>= 3.11`), source checkouts and local wheels are covered by native CI (including `zsh` and Bash 3.2 completion tests) plus live read-only LAN verification (`doctor`, `status`, `slots list`, and `camera status`) against the physical Kobra X. Mutating runs on macOS, Intel macOS, and Windows remain outside the qualified matrix until tested separately.
