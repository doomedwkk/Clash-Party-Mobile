# Android ProjectClash platform adapter contract

Status: **API contract inspected; an isolated Kotlin adapter draft is now in the repository and is being compile-validated. Runtime migration remains pending**.

This document records the exact responsibilities of the Android adapter against the pinned gomobile AAR generated from ProjectClash/Clash revision `a5cb38dab6123ff1dded608b0d7fdceca9027421`. It is a design/validation record, not a claim that the adapter is already implemented.

## Binding contract

The generated package is `app.clashparty.core.clash`. The principal lifecycle is:

1. Populate `SetupOptions` with app-owned base, working and temporary directories, then call `Clash.setup(options)` once for the process.
2. Create one `BoxService` with `Clash.newService(platformInterface)`.
3. Start the selected YAML content with `BoxService.start(config)`; use `reload(config)` for reload and `close()` for teardown.
4. Read runtime state and telemetry from the new API surface (`status()`, `Clash.trafficJSON()`, `Clash.proxiesJSON()`, `Clash.connectionsJSON()`, `Clash.recentLogsJSON()`, etc.). The previous `Clash.quickSetup/startTUN/invokeAction` façade is a different API and must not be mixed into this lifecycle.

The generated Java interface requires these `PlatformInterface` methods:

- `openTun(TunOptions): int`
- `autoDetectInterfaceControl(int)`
- `startDefaultInterfaceMonitor(InterfaceUpdateListener)`
- `closeDefaultInterfaceMonitor(InterfaceUpdateListener)`
- `getInterfaces(): NetworkInterfaceIterator`
- `underNetworkExtension(): boolean`
- `usePlatformAutoDetectInterfaceControl(): boolean`
- `writeLog(String)`

The generated `TunOptions` provides IPv4/IPv6 interface addresses, included and excluded routes, DNS server address, MTU, IPv6 mode, auto-route and strict-route flags. Route collections are iterators; each `RoutePrefix` exposes address, mask, prefix length and string form. `SetupOptions` exposes base/working/temp paths and runtime defaults including timezone, log limits and TUN MTU.

## Android mapping requirements

### TUN descriptor

- Build the interface with `VpnService.Builder` using the addresses, DNS and MTU supplied by `TunOptions`; do not hard-code the previous preview tunnel addresses.
- Apply IPv4 and IPv6 included routes from the route iterators.
- Apply excluded routes only on Android API levels that support `VpnService.Builder.excludeRoute`. On older supported Android versions, fail explicitly when exclusions cannot be represented; silently dropping exclusions could route traffic incorrectly.
- Call `establish()`, detach the file descriptor and define explicit ownership for both the returned descriptor and the core's duplicated descriptor. Close descriptors on every failed-start and stop path.
- Protect core-created outbound sockets through `VpnService.protect(fd)`; do not send the VPN's own outbound sockets back into its TUN.

### Network and interface callbacks

- Use `ConnectivityManager.NetworkCallback` to publish default-network changes through `InterfaceUpdateListener`, including interface name/index, metered/expensive state and IPv4/IPv6 availability.
- Unregister exactly the callback instance supplied at start when the core closes the monitor.
- Implement `getInterfaces()` from the current OS interface list. The low byte of `NetworkInterface.flags` carries Java `java.net.InterfaceAddress` flags; the core also reserves bits 8, 9 and 10 for available, default and own-tunnel markers. Mark the VPN interface as own-tunnel and do not report it as the physical default path.
- Preserve interface index, name, MTU, addresses and metered state. Avoid inventing interface type values until the pinned core's type mapping is verified.

### Lifecycle and controller

- Keep one service instance per active VPN session; serialize start/reload/close so overlapping start requests cannot create multiple cores or leak TUN descriptors.
- Resolve start only after the core's `start` call succeeds. Surface categorized startup errors and retain the existing UI distinction between starting, running and failed.
- Replace old action JSON dispatch with typed new-core methods. For every UI operation, document its new API equivalent before removing the old façade.
- Keep the existing integration as the release path until the new adapter compiles and passes physical-device checks. Do not package both gomobile runtimes together as a shortcut.

## Required tests before switching the APK

- Kotlin compilation against the exact generated AAR and pinned revision.
- Unit-level route conversion tests for IPv4, IPv6, default routes and exclusions.
- Permission denial, null `establish()`, startup exception and partial-start cleanup.
- Start/stop/restart and repeated start requests without descriptor or callback leaks.
- Wi-Fi to cellular, cellular to Wi-Fi, loss of default network and reconnect.
- DNS resolution, IPv4/IPv6 reachability, app exclusions and route exclusions on Android API 24+.
- Physical ARM64 device test. A successful CI build alone is not proof that packets are routed correctly.

## Current implementation boundary

The current Android APK still packages `libmihomo-android v0.3.14`. The ProjectClash AAR is a separate successful binding spike only. An isolated `ProjectClashPlatformAdapter.kt` draft now implements the generated interface and maps the core TUN inputs to Android's `VpnService.Builder`. It is compile-only and not connected to the active service. The APK must not be described as migrated to `BoxService` until CI compilation and physical-device validation pass.
