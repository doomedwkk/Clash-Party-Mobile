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

## Initial audit findings: Clash Party v2.0.5

Reference source: https://github.com/mihomo-party-org/clash-party/tree/v2.0.5

- package metadata identifies version 2.0.5 and uses Electron 43, electron-vite, React 19, React DOM, React Router, HeroUI, Tailwind CSS, and TypeScript.
- The renderer build is configured through electron-vite; it is not a standalone mobile-ready React Native project.
- The main application imports Electron-specific APIs and IPC helpers. The renderer also references desktop window/title-bar behavior.
- package dependencies include a local native module, sysproxy-rs, used for desktop system-proxy integration. This must not be carried into a mobile target as-is.
- The package scripts build Windows, macOS, and Linux desktop artifacts through electron-builder; there are no Android/iOS build scripts in this tag.
- The upstream LICENSE file is GNU GPL version 3. Reusing or modifying covered source requires a compliance review before distributing mobile binaries and corresponding source.

### Porting implication

Do not attempt to wrap the existing Electron output. First isolate reusable domain logic and visual assets, then rebuild navigation/layout for a mobile host and implement OS VPN integration natively. Treat Electron IPC, system proxy, desktop updater/tray/window features, and native Node modules as replacement work rather than reusable mobile code.
