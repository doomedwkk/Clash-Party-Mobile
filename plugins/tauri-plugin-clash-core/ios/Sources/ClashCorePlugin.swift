import SwiftRs
import Tauri
import UIKit
import WebKit

class ClashCorePlugin: Plugin {
    @objc public func runtimeInfo(_ invoke: Invoke) throws {
        invoke.resolve([
            "platform": "ios",
            "osVersion": UIDevice.current.systemVersion,
            "architecture": "arm64",
            "mihomoEmbedded": false,
            "vpnTunnelReady": false,
            "statusMessage": "Native bridge is loaded. Network Extension Packet Tunnel integration is pending."
        ])
    }

    // Keep the Rust mobile-plugin contract complete on iOS. These responses are
    // intentionally non-operational until a signed Packet Tunnel extension exists.
    @objc public func requestVpnPermission(_ invoke: Invoke) throws {
        invoke.resolve(["granted": false])
    }

    @objc public func startVpn(_ invoke: Invoke) throws {
        invoke.resolve(["accepted": false])
    }

    @objc public func stopVpn(_ invoke: Invoke) throws {
        invoke.resolve()
    }

    @objc public func getVpnStatus(_ invoke: Invoke) throws {
        invoke.resolve([
            "running": false,
            "starting": false,
            "error": "iOS Packet Tunnel Extension 尚未实现，当前版本不能启动 VPN。"
        ])
    }

    @objc public func invokeAction(_ invoke: Invoke) throws {
        invoke.resolve([
            "raw": #"{ "code": -1, "data": "iOS Mihomo runtime 尚未接入。" }"#
        ])
    }

    @objc public func validateConfig(_ invoke: Invoke) throws {
        invoke.resolve([
            "valid": false,
            "message": "iOS Mihomo runtime 尚未接入，无法进行内核语义校验。"
        ])
    }

    @objc public func fetchSubscription(_ invoke: Invoke) throws {
        // iOS currently falls back to the web fetch path until native URLSession
        // support is connected to the Packet Tunnel implementation.
        invoke.resolve(["content": "", "finalUrl": ""])
    }

    @objc public func getLogs(_ invoke: Invoke) throws {
        invoke.resolve([
            "available": false,
            "content": "",
            "path": ""
        ])
    }
}

@_cdecl("init_plugin_clash_core")
public func initPlugin() -> Plugin { return ClashCorePlugin() }
