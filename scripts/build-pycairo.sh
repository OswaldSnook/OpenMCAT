#!/bin/bash
# Builds pycairo with Cairo inside it, into python/wheels.
# Manim needs pycairo, which has no ready-made Mac version. Without this, installing animations only works on Macs set up for programming.
set -e
cd "$(dirname "$0")/.."
PYCAIRO=1.29.2 CAIRO=1.18.6 OUT=$PWD/python/wheels ARCH=$(uname -m); export MACOSX_DEPLOYMENT_TARGET=14.0
ls "$OUT"/pycairo-$PYCAIRO-*_"$ARCH".whl >/dev/null 2>&1 && exit 0
for p in uv pkg-config; do command -v $p >/dev/null || { echo "Animations need uv and pkgconf: brew install uv pkgconf"; exit 1; }; done
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cd "$T"
get() { curl -fsSL -o "$1" "$2"; echo "$3  $1" | shasum -a 256 -c - >/dev/null || { echo "$1 does not match its checksum"; exit 1; }; }
get cairo.tar.xz https://cairographics.org/releases/cairo-$CAIRO.tar.xz 1c767308174337a74694da0f3ec069c271452163a1ef4540964c50c301f157d4
get pycairo.tar.gz https://files.pythonhosted.org/packages/bb/5e/19ab2572981a996ce96b853a189d2dcced40506b67d9555a7568457abcf2/pycairo-$PYCAIRO.tar.gz 3e69fff74fe64f5ba2dfa31f67c6bdf26413342574047437d2ac520d35e9a489
tar xf cairo.tar.xz
# Only what is built here may be used, never a copy from Homebrew. Cairo's own files name and check the versions of pixman and libpng.
export PKG_CONFIG_LIBDIR=$T/p/lib/pkgconfig PKG_CONFIG_PATH=
M=(uvx --from meson==1.13.1 --with ninja meson); OFF=(); for o in fontconfig freetype quartz xcb xlib tests lzo glib spectre symbol-lookup; do OFF+=("-D$o=disabled"); done
"${M[@]}" setup b cairo-$CAIRO --prefix="$T/p" --libdir=lib -Ddefault_library=static -Dbuildtype=release --force-fallback-for=pixman,libpng "${OFF[@]}"
"${M[@]}" install -C b
uv build --wheel --python 3.13 -o "$T/w" pycairo.tar.gz -C setup-args=-Dprefer_static=true
W=$(ls "$T"/w/*.whl); mkdir x; unzip -q "$W" -d x; SO=$(ls x/cairo/*.so)
if otool -L "$SO" | tail -n +2 | grep -v '^\s/usr/lib/\|^\s/System/'; then echo "pycairo still needs a library that students do not have"; exit 1; fi
mkdir -p "$OUT/licenses"; cp cairo-$CAIRO/COPYING* "$OUT/licenses/"; for d in pixman libpng; do cp "$(ls cairo-$CAIRO/subprojects/$d-*/{COPYING,LICENSE} 2>/dev/null | head -1)" "$OUT/licenses/$d.txt"; done
cp "$W" "$OUT/"; echo "Built $(basename "$W")"
