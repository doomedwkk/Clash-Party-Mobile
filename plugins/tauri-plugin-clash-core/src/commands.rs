use tauri::{command, AppHandle, Runtime};
use crate::{ClashCoreExt, Result, RuntimeInfo};
#[command]
pub(crate) async fn get_runtime_info<R: Runtime>(app: AppHandle<R>) -> Result<RuntimeInfo> {
    app.clash_core().get_runtime_info()
}
