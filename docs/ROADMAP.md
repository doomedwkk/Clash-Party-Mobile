# Roadmap

Current phase: **M1 — Android vertical slice (core runtime integration)**.

The Android adapter now compiles against the pinned ProjectClash binding. The app still starts the legacy Mihomo runtime; the new ProjectClash AAR is compile-only and is not yet packaged or used at runtime. The iOS IPA and simulator targets remain build checks, not VPN implementations.

## M0 — Validate foundations
- [ ] Record the selected desktop source tag/commit, renderer framework, license, and Electron-only dependencies.
- [x] Select and pin the Android Mihomo JNI bridge (libmihomo-android v0.3.14); verify its TUN handoff and controller/event API contract.
- [x] Build and inspect a pinned ProjectClash gomobile AAR for Android arm64.
- [x] Record the generated Android binding contract and platform-adapter responsibilities.
- [x] Implement and compile the Android ProjectClash PlatformInterface adapter against the pinned gomobile AAR.
- [ ] Integrate ProjectClash into the Android VpnService lifecycle and replace legacy-core controller calls.
- [x] Identify an iOS-compatible core/framework and verify published architectures, toolchain requirements, API packaging, and license; app integration remains pending.
- [ ] Confirm iOS Packet Tunnel entitlement, provisioning, signing, and physical-device install path.
- [ ] Define the shared profile model and secure storage strategy.

**Exit criteria:** documented, reproducible technical spikes for both platforms.

## M1 — Android vertical slice
- [ ] Native Android shell and onboarding.
- [ ] Import a local Mihomo YAML profile.
- [ ] Start/stop a Mihomo-backed Android VpnService.
- [ ] Display core state and basic traffic counters.
- [ ] Build a debug APK in CI and test on a physical ARM64 device.

## M2 — iOS vertical slice
- [ ] iOS app shell and Packet Tunnel extension target.
- [ ] Integrate a validated iOS-compatible Mihomo framework.
- [ ] Configure app groups/shared container and tunnel control.
- [ ] Import a local profile and start/stop the tunnel on a provisioned device.
- [ ] Build and install a signed test IPA.

## M3 — Shared product experience
- [ ] Mobile dashboard and connection controls.
- [ ] Proxy list, proxy group selection, and delay tests.
- [ ] Rule/global/direct mode controls.
- [ ] Profile update, validation, and error reporting.
- [ ] DNS settings, traffic, connections, and logs.

## M4 — Advanced parity
- [ ] Configuration editor with validation and safe rollback.
- [ ] Backup/restore and optional WebDAV after threat-model review.
- [ ] Smart Core / advanced routing only if mobile-safe implementation is validated.
- [ ] Background behavior, reconnect, network changes, battery testing.
- [ ] Accessibility, localization, and release automation.

## Definition of done
A feature is complete only after physical-device testing on the target OS, including permission denial and lifecycle interruptions. A CI artifact alone does not prove VPN functionality.
