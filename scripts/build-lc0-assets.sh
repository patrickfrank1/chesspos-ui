#!/usr/bin/env bash
#
# Downloads the Leela Chess Zero networks and converts them to the ONNX models
# which the browser engine evaluates with ONNX Runtime Web.
#
# The WebAssembly engine and its workers come from the `lczero-wasm` npm
# package; only the networks and models have to be produced here. They are
# written to static/lc0/ and are ignored by git, see docs/lc0-assets.md.
#
# Requirements: Docker (the first run builds a native lc0 in a container).
#
# Usage:
#   ./scripts/build-lc0-assets.sh
#
# Environment:
#   LC0_ASSET_DIR  output directory (default: static/lc0)
#   LC0_IMAGE      Docker image which contains the lc0 binary
#                  (default: lc0-native:0.32.1)

set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
OUT="${LC0_ASSET_DIR:-$ROOT/static/lc0}"
IMAGE="${LC0_IMAGE:-lc0-native:0.32.1}"

if ! command -v docker >/dev/null 2>&1; then
	echo "docker is required to build the native lc0 converter." >&2
	exit 1
fi

mkdir -p "$OUT/networks" "$OUT/models"

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
	echo "Building $IMAGE (this takes a few minutes the first time)..."
	docker build -f "$ROOT/scripts/lc0-native.Dockerfile" -t "$IMAGE" "$ROOT/scripts"
fi

docker run --rm -v "$OUT:/assets" "$IMAGE" bash -lc '
set -euo pipefail
# The image may be built without lc0 on PATH.
export PATH="/work/lc0/build:$PATH"
mkdir -p /assets/networks /assets/models

# $1 is the file name used by the app, $2 is where the network comes from.
convert() {
  local name="$1"
  local url="$2"

  if [ -f "/assets/models/$name.onnx" ]; then
    echo "skip $name (model already exists)"
    return
  fi

  if [ ! -f "/assets/networks/$name.pb.gz" ]; then
    echo "download $name"
    curl -fsSL -o "/assets/networks/$name.pb.gz" "$url"
  fi

  echo "convert $name"
  lc0 leela2onnx --input="/assets/networks/$name.pb.gz" --output="/assets/models/$name.onnx"
}

# The embedded network of the WebAssembly build; only its model is used.
convert default https://storage.lczero.org/files/networks-contrib/t1-256x10-distilled-swa-2432500.pb.gz

# The large network for stronger play.
convert large https://storage.lczero.org/files/networks-contrib/t1-512x15x8h-distilled-swa-3395000.pb.gz

# Human-like networks, one per rating.
for rating in 1100 1200 1300 1400 1500 1600 1700 1800 1900; do
  convert "maia-$rating" "https://github.com/CSSLab/maia-chess/releases/download/v1.0/maia-$rating.pb.gz"
done

# Maia 2200 is not part of the CSSLab release.
convert maia-2200 "https://github.com/CallOn84/LeelaNets/raw/refs/heads/main/Nets/Maia%202200/maia-2200.pb.gz"

ls -lh /assets/networks/* /assets/models/*
'
