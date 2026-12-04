package org.doomedwkk.clashpartymobile.clashcore

import io.github.oviron.libmihomo.Clash

/**
 * Single entry point for loading and validating the packaged libmihomo-android bridge.
 * Every command that touches the native facade must pass this ABI gate first.
 */
internal object MihomoRuntime {
    @Synchronized
    fun ensureReady(nativeLibraryDir: String): Int {
        if (!Clash.isLoaded()) {
            Clash.load(nativeLibraryDir)
        }
        Clash.assertReady()
        val actualAbi = Clash.bridgeABI()
        check(actualAbi == Clash.EXPECTED_BRIDGE_ABI) {
            "Mihomo bridge ABI mismatch: expected ${Clash.EXPECTED_BRIDGE_ABI}, got $actualAbi"
        }
        return actualAbi
    }
}
