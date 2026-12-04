import fs from 'node:fs'
import assert from 'node:assert/strict'

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')
const rustCommands = read('../plugins/tauri-plugin-clash-core/src/commands.rs')
const rustMobile = read('../plugins/tauri-plugin-clash-core/src/mobile.rs')
const permissionSet = read('../plugins/tauri-plugin-clash-core/permissions/default.toml')
const buildRs = read('../plugins/tauri-plugin-clash-core/build.rs')
const kotlin = read('../plugins/tauri-plugin-clash-core/android/src/main/java/org/doomedwkk/clashpartymobile/clashcore/ClashCorePlugin.kt')
const swift = read('../plugins/tauri-plugin-clash-core/ios/Sources/ClashCorePlugin.swift')
const frontend = read('../src/App.tsx')

const commands = [
  ['get_runtime_info', 'runtimeInfo'],
  ['request_vpn_permission', 'requestVpnPermission'],
  ['start_vpn', 'startVpn'],
  ['stop_vpn', 'stopVpn'],
  ['get_vpn_status', 'getVpnStatus'],
  ['invoke_action', 'invokeAction'],
  ['validate_config', 'validateConfig'],
  ['get_logs', 'getLogs'],
]

for (const [rustName, nativeName] of commands) {
  assert.match(rustCommands, new RegExp('fn\\s+' + rustName + '\\b'), `missing Rust command: ${rustName}`)
  assert.ok(buildRs.includes(`"${rustName}"`), `missing generated permission command: ${rustName}`)
  assert.ok(permissionSet.includes(`allow-${rustName.replaceAll('_', '-')}`), `missing frontend permission: ${rustName}`)
  assert.ok(rustMobile.includes(`run_mobile_plugin("${nativeName}"`), `missing Rust-to-native method mapping: ${nativeName}`)
  assert.match(kotlin, new RegExp('fun\\s+' + nativeName + '\\s*\\('), `missing Android method: ${nativeName}`)
  assert.match(swift, new RegExp('func\\s+' + nativeName + '\\s*\\('), `missing iOS method: ${nativeName}`)
  assert.ok(frontend.includes(`plugin:clash-core|${rustName}`), `frontend does not call command: ${rustName}`)
}

console.log(`Verified ${commands.length} native bridge commands across frontend, Rust, permissions, Kotlin, and Swift.`)

const mihomoRuntime = read('../plugins/tauri-plugin-clash-core/android/src/main/java/org/doomedwkk/clashpartymobile/clashcore/MihomoRuntime.kt')
const vpnService = read('../plugins/tauri-plugin-clash-core/android/src/main/java/org/doomedwkk/clashpartymobile/clashcore/ClashVpnService.kt')
assert.match(mihomoRuntime, /@Synchronized\\s+fun\\s+ensureReady/, 'native Mihomo load gate must be synchronized')
assert.match(vpnService, /ioScope\\.launch\\s*\\{\\s*establishTunnel\\(generation\\)\\s*\\}/, 'TUN establishment must run off the main thread')
assert.match(vpnService, /startupGeneration\\.incrementAndGet\\(\\)/, 'stop/revoke must invalidate in-flight startup callbacks')
assert.match(vpnService, /Os\\.close\\(detachedFd\\)/, 'failed TUN startup must close a detached descriptor')
