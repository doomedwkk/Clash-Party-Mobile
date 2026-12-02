# Proposed architecture

This proposal is pending M0 technical validation. Do not lock a UI framework or core binding until both platforms have been proven.

## Layers
1. **Presentation:** mobile-first UI reflecting the desktop app's navigation, visual language, and feature grouping.
2. **Shared domain:** profile metadata, proxy/group models, mode state, validation results, and platform-neutral use cases.
3. **Core adapter:** versioned Mihomo lifecycle, configuration delivery, controller API access, logs, and traffic metrics.
4. **Platform VPN adapter:**
   - Android: Kotlin service based on VpnService, foreground-service lifecycle, notification, routing, and DNS configuration.
   - iOS: Swift Packet Tunnel Network Extension, app/extension shared container, provider configuration, and lifecycle.
5. **Secure persistence:** OS-protected storage for credentials and profile secrets; redact sensitive values from logs.

## Critical constraints
- Electron main-process APIs, Node native modules, desktop system proxy management, and desktop filesystem assumptions are not mobile-compatible.
- Android VPN approval and foreground-service rules must be handled explicitly.
- iOS tunnel execution occurs in a Network Extension process with memory, lifecycle, entitlement, and API restrictions.
- A core's availability for Apple platforms does not by itself prove it can be shipped, signed, launched, or used by a Packet Tunnel extension.
- Subscription URLs and YAML may contain credentials. Never put them in analytics, crash reports, CI logs, screenshots, or repository fixtures.

## Initial direction
Keep VPN integration native. Reuse upstream UI concepts and platform-neutral domain logic where licensing and dependency boundaries allow. Evaluate React Native or another UI host only after inventorying the desktop renderer and Electron-specific imports.

## Open decisions
- Exact desktop tag/commit used as behavioral reference.
- Mihomo core source and pinned revision per platform.
- Shared UI framework and navigation strategy.
- iOS minimum deployment target and signing/distribution model.
- Android minimum SDK and supported ABIs.
- Whether Smart Core, WebDAV, and arbitrary config editing are safe and practical on mobile.

## Kernel integration research (December 2026)

The following public upstream projects provide a concrete starting point; they are candidates, not yet integrated dependencies:

- [ProjectClash/Clash](https://github.com/ProjectClash/Clash) describes itself as a mihomo-derived kernel with Go bindings and an Apple SDK build that produces Clash.xcframework. Its Makefile also contains an Android ARM64 build target. The current source declares upstream engine version v1.19.34.
- [ProjectClash/Clash-Adapter](https://github.com/ProjectClash/Clash-Adapter) contains Swift packet-flow bridge and provider-lifecycle components. Its own README explicitly says these components are not a proxy engine, application UI, or complete Packet Tunnel provider.
- [ProjectClash/Clash-Client](https://github.com/ProjectClash/Clash-Client) is a native Apple app/extension reference. Its Dependencies.lock.json pins exact kernel and adapter commits. It documents iOS 15+ deployment, Xcode-based signing, Network Extension and App Groups setup.

### Proposed integration direction

- **Android:** evaluate the Android ARM64 target from ProjectClash/Clash as a core binary, then build a Kotlin VpnService adapter around the supported packet/TUN handoff. The Makefile target alone is not proof of a working Android VPN integration.
- **iOS:** use the pinned Apple XCFramework and study the matching Adapter/Client revisions for Packet Tunnel lifecycle, packet flow, shared storage, and signing. The adapter must be treated as a component, not a drop-in complete VPN app.
- **UI:** keep the mobile interface independent of Electron. A shared React Native UI with Kotlin/Swift native VPN modules is a candidate because the desktop renderer is React/TypeScript, but DOM components and Electron IPC cannot be reused directly. Confirm with a small vertical spike before committing the entire app to this stack.

### License gate

The desktop Clash Party source is GPL-3.0. The ProjectClash kernel, adapter, and client repositories also declare GPL-3.0. Any code copied, modified, statically linked, or distributed from these projects requires a distribution/compliance review and appropriate notices and corresponding source availability. Do not silently mix incompatible licensing assumptions or strip attribution.
