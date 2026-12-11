import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { SvelteSet } from 'svelte/reactivity';
import { EngineClient } from '#lib/engine/client.svelte.js';
import { findEngine, type EngineId } from '#lib/engine/engines.js';
import { DEFAULT_LC0_NETWORK, isLc0NetworkId, type Lc0NetworkId } from '#lib/engine/lc0.js';
import { extractMotifRecord } from '#lib/motifs/index.js';
import { AnalysisCache, type AnalysisRequest } from './analysis-cache.js';
import {
	analysePositionSchema,
	getMotifsSchema,
	renderBoardSchema,
	virtualBoardSchema
} from './chess-tools.js';
import { formatEngineSummary, formatMotifSummary, type EngineContext } from './context.js';
import type { LlmSettings } from './settings.js';

interface ToolEngineOptions {
	engine: EngineId;
	network: Lc0NetworkId;
	depth: number;
	multipv: number;
	hash: number;
	threads: number;
}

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

function snapshotFrom(client: EngineClient): EngineContext {
	return {
		name: client.name || client.engine.name,
		status:
			client.search === 'searching' ? 'searching' : client.search === 'paused' ? 'paused' : 'idle',
		lines: [...client.lines],
		raw: [...client.raw]
	};
}

async function waitFor(
	check: () => boolean,
	timeoutMs: number,
	message: string,
	shouldStop?: () => boolean
): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (shouldStop?.()) throw new Error('The tool analysis was stopped.');
		if (check()) return;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error(message);
}

function engineErrored(client: EngineClient): boolean {
	return client.status === 'error';
}

/** Lazily owns one engine worker per engine/network combination. */
class ToolEnginePool {
	private readonly clients = new Map<string, EngineClient>();
	private readonly queues = new Map<string, Promise<unknown>>();
	private generation = 0;

	analyse(fen: string, options: ToolEngineOptions): Promise<EngineContext> {
		const key = `${options.engine}|${options.network}`;
		const previous = this.queues.get(key) ?? Promise.resolve();
		const next = previous.catch(() => undefined).then(() => this.run(key, fen, options));
		this.queues.set(key, next);
		return next;
	}

	stopAll(): void {
		this.generation += 1;
		for (const client of this.clients.values()) client.dispose();
		this.clients.clear();
	}

	private async run(key: string, fen: string, options: ToolEngineOptions): Promise<EngineContext> {
		const generation = this.generation;
		const stopped = () => generation !== this.generation;
		const client = this.client(key, options);

		try {
			if (client.status === 'idle') client.start();

			await waitFor(
				() => client.status === 'ready' || client.status === 'error',
				20_000,
				'The engine did not become ready in time.',
				stopped
			);
			if (client.status !== 'ready') {
				throw new Error(client.error || 'The engine could not be started.');
			}

			client.analyse(fen, {
				depth: options.depth,
				multipv: options.multipv,
				hash: options.hash,
				threads: options.threads
			});

			await waitFor(
				() =>
					engineErrored(client) ||
					(client.fen === fen && client.lines.length > 0 && client.search !== 'searching'),
				30_000,
				'The engine did not return an analysis in time.',
				stopped
			);
			if (engineErrored(client)) {
				throw new Error(client.error || 'The engine failed while analysing the position.');
			}
			if (client.fen !== fen || client.lines.length === 0) {
				throw new Error('The engine did not return an analysis for that position.');
			}

			return snapshotFrom(client);
		} catch (error) {
			// Never leave a timed-out or stopped search burning CPU in the tab.
			if (client.search === 'searching') client.pause();
			throw error;
		}
	}

	private client(key: string, options: ToolEngineOptions): EngineClient {
		const existing = this.clients.get(key);
		if (existing) return existing;

		const client = new EngineClient(
			findEngine(options.engine),
			typeof crossOriginIsolated !== 'undefined' ? crossOriginIsolated : false,
			undefined,
			options.network
		);
		this.clients.set(key, client);
		return client;
	}

	dispose(): void {
		this.stopAll();
	}
}

export interface ChessToolExecutorOptions {
	getClient: () => EngineClient | null;
	getSettings: () => LlmSettings;
	getKnownFens?: () => string[];
	getCurrentFen?: () => string;
	cache?: AnalysisCache;
}

/**
 * Executes the client-side tools that the LLM can call. The same formatting
 * functions are used by the initial context, so a tool result and the
 * pre-filled context are consistent.
 */
export class ChessToolExecutor {
	private readonly pool = new ToolEnginePool();
	private readonly cache: AnalysisCache;
	private readonly getClient: () => EngineClient | null;
	private readonly getSettings: () => LlmSettings;
	private getKnownFens: () => string[];
	private readonly getCurrentFen: () => string;
	private readonly knownFens = new SvelteSet<string>();
	private sharedGeneration = 0;

	constructor(options: ChessToolExecutorOptions) {
		this.getClient = options.getClient;
		this.getSettings = options.getSettings;
		this.getKnownFens = options.getKnownFens ?? (() => []);
		this.getCurrentFen = options.getCurrentFen ?? (() => '');
		this.cache = options.cache ?? new AnalysisCache();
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
			default:
				throw new Error(`Unknown tool: ${toolName}`);
		}
	}

	private async analyse(args: ReturnType<typeof analysePositionSchema.parse>): Promise<string> {
		assertFen(args.fen);
		this.rememberFen(args.fen);
		if (args.network && !isLc0NetworkId(args.network)) {
			throw new Error(`Unknown Leela network: ${args.network}`);
		}
		const current = this.getClient();
		const settings = this.getSettings();
		const wantsDefaults =
			args.engine === undefined &&
			args.network === undefined &&
			args.depth === undefined &&
			args.multipv === undefined &&
			args.hash === undefined &&
			args.threads === undefined;

		// When the settings are omitted, reuse the analysis that the panel
		// already kicked off. If it is still running, wait for the async result
		// instead of starting a second engine worker.
		if (current && wantsDefaults && current.fen === args.fen) {
			const request = this.requestFor(args, current);
			if (current.search === 'searching') {
				const generation = this.sharedGeneration;
				await waitFor(
					() => current.search !== 'searching' && current.lines.length > 0,
					20_000,
					'The running analysis did not finish in time.',
					() => generation !== this.sharedGeneration
				);
			} else if (current.lines.length === 0) {
				const cached = this.cache.get(args.fen, request);
				if (cached) return this.engineSummary(cached, args.fen);

				current.analyse(args.fen, {
					depth: settings.engine.depth,
					multipv: settings.engine.multipv,
					hash: settings.engine.hash,
					threads: settings.engine.threads
				});
				const generation = this.sharedGeneration;
				await waitFor(
					() => current.search !== 'searching' && current.lines.length > 0,
					20_000,
					'The running analysis did not finish in time.',
					() => generation !== this.sharedGeneration
				);
			}

			if (current.fen === args.fen && current.lines.length > 0) {
				const snapshot = snapshotFrom(current);
				this.cache.set(args.fen, request, snapshot);
				return this.engineSummary(snapshot, args.fen);
			}
		}

		const request = this.requestFor(args, current);
		const cached = this.cache.get(args.fen, request);
		if (cached) return this.engineSummary(cached, args.fen);

		const snapshot = await this.pool.analyse(args.fen, request);
		this.cache.set(args.fen, request, snapshot);
		return this.engineSummary(snapshot, args.fen);
	}

	private requestFor(
		args: ReturnType<typeof analysePositionSchema.parse>,
		current: EngineClient | null
	): AnalysisRequest {
		const settings = this.getSettings();
		return {
			engine: args.engine ?? current?.engine.id ?? 'lite',
			network:
				args.network && isLc0NetworkId(args.network)
					? args.network
					: (current?.network ?? DEFAULT_LC0_NETWORK),
			depth: Math.min(args.depth ?? settings.engine.depth, 24),
			multipv: args.multipv ?? settings.engine.multipv,
			hash: args.hash ?? settings.engine.hash,
			threads: args.threads ?? settings.engine.threads
		};
	}

	private virtualBoard(args: ReturnType<typeof virtualBoardSchema.parse>): string {
		const startFen = args.fen?.trim() || this.getCurrentFen().trim();
		if (!args.clear && !startFen) {
			throw new Error('No position is available. Pass a FEN to the virtual board.');
		}
		if (!args.clear) assertFen(startFen);

		const chess = args.clear ? new Chess() : new Chess(startFen);
		if (args.clear) chess.clear();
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

		return [
			'Virtual board',
			`FEN: ${fen}`,
			`Status: ${positionStatus(finalChess)}`,
			`Legal moves (SAN): ${finalChess.moves().join(' ') || '(none)'}`,
			'',
			asciiBoard(finalChess),
			'',
			'Use this exact FEN in analyse_position, get_motifs or render_board. Do not retype it from memory.'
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
		this.sharedGeneration += 1;
		this.pool.stopAll();
	}

	dispose(): void {
		this.pool.dispose();
	}
}
