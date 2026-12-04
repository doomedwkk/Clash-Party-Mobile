#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK_URL="https://github.com/ProjectClash/Clash/releases/download/v1.19.34-clash.3/Clash.xcframework.zip"
SDK_SHA256="0d0b5425da5fc2a079c79f0ceef83e40a52062d12acee444b9f7a2c009df00e7"
WORK_DIR="${RUNNER_TEMP:-$(mktemp -d)}/clash-ios-sdk-check"
mkdir -p "$WORK_DIR"

echo "== Build pinned Packet Tunnel adapter package =="
swift build --package-path "$ROOT/plugins/tauri-plugin-clash-core/ios/PacketTunnelSupport"

echo "== Download pinned ProjectClash Apple SDK =="
curl --fail --location --retry 3 --retry-delay 2 "$SDK_URL" -o "$WORK_DIR/Clash.xcframework.zip"
echo "$SDK_SHA256  $WORK_DIR/Clash.xcframework.zip" | shasum -a 256 -c -

echo "== Verify required XCFramework slices and headers =="
unzip -q "$WORK_DIR/Clash.xcframework.zip" -d "$WORK_DIR"
FRAMEWORK="$(find "$WORK_DIR" -maxdepth 3 -type d -name Clash.xcframework -print -quit)"
test -n "$FRAMEWORK"
for slice in ios-arm64 ios-arm64_x86_64-simulator; do
  test -f "$FRAMEWORK/$slice/Clash.framework/Clash" || {
    echo "Missing core binary slice: $slice" >&2
    exit 1
  }
  for header in Clash.h Clash.objc.h Universe.objc.h ref.h; do
    test -f "$FRAMEWORK/$slice/Clash.framework/Headers/$header" || {
      echo "Missing $header in $slice" >&2
      exit 1
    }
  done
done

echo "Verified pinned SDK checksum, iOS device/simulator slices, and public headers."
