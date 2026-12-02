# Technical validation checklist

## Desktop source inventory
- [ ] Inspect selected Clash Party tag and record its commit.
- [ ] Identify renderer framework, reusable UI packages, and Electron-only imports.
- [ ] Inventory native Node modules, system proxy calls, filesystem assumptions, and desktop-only features.
- [ ] Record upstream license and notices for each component considered for reuse.

## Mihomo core
- [ ] Select official or maintained core source for Android.
- [ ] Build/run Android ABI(s); verify version, controller API, config validation, and lifecycle.
- [ ] Identify iOS core/framework source and exact revision.
- [ ] Verify iOS architectures, minimum OS, toolchain, exported APIs, and license.
- [ ] Prove core can run within a Packet Tunnel extension and fit its operational constraints.
- [ ] Document core start/stop, config delivery, logs, and metrics.

## Android integration
- [ ] VPN permission consent flow.
- [ ] Foreground service and persistent notification.
- [ ] Routes, DNS, IPv4/IPv6, MTU, and app exclusions.
- [ ] Network changes, process death, stop/restart, and battery behavior.
- [ ] Debug APK install and physical-device traffic-routing test.

## iOS integration
- [ ] Apple Developer capability and Network Extension entitlement availability.
- [ ] App ID, Packet Tunnel extension App ID, and provisioning profiles.
- [ ] App group/shared container and IPC design.
- [ ] Core compatibility with extension sandbox and lifecycle.
- [ ] Signed IPA install and physical-device tunnel test.
- [ ] Document that unsigned IPA or sideloading alone does not grant missing entitlements.

## CI and release
- [ ] Android reproducible build on GitHub-hosted runner.
- [ ] iOS build on macOS runner.
- [ ] Signing credentials supplied only through GitHub Actions secrets.
- [ ] No profile URLs, keys, certificates, or user configs in artifacts/logs.
- [ ] Publish artifacts only after smoke tests; label debug/test/release builds accurately.
