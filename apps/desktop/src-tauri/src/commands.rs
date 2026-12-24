/// Returns the application version string.
/// Keep commands minimal — business logic stays in the API.
#[tauri::command]
pub fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
