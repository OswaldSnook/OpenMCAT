#!/bin/bash
# Opens a separate copy of the app with its own data. Your own study data is never touched.
#   demo.sh          six weeks of made-up study history, made again each time
#   demo.sh update   puts the newest build in the demo and keeps its data
#   demo.sh fresh    an empty app, as after a first install, emptied each time
set -e
cd "$(dirname "$0")/.."
MODE=${1:-demo} SRC=${SRC:-dist/OpenMCAT.app} NAME=Demo ID=app.openmcat.demo
[ "$MODE" = fresh ] && NAME=Fresh ID=app.openmcat.fresh
APP="dist/OpenMCAT $NAME.app" DATA="$HOME/Library/Application Support/OpenMCAT $NAME"
[ -d "$SRC" ] || { echo "Build the app first: bun run build:mac"; exit 1; }
if pgrep -f "OpenMCAT $NAME.app/Contents/MacOS/OpenMCAT$" >/dev/null; then echo "Quit the open OpenMCAT $NAME first, then run this again."; exit 1; fi
if [ "$MODE" = demo ]; then OPENMCAT_DATA="$DATA" bun scripts/demo/make.ts
elif [ "$MODE" = fresh ]; then
  # Only ever empties a folder this script made
  if [ -d "$DATA" ] && [ ! -f "$DATA/.openmcat-fresh" ]; then echo "$DATA was not made by this script, so it was left alone."; exit 1; fi
  rm -rf "$DATA" "$HOME/Library/WebKit/$ID" "$HOME/Library/Caches/$ID" "$HOME/Library/HTTPStorages/$ID"; defaults delete $ID 2>/dev/null || true
  mkdir -p "$DATA"; touch "$DATA/.openmcat-fresh"
fi
rm -rf "$APP"; cp -Rc "$SRC" "$APP" 2>/dev/null || cp -R "$SRC" "$APP"
P="$APP/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string $ID "$P"
plutil -replace OpenMCATUpdates -bool NO "$P" # Only the real app updates itself
plutil -replace LSEnvironment -json "{\"OPENMCAT_DATA\":\"$DATA\"}" "$P"
codesign --force --entitlements mac/entitlements.plist -s - "$APP" 2>/dev/null
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$PWD/$APP"
[ -n "$NO_OPEN" ] || open "$APP"
