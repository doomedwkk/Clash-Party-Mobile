use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};
use crate::RuntimeInfo;
pub fn init<R: Runtime, C: DeserializeOwned>(_app: &AppHandle<R>, _api: PluginApi<R, C>) -> crate::Result<ClashCore<R>> {
    Ok(ClashCore(std::marker::PhantomData))
}
pub struct ClashCore<R: Runtime>(std::marker::PhantomData<R>);
impl<R: Runtime> ClashCore<R> {
    pub fn get_runtime_info(&self) -> crate::Result<RuntimeInfo> {
        Ok(RuntimeInfo { platform: std::env::consts::OS.into(), os_version: "unknown".into(),
            architecture: std::env::consts::ARCH.into(), mihomo_embedded: false, vpn_tunnel_ready: false,
            status_message: "Desktop native runtime bridge is not connected.".into() })
    }
}
