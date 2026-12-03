package org.doomedwkk.clashpartymobile.clashcore

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import android.os.Build
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import androidx.activity.result.ActivityResult
import io.github.oviron.libmihomo.Clash
import java.io.File
import java.util.UUID
import org.json.JSONObject

@InvokeArg
internal class CoreActionArgs {
    lateinit var method: String
    var data: String = ""
}

@InvokeArg
internal class StartVpnArgs {
    lateinit var config: String
}

@InvokeArg
internal class ValidateConfigArgs {
    lateinit var config: String
}

@TauriPlugin
class ClashCorePlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun requestVpnPermission(invoke: Invoke) {
        val intent = VpnService.prepare(activity)
        if (intent == null) {
            invoke.resolve(JSObject().putValue("granted", true))
        } else {
            startActivityForResult(invoke, intent, "vpnPermissionResult")
        }
    }

    @ActivityCallback
    fun vpnPermissionResult(invoke: Invoke, result: ActivityResult) {
        val response = JSObject()
        response.put("granted", result.resultCode == Activity.RESULT_OK)
        invoke.resolve(response)
    }

    @Command
    fun startVpn(invoke: Invoke) {
        try {
            if (VpnService.prepare(activity) != null) {
                invoke.reject("VPN permission has not been granted")
                return
            }
            val args = invoke.parseArgs(StartVpnArgs::class.java)
            require(args.config.isNotBlank()) { "A YAML profile is required" }
            val profile = File(activity.filesDir, "clash-party-active.yaml")
            profile.writeText(args.config, Charsets.UTF_8)
            val serviceIntent = Intent(activity, ClashVpnService::class.java).apply {
                action = ClashVpnService.ACTION_START
                putExtra(ClashVpnService.EXTRA_PROFILE_PATH, profile.absolutePath)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                activity.startForegroundService(serviceIntent)
            } else {
                activity.startService(serviceIntent)
            }
            invoke.resolve(JSObject().putValue("accepted", true))
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Unable to start VPN service")
        }
    }

    @Command
    fun validateConfig(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(ValidateConfigArgs::class.java)
            require(args.config.isNotBlank()) { "A YAML profile is required" }
            if (!Clash.isLoaded()) Clash.load(activity.applicationInfo.nativeLibraryDir)
            Clash.assertReady()
            val profile = File(activity.cacheDir, "clash-party-validate-${UUID.randomUUID()}.yaml")
            profile.writeText(args.config, Charsets.UTF_8)
            val action = JSONObject()
                .put("id", UUID.randomUUID().toString())
                .put("method", "validateConfig")
                .put("data", profile.absolutePath)
                .toString()
            Clash.invokeAction(action) { raw ->
                runCatching { profile.delete() }
                try {
                    val envelope = JSONObject(raw ?: throw IllegalStateException("Mihomo returned no validation result"))
                    val valid = envelope.optInt("code", -1) == 0 && envelope.optString("data").isEmpty()
                    val response = JSObject()
                    response.put("valid", valid)
                    response.put("message", if (valid) "Mihomo 配置校验通过" else envelope.optString("data", "配置校验失败"))
                    invoke.resolve(response)
                } catch (error: Throwable) {
                    invoke.reject(error.message ?: "Unable to parse validation result")
                }
            }
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Mihomo config validation failed")
        }
    }

    @Command
    fun invokeAction(invoke: Invoke) {
        try {
            if (!Clash.isLoaded()) Clash.load(activity.applicationInfo.nativeLibraryDir)
            Clash.assertReady()
            val args = invoke.parseArgs(CoreActionArgs::class.java)
            require(args.method.isNotBlank()) { "An action method is required" }
            val action = JSONObject()
                .put("id", UUID.randomUUID().toString())
                .put("method", args.method)
                .put("data", args.data)
                .toString()
            Clash.invokeAction(action) { result ->
                val response = JSObject()
                response.put("raw", result ?: "")
                invoke.resolve(response)
            }
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Mihomo action failed")
        }
    }

    @Command
    fun getLogs(invoke: Invoke) {
        try {
            val logFile = File(activity.filesDir, "mihomo/logs/clash.log")
            val response = JSObject()
            response.put("available", logFile.isFile)
            response.put("content", if (logFile.isFile) {
                logFile.readLines(Charsets.UTF_8).takeLast(600).joinToString("\n")
            } else "")
            response.put("path", "mihomo/logs/clash.log")
            invoke.resolve(response)
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Unable to read Mihomo logs")
        }
    }

    @Command
    fun getVpnStatus(invoke: Invoke) {
        val result = JSObject()
        result.put("running", ClashVpnService.isRunning)
        result.put("starting", ClashVpnService.isStarting)
        result.put("error", ClashVpnService.lastError ?: "")
        invoke.resolve(result)
    }

    @Command
    fun stopVpn(invoke: Invoke) {
        activity.startService(Intent(activity, ClashVpnService::class.java).apply {
            action = ClashVpnService.ACTION_STOP
        })
        invoke.resolve()
    }

    @Command
    fun runtimeInfo(invoke: Invoke) {
        var coreLoaded = false
        var bridgeAbi = -1
        var coreStatus = "Mihomo core has not been loaded."
        try {
            if (!Clash.isLoaded()) Clash.load(activity.applicationInfo.nativeLibraryDir)
            Clash.assertReady()
            bridgeAbi = Clash.bridgeABI()
            check(bridgeAbi == Clash.EXPECTED_BRIDGE_ABI) {
                "Mihomo bridge ABI mismatch: expected ${Clash.EXPECTED_BRIDGE_ABI}, got $bridgeAbi"
            }
            coreLoaded = true
            coreStatus = "Mihomo native core loaded (bridge ABI $bridgeAbi)."
        } catch (error: Throwable) {
            coreStatus = "Mihomo core load failed: ${error.message ?: error.javaClass.simpleName}"
        }

        val result = JSObject()
        result.put("platform", "android")
        result.put("osVersion", Build.VERSION.RELEASE ?: "unknown")
        result.put("architecture", Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown")
        result.put("mihomoEmbedded", coreLoaded)
        result.put("mihomoBridgeAbi", bridgeAbi)
        result.put("vpnTunnelReady", ClashVpnService.isRunning)
        result.put("statusMessage", coreStatus)
        invoke.resolve(result)
    }
}

private fun JSObject.putValue(key: String, value: Boolean): JSObject {
    put(key, value)
    return this
}
