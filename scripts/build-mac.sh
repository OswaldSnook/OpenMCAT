#!/bin/bash
# Builds dist/OpenMCAT.app and dist/OpenMCAT.dmg.
# Set OUT to build somewhere else, for example while the app in dist is open.
# Set SIGN_ID to a "Developer ID Application" identity to sign for other people's Macs. Without it the app is signed for local use.
set -e
cd "$(dirname "$0")/.."
VERSION=$(bun -p 'require("./package.json").version') OUT=${OUT:-dist}; APP=$OUT/OpenMCAT.app; C=$APP/Contents; SIGN=${SIGN_ID:--}
command -v swiftc >/dev/null || { echo "Install Apple's command line tools first: xcode-select --install"; exit 1; }
rm -rf "$APP" "$OUT/OpenMCAT.dmg"; mkdir -p "$C/MacOS" "$C/Resources/web" "$C/Resources/bin" "$C/Resources/python"

echo "1/2 Building the interface, server, library, window and icon"
LOG=$(mktemp -d); JOBS=()
job() { local n=$1; shift; ( set -e; "$@" ) >"$LOG/$n" 2>&1 & JOBS+=("$n:$!"); }
interface() { bunx vite build web --logLevel error; cp -R web/dist "$C/Resources/web/dist"; }
server() { bun build --compile --minify --external @aws-sdk/client-s3 server/index.ts --outfile "$C/MacOS/openmcat-server"; }
library() { bun scripts/make-seed.ts data "$C/Resources/seed"; }
window() { swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos14.0" ${SWIFT_FLAGS:-} mac/main.swift mac/update.swift -o "$C/MacOS/OpenMCAT"; }
pycairo() { bash scripts/build-pycairo.sh; cp -R python/wheels "$C/Resources/python/wheels"; } # Lets animations install on any Mac
icon() { I="$LOG/OpenMCAT.iconset"; mkdir -p "$I"; swiftc mac/icon.swift -o "$LOG/draw"; "$LOG/draw" web/public/icon.svg "$I"; iconutil -c icns "$I" -o "$C/Resources/OpenMCAT.icns"; }
UV=$(command -v uv || true); for n in interface server library window icon ${UV:+pycairo}; do job $n $n; done
cp python/omc.py "$C/Resources/python/"; mkdir -p "$C/Resources/python/scenes"; cp python/scenes/*.py "$C/Resources/python/scenes/"
[ -n "$UV" ] && cp -L "$UV" "$C/Resources/bin/uv"
BAD=; for j in "${JOBS[@]}"; do wait "${j#*:}" || { BAD=1; echo "Failed: ${j%%:*}"; cat "$LOG/${j%%:*}"; }; done
[ -z "$BAD" ] || exit 1
cat "$LOG/library"
cat > "$C/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>OpenMCAT</string><key>CFBundleDisplayName</key><string>OpenMCAT</string>
<key>CFBundleIdentifier</key><string>app.openmcat.mac</string><key>CFBundleExecutable</key><string>OpenMCAT</string>
<key>CFBundleIconFile</key><string>OpenMCAT</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$VERSION</string><key>CFBundleVersion</key><string>$VERSION</string>
<key>OpenMCATUpdates</key><true/>
<key>LSMinimumSystemVersion</key><string>14.0</string><key>LSApplicationCategoryType</key><string>public.app-category.education</string>
<key>NSHighResolutionCapable</key><true/><key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSCameraUsageDescription</key><string>OpenMCAT uses the camera to photograph your handwritten notes.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
<key>NSHumanReadableCopyright</key><string>By Oswald Snook. Textbooks by OpenStax, CC BY-NC-SA 4.0. Articles by Wikipedia contributors, CC BY-SA 4.0. Not affiliated with the AAMC.</string>
</dict></plist>
P
echo "2/2 Signing and disk image"
RT=(); [ "$SIGN" != "-" ] && RT=(--options runtime --timestamp)
rm -f "$C"/MacOS/*.map "$C"/Resources/seed/*-shm "$C"/Resources/seed/*-wal; chmod -R u+w "$APP"; xattr -cr "$APP"
[ -f "$C/Resources/bin/uv" ] && codesign --force "${RT[@]}" -s "$SIGN" "$C/Resources/bin/uv"
codesign --force "${RT[@]}" --entitlements mac/entitlements.plist -s "$SIGN" "$C/MacOS/openmcat-server"
codesign --force "${RT[@]}" --entitlements mac/entitlements.plist -s "$SIGN" "$APP"
codesign --verify --deep --strict "$APP"
D=$(mktemp -d); cp -R "$APP" "$D/"; ln -s /Applications "$D/Applications"; hdiutil create -quiet -volname OpenMCAT -srcfolder "$D" -ov -format UDZO "$OUT/OpenMCAT.dmg"; rm -rf "$D"
du -sh "$APP" "$OUT/OpenMCAT.dmg"
