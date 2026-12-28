import { CHESSPOS_API_KEY, CHESSPOS_API_URL } from '$app/env/private';
import { forwardChessposRequest } from '#lib/search/server-proxy.js';
import type { RequestHandler } from './$types';

async function handle(event: Parameters<RequestHandler>[0]): Promise<Response> {
	const path = event.params.path ?? '';
	return forwardChessposRequest(event.request, path, {
		baseUrl: CHESSPOS_API_URL,
		apiKey: CHESSPOS_API_KEY
	});
}

export const GET: RequestHandler = (event) => handle(event);
export const POST: RequestHandler = (event) => handle(event);
