# Mobile build pipelines

## Verified device-architecture preview artifacts (2026-12-03)

The following artifacts were downloaded from GitHub Actions and inspected locally:

| Artifact | Workflow | Result | Details |
|---|---|---|---|
| [Android ARM64 debug APK](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47032030827) | Run 47032030827 | Success | APK 125,411,468 bytes; only `lib/arm64-v8a/libclash_party_mobile_lib.so`; SHA-256 `7d37b911971765a3584af62055a078e4b699bbede013f3f2dcfde82ec4d9c341` |
| [iOS device-architecture unsigned IPA](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47032130874) | Run 47032130874 | Success | IPA 16,392,090 bytes; arm64 app; minimum iOS 15.0; no code signature, provisioning profile, or Packet Tunnel extension; SHA-256 `d78480a56042b366b8148f14ce40923568f4b66827484d189c3a9356e56727b7` |

Artifact IDs: Android `15684233358`; iOS `15684491717`. Both GitHub artifacts expire 2026-12-17 UTC.

The Android APK is a debug build signed with the CI debug key and targets ARM64 only. Its installed/uncompressed size is about 125 MB; the ZIP artifact is about 34.5 MB. This is not a release-optimized package.

The iOS IPA's `Info.plist` reports bundle ID `org.doomedwkk.clashpartymobile`, version `0.1.0`, and `MinimumOSVersion=15.0`, so the deployment target includes iOS 16.6. The IPA is unsigned and has no VPN extension; successful compilation does not prove installation on a device or VPN functionality.

## Latest successful baseline (2026-12-03)

- Android debug APK: [workflow run #47000640327](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000640327) — succeeded; artifact `clash-party-mobile-android-debug`.
- iOS simulator build: [workflow run #47000645196](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000645196) — succeeded; artifact `clash-party-mobile-ios-simulator-debug`.
- GitHub Actions artifacts are retained for 14 days from the run. Open the run page and download the artifact from its Artifacts section.

## Android

Workflow: [Android debug APK](../.github/workflows/android-build.yml)

- Runner: GitHub-hosted Ubuntu.
- Output intent: debug APK for install/UI smoke testing.
- Build command (ARM64 preview): `npm run tauri -- android build --debug --apk --target aarch64`.
- Only the `aarch64-linux-android` Rust target is installed for this job; CI checks that the APK does not contain 32-bit or x86 native libraries.
- Artifact: `clash-party-mobile-android-debug` (14-day retention).
- The earlier universal debug APK was 457,964,837 bytes and contained four ABI copies of the Tauri native library. The ARM64-only build is intended to avoid packaging unused ABIs; its final size must be confirmed from the new artifact.
- A successful build does not mean Mihomo is embedded or Android VPN routing works.

## iOS

Workflow: [iOS simulator build check](../.github/workflows/ios-build.yml)

- Runner: GitHub-hosted macOS.
- Target: `aarch64-sim` (Apple Silicon iOS Simulator).
- Purpose: validate that the Tauri iOS project initializes and the app compiles for the simulator.
- Artifact: simulator build output, not a device-installable IPA.
- This workflow deliberately does not claim to produce a signed device IPA.

## iOS device UI preview (unsigned)

Workflow: [iOS device unsigned IPA preview](../.github/workflows/ios-device-unsigned.yml)

- Runner: GitHub-hosted macOS.
- Target: `aarch64` (physical iOS device, not simulator).
- Build command: `npm run tauri -- ios build --debug --target aarch64 --no-sign --ci`.
- Intended artifact: `clash-party-mobile-ios-device-unsigned-ui-preview`.
- This is an unsigned UI-only preview intended for inspection/testing through a compatible sideloading workflow. It is not an App Store IPA and does not contain a Packet Tunnel extension; it cannot establish a VPN.
- The first CI run must confirm that the current Tauri CLI/Xcode toolchain exports the IPA successfully. Do not distribute it as a production build.

## Core integration spike

See [CORE-INTEGRATION-DECISION.md](./CORE-INTEGRATION-DECISION.md) for pinned upstream references and the acceptance criteria for Android VpnService and the iOS Packet Tunnel extension.

## Device IPA requirements

A device IPA requires a device target and an Apple signing setup. Before enabling a release workflow, configure the Apple Development/Distribution certificate, matching provisioning profile, team ID, bundle identifiers, and required entitlements in GitHub Actions secrets. For VPN functionality, the app and Packet Tunnel extension also need the approved Network Extension capability and App Group configuration. Never store certificates, private keys, profiles, or user proxy configurations in the repository.

## Release gate

Do not call a build a functional VPN client until a physical device test verifies profile import, tunnel permission/activation, traffic routing, DNS, stop/restart, network changes, and recovery after app/service interruption.
