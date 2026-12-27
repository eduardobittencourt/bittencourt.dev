---
title: "Standing desk virtual lock with ESPHome"
summary: "Putting an ESP32 inline on a CT08-JS standing desk UART bus (tested on Slikdesk High desks) to lock the physical keypad in flash while keeping Home Assistant height control, complete with C++17 host tests and a solderless 3D-printed case."
publishedAt: 2026-11-22
updatedAt: 2026-12-21
status: "in-use"
disciplines:
  - hardware
  - esphome
  - cpp
  - 3d-printing
  - home-assistant
repos:
  - label: "standing-desk-esphome"
    url: "https://github.com/eduardobittencourt/standing-desk-esphome"
    status: "public"
updates:
  - date: 2026-12-21
    note: "Extracted the shared firmware logic, safety hooks, and seven C++ headers into a reusable ESPHome package (firmware/packages/standing-desk.yaml), leaving per-desk YAML files with only device identity, board, logger, lock_pref_key, and secrets."
  - date: 2026-11-29
    note: "Rolled the same seven C++ headers out to a second office desk on ESPHome 2026.11.1 with its own device name and flash preference key."
  - date: 2026-11-22
    note: "Fixed remote height and memory commands when the display is asleep by pulsing M once and waiting up to 2 s for a stable numeric reading."
  - date: 2026-11-22
    note: "Replaced native M-hold lock emulation with a flash-persisted virtual lock and host-side C++17 tests under ASan and UBSan."
---

Motorized standing desks with CT08-JS controllers, like the Slikdesk High desks in our office, ship with a built-in keypad lock that turns on when you hold the `M` button. Automating that native lock from Home Assistant broke down in practice. My first firmware emulated holding `M` (up to 3.5 s per attempt) and waited for the controller display to confirm the three-dash lock screen (`---`). When I called `lock.lock` over the API, the lock entity switched to `locking`, hit its 8 s timeout without getting confirmation, and snapped back to `unlocked`, leaving the physical buttons live for curious hands.

I put a 38-pin ESP32 DevKit inline between the physical keypad and the CT08-JS motor controller. The ESP32 intercepts the 9600-baud UART traffic on a 12 ms loop, stores a virtual keypad lock in flash, and lets Home Assistant keep moving the desk while the physical buttons do nothing. The firmware headers, ESPHome YAML, host tests, and 3D-printed enclosure files all live in [standing-desk-esphome](https://github.com/eduardobittencourt/standing-desk-esphome).

## Wiring and bus topology

The factory CT08-JS board stays responsible for driving the legs, over-current protection, and storing native memory slots. The ESP32 runs ESPHome on the ESP-IDF framework (tested on ESPHome 2026.11.x) and sits in series on the keypad cable:

![ESP32 man-in-the-middle wiring between desk keypad, CT08-JS controller, and Home Assistant](./bus-topology.svg)

Both UART links run at 9600 baud (`controller_uart` and `keyboard_uart`), wired to four pins on the ESP32:

| ESP32 pin | Direction | Role |
| --- | --- | --- |
| `GPIO32` | Input (RX, pull-up) | Receives 6-byte 7-segment display frames from the controller |
| `GPIO33` | Input (RX) | Receives 5-byte raw key frames from the physical keypad |
| `GPIO25` | Output (TX) | Sends arbitrated 5-byte key frames to the controller |
| `GPIO26` | Output (`KEY`) | Drives the emulated key-enable signal to the controller (`HIGH` while a key is active) |

Before wiring the bus, isolate the physical keypad's original `KEY` wire from the controller so only `GPIO26` drives the controller's `KEY` input; if the original wire stays connected straight through, physical presses bypass the ESP32. Keep the internal pull-up active on `GPIO32` even when TX and `KEY` are floating, because the desk and ESP32 share power and a sleeping keypad cannot hold the controller line up on its own.

On boot, `GPIO25` and `GPIO26` start floating while the firmware loads the saved lock state from flash. Before forwarding any keys, `DeskCoordinator` runs a passive link probe that transmits idle frames only until the first valid display frame arrives or 1.5 s elapses. Whenever outputs are released, including during OTA updates (`ota.on_begin`) or shutdown (`esphome.on_shutdown`), the `release_outputs` script drives `GPIO26` low, writes and flushes an idle frame if TX was active, and puts `GPIO25` and `GPIO26` into floating input mode while keeping `GPIO32` pulled up.

Both `wifi` and `api` set `reboot_timeout: 0s`, so a Wi-Fi outage or Home Assistant restart never reboots the ESP32 or drops the keypad lock. `logger.baud_rate` is `0`, so runtime logs stream over the ESPHome API.

## The 9600-baud UART protocols

Sniffing both 9600-baud lines revealed two fixed-length binary protocols with additive mod-256 checksums.

Frames from the CT08-JS controller to the display are 6 bytes long: `5A <seg1> <seg2> <seg3> <status> <checksum>`, where `checksum = (seg1 + seg2 + seg3 + status) & 0xFF`. Bits 0 to 6 of each segment byte hold standard 7-segment bitmasks (digits `0` to `9` plus letters `-`, `E`, `r`, `T`, `H`, `o`, and `t`), and bit 7 (`0x80`) marks the decimal point. `Parser` in `desk_protocol.h` distinguishes numeric heights (62 to 128 cm), the native three-dash lock screen (`0x40 0x40 0x40`), blank standby (`0x00 0x00 0x00` with status `0x00` or `0x10`), and the `S-` memory-store prompt (`0x6D`, followed by `0x40` or `0x00`, `0x00`, and status `0x10`).

Frames from the keypad to the controller are 5 bytes long: `A5 00 <key> 01 <key+1>`, where the last byte is the mod-256 sum of bytes 1 to 3. The forwarded hex key codes are `0x00` (idle), `0x01` (`M`), `0x02` / `0x04` / `0x08` (memories 1 to 3), `0x20` (up), and `0x40` (down).

Both parsers resynchronize by scanning forward for the next `0x5A` or `0xA5` header byte after any bad checksum or dropped byte. `KeyboardBridge` checks more than the checksum: it verifies the fixed bytes (`0xA5`, `0x00`, `0x01`) and drops unapproved key codes such as `0x10` (the keypad timer button). When the display enters the `S-` memory-store prompt after an `M` press, the bridge blocks further keypad writes until the screen returns to a normal height, so accidental button combos cannot overwrite saved presets.

## Virtual lock and the standby wake-up bug

The virtual lock uses ESP32 flash preferences (`global_preferences->make_preference<bool>(lock_pref_key)`). A fresh flash starts unlocked. Every lock or unlock transition calls `save` and `global_preferences->sync()`, and `on_boot` restores the saved boolean before enabling TX or `KEY`.

| Input or event | Unlocked | Virtual lock enabled |
| --- | --- | --- |
| Physical arrows, memories 1 to 3, `M` | Forwarded normally | Blocked; cancels any in-progress local recall |
| Home Assistant height targets and memory presets | Executed normally | Still allowed remotely |
| Unlocking while a physical button is held | Waits for a clean idle frame (`0x00`) before accepting keys | Blocked |
| Physical press during a remote move | Cancels the remote move (release and press again to move manually) | Ignored; remote move keeps running |

Locking stays active even when Wi-Fi or Home Assistant goes offline. If a local memory recall is already running when you enable the lock, the bridge stops it with a 100 ms up-arrow pulse. Toggling the lock never interrupts a remote target or memory recall that Home Assistant already started.

On the first real-desk flash of the virtual lock, calling `lock.lock` confirmed `locked` in roughly 0.5 s, stayed locked well past the old 8 s timeout, and kept the physical buttons dead. Once the desk sat idle long enough for its 7-segment display to go dark, though, remote commands failed. Triggering Memory 1 from Home Assistant did nothing, and asking for 27% (79.8 cm) from 75.3 cm left the desk sitting still even though `Connected` was true and `Fault` was false. The ESP32 log exposed the bug: `ControlGuard` refused to start any move without a numeric height on the bus, so valid blank standby frames caused every remote request to be dropped.

I fixed this in `DeskCoordinator` by adding a pending wake request (`after_wake_`). When a remote height target or memory recall arrives while the screen is in blank standby, the coordinator pulses `M` once (up to 200 ms, stopping as soon as standby clears) and waits up to 2 s for a valid, stable numeric reading before running the queued command. If anything interrupts that window, the queued request clears so no delayed move fires later. Stop commands, Home Assistant disconnects, display feedback gaps, a native controller lock screen, invalid frames, timeouts, and unlocked physical key presses all cancel the wait immediately.

After flashing the fix over OTA, I re-ran the same test on hardware: with the desk idle at 75.3 cm and the physical display off, requesting 27% (79.8 cm) from Home Assistant woke the controller telemetry stream and moved the desk cleanly to 79.8 cm (and back to 75.2 cm on the next command). The physical 7-segment digits never even had to light up, and the keypad stayed locked the whole time.

## Closed-loop height control, safety limits, and faults

Because the CT08-JS controller only accepts momentary arrow and memory keys, `ControlGuard` closes the loop against the incoming display frames.

Travel spans 62 to 128 cm. Target heights round to 0.1 cm below 100 cm and to 1 cm from 100 cm upward to match the 3-digit display resolution. Before starting a remote target move, `ControlGuard` checks that it has a valid numeric reading, at least 1.2 s (`SETTLE_MS`) since remote control was enabled, 500 ms (`STABLE_MS`) in a stable display state, 24 consecutive valid normal frames, 350 ms of stable height, and a 350 ms cooldown (`COOLDOWN_MS`) after the last stop.

During travel, the guard estimates speed over windows of at least 100 ms and releases the arrow early using a speed-based lead margin clamped between 0.15 cm and 1.2 cm (0.22 times speed moving up, 0.25 moving down). After releasing, it waits 400 ms (and the 350 ms cooldown) for the legs to settle, then applies up to 5 corrective pulses of at most 100 ms each until the reading lands within 0.1005 cm of the target.

For built-in memory slots, Home Assistant sends a 100 ms press (`0x02`, `0x04`, or `0x08`) and monitors the display frames to detect completion. Because the controller keeps moving after you release a memory button, cancelling an active recall sends a 100 ms arrow pulse.

Active motion cuts off under any of these conditions:

- Keypad frames drop for more than 150 ms during manual motion, or display frames drop for more than 300 ms during manual or remote motion.
- Home Assistant disconnects during an active remote target or remote memory recall.
- Continuous arrow hold reaches 40 s (`TRAVEL_MS`), total remote travel or recall reaches 45 s (`TRAVEL_TOTAL_MS`), held `M` reaches 3.5 s, or held memory buttons reach 750 ms.
- A remote target makes less than 0.09 cm of progress for 5 s (`PROGRESS_MS`).

A brief loss of display feedback while idle clears on its own once valid frames stay stable for 500 ms (`recover_feedback`), without restarting any cancelled move. Hard faults latch instead. A display error frame during motion, an out-of-range height, a jump larger than 2 cm between frames, or moving more than 0.3 cm opposite the commanded arrow latches `fault_` in `DeskCoordinator` and turns on the `Fault` binary sensor. Once a fault latches, all physical forwarding and remote commands stay blocked until you inspect the desk and reboot the ESP32. The ESPHome YAML deliberately omits a remote reset action for latched faults.

## Host-side C++17 tests

All protocol parsing, bridging, and safety code lives in seven standalone C++17 headers under `firmware/components/`: `desk_limits.h`, `desk_protocol.h`, `keyboard_protocol.h`, `keyboard_bridge.h`, `control_guard.h`, `desk_coordinator.h`, and `tx_test.h`. Only `tx_test.h` has an `#ifdef ESP_PLATFORM` include, so the full state machine compiles and runs on Linux without ESP32 hardware.

I run `tests/keyboard_lock.cpp` with `g++` (GCC 14.2.0) under AddressSanitizer and UndefinedBehaviorSanitizer before every OTA flash, and GitHub Actions runs the same build on every push and pull request:

```sh
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror \
  -fsanitize=address,undefined \
  -I firmware/components \
  tests/keyboard_lock.cpp \
  -o /tmp/standing_desk_test && /tmp/standing_desk_test && rm -f /tmp/standing_desk_test
```

The suite feeds simulated frames and millisecond timestamps through seven test groups:

- Blocking all physical keys when locked even with Home Assistant offline, and waiting for a clean idle frame (ignoring corrupt checksums) after unlocking.
- Executing a remote target while a physical key is held during lock, then requiring a release and fresh press after unlock to trigger takeover stop.
- Keeping active remote targets and memory recalls running across lock toggles, and cancelling a remote recall with an up-arrow pulse when Home Assistant disconnects.
- Cancelling an in-progress local memory recall with a single 100 ms up-arrow pulse when locking.
- Triggering manual `wake_display` while the keypad is locked.
- Queueing remote height targets and memory recalls from blank standby, rejecting out-of-range heights and blocked codes (`0x10`), pulsing `M`, waiting for stable numeric readings, and running the move while keeping the keypad locked.
- Cancelling a standby wake wait via Stop, Home Assistant disconnect, unlocked physical key press, feedback loss, native controller lock, or the 2 s timeout, then checking that no delayed command starts once normal readings return.

## Solderless 3D-printed enclosure

To keep the wiring tidy under the desk without soldering a custom PCB, I modeled a compact snap-fit enclosure in Python with `build123d`. Printable `.3mf`, editable `.step`, and `.stl` files are in the repository's `enclosure/` directory.

![Parametric 3D-printed enclosure for an ESP32 DevKit and two RJ45 screw-terminal breakouts](./esp32-rj45-case.png)

Outer dimensions are `143.5 x 64.5 x 38.9 mm`, split into a `36.5 mm` base and a `2.4 mm` lid with `2 mm` walls and floor and `R4` corners. A 38-pin ESP32 DevKit (`~48.5 x 28.3 mm` PCB excluding antenna and USB overhang) sits in the center between two RJ45 screw-terminal breakout boards (`24.3 x 33 mm` PCBs with standard `16 x 13.5 mm` jacks) at opposite ends. Ten-centimeter male-to-female Dupont jumpers connect the screw terminals to the ESP32 header pins without any solder.

Four snap latches retain each PCB: `0.8 mm` teeth hold the ESP32 between the EN/BOOT buttons and pin headers, and `0.6 mm` teeth hold each RJ45 breakout while lid ribs brace the jack tops from above. Plugging or pulling an Ethernet patch cable does not move the boards even with the lid off.

Inside the base, `26 mm` of vertical clearance below the ESP32 leaves room for female Dupont connectors and their bend radius, `22 mm` gaps between the ESP32 and each terminal block absorb wire slack, and about `11 mm` above the jacks holds the rest of the 10 cm jumpers. A `12 x 8 mm` side cutout leaves the micro-USB port reachable for serial recovery while normal updates run over OTA.

Both parts print in PLA or PETG at `0.2 mm` layer height with no supports (all cutouts bridge `<= 17 mm`). The `.3mf` file pre-orients the base open-side up and the lid top-face down. Four M2 heat-set inserts press into `Ø3.2 x 6 mm` corner bosses in the base, and four M2 machine screws close the lid through `Ø2.4 mm` holes with `Ø4.4 x 1.2 mm` counterbores.

## Home Assistant entities and Zigbee button

`firmware/packages/standing-desk.yaml` (included by `firmware/examples/standing-desk.yaml`) exposes these entities under your configured `friendly_name`:

| Platform | Name | Behavior |
| --- | --- | --- |
| `cover` | `Desk Height` | Linear 0 to 100% mapping over 62 to 128 cm, with open (128 cm), close (62 cm), stop, and position targets |
| `lock` | `Keypad Lock` | Flash-persisted virtual lock for the physical keypad (starts unlocked on first flash) |
| `sensor` | `Height` | Latest valid numeric display reading in cm (paused during keypad UI prompts) |
| `number` | `Target Height` | Centimeter target input (62 to 128, step 0.1, initial 75); changing it also triggers Stop |
| `button` | `Go to Target Height` | Moves the desk to `Target Height` |
| `button` | `Memory 1 / 2 / 3` | Sends a 100 ms press for the controller's built-in memory slots |
| `button` | `Wake Display` | Sends a single `M` pulse (up to 200 ms) while the display is blank |
| `button` | `Stop` | Cancels active targets, recalls, and wake waits immediately |
| `binary_sensor` | `Connected` | True while valid display frames arrive within 300 ms |
| `binary_sensor` | `Fault` | True when a safety fault latches or the display reports an error frame |

Mounted under the desk, a Zigbee scene button connected through Zigbee2MQTT drives the cover entity via a Home Assistant automation. The automation checks that the cover is available and reports a numeric position, then toggles on a single press: below 40.5% it asks for 61% (102 cm, standing), and otherwise it asks for 20% (75.2 cm, sitting). A long press sends the desk to an intermediate height of 27% (79.8 cm). Because the scene button talks to Home Assistant, it keeps working while the front keypad stays locked.

## Reusable ESPHome package and adding a second desk

The shared desk logic, UART bridges, `wifi` and `api` safety hooks, the `ota` hook (`id: desk_ota`), and relative `../components/*.h` includes live in `firmware/packages/standing-desk.yaml`, with no device identity or credentials inside. Expanding this setup to a second Slikdesk High in the office requires zero C++ edits and no copied firmware YAML: each desk keeps a short device file like `firmware/examples/standing-desk.yaml` on ESPHome 2026.11.1:

```yaml
substitutions:
  lock_pref_key: "0x4445534C"

packages:
  standing_desk: !include ../packages/standing-desk.yaml

esphome:
  name: standing-desk-2
  friendly_name: Standing Desk 2

esp32:
  board: esp32dev
```

Give each additional desk a unique `esphome.name`, a distinguishable `friendly_name`, and its own 32-bit `lock_pref_key` (distinct from the default `"0x4445534B"`, while keeping an existing desk's key unchanged during migrations so it retains its saved lock state). Each per-desk file also adds `logger` (`baud_rate: 0`), its `!secret` `wifi` and `api` settings (plain dictionaries that merge key by key with the package), and an `ota` list entry extending only the package's OTA hook with `- id: !extend desk_ota`. From another ESPHome directory, replace the local `!include` with a pinned GitHub package reference (`github://eduardobittencourt/standing-desk-esphome/firmware/packages/standing-desk.yaml@<commit-or-tag>`), which pulls the shared YAML and all seven headers from the same revision.
