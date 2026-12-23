#!/bin/bash
# Installs the newest OpenMCAT, or updates it: curl -fsSL https://raw.githubusercontent.com/OswaldSnook/OpenMCAT/main/scripts/install.sh | bash
# Downloads from the GitHub releases, checks the download, and puts the app in Applications. It needs no password and changes nothing else.
main() {
  set -euo pipefail
  local repo=OswaldSnook/OpenMCAT arch v name want i
  dir="" stage="" to="" # Not local: the clean-up runs after this function has ended
  # However it ends, a copy that was set aside goes back unless the new one is in place
  tidy() { [ -n "$stage" ] && [ -e "$stage/old.app" ] && [ ! -e "$to/OpenMCAT.app" ] && ! mv "$stage/old.app" "$to/OpenMCAT.app" && { echo "Your earlier copy is in $stage/old.app" >&2; stage=; }; rm -rf "$dir" ${stage:+"$stage"}; }
  stop() { echo "$1" >&2; exit 1; }
  [ "$(uname -s)" = Darwin ] || stop "OpenMCAT runs on Macs only."
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 14 ] || stop "OpenMCAT needs macOS 14 or later. This Mac has $(sw_vers -productVersion)."
  arch=$(uname -m); [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || true)" = 1 ] && arch=arm64
  dir=$(mktemp -d); trap tidy EXIT; trap 'exit 130' INT TERM HUP
  curl -fsSL -o "$dir/release.json" "https://api.github.com/repos/$repo/releases/latest" || stop "Could not reach GitHub. Check your internet connection, then try again."
  json() { plutil -extract "$1" raw -o - "$dir/release.json" 2>/dev/null; }
  v=$(json tag_name); v=${v#v}; [[ $v =~ ^[0-9]+(\.[0-9]+){1,3}$ ]] || stop "GitHub sent no usable version. Try again later."
  name=OpenMCAT-$v-$arch.zip; want=
  for i in 0 1 2 3 4 5 6 7 8 9; do [ "$(json "assets.$i.name")" = "$name" ] && want=$(json "assets.$i.digest"); done
  [[ ${want:-} =~ ^sha256:[0-9a-f]{64}$ ]] || stop "Version $v has no download for this Mac."
  echo "Downloading OpenMCAT $v"
  curl -fL --progress-bar -o "$dir/app.zip" "https://github.com/$repo/releases/download/v$v/$name" || stop "The download was cut off. Try again."
  [ "sha256:$(shasum -a 256 "$dir/app.zip" | cut -d' ' -f1)" = "$want" ] || stop "The download was damaged on the way, so nothing was installed. Try again."
  to=${OPENMCAT_INSTALL_DIR:-/Applications}; [ -w "$to" ] || to=$HOME/Applications; mkdir -p "$to"
  if pgrep -f "^$to/OpenMCAT.app/Contents/MacOS/OpenMCAT$" >/dev/null; then stop "OpenMCAT is open. Quit it, then run this again."; fi
  stage=$(mktemp -d "$to/.openmcat-XXXXXX"); ditto -xk "$dir/app.zip" "$stage"
  codesign --verify --deep --strict "$stage/OpenMCAT.app" 2>/dev/null || stop "The download's signature is broken, so nothing was installed."
  if [ -e "$to/OpenMCAT.app" ]; then
    [ "$(plutil -extract CFBundleIdentifier raw "$to/OpenMCAT.app/Contents/Info.plist" 2>/dev/null)" = app.openmcat.mac ] || stop "There is another app named OpenMCAT in $to. Move it, then run this again."
    mv "$to/OpenMCAT.app" "$stage/old.app"
  fi
  mv "$stage/OpenMCAT.app" "$to/OpenMCAT.app" || stop "OpenMCAT could not be put in $to."
  echo "OpenMCAT $v is in $to. Your study data was not touched."
  [ -n "${OPENMCAT_NO_OPEN:-}" ] || open "$to/OpenMCAT.app"
}
main # Nothing runs until the whole script has arrived
