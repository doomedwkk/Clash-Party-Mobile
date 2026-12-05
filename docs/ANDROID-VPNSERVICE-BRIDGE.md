# Android VpnService bridge implementation contract

## Status

Design contract only. No Android VPN service is registered or running in the current app yet. This document prevents a future Kotlin bridge from claiming tunnel support before the core/profile and descriptor lifecycle are correct.

## Runtime prerequisites

1. Use a ProjectClash fork/revision that explicitly supports `RuntimeProfile = androidVpnService`. The pinned upstream revision in the current AAR does not.
2. Rebuild the gomobile AAR from that exact fork commit and record its SHA-256 in the build artifact.
3. Include the AAR as an Android Gradle dependency in a maintained Tauri plugin module, not under `src-tauri/gen/` (that directory is generated and ignored).
4. Confirm that the Android app's minimum SDK and manifest satisfy the chosen `VpnService` foreground-service requirements.

## Ownership and lifecycle

The Kotlin layer must be the single owner of the Android `VpnService` lifecycle:

1. Request user consent through `VpnService.prepare(context)`; do not call `establish()` before consent.
2. Start the service using the platform-approved foreground-service flow and publish a persistent notification while the VPN is active.
3. Build the TUN interface from the core-provided `TunOptions`:
   - add every IPv4 and IPv6 interface address;
   - add include routes and apply exclude routes using API-supported builder methods;
   - apply the requested MTU and DNS server;
   - explicitly handle IPv6-disabled / IPv6-enabled modes;
   - check every nullable return from `Builder.establish()`.
4. Return the established descriptor from `PlatformInterface.openTun(TunOptions)` only after the Builder has successfully established the TUN.
5. Before core outbound sockets connect, invoke `VpnService.protect(fd)` on each socket descriptor. A failed protect operation must fail closed and be logged; otherwise the core may route its own upstream traffic back into its TUN.
6. Document and test descriptor ownership against the pinned Go implementation. Never close a descriptor in both Kotlin and Go, and never retain a descriptor after the service has torn down the TUN.
7. On stop, close the core `BoxService` first, then release the TUN/service resources in a deterministic order. Handle Android revocation and process recreation.

## Gomobile API contract already verified

The generated Java package is `app.clashparty.core.clash`. The Kotlin implementation must implement:

- `PlatformInterface.openTun(TunOptions): Int`
- `PlatformInterface.writeLog(String)`
- `PlatformInterface.usePlatformAutoDetectInterfaceControl(): Boolean`
- `PlatformInterface.autoDetectInterfaceControl(Int)`
- `PlatformInterface.startDefaultInterfaceMonitor(InterfaceUpdateListener)`
- `PlatformInterface.closeDefaultInterfaceMonitor(InterfaceUpdateListener)`
- `PlatformInterface.getInterfaces(): NetworkInterfaceIterator`
- `PlatformInterface.underNetworkExtension(): Boolean`

For Android, `underNetworkExtension()` must return `false`. Android `VpnService` is not Apple's Network Extension. The core must expose a separate Android runtime profile; do not toggle this method to `true` to force Apple tunnel policy.

## Interface monitoring

- Track the active physical network using Android `ConnectivityManager` callbacks.
- Do not report the VPN's own TUN as the physical default network.
- Notify the core listener when the underlying network changes, including loss and restoration.
- Register and unregister callbacks with the service lifecycle; avoid leaking callbacks across service restarts.
- Return actual network-interface metadata from `getInterfaces()`; do not fabricate interface indexes or names.

## Required tests before enabling the Connect button

### Build-time tests

- Android Gradle compiles the plugin against the exact AAR.
- The manifest contains a VPN service protected by `android.permission.BIND_VPN_SERVICE` and the `android.net.VpnService` intent action.
- The service notification and foreground-service startup path compile for the app's target SDK.
- The APK packages the required native `arm64-v8a` library.

### Device acceptance tests (physical ARM64 Android device)

1. Consent denied: no TUN is created and the UI reports a permission error.
2. Consent granted: `Builder.establish()` returns a valid descriptor and core startup succeeds with the Android runtime profile.
3. Protected upstream sockets can reach a known endpoint without routing loops.
4. IPv4 traffic follows the selected proxy; DNS queries use the configured DNS behavior.
5. IPv6 behavior matches the selected configuration and does not silently leak.
6. Network handover (Wi-Fi to cellular and back) keeps the service stable or reports a recoverable error.
7. Stop, revoke, and restart release descriptors and callbacks without stale service state.
8. Traffic, proxy, connection, and log snapshots reflect the live core rather than placeholder UI data.

Until these tests pass, the app must keep VPN controls visibly marked as unavailable / integration-in-progress.
