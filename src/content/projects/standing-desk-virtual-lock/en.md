---
title: "Standing Desk Virtual Lock with ESPHome"
summary: "Intercepting the keypad UART bus on an ESP32 so physical desk buttons stay child-proof while Home Assistant keeps full remote control — packaged in a solderless 3D-printed enclosure and verified with C++17 host tests."
publishedAt: 2026-11-22
updatedAt: 2026-11-29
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
  - date: 2026-11-29
    note: "Added the second office desk (Mesa Esquerda) sharing the exact same 7 C++ headers, with an independent flash preference key on ESPHome 2026.11.1."
  - date: 2026-11-22
    note: "Fixed remote height and preset requests when the display is in standby by pulsing M once and waiting up to 2 s for a stable numeric reading."
  - date: 2026-11-22
    note: "Replaced hardware M-emulation locking with a flash-persisted virtual lock and host-side C++17 unit tests under ASan/UBSan."
---

Motorized standing desks usually ship with a hardware keypad lock activated by holding the `M` button. On our office desks (CT08-JS controller), trying to automate that native lock over the bus proved unreliable: emulating `M` and waiting for display confirmation timed out after eight seconds and fell back to `unlocked`, leaving physical buttons exposed to curious hands.

Instead of fighting the desk controller's built-in lock, I placed an ESP32 DevKit inline between the physical keypad and the motor controller. The ESP32 intercepts every UART frame, enforces a **virtual lock persisted in flash**, keeps Home Assistant remote control working even while the physical buttons are blocked, and fits inside a solderless 3D-printed enclosure between two RJ45 breakout boards.

## Architecture and bus topology

The factory motor controller remains responsible for driving the legs, over-current protection, and storing native memory presets. The ESP32 acts as a deterministic man-in-the-middle on a **12 ms control cycle**:

![ESP32 man-in-the-middle wiring between desk keypad, CT08-JS controller, and Home Assistant](./bus-topology.svg)

Both UART links run at **9600 baud**. The original keypad's `KEY` line is isolated so the controller only sees key presses gated by the ESP32:

| ESP32 pin | Direction | Role |
| --- | --- | --- |
| `GPIO32` | Input (RX, pull-up) | Receives 7-segment display frames from the controller |
| `GPIO33` | Input (RX) | Receives raw key frames from the physical keypad |
| `GPIO25` | Output (TX) | Sends arbitrated keypad frames to the controller |
| `GPIO26` | Output (`KEY`) | Drives the emulated key-enable signal to the controller |

During boot, the firmware probes passively (transmitting idle frames only) until the first valid display frame arrives or **1.5 s** elapses. Whenever control is released — including during OTA updates or shutdown — the ESP32 drops `KEY`, emits an idle frame if TX was active, and floats `GPIO25` and `GPIO26` as inputs so the bus is never held hostage.

## Protocol reverse engineering

Capturing the two 9600-baud lines exposed two simple, fixed-length binary protocols with checksums:

- **Display frames (`CT08-JS`):** `5A <seg1> <seg2> <seg3> <status> <checksum>`
  Each digit uses standard 7-segment bit encoding, with the high bit carrying the decimal point. The parser distinguishes numeric heights (`62–128 cm`), the native three-dash lock indicator, blank standby frames, and `S-` memory programming states.
- **Keypad frames:** `A5 00 <key> 01 <key+1>` (mod-256 checksum)
  Observed hex key codes are `00` (idle), `01` (`M`), `02` / `04` / `08` (memories 1–3), `20` (up), and `40` (down).

Both parsers resynchronize on the next header byte after any invalid checksum, and the coordinator drops unexpected or unsupported key codes (such as blocking memory-write sequences from leaking through).

## Virtual lock and standby wake-up

The lock entity (`lock.*_trava`) starts unlocked on a fresh flash and persists every transition to ESP32 flash storage, restoring it before outputs are enabled on boot.

| Input source | Unlocked | Virtual lock enabled |
| --- | --- | --- |
| Physical arrows, memories 1–3, `M` | Forwarded normally | Blocked; cancels any in-progress local preset |
| Home Assistant height targets & presets | Executed normally | Still allowed remotely |
| Unlocking while a button is held | — | Waits for a fresh idle frame before accepting keys |

> **Standby wake-up edge case:** When the desk display went completely dark after idling, early firmware dropped remote height and memory commands because no numeric height was on the bus (`Posicao ignorada: Visor apagado`). The fix sends a single `M` pulse (up to **200 ms**, stopping as soon as standby clears) and waits up to **2 s** for a stable numeric reading before running the queued command. Stop commands, communication loss, invalid frames, or an enabled physical key press cancel the wait immediately.

On real hardware, requesting `27%` (`79.8 cm`) from Home Assistant while the desk sat idle at `75.3 cm` with the physical display off woke the telemetry stream and moved the desk cleanly to `79.8 cm` without ever unlocking the physical keypad.

## Closed-loop height control and safety limits

Because the controller exposes only momentary up/down and memory keys rather than an absolute "go to X cm" command, the ESP32 closes the loop against the display readings:

- **Range & rounding:** `62–128 cm`, rounded to `0.1 cm` below `100 cm` and `1 cm` from `100 cm` upward to match the 3-digit display resolution.
- **Preconditions:** requires a numeric reading, at least `1.2 s` since control enable, `500 ms` of stable display mode, `24` valid normal frames, and `350 ms` of stable height before moving.
- **Arrival:** estimates velocity from samples at least `100 ms` apart, releases early with a `0.15–1.2 cm` lead margin, waits `400 ms` to settle, and applies up to `5` corrective pulses (`<= 100 ms`) toward a `0.1005 cm` tolerance.
- **Hard cutoffs:** losing keypad frames for `> 150 ms` or display frames for `> 300 ms` cuts active movement; holding an arrow caps at `40 s`; total remote travel caps at `45 s`; lack of progress for `5 s` or moving in the wrong direction latches a fault.

When cancelling a native memory preset, the firmware sends a `100 ms` arrow pulse because the controller's built-in preset motion continues after the memory button is released.

## Host-side C++17 verification

The state machine lives in seven standalone C++ headers (`desk_protocol.h`, `keyboard_protocol.h`, `keyboard_bridge.h`, `desk_limits.h`, `control_guard.h`, `desk_coordinator.h`, `tx_test.h`) so the entire arbitration and safety logic compiles and runs on Linux without touching hardware:

```sh title="Run host unit tests with ASan and UBSan"
mesa_test_dir=$(mktemp -d)
c++ -std=c++17 -Wall -Wextra -Wpedantic -Werror \
  -fsanitize=address,undefined -I firmware/components \
  tests/keyboard_lock.cpp -o "$mesa_test_dir/keyboard_lock"
"$mesa_test_dir/keyboard_lock"
rm -rf -- "$mesa_test_dir"
```

The test suite exercises lock state transitions, held physical keys during unlock, corrupt frames, Home Assistant disconnects, feedback loss, cancelling local presets, standby wake-up timeouts, wrong-direction faults, and remote movement while locked — verified with GCC 14.2.0 under AddressSanitizer and UndefinedBehaviorSanitizer before every OTA flash.

## Parametric 3D-printed enclosure

To keep the wiring tidy under the desk without soldering a custom PCB, I modeled a compact enclosure (`143.5 × 64.5 × 38.9 mm`) in Python with **build123d** holding a 38-pin ESP32 DevKit in the center and two RJ45 screw-terminal breakout boards (`24.3 × 33 mm` PCBs) at opposite ends, linked with 10 cm male-to-female Dupont jumpers.

![Parametric 3D-printed enclosure for an ESP32 DevKit and two RJ45 screw-terminal breakouts](./esp32-rj45-case.png)

Key mechanical choices that survived real prints:

- **Snap latches on all three PCBs:** four snap clips retain the ESP32 (`0.8 mm` tooth) and each RJ45 breakout (`0.6 mm` tooth), so plugging or pulling an Ethernet patch cable never shifts the boards even with the lid off.
- **Under-board jumper clearance:** `26 mm` of vertical clearance below the ESP32 PCB leaves comfortable bend radius for female Dupont headers; `22 mm` gaps between the ESP32 and screw terminals absorb the 10 cm wire slack.
- **Side micro-USB cutout:** `12 × 8 mm` access window for emergency serial flashing while everyday updates run over OTA.
- **No supports required:** prints cleanly in PLA or PETG at `0.2 mm` layer height (bridges `<= 17 mm`) and closes with four `M2` bolts into heat-set inserts (`Ø3.2 × 6 mm` bosses).

## Home Assistant entities and scaling to two desks

Each desk exposes the same set of native ESPHome entities:

| Entity | Purpose |
| --- | --- |
| `cover.<desk>` | Linear height mapping (`62–128 cm`), open/close/stop, and dashboard control |
| `lock.<desk>_trava` | Flash-persisted virtual lock for the physical keypad |
| `sensor.<desk>_altura` | Latest valid numeric height in centimeters |
| `number.<desk>_altura_desejada` + `button.*_ir_para_altura` | Explicit centimeter target input and trigger |
| `button.<desk>_memoria_1/2/3` | Triggers the controller's built-in memory presets |
| `button.<desk>_acordar_visor` & `button.*_parar` | Manual standby wake pulse and immediate stop |
| `binary_sensor.<desk>_conectada` & `*_falha` | Live bus feedback status and latched fault indicator |

A Zigbee scene button mounted under the desk toggles between sitting (`75.2 cm` / `20%`) and standing (`102 cm` / `61%`) on a single press, and jumps to an intermediate height (`79.8 cm` / `27%`) on a long press.

Expanding to the second office desk required zero C++ changes: it compiles the exact same seven headers under ESPHome `2026.11.1`, changing only the device name and the flash preference key so each desk remembers its own lock state independently.
