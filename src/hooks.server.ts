import type { Handle } from '@sveltejs/kit/hooks';

/**
 * The multi-threaded Stockfish builds need `SharedArrayBuffer`, which browsers
 * only expose to cross-origin isolated pages. The single-threaded fallback
 * works without these headers.
 */
const ISOLATION_HEADERS = {
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Embedder-Policy': 'require-corp'
} as const;

function isolate(headers: Headers) {
	for (const [name, value] of Object.entries(ISOLATION_HEADERS)) {
		headers.set(name, value);
	}

	return headers;
}

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);

	try {
		isolate(response.headers);
		return response;
	} catch {
		// Redirects and endpoint responses can have immutable headers.
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: isolate(new Headers(response.headers))
		});
	}
};
