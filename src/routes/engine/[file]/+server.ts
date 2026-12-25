import { engineSource, lc0Source } from '#lib/engine/sources.js';
import type { RequestHandler } from '@sveltejs/kit';

const STOCKFISH = /^(lite|full)-(multi|single)\.js$/;
const LC0 =
	/^(lc0-worker\.js|engine-cache\.js|engine\.js|lc0-engine\.js|onnx-worker\.mjs|lc0-onnx-worker\.mjs)$/;

function etagFor(source: string): string {
	let hash = 2166136261;

	for (let index = 0; index < source.length; index++) {
		hash ^= source.charCodeAt(index);
		hash = Math.imul(hash, 16777619);
	}

	return `"${(hash >>> 0).toString(16)}-${source.length}"`;
}

export const GET: RequestHandler = ({ params, request }) => {
	const file = params.file ?? '';
	const stockfish = STOCKFISH.exec(file);
	const source = stockfish
		? engineSource(stockfish[1], stockfish[2])
		: LC0.test(file)
			? lc0Source(file)
			: null;

	if (source === null) {
		return new Response('Unknown engine', { status: 404 });
	}

	const etag = etagFor(source);
	const headers = {
		'content-type': 'text/javascript; charset=utf-8',
		'cache-control': 'public, max-age=3600',
		etag
	};

	if (request.headers.get('if-none-match') === etag) {
		return new Response(null, { status: 304, headers });
	}

	return new Response(source, { headers });
};
