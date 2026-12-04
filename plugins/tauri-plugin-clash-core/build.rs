const COMMANDS: &[&str] = &[
    "get_runtime_info",
    "request_vpn_permission",
    "start_vpn",
    "stop_vpn",
    "get_vpn_status",
    "invoke_action",
    "validate_config",
    "get_logs",
    "fetch_subscription",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
