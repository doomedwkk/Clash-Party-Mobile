# Android Mihomo JNI integration decision

## Selected Android core bridge

Use the standalone GPL-3.0 library [oviron/libmihomo-android](https://github.com/oviron/libmihomo-android), pinned to release **v0.3.14** (stable upstream MetaCubeX/mihomo v1.19.34, bridge ABI 3).

This replaces the earlier Android plan to consume the ProjectClash Apple-oriented gomobile binding. That binding's bind/clash/runtime_profile.go only accepts Apple runtime profiles; passing iosPacketTunnel to Android would incorrectly apply Apple policy. The ProjectClash AAR remains a historical build spike, not the selected Android runtime.

## Verified upstream contract

The v0.3.14 release documentation and source define:

- Kotlin facade package: io.github.oviron.libmihomo
- Clash.load(nativeLibDir) must succeed before other facade calls.
- Clash.bridgeABI() must equal Clash.EXPECTED_BRIDGE_ABI (3).
- Clash.quickSetup(initParams, setupParams, callback) initializes Mihomo and loads a profile.
- Clash.startTUN(fd, callback, device, stack, address, dns, mtu) starts the TUN listener and takes ownership of the file descriptor.
- The file descriptor must come from VpnService.Builder.establish() and be passed using ParcelFileDescriptor.detachFd(). Do not close it from Kotlin after handoff; Clash.stopTun() owns cleanup.
- The TunInterface.protect(fd) callback must call the VPN service's protect(fd) to prevent upstream sockets from looping back into the TUN.
- Clash.invokeAction(json, callback) exposes proxy groups, node selection, delay tests, connections, logs, DNS query history, traffic, and profile/config operations.
- Clash.setEventListener provides asynchronous event delivery for live UI updates.

The AAR release supports arm64-v8a, armeabi-v7a, and x86_64. The upstream project states minSdk 21, Kotlin 2.2+, AGP 8.5.1+, and 16 KB page-aligned native libraries. Its license is GPL-3.0.

### Profile initialization contract correction

The Android service must follow the exact v0.3.14 README example for `quickSetup`:

- `initParams`: JSON with camelCase `homeDir` pointing to the app's Mihomo home directory.
- `setupParams`: JSON with `profile` pointing to the imported YAML file.
- Do not substitute guessed keys such as `home-dir`, `version`, or `selected-map`, and do not assume the bridge implicitly reads `config.yaml`.

The first service implementation used those guessed keys and copied the profile to `mihomo/config.yaml`, which did not match the documented facade contract. The service now passes the original profile path using `{"profile":"..." }`. CI compilation verifies Kotlin syntax only; profile loading still requires a device/runtime test with a known-good YAML file.

## Integration constraints in this app

The current Tauri plugin module pins AGP 8.0.2 and Kotlin 1.8.20. Those versions are below the upstream AAR's documented host requirements. Before adding the AAR as a dependency:

1. Align the Tauri Android build and plugin module to a compatible AGP/Kotlin toolchain without breaking Tauri's generated project.
2. Add a pinned, checksum-verified AAR download task; do not commit the 47 MB binary into Git.
3. Load the native library from the APK's native library directory and assert bridge ABI 3.
4. Add a real Kotlin VpnService with the manifest permission/action, foreground notification, consent flow, and deterministic lifecycle.
5. Build the VpnService.Builder from the app's chosen TUN addresses, routes, DNS, and MTU; pass the detached fd to Clash.startTUN.
6. Implement protect(fd) and verify it succeeds for every core outbound socket.
7. Bridge core actions/events through the Tauri plugin; do not expose placeholder values as live state.
8. Validate start, traffic, DNS, network handover, stop/restart, and permission denial on a physical ARM64 Android device.

## Release integrity

The upstream release publishes a SHA-256 checksum, detached GPG signature, and metadata JSON. The CI spike in .github/workflows/android-mihomo-bridge-check.yml verifies the exact pinned release, the maintainer key fingerprint, archive contents, and required ABI libraries before app integration proceeds.

## Acceptance gates

- CI can retrieve and verify the pinned AAR.
- Android Gradle compiles the app against the Kotlin facade.
- The app can load the library and pass the ABI check on a device.
- A real VPN consent flow establishes a TUN and hands off its detached descriptor.
- Mihomo starts a valid profile, protects upstream sockets, and routes test traffic.
- Proxy selection, delay tests, connection events, logs, and traffic snapshots come from the running core.

Until the final device tests pass, Android VPN remains **integration in progress**. An APK build or a verified AAR alone is not proof of a working VPN client.
