---
title: "Tuya TY0A01 door lock support in Zigbee2MQTT"
summary: "How I integrated the Intelbras IFR 7001 into Home Assistant through Zigbee2MQTT, from radio captures with a Sonoff ZBDongle-E to community tests on four more Tuya locks."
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

I wanted to control my Intelbras IFR 7001 door lock from Home Assistant. I could see the lock in the Zigbee2MQTT logs, and the messages made me suspect it spoke a proprietary protocol that Zigbee2MQTT couldn't yet interpret.

The IFR identified itself on the network as `TY0A01`, with `_TYST12_snr3p274` in the `manufacturerName` field. Together those values form the fingerprint Zigbee2MQTT uses to select a converter. To write one for the IFR, I needed to work out how to ask the lock to engage and how to tell whether the motor had moved.

## From Zigbee2MQTT logs to radio captures

To observe traffic inside Zigbee2MQTT, I used an external extension called `ifr7001-observer.mjs`. It recorded timestamps, clusters, message types, link quality, Zigbee transaction sequence numbers, and delivery events from the radio driver. I capped the log at 5 MiB and set the extension to expire after 24 hours.

The log accumulated 3,357 lines over October 29–30, 2026. The first message after the observer started was an `attributeReport` on the `genBasic` cluster.

For the over-the-air captures, I flashed sniffer firmware onto my Sonoff ZBDongle-E. The November 10 capture produced a `radio.pcap` file alongside a JSONL event log. On November 12 I ran another capture specifically for remote authorization. For the motor tests, the ZBDongle-E served as the coordinator with the Ember driver.

## The first external converter for the IFR 7001

I wrote the prototype in JavaScript and loaded it into Zigbee2MQTT as an external converter. Even after the IFR joined the Zigbee network, it still had to negotiate a session with the converter. The lock sends application messages encrypted with AES-128-ECB on Tuya cluster `0xEF00`.

The protocol organizes readings and commands into *datapoints* (DPs), each with a numeric ID. The converter uses DP48, for example, to register a locally generated authorization for remote control. This authorization is separate from the PIN a resident enters on the keypad. Once the lock accepted the authorization, I could unlock and lock it from Home Assistant without a Tuya account. The prototype also let me adjust the volume and enroll PINs and fingerprints.

## Telling an access event from a motor report

After decrypting a `commandReport`, the converter skips the two-byte sequence number. For a `commandLogReport`, it acknowledges the log and starts reading datapoints after a seven-byte header. Each datapoint carries a one-byte ID, a one-byte type, a two-byte big-endian value length, and the value itself.

To check what happened after a remote command, I tracked three datapoints on the IFR 7001.

| Datapoint | What the lock reported | How the converter uses it |
| --- | --- | --- |
| DP49 | Motor command result | Logs a rejection warning for a nonzero status |
| DP41 | Remote access in the event log | Publishes `action: access_remote` |
| DP57 | Current motor state in a live report | Publishes `state: LOCK` or `state: UNLOCK` |

An access event can arrive after the door has already locked again. The [DP57 handler](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts#L296-L314) therefore updates `state` only on live reports. A Home Assistant automation that needs to know whether the door is shut against the frame can't establish that from motor state alone.

## Six motor operations through the public herdsman API

The IFR could reply with a different Zigbee Cluster Library (ZCL) transaction number from the one in the request. In the prototype, I matched replies using the sequence number inside the lock protocol. Disabling the ZCL response waiter also made the Ember driver stop requesting a delivery acknowledgement at the Zigbee APS layer.

On November 12, I opened [zigbee-herdsman PR #1954](https://github.com/Koenkk/zigbee-herdsman/pull/1954) to let the converter request that acknowledgement independently and set a deadline for transmitting commands in the adapter queue. Eight minutes later, I opened [PR #13801 for the IFR 7001](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801). The [first TypeScript revision](https://github.com/Koenkk/zigbee-herdsman-converters/commit/508ecc3664fc37baa7b2e3a4d14711a401c04e62) depended on that patch.

To test whether we needed the dependency, I changed only the transport in the external JavaScript prototype. I used the public `endpoint.command()` API in herdsman `11.2.0` with the stock driver.

| Test condition | Physical operations confirmed on the IFR 7001 |
| --- | --- |
| Start of the test | Lock and unlock |
| More than two minutes without touching the keypad, timed from automatic relocking | Unlock and lock |
| After restarting Zigbee2MQTT | Unlock and lock |

For all six operations I verified the physical movement, a successful DP49 response, and the matching DP57 state. I [removed the dependency](https://github.com/Koenkk/zigbee-herdsman-converters/commit/94d0536e684f04174ace6135dd314dc449b13703). The public API was enough for the lock and coordinator I tested.

The public API still had one limitation. Once a packet entered the adapter queue, the converter could no longer cancel it. If the caller timed out, delivery remained uncertain.

## Pairing and restarting with the TypeScript converter

That evening I tested whether the TypeScript converter could establish a session without relying on the prototype's files. It stored the session in the metadata for each lock. The session moves through `base`, `session`, and `ready` as the converter exchanges the base key and negotiates the session key. Before each transmission, `device.save()` persists the counters so the sequence survives a restart.

The base key exchange timed out while the old pairing was still registered. After a fresh network join, a device interview, and an explicit **Configure** request in Zigbee2MQTT, DP48 returned success without importing the prototype's session files. I unlocked and locked the door before and after restarting Zigbee2MQTT. The usage counter went from two to four, and a subsequent Configure request preserved the working session.

I closed the herdsman PR later that night. On November 13 I paired the lock again after a full reset of the lock and its Zigbee2MQTT configuration.

## PIN and fingerprint enrollment on the IFR 7001

That same day, [Koen simplified the converter and asked me to test it again](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13801#issuecomment-6855313564). I verified session negotiation and motor control on the IFR, then [restored credential enrollment and deletion](https://github.com/Koenkk/zigbee-herdsman-converters/commit/8fa83bd9a259d039747562a87529a2e745f5e5bf) within the structure he proposed.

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

On November 15, [the IFR 7001 converter](https://github.com/Koenkk/zigbee-herdsman-converters/blob/0b239eb93654e717f22ac65dbc256f564a6d1837/src/devices/intelbras.ts) shipped in zigbee-herdsman-converters `26.132.0`. In that version, the method that sends a command can return before the confirmations I tracked in the six motor tests arrive. The converter waits for the motor report to publish a state change. The release stores the session in `device.meta.intelbrasLock` in the herdsman database. That file, `database.db`, contains the session keys.

## The Stark Zigbee and IFR 3000+

In December, [ovosimpatico added the NEO by Avant Stark Zigbee](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13990). The Stark sends a pulse on DP8 when it unlocks and then relocks silently. The converter estimates when it has relocked using `auto_relock_time`, which defaults to eight seconds. Setting it to zero disables that estimate. An explicit lock command also updates the published state for this profile.

In release `26.141.0`, [giulianosrebuli added the Intelbras IFR 3000+](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14078). This model has a keypad and no fingerprint reader. It reports motor state on the same DP57 as the IFR 7001.

On December 21, I removed the external converter and observer extension from my installation. After restarting the IFR 7001, I verified the converter bundled with Zigbee2MQTT `2.14.4`. The logs showed `access_remote` followed by `UNLOCK` and, seven seconds later, another `access_remote` followed by `LOCK`.

## What changed on the Moes locks

Two days later, in the [Moes discussion](https://github.com/Koenkk/zigbee2mqtt/issues/33589), [an owner reported testing the X1-Pro with the IFR 7001 profile](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-7993512685). An NFC card physically unlocked the handle, but Zigbee2MQTT published neither an access event nor a state change.

On December 28, [erwan56450 posted logs from a ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8167837535). The adapted Intelbras converter recorded a full cycle on DP47. The handle reported `00` when it unlocked. Five seconds later it relocked and reported `01`.

On the IFR 7001, `01` on DP57 means the motor **unlocked** the door. On the Moes, `01` on DP47 means the handle **locked**. Both speak the same encrypted protocol and report `TY0A01` as their model. The converter needed the other half of the fingerprint, `manufacturerName`, to choose how to interpret state.

On January 1, 2027, I opened [draft PR #14349](https://github.com/Koenkk/zigbee-herdsman-converters/pull/14349) and moved session handling and datapoint parsing into [`encryptedLock.ts`](https://github.com/Koenkk/zigbee-herdsman-converters/blob/8e5f045761d6f439fdbb51284563a5f973cfd08b/src/lib/tuya/encryptedLock.ts). The module looks for a session in `device.meta.tuyaEncryptedLock` and falls back to the previous `device.meta.intelbrasLock` field. I verified that my IFR 7001 kept its existing pairing on Zigbee2MQTT `2.14.4`.

In [bodi1000000-cmyk’s follow-up tests on the X1-Pro](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8275162402), DP57 appeared just once, during a PIN unlock. In the fingerprint test, DP47 changed from `00` to `01` in about four seconds. The Moes profile follows the cycle observed on DP47 and ignores DP57 and DP8 for state changes.

[erwan56450 tested the ZDL-SNM10-BK-MS](https://github.com/Koenkk/zigbee2mqtt/issues/33589#issuecomment-8281807895) with the external converter and saw a discrepancy that matters for Home Assistant. On one occasion the handle had physically relocked while Zigbee2MQTT still showed `UNLOCK`. Opening and closing the door alone also produced no reports in those tests.

![Two Moes datapoints in hex. DP47, type 4, carries a single byte 00 for UNLOCK. DP10, type 2, carries four bytes ending in 2C for 44% battery.](./datapoints.svg)

The diagram reconstructs two datapoints from the values reported for handle state and battery level. Decimal IDs 47 and 10 appear in hex as `2F` and `0A`. The length matters as much as the ID. The Moes profile accepts a one-byte enum for DP47 and a four-byte unsigned integer for DP10. It discards battery readings over 100.

## Five TY0A01 models and three ways to report state

The table lists the first `zigbee-herdsman-converters` release for each supported lock and the two profiles still under test in PR #14349.

| Model | `manufacturerName` | Source of `state` | Support |
| --- | --- | --- | --- |
| Intelbras IFR 7001 | `_TYST12_snr3p274` | DP57 motor report | `26.132.0` |
| NEO by Avant Stark Zigbee | `_TYST12_srptwvak` | DP8 pulse and timer | `26.140.0` |
| Intelbras IFR 3000+ | `_TYST12_xjxt08px` | DP57 motor report | `26.141.0` |
| Moes ZDL-SNM10-BK-MS | `_TYST12_yr4g31kf` | DP47 enum | Draft PR #14349 |
| Moes X1-Pro | `_TYST12_bfejtdig` | DP47 enum | Draft PR #14349 |

## Testing the shared converter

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
