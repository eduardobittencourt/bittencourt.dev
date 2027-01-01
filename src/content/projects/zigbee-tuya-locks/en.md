---
title: "Tuya TY0A01 door lock support in Zigbee2MQTT"
summary: "Reverse engineering the Intelbras IFR 7001 with a Sonoff ZBDongle-E, handling encrypted sessions on cluster 0xEF00, and interpreting lock state across five TY0A01 models from Intelbras, NEO by Avant, and Moes."
publishedAt: 2027-01-01
updatedAt: 2027-01-01
status: "in-use"
disciplines:
  - home-assistant
  - reverse-engineering
  - typescript
  - hardware
repos:
  - label: "zigbee-herdsman-converters"
    url: "https://github.com/Koenkk/zigbee-herdsman-converters"
    status: "public"
updates:
  - date: 2027-01-01
    note: "Opened draft PR #14349 with the shared module and profiles for the Moes ZDL-SNM10-BK-MS and X1-Pro. Added card and remote access handling based on community hardware tests."
  - date: 2026-12-21
    note: "Verified the bundled IFR 7001 converter in Zigbee2MQTT 2.14.4 after removing the external converter and observer extension."
  - date: 2026-12-09
    note: "Converter release 26.141.0 added the IFR 3000+ and credential IDs for access events. The Stark Zigbee had shipped in 26.140.0."
  - date: 2026-11-15
    note: "zigbee-herdsman-converters 26.132.0 shipped Intelbras IFR 7001 support from PR #13801."
---

On the Intelbras IFR 7001, a value of `01` on datapoint 57 means the motor has unlocked the door. On the Moes X1-Pro, the same byte on datapoint 47 means the handle is **locked**. Both devices identify themselves as `TY0A01` on the Zigbee network and speak the same encrypted Tuya protocol. A converter waiting for the IFR's datapoint 57 on the X1-Pro would miss the handle locking again.

I added [IFR 7001 support to zigbee-herdsman-converters](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801) and run the converter bundled with Zigbee2MQTT at home. It handles local lock and unlock commands, battery readings, access events, volume settings, and PIN and fingerprint management. Two other contributors extended support to the NEO by Avant Stark Zigbee and the Intelbras IFR 3000+. The [PR for the two Moes models](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14349) is still a draft.

## From Zigbee2MQTT logs to radio captures

I wanted to use the IFR 7001 in Home Assistant. Reading the logs, I suspected the lock spoke a variant of the Tuya protocol that Zigbee2MQTT couldn't interpret yet. My unit reported `TY0A01` as its `modelID` and `_TYST12_snr3p274` as its `manufacturerName`. Together those fields form the fingerprint Zigbee2MQTT uses to select the device definition.

To observe traffic inside Zigbee2MQTT, I used an external extension called `ifr7001-observer.mjs`. It recorded timestamps, clusters, message types, link quality, Zigbee transaction sequence numbers, and delivery events from the radio driver. I capped the log at 5 MiB and set the extension to expire after 24 hours.

The log accumulated 3,357 lines over October 29–30, 2026. The first message after the observer started was an `attributeReport` on the `genBasic` cluster. A separate probe recorded a `dataQuery` completing in about 2.7 seconds. That timing covers the query alone.

For the over-the-air captures, I flashed sniffer firmware onto my Sonoff ZBDongle-E. The November 10 capture produced a 160,519-byte `radio.pcap` alongside a JSONL event log. On November 12 I ran another capture specifically for remote authorization. For the motor tests, the ZBDongle-E served as the coordinator with the Ember driver.

## Encrypted sessions and remote authorization on cluster 0xEF00

The [implementation that shipped in 26.132.0](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts) registers a custom cluster with ID `0xEF00` in zigbee-herdsman. The converter receives the encrypted payload and keeps a separate application session for each device. Once the lock has joined the Zigbee network, it still needs to negotiate that session before the first motor command.

The session moves through `base`, `session`, and `ready`. The first two phases handle the base key exchange and session key negotiation. Once the session is ready, the converter synchronizes the clock, reports gateway status, and registers a locally generated remote authorization through datapoint 48 (DP48). This authorization is separate from the PIN a resident enters on the keypad. The integration works without a Tuya account.

Application payloads use AES-128-ECB. Before transmitting, the converter saves the counters with `device.save()` so the sequence survives a restart. The original implementation stores the session in `device.meta.intelbrasLock`. Herdsman stores the keys in `database.db`. The public tests use test keys and run without the database or the original captures.

When I tested the TypeScript implementation, the base key exchange timed out while the old pairing was still registered. After a fresh network join, a device interview, and an explicit **Configure** request in Zigbee2MQTT, DP48 returned success without importing the prototype's session files. I unlocked and locked the door before and after restarting Zigbee2MQTT. The usage counter went from two to four, and a subsequent Configure request preserved the working session.

## Reading a datapoint

After decrypting a `commandReport`, the converter skips the two-byte sequence number. For a `commandLogReport`, it acknowledges the log and starts reading datapoints after a seven-byte header. Each datapoint carries a one-byte ID, a one-byte type, a two-byte big-endian value length, and the value itself.

![Two Moes datapoints in hex. DP47, type 4, carries a single byte 00 for UNLOCK. DP10, type 2, carries four bytes ending in 2C for 44% battery.](./datapoints.svg)

The diagram reconstructs two individual records from [values observed on the Moes ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8281807895). Decimal IDs 47 and 10 appear in hex as `2F` and `0A`. The length matters as much as the ID. The Moes profile accepts a one-byte enum for DP47 and a four-byte unsigned integer for DP10. It discards battery readings over 100.

On the IFR 7001, the converter handles the command result, the access event, and the motor state separately.

| Datapoint | What the lock reported | How the converter uses it |
| --- | --- | --- |
| DP49 | Motor command result | Logs a rejection warning for a nonzero status |
| DP41 | Remote access in the event log | Publishes `action: access_remote` |
| DP57 | Current motor state in a live report | Publishes `state: LOCK` or `state: UNLOCK` |

An access event can arrive after the door has already locked again. The [DP57 handler](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts#L296-L314) therefore updates `state` only on live reports. A Home Assistant automation that needs to know whether the door is shut against the frame can't establish that from motor state alone.

## Six motor operations through the public herdsman API

The IFR could reply with a different Zigbee Cluster Library (ZCL) transaction number from the one in the request. In the prototype, I matched replies using the sequence number inside the lock protocol. Disabling the ZCL response waiter also made the Ember driver stop requesting a delivery acknowledgement at the Zigbee APS layer.

I opened [zigbee-herdsman PR #1954](https://github.com/Koenkk/zigbee-herdsman/pull/1954) to let the converter request that acknowledgement independently and set a deadline for transmitting commands in the adapter queue. The [first converter revision](https://github.com/Koenkk/zigbee-herdsman-converters/commit/508ecc3664fc37baa7b2e3a4d14711a401c04e62) depended on that patch.

To test whether we needed the dependency, I changed only the transport in the external JavaScript prototype. I used the public `endpoint.command()` API in herdsman `11.2.0` with the stock driver.

| Test condition | Physical operations confirmed on the IFR 7001 |
| --- | --- |
| Start of the test | Lock and unlock |
| More than two minutes without touching the keypad, timed from automatic relocking | Unlock and lock |
| After restarting Zigbee2MQTT | Unlock and lock |

For all six operations I verified the physical movement, a successful DP49 response, and the matching DP57 state. I [removed the dependency](https://github.com/Koenkk/zigbee-herdsman-converters/commit/94d0536e684f04174ace6135dd314dc449b13703) and closed the herdsman PR. This result covers the lock and adapter I tested.

One limitation matters for automation. The API I tested can't recall a packet already queued in the adapter. If the caller times out, delivery remains uncertain. In the implementation simplified during review, the method that sends the command can return before the confirmations I tracked in the experiment arrive. On the IFR, the converter waits for a motor report to publish a state change.

## PIN and fingerprint enrollment on the IFR 7001

Zigbee2MQTT starts enrollment through DP54. The person at the lock enters a PIN on the keypad or places a finger on the reader. The MQTT request identifies the member, credential type, and administrator role. This example comes from the IFR 7001 converter test.

```json title="credential_enroll payload from the converter test"
{
  "credential_enroll": {
    "type": "pin",
    "member_id": 50,
    "administrator": false
  }
}
```

The lock chooses the sequence number for enrollment replies. The converter records that sequence and the assigned ID from the first valid reply, then tracks progress through `credential_status`, `credential_progress`, and `credential_total`. Deletion through DP55 also requires the specific `credential_id`. The member ID and the credential ID are separate fields.

The implementation tracks one credential operation per lock at a time. Enrollment times out after 90 seconds and deletion after 15. While an operation is active, the converter blocks motor and volume commands. The `credential_cancel` field lets the caller cancel an enrollment in progress.

On the [physical IFR 7001](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801#issuecomment-6858034896), I enrolled a PIN and a fingerprint, used each to unlock the door, deleted them individually, and verified that the lock rejected the revoked credentials. I also tested cancellation. The lock owns the credentials, so the converter only needs to track the current operation without maintaining a second user database.

## Five TY0A01 models and three ways to report state

[ovosimpatico added the Stark Zigbee](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13990) and [giulianosrebuli added the IFR 3000+](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14078), which has a keypad but no fingerprint reader. In the [Moes issue](https://github.com/Koenkk/zigbee2mqtt/issues/33589), owners tested two more variants using the IFR 7001 converter as a starting point. The versions below refer to the `zigbee-herdsman-converters` package.

| Model | `manufacturerName` | Source of `state` | Support |
| --- | --- | --- | --- |
| Intelbras IFR 7001 | `_TYST12_snr3p274` | DP57 motor report | `26.132.0` |
| NEO by Avant Stark Zigbee | `_TYST12_srptwvak` | DP8 pulse and timer | `26.140.0` |
| Intelbras IFR 3000+ | `_TYST12_xjxt08px` | DP57 motor report | `26.141.0` |
| Moes ZDL-SNM10-BK-MS | `_TYST12_yr4g31kf` | DP47 enum | Draft PR #14349 |
| Moes X1-Pro | `_TYST12_bfejtdig` | DP47 enum | Draft PR #14349 |

The Stark sends a pulse on DP8 when it unlocks and then relocks silently. The converter estimates when it has relocked using `auto_relock_time`, which defaults to eight seconds. Setting it to zero disables that estimate. An explicit lock command also updates the published state for this profile.

On the [X1-Pro tested by bodi1000000-cmyk](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8275162402), DP57 appeared just once, during a PIN unlock. DP47 went from `00` to `01` about four seconds apart in the fingerprint test. The Moes profile follows the cycle observed on DP47 and ignores DP57 and DP8 for state changes.

[erwan56450 tested the ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8281807895) with the external converter and saw a discrepancy that matters for Home Assistant. On one occasion the handle had physically relocked while Zigbee2MQTT still showed `UNLOCK`. Opening and closing the door alone also produced no reports in those tests.

## Testing the shared converter

In [PR #14349](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14349), I moved session handling and datapoint parsing into [`encryptedLock.ts`](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/src/lib/tuya/encryptedLock.ts). The module looks for a session in `device.meta.tuyaEncryptedLock` and falls back to the previous `device.meta.intelbrasLock` field. I verified that my IFR 7001 kept its existing pairing on Zigbee2MQTT `2.14.4`.

Community tests showed why the converter needs to check the message type alongside the datapoint. On the X1-Pro, battery readings arrived in `commandReport` and remote access events in `commandLogReport`. On the ZDL-SNM10-BK-MS the two paths were reversed. The module accepts both message types for DP10 and DP41.

The ZDL-SNM10-BK-MS reported credential ID `0` for fingerprint, PIN, and card access. A JavaScript check like `if (id)` would drop that valid ID. The converter checks that the value is four bytes long and publishes the integer in `action_user`. For a card with ID zero, the [DP5 test](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/test/intelbras.test.ts#L319-L325) expects these fields.

```json title="Card event expected by the Moes profile test"
{
  "action": "access_card",
  "action_user": 0
}
```

The [21-test suite](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/test/intelbras.test.ts) starts from an established session with a test key. It simulates encrypted reports from the lock, runs the messages through the converters, and checks the published fields and outgoing commands. To run it from the PR checkout with dependencies installed, use the repository's Vitest configuration.

```sh title="Offline test for all five models at commit 8e5f045"
pnpm exec vitest run --config ./test/vitest.config.mts test/intelbras.test.ts
```

The Moes profiles omit volume control and credential management because I haven't verified those features on either model. As of January 1, 2027, the [remaining hardware check on the ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8282218361) was to repeat the test with the updated converter and confirm publication of `access_card` from DP5 and `access_remote` from DP41.
