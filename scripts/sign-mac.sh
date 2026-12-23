#!/bin/bash
# Signs a built app: sign-mac.sh <app>. SIGN_ID names a "Developer ID Application" identity; without it the app is signed for local use.
set -e
cd "$(dirname "$0")/.."
APP=$1 C=$1/Contents SIGN=${SIGN_ID:--} RT=(); [ "$SIGN" != "-" ] && RT=(--options runtime --timestamp)
chmod -R u+w "$APP"; xattr -cr "$APP"
[ -f "$C/Resources/bin/uv" ] && codesign --force "${RT[@]}" -s "$SIGN" "$C/Resources/bin/uv"
codesign --force "${RT[@]}" --entitlements mac/entitlements.plist -s "$SIGN" "$C/MacOS/openmcat-server"
codesign --force "${RT[@]}" --entitlements mac/entitlements.plist -s "$SIGN" "$APP"
codesign --verify --deep --strict "$APP"
