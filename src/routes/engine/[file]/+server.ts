import { engineSource, lc0Source } from '#lib/engine/sources.js';
import type { RequestHandler } from '@sveltejs/kit';

const STOCKFISH = /^(lite|full)-(multi|single)\.js$/;
const LC0 = /^(lc0-worker\.js|engine\.js|lc0-engine\.js|onnx-worker\.mjs)$/;

export const GET: RequestHandler = ({ params }) => {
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

	return new Response(source, {
		headers: {
			'content-type': 'text/javascript; charset=utf-8',
			'cache-control': 'no-cache'
		}
	});
};
