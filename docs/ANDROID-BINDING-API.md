# Android gomobile binding API inspection

## Artifact inspected

- ProjectClash revision: `a5cb38dab6123ff1dded608b0d7fdceca9027421`
- gomobile/gobind: `v0.1.13`
- Target ABI: `arm64-v8a`
- AAR artifact: [workflow run 47005743652](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47005743652)
- Generated Java package: `app.clashparty.core.clash`
- AAR contents verified locally: `classes.jar`, `jni/arm64-v8a/libgojni.so` (about 82.2 MB uncompressed).

The AAR is a valid build output. It has not yet been added as an app dependency or exercised on a device.

## Verified Java bridge surface

The generated `PlatformInterface` is implementable from Kotlin:

- `writeLog(String)`
- `openTun(TunOptions): int`
- `usePlatformAutoDetectInterfaceControl(): boolean`
- `autoDetectInterfaceControl(int)`
- `startDefaultInterfaceMonitor(InterfaceUpdateListener)`
- `closeDefaultInterfaceMonitor(InterfaceUpdateListener)`
- `getInterfaces(): NetworkInterfaceIterator`
- `underNetworkExtension(): boolean`

The generated `TunOptions` exposes IPv4/IPv6 interface addresses, include/exclude routes, DNS server address, MTU, auto-route, strict-route, and IPv6 mode. The iterators are Java interfaces (`RoutePrefixIterator`, `NetworkInterfaceIterator`, and `StringIterator`), so Kotlin can implement them without inventing JNI signatures.

Core lifecycle methods verified in the binding:

- `Clash.setup(SetupOptions)`
- `Clash.newService(PlatformInterface): BoxService`
- `BoxService.start(String)`
- `BoxService.reload(String)`
- `BoxService.close()`
- `BoxService.status()`, `mode()`, `setMode(String)`, `pause()`, `wake()`
- Static snapshots: `Clash.statusJSON()`, `trafficJSON()`, `connectionsJSON()`, `proxiesJSON()`, and `recentLogsJSON()`
- `Clash.selectProxy(String, String)`

## Android-specific integration constraints

1. `openTun` must return the file descriptor from an established Android `VpnService.Builder`; it must not return a dummy descriptor.
2. The Android VPN service owns the TUN lifecycle. The Kotlin adapter must document whether the core duplicates or closes the supplied descriptor, and avoid double-close or descriptor reuse.
3. Outbound sockets must be protected with `VpnService.protect(fd)` before they connect, or the proxy core can route its own upstream connections back into the VPN.
4. The Android implementation must translate all requested interface addresses and routes into the Builder before calling `establish()`. IPv4/IPv6, DNS, MTU, route exclusions, and Android API-level behavior need device validation.
5. The upstream `SetupOptions.RuntimeProfile` currently advertises Apple profiles (`iosPacketTunnel`, `macosPacketTunnel`, `macosApplication`, `tvosPacketTunnel`) and no Android profile. Do not silently select an Apple profile and call the result Android-supported. An explicit Android runtime compatibility decision or upstream change is required before enabling production startup.
6. The current AAR contains only `arm64-v8a`. Other Android ABIs are not included in this artifact.

## Next implementation gate

Before wiring the AAR into the user-facing app, add an Android-native compatibility layer and a reproducible Gradle integration build. The first acceptance test should run `Clash.setup`, instantiate `BoxService` with a Kotlin `PlatformInterface`, establish a real Android TUN, start a known-good config, and verify protected upstream traffic on a physical ARM64 device. Until then, the AAR proves binding/build feasibility only, not a working Android VPN client.
