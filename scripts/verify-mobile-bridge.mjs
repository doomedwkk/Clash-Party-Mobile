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
  ['fetch_subscription', 'fetchSubscription'],
]

for (const [rustName, nativeName] of commands) {
  assert.ok(rustCommands.includes('fn ' + rustName), `missing Rust command: ${rustName}`)
  assert.ok(buildRs.includes(`"${rustName}"`), `missing generated permission command: ${rustName}`)
  assert.ok(permissionSet.includes(`allow-${rustName.replaceAll('_', '-')}`), `missing frontend permission: ${rustName}`)
  assert.ok(rustMobile.includes(`run_mobile_plugin("${nativeName}"`), `missing Rust-to-native method mapping: ${nativeName}`)
  assert.ok(kotlin.includes('fun ' + nativeName + '('), `missing Android method: ${nativeName}`)
  assert.ok(swift.includes('func ' + nativeName + '('), `missing iOS method: ${nativeName}`)
  assert.ok(frontend.includes(`plugin:clash-core|${rustName}`), `frontend does not call command: ${rustName}`)
}

assert.match(kotlin, /HttpURLConnection/, 'Android subscription download must use native HTTP networking')
assert.match(kotlin, /total <= 5 \* 1024 \* 1024/, 'Android subscription response must enforce the 5 MB cap')
assert.match(swift, /URLSession\.shared\.dataTask/, 'iOS subscription download must use native URLSession')
assert.match(swift, /data\.count <= 5 \* 1024 \* 1024/, 'iOS subscription response must enforce the 5 MB cap')
assert.match(frontend, /platform === 'android' \|\| platform === 'ios'/, 'both mobile platforms must use native subscription networking')
assert.match(frontend, /sourceUrl: url/, 'subscription source URL must be persisted')
assert.match(frontend, /async function updateSubscription\(/, 'subscription update action must exist')
assert.match(frontend, /clash-party-mobile-selected-profile/, 'selected profile ID must persist across app navigation/restarts')
assert.match(frontend, /profiles\.find\(item => item\.id === selectedProfileId\)/, 'VPN startup must use the selected profile rather than always taking the first')
assert.match(frontend, /iOS Packet Tunnel 尚未接入/, 'iOS UI must not imply that VPN startup is operational before the extension exists')




console.log(`Verified ${commands.length} native bridge commands across frontend, Rust, permissions, Kotlin, and Swift.`)

const mihomoRuntime = read('../plugins/tauri-plugin-clash-core/android/src/main/java/org/doomedwkk/clashpartymobile/clashcore/MihomoRuntime.kt')
const vpnService = read('../plugins/tauri-plugin-clash-core/android/src/main/java/org/doomedwkk/clashpartymobile/clashcore/ClashVpnService.kt')
assert.ok(vpnService.includes('getConnectionOwnerUid('), 'Android 10+ must resolve process ownership for process-name rules')
assert.ok(vpnService.includes('return "$ownerUid\\n$packageName"'), 'process resolver must return UID and package in mihomo bridge format')
assert.ok(vpnService.includes('parseSocketAddress(source)'), 'process resolver must parse the source socket tuple')
assert.match(frontend, /envelope\.Code/, 'frontend must accept the upstream Mihomo capitalized Code field')
assert.match(frontend, /envelope\.Data/, 'frontend must accept the upstream Mihomo capitalized Data field')
assert.match(kotlin, /optInt\("Code", envelope\.optInt\("code"/, 'Android config validation must accept upstream capitalized Code')
assert.match(kotlin, /optString\("Data", envelope\.optString\("data"/, 'Android config validation must accept upstream capitalized Data')
assert.match(vpnService, /optInt\("Code", envelope\.optInt\("code"/, 'Android log setup must accept upstream capitalized Code')
