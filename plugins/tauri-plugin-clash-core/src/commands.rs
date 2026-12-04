use tauri::{command, AppHandle, Runtime};

use crate::{
    models::{
        AcceptedResult, ActionResult, ConfigValidationResult, LogsResult, PermissionResult, SubscriptionArgs, SubscriptionResult,
        RuntimeInfo, VpnStatus,
    },
    ClashCoreExt, Result,
};

#[command]
pub(crate) async fn get_runtime_info<R: Runtime>(app: AppHandle<R>) -> Result<RuntimeInfo> {
    app.clash_core().get_runtime_info()
}

#[command]
pub(crate) async fn request_vpn_permission<R: Runtime>(app: AppHandle<R>) -> Result<PermissionResult> {
    app.clash_core().request_vpn_permission()
}

#[command]
pub(crate) async fn start_vpn<R: Runtime>(app: AppHandle<R>, config: String) -> Result<AcceptedResult> {
    app.clash_core().start_vpn(config)
}

#[command]
pub(crate) async fn stop_vpn<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.clash_core().stop_vpn()
}

#[command]
pub(crate) async fn get_vpn_status<R: Runtime>(app: AppHandle<R>) -> Result<VpnStatus> {
    app.clash_core().get_vpn_status()
}

#[command]
pub(crate) async fn invoke_action<R: Runtime>(
    app: AppHandle<R>,
    method: String,
    data: String,
) -> Result<ActionResult> {
    app.clash_core().invoke_action(method, data)
}

#[command]
pub(crate) async fn validate_config<R: Runtime>(
    app: AppHandle<R>,
    config: String,
) -> Result<ConfigValidationResult> {
    app.clash_core().validate_config(config)
}

#[command]
pub(crate) async fn get_logs<R: Runtime>(app: AppHandle<R>) -> Result<LogsResult> {
    app.clash_core().get_logs()
}

#[command]
pub(crate) async fn fetch_subscription<R: Runtime>(
    app: AppHandle<R>,
    url: String,
) -> Result<SubscriptionResult> {
    app.clash_core().fetch_subscription(url)
}
