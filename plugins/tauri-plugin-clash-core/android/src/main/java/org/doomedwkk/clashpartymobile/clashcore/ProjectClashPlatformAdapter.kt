package org.doomedwkk.clashpartymobile.clashcore

import android.net.ConnectivityManager
import android.net.IpPrefix
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.util.Log
import app.clashparty.core.clash.InterfaceUpdateListener
import app.clashparty.core.clash.NetworkInterface as ClashNetworkInterface
import app.clashparty.core.clash.NetworkInterfaceIterator
import app.clashparty.core.clash.PlatformInterface
import app.clashparty.core.clash.RoutePrefixIterator
import app.clashparty.core.clash.StringIterator
import app.clashparty.core.clash.TunOptions
import java.io.IOException
import java.net.Inet4Address
import java.net.Inet6Address
import java.net.InetAddress
import java.net.NetworkInterface as JavaNetworkInterface
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap

/**
 * Compile-time adapter spike for the ProjectClash gomobile API.
 *
 * It is intentionally not wired into ClashVpnService yet. The existing app still packages
 * libmihomo-android; switching runtimes is a separate atomic migration after device testing.
 */
internal class ProjectClashPlatformAdapter(
    private val vpnService: VpnService
) : PlatformInterface {
    private val connectivity =
        vpnService.getSystemService(ConnectivityManager::class.java)

    private val monitorCallbacks =
        ConcurrentHashMap<InterfaceUpdateListener, ConnectivityManager.NetworkCallback>()

    @Volatile
    private var ownedTunFd: Int? = null

    override fun openTun(options: TunOptions): Int {
        check(ownedTunFd == null) { "A ProjectClash TUN descriptor is already open" }

        val builder = vpnService.Builder()
            .setSession("Clash Party")
            .setMtu(options.mtu)

        addPrefixes(options.inet4Address, builder, isAddress = true)
        addPrefixes(options.inet6Address, builder, isAddress = true)
        addDns(options, builder)

        if (options.autoRoute) {
            addPrefixes(options.inet4RouteAddress, builder, isAddress = false)
            addPrefixes(options.inet6RouteAddress, builder, isAddress = false)
            addExcludedPrefixes(options.inet4RouteExcludeAddress, builder)
            addExcludedPrefixes(options.inet6RouteExcludeAddress, builder)
        }

        if (options.strictRoute) {
            writeLog("strictRoute requested; Android VpnService route enforcement needs device-level verification")
        }

        val descriptor = builder.establish()
            ?: throw IOException("Android rejected the VPN interface (VpnService.Builder.establish returned null)")
        val fd = try {
            descriptor.detachFd()
        } finally {
            descriptor.close()
        }
        ownedTunFd = fd
        return fd
    }

    private fun addPrefixes(
        prefixes: RoutePrefixIterator,
        builder: VpnService.Builder,
        isAddress: Boolean
    ) {
        while (prefixes.hasNext()) {
            val prefix = prefixes.next()
            val address = InetAddress.getByName(prefix.address())
            if (isAddress) {
                builder.addAddress(address, prefix.prefix())
            } else {
                builder.addRoute(address, prefix.prefix())
            }
        }
    }

    private fun addExcludedPrefixes(
        prefixes: RoutePrefixIterator,
        builder: VpnService.Builder
    ) {
        while (prefixes.hasNext()) {
            val prefix = prefixes.next()
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                throw UnsupportedOperationException(
                    "This Android version cannot express excluded VPN routes safely (API 33+ required)"
                )
            }
            builder.excludeRoute(IpPrefix(InetAddress.getByName(prefix.address()), prefix.prefix()))
        }
    }

    private fun addDns(options: TunOptions, builder: VpnService.Builder) {
        val dns = options.getDNSServerAddress()?.value?.trim().orEmpty()
        if (dns.isNotEmpty()) {
            builder.addDnsServer(InetAddress.getByName(dns))
        }
    }

    override fun autoDetectInterfaceControl(fd: Int) {
        check(vpnService.protect(fd)) { "VpnService.protect($fd) failed" }
    }

    override fun usePlatformAutoDetectInterfaceControl(): Boolean = true

    override fun startDefaultInterfaceMonitor(listener: InterfaceUpdateListener) {
        closeDefaultInterfaceMonitor(listener)

        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) = publishDefaultInterface(network, listener)
            override fun onCapabilitiesChanged(
                network: Network,
                networkCapabilities: NetworkCapabilities
            ) = publishDefaultInterface(network, listener)
            override fun onLinkPropertiesChanged(
                network: Network,
                linkProperties: LinkProperties
            ) = publishDefaultInterface(network, listener)
            override fun onLost(network: Network) {
                publishNoDefaultInterface(listener)
                connectivity.activeNetwork?.let { publishDefaultInterface(it, listener) }
            }
        }

        monitorCallbacks[listener] = callback
        connectivity.registerDefaultNetworkCallback(callback)
        connectivity.activeNetwork?.let { publishDefaultInterface(it, listener) }
    }

    override fun closeDefaultInterfaceMonitor(listener: InterfaceUpdateListener) {
        val callback = monitorCallbacks.remove(listener) ?: return
        runCatching { connectivity.unregisterNetworkCallback(callback) }
    }

    private fun publishDefaultInterface(network: Network, listener: InterfaceUpdateListener) {
        val link = connectivity.getLinkProperties(network)
        val caps = connectivity.getNetworkCapabilities(network)
        if (link == null || caps == null) {
            publishNoDefaultInterface(listener)
            return
        }

        val name = link.interfaceName.orEmpty()
        val index = runCatching { JavaNetworkInterface.getByName(name)?.index ?: 0 }.getOrDefault(0)
        val addresses = link.linkAddresses.map { it.address }
        listener.updateDefaultInterface(
            name,
            index,
            !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED),
            false, // Android exposes no direct equivalent of Apple's Low Data Mode flag.
            addresses.any { it is Inet4Address },
            addresses.any { it is Inet6Address }
        )
    }

    private fun publishNoDefaultInterface(listener: InterfaceUpdateListener) {
        listener.updateDefaultInterface("", 0, false, false, false, false)
    }

    override fun getInterfaces(): NetworkInterfaceIterator {
        val activeName = connectivity.activeNetwork
            ?.let { connectivity.getLinkProperties(it)?.interfaceName }
        val enumeration = JavaNetworkInterface.getNetworkInterfaces()
            ?: return CoreNetworkInterfaceIterator(emptyList())
        val values = Collections.list(enumeration)
            .mapNotNull { networkInterface ->
                runCatching { toCoreInterface(networkInterface, activeName) }.getOrNull()
            }
        return CoreNetworkInterfaceIterator(values)
    }

    private fun toCoreInterface(
        source: JavaNetworkInterface,
        defaultName: String?
    ): ClashNetworkInterface {
        val result = ClashNetworkInterface()
        result.setIndex(source.getIndex())
        result.setName(source.getName())
        result.setMTU(runCatching { source.getMTU() }.getOrDefault(0))
        result.setType(0) // Interface type enum is intentionally left unknown until mapped to the pinned core.
        result.setMetered(source.name == defaultName &&
            connectivity.activeNetwork?.let {
                connectivity.getNetworkCapabilities(it)
                    ?.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) == false
            } == true)

        var flags = FLAG_AVAILABLE
        if (runCatching { source.isUp }.getOrDefault(false)) {
            flags = flags or FLAG_UP or FLAG_RUNNING
        }
        if (runCatching { source.isLoopback }.getOrDefault(false)) flags = flags or FLAG_LOOPBACK
        if (runCatching { source.isPointToPoint }.getOrDefault(false)) flags = flags or FLAG_POINT_TO_POINT
        if (runCatching { source.supportsMulticast() }.getOrDefault(false)) flags = flags or FLAG_MULTICAST
        if (source.name == defaultName) flags = flags or FLAG_DEFAULT
        if (source.name.startsWith("tun", ignoreCase = true)) flags = flags or FLAG_OWN_TUNNEL
        result.setFlags(flags)
        result.setAddresses(CoreStringIterator(
            source.interfaceAddresses.map { it.address.hostAddress.orEmpty() + "/" + it.networkPrefixLength }
        ))
        return result
    }

    override fun underNetworkExtension(): Boolean = false

    override fun writeLog(message: String) {
        Log.i(TAG, message)
    }

    /**
     * Called by the owning service after BoxService.close(). The core receives a duplicated
     * descriptor, while this adapter retains the original until service teardown.
     */
    fun closeOwnedTunnelDescriptor() {
        val fd = ownedTunFd ?: return
        ownedTunFd = null
        runCatching { ParcelFileDescriptor.adoptFd(fd).close() }
    }

    private class CoreStringIterator(private val values: List<String>) : StringIterator {
        private var index = 0
        override fun hasNext(): Boolean = index < values.size
        override fun len(): Int = values.size - index
        override fun next(): String = values[index++]
    }

    private class CoreNetworkInterfaceIterator(
        private val values: List<ClashNetworkInterface>
    ) : NetworkInterfaceIterator {
        private var index = 0
        override fun hasNext(): Boolean = index < values.size
        override fun len(): Int = values.size - index
        override fun next(): ClashNetworkInterface = values[index++]
    }

    private companion object {
        const val TAG = "ClashPartyCore"
        const val FLAG_UP = 1
        const val FLAG_LOOPBACK = 8
        const val FLAG_POINT_TO_POINT = 16
        const val FLAG_RUNNING = 64
        const val FLAG_MULTICAST = 4096
        const val FLAG_AVAILABLE = 1 shl 8
        const val FLAG_DEFAULT = 1 shl 9
        const val FLAG_OWN_TUNNEL = 1 shl 10
    }
}
