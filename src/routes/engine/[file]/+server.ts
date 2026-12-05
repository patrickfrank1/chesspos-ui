import { engineSource } from '#lib/engine/sources.js';
import type { RequestHandler } from '@sveltejs/kit';

const FILE = /^(lite|full)-(multi|single)\.js$/;

export const GET: RequestHandler = ({ params }) => {
	const match = FILE.exec(params.file ?? '');
	const source = match ? engineSource(match[1], match[2]) : null;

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
