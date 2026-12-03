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

## Runtime-profile source audit (pinned revision)

The runtime-profile blocker was checked against the actual pinned Go source, not inferred from the generated Java API:

- `bind/clash/runtime_profile.go` declares only `iosPacketTunnel`, `macosPacketTunnel`, `macosApplication`, and `tvosPacketTunnel`.
- `normalizeRuntimeProfile` rejects every other non-empty value. An empty value defaults to `iosPacketTunnel`; Android must therefore never rely on the default.
- The policy type is named `appleRuntimePolicy`. Its flags control more than the TUN descriptor: Network Extension assumptions, packet-tunnel behavior, process metadata capabilities, DNS requirements/repair, loopback resolver handling, compiled geodata restrictions, and Unix control-socket binding.
- `PlatformInterface.UnderNetworkExtension()` is specifically an Apple Network Extension capability. Android `VpnService` is not an Apple Network Extension and must not report this as true merely to activate tunnel behavior.
- The pinned source does contain Android-specific build files (including Android interface/network plumbing and Android TUN server code), and the standalone Android ARM64 core build succeeds. That proves Go/Android platform compilation support; it does **not** provide an Android policy in the `bind/clash` application-binding layer.

### Required upstream/fork change before Android startup

Add a separately named Android profile (for example, `androidVpnService`) in the binding layer and audit every consumer of `runtimeProfile` / `appleRuntimePolicy` before assigning its behavior. Do not mechanically copy the iOS profile: in particular, Android must not inherit Apple Network Extension DNS repair or Unix-socket assumptions without Android-specific justification. The change must include:

1. explicit parsing and stringification of the Android profile (and a test that rejects unknown profiles);
2. a documented Android policy for DNS, process metadata, geodata, control endpoints, memory pressure, and interface monitoring;
3. tests proving Android policy does not accidentally enable Apple-only Network Extension behavior;
4. an Android gomobile AAR rebuild from the patched, pinned fork revision;
5. a Kotlin integration test that calls `Clash.setup` with the Android profile before starting `BoxService`.

Until that fork/API work is complete, the current AAR is a verified binding artifact, not a safe Android runtime integration. The next native implementation must be built against the patched revision rather than passing `iosPacketTunnel` as a workaround.
