#!/bin/bash
# Builds the two parts of Manim that have no ready-made Mac version, into python/wheels: pycairo with Cairo inside it, and srt.
# Without this, installing animations only works on Macs set up for programming.
set -e
cd "$(dirname "$0")/.."
PYCAIRO=1.29.2 SRT=3.5.3 CAIRO=1.18.6 OUT=$PWD/python/wheels ARCH=${ARCH:-$(uname -m)}; export MACOSX_DEPLOYMENT_TARGET=14.0
ls "$OUT"/pycairo-$PYCAIRO-*_"$ARCH".whl "$OUT"/srt-$SRT-*.whl >/dev/null 2>&1 && exit 0
for p in uv pkg-config; do command -v $p >/dev/null || { echo "Animations need uv and pkgconf: brew install uv pkgconf"; exit 1; }; done
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cd "$T"
get() { curl -fsSL -o "$1" "$2"; echo "$3  $1" | shasum -a 256 -c - >/dev/null || { echo "$1 does not match its checksum"; exit 1; }; }
get cairo.tar.xz https://cairographics.org/releases/cairo-$CAIRO.tar.xz 1c767308174337a74694da0f3ec069c271452163a1ef4540964c50c301f157d4
get pycairo.tar.gz https://files.pythonhosted.org/packages/bb/5e/19ab2572981a996ce96b853a189d2dcced40506b67d9555a7568457abcf2/pycairo-$PYCAIRO.tar.gz 3e69fff74fe64f5ba2dfa31f67c6bdf26413342574047437d2ac520d35e9a489
get srt.tar.gz https://files.pythonhosted.org/packages/66/b7/4a1bc231e0681ebf339337b0cd05b91dc6a0d701fa852bb812e244b7a030/srt-$SRT.tar.gz 4884315043a4f0740fd1f878ed6caa376ac06d70e135f306a6dc44632eed0cc0
tar xf cairo.tar.xz
# Building for the other kind of Mac runs every tool as that kind, through Rosetta
export UV_CACHE_DIR=$T/cache; PY=cpython-3.13-macos-$([ "$ARCH" = arm64 ] && echo aarch64 || echo x86_64)-none # Own cache: tools cached for the other kind of Mac must not be used
UV=(uv); if [ "$ARCH" != "$(uname -m)" ]; then
  V=$(uv --version | awk '{print $2}'); curl -fsSLO https://github.com/astral-sh/uv/releases/download/$V/uv-x86_64-apple-darwin.tar.gz; curl -fsSL https://github.com/astral-sh/uv/releases/download/$V/uv-x86_64-apple-darwin.tar.gz.sha256 | shasum -a 256 -c -; tar xf uv-x86_64-apple-darwin.tar.gz; UV=(arch -x86_64 "$T/uv-x86_64-apple-darwin/uv")
fi
# Only what is built here may be used, never a copy from Homebrew. Cairo's own files name and check the versions of pixman and libpng.
export PKG_CONFIG_LIBDIR=$T/p/lib/pkgconfig PKG_CONFIG_PATH=
M=("${UV[@]}" tool run --managed-python --python $PY --from meson==1.13.1 --with ninja meson); OFF=(); for o in fontconfig freetype quartz xcb xlib tests lzo glib spectre symbol-lookup; do OFF+=("-D$o=disabled"); done
"${M[@]}" setup b cairo-$CAIRO --prefix="$T/p" --libdir=lib -Ddefault_library=static -Dbuildtype=release --force-fallback-for=pixman,libpng -Dpixman:tests=disabled -Dpixman:demos=disabled -Dpixman:openmp=disabled "${OFF[@]}"
"${M[@]}" install -C b
"${UV[@]}" build --wheel --managed-python --python $PY -o "$T/w" pycairo.tar.gz -C setup-args=-Dprefer_static=true
W=$(ls "$T"/w/*.whl)
"${UV[@]}" run --no-project --managed-python --python $PY --with "$W" python -c "
import cairo, platform; s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 9, 9); c = cairo.Context(s); c.set_source_rgb(1, 1, 1); c.arc(4, 4, 3, 0, 7); c.fill(); s.flush()
assert any(bytes(s.get_data())) and platform.machine() == '$ARCH', platform.machine()" || { echo "The new pycairo does not work"; exit 1; }
mkdir x; unzip -q "$W" -d x; SO=$(ls x/cairo/*.so)
if otool -L "$SO" | tail -n +2 | grep -v '^\s/usr/lib/\|^\s/System/'; then echo "pycairo still needs a library that students do not have"; exit 1; fi
mkdir -p "$OUT/licenses"; cp cairo-$CAIRO/COPYING* "$OUT/licenses/"; for d in pixman libpng; do cp "$(ls cairo-$CAIRO/subprojects/$d-*/{COPYING,LICENSE} 2>/dev/null | head -1)" "$OUT/licenses/$d.txt"; done
"${UV[@]}" build --wheel --managed-python --python $PY -o "$T/w2" srt.tar.gz; cp "$W" "$T"/w2/*.whl "$OUT/"; echo "Built $(basename "$W")"
