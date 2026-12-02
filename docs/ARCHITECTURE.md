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
