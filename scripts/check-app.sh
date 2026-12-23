#!/bin/bash
# Tries a built app the way a new student's Mac would: check-app.sh <app> <arm64|x86_64>
# Starts its server with an empty home folder and no programming tools, checks the lock, then installs animations and draws with them.
set -e
C=$1/Contents A=$2 PORT=$([ "$2" = arm64 ] && echo 4841 || echo 4842); T=$(cd "$(mktemp -d)" && pwd -P); mkdir "$T/home" "$T/data"; P=
trap '[ -z "$P" ] || { kill $P; wait $P; } 2>/dev/null; rm -rf "$T"' EXIT; bad() { echo "$A: $1"; tail -15 "$T/log"; exit 1; }
arch -"$A" /usr/bin/true 2>/dev/null || { echo "$A: this Mac cannot run it (softwareupdate --install-rosetta)"; exit 1; }
CLEAN='(version 1)(allow default)(deny file-read* (subpath "/opt/homebrew") (subpath "/usr/local/bin") (subpath "/Library/Developer") (subpath "/Applications/Xcode.app"))'
AS=(env -i HOME="$T/home" TMPDIR="$T" PATH=/usr/bin:/bin:/usr/sbin:/sbin OPENMCAT_ROOT="$C/Resources" OPENMCAT_DATA="$T/data" OPENMCAT_KEY=check PORT=$PORT PYTHONPATH="$C/Resources/python" /usr/bin/arch -"$A" /usr/bin/sandbox-exec -p "$CLEAN")
lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null && { echo "$A: port $PORT is in use, so this would test the wrong program"; exit 1; }
"${AS[@]}" "$C/MacOS/openmcat-server" >"$T/log" 2>&1 & P=$!
api() { curl -s -m 10 -H "x-openmcat-key: check" -H "content-type: application/json" "$@"; }; U=http://127.0.0.1:$PORT
for i in $(seq 120); do curl -s -o /dev/null $U/ && break; sleep .25; done
[ "$(curl -s -o /dev/null -w '%{http_code}' $U/api/state)" = 403 ] || bad "the server answers without its key"
[ "$(api -o /dev/null -w '%{http_code}' $U/api/today)" = 200 ] || bad "the server does not answer"
api -d '{}' -o /dev/null $U/api/setup/animations; for i in $(seq 180); do api $U/api/setup | grep -q '"busy":true' || break; sleep 1; done
api $U/api/setup | grep -q '"animations":{"installed":true' || bad "animations did not install"
cd "$T"; "${AS[@]}" "$T/data/python/.venv/bin/python" -m manim render -r 320,180 --fps 10 --disable_caching --progress_bar none --media_dir "$T/m" -o out "$C/Resources/python/scenes/titration.py" Titration >"$T/log" 2>&1 || bad "an animation could not be drawn"
[ -n "$(find "$T/m" -name 'out*.mp4' -size +5k)" ] || bad "the animation is empty"
echo "$A: starts, is locked, and draws a new animation"
