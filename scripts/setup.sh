#!/bin/bash
# Installs everything OpenMCAT needs. Safe to run again: finished steps are skipped.
set -e
cd "$(dirname "$0")/.."
command -v bun >/dev/null || { echo "Install Bun first: https://bun.sh"; exit 1; }
export OPENMCAT_DATA="$PWD/data" OPENMCAT_NO_SEED=1 # The starter library is built here. Your own study data lives elsewhere.
echo "1/4 Installing app packages"; bun install --silent

echo "2/4 Loading textbooks, articles and questions (a few minutes the first time)"
bun scripts/import-openstax.ts

echo "3/4 Installing Manim (the 3Blue1Brown animation library)"
if [ -x python/.venv/bin/manim ]; then echo "  already installed"
elif ! command -v uv >/dev/null; then echo "  skipped: install uv (https://docs.astral.sh/uv) and run this again to get animations"; SKIP=1
else
  if command -v brew >/dev/null; then for p in pkgconf; do brew list "$p" >/dev/null 2>&1 || { echo "  Animations need $p. Run: brew install pkgconf"; echo "  Then run this again."; exit 1; }; done; fi
  uv venv -q --python 3.13 python/.venv
  bash scripts/build-pycairo.sh >/dev/null
  uv pip install -q --python python/.venv/bin/python --no-index --find-links python/wheels --no-deps pycairo srt
  uv pip install -q --python python/.venv/bin/python --require-hashes --no-deps --only-binary :all: -r python/manim.lock
fi

echo "4/4 Rendering built-in animations"
[ -n "$SKIP" ] && echo "  skipped" || bun scripts/render-gallery.ts

echo; command -v codex >/dev/null || echo "For ChatGPT, install Codex in the app: Settings, Accounts"
command -v claude >/dev/null || echo "For Claude, install Claude Code in the app: Settings, Accounts"
echo "Done. Build the Mac app: bun run build:mac   Or use a browser: bun start, then open http://localhost:4600"
