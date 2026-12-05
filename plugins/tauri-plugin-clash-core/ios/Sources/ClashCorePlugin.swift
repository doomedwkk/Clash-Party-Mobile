import SwiftRs
import Tauri
import UIKit
import WebKit

private final class FetchSubscriptionArgs: Decodable {
    let url: String
}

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
        let args = try invoke.parseArgs(FetchSubscriptionArgs.self)
        guard let url = URL(string: args.url),
              let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https" else {
            invoke.reject("Subscription URL must use HTTP or HTTPS")
            return
        }

        var request = URLRequest(url: url, timeoutInterval: 25)
        request.httpMethod = "GET"
        request.setValue("ClashPartyMobile/1.0", forHTTPHeaderField: "User-Agent")
        request.setValue("text/yaml, text/plain, application/yaml, */*", forHTTPHeaderField: "Accept")

        URLSession.shared.dataTask(with: request) { data, response, error in
            if let error {
                invoke.reject(error.localizedDescription)
                return
            }
            guard let response = response as? HTTPURLResponse else {
                invoke.reject("Subscription server returned an invalid HTTP response")
                return
            }
            guard (200...299).contains(response.statusCode) else {
                invoke.reject("Subscription server returned HTTP \(response.statusCode)")
                return
            }
            guard let data, data.count <= 5 * 1024 * 1024 else {
                invoke.reject("Subscription is empty or exceeds the 5 MB limit")
                return
            }
            guard let content = String(data: data, encoding: .utf8), !content.isEmpty else {
                invoke.reject("Subscription response is not valid UTF-8 text")
                return
            }
            invoke.resolve([
                "content": content,
                "finalUrl": response.url?.absoluteString ?? url.absoluteString
            ])
        }.resume()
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
