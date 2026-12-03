package org.doomedwkk.clashpartymobile.clashcore

import android.app.Activity
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import io.github.oviron.libmihomo.Clash

@TauriPlugin
class ClashCorePlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun runtimeInfo(invoke: Invoke) {
        var coreLoaded = false
        var bridgeAbi = -1
        var coreStatus = "Mihomo core has not been loaded."
        try {
            Clash.load(activity.applicationInfo.nativeLibraryDir)
            Clash.assertReady()
            bridgeAbi = Clash.bridgeABI()
            check(bridgeAbi == Clash.EXPECTED_BRIDGE_ABI) {
                "Mihomo bridge ABI mismatch: expected ${Clash.EXPECTED_BRIDGE_ABI}, got $bridgeAbi"
            }
            coreLoaded = true
            coreStatus = "Mihomo native core loaded (bridge ABI $bridgeAbi). Android VpnService and TUN handoff are not connected yet."
        } catch (error: Throwable) {
            coreStatus = "Mihomo core load failed: ${error.message ?: error.javaClass.simpleName}"
        }

        val result = JSObject()
        result.put("platform", "android")
        result.put("osVersion", Build.VERSION.RELEASE ?: "unknown")
        result.put("architecture", Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown")
        result.put("mihomoEmbedded", coreLoaded)
        result.put("mihomoBridgeAbi", bridgeAbi)
        result.put("vpnTunnelReady", false)
        result.put("statusMessage", coreStatus)
        invoke.resolve(result)
    }
}
