// @ts-nocheck
// Runs Leela Chess Zero in a module worker and speaks the same UCI message
// protocol as the Stockfish workers. The page downloads the WebAssembly first
// so it can report progress, then hands the blob to this worker and tells it
// which network and ONNX model to load.
//
// Messages from the page: first `{type: 'init', wasm, network?, onnx}`, then
// plain UCI command strings. Output is posted back as UCI strings.

import { installFetchCache } from './engine-cache.js';

installFetchCache(self);

const pending = [];
let engine = null;

self.onmessage = async (event) => {
	const data = event.data;

	if (typeof data === 'string') {
		if (engine) engine.send(data);
		else pending.push(data);
		return;
	}

	if (!data || data.type !== 'init' || engine) return;

	try {
		const engineUrl = new URL('/engine/engine.js', self.location.href).href;
		const { Lc0Engine } = await import(engineUrl);
		const base = new URL('/engine/', self.location.href);

		engine = await Lc0Engine.create({
			moduleUrl: new URL('lc0-engine.js', base).href,
			locateFile: () => data.wasm,
			networkUrl: data.network ? new URL(data.network, self.location.href).href : undefined,
			onnx: {
				modelUrl: new URL(data.onnx, self.location.href).href,
				workerUrl: new URL('onnx-worker.mjs', base).href
			}
		});

		engine.onoutput = (line) => postMessage(line);
		for (const command of pending) engine.send(command);
		pending.length = 0;
	} catch (error) {
		// Report the failure like an uncaught exception, which raises the
		// worker's error event in the page.
		setTimeout(() => {
			throw error;
		});
	}
};
