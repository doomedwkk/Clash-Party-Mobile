use serde::{Deserialize, Serialize};
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    pub platform: String, pub os_version: String, pub architecture: String,
    pub mihomo_embedded: bool, pub vpn_tunnel_ready: bool, pub status_message: String,
}
