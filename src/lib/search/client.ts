import type {
	AnalyzeResponse,
	GameDetail,
	InfoResponse,
	MotifCatalogResponse,
	PositionSearchRequest,
	PositionSearchResponse,
	ProblemDetails,
	SteeringCatalogResponse,
	SteeringVectorMetadata
} from './types.js';

export type { PositionSearchRequest, PositionSearchResponse } from './types.js';

export class SearchApiError extends Error {
	readonly status: number;
	readonly title: string;
	readonly detail?: string;
	readonly requestId?: string;
	readonly errors?: ProblemDetails['errors'];
	readonly retryAfter?: number;

	constructor(options: {
		status: number;
		title: string;
		detail?: string;
		requestId?: string;
		errors?: ProblemDetails['errors'];
		retryAfter?: number;
	}) {
		const issues = options.errors?.map((item) => item.message || item.field || '').filter(Boolean);
		const base = options.detail || options.title || `Search failed with HTTP ${options.status}`;
		const message = issues && issues.length ? `${base}: ${issues.join('; ')}` : base;
		super(message);
		this.name = 'SearchApiError';
		this.status = options.status;
		this.title = options.title;
		this.detail = options.detail;
		this.requestId = options.requestId;
		this.errors = options.errors;
		this.retryAfter = options.retryAfter;
	}
}

export interface ChessposClientOptions {
	baseUrl?: string;
	fetch?: typeof fetch;
}

export interface SteeringQuery {
	limit?: number;
	cursor?: string | null;
	kind?: string;
	code?: string;
	representation?: string;
	family?: string;
}

function parseRetryAfter(value: string | null): number | undefined {
	if (!value) return undefined;
	const seconds = Number(value);
	return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

export class ChessposClient {
	private readonly baseUrl: string;
	private readonly fetchFn: typeof fetch;

	constructor(options: ChessposClientOptions = {}) {
		this.baseUrl = (options.baseUrl ?? '/api/chesspos').replace(/\/+$/, '');
		this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
	}

	private async parseError(response: Response): Promise<SearchApiError> {
		let problem: ProblemDetails = {};
		try {
			const body: unknown = await response.json();
			if (body && typeof body === 'object') problem = body;
		} catch {
			// A non-JSON error still maps to a typed error below.
		}
		const requestId = response.headers.get('x-request-id') ?? problem.request_id;
		return new SearchApiError({
			status: response.status,
			title: problem.title || `HTTP ${response.status}`,
			...(problem.detail ? { detail: problem.detail } : {}),
			...(requestId ? { requestId } : {}),
			...(problem.errors ? { errors: problem.errors } : {}),
			...(response.status === 429
				? { retryAfter: parseRetryAfter(response.headers.get('retry-after')) }
				: {})
		});
	}

	private async requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
		let response: Response;
		try {
			response = await this.fetchFn(`${this.baseUrl}/${path}`, init);
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') throw error;
			throw new SearchApiError({
				status: 503,
				title: 'Search service unavailable',
				detail:
					error instanceof Error
						? `The position search service is unavailable: ${error.message}`
						: 'The position search service is unavailable.'
			});
		}
		if (!response.ok) throw await this.parseError(response);
		if (response.status === 204) return undefined as T;
		return (await response.json()) as T;
	}

	search(request: PositionSearchRequest, signal?: AbortSignal): Promise<PositionSearchResponse> {
		return this.requestJson<PositionSearchResponse>('positions/search', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(request),
			...(signal ? { signal } : {})
		});
	}

	analyze(fen: string, signal?: AbortSignal): Promise<AnalyzeResponse> {
		return this.requestJson<AnalyzeResponse>('positions/analyze', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ fen }),
			...(signal ? { signal } : {})
		});
	}

	getMotifs(signal?: AbortSignal): Promise<MotifCatalogResponse> {
		return this.requestJson<MotifCatalogResponse>('motifs', {
			...(signal ? { signal } : {})
		});
	}

	listSteeringVectors(
		query: SteeringQuery = {},
		signal?: AbortSignal
	): Promise<SteeringCatalogResponse> {
		const params = new URLSearchParams();
		if (query.limit !== undefined) params.set('limit', String(query.limit));
		if (query.cursor) params.set('cursor', query.cursor);
		if (query.kind) params.set('kind', query.kind);
		if (query.code) params.set('code', query.code);
		if (query.representation) params.set('representation', query.representation);
		if (query.family) params.set('family', query.family);
		const suffix = params.size ? `?${params.toString()}` : '';
		return this.requestJson<SteeringCatalogResponse>(`steering-vectors${suffix}`, {
			...(signal ? { signal } : {})
		});
	}

	async listAllSteeringVectors(signal?: AbortSignal): Promise<SteeringVectorMetadata[]> {
		const vectors: SteeringVectorMetadata[] = [];
		let cursor: string | null = null;
		for (let page = 0; page < 20; page += 1) {
			const response = await this.listSteeringVectors(
				{ limit: 200, ...(cursor ? { cursor } : {}) },
				signal
			);
			vectors.push(...response.items);
			cursor = response.next_cursor;
			if (!cursor) break;
		}
		return vectors;
	}

	getGame(gameId: string, includeMoves = true, signal?: AbortSignal): Promise<GameDetail> {
		const suffix = includeMoves ? '?include=moves' : '';
		return this.requestJson<GameDetail>(`games/${encodeURIComponent(gameId)}${suffix}`, {
			...(signal ? { signal } : {})
		});
	}

	getInfo(signal?: AbortSignal): Promise<InfoResponse> {
		return this.requestJson<InfoResponse>('info', { ...(signal ? { signal } : {}) });
	}
}
