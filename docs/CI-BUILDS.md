# Mobile build pipelines

## Latest successful baseline (2026-12-03)

- Android debug APK: [workflow run #47000640327](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000640327) — succeeded; artifact `clash-party-mobile-android-debug`.
- iOS simulator build: [workflow run #47000645196](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000645196) — succeeded; artifact `clash-party-mobile-ios-simulator-debug`.
- GitHub Actions artifacts are retained for 14 days from the run. Open the run page and download the artifact from its Artifacts section.

## Android

Workflow: [Android debug APK](../.github/workflows/android-build.yml)

- Runner: GitHub-hosted Ubuntu.
- Output intent: debug APK for install/UI smoke testing.
- Build command: `npm run tauri -- android build --debug --apk`.
- Artifact: `clash-party-mobile-android-debug` (14-day retention).
- A successful build does not mean Mihomo is embedded or Android VPN routing works.

## iOS

Workflow: [iOS simulator build check](../.github/workflows/ios-build.yml)

- Runner: GitHub-hosted macOS.
- Target: `aarch64-sim` (Apple Silicon iOS Simulator).
- Purpose: validate that the Tauri iOS project initializes and the app compiles for the simulator.
- Artifact: simulator build output, not a device-installable IPA.
- This workflow deliberately does not claim to produce a signed device IPA.

## Core integration spike

See [CORE-INTEGRATION-DECISION.md](./CORE-INTEGRATION-DECISION.md) for pinned upstream references and the acceptance criteria for Android VpnService and the iOS Packet Tunnel extension.

## Device IPA requirements

A device IPA requires a device target and an Apple signing setup. Before enabling a release workflow, configure the Apple Development/Distribution certificate, matching provisioning profile, team ID, bundle identifiers, and required entitlements in GitHub Actions secrets. For VPN functionality, the app and Packet Tunnel extension also need the approved Network Extension capability and App Group configuration. Never store certificates, private keys, profiles, or user proxy configurations in the repository.

## Release gate

Do not call a build a functional VPN client until a physical device test verifies profile import, tunnel permission/activation, traffic routing, DNS, stop/restart, network changes, and recovery after app/service interruption.
