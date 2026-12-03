# Android ProjectClash gomobile spike

Status: **AAR generation succeeded; integration into the Android VpnService is not yet complete**.

## Reproducible build

- Upstream: [ProjectClash/Clash](https://github.com/ProjectClash/Clash)
- Source revision used by CI: `a5cb38dab6123ff1dded608b0d7fdceca9027421`
- Toolchain: Go 1.26.11, gomobile/gobind v0.1.13
- Target: Android arm64-v8a, Android API 24
- Generated artifact: `clash-core.aar`
- Workflow: [Android gomobile binding spike](https://github.com/doomedwkk/Clash-Party-Mobile/actions/runs/47102313580)
- Artifact: `projectclash-gomobile-android-aar-arm64-a5cb38d` (about 37.5 MB ZIP, retained until 2026-12-17)
- Artifact SHA-256: not recorded; the earlier draft contained an unverified value and it has been removed.

The AAR was downloaded and inspected. It contains the gomobile-generated Java API under `app.clashparty.core.clash`.

## Relevant generated API

The binding exposes the main primitives needed for an Android integration:

- `Clash.setup(SetupOptions)`
- `Clash.newService(PlatformInterface)`
- `BoxService.start(String)`, `reload(String)`, `close()`, `status()`
- `PlatformInterface.openTun(TunOptions)`
- `PlatformInterface.startDefaultInterfaceMonitor(...)` / `closeDefaultInterfaceMonitor(...)`
- `Clash.proxiesJSON()`, `connectionsJSON()`, `trafficJSON()`, `recentLogsJSON()`
- `Clash.selectProxy(group, name)`, `urlTest(group, url)`, `closeConnection(id)`, `closeAllConnections()`
- `Clash.validateConfigShape(String)`

The generated `TunOptions` interface supplies addresses, routes, DNS, MTU and route policy to the Android platform adapter. The adapter can map those values to `VpnService.Builder`, detach the resulting TUN descriptor, and return it to the core. The platform adapter must also implement interface discovery/monitoring and socket protection correctly.

## Integration decisions

- Do not add this AAR alongside the existing `libmihomo-android` AAR without resolving duplicate gomobile runtime classes and native library packaging.
- Migrate the Android native service and controller as one coherent adapter change; do not mix old `Clash.quickSetup/startTUN/invokeAction` calls with the new `Clash.setup/newService/BoxService` API.
- Prefer building the AAR from the pinned source in CI (or a separately verified immutable release) rather than committing a 37 MB binary or depending on an expiring Actions artifact URL.
- Preserve the current working Android build path until the new adapter passes compilation and device tests.

## Remaining verification

- [x] Build Android ARM64 core binary.
- [x] Generate gomobile AAR for Android arm64.
- [x] Inspect generated Java API surface.
- [ ] Implement Android `PlatformInterface` and `TunOptions` to `VpnService.Builder` mapping.
- [ ] Integrate the new `BoxService` lifecycle and migrate controller methods.
- [ ] Make CI reproducibly build the AAR and package it into the APK.
- [ ] Run on a physical Android device and verify DNS, IPv4/IPv6, route exclusions, network changes, stop/restart and logs.


## Current APK distinction

The latest downloaded Android Debug APK is a successful build of the existing Android integration. Its native library inventory includes `libmihomo-jni.so` and the app's Rust library for `arm64-v8a`. The ProjectClash gomobile AAR described above was generated as a separate API spike and is **not** yet packaged into that APK. Do not confuse the successful AAR spike with a completed migration to the new `BoxService` API.
