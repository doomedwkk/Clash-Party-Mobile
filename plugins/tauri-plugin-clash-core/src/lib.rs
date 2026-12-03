use tauri::{plugin::Builder, Manager, Runtime};
pub use models::RuntimeInfo;
#[cfg(desktop)] mod desktop;
#[cfg(mobile)] mod mobile;
mod commands; mod error; mod models;
pub use error::{Error, Result};
#[cfg(desktop)] use desktop::ClashCore;
#[cfg(mobile)] use mobile::ClashCore;
pub trait ClashCoreExt<R: Runtime> { fn clash_core(&self) -> &ClashCore<R>; }
impl<R: Runtime, T: Manager<R>> ClashCoreExt<R> for T {
    fn clash_core(&self) -> &ClashCore<R> { self.state::<ClashCore<R>>().inner() }
}
pub fn init<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    Builder::new("clash-core")
        .invoke_handler(tauri::generate_handler![commands::get_runtime_info])
        .setup(|app, api| {
            #[cfg(mobile)] let state = mobile::init(app, api)?;
            #[cfg(desktop)] let state = desktop::init(app, api)?;
            app.manage(state); Ok(())
        }).build()
}
