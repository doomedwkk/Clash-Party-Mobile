use serde::de::DeserializeOwned;
use tauri::{plugin::{PluginApi, PluginHandle}, AppHandle, Runtime};
use crate::RuntimeInfo;
#[cfg(target_os = "ios")] tauri::ios_plugin_binding!(init_plugin_clash_core);
pub fn init<R: Runtime, C: DeserializeOwned>(_app: &AppHandle<R>, api: PluginApi<R, C>) -> crate::Result<ClashCore<R>> {
    #[cfg(target_os = "android")]
    let handle = api.register_android_plugin("org.doomedwkk.clashpartymobile.clashcore", "ClashCorePlugin")?;
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_clash_core)?;
    Ok(ClashCore(handle))
}
pub struct ClashCore<R: Runtime>(PluginHandle<R>);
impl<R: Runtime> ClashCore<R> {
    pub fn get_runtime_info(&self) -> crate::Result<RuntimeInfo> {
        self.0.run_mobile_plugin("runtimeInfo", ()).map_err(Into::into)
    }
}
