import { Chess, type Square } from 'chess.js';
import { loadDefaultGame } from '../chess/default-game.js';
import { GameTree } from '../chess/game-tree.svelte.js';
import type { PgnGame } from '../chess/pgn.js';
import { SetupPosition, START_FEN, type CastlingSelection } from '../chess/setup.js';
import { describeStatus } from '../chess/status.js';
import type { BoardMove, LegalMove, SetupPiece } from '../chess/types.js';
import { replayPvMoves } from '../engine/pv.js';
import type { PreviewState } from '../engine/preview.js';
import { ExplanationChat } from '../llm/chat.svelte.js';
import { CoachConversation } from './coach-conversation.svelte.js';

export type BoardSource =
	{ kind: 'start' } | { kind: 'fen'; fen: string } | { kind: 'default-game' };

export interface BoardConversation {
	conversation: CoachConversation;
	dispose?: () => void;
}

export type BoardConversationFactory = (board: PhysicalBoard) => BoardConversation;

export interface PhysicalBoardOptions {
	id: string;
	title: string;
	source: BoardSource;
	createConversation?: BoardConversationFactory;
}

/**
 * One physical board: its game tree, focused position, editing state and coach
 * conversation. Temporary view state such as a PV preview never changes the
 * focused tree node and therefore never changes the board's canonical FEN.
 */
export class PhysicalBoard {
	readonly id: string;
	title = $state('');
	readonly tree: GameTree;
	mode = $state<'play' | 'setup'>('play');
	tab = $state('moves');
	preview = $state<PreviewState | null>(null);
	setupFen = $state(START_FEN);
	setupTurn = $state<'w' | 'b'>('w');
	setupCastling = $state<CastlingSelection>({ K: true, Q: true, k: true, q: true });
	setupError = $state('');
	readonly conversation: CoachConversation;

	private readonly setupPosition = new SetupPosition();
	private readonly disposeConversation?: () => void;

	constructor(options: PhysicalBoardOptions) {
		this.id = options.id;
		this.title = options.title;
		this.tree = new GameTree(initialFen(options.source));
		if (options.source.kind === 'default-game') {
			loadDefaultGame(this.tree);
		}

		const created = options.createConversation?.(this) ?? {
			conversation: new CoachConversation(noConversation())
		};
		this.conversation = created.conversation;
		this.disposeConversation = created.dispose;
		this.syncSetup();
	}

	get fen(): string {
		return this.tree.current.fen;
	}

	get moveList(): string[] {
		const moves: string[] = [];
		let node = this.tree.current;
		while (node.parent) {
			if (node.move) moves.unshift(node.move.san);
			node = node.parent;
		}
		return moves;
	}

	get allFens(): string[] {
		const fens: string[] = [];
		const visit = (node: typeof this.tree.root) => {
			fens.push(node.fen);
			for (const child of node.children) visit(child);
		};
		visit(this.tree.root);
		return fens;
	}

	get lastMove() {
		return this.tree.current.move;
	}

	get status(): string {
		return describeStatus(new Chess(this.fen));
	}

	get finished(): boolean {
		return new Chess(this.fen).isGameOver();
	}

	legalMovesFrom(square: string): LegalMove[] {
		const chess = new Chess(this.fen);
		return chess.moves({ square: square as Square, verbose: true }).map((move) => ({
			to: move.to,
			promotion: move.promotion
		}));
	}

	playMove(move: BoardMove): boolean {
		const chess = new Chess(this.fen);

		try {
			const result = chess.move({ from: move.from, to: move.to, promotion: move.promotion });
			this.tree.addMove({
				from: result.from,
				to: result.to,
				promotion: result.promotion,
				san: result.san,
				fen: chess.fen()
			});
			this.preview = null;
			return true;
		} catch {
			return false;
		}
	}

	copyLine(pv: string[]): void {
		this.tree.addLine(replayPvMoves(this.fen, pv));
		this.preview = null;
	}

	setPreview(preview: PreviewState | null): void {
		this.preview = preview;
	}

	clearPreview(): void {
		this.preview = null;
	}

	importFen(fen: string): void {
		this.mode = 'play';
		this.tab = 'moves';
		this.setupError = '';
		this.preview = null;
		this.tree.reset(fen);
	}

	importPgn(game: PgnGame): void {
		this.mode = 'play';
		this.tab = 'moves';
		this.setupError = '';
		this.preview = null;
		this.tree.reset(game.startFen);

		for (const move of game.moves) {
			this.tree.addMove(move);
		}
	}

	private syncSetup(): void {
		this.setupFen = this.setupPosition.fen;
		this.setupTurn = this.setupPosition.turn;
		this.setupCastling = this.setupPosition.castling;
	}

	enterSetup(): void {
		this.setupPosition.load(this.fen);
		this.setupError = '';
		this.preview = null;
		this.syncSetup();
		this.mode = 'setup';
		this.tab = 'setup';
	}

	placePiece(piece: SetupPiece, square: string): void {
		this.setupPosition.place(piece, square as Square);
		this.setupError = '';
		this.syncSetup();
	}

	setupMove(move: BoardMove): void {
		this.setupPosition.move(move.from as Square, move.to as Square);
		this.setupError = '';
		this.syncSetup();
	}

	setupRemove(square: string): void {
		this.setupPosition.remove(square as Square);
		this.setupError = '';
		this.syncSetup();
	}

	setSetupTurn(turn: 'w' | 'b'): void {
		this.setupPosition.setTurn(turn);
		this.setupError = '';
		this.syncSetup();
	}

	setSetupCastling(castling: CastlingSelection): void {
		this.setupPosition.setCastling(castling);
		this.setupError = '';
		this.syncSetup();
	}

	clearSetup(): void {
		this.setupPosition.clear();
		this.setupError = '';
		this.syncSetup();
	}

	restoreStartingPosition(): void {
		this.setupPosition.startPosition();
		this.setupError = '';
		this.syncSetup();
	}

	startPlaying(): boolean {
		const validation = this.setupPosition.validate();
		if (!validation.valid) {
			this.setupError = validation.error ?? 'Invalid position.';
			this.tab = 'setup';
			return false;
		}

		this.setupError = '';
		this.preview = null;
		this.tree.reset(this.setupPosition.fen);
		this.mode = 'play';
		this.tab = 'moves';
		return true;
	}

	changeMode(next: 'play' | 'setup'): void {
		if (next === this.mode) return;
		if (next === 'setup') this.enterSetup();
		else this.startPlaying();
	}

	suspend(): void {
		this.clearPreview();
		this.conversation.stop();
	}

	dispose(): void {
		this.conversation.dispose();
		this.disposeConversation?.();
	}
}

function initialFen(source: BoardSource): string {
	switch (source.kind) {
		case 'start':
			return START_FEN;
		case 'fen':
			return source.fen;
		case 'default-game':
			return START_FEN;
	}
}

function noConversation(): ExplanationChat {
	// The default keeps physical-board state usable in unit tests and contexts
	// without the LLM wiring; the workspace provides the real conversation.
	return new ExplanationChat(() => Promise.reject(new Error('No tool executor is configured.')));
}
