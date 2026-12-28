import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { SvelteSet } from 'svelte/reactivity';
import type { EngineService } from '#lib/engine/engine-service.svelte.js';
import type { AnalysisSettings } from '#lib/engine/settings.js';
import { extractMotifRecord } from '#lib/motifs/index.js';
import {
	DEFAULT_SEARCH_TIMEOUT_MS,
	isAbortError,
	runSearchRequest
} from '#lib/search/execution.js';
import type { AnalysisRequest } from './analysis-cache.js';
import { analysisRequestFor } from '#lib/state/board-analysis.js';
import { AnalysisStore } from '#lib/state/analysis-store.svelte.js';
import type { CoachConversation } from '#lib/state/coach-conversation.svelte.js';
import type { VirtualBoard, VirtualBoardParent } from '#lib/state/virtual-board.svelte.js';
import {
	SearchStore,
	UNAVAILABLE_SEARCH_SERVICE,
	type PositionSearchService
} from '#lib/state/search-store.svelte.js';
import type {
	PositionSearchRequest,
	PositionSearchResponse,
	SearchGameInfo,
	SearchPositionInfo,
	SearchResult,
	SteeringVectorMetadata
} from '#lib/search/types.js';
import {
	analysePositionSchema,
	findSteeringVectorsSchema,
	getMotifsSchema,
	renderBoardSchema,
	requestAnalysisSettingsSchema,
	searchPositionSchema,
	virtualBoardSchema
} from './chess-tools.js';
import type { RequestedAnalysisSettings } from './settings-request.js';
import { formatEngineSummary, formatMotifSummary, type EngineContext } from './context.js';

function assertFen(fen: string): void {
	try {
		new Chess(fen);
	} catch {
		throw new Error(`Invalid FEN: ${fen}`);
	}
}

const PIECE_TYPES = 'pnbrqk';
const SQUARE_PATTERN = /^[a-h][1-8]$/;

function isSquare(value: string): value is Square {
	return SQUARE_PATTERN.test(value);
}

function parsePiece(piece: string): { type: PieceSymbol; color: Color } {
	const letter = piece.trim();
	const type = letter.toLowerCase();
	if (letter.length !== 1 || !PIECE_TYPES.includes(type)) {
		throw new Error(
			`Invalid piece "${piece}". Use K,Q,R,B,N,P for White or k,q,r,b,n,p for Black.`
		);
	}
	return { type: type as PieceSymbol, color: letter === letter.toUpperCase() ? 'w' : 'b' };
}

function normalizeMove(move: string): string {
	return move
		.trim()
		.replace(/^\d+\.{1,3}/, '')
		.replace(/^\.{2,3}/, '')
		.replace(/[!?]+$/, '');
}

function asciiBoard(chess: Chess): string {
	const header = '  a b c d e f g h';
	const rows = chess.board().map((row, index) => {
		const squares = row
			.map((piece) => (piece ? (piece.color === 'w' ? piece.type.toUpperCase() : piece.type) : '.'))
			.join(' ');
		return `${8 - index} ${squares}`;
	});
	return [header, ...rows].join('\n');
}

function positionStatus(chess: Chess): string {
	const parts = [chess.turn() === 'w' ? 'White to move' : 'Black to move'];
	if (chess.isCheckmate()) parts.push('checkmate');
	else if (chess.isStalemate()) parts.push('stalemate');
	else if (chess.isDraw()) parts.push('draw');
	else if (chess.isGameOver()) parts.push('game over');
	else if (chess.isCheck()) parts.push('in check');
	return parts.join('; ');
}

function removeImpossibleCastlingRights(chess: Chess, rights: string): string {
	const has = (square: Square, type: PieceSymbol, color: Color) => {
		const piece = chess.get(square);
		return piece?.type === type && piece.color === color;
	};

	let result = rights;
	if (!has('e1', 'k', 'w')) result = result.replace(/[KQ]/g, '');
	else {
		if (!has('h1', 'r', 'w')) result = result.replace(/K/g, '');
		if (!has('a1', 'r', 'w')) result = result.replace(/Q/g, '');
	}
	if (!has('e8', 'k', 'b')) result = result.replace(/[kq]/g, '');
	else {
		if (!has('h8', 'r', 'b')) result = result.replace(/k/g, '');
		if (!has('a8', 'r', 'b')) result = result.replace(/q/g, '');
	}
	return result;
}

export interface ChessToolExecutorOptions {
	getEngine: () => Pick<EngineService, 'analyse'> | null;
	getAnalysisSettings: () => AnalysisSettings;
	getKnownFens?: () => string[];
	getCurrentFen?: () => string;
	getPhysicalFens?: () => string[];
	getBoardId?: () => string;
	getConversation?: () => CoachConversation | null;
	getSearchService?: () => PositionSearchService | null;
	searchStore?: SearchStore;
	onSettingsRequest?: (request: { reason: string; requested: RequestedAnalysisSettings }) => void;
	searchTimeoutMs?: number;
	cache?: AnalysisStore;
}

/**
 * Executes the client-side tools that the LLM can call. Coach analyses use the
 * engine and search settings configured in the Analysis tab; physical-board
 * analyses are recorded on the board so the Analysis tab can display them.
 */
export class ChessToolExecutor {
	private readonly cache: AnalysisStore;
	private readonly getEngine: () => Pick<EngineService, 'analyse'> | null;
	private readonly getAnalysisSettings: () => AnalysisSettings;
	private getKnownFens: () => string[];
	private readonly getCurrentFen: () => string;
	private readonly getPhysicalFens: () => string[];
	private readonly getBoardId: () => string;
	private readonly getConversation: () => CoachConversation | null;
	private readonly getSearchService: () => PositionSearchService | null;
	private readonly searchStore: SearchStore;
	private readonly searchTimeoutMs: number;
	private readonly onSettingsRequest?: (request: {
		reason: string;
		requested: RequestedAnalysisSettings;
	}) => void;
	private readonly knownFens = new SvelteSet<string>();
	private steeringCatalog: SteeringVectorMetadata[] | null = null;
	private activeSearchController: AbortController | null = null;
	private generation = 0;

	constructor(options: ChessToolExecutorOptions) {
		this.getEngine = options.getEngine;
		this.getAnalysisSettings = options.getAnalysisSettings;
		this.getKnownFens = options.getKnownFens ?? (() => []);
		this.getCurrentFen = options.getCurrentFen ?? (() => '');
		this.getPhysicalFens = options.getPhysicalFens ?? (() => [this.getCurrentFen()]);
		this.getBoardId = options.getBoardId ?? (() => 'board-1');
		this.getConversation = options.getConversation ?? (() => null);
		this.getSearchService = options.getSearchService ?? (() => null);
		this.searchStore = options.searchStore ?? new SearchStore();
		this.onSettingsRequest = options.onSettingsRequest;
		this.searchTimeoutMs = options.searchTimeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS;
		this.cache = options.cache ?? new AnalysisStore();
	}

	setKnownFensProvider(provider: () => string[]): void {
		this.getKnownFens = provider;
	}

	private rememberFen(fen: string): void {
		this.knownFens.add(fen);
	}

	private refreshKnownFens(): void {
		for (const fen of this.getKnownFens()) this.knownFens.add(fen);
	}

	motifSummary(fen: string): string {
		assertFen(fen);
		this.rememberFen(fen);
		return `Motif summary for ${fen}\n\n${formatMotifSummary(extractMotifRecord(fen))}`;
	}

	engineSummary(snapshot: EngineContext, fen: string): string {
		const turn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
		return `Analysis for ${fen}\n\n${formatEngineSummary(snapshot, turn, { rawLimit: 12 })}`;
	}

	async execute(toolName: string, input: unknown): Promise<unknown> {
		switch (toolName) {
			case 'get_motifs': {
				const { fen } = getMotifsSchema.parse(input);
				return this.motifSummary(fen);
			}
			case 'search_position': {
				const args = searchPositionSchema.parse(input);
				return this.searchPosition(args);
			}
			case 'find_steering_vectors': {
				const args = findSteeringVectorsSchema.parse(input);
				return this.findSteeringVectors(args);
			}
			case 'analyse_position': {
				const args = analysePositionSchema.parse(input);
				return this.analyse(args);
			}
			case 'virtual_board': {
				const args = virtualBoardSchema.parse(input);
				return this.virtualBoard(args);
			}
			case 'render_board': {
				const args = renderBoardSchema.parse(input);
				return this.renderBoard(args);
			}
			case 'request_analysis_settings': {
				const args = requestAnalysisSettingsSchema.parse(input);
				return this.requestSettings(args);
			}
			default:
				throw new Error(`Unknown tool: ${toolName}`);
		}
	}

	private async searchPosition(
		args: ReturnType<typeof searchPositionSchema.parse>
	): Promise<string> {
		let board: VirtualBoard | null = null;
		let fen: string;
		if (args.boardId !== undefined) {
			const conversation = this.getConversation();
			board = conversation?.getVirtualBoard(args.boardId) ?? null;
			if (!board) throw new Error(`Unknown virtual board: ${args.boardId}`);
			fen = board.currentFen;
		} else {
			fen = args.fen?.trim() || this.getCurrentFen().trim();
			if (!fen) throw new Error('Pass either a fen or a virtual board boardId.');
		}
		assertFen(fen);
		this.rememberFen(fen);

		if (args.ann?.exact) {
			throw new Error(
				'Exact position search is too expensive for the coach: it scans the full snapshot and can hang. Use ANN with a higher nprobes or candidate_limit, or ask the user to run Exact from the Search tab.'
			);
		}
		const request = this.searchRequest(args, fen);
		const service = this.getSearchService() ?? UNAVAILABLE_SEARCH_SERVICE;
		const generation = this.generation;
		const controller = new AbortController();
		this.activeSearchController = controller;
		let response: PositionSearchResponse;
		try {
			response = await runSearchRequest((signal) => service.search(request, signal), {
				timeoutMs: this.searchTimeoutMs,
				signal: controller.signal
			});
		} catch (caught) {
			if (isAbortError(caught) && generation !== this.generation) {
				throw new Error('The search request was stopped.', { cause: caught });
			}
			throw caught;
		} finally {
			if (this.activeSearchController === controller) this.activeSearchController = null;
		}
		if (generation !== this.generation) {
			throw new Error('The search request was stopped.');
		}

		if (board) {
			this.getConversation()?.recordVirtualSearch(board.id, fen, request, response, 'coach');
		} else if (this.getPhysicalFens().includes(fen)) {
			this.searchStore.recordPhysical(this.getBoardId(), fen, request, response, 'coach');
		}

		return this.searchSummary(response);
	}

	private searchRequest(
		args: ReturnType<typeof searchPositionSchema.parse>,
		fen: string
	): PositionSearchRequest {
		const hybrid = args.hybrid;
		const ann = args.ann;
		const filters = args.filters;
		return {
			query: { fen },
			limit: args.limit ?? 20,
			candidate_limit: args.candidate_limit ?? 500,
			group_by: args.group_by ?? 'position',
			hybrid: {
				motif_strength: hybrid?.motif_strength ?? 0,
				motif_weights: hybrid?.motif_weights ?? {},
				piece_strength: hybrid?.piece_strength ?? 0,
				square_weights: hybrid?.square_weights ?? [],
				piece_type_weights: hybrid?.piece_type_weights ?? {}
			},
			steering: (args.steering ?? []).map((item) => ({
				key: item.key,
				strength: item.strength
			})),
			ann: {
				nprobes: ann?.nprobes ?? 20,
				refine_factor: ann?.refine_factor ?? null,
				exact: ann?.exact ?? false
			},
			filters: {
				position: filters?.position ?? {},
				game: filters?.game ?? {}
			},
			...(args.cursor ? { cursor: args.cursor } : {})
		};
	}

	private formatResultPosition(position: SearchPositionInfo): string {
		return `${position.fen} (ply ${position.ply}, ${position.result}, ${position.utc_date})`;
	}

	private formatResultGame(game: SearchGameInfo): string {
		return `${game.white} vs ${game.black} (${game.result}, ${game.year}, ${game.event}, Elo ${game.white_elo}/${game.black_elo}, ECO ${game.eco})`;
	}

	private formatSearchResult(result: SearchResult): string {
		const position = result.position ?? result.best_position;
		const scores = result.scores;
		const lines = [
			`${result.rank}. ${position ? this.formatResultPosition(position) : 'No best position'}`,
			`   ${this.formatResultGame(result.game)}`,
			`   Scores: final ${scores.final.toFixed(3)}, semantic ${scores.semantic.toFixed(3)}, motif ${scores.motif.toFixed(3)}, piece ${scores.piece.toFixed(3)}`
		];
		if (result.match_count !== undefined) {
			lines.push(
				`   ${result.match_count} ${result.match_count === 1 ? 'match' : 'matches'} in this game`
			);
		}
		if (result.explanations.matched_motifs.length) {
			lines.push(`   Matched motifs: ${result.explanations.matched_motifs.join(', ')}`);
		}
		lines.push(`   Game ID: ${result.game.game_id}`);
		return lines.join('\n');
	}

	private searchSummary(response: PositionSearchResponse): string {
		const count = `${response.count} ${response.count === 1 ? 'result' : 'results'}`;
		const timing =
			typeof response.timing_ms?.total === 'number'
				? ` in ${response.timing_ms.total.toFixed(1)} ms`
				: '';
		const lines = [
			`Position search for ${response.query.fen}`,
			`${count} from ${response.candidate_count} candidates (${response.reranked ? 'reranked' : 'semantic only'})${timing}`
		];
		if (response.dataset?.snapshot_version) {
			lines.push(`Dataset snapshot: ${response.dataset.snapshot_version}`);
		}
		if (response.query.steering.length) {
			lines.push(
				`Applied steering: ${response.query.steering
					.map((item) => `${item.vector_id} (${item.strength})`)
					.join(', ')}`
			);
		}
		if (response.results.length) {
			lines.push('Results:', ...response.results.map((item) => this.formatSearchResult(item)));
		}
		if (response.next_cursor) {
			lines.push(`Next cursor: ${response.next_cursor}`);
		}
		return lines.join('\n');
	}

	private async findSteeringVectors(
		args: ReturnType<typeof findSteeringVectorsSchema.parse>
	): Promise<string> {
		const service = this.getSearchService() ?? UNAVAILABLE_SEARCH_SERVICE;
		if (!service.listAllSteeringVectors) {
			throw new Error('The steering vector catalogue is not available yet.');
		}
		if (!this.steeringCatalog) {
			this.steeringCatalog = await service.listAllSteeringVectors();
		}
		const tokens = (args.query ?? '')
			.toLowerCase()
			.split(/\s+/)
			.map((token) => token.trim())
			.filter(Boolean);
		const matches = this.steeringCatalog.filter((vector) => {
			if (args.kind && vector.kind.toLowerCase() !== args.kind.toLowerCase()) return false;
			if (args.family && (vector.family ?? '').toLowerCase() !== args.family.toLowerCase()) {
				return false;
			}
			if (
				args.representation &&
				(vector.representation ?? '').toLowerCase() !== args.representation.toLowerCase()
			) {
				return false;
			}
			if (!tokens.length) return true;
			const text = [
				vector.vector_id,
				vector.code,
				vector.name,
				vector.kind,
				vector.family ?? '',
				vector.representation ?? '',
				vector.description ?? ''
			]
				.join(' ')
				.toLowerCase();
			return tokens.every((token) => text.includes(token));
		});
		const limit = Math.min(50, Math.max(1, args.limit ?? 10));
		const shown = matches.slice(0, limit);
		const heading = args.query?.trim()
			? `Steering vectors matching "${args.query.trim()}" (${shown.length} of ${matches.length}):`
			: `Steering vectors (${shown.length} of ${matches.length}):`;
		if (!shown.length) return `${heading}\nNo matching steering vectors.`;
		return [
			heading,
			...shown.map((vector) => {
				const details = [vector.kind, vector.family, vector.representation]
					.filter(Boolean)
					.join(', ');
				const description = vector.description ? ` — ${vector.description}` : '';
				return `- ${vector.vector_id} — ${vector.name} [${details}]${description}`;
			}),
			'Use the vector_id or code as the steering key.'
		].join('\n');
	}

	private async analyse(args: ReturnType<typeof analysePositionSchema.parse>): Promise<string> {
		if (args.boardId !== undefined) {
			return this.analyseVirtualBoard(args);
		}

		const fen = args.fen?.trim();
		if (!fen) throw new Error('Pass either a fen or a virtual board boardId.');
		assertFen(fen);
		this.rememberFen(fen);
		const settings = this.getAnalysisSettings();
		const request = analysisRequestFor(null, settings);
		const cached = this.cache.get(fen, request);
		if (cached) {
			this.recordIfPhysical(fen, request, cached);
			return this.engineSummary(cached, fen);
		}

		const engine = this.getEngine();
		if (!engine) throw new Error('The analysis engine is not available.');
		const generation = this.generation;
		const snapshot = await engine.analyse(fen, request);
		if (generation !== this.generation) throw new Error('The tool analysis was stopped.');
		this.recordIfPhysical(fen, request, snapshot);
		this.cache.set(fen, request, snapshot);
		return this.engineSummary(snapshot, fen);
	}

	private async analyseVirtualBoard(
		args: ReturnType<typeof analysePositionSchema.parse>
	): Promise<string> {
		const conversation = this.getConversation();
		const board = conversation?.getVirtualBoard(args.boardId ?? '') ?? null;
		if (!board) throw new Error(`Unknown virtual board: ${args.boardId}`);

		const fen = board.currentFen;
		assertFen(fen);
		this.rememberFen(fen);
		const base = analysisRequestFor(null, this.getAnalysisSettings());
		const request: AnalysisRequest = {
			...base,
			...(args.depth !== undefined ? { depth: args.depth } : {}),
			...(args.multipv !== undefined ? { multipv: args.multipv } : {}),
			...(args.hash !== undefined ? { hash: args.hash } : {}),
			...(args.threads !== undefined ? { threads: args.threads } : {})
		};

		let snapshot = board.getAnalysis(fen, request)?.snapshot ?? this.cache.get(fen, request);
		if (!snapshot) {
			const engine = this.getEngine();
			if (!engine) throw new Error('The analysis engine is not available.');
			const generation = this.generation;
			snapshot = await engine.analyse(fen, request);
			if (generation !== this.generation) throw new Error('The tool analysis was stopped.');
			this.cache.set(fen, request, snapshot);
		}
		if (!board.getAnalysis(fen, request)) {
			conversation?.recordVirtualAnalysis(board.id, fen, request, snapshot);
		}

		return `Analysis for virtual board ${board.id} (${fen})\n\n${formatEngineSummary(snapshot, fen.split(' ')[1] === 'b' ? 'b' : 'w', { rawLimit: 12 })}`;
	}

	private recordIfPhysical(fen: string, request: AnalysisRequest, snapshot: EngineContext): void {
		if (!this.getPhysicalFens().includes(fen)) return;
		this.cache.recordPhysical(this.getBoardId(), fen, request, snapshot, 'coach');
	}

	private requestSettings(args: ReturnType<typeof requestAnalysisSettingsSchema.parse>): string {
		const requested: RequestedAnalysisSettings = {
			...(args.depth !== undefined ? { depth: args.depth } : {}),
			...(args.multipv !== undefined ? { multipv: args.multipv } : {}),
			...(args.hash !== undefined ? { hash: args.hash } : {}),
			...(args.threads !== undefined ? { threads: args.threads } : {})
		};
		this.onSettingsRequest?.({ reason: args.reason, requested });
		const current = this.getAnalysisSettings();
		return [
			'Analysis settings request shown to the user. The settings were not changed.',
			`Current settings: depth ${current.depth}, lines ${current.multipv}, hash ${current.hash} MB, threads ${current.threads}.`,
			'Answer with the evidence already available, or explain the limitation while the user decides.'
		].join('\n');
	}

	private virtualBoard(args: ReturnType<typeof virtualBoardSchema.parse>): string {
		const conversation = this.getConversation();
		if (!conversation) {
			throw new Error('No coach conversation is available for virtual boards.');
		}

		let board: VirtualBoard | null = null;
		if (args.boardId !== undefined) {
			board = conversation.getVirtualBoard(args.boardId);
			if (!board) throw new Error(`Unknown virtual board: ${args.boardId}`);
		}

		let startFen: string | null = null;
		let parent: VirtualBoardParent | null = board?.parent ?? null;
		if (!args.clear) {
			if (args.fen?.trim()) {
				startFen = args.fen.trim();
				assertFen(startFen);
			} else if (board) {
				startFen = board.currentFen;
				assertFen(startFen);
			} else {
				startFen = this.getCurrentFen().trim();
				if (!startFen) {
					throw new Error('No position is available. Pass a FEN to the virtual board.');
				}
				assertFen(startFen);
				parent = { kind: 'physical', boardId: this.getBoardId(), fen: startFen };
			}
		}

		const chess = startFen ? new Chess(startFen) : new Chess();
		if (!startFen) chess.clear();
		const edited = (args.pieces?.length ?? 0) > 0;

		for (const entry of args.pieces ?? []) {
			if (!isSquare(entry.square)) {
				throw new Error(`Invalid square "${entry.square}". Use algebraic squares such as "d5".`);
			}
			if (!entry.piece?.trim()) {
				chess.remove(entry.square);
				continue;
			}
			if (!chess.put(parsePiece(entry.piece), entry.square)) {
				throw new Error(
					`Could not place "${entry.piece}" on ${entry.square}; the position already has a king of that colour.`
				);
			}
		}

		for (const move of args.moves ?? []) {
			const normalized = normalizeMove(move);
			if (!normalized) throw new Error(`Empty move in the virtual board call.`);
			try {
				chess.move(normalized);
			} catch {
				const legal = chess.moves();
				throw new Error(
					`Illegal move "${move}" in ${chess.fen()}. Legal moves: ${legal.length > 0 ? legal.join(', ') : '(none)'}`
				);
			}
		}

		const fields = chess.fen().trim().split(/\s+/);
		fields[2] = removeImpossibleCastlingRights(chess, fields[2] === '-' ? '' : fields[2]) || '-';
		if (args.castling !== undefined) fields[2] = args.castling.trim() || '-';
		if (args.enPassant !== undefined) fields[3] = args.enPassant?.trim() || '-';
		else if (edited) fields[3] = '-';
		if (args.turn !== undefined) {
			fields[1] = args.turn;
			fields[3] = '-';
		}
		if (args.halfmove !== undefined) fields[4] = String(args.halfmove);
		if (args.fullmove !== undefined) fields[5] = String(args.fullmove);

		const fen = fields.join(' ');
		const finalChess = new Chess(fen);
		this.rememberFen(fen);

		if (board) {
			board.applyFen(fen);
		} else {
			board = conversation.createVirtualBoard({ fen, label: args.label, parent });
		}

		return [
			`Virtual board ${board.id} (${board.label})`,
			`Board id: ${board.id}`,
			`FEN: ${fen}`,
			`Status: ${positionStatus(finalChess)}`,
			`Legal moves (SAN): ${finalChess.moves().join(' ') || '(none)'}`,
			'',
			asciiBoard(finalChess),
			'',
			`Use boardId "${board.id}" with analyse_position or virtual_board. Do not retype it from memory.`
		].join('\n');
	}

	private renderBoard(args: ReturnType<typeof renderBoardSchema.parse>): {
		rendered: true;
		fen: string;
		orientation: 'white' | 'black';
		highlights: string[];
		arrows: { from: string; to: string }[];
		caption?: string;
		note: string;
	} {
		assertFen(args.fen);
		const currentFen = this.getCurrentFen();
		if (currentFen && args.fen === currentFen) {
			throw new Error(
				'The current position is already visible on the main board. Do not render it again; explain the squares and plans in prose, or render a key downstream position instead.'
			);
		}

		this.refreshKnownFens();
		if (!this.knownFens.has(args.fen)) {
			throw new Error(
				'render_board only accepts a FEN from the current context or a previous tool result. Call get_motifs or analyse_position for a new position first.'
			);
		}

		return {
			rendered: true,
			fen: args.fen,
			orientation: args.orientation ?? (args.fen.split(' ')[1] === 'b' ? 'black' : 'white'),
			highlights: args.highlights ?? [],
			arrows: args.arrows ?? [],
			...(args.caption ? { caption: args.caption } : {}),
			note: 'The board is displayed in the chat. Refer to it explicitly in your answer.'
		};
	}

	stop(): void {
		this.generation += 1;
		this.activeSearchController?.abort();
		this.activeSearchController = null;
	}

	dispose(): void {
		this.stop();
	}
}
