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
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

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
internal class FetchSubscriptionArgs {
    lateinit var url: String
}

@InvokeArg
internal class ValidateConfigArgs {
    lateinit var config: String
}

@TauriPlugin
class ClashCorePlugin(private val activity: Activity) : Plugin(activity) {
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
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
        if (VpnService.prepare(activity) != null) {
            invoke.reject("VPN permission has not been granted")
            return
        }
        val args = try {
            invoke.parseArgs(StartVpnArgs::class.java)
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Invalid VPN start arguments")
            return
        }
        ioScope.launch {
            try {
                require(args.config.isNotBlank()) { "A YAML profile is required" }
                val profile = File(activity.filesDir, "clash-party-active.yaml")
                profile.writeText(args.config, Charsets.UTF_8)
                withContext(Dispatchers.Main) {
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
                }
            } catch (error: Throwable) {
                invoke.reject(error.message ?: "Unable to start VPN service")
            }
        }
    }


    @Command
    fun fetchSubscription(invoke: Invoke) {
        val args = try {
            invoke.parseArgs(FetchSubscriptionArgs::class.java)
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Invalid subscription URL arguments")
            return
        }
        ioScope.launch {
            var connection: java.net.HttpURLConnection? = null
            try {
                val parsed = java.net.URL(args.url)
                require(parsed.protocol == "http" || parsed.protocol == "https") { "Subscription URL must use HTTP or HTTPS" }
                connection = (parsed.openConnection() as java.net.HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 15000
                    readTimeout = 25000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "ClashPartyMobile/1.0")
                    setRequestProperty("Accept", "text/yaml, text/plain, application/yaml, */*")
                }
                val status = connection.responseCode
                require(status in 200..299) { "Subscription server returned HTTP $status" }
                val declaredLength = connection.getHeaderFieldLong("Content-Length", -1L)
                require(declaredLength <= 5L * 1024L * 1024L) { "Subscription exceeds 5 MB limit" }
                val output = java.io.ByteArrayOutputStream()
                connection.inputStream.use { input ->
                    val buffer = ByteArray(8192)
                    var total = 0
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        total += count
                        require(total <= 5 * 1024 * 1024) { "Subscription exceeds 5 MB limit" }
                        output.write(buffer, 0, count)
                    }
                }
                val content = output.toString(Charsets.UTF_8.name())
                require(content.isNotBlank()) { "Subscription server returned empty content" }
                val response = JSObject()
                response.put("content", content)
                response.put("finalUrl", connection.url.toString())
                invoke.resolve(response)
            } catch (error: Throwable) {
                invoke.reject(error.message ?: "Unable to download subscription")
            } finally {
                connection?.disconnect()
            }
        }
    }

    @Command
    fun validateConfig(invoke: Invoke) {
        val args = try {
            invoke.parseArgs(ValidateConfigArgs::class.java)
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Invalid config validation arguments")
            return
        }
        ioScope.launch {
            try {
                require(args.config.isNotBlank()) { "A YAML profile is required" }
                MihomoRuntime.ensureReady(activity.applicationInfo.nativeLibraryDir)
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
                        val code = envelope.optInt("Code", envelope.optInt("code", -1))
                        val data = envelope.optString("Data", envelope.optString("data", ""))
                        val valid = code == 0 && data.isEmpty()
                        val response = JSObject()
                        response.put("valid", valid)
                        response.put("message", if (valid) "Mihomo 配置校验通过" else data.ifEmpty { "配置校验失败" })
                        invoke.resolve(response)
                    } catch (error: Throwable) {
                        invoke.reject(error.message ?: "Unable to parse validation result")
                    }
                }
            } catch (error: Throwable) {
                invoke.reject(error.message ?: "Mihomo config validation failed")
            }
        }
    }

    @Command
    fun invokeAction(invoke: Invoke) {
        val args = try {
            invoke.parseArgs(CoreActionArgs::class.java)
        } catch (error: Throwable) {
            invoke.reject(error.message ?: "Invalid Mihomo action arguments")
            return
        }
        ioScope.launch {
            try {
                MihomoRuntime.ensureReady(activity.applicationInfo.nativeLibraryDir)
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
    }

    @Command
    fun getLogs(invoke: Invoke) {
        ioScope.launch {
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
        ioScope.launch {
            var coreLoaded = false
            var bridgeAbi = -1
            var coreStatus = "Mihomo core has not been loaded."
            try {
                bridgeAbi = MihomoRuntime.ensureReady(activity.applicationInfo.nativeLibraryDir)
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
}

private fun JSObject.putValue(key: String, value: Boolean): JSObject {
    put(key, value)
    return this
}
