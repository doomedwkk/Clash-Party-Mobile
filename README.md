# Clash Party Mobile

An independent mobile-port project exploring a feature-rich Android and iOS client inspired by the desktop [Clash Party](https://github.com/mihomo-party-org/clash-party) experience.

> **Status: mobile shell builds; VPN integration pending.** The repository contains a Tauri 2 + React/Vite app shell and a responsive navigation/dashboard UI. GitHub Actions has successfully produced an Android debug APK and an iOS Simulator build. The Android artifact is not yet a functional VPN client; the iOS artifact is not a device IPA. The Android ARM64 Mihomo core binary and gomobile AAR now build reproducibly in CI, and the generated Java API has been inspected. The AAR is not yet integrated into the app: the pinned binding revision lacks an Android runtime profile, so native VPN services, iOS signing, and physical-device validation remain outstanding.

## Goals
- Bring the desktop app's information architecture and visual language to phone-sized screens.
- Support Mihomo profiles/subscriptions, proxies and proxy groups, rule/global/direct modes, configuration editing, DNS settings, traffic and connection diagnostics.
- Use Android VpnService and Apple's Network Extension APIs for actual device traffic routing.
- Build reproducible Android APKs and iOS IPAs with GitHub Actions where signing and platform entitlements permit.

## Platform reality
- **Android:** requires an Android app, VpnService integration, and a compatible Mihomo core build.
- **iOS:** requires an app, a Packet Tunnel Network Extension, an Apple-compatible Mihomo core/framework, provisioning profiles, and the required Network Extension entitlement. A generic unsigned IPA is not sufficient to activate VPN tunneling.
- Desktop Electron/Node integrations cannot simply be repackaged as APK/IPA. UI and domain logic must be selectively ported; OS integration must be native.

## Repository map
- docs/ROADMAP.md — milestones and acceptance criteria.
- docs/ARCHITECTURE.md — proposed system boundaries and platform integration.
- docs/FEATURE-MATRIX.md — desktop-to-mobile feature scope.
- docs/TECHNICAL-VALIDATION.md — upstream/core/license/signing validation checklist.
- docs/CI-BUILDS.md — successful build artifacts, CI pipeline scope, and IPA signing requirements.
- docs/CORE-INTEGRATION-DECISION.md — pinned kernel/adapter references and native VPN integration acceptance criteria.
- docs/ANDROID-BINDING-API.md — generated Android AAR API inspection, hashes, and runtime-profile compatibility audit.
- docs/ANDROID-VPNSERVICE-BRIDGE.md — Android VpnService ownership, TUN, socket protection, lifecycle, and device-test contract.

## Development principles
1. Treat upstream projects as references/dependencies; do not copy code blindly.
2. Keep platform-specific VPN lifecycle and permissions in native layers.
3. Never commit subscription URLs, credentials, private keys, provisioning profiles, or personal configuration files.
4. Pin upstream core versions and document source revisions/licenses.
5. Do not label a build as functional until a real device test confirms tunnel start, traffic routing, stop/recovery, and profile handling.

## Upstream references
- [Mihomo Party / Clash Party](https://github.com/mihomo-party-org/clash-party)
- [Mihomo](https://github.com/MetaCubeX/mihomo)
- [Apple Network Extension](https://developer.apple.com/documentation/networkextension)
- [Android VpnService](https://developer.android.com/reference/android/net/VpnService)

## License
This repository is an independent project. Before incorporating or modifying upstream code, verify the exact license of each source component and preserve required notices and source-offer obligations. No upstream affiliation or endorsement is implied.
