# iOS Packet Tunnel integration plan

Status: **framework identified; Packet Tunnel integration not yet implemented**.

## Target device and compatibility

- Target device: iPhone 12, arm64.
- User's current OS: iOS 16.6.
- Upstream Apple SDK minimum: iOS 15, so the stated deployment floor includes iOS 16.6.
- Keep the current Tauri + React interface; implement VPN lifecycle in a separate Network Extension process.

## Pinned kernel candidate

- Repository: https://github.com/ProjectClash/Clash
- Apple-client kernel pin: `c00c820731bd5b39a1db77e064e0398fd0ff15fe`
- SDK release: https://github.com/ProjectClash/Clash/releases/tag/v1.19.34-clash.3
- Artifact: `Clash.xcframework.zip` (189,376,611 bytes).
- SHA-256: `0d0b5425da5fc2a079c79f0ceef83e40a52062d12acee444b9f7a2c009df00e7`
- Adapter: https://github.com/ProjectClash/Clash-Adapter
- Adapter pin: `9ba5c2724b68c753d57496c1036f4dfb1587e482`
- License: GPL-3.0.

The framework is static. Upstream guidance says to link `libresolv`, use Do Not Embed for direct static linking, and use generated headers from the exact pinned SDK. The matching upstream Client wraps the static core in a shared framework used by both the containing app and extension to avoid duplicate copies.

## App and extension identifiers

Use a consistent identifier family derived from this repository's existing app ID:

- Containing app: `org.doomedwkk.clashpartymobile`
- Packet Tunnel extension: `org.doomedwkk.clashpartymobile.packet-tunnel`
- App Group: `group.org.doomdkk.clashpartymobile`

The App Group string above is a proposed identifier and must be corrected/confirmed before configuring signing; do not create provisioning profiles with a typo. Preferred final App Group should be `group.org.doomedwkk.clashpartymobile`.

## Required implementation

1. Add a dedicated `app-extension` target with extension point `com.apple.networkextension.packet-tunnel` and principal class `PacketTunnelProvider`.
2. Implement `NEPacketTunnelProvider.startTunnel` and `stopTunnel`; do not try to create the system VPN from the Tauri plugin process.
3. Stage profile content and runtime files in the App Group container. Do not pass secrets through command-line arguments or CI logs.
4. Connect `NEPacketTunnelFlow` to the pinned Clash core using the matching packet-flow adapter and the generated framework API. Verify descriptor ownership and packet read/write behavior.
5. Add a containing-app control path using `NETunnelProviderManager` / `NETunnelProviderSession`, including start, stop, status, and provider messages.
6. Configure App Group and Network Extension entitlements for both the app and extension targets.
7. Add extension-safe logs and a redacted status/error channel back to the React UI.
8. Verify on a signed iPhone: permission prompt, start, DNS, IPv4/IPv6 traffic, stop, restart, network changes, and permission denial.

## Signing and sideloading gate

Apple documents that `NEPacketTunnelProvider` requires the `com.apple.developer.networking.networkextension` entitlement, enabled for the App ID. The containing app and extension also need matching provisioning and App Group configuration.

An unsigned IPA can compile and contain an extension target, but it cannot acquire missing Apple-authorized entitlements by itself. TrollStore installation is not a substitute for an Apple provisioning profile that authorizes Network Extension. The existing unsigned UI preview must not be labelled a working VPN build.

## Build-toolchain gate

The upstream source build guide currently requires a full Xcode installation and Go 1.26.11 with pinned gomobile/gobind v0.1.13. The prebuilt XCFramework release can be evaluated to avoid building the kernel from source, but compatibility with this repository's current macOS CI runner and generated Tauri Xcode project must be tested before adopting it.

## Acceptance criteria

- [ ] XCFramework archive checksum and slices verified in CI.
- [ ] Tauri-generated Xcode project gains a reproducible Packet Tunnel extension target.
- [ ] App and extension link the same pinned core without duplicate static copies.
- [ ] App Group configuration staging and provider IPC work.
- [ ] Signed build contains the required authorized entitlements.
- [ ] Real iPhone 12 / iOS 16.6 test confirms traffic routing and lifecycle behavior.

