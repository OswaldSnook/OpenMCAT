#!/bin/bash
# Publishes the version in package.json as a GitHub release. The app finds it there and updates itself.
# Runs every check first, and shows the release only once its files are uploaded and match.
set -e
cd "$(dirname "$0")/.."
OWNER=OswaldSnook REPO=$OWNER/OpenMCAT V=$(bun -p 'require("./package.json").version'); TAG=v$V OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
stop() { echo "$1"; exit 1; }
GH_TOKEN=$(gh auth token --hostname github.com --user $OWNER) || stop "Sign in to GitHub as $OWNER first: gh auth login"; export GH_TOKEN
[ -z "$(git status --porcelain)" ] || stop "Commit your changes first."
[ "$(git branch --show-current)" = main ] || stop "Switch to main first."
gh release view "$TAG" -R $REPO >/dev/null 2>&1 && stop "$TAG is already released. Raise the version in package.json."
awk -v h="## $V" '$0==h{on=1;next} /^## /{on=0} on' CHANGELOG.md > "$OUT/notes.md"; grep -q . "$OUT/notes.md" || stop "Add a \"## $V\" section to CHANGELOG.md."

echo "Checking"; bunx tsc --noEmit & T=$!; bun test tests >"$OUT/tests" 2>&1 & U=$!
wait $T || stop "The type check failed."; wait $U || { tail -30 "$OUT/tests"; stop "The tests failed."; }
echo "Building $V"; UNIVERSAL=1 OUT="$OUT" bash scripts/build-mac.sh
# One disk image for every Mac, under a name that never changes. Updates fetch a smaller zip made for one kind of Mac.
FILES=(OpenMCAT.dmg)
for a in arm64 x86_64; do
  mkdir "$OUT/$a"; ditto --arch $a "$OUT/OpenMCAT.app" "$OUT/$a/OpenMCAT.app"; rm "$OUT/$a/OpenMCAT.app"/Contents/Resources/python/wheels/*_"$([ $a = arm64 ] && echo x86_64 || echo arm64)".whl
  bash scripts/sign-mac.sh "$OUT/$a/OpenMCAT.app"; ditto -c -k --keepParent "$OUT/$a/OpenMCAT.app" "$OUT/OpenMCAT-$V-$a.zip"; FILES+=("OpenMCAT-$V-$a.zip")
done

echo "Trying it as a new student would"; PIDS=(); for a in arm64 x86_64; do bash scripts/check-app.sh "$OUT/$a/OpenMCAT.app" $a & PIDS+=($!); done; OK=1; for p in "${PIDS[@]}"; do wait $p || OK=; done; [ -n "$OK" ] || stop "The app is not ready. Nothing was published."

echo "Publishing"; git push -q origin main
git rev-parse -q --verify "refs/tags/$TAG" >/dev/null || git tag -a "$TAG" -m "OpenMCAT $V"; [ "$(git rev-list -n1 "$TAG")" = "$(git rev-parse HEAD)" ] || stop "$TAG points at another commit."
git push -q origin "$TAG"
gh release create "$TAG" -R $REPO --verify-tag --draft --title "OpenMCAT $V" --notes-file "$OUT/notes.md" "${FILES[@]/#/$OUT/}" >/dev/null
for f in "${FILES[@]}"; do
  [ "$(gh release view "$TAG" -R $REPO --json assets -q ".assets[]|select(.name==\"$f\").digest")" = "sha256:$(shasum -a 256 "$OUT/$f" | cut -d' ' -f1)" ] || stop "$f did not upload correctly. The release is still a draft."
done
gh release edit "$TAG" -R $REPO --draft=false --latest
