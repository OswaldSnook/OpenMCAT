#!/bin/bash
# Publishes the version in package.json as a GitHub release. The app finds it there and updates itself.
# Runs every check first, and shows the release only once its files are uploaded and match.
set -e
cd "$(dirname "$0")/.."
OWNER=OswaldSnook REPO=$OWNER/OpenMCAT V=$(bun -p 'require("./package.json").version') ARCH=$(uname -m); TAG=v$V OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
stop() { echo "$1"; exit 1; }
GH_TOKEN=$(gh auth token --hostname github.com --user $OWNER) || stop "Sign in to GitHub as $OWNER first: gh auth login"; export GH_TOKEN
[ -z "$(git status --porcelain)" ] || stop "Commit your changes first."
[ "$(git branch --show-current)" = main ] || stop "Switch to main first."
gh release view "$TAG" -R $REPO >/dev/null 2>&1 && stop "$TAG is already released. Raise the version in package.json."
awk -v h="## $V" '$0==h{on=1;next} /^## /{on=0} on' CHANGELOG.md > "$OUT/notes.md"; grep -q . "$OUT/notes.md" || stop "Add a \"## $V\" section to CHANGELOG.md."

echo "Checking"; bunx tsc --noEmit & T=$!; bun test tests >"$OUT/tests" 2>&1 & U=$!
wait $T || stop "The type check failed."; wait $U || { tail -30 "$OUT/tests"; stop "The tests failed."; }
echo "Building $V"; OUT="$OUT" bash scripts/build-mac.sh
N=OpenMCAT-$V-$ARCH; mv "$OUT/OpenMCAT.dmg" "$OUT/$N.dmg"; ditto -c -k --keepParent "$OUT/OpenMCAT.app" "$OUT/$N.zip"

echo "Publishing"; git push -q origin main
git rev-parse -q --verify "refs/tags/$TAG" >/dev/null || git tag -a "$TAG" -m "OpenMCAT $V"; [ "$(git rev-list -n1 "$TAG")" = "$(git rev-parse HEAD)" ] || stop "$TAG points at another commit."
git push -q origin "$TAG"
gh release create "$TAG" -R $REPO --verify-tag --draft --title "OpenMCAT $V" --notes-file "$OUT/notes.md" "$OUT/$N.dmg" "$OUT/$N.zip" >/dev/null
for f in "$N.dmg" "$N.zip"; do
  [ "$(gh release view "$TAG" -R $REPO --json assets -q ".assets[]|select(.name==\"$f\").digest")" = "sha256:$(shasum -a 256 "$OUT/$f" | cut -d' ' -f1)" ] || stop "$f did not upload correctly. The release is still a draft."
done
gh release edit "$TAG" -R $REPO --draft=false --latest
