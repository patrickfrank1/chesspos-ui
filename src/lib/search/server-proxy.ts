export interface ProxyOptions {
	baseUrl?: string;
	apiKey?: string;
	fetch?: typeof fetch;
}

const ALLOWED_PATHS: { pattern: RegExp; methods: string[] }[] = [
	{ pattern: /^positions\/search$/, methods: ['POST'] },
	{ pattern: /^positions\/analyze$/, methods: ['POST'] },
	{ pattern: /^positions\/random$/, methods: ['GET'] },
	{ pattern: /^positions\/hash\/[^/]+$/, methods: ['GET'] },
	{ pattern: /^motifs$/, methods: ['GET'] },
	{ pattern: /^steering-vectors$/, methods: ['GET'] },
	{ pattern: /^steering-vectors\/[^/]+$/, methods: ['GET'] },
	{ pattern: /^games\/[^/]+$/, methods: ['GET'] },
	{ pattern: /^info$/, methods: ['GET'] }
];

const PASSED_REQUEST_HEADERS = ['content-type', 'accept', 'x-request-id'];
const PASSED_RESPONSE_HEADERS = ['content-type', 'x-request-id', 'retry-after', 'etag'];

function problem(status: number, title: string, detail: string): Response {
	return new Response(
		JSON.stringify({
			type: 'about:blank',
			title,
			status,
			detail
		}),
		{
			status,
			headers: { 'content-type': 'application/problem+json' }
		}
	);
}

function isAllowed(path: string, method: string): boolean {
	return ALLOWED_PATHS.some(
		(entry) => entry.pattern.test(path) && entry.methods.includes(method.toUpperCase())
	);
}

/**
 * Forward one request to the chesspos backend. This helper is kept pure so
 * server routes and tests share the same allowlist and header handling.
 */
export async function forwardChessposRequest(
	request: Request,
	path: string,
	options: ProxyOptions
): Promise<Response> {
	const method = request.method.toUpperCase();
	if (!isAllowed(path, method)) {
		return problem(404, 'Not found', 'This search API path is not available.');
	}
	const baseUrl = options.baseUrl?.trim().replace(/\/+$/, '');
	if (!baseUrl) {
		return problem(
			503,
			'Search service unavailable',
			'CHESSPOS_API_URL is not configured for the server proxy.'
		);
	}

	const incomingUrl = new URL(request.url);
	const upstreamUrl = `${baseUrl}/v1/${path}${incomingUrl.search}`;
	const headers = new Headers();
	for (const name of PASSED_REQUEST_HEADERS) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	if (options.apiKey?.trim()) {
		headers.set('authorization', `Bearer ${options.apiKey.trim()}`);
	}

	const init: RequestInit = {
		method,
		headers,
		signal: request.signal
	};
	if (method !== 'GET' && method !== 'HEAD') {
		init.body = await request.text();
	}

	let upstream: Response;
	try {
		const fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
		upstream = await fetchFn(upstreamUrl, init);
	} catch (error) {
		if (error instanceof DOMException && error.name === 'AbortError') {
			return problem(499, 'Request cancelled', 'The search request was cancelled.');
		}
		return problem(
			503,
			'Search service unavailable',
			error instanceof Error
				? `The search service could not be reached: ${error.message}`
				: 'The search service could not be reached.'
		);
	}

	const responseHeaders = new Headers();
	for (const name of PASSED_RESPONSE_HEADERS) {
		const value = upstream.headers.get(name);
		if (value) responseHeaders.set(name, value);
	}
	if (!responseHeaders.has('content-type')) {
		responseHeaders.set('content-type', 'application/json');
	}
	return new Response(upstream.body, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: responseHeaders
	});
}
