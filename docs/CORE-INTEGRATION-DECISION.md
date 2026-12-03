# Core integration decision record

Status: **candidate dependencies pinned for a technical spike; not yet integrated**.

## Confirmed CI baseline

The repository has successful GitHub Actions builds for the current mobile shell:

- Android debug APK run: https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000640327
- iOS simulator build run: https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47000645196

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

A useful integration seam exists in the pinned Go binding: `PlatformInterface.OpenTun(options TunOptions) (int32, error)` supplies a file descriptor to the core. The core's `BoxService.Start` asks the platform implementation for this descriptor before attaching its TUN listener. This is a promising fit for returning the descriptor created by Android's `VpnService.Builder.establish()`, but it still requires a native implementation, correct descriptor ownership, outbound-socket protection to avoid VPN loops, and real device tests. Do not assume that merely returning a file descriptor is sufficient.

An initial pinned-core build workflow is now defined at [core-android-build.yml](../.github/workflows/core-android-build.yml). It builds the upstream `android-arm64` target and uploads the core binary as a separate CI artifact. A successful core build still does not implement `VpnService` or establish TUN packet handoff.

### Android spike acceptance criteria

1. Pin and build the selected kernel source for Android arm64; verify its exported control API and runtime dependencies.
2. Implement a Kotlin `VpnService` with user consent, foreground notification, TUN descriptor ownership, IPv4/IPv6 routes, DNS, MTU, and lifecycle recovery.
3. Connect the core's supported TUN/packet handoff to the service without routing packets through a fake or loopback-only path.
4. Expose start/stop/state/errors/traffic to the React UI through a Tauri mobile plugin.
5. Install on a physical ARM64 Android device and verify traffic routing, DNS, stop/restart, and network changes.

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
