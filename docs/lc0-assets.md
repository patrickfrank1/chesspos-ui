# Leela Chess Zero assets

The Leela Chess Zero (lc0) engine runs in the browser through the
[`lczero-wasm`](https://www.npmjs.com/package/lczero-wasm) package. That package
ships the engine, its WebAssembly binary (with the small `t1-256x10` network
embedded) and the workers. It does **not** ship the other networks or the ONNX
models which the faster ONNX Runtime Web backend needs, so those are built
locally.

The generated files live in `static/lc0/` and are ignored by git. Run the asset
script after a fresh clone if you want to use Leela in the app; Stockfish does
not need it.

## Automated build

Docker is required. The first run builds a native lc0 v0.32.1 container, then
downloads each network and converts it with `lc0 leela2onnx`.

```bash
./scripts/build-lc0-assets.sh
```

The script writes:

| File                                                            | Source network                                           | Size                   |
| --------------------------------------------------------------- | -------------------------------------------------------- | ---------------------- |
| `static/lc0/models/default.onnx`                                | `t1-256x10-distilled-swa-2432500` (embedded in the wasm) | ~78 MB                 |
| `static/lc0/networks/large.pb.gz` + `models/large.onnx`         | `t1-512x15x8h-distilled-swa-3395000`                     | ~150 MB + ~330 MB      |
| `static/lc0/networks/maia-XXXX.pb.gz` + `models/maia-XXXX.onnx` | Maia 1100-1900 and 2200                                  | ~1.3 MB + ~3.4 MB each |

The large network is the stronger of the two lc0 networks offered by the app.
The Maia networks are the human-like networks. The app drives every engine
with its usual UCI `go depth` limit.

You can point the script at another directory with `LC0_ASSET_DIR`, and reuse a
prebuilt converter image with `LC0_IMAGE`.

## Manual build

If you already have a native lc0 binary which supports `leela2onnx`, run the
conversion directly. The model must be made from the same network file the
engine uses.

```bash
mkdir -p static/lc0/networks static/lc0/models

curl -fsSL -o static/lc0/networks/large.pb.gz \
  https://storage.lczero.org/files/networks-contrib/t1-512x15x8h-distilled-swa-3395000.pb.gz
lc0 leela2onnx \
  --input=static/lc0/networks/large.pb.gz \
  --output=static/lc0/models/large.onnx
```

Use the same pattern for the other files:

| App file                  | Download                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `default`                 | <https://storage.lczero.org/files/networks-contrib/t1-256x10-distilled-swa-2432500.pb.gz>    |
| `large`                   | <https://storage.lczero.org/files/networks-contrib/t1-512x15x8h-distilled-swa-3395000.pb.gz> |
| `maia-1100` … `maia-1900` | <https://github.com/CSSLab/maia-chess/releases/tag/v1.0>                                     |
| `maia-2200`               | <https://github.com/CallOn84/LeelaNets/raw/refs/heads/main/Nets/Maia%202200/maia-2200.pb.gz> |

Only `large`, `maia-*` and `default` are referenced by the app. The
`default.pb.gz` network file is not served; it is only needed to make
`default.onnx`, because the engine has that network embedded.

## How the browser uses the files

`src/lib/engine/lc0.ts` lists the networks and the paths above.
`src/lib/engine/lc0-worker.js` loads `/engine/engine.js` from the npm package,
hands it the downloaded WebAssembly blob and passes the selected network and
ONNX model. The engine worker is served by `src/routes/engine/[file]/+server.ts`
with the cross-origin isolation headers which lc0 needs.

The ONNX Runtime Web bundle itself is loaded from the jsDelivr CDN by the
`lczero-wasm` engine (version 1.31.1). It is not part of this repository.

## Browser cache

Stockfish/Lc0 WebAssembly binaries, Leela networks and ONNX models are stored
in the browser's Cache Storage (`chesspos-engines-v1`) after the first download.
Reloads and later visits reuse the cached bytes instead of fetching them again.
Bump `ENGINE_CACHE_NAME` in `src/lib/engine/engine-cache.js` when regenerating
the static Leela assets, whose URLs do not change between builds.

## Licensing

The engine is GPL-3.0-or-later and is redistributed as part of the
`lczero-wasm` package, which includes its source, build scripts and patches. The
network files come from the Leela Chess Zero project and the Maia Chess project;
check their terms before deploying them. The `lczero-wasm` README notes that the
lc0 authors have not published a license statement for the project's networks.
