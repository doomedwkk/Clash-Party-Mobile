# ADR 0001: Mobile application shell

- Status: proposed, pending a vertical-slice proof
- Date: 2026-12-03

## Context

The desktop reference uses React 19, React DOM, React Router, Vite/electron-vite, and TypeScript. Its renderer also imports Electron-specific IPC and window APIs, so the current renderer is not directly portable. A React Native rewrite would require rebuilding the DOM-based component layer. The project goal prioritizes preserving the desktop app's visual language and interaction model while replacing desktop-only integrations.

## Decision

Evaluate **Tauri 2 with the existing React/TypeScript web UI technology** as the mobile shell before considering a React Native rewrite.

- Reuse or selectively port framework-independent React/TypeScript components and domain logic.
- Replace Electron IPC, filesystem, system-proxy, updater, tray, and window APIs with explicit mobile-safe adapters.
- Implement Android VPN lifecycle in Kotlin using VpnService.
- Implement iOS VPN lifecycle in a dedicated Swift Packet Tunnel extension, using a validated Apple Mihomo framework and packet-flow adapter.
- Expose app-level operations to the web UI through a narrow, typed Tauri command/plugin API.

Tauri's official mobile plugin model supports native Kotlin/Java on Android and Swift on iOS. This makes it a plausible bridge for native mobile operations while retaining a web-based React frontend. See https://v2.tauri.app/develop/plugins/develop-mobile/.

## Consequences

### Benefits
- Highest potential reuse of the desktop React DOM/TypeScript renderer and design tokens.
- One mobile UI codebase for Android and iOS.
- Native platform-specific VPN code remains in Kotlin and Swift.
- A typed command boundary can keep Electron-only behavior out of the mobile frontend.

### Costs and risks
- Tauri mobile support does not automatically create or authorize a Network Extension.
- The iOS Packet Tunnel extension may require Xcode project customization beyond a normal Tauri plugin.
- Android VpnService still needs lifecycle, foreground notification, routes, DNS, and packet handoff.
- Existing desktop components may assume mouse/keyboard, large screens, or Electron APIs and require substantial mobile adaptation.
- Tauri mobile build and signing workflows must be validated on actual Android and iOS targets.

## Proof required before final commitment

1. Build a minimal Tauri 2 React app for Android and iOS simulator/device.
2. Confirm a representative React screen renders correctly and supports mobile navigation/safe areas.
3. Prove a Kotlin plugin can request VPN consent and start a test VpnService.
4. Prove a Swift Packet Tunnel extension can be added, signed, launched, and exchange a test packet with the app.
5. Only then freeze the UI shell and core bridge design.
