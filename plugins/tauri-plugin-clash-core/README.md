# tauri-plugin-clash-core

Native runtime diagnostics bridge for the mobile client.

## Implemented
- Tauri mobile plugin registration for Android and iOS.
- Rust command `get_runtime_info`, backed by native Kotlin / Swift code.
- OS version and architecture reporting.
- Explicit flags that Mihomo is not embedded and no VPN tunnel is ready.

## Not implemented
- Android `VpnService`, TUN descriptor handoff, socket protection, or network callbacks.
- Android-compatible Mihomo runtime profile.
- iOS Network Extension Packet Tunnel target, entitlements, or signing.
- Profile start/reload/stop, routed proxy traffic, DNS, or live connection statistics.

This plugin deliberately reports the runtime as unavailable until integration and device-level traffic tests are complete.
