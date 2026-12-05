package org.doomedwkk.clashpartymobile.clashcore

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.net.VpnService
import android.net.ConnectivityManager
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import android.os.Build
import android.os.IBinder
import android.os.Handler
import android.os.Looper
import java.io.File
import io.github.oviron.libmihomo.Clash
import io.github.oviron.libmihomo.TunInterface
import org.json.JSONObject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import java.util.concurrent.atomic.AtomicLong

class ClashVpnService : VpnService() {
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val connectivity by lazy { getSystemService(ConnectivityManager::class.java) }
    private val uidPackageCache = ConcurrentHashMap<Int, String>()
    // Invalidates callbacks from an earlier start when the user stops or restarts the VPN.
    private val startupGeneration = AtomicLong(0)
    override fun onBind(intent: Intent?): IBinder? = super.onBind(intent)

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                startupGeneration.incrementAndGet()
                lastError = null
                stopTunnel()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_START -> {
                startForeground(NOTIFICATION_ID, buildNotification())
                val profilePath = intent.getStringExtra(EXTRA_PROFILE_PATH)
                val generation = startupGeneration.incrementAndGet()
                lastError = null
                isStarting = true
                isRunning = false
                if (profilePath.isNullOrBlank()) {
                    stopWithError("没有提供配置文件路径", generation)
                    return START_NOT_STICKY
                }
                startCore(profilePath, generation)
            }
        }
        return START_STICKY
    }

    private fun buildNotification(): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Clash Party VPN", NotificationManager.IMPORTANCE_LOW)
            )
        }
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
                .setContentTitle("Clash Party")
                .setContentText("代理服务正在运行")
                .setSmallIcon(android.R.drawable.stat_sys_upload_done)
                .setOngoing(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("Clash Party")
                .setContentText("代理服务正在运行")
                .setSmallIcon(android.R.drawable.stat_sys_upload_done)
                .setOngoing(true)
                .build()
        }
    }

    private fun startCore(profilePath: String, generation: Long) {
        ioScope.launch {
            try {
                MihomoRuntime.ensureReady(applicationInfo.nativeLibraryDir)
                if (!isCurrentStart(generation)) return@launch
                // Follow libmihomo-android v0.3.14's documented quickSetup contract.
                val homeDir = File(filesDir, "mihomo")
                check(homeDir.exists() || homeDir.mkdirs()) { "Unable to create Mihomo home directory" }
                check(File(profilePath).isFile) { "Mihomo profile does not exist: $profilePath" }
                val init = JSONObject().put("homeDir", homeDir.absolutePath).toString()
                val setup = JSONObject().put("profile", profilePath).toString()
                Clash.quickSetup(init, setup) setupReady@{ error ->
                    if (!isCurrentStart(generation)) return@setupReady
                    if (!error.isNullOrEmpty()) {
                        mainHandler.post { stopWithError("Mihomo 初始化失败：$error", generation) }
                    } else {
                        configurePersistentLogs(homeDir) logsReady@{
                            if (!isCurrentStart(generation)) return@logsReady
                            // Establishing the TUN and starting the native packet loop can be
                            // expensive; keep it off the Android main thread.
                            ioScope.launch { establishTunnel(generation) }
                        }
                    }
                }
            } catch (error: Throwable) {
                mainHandler.post {
                    stopWithError("加载 Mihomo 或配置文件失败：${error.message ?: error.javaClass.simpleName}", generation)
                }
            }
        }
    }

    private fun configurePersistentLogs(homeDir: File, onReady: () -> Unit) {
        val logDir = File(homeDir, "logs")
        val logFile = File(logDir, "clash.log")
        if (!logDir.exists() && !logDir.mkdirs()) {
            onReady()
            return
        }

        fun action(method: String, data: Any, next: (Boolean) -> Unit) {
            val payload = JSONObject()
                .put("id", java.util.UUID.randomUUID().toString())
                .put("method", method)
                .put("data", data)
                .toString()
            Clash.invokeAction(payload) { raw ->
                val success = runCatching {
                    val envelope = JSONObject(raw ?: "")
                    envelope.optInt("Code", envelope.optInt("code", -1)) == 0
                }.getOrDefault(false)
                next(success)
            }
        }

        action("setLogFilePath", logFile.absolutePath) { pathReady ->
            if (!pathReady) {
                onReady()
                return@action
            }
            action("setFileLevel", "INFO") { levelReady ->
                if (!levelReady) {
                    onReady()
                    return@action
                }
                action("setFileEnabled", true) {
                    // Logging is diagnostic-only: a log sink failure must not prevent VPN startup.
                    onReady()
                }
            }
        }
    }

    private suspend fun establishTunnel(generation: Long) {
        if (!isCurrentStart(generation)) return
        var detachedFd = -1
        var descriptor: android.os.ParcelFileDescriptor? = null
        try {
            val builder = Builder()
                .setSession("Clash Party")
                // The mihomo TUN packet loop expects a non-blocking descriptor.
                .setBlocking(false)
                .addAddress(TUN_ADDRESS, 30)
                .addAddress(TUN_ADDRESS6, 126)
                .addRoute("0.0.0.0", 0)
                .addRoute("::", 0)
                .addDnsServer(TUN_DNS)
                .addDnsServer(TUN_DNS6)
                .setMtu(TUN_MTU)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                builder.setMetered(false)
            }
            val established = builder.establishWithRetry()
            descriptor = established

            if (!isCurrentStart(generation)) {
                established.close()
                return
            }
            detachedFd = established.detachFd()
            if (!isCurrentStart(generation)) {
                android.os.ParcelFileDescriptor.adoptFd(detachedFd).close()
                detachedFd = -1
                return
            }
            Clash.startTUN(
                fd = detachedFd,
                cb = object : TunInterface {
                    override fun protect(fd: Int) {
                        this@ClashVpnService.protect(fd)
                    }

                    override fun resolverProcess(protocol: Int, source: String, target: String, uid: Int): String {
                        // Android 10+ can resolve the owning UID from the socket tuple.
                        // Older releases pass the UID supplied by libmihomo's procfs resolver.
                        val ownerUid = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            runCatching {
                                connectivity.getConnectionOwnerUid(
                                    protocol,
                                    parseSocketAddress(source),
                                    parseSocketAddress(target)
                                )
                            }.getOrDefault(-1)
                        } else {
                            uid
                        }
                        if (ownerUid < 0) return ""
                        val packageName = uidPackageCache.getOrPut(ownerUid) {
                            runCatching {
                                packageManager.getPackagesForUid(ownerUid)?.firstOrNull().orEmpty()
                            }.getOrDefault("")
                        }
                        return "$ownerUid\n$packageName"
                    }
                },
                device = "Clash Party",
                stack = "system",
                address = "$TUN_ADDRESS/30,$TUN_ADDRESS6/126",
                dns = "$TUN_DNS,$TUN_DNS6",
                mtu = TUN_MTU
            )
            if (!isCurrentStart(generation)) {
                runCatching { Clash.stopTun() }
                return
            }
            isRunning = true
            isStarting = false
        } catch (error: Throwable) {
            if (detachedFd >= 0) runCatching { android.os.ParcelFileDescriptor.adoptFd(detachedFd).close() }
            runCatching { descriptor?.close() }
            stopWithError("建立 Android VPN 隧道失败：${error.message ?: error.javaClass.simpleName}", generation)
        }
    }


    /**
     * Android may briefly return null while the previous VPN interface is being torn down.
     * Match the retry behavior used by the production libmihomo-android consumer.
     */
    private suspend fun Builder.establishWithRetry(): android.os.ParcelFileDescriptor {
        var lastFailure: Throwable? = null
        repeat(2) {
            val descriptor = runCatching { establish() }
                .onFailure { lastFailure = it }
                .getOrNull()
            if (descriptor != null) return descriptor
            delay(300)
        }
        return runCatching { establish() }
            .onFailure { lastFailure = it }
            .getOrNull()
            ?: throw IllegalStateException(
                "Android rejected VPN interface after 3 attempts",
                lastFailure
            )
    }


    private fun parseSocketAddress(value: String): InetSocketAddress {
        val parsed = URL("https://$value")
        return InetSocketAddress(InetAddress.getByName(parsed.host), parsed.port)
    }

    private fun isCurrentStart(generation: Long): Boolean = startupGeneration.get() == generation

    private fun stopWithError(reason: String, generation: Long) {
        if (!isCurrentStart(generation)) return
        // Only the generation that still owns startup may tear down the service.
        // A stale callback must not stop a newer user-requested tunnel.
        if (!startupGeneration.compareAndSet(generation, generation + 1)) return
        lastError = reason
        stopTunnel()
        stopSelf()
    }

    private fun stopTunnel() {
        isRunning = false
        isStarting = false
        if (runCatching { Clash.isLoaded() }.getOrDefault(false)) {
            runCatching { Clash.stopTun() }
        }
        runCatching { stopForeground(STOP_FOREGROUND_REMOVE) }
    }

    override fun onRevoke() {
        startupGeneration.incrementAndGet()
        stopTunnel()
        stopSelf()
        super.onRevoke()
    }

    override fun onDestroy() {
        startupGeneration.incrementAndGet()
        ioScope.cancel()
        stopTunnel()
        super.onDestroy()
    }

    companion object {
        const val ACTION_START = "org.doomedwkk.clashpartymobile.action.START_VPN"
        const val ACTION_STOP = "org.doomedwkk.clashpartymobile.action.STOP_VPN"
        const val EXTRA_PROFILE_PATH = "profilePath"
        private const val CHANNEL_ID = "clash-party-vpn"
        private const val NOTIFICATION_ID = 7301
        private const val TUN_ADDRESS = "172.19.0.1"
        private const val TUN_DNS = "172.19.0.2"
        private const val TUN_ADDRESS6 = "fdfe:dcba:9876::1"
        private const val TUN_DNS6 = "fdfe:dcba:9876::2"
        private const val TUN_MTU = 1400
        @Volatile var isRunning: Boolean = false
            private set
        @Volatile var isStarting: Boolean = false
            private set
        @Volatile var lastError: String? = null
            private set
    }
}
