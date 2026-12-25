// Wraps the lczero-wasm ONNX evaluator worker so the large model download uses
// the same Cache Storage cache as the engine binary and Leela networks.

import { installFetchCache } from './engine-cache.js';
// Imported statically so its onmessage handler is installed before the first
// message arrives; a dynamic import with top-level await could drop that first
// init message.
// @ts-expect-error -- served by the /engine/[file] route at runtime
import './lc0-onnx-worker.mjs';

installFetchCache(self);
