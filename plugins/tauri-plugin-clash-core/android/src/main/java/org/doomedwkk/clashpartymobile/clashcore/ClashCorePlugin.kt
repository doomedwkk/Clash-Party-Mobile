package org.doomedwkk.clashpartymobile.clashcore
import android.app.Activity
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@TauriPlugin
class ClashCorePlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun runtimeInfo(invoke: Invoke) {
        val result = JSObject()
        result.put("platform", "android")
        result.put("osVersion", Build.VERSION.RELEASE ?: "unknown")
        result.put("architecture", Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown")
        result.put("mihomoEmbedded", false)
        result.put("vpnTunnelReady", false)
        result.put("statusMessage", "Native bridge is loaded. Mihomo Android runtime profile and VpnService integration are pending.")
        invoke.resolve(result)
    }
}
