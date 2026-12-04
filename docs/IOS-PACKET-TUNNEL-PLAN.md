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
- App Group: `group.org.doomedwkk.clashpartymobile` (proposed; confirm availability before configuring signing).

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

The target distribution path for the user's iPhone 12 on iOS 16.6 is **TrollStore-installed unsigned/fakesigned IPA**, not App Store distribution and not a paid Apple Developer signing workflow.

TrollStore documents that it preserves arbitrary entitlements embedded in app binaries when installing an IPA. Third-party iOS VPN projects also publish unsigned IPAs containing a Packet Tunnel extension with `packet-tunnel-provider` and App Group entitlements and document direct TrollStore installation on iOS 16.0–16.6.1. This makes a no-paid-developer-account route technically plausible and it must be tested on the target device.

Required packaging:
- Include the containing app and `PlugIns/*.appex` Packet Tunnel extension in the IPA.
- Embed `com.apple.developer.networking.networkextension = [packet-tunnel-provider]` in the appropriate app/extension binaries.
- Embed the matching App Group entitlement in both app and extension.
- Fakesign all executable binaries with the intended entitlements before packaging; do not strip the extension or its entitlement metadata.
- Verify the final IPA archive contents, entitlements, bundle IDs, extension point, and minimum OS in CI.
- Install with TrollStore on iOS 16.6 and test VPN profile creation, system consent, tunnel start, packet routing, stop, and restart.

A normal free Apple ID provisioning profile does not grant the Network Extension entitlement. That limitation does **not** establish that TrollStore cannot install and run a correctly packaged extension. Do not require a paid developer account for the user's target workflow unless on-device testing demonstrates a specific entitlement or OS restriction that cannot be worked around.

An unsigned UI-only IPA with no `.appex` is not a working VPN build and must not be presented as one.
 
## Build-toolchain gate

The upstream source build guide currently requires a full Xcode installation and Go 1.26.11 with pinned gomobile/gobind v0.1.13. The prebuilt XCFramework release can be evaluated to avoid building the kernel from source, but compatibility with this repository's current macOS CI runner and generated Tauri Xcode project must be tested before adopting it.

## Acceptance criteria

- [ ] XCFramework archive checksum and slices verified in CI.
- [ ] Tauri-generated Xcode project gains a reproducible Packet Tunnel extension target.
- [ ] App and extension link the same pinned core without duplicate static copies.
- [ ] App Group configuration staging and provider IPC work.
- [ ] Signed build contains the required authorized entitlements.
- [ ] Real iPhone 12 / iOS 16.6 test confirms traffic routing and lifecycle behavior.



## Upstream project structure verified (2026-12-03)

The matching [ProjectClash/Clash-Client XcodeGen project specification](https://github.com/ProjectClash/Clash-Client/blob/main/apple/ClashClient/project.yml) confirms the intended packaging pattern:

- Containing iOS app target: application target with the shared core framework and Packet Tunnel extension embedded.
- Core wrapper target: a dynamic `Clash.framework` that force-loads the pinned static `Clash.xcframework` slice and links `-lresolv`.
- Packet Tunnel target: `app-extension`, extension point `com.apple.networkextension.packet-tunnel`, principal class `PacketTunnelProvider`.
- Both app and extension carry the same App Group and `com.apple.developer.networking.networkextension = packet-tunnel-provider` entitlement.
- The upstream app and extension both compile the adapter source directory from [ProjectClash/Clash-Adapter](https://github.com/ProjectClash/Clash-Adapter), including the packet-flow bridge and provider lifecycle helpers. These helper types are internal to the Swift module, so simply adding the Swift Package as a dependency may not expose them to our own provider; add the source files to the relevant XcodeGen targets or implement a public wrapper.
- The upstream client sets iOS deployment target 15.0 and uses XcodeGen.

The current upstream client build guide lists macOS with Xcode 27.0+, XcodeGen, Go 1.26.x, Python 3/PyYAML, and pinned gomobile/gobind v0.1.13. Our current Tauri iOS CI build proves only that the generated Tauri app compiles; it does not yet generate this additional XcodeGen extension/framework target.

## Tauri integration route

The next engineering spike should add a reproducible post-`tauri ios init` generation step rather than hand-editing a transient Xcode project:

1. Fetch the pinned SDK and verify its archive checksum.
2. Generate a small XcodeGen spec for the shared core framework and Packet Tunnel extension, or patch the generated Tauri Xcode project deterministically.
3. Add the shared core framework to both app and extension, and embed only one shared dynamic wrapper.
4. Add the Packet Tunnel extension to the containing app's Embed App Extensions phase.
5. Add matching app-group and Network Extension entitlement files and Info.plist extension-point metadata.
6. Add the Swift adapter source files to the extension target.
7. Add a Tauri plugin command bridge that uses `NETunnelProviderManager` and `NETunnelProviderSession` to install/update the VPN configuration, start/stop, query status and send provider messages.
8. Keep profile and runtime state in the shared App Group container; do not rely on the app process's private sandbox for extension data.

The first extension prototype should only validate install/configure/start/stop and a minimal test route. Full UI/controller parity comes after a signed-device packet-flow test.


## CI toolchain compatibility note

The currently downloaded Tauri unsigned IPA reports Xcode 16.4 / iOS SDK 18.5 in its `Info.plist`, with `MinimumOSVersion=15.0`. This confirms the existing app preview's deployment floor includes iOS 16.6.

The current upstream Clash-Client build guide asks for Xcode 27.0 or later. Therefore, do not assume the upstream Swift extension sources compile unchanged in the existing Xcode 16.4 CI environment. Before adding the extension target, either:
- move the iOS CI runner to an Xcode 27-compatible image and confirm the Tauri iOS toolchain still works there; or
- isolate the minimal provider/adapter sources and test them against Xcode 16.4, recording any required source/API compatibility changes.

The prebuilt Go XCFramework may be linkable independently of the Swift toolchain version, but this must be verified in an actual Xcode link/build. The current IPA contains no `.appex` Packet Tunnel extension.


## Current implementation checkpoint (2026-12-04)

- The pinned ProjectClash Adapter sources are now vendored under `plugins/tauri-plugin-clash-core/ios/PacketTunnelSupport`, including the upstream GPL-3.0 license.
- The isolated Swift package builds the upstream packet-flow bridge and provider lifecycle helpers without adding them to the containing Tauri app target.
- `scripts/verify-ios-packet-tunnel-deps.sh` checks the Swift package, downloads the pinned `Clash.xcframework`, verifies its SHA-256, and checks device/simulator slices and public headers.
- `.github/workflows/ios-packet-tunnel-prerequisites.yml` runs that dependency check on relevant iOS changes.
- These steps stage and validate the key dependencies; they do **not** yet add an Xcode Packet Tunnel extension target, link the core into it, or make the iOS VPN operational.
- The next implementation step is the generated-Xcode-project integration: add the containing app's App Group entitlement, create and embed the `PacketTunnel.appex` target, link the shared core wrapper, and implement the provider plus `NETunnelProviderManager` control path.

