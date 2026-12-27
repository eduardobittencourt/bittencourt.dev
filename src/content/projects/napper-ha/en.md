---
title: "Reverse-engineering the Napper API for Home Assistant"
summary: "Unofficial Home Assistant integration built from the Napper 6.89.0 REST API contract, with passwordless OTP authentication, single-use token rotation, a two-cadence multi-baby coordinator, 63 entities per baby, and 32 baby-care actions."
publishedAt: 2026-12-27
updatedAt: 2026-12-27
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - python
  - homelab
repos:
  - label: "napper-ha"
    url: "https://github.com/eduardobittencourt/napper-ha"
    status: "public"
updates:
  - date: 2026-12-17
    note: "Hardened the repository with hash-locked Python CI requirements, Gitleaks, CodeQL, SonarCloud quality gates (over 90% branch coverage), deterministic HACS ZIP packaging (napper.zip), and a commit-level release gate."
  - date: 2026-12-16
    note: "Released v0.1.1 fetching active daily schedule predictions from GET /today/{babyId}/{now} instead of /predict-schedule and deriving next_wake_window from last_awake when previousWakeWindow is absent."
  - date: 2026-12-16
    note: "Released v0.1.0 targeting the Napper 6.89.0 API with email OTP login, locked refresh-token rotation, five entity platforms, 32 napper.* actions, PII-redacted diagnostics, and English and Brazilian Portuguese translations."
---

The Napper mobile app tracks naps, night sleep, feedings, diapers, growth measurements, and predicted wake windows, and updates the day's schedule as logs come in. All of that state stays inside the phone app because Napper has no public API or Home Assistant integration. Pulling the live sleep state, next nap prediction, and care logging into Home Assistant puts the timeline on wall dashboards, lets physical Zigbee buttons start or stop timers, and feeds nursery automations.

The result is [napper-ha](https://github.com/eduardobittencourt/napper-ha), an unofficial custom integration for Home Assistant `2026.9.0` or newer installed through HACS (`v0.1.1`, zero extra PyPI dependencies). It is an independent community project with no affiliation, authorization, or endorsement from Napper AB, communicating directly with Napper's private `6.89.0` REST API.

## Architecture and two-cadence polling

The runtime separates HTTP transport, pure sleep-state derivation, polling orchestration, entity platforms, and write actions into distinct modules under `custom_components/napper/`.

![Architecture of the Napper Home Assistant integration showing config flow, entities, 32 napper actions, two-cadence coordinator with TodayStore state machine, NapperClient with locked token rotation, and HTTPS REST calls to api.napper.app](./architecture.svg)

| Layer | Modules | Role |
| --- | --- | --- |
| HTTP & wire codecs | `api/client.py`, `api/models.py`, `api/exceptions.py` | `6.89.0` headers, `text/plain` JSON parsing, locked token rotation, `429`/5xx retries, wire models |
| Sleep state machine | `state.py` | Pure `TodayStore`-equivalent snapshot derivation (`derive_baby_snapshot`) |
| Polling coordinator | `coordinator.py` | Fast (`60 s` default) and slow (`15 min`) polling across all babies in the account |
| Setup & diagnostics | `config_flow.py`, `diagnostics.py` | Email OTP flow, reauth, polling options (`30` to `3600 s`), PII-redacted diagnostics |
| Entities & actions | `binary_sensor.py`, `sensor.py`, `switch.py`, `select.py`, `button.py`, `services.py` | 63 entities per baby across five platforms and 32 `napper.*` domain actions |

`NapperDataUpdateCoordinator` splits endpoints into two cadences so frequent status polls do not hammer slow-changing history endpoints:

1. The fast poll (default `60 s`, configurable from `30` to `3600 s` in 5-second steps via the options flow) runs `GET /logs-by-day/{babyId}/{YYYY-MM-DD}`, `GET /today/{babyId}/{now}`, and `GET /babies/{babyId}/statuses` concurrently for every baby in the account.
2. The slow poll (`15 min`, or immediately after relevant write actions via `mark_slow_stale()`) refreshes `GET /babies` alongside nine secondary endpoints per baby: `/schedule-alternatives`, `/sleep-patterns-v2`, `/sleep-stats`, `/nap-transitions`, `/measurement`, `/sleep-cues`, `/routines`, `/routine-logs`, and `/logs-summary`.

Each slow endpoint call is wrapped in `_safe()`. A transient error on one optional slow endpoint returns an empty default without interrupting live sleep sensors, while any `NapperAuthError` propagates immediately to trigger Home Assistant's reauthentication flow.

## Mapping the unofficial Napper 6.89.0 REST API

All traffic goes over HTTPS to `https://api.napper.app` through Home Assistant's shared `aiohttp.ClientSession`. There is no WebSocket or Server-Sent Events stream; mobile clients receive silent push notifications to invalidate local caches and fall back to REST polling.

Most endpoints return valid JSON with a `Content-Type: text/plain; charset=utf-8` response header. Standard `response.json()` helpers reject that content type unless strict checking is disabled, so `parse_json_response` in `api/client.py` reads the response body as text and decodes it with `json.loads`, wrapping top-level JSON lists into `{"items": parsed}`.

Every request sends the client metadata expected by the `6.89.0` Android contract, including a stable per-entry UUID generated once during setup and a timezone-aware millisecond ISO-8601 `local-timestamp`:

```text
Authorization: Bearer <idToken>
Content-Type: application/json
source: APP
version: 6.89.0
native-version: 6.89.0
device: <stable-uuid>
platform: android
language: en
locale: en-US
local-timestamp: 2026-12-16T14:30:00.000-03:00
```

### Passwordless email OTP and single-use refresh token rotation

Napper authenticates accounts without passwords through five `/auth` endpoints:

| Method | Path | Behavior |
| --- | --- | --- |
| `POST` | `/auth/send-otp` | Sends a one-time code to the account email (`useDeviceId: false`, `source: "APP"`) |
| `POST` | `/auth/email-login` | Exchanges `email` and `otp` for `item.idToken` (with `sub` and `exp`) and `item.refreshToken` |
| `POST` | `/auth/refresh-token` | Exchanges `{"idToken", "refreshToken"}` for a new pair and invalidates the old refresh token |
| `GET` | `/auth/device-status` | Reports whether the current device session is still active |
| `POST` | `/auth/signout` | Revokes the supplied `refreshToken` |

Because `/auth/refresh-token` invalidates the previous refresh token on every rotation, concurrent requests hitting an expired token at the same time would race and lock out the session. `NapperClient.refresh_tokens` guards rotation behind an `asyncio.Lock` and re-checks the token state once inside the lock so queued callers reuse the freshly rotated pair. It also calls `on_tokens_updated` to persist the new `id_token`, `refresh_token`, and `token_expiry` into the Home Assistant config entry before replacing `self._tokens` in memory, preventing a crash or restart from losing a single-use token.

Tokens refresh proactively once fewer than 7 days remain before `exp` (falling back to a 30-day lifetime when `exp` is absent) and retry once on HTTP `401`. Permanent refresh failures (`401`, `403`, or `400` with a message containing `"refresh token"` or `"token-mismatch"`) raise `NapperAuthError`, which the coordinator converts into `ConfigEntryAuthFailed` to open Home Assistant's reauthentication prompt while keeping the saved `device_id`.

Transient transport errors run through a bounded four-attempt retry loop with a `15 s` per-request timeout. HTTP `5xx` and network errors wait `0.4`, `0.9`, and `1.5 s`. HTTP `429` parses wait times from the `Retry-After` header, the `retryAfterMs` JSON field, or a `<N> seconds` pattern in the error message, defaulting to `2 s` and aborting with `NapperRateLimitError` if the wait exceeds `60 s`.

### Wire-format quirks in baby-care logs

Writing logs through `PUT /logs/{babyId}` (covering 11 active categories: `WOKE_UP`, `NAP`, `BED_TIME`, `NIGHT_WAKING`, `BOTTLE`, `NURSING`, `PUMPING`, `SOLIDS`, `CHANGED_DIAPER`, `TEMPERATURE`, and `MEDICINE`) exposed five contract rules encoded in `api/models.py`:

- `WOKE_UP` and `BED_TIME` use deterministic daily IDs (`LOG_<YYYY-MM-DD>_WOKE_UP` and `LOG_<YYYY-MM-DD>_BED_TIME`), so a repeat `PUT` for the same day overwrites the existing entry. All other categories use `LOG_<uuid4>_<CATEGORY>`.
- Comments are URL percent-encoded on write (`quote(text, safe="")`) and decoded on read (`unquote`).
- A `BED_TIME` logged after midnight (`start.hour < 12`) is anchored on the wire at `23:59:59.999` of the previous day, with elapsed minutes stored in `startMinutesAfterMidnight`. On read, `reconstruct_bedtime_from_wire` restores the actual wall-clock timestamp by adding `timedelta(minutes=startMinutesAfterMidnight, milliseconds=1)`.
- Despite their JSON field names, `breastLeftMinutes` and `breastRightMinutes` on `NURSING` logs are wire-encoded in seconds.
- Nap and nursing pauses serialize `start` and `end` as epoch milliseconds (with an optional `breast` field on nursing pauses), while parsing accepts either epoch milliseconds or ISO-8601 strings. Skipped naps are stored as regular `NAP` logs with `skipped: true` and must be excluded from active sleep and daily duration totals.

## Sleep state machine and the `/today` schedule fix

`derive_baby_snapshot` in `state.py` implements a side-effect-free version of the app's `TodayStore` logic. It merges `logs`, `openLogsPreviousDay`, and `logsPreviousDay` from `GET /logs-by-day/{babyId}/{YYYY-MM-DD}`, deduplicating by ID and sorting newest-first by event `start` (never `createdAt`). Day mode follows the app's overnight rollover rule:

```python
is_daymode = (woke_up_today is not None and bedtime_today is None) or (
    bedtime_prev is None and bedtime_today is None and woke_up_prev is not None
)
```

Brand-new accounts with no sleep markers yet default to `is_daymode = True`. From there, open naps, open nap pauses, `bedTimePreviousDay`, and open night wakings yield the same five states shown in the app: `awake`, `napping`, `nap_paused`, `night_sleeping`, and `night_waking`.

The initial `v0.1.0` release fetched predicted schedules from `GET /predict-schedule/{babyId}/{now}`. Comparing the Home Assistant sensors against the mobile app over a full day showed drift: `/predict-schedule` returned stale or diverging projections compared to the active timeline rendered on the app's home screen.

In `v0.1.1`, the fast coordinator poll switched to `GET /today/{babyId}/{now}`, which returns the active `scheduleItems` alongside the day's logs and keeps `next_nap`, `next_nap_end`, `next_nap_duration`, and `next_bedtime` aligned with the app. Switching endpoints introduced a smaller gap: `/predict-schedule` populates `previousWakeWindow` in minutes on each schedule item, whereas `/today` can omit that field. `derive_baby_snapshot` now uses `previousWakeWindow` when present and otherwise computes `next_wake_window` in minutes as the rounded gap between `last_awake` and `next_nap.time` (falling back to `next_bedtime.time` once no naps remain for the day).

## Multi-baby entities and 32 `napper.*` actions

`GET /babies` returns every baby profile accessible to the account, covering both owner accounts and shared caregivers (`isOwner: false`). The integration creates one Home Assistant device per baby (`identifiers={(DOMAIN, baby_id)}`) and skips owner-only endpoints like `GET /babies/{babyId}/caregiver-passes` that return HTTP `401` for shared caregivers.

Each baby gets 63 entities across five platforms (39 enabled by default, 24 disabled by default in the entity registry so dashboards stay tidy):

| Platform | Count | Entities and default state |
| --- | --- | --- |
| `binary_sensor` | 7 (all enabled) | `sleeping`, `night_sleeping`, `day_mode`, `napping`, `nap_paused`, `night_waking`, `nursing` |
| `sensor` | 42 (26 enabled, 16 opt-in) | Enabled: 9 sleep/schedule sensors (`sleep_state`, `current_sleep_start`, `last_awake`, `next_nap`, `next_nap_end`, `next_nap_duration`, `next_wake_window`, `next_bedtime`, `scheduled_wake_up`), 12 latest-event sensors (wake up, bedtime, nap, night waking, diaper and content, feeding, nursing, bottle, solids, temperature, medicine), and 5 daily totals. Opt-in: per-type diaper timestamps (wet, dry, dirty, mixed), pumping, solids/pumped totals, weight/height/head circumference, bedtime routine progress, sleep averages, nap transitions, and sleep cues |
| `switch` | 5 (all enabled) | Ongoing baby statuses: `status_teething`, `status_fever`, `status_common_cold`, `status_upset_tummy`, `status_traveling` |
| `select` | 1 (enabled) | `schedule_alternative`, switching daily schedule options via `POST /schedule-alternatives/{babyId}/{YYYY-MM-DD}` |
| `button` | 8 (all opt-in) | One-click shortcuts disabled by default to prevent accidental taps: `start_nap`, `pause_resume_nap`, `end_nap`, `skip_next_nap`, `log_wake_up`, `log_bedtime`, `start_night_waking`, `end_night_waking` |

For automations and custom dashboard controls, `services.py` registers 32 domain actions once at integration setup and unregisters them when the last Napper config entry unloads:

- Eleven sleep actions: `start_nap`, `pause_nap`, `resume_nap`, `end_nap`, `log_nap`, `skip_nap`, `log_bedtime`, `log_wake_up`, `start_night_waking`, `end_night_waking`, `log_night_waking`.
- Six nursing timer and log actions: `start_nursing`, `switch_nursing_breast` (accumulating elapsed seconds on the previous side), `pause_nursing`, `resume_nursing`, `end_nursing`, `log_nursing`.
- Three feeding and pumping actions: `log_bottle` (`FORMULA`, `BREAST_MILK`, `OTHER`), `log_solids`, `log_pumping`.
- Three diaper and health actions: `log_diaper` (`WET`, `DIRTY`, `MIXED`, `DRY`, plus `POOP` mapped to `DIRTY`, optional weight), `log_temperature`, `log_medicine` (using Napper's dedicated `medicineName` field).
- Three CRUD and query actions: `update_log` (patching fields on a recent log without wiping existing attributes), `delete_log` (with optional `cascade_night_wakings`), and `get_logs` (`SupportsResponse.ONLY`, querying `/logs-between-days` or recent cached logs with optional category filtering).
- Six growth, cue, status, and routine actions: `log_measurement`, `delete_measurement`, `set_sleep_cues`, `set_baby_status`, `clear_baby_status`, and `toggle_bedtime_routine_item`.

On single-baby accounts, actions resolve the sole baby automatically. On multi-baby accounts, `resolve_baby_target` requires an explicit `device_id` or `baby_id` and raises a `HomeAssistantError` when both are omitted. Timer actions (`pause_nap`, `resume_nap`, `end_nap`, `end_night_waking`, and nursing timer controls) refresh once from the server if a target log is missing from local cache, reject inverted timestamps or already-closed timers, and never fall back to writing a `WOKE_UP` log if closing a nap fails. Every write refreshes the coordinator immediately and marks slow-cadence data stale when touching measurements, sleep cues, or routines.

```yaml title="Toggle nap timer from a nursery Zigbee button"
alias: Nursery button toggles Napper nap
trigger:
  - trigger: state
    entity_id: event.nursery_button
    not_from:
      - unavailable
      - unknown
    not_to:
      - unavailable
      - unknown
condition:
  - condition: state
    entity_id: event.nursery_button
    attribute: event_type
    state: single
action:
  - if:
      - condition: state
        entity_id: binary_sensor.baby_napping
        state: "off"
      - condition: state
        entity_id: binary_sensor.baby_nap_paused
        state: "off"
    then:
      - action: napper.start_nap
        data:
          how_baby_slept: IN_BED
    else:
      - action: napper.end_nap
        data:
          how_baby_woke: WOKE_UP_NATURALLY
```

## Privacy, diagnostics redaction, and known limits

Because baby logs contain family metadata and free-text notes, `diagnostics.py` applies `async_redact_data` to config entry fields (`email`, `id_token`, `refresh_token`, `user_id`, `device_id`, `id`, `baby_id`, `name`, `comment`, `medicine_name`, `photo`, and `birthday`). For each baby, the diagnostics export emits only an anonymous `baby_index` summary containing boolean flags, sleep state, log counts, active status categories, and available schedule alternative names, with no raw log payloads or comments. Debug logging omits bearer headers, OTP codes, and response bodies.

Several constraints come with the upstream platform:

- Napper has no official public API. Endpoint paths, headers, and field semantics are tied to mobile app version `6.89.0` and can change after upstream app updates.
- All reads use cloud polling without WebSocket or SSE push. Logs created inside the Napper mobile app appear in Home Assistant on the next fast poll (up to `60 s` by default), whereas writes triggered from Home Assistant refresh immediately.
- Home Assistant's configured time zone should match the mobile app's time zone so `/logs-by-day` date rollovers, post-midnight `BED_TIME` anchoring, and `/today/{babyId}/{now}` timestamps stay aligned.
- Owner-only account management endpoints (such as caregiver passes) are omitted so shared caregiver accounts work without `401` errors.

## Offline test suite and CI discipline

The repository runs 33 offline pytest tests across six modules (`test_api_client.py`, `test_config_flow.py`, `test_entities_and_coordinator.py`, `test_integration_and_services.py`, `test_models_and_state.py`, and `test_tooling.py`) plus `tests/test_release_gate.cjs` under Node's built-in test runner. All fixtures are synthetic and sanitized, exercising `text/plain` JSON parsing, locked token rotation and persistence before retry, `429` rate-limit caps, post-midnight `BED_TIME` round-trips, midnight sleep rollovers, multi-baby service target errors, and redacted diagnostics without contacting `api.napper.app`.

Branch coverage is enabled in `pyproject.toml` with a `90%` minimum gate (`--cov-fail-under=90`). CI installs hash-locked Python `3.14` requirement files (`requirements-build.txt`, `requirements-test.txt`, `requirements-sonar.txt`), pins every third-party GitHub Action to a full commit SHA, and runs Ruff, Bandit, Gitleaks secret scanning, `scripts/check_repository.py`, Home Assistant `hassfest`, `hacs/action`, CodeQL (`security-extended` for `python` and `actions`), and SonarCloud with both Python (`coverage.xml`) and JavaScript (`coverage-js.lcov`) coverage reports:

```sh title="Run local checks in napper-ha"
ruff check .
ruff format --check .
bandit -r custom_components/napper
python scripts/check_repository.py
node --test tests/test_release_gate.cjs
pytest --cov-fail-under=90
```

Releases are packaged deterministically by `scripts/package_release.py` into `dist/napper.zip` and `dist/SHA256SUMS`, verified against the reviewed integration tree by `scripts/check_repository.py --archive dist/napper.zip`, and gated by `scripts/release_gate.cjs`, which verifies that all six required push jobs (`secrets`, `python`, `package`, `SonarQube scan`, `hacs`, and `hassfest`) succeeded on the exact `main` commit before drafting a GitHub release.
