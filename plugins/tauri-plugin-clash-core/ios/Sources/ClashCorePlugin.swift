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
}
@_cdecl("init_plugin_clash_core")
public func initPlugin() -> Plugin { return ClashCorePlugin() }
