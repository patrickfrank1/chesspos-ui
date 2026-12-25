import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { SvelteSet } from 'svelte/reactivity';
import type { EngineService } from '#lib/engine/engine-service.svelte.js';
import type { AnalysisSettings } from '#lib/engine/settings.js';
import { extractMotifRecord } from '#lib/motifs/index.js';
import type { AnalysisRequest } from './analysis-cache.js';
import { analysisRequestFor } from '#lib/state/board-analysis.js';
import { AnalysisStore } from '#lib/state/analysis-store.svelte.js';
import {
	analysePositionSchema,
	getMotifsSchema,
	renderBoardSchema,
	requestAnalysisSettingsSchema,
	virtualBoardSchema
} from './chess-tools.js';
import type { RequestedAnalysisSettings } from './settings-request.js';
import { formatEngineSummary, formatMotifSummary } from './context.js';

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
	onSettingsRequest?: (request: { reason: string; requested: RequestedAnalysisSettings }) => void;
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
	private readonly onSettingsRequest?: (request: {
		reason: string;
		requested: RequestedAnalysisSettings;
	}) => void;
	private readonly knownFens = new SvelteSet<string>();

	constructor(options: ChessToolExecutorOptions) {
		this.getEngine = options.getEngine;
		this.getAnalysisSettings = options.getAnalysisSettings;
		this.getKnownFens = options.getKnownFens ?? (() => []);
		this.getCurrentFen = options.getCurrentFen ?? (() => '');
		this.getPhysicalFens = options.getPhysicalFens ?? (() => [this.getCurrentFen()]);
		this.getBoardId = options.getBoardId ?? (() => 'board-1');
		this.onSettingsRequest = options.onSettingsRequest;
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

	engineSummary(snapshot: Parameters<typeof formatEngineSummary>[0], fen: string): string {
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
				return this.analyse(args.fen);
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

	private async analyse(fen: string): Promise<string> {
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
		const snapshot = await engine.analyse(fen, request);
		this.recordIfPhysical(fen, request, snapshot);
		this.cache.set(fen, request, snapshot);
		return this.engineSummary(snapshot, fen);
	}

	private recordIfPhysical(
		fen: string,
		request: AnalysisRequest,
		snapshot: Parameters<typeof formatEngineSummary>[0]
	): void {
		if (!this.getPhysicalFens().includes(fen)) return;
		if (!snapshot) return;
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
		// Finite analyses are queued on the shared EngineService; there is no
		// independent tool engine pool to stop here.
	}

	dispose(): void {
		this.stop();
	}
}
