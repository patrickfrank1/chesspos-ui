# Builds a native lc0 binary, which the asset script uses for leela2onnx.
# The browser engine itself comes from the lczero-wasm npm package.
FROM debian:bookworm

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y \
	build-essential \
	ca-certificates \
	curl \
	git \
	libeigen3-dev \
	libopenblas-dev \
	libprotobuf-dev \
	meson \
	ninja-build \
	pkg-config \
	protobuf-compiler \
	zlib1g-dev \
	&& rm -rf /var/lib/apt/lists/*

RUN git clone --depth 1 --branch v0.32.1 --recurse-submodules --shallow-submodules \
	https://github.com/LeelaChessZero/lc0.git /work/lc0

WORKDIR /work/lc0

RUN meson setup build -Dblas=true -Dsycl=off -Donnx=false -Dopencl=false -Dcudnn=false \
	&& meson compile -C build lc0

ENV PATH="/work/lc0/build:${PATH}"

WORKDIR /work
