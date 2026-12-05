# Mobile core integration decision

This document records the implementation choice and the evidence required before calling the mobile app a working VPN client.

## Current shell build evidence

- Android debug APK (Tauri shell): https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000640327
- iOS Simulator debug build (Tauri shell): https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000645196

These validate the Tauri shell build only. They do not include a proxy core, Android VpnService, iOS Packet Tunnel extension, or device signing.

## iOS core and packet-flow references

Use the dependency pins from the current ProjectClash Apple client lock file as the reproducible starting point:

| Component | Repository | Pinned revision |
|---|---|---|
| Clash kernel / Apple binding | https://github.com/ProjectClash/Clash | `a5cb38dab6123ff1dded608b0d7fdceca9027421` |
| Apple packet-flow adapter | https://github.com/ProjectClash/Clash-Adapter | `821b6e40f13b423f6e5d3017611851ef6955ca94` |
| gomobile / gobind | https://github.com/sagernet/gomobile | `v0.1.13` |

Reference lock file: https://github.com/ProjectClash/Clash-Client/blob/main/Dependencies.lock.json

The kernel repository documents an Apple SDK build that produces a static `Clash.xcframework` with iOS device arm64 and iOS Simulator arm64/x86_64 slices. The adapter provides packet-flow and provider-lifecycle components, not a complete app or a ready-to-use Packet Tunnel extension. The generated framework's headers must be used as the API contract for the exact pinned revision.

### iOS spike acceptance criteria

1. Build the pinned Apple framework on a macOS runner using the upstream documented toolchain.
2. Add a dedicated Packet Tunnel extension target to this app (not just a Tauri Swift plugin).
3. Implement provider start/stop, packetFlow handoff, configuration exchange, and extension-safe logging.
4. Configure App Group, app/extension bundle IDs, Network Extension entitlement, and matching provisioning profiles.
5. Produce a signed device build and verify real traffic on a provisioned iPhone.

Apple requires the Network Extension entitlement for `NEPacketTunnelProvider`. Sideloading an unsigned IPA does not grant this entitlement.

## Android core and VPN adapter

The ProjectClash kernel source includes an Android ARM64 build target, but that output is only a core binary. It is not an Android VPN app and does not create the OS-managed TUN interface by itself.

The pinned Android ARM64 core build has now succeeded on commit `af70a10b0d6d1e025dc3fa6c8a2a8b15da5800b2`. The workflow uploaded artifact `projectclash-core-android-arm64-a5cb38d` (about 23.1 MB): https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47003111697

A useful integration seam exists in the pinned Go binding: `PlatformInterface.OpenTun(options TunOptions) (int32, error)` supplies a file descriptor to the core. The core's `BoxService.Start` asks the platform implementation for this descriptor before attaching its TUN listener. This is a promising fit for returning the descriptor created by Android's `VpnService.Builder.establish()`, but it still requires a native implementation, correct descriptor ownership, outbound-socket protection to avoid VPN loops, and real device tests. Do not assume that merely returning a file descriptor is sufficient.

An initial pinned-core build workflow is defined at [core-android-build.yml](../.github/workflows/core-android-build.yml). It builds the upstream `android-arm64` target and uploads the core binary as a separate CI artifact.

The pinned `bind/clash` Go API now builds successfully into an Android ARM64 AAR with gomobile/gobind v0.1.13. Successful build: https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47005743652 (artifact `projectclash-gomobile-android-aar-arm64-a5cb38d`, containing `classes.jar` and `jni/arm64-v8a/libgojni.so`). I downloaded and inspected the AAR: the generated package is `app.clashparty.core.clash`, and Kotlin can implement the exported `PlatformInterface` and `TunOptions` contracts. See [ANDROID-BINDING-API.md](ANDROID-BINDING-API.md) for verified signatures and constraints. In particular, the upstream runtime profile list currently contains only Apple profiles, so Android runtime compatibility still needs an explicit resolution. The AAR is not yet wired into the app and does not create a VPN tunnel.

### Android spike acceptance criteria

1. Pin and build the selected kernel source for Android arm64; verify its exported control API and runtime dependencies.
2. Produce and inspect an Android AAR for the supported Go binding API, or document why a dedicated Android binding layer is needed.
3. Implement a Kotlin `VpnService` with user consent, foreground notification, TUN descriptor ownership, IPv4/IPv6 routes, DNS, MTU, and lifecycle recovery.
4. Connect the core's supported TUN/packet handoff to the service without routing packets through a fake or loopback-only path.
5. Expose start/stop/state/errors/traffic to the React UI through a Tauri mobile plugin.
6. Install on a physical ARM64 Android device and verify traffic routing, DNS, stop/restart, and network changes.

## Tauri boundary

Tauri 2 supports mobile plugins implemented in Kotlin and Swift. Use a plugin for UI-to-native commands and events, but keep the OS VPN lifecycle in the platform-native components:

- Android: Kotlin `VpnService` and a native core adapter.
- iOS: a dedicated Swift Packet Tunnel extension plus a containing-app control bridge.

A Tauri plugin alone is not a substitute for either OS VPN service.

## Licensing and provenance

The selected ProjectClash kernel, adapter, and client references are GPL-3.0. Before distributing binaries containing these components, preserve notices and complete a GPL compliance review, including the corresponding-source obligations. Keep exact revisions and build provenance in the repository. Never commit subscription URLs, credentials, signing keys, certificates, or provisioning profiles.

## Current decision

- Keep the existing Tauri + React shell for the first vertical slice because both Android and iOS simulator shell builds now pass.
- Do not claim core integration until the pinned framework/binary builds and the native VPN packet handoff are tested.
- Implement Android VpnService and iOS Packet Tunnel as separate native milestones; do not force one generic TUN implementation across both operating systems.

### Android runtime-profile source audit

A source-level audit of the pinned kernel revision confirms a real binding-layer incompatibility, even though the Go core itself has Android build-tag implementations:

- The Android build includes native Android networking/interface code and an Android-specific sing-tun server implementation.
- The gomobile binding's `bind/clash/runtime_profile.go` still recognizes only Apple runtime profiles; unknown non-empty values are rejected and an empty value selects the legacy iOS profile.
- The profile policy is used by configuration normalization, DNS behavior, process metadata, interface monitoring, memory/resource behavior, and control-socket decisions. Therefore, selecting `iosPacketTunnel` for Android is not an acceptable shortcut.
- `PlatformInterface.UnderNetworkExtension()` models Apple's Network Extension environment, not Android's `VpnService`.

The audit and required patch/test gates are recorded in [ANDROID-BINDING-API.md](ANDROID-BINDING-API.md). The next kernel step is an explicit Android profile in a pinned fork (with tests for Android-vs-Apple policy behavior), then rebuilding the AAR from that fork. Only after that should the Kotlin `VpnService` adapter be wired to `BoxService`.


## Android binding decision update (2026-12-03)

The Android implementation no longer targets the Apple-oriented ProjectClash gomobile binding described in the historical spike above. The selected Android bridge is the independently maintained [libmihomo-android v0.3.14](ANDROID-MIHOMO-JNI-INTEGRATION.md), which exposes a dedicated JNI facade, Android TUN handoff, socket protection callback, and action/event API. CI verification is defined in [android-mihomo-bridge-check.yml](../.github/workflows/android-mihomo-bridge-check.yml). The old ProjectClash AAR remains an inspected build artifact only; it must not be passed an Apple runtime profile on Android.


## iOS framework candidate update (2026-12-03)

The earlier candidate pins in this document are historical and superseded for the next iOS spike by the current public Apple-client lock:

| Component | Current reference |
|---|---|
| Kernel | [ProjectClash/Clash](https://github.com/ProjectClash/Clash), revision `c00c820731bd5b39a1db77e064e0398fd0ff15fe` |
| Apple adapter | [ProjectClash/Clash-Adapter](https://github.com/ProjectClash/Clash-Adapter), revision `9ba5c2724b68c753d57496c1036f4dfb1587e482` |
| Release SDK | [v1.19.34-clash.3](https://github.com/ProjectClash/Clash/releases/tag/v1.19.34-clash.3) |
| SDK archive SHA-256 | `0d0b5425da5fc2a079c79f0ceef83e40a52062d12acee444b9f7a2c009df00e7` |
| gomobile / gobind | `v0.1.13` |

The published `Clash.xcframework` is static and contains the iOS device and simulator slices. The upstream documentation says to link it with `-lresolv` and use Do Not Embed when linking the static framework directly. The upstream Client uses a separate shared framework wrapper so the app and Packet Tunnel extension do not each package a separate copy of the core.

The exact next implementation sequence is recorded in [IOS-PACKET-TUNNEL-PLAN.md](IOS-PACKET-TUNNEL-PLAN.md). The core framework is now identified; the dedicated extension target, packet-flow bridge, App Group, IPC, signing, and real-device tests remain open.
