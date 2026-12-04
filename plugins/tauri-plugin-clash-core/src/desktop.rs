use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::{
    AcceptedResult, ActionResult, ConfigValidationResult, LogsResult, PermissionResult,
    RuntimeInfo, SubscriptionResult, VpnStatus,
};

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<ClashCore<R>> {
    Ok(ClashCore(std::marker::PhantomData))
}

pub struct ClashCore<R: Runtime>(std::marker::PhantomData<R>);

impl<R: Runtime> ClashCore<R> {
    pub fn get_runtime_info(&self) -> crate::Result<RuntimeInfo> {
        Ok(RuntimeInfo {
            platform: std::env::consts::OS.into(),
            os_version: "unknown".into(),
            architecture: std::env::consts::ARCH.into(),
            mihomo_embedded: false,
            vpn_tunnel_ready: false,
            status_message: "Desktop native runtime bridge is not connected.".into(),
        })
    }

    pub fn request_vpn_permission(&self) -> crate::Result<PermissionResult> {
        Ok(PermissionResult { granted: false })
    }

    pub fn start_vpn(&self, _config: String) -> crate::Result<AcceptedResult> {
        Ok(AcceptedResult { accepted: false })
    }

    pub fn stop_vpn(&self) -> crate::Result<()> { Ok(()) }

    pub fn get_vpn_status(&self) -> crate::Result<VpnStatus> {
        Ok(VpnStatus {
            running: false,
            starting: false,
            error: "VPN runtime is available on Android only.".into(),
        })
    }

    pub fn invoke_action(&self, _method: String, _data: String) -> crate::Result<ActionResult> {
        Ok(ActionResult {
            raw: r#"{"code":-1,"data":"Native Mihomo runtime is unavailable on this platform"}"#.into(),
        })
    }

    pub fn validate_config(&self, _config: String) -> crate::Result<ConfigValidationResult> {
        Ok(ConfigValidationResult {
            valid: false,
            message: "Native Mihomo validation is available on Android only.".into(),
        })
    }

    pub fn fetch_subscription(&self, url: String) -> crate::Result<SubscriptionResult> {
        Err(crate::Error::Io(std::io::Error::new(std::io::ErrorKind::Unsupported, format!("Native subscription fetch is unavailable on desktop for {url}"))))
    }

    pub fn get_logs(&self) -> crate::Result<LogsResult> {
        Ok(LogsResult { available: false, content: String::new(), path: String::new() })
    }
}
