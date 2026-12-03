// swift-tools-version:5.5
import PackageDescription
let package = Package(
    name: "tauri-plugin-clash-core",
    platforms: [.iOS(.v15)],
    products: [.library(name: "tauri-plugin-clash-core", type: .static, targets: ["tauri-plugin-clash-core"])],
    dependencies: [.package(name: "Tauri", path: "../.tauri/tauri-api")],
    targets: [.target(name: "tauri-plugin-clash-core", dependencies: [.byName(name: "Tauri")], path: "Sources")]
)
