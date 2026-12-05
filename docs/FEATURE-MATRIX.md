# Desktop-to-mobile feature matrix

Status: **Partial** means a limited subset exists; **Planned** means a target only; **Investigating** means feasibility must be proven. Platform parity is not implied.

| Feature | Android | iOS | Notes |
|---|---|---|---|
| Dashboard / connection state | Planned | Planned | Mobile-first layout |
| Subscription/profile import | Partial | Partial | Local YAML/TXT import, local storage, editor, export; remote subscriptions and secure credential handling not implemented |
| Profile update | Planned | Planned | Error handling and rollback |
| Proxy list | Planned | Planned | Mihomo controller API |
| Proxy groups / selection | Planned | Planned | Mihomo controller API |
| Delay testing | Planned | Planned | Timeout behavior |
| Rule / Global / Direct modes | Planned | Planned | Core-supported modes |
| YAML configuration | Partial | Partial | Local text editing/import/export and YAML syntax/root-node validation; Mihomo semantic validation and secret protection not implemented |
| DNS settings | Planned | Planned | Supported core options only |
| Traffic statistics | Planned | Planned | Core counters |
| Connection/log view | Planned | Planned | Sensitive-data redaction |
| VPN tunnel | Investigating | Investigating | Android now targets the dedicated libmihomo-android JNI bridge and VpnService integration; AAR integrity verification is being added before native integration. iOS Packet Tunnel remains unimplemented. |
| TUN / advanced routing | Investigating | Investigating | Android TUN API contract documented; real descriptor ownership, socket protection, routing and device validation remain outstanding. |
| WebDAV backup | Investigating | Investigating | Threat model and secure storage |
| Smart Core | Investigating | Investigating | Desktop implementation may not transfer |

A feature is not complete merely because it appears in this table.
