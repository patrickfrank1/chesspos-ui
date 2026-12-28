import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	ChessposClient,
	SearchApiError,
	type PositionSearchRequest,
	type PositionSearchResponse
} from '../lib/search/client.js';
import { forwardChessposRequest } from '../lib/search/server-proxy.js';

const feature = await loadFeature('./position-search-client.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function searchRequest(): PositionSearchRequest {
	return {
		query: { fen: START_FEN },
		limit: 10,
		candidate_limit: 500,
		group_by: 'game',
		hybrid: {
			motif_strength: 1,
			motif_weights: {},
			piece_strength: 1,
			square_weights: [],
			piece_type_weights: {}
		},
		steering: [],
		ann: { nprobes: 20, refine_factor: null, exact: false },
		filters: { position: {}, game: {} }
	};
}

function response(): PositionSearchResponse {
	return {
		query: { fen: START_FEN, position_hash: '0123456789abcdef', steering: [] },
		group_by: 'game',
		count: 1,
		candidate_count: 10,
		reranked: true,
		results: [],
		next_cursor: null,
		timing_ms: { total: 12.5 }
	};
}

function inputUrl(input: RequestInfo | URL): string {
	if (typeof input === 'string') return input;
	if (input instanceof URL) return input.href;
	return input.url;
}

function bodyText(body: BodyInit | null | undefined): string {
	return typeof body === 'string' ? body : '';
}

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

describeFeature(feature, ({ Scenario }) => {
	let request: PositionSearchRequest;
	let client: ChessposClient;
	let result: unknown;
	let error: unknown;
	let calls: { url: string; init: RequestInit }[] = [];
	let upstreamCalls: { url: string; init: RequestInit }[] = [];

	Scenario('Send a position search request', ({ Given, When, Then, And }) => {
		Given('a search client backed by a fake fetch', () => {
			calls = [];
			request = searchRequest();
			client = new ChessposClient({
				fetch: (input, init) => {
					calls.push({ url: inputUrl(input), init: init ?? {} });
					return Promise.resolve(jsonResponse(response()));
				}
			});
		});

		When('I search for the starting position', async () => {
			result = await client.search(request);
		});

		Then('the client posts the request to the search proxy', () => {
			expect(calls).toHaveLength(1);
			expect(calls[0]?.url).toBe('/api/chesspos/positions/search');
			expect(calls[0]?.init.method).toBe('POST');
			expect(JSON.parse(bodyText(calls[0]?.init.body))).toEqual(request);
		});

		And('the client returns the parsed response', () => {
			expect(result).toEqual(response());
		});
	});

	Scenario('Report a backend problem response', ({ Given, When, Then, And }) => {
		Given('a search client returning a validation problem', () => {
			request = searchRequest();
			client = new ChessposClient({
				fetch: () =>
					Promise.resolve(
						new Response(
							JSON.stringify({
								title: 'Validation error',
								detail: 'FEN is invalid',
								status: 422,
								request_id: 'req_abc',
								errors: [{ field: 'query', code: 'invalid_position', message: 'Bad FEN' }]
							}),
							{
								status: 422,
								headers: {
									'content-type': 'application/problem+json',
									'x-request-id': 'req_abc'
								}
							}
						)
					)
			});
			error = undefined;
		});

		When('I search for the starting position', async () => {
			try {
				await client.search(request);
			} catch (caught) {
				error = caught;
			}
		});

		Then('the search fails with a typed API error', () => {
			expect(error).toBeInstanceOf(SearchApiError);
			expect((error as SearchApiError).message).toContain('FEN is invalid');
			expect((error as SearchApiError).status).toBe(422);
		});

		And('the API error includes the problem fields', () => {
			const apiError = error as SearchApiError;
			expect(apiError.title).toBe('Validation error');
			expect(apiError.requestId).toBe('req_abc');
			expect(apiError.errors?.[0]?.field).toBe('query');
		});
	});

	Scenario('Report an unavailable search service', ({ Given, When, Then }) => {
		Given('a search client whose fetch fails', () => {
			request = searchRequest();
			client = new ChessposClient({
				fetch: () => Promise.reject(new TypeError('Failed to fetch'))
			});
			error = undefined;
		});

		When('I search for the starting position', async () => {
			try {
				await client.search(request);
			} catch (caught) {
				error = caught;
			}
		});

		Then('the search fails with an unavailable error', () => {
			expect(error).toBeInstanceOf(SearchApiError);
			expect((error as SearchApiError).status).toBe(503);
			expect((error as SearchApiError).message).toMatch(/unavailable/i);
		});
	});

	Scenario('Load every steering vector page', ({ Given, When, Then }) => {
		Given('a search client with two steering catalogue pages', () => {
			client = new ChessposClient({
				fetch: (input) => {
					const url = inputUrl(input);
					if (url.includes('cursor=page-2')) {
						return Promise.resolve(
							jsonResponse({
								items: [
									{
										vector_id: 'theme:fork',
										code: 'theme:fork',
										kind: 'lichess_theme',
										name: 'Fork'
									}
								],
								count: 1,
								limit: 200,
								next_cursor: null
							})
						);
					}
					return Promise.resolve(
						jsonResponse({
							items: [
								{
									vector_id: 'board:TAC-14',
									code: 'board:TAC-14',
									kind: 'board_motif',
									name: 'Forks'
								}
							],
							count: 1,
							limit: 200,
							next_cursor: 'page-2'
						})
					);
				}
			});
		});

		When('I load the steering catalogue', async () => {
			result = await client.listAllSteeringVectors();
		});

		Then('the catalogue contains both steering vectors', () => {
			expect(result).toHaveLength(2);
			expect((result as { vector_id: string }[]).map((item) => item.vector_id)).toEqual([
				'board:TAC-14',
				'theme:fork'
			]);
		});
	});

	Scenario('Forward a search through the server proxy', ({ Given, When, Then, And }) => {
		Given('a server proxy with a base URL and API key', () => {
			upstreamCalls = [];
			request = searchRequest();
		});

		When('the proxy forwards a search request', async () => {
			const incoming = new Request('http://localhost/api/chesspos/positions/search?debug=1', {
				method: 'POST',
				headers: { 'content-type': 'application/json', authorization: 'Bearer browser-key' },
				body: JSON.stringify(request)
			});
			result = await forwardChessposRequest(incoming, 'positions/search', {
				baseUrl: 'http://127.0.0.1:8000/',
				apiKey: 'server-key',
				fetch: (input, init) => {
					upstreamCalls.push({ url: inputUrl(input), init: init ?? {} });
					return Promise.resolve(jsonResponse(response()));
				}
			});
		});

		Then('the upstream request uses the bearer key', () => {
			const headers = new Headers(upstreamCalls[0]?.init.headers);
			expect(headers.get('authorization')).toBe('Bearer server-key');
			expect(headers.get('content-type')).toBe('application/json');
		});

		And('the upstream request targets the v1 search path', () => {
			expect(upstreamCalls[0]?.url).toBe('http://127.0.0.1:8000/v1/positions/search?debug=1');
			expect(upstreamCalls[0]?.init.method).toBe('POST');
		});

		And('the proxy returns the upstream response', () => {
			expect((result as Response).status).toBe(200);
		});
	});

	Scenario('Reject an unsupported proxy path', ({ Given, When, Then }) => {
		Given('a server proxy with a base URL', () => {
			upstreamCalls = [];
		});

		When('the proxy receives an unsupported path', async () => {
			const incoming = new Request('http://localhost/api/chesspos/admin/keys');
			result = await forwardChessposRequest(incoming, 'admin/keys', {
				baseUrl: 'http://127.0.0.1:8000',
				apiKey: 'server-key',
				fetch: (input, init) => {
					upstreamCalls.push({ url: inputUrl(input), init: init ?? {} });
					return Promise.resolve(jsonResponse(response()));
				}
			});
		});

		Then('the proxy returns {int}', (_ctx, status: number) => {
			expect((result as Response).status).toBe(status);
			expect(upstreamCalls).toHaveLength(0);
		});
	});

	Scenario('Reject a proxy request without configuration', ({ Given, When, Then }) => {
		Given('a server proxy without a base URL', () => {
			upstreamCalls = [];
		});

		When('the proxy forwards a search request', async () => {
			const incoming = new Request('http://localhost/api/chesspos/positions/search', {
				method: 'POST',
				body: JSON.stringify(searchRequest())
			});
			result = await forwardChessposRequest(incoming, 'positions/search', {
				baseUrl: undefined,
				apiKey: undefined,
				fetch: (input, init) => {
					upstreamCalls.push({ url: inputUrl(input), init: init ?? {} });
					return Promise.resolve(jsonResponse(response()));
				}
			});
		});

		Then('the proxy returns {int}', (_ctx, status: number) => {
			expect((result as Response).status).toBe(status);
			expect((result as Response).headers.get('content-type')).toContain(
				'application/problem+json'
			);
			expect(upstreamCalls).toHaveLength(0);
		});
	});
});
