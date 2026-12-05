use serde::de::DeserializeOwned;
use tauri::{plugin::{PluginApi, PluginHandle}, AppHandle, Runtime};

use crate::models::{
    AcceptedResult, ActionArgs, ActionResult, ConfigArgs, ConfigValidationResult, LogsResult,
    PermissionResult, RuntimeInfo, SubscriptionArgs, SubscriptionResult, VpnStatus,
};

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_clash_core);

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<ClashCore<R>> {
    #[cfg(target_os = "android")]
    let handle = api.register_android_plugin(
        "org.doomedwkk.clashpartymobile.clashcore",
        "ClashCorePlugin",
    )?;
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_clash_core)?;
    Ok(ClashCore(handle))
}

pub struct ClashCore<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> ClashCore<R> {
    pub fn get_runtime_info(&self) -> crate::Result<RuntimeInfo> {
        self.0.run_mobile_plugin("runtimeInfo", ()).map_err(Into::into)
    }

    pub fn request_vpn_permission(&self) -> crate::Result<PermissionResult> {
        self.0.run_mobile_plugin("requestVpnPermission", ()).map_err(Into::into)
    }

    pub fn start_vpn(&self, config: String) -> crate::Result<AcceptedResult> {
        self.0.run_mobile_plugin("startVpn", ConfigArgs { config }).map_err(Into::into)
    }

    pub fn stop_vpn(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("stopVpn", ()).map_err(Into::into)
    }

    pub fn get_vpn_status(&self) -> crate::Result<VpnStatus> {
        self.0.run_mobile_plugin("getVpnStatus", ()).map_err(Into::into)
    }

    pub fn invoke_action(&self, method: String, data: String) -> crate::Result<ActionResult> {
        self.0.run_mobile_plugin("invokeAction", ActionArgs { method, data }).map_err(Into::into)
    }

    pub fn validate_config(&self, config: String) -> crate::Result<ConfigValidationResult> {
        self.0.run_mobile_plugin("validateConfig", ConfigArgs { config }).map_err(Into::into)
    }

    pub fn fetch_subscription(&self, url: String) -> crate::Result<SubscriptionResult> {
        self.0.run_mobile_plugin("fetchSubscription", SubscriptionArgs { url }).map_err(Into::into)
    }

    pub fn get_logs(&self) -> crate::Result<LogsResult> {
        self.0.run_mobile_plugin("getLogs", ()).map_err(Into::into)
    }
}
