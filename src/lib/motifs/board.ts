import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { Side } from './schema.js';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
	readonly type: PieceType;
	readonly color: Side;
}

export const PIECE_ORDER: readonly PieceType[] = ['p', 'n', 'b', 'r', 'q', 'k'];

export const PIECE_VALUES: Readonly<Record<PieceType, number>> = {
	p: 1,
	n: 3,
	b: 3,
	r: 5,
	q: 9,
	k: 0
};

/** The king is more valuable than any piece for pin detection. */
export const PIN_VALUES: Readonly<Record<PieceType, number>> = {
	...PIECE_VALUES,
	k: 100
};

export const SQUARE_COLOUR_LIGHT = 0;
export const SQUARE_COLOUR_DARK = 1;

const FILES = 'abcdefgh';
const KNIGHT_OFFSETS = [
	[1, 2],
	[2, 1],
	[2, -1],
	[1, -2],
	[-1, -2],
	[-2, -1],
	[-2, 1],
	[-1, 2]
] as const;
const KING_OFFSETS = [
	[1, 0],
	[1, 1],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[-1, -1],
	[0, -1],
	[1, -1]
] as const;
export const ORTHOGONAL = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1]
] as const;
export const DIAGONAL = [
	[1, 1],
	[1, -1],
	[-1, 1],
	[-1, -1]
] as const;
export const SLIDER_TYPES: readonly PieceType[] = ['b', 'r', 'q'];

export function squareIndex(file: number, rank: number): number {
	return rank * 8 + file;
}

export function fileOf(square: number): number {
	return square % 8;
}

export function rankOf(square: number): number {
	return Math.floor(square / 8);
}

export function inBounds(file: number, rank: number): boolean {
	return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

export function squareName(square: number): string {
	return `${FILES[fileOf(square)]}${rankOf(square) + 1}`;
}

export function parseSquare(name: string): number {
	if (!/^[a-h][1-8]$/.test(name)) throw new Error(`Invalid square: ${name}`);
	return squareIndex(name.charCodeAt(0) - 97, Number(name[1]) - 1);
}

/** 0 = light, 1 = dark. */
export function squareColour(square: number): number {
	return (fileOf(square) + rankOf(square)) % 2 === 0 ? SQUARE_COLOUR_DARK : SQUARE_COLOUR_LIGHT;
}

/** Chebyshev distance, matching `chess.square_distance`. */
export function squareDistance(first: number, second: number): number {
	return Math.max(
		Math.abs(fileOf(first) - fileOf(second)),
		Math.abs(rankOf(first) - rankOf(second))
	);
}

export function relRank(square: number, side: Side): number {
	const rank = rankOf(square) + 1;
	return side === 'w' ? rank : 9 - rank;
}

export function advanceSquare(square: number, side: Side): number | null {
	const rank = rankOf(square) + (side === 'w' ? 1 : -1);
	if (!inBounds(fileOf(square), rank)) return null;
	return squareIndex(fileOf(square), rank);
}

export function sliderTypes(df: number, dr: number): readonly PieceType[] {
	return df === 0 || dr === 0 ? ['r', 'q'] : ['b', 'q'];
}

function isAligned(first: number, second: number): boolean {
	const fileGap = Math.abs(fileOf(first) - fileOf(second));
	const rankGap = Math.abs(rankOf(first) - rankOf(second));
	return (fileGap === 0 && rankGap > 0) || (rankGap === 0 && fileGap > 0) || fileGap === rankGap;
}

/** Squares strictly between two aligned squares. */
export function between(first: number, second: number): number[] {
	if (first === second || !isAligned(first, second)) return [];
	const df = Math.sign(fileOf(second) - fileOf(first));
	const dr = Math.sign(rankOf(second) - rankOf(first));
	const squares: number[] = [];
	let file = fileOf(first) + df;
	let rank = rankOf(first) + dr;
	while (file !== fileOf(second) || rank !== rankOf(second)) {
		squares.push(squareIndex(file, rank));
		file += df;
		rank += dr;
	}
	return squares;
}

export interface RayEntry {
	readonly square: number;
	readonly piece: Piece;
}

/**
 * A parsed chess position with the geometric primitives the motif extractor
 * needs. Legal-move facts come from chess.js; attack maps are computed here so
 * that pseudo-legal mobility and ray geometry are independent of whose turn it
 * is.
 */
export class Board {
	readonly fen: string;
	readonly pieces: readonly (Piece | null)[];
	readonly turn: Side;
	readonly castling: string;
	readonly epSquare: number | null;
	readonly halfmove: number;
	readonly fullmove: number;
	readonly legalMoves: readonly Move[];
	readonly hasLegalEnPassant: boolean;
	readonly isCheck: boolean;
	readonly isCheckmate: boolean;
	readonly isStalemate: boolean;
	readonly isInsufficientMaterial: boolean;
	readonly checks: number;
	readonly mateInOne: boolean;

	private readonly chess: Chess;
	private readonly pieceCache = new Map<number, ReadonlySet<number>>();
	private readonly attackedCache = new Map<Side, ReadonlySet<number>>();
	private readonly pawnAttackCache = new Map<Side, ReadonlySet<number>>();
	private readonly attackersCache = new Map<Side, ReadonlyArray<readonly number[]>>();
	private readonly pseudoCache = new Map<number, ReadonlySet<number>>();
	private readonly pseudoTypeCache = new Map<Side, Readonly<Record<PieceType, number>>>();
	private readonly piecesBySide = new Map<Side, readonly number[]>();
	private readonly pawnsBySide = new Map<Side, readonly number[]>();
	private readonly kingBySide = new Map<Side, number>();
	private readonly materialCache = new Map<Side, number>();

	constructor(fen: string) {
		this.fen = fen;
		this.chess = new Chess(fen);

		const fields = fen.trim().split(/\s+/);
		this.turn = this.chess.turn();
		this.castling = fields[2] ?? '-';
		this.epSquare = fields[3] && fields[3] !== '-' ? parseSquare(fields[3]) : null;
		this.halfmove = Number(fields[4] ?? 0);
		this.fullmove = Number(fields[5] ?? 1);

		const squares: (Piece | null)[] = Array.from({ length: 64 }, () => null);
		for (const row of this.chess.board()) {
			for (const entry of row) {
				if (!entry) continue;
				squares[parseSquare(entry.square)] = {
					type: entry.type,
					color: entry.color
				};
			}
		}
		this.pieces = Object.freeze(squares);

		for (const side of ['w', 'b'] as const) {
			const pieces: number[] = [];
			for (let square = 63; square >= 0; square -= 1) {
				const piece = squares[square];
				if (piece?.color === side) pieces.push(square);
			}
			this.piecesBySide.set(side, Object.freeze(pieces));
			this.pawnsBySide.set(
				side,
				Object.freeze(pieces.filter((square) => this.pieces[square]?.type === 'p'))
			);
			const king = pieces.find((square) => this.pieces[square]?.type === 'k');
			if (king === undefined) throw new Error('Board has no king');
			this.kingBySide.set(side, king);
		}

		this.legalMoves = Object.freeze(this.chess.moves({ verbose: true }));
		this.hasLegalEnPassant = this.legalMoves.some((move) => move.flags.includes('e'));
		this.isCheck = this.chess.isCheck();
		this.isCheckmate = this.chess.isCheckmate();
		this.isStalemate = this.chess.isStalemate();
		this.isInsufficientMaterial = this.chess.isInsufficientMaterial();

		let checks = 0;
		let mateInOne = false;
		for (const move of this.legalMoves) {
			this.chess.move({ from: move.from, to: move.to, promotion: move.promotion });
			if (this.chess.isCheck()) checks += 1;
			if (this.chess.isCheckmate()) mateInOne = true;
			this.chess.undo();
		}
		this.checks = checks;
		this.mateInOne = mateInOne;
	}

	pieceAt(square: number): Piece | null {
		return this.pieces[square] ?? null;
	}

	piecesFor(side: Side): readonly number[] {
		const pieces = this.piecesBySide.get(side);
		if (!pieces) throw new Error(`Missing side: ${side}`);
		return pieces;
	}

	piecesOfType(side: Side, type: PieceType): readonly number[] {
		return this.piecesFor(side).filter((square) => this.pieceAt(square)?.type === type);
	}

	pawns(side: Side): readonly number[] {
		const pawns = this.pawnsBySide.get(side);
		if (!pawns) throw new Error(`Missing side: ${side}`);
		return pawns;
	}

	kingSquare(side: Side): number {
		const square = this.kingBySide.get(side);
		if (square === undefined) throw new Error(`Missing king for ${side}`);
		return square;
	}

	materialTotal(side: Side): number {
		const cached = this.materialCache.get(side);
		if (cached !== undefined) return cached;
		const total = this.piecesFor(side).reduce((sum, square) => {
			const piece = this.pieceAt(square);
			return sum + (piece ? PIECE_VALUES[piece.type] : 0);
		}, 0);
		this.materialCache.set(side, total);
		return total;
	}

	/** Squares attacked by a single piece, including the first blocker. */
	attacksFrom(square: number): ReadonlySet<number> {
		const cached = this.pieceCache.get(square);
		if (cached) return cached;

		const piece = this.pieceAt(square);
		const attacks = new Set<number>();
		if (!piece) {
			this.pieceCache.set(square, attacks);
			return attacks;
		}

		if (piece.type === 'p') {
			const direction = piece.color === 'w' ? 1 : -1;
			for (const df of [-1, 1]) {
				const file = fileOf(square) + df;
				const rank = rankOf(square) + direction;
				if (inBounds(file, rank)) attacks.add(squareIndex(file, rank));
			}
		} else if (piece.type === 'n' || piece.type === 'k') {
			const offsets = piece.type === 'n' ? KNIGHT_OFFSETS : KING_OFFSETS;
			for (const [df, dr] of offsets) {
				const file = fileOf(square) + df;
				const rank = rankOf(square) + dr;
				if (inBounds(file, rank)) attacks.add(squareIndex(file, rank));
			}
		} else {
			const directions: readonly (readonly [number, number])[] =
				piece.type === 'b'
					? DIAGONAL
					: piece.type === 'r'
						? ORTHOGONAL
						: [...ORTHOGONAL, ...DIAGONAL];
			for (const [df, dr] of directions) {
				let file = fileOf(square) + df;
				let rank = rankOf(square) + dr;
				while (inBounds(file, rank)) {
					const target = squareIndex(file, rank);
					attacks.add(target);
					if (this.pieceAt(target)) break;
					file += df;
					rank += dr;
				}
			}
		}

		this.pieceCache.set(square, attacks);
		return attacks;
	}

	attackedUnion(side: Side): ReadonlySet<number> {
		const cached = this.attackedCache.get(side);
		if (cached) return cached;
		const attacked = new Set<number>();
		for (const square of this.piecesFor(side)) {
			for (const target of this.attacksFrom(square)) attacked.add(target);
		}
		this.attackedCache.set(side, attacked);
		return attacked;
	}

	attacked(side: Side, excludeOwn = false): Set<number> {
		const squares = new Set(this.attackedUnion(side));
		if (excludeOwn) {
			for (const square of this.piecesFor(side)) squares.delete(square);
		}
		return squares;
	}

	pawnAttacks(side: Side): ReadonlySet<number> {
		const cached = this.pawnAttackCache.get(side);
		if (cached) return cached;
		const attacked = new Set<number>();
		for (const pawn of this.pawns(side)) {
			for (const target of this.attacksFrom(pawn)) attacked.add(target);
		}
		this.pawnAttackCache.set(side, attacked);
		return attacked;
	}

	attackersBySquare(side: Side): ReadonlyArray<readonly number[]> {
		const cached = this.attackersCache.get(side);
		if (cached) return cached;
		const attackers: number[][] = Array.from({ length: 64 }, () => []);
		for (const attacker of this.piecesFor(side)) {
			for (const target of this.attacksFrom(attacker)) attackers[target].push(attacker);
		}
		const frozen = Object.freeze(attackers.map((squares) => Object.freeze(squares)));
		this.attackersCache.set(side, frozen);
		return frozen;
	}

	attackersOf(square: number, side: Side): readonly number[] {
		return this.attackersBySquare(side)[square];
	}

	/**
	 * Pseudo-legal moves, matching python-chess's `board.attacks` based
	 * mobility: castling is excluded, and pawn pushes are included.
	 */
	pseudoMoves(square: number): ReadonlySet<number> {
		const cached = this.pseudoCache.get(square);
		if (cached) return cached;

		const piece = this.pieceAt(square);
		const moves = new Set<number>();
		if (!piece) {
			this.pseudoCache.set(square, moves);
			return moves;
		}

		if (piece.type === 'p') {
			const direction = piece.color === 'w' ? 1 : -1;
			const rank = rankOf(square);
			const file = fileOf(square);
			const oneRank = rank + direction;
			if (inBounds(file, oneRank)) {
				const one = squareIndex(file, oneRank);
				if (!this.pieceAt(one)) {
					moves.add(one);
					const startRank = piece.color === 'w' ? 1 : 6;
					const twoRank = rank + 2 * direction;
					if (rank === startRank && inBounds(file, twoRank)) {
						const two = squareIndex(file, twoRank);
						if (!this.pieceAt(two)) moves.add(two);
					}
				}
			}
			for (const target of this.attacksFrom(square)) {
				const occupant = this.pieceAt(target);
				if (occupant && occupant.color !== piece.color) {
					moves.add(target);
				} else if (!occupant && target === this.epSquare && this.hasLegalEnPassant) {
					moves.add(target);
				}
			}
		} else {
			for (const target of this.attacksFrom(square)) {
				const occupant = this.pieceAt(target);
				if (!occupant || occupant.color !== piece.color) moves.add(target);
			}
		}

		this.pseudoCache.set(square, moves);
		return moves;
	}

	pseudoByType(side: Side): Readonly<Record<PieceType, number>> {
		const cached = this.pseudoTypeCache.get(side);
		if (cached) return cached;
		const counts: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
		for (const square of this.piecesFor(side)) {
			const piece = this.pieceAt(square);
			if (!piece) continue;
			counts[piece.type] += this.pseudoMoves(square).size;
		}
		this.pseudoTypeCache.set(side, counts);
		return counts;
	}

	/** Every occupied square along a ray, continuing past blockers. */
	ray(square: number, df: number, dr: number): RayEntry[] {
		const entries: RayEntry[] = [];
		let file = fileOf(square) + df;
		let rank = rankOf(square) + dr;
		while (inBounds(file, rank)) {
			const target = squareIndex(file, rank);
			const piece = this.pieceAt(target);
			if (piece) entries.push({ square: target, piece });
			file += df;
			rank += dr;
		}
		return entries;
	}

	isPawnDefended(square: number, side: Side): boolean {
		return this.pawnAttacks(side).has(square);
	}

	isAttackedByPawn(square: number, side: Side): boolean {
		return this.pawnAttacks(side).has(square);
	}

	isPassed(square: number, side: Side): boolean {
		const file = fileOf(square);
		const rank = rankOf(square);
		for (const pawn of this.pawns(side === 'w' ? 'b' : 'w')) {
			if (Math.abs(fileOf(pawn) - file) > 1) continue;
			if (side === 'w' && rankOf(pawn) > rank) return false;
			if (side === 'b' && rankOf(pawn) < rank) return false;
		}
		return true;
	}

	isIsolated(square: number, side: Side): boolean {
		const file = fileOf(square);
		return !this.pawns(side).some((pawn) => Math.abs(fileOf(pawn) - file) === 1);
	}

	isConnected(square: number, side: Side): boolean {
		const file = fileOf(square);
		const rank = rankOf(square);
		return this.pawns(side).some(
			(pawn) =>
				pawn !== square && Math.abs(fileOf(pawn) - file) === 1 && Math.abs(rankOf(pawn) - rank) <= 1
		);
	}

	isBackward(square: number, side: Side): boolean {
		const file = fileOf(square);
		const rank = relRank(square, side);
		const neighbours = this.pawns(side).filter(
			(pawn) => pawn !== square && Math.abs(fileOf(pawn) - file) === 1
		);
		if (neighbours.length === 0) return false;
		if (neighbours.some((pawn) => relRank(pawn, side) <= rank)) return false;
		if (this.isPawnDefended(square, side)) return false;
		const target = advanceSquare(square, side);
		if (target === null) return false;
		return this.isAttackedByPawn(target, side === 'w' ? 'b' : 'w');
	}

	isOutpostSquare(square: number, side: Side): boolean {
		const rank = relRank(square, side);
		if (rank < 4 || rank > 6) return false;
		if (!this.isPawnDefended(square, side)) return false;
		return !this.isAttackedByPawn(square, side === 'w' ? 'b' : 'w');
	}

	isEnPrise(square: number, side: Side): boolean {
		const piece = this.pieceAt(square);
		if (!piece) return false;
		const enemy = side === 'w' ? 'b' : 'w';
		const attackers = this.attackersOf(square, enemy);
		if (attackers.length === 0) return false;
		const defenders = this.attackersOf(square, side);
		if (defenders.length === 0) return true;
		const cheapest = Math.min(
			...attackers.map((attacker) => {
				const attackingPiece = this.pieceAt(attacker);
				return attackingPiece ? PIECE_VALUES[attackingPiece.type] : 0;
			})
		);
		return cheapest < PIECE_VALUES[piece.type];
	}

	hasLuft(side: Side): boolean {
		const kingFile = fileOf(this.kingSquare(side));
		const wing = kingFile >= 4 ? [4, 5, 6, 7] : [0, 1, 2, 3];
		return this.pawns(side).some((pawn) => wing.includes(fileOf(pawn)) && relRank(pawn, side) >= 3);
	}

	backRankWeak(side: Side): boolean {
		const king = this.kingSquare(side);
		const homeRank = side === 'w' ? 0 : 7;
		if (rankOf(king) !== homeRank) return false;
		if (this.hasLuft(side)) return false;
		const enemy = side === 'w' ? 'b' : 'w';
		for (const square of this.piecesFor(enemy)) {
			const piece = this.pieceAt(square);
			if (!piece || (piece.type !== 'r' && piece.type !== 'q')) continue;
			if (rankOf(square) !== homeRank) continue;
			if (this.attacksFrom(square).has(king)) return true;
		}
		return false;
	}

	shieldSquares(side: Side): number[] {
		const king = this.kingSquare(side);
		const file = fileOf(king);
		const rank = rankOf(king) + (side === 'w' ? 1 : -1);
		const squares: number[] = [];
		for (const df of [-1, 0, 1]) {
			if (inBounds(file + df, rank)) squares.push(squareIndex(file + df, rank));
		}
		return squares;
	}

	bishopLongDiagonal(square: number, side: Side): boolean {
		const file = fileOf(square);
		const rank = rankOf(square);
		const onA1H8 = file === rank;
		const onH1A8 = file + rank === 7;
		if (!onA1H8 && !onH1A8) return false;

		let df: number;
		let dr: number;
		if (onA1H8) {
			df = dr = side === 'w' ? 1 : -1;
		} else {
			df = side === 'w' ? -1 : 1;
			dr = side === 'w' ? 1 : -1;
		}

		let nextFile = file + df;
		let nextRank = rank + dr;
		while (inBounds(nextFile, nextRank)) {
			const piece = this.pieceAt(squareIndex(nextFile, nextRank));
			if (piece) return piece.color !== side;
			nextFile += df;
			nextRank += dr;
		}
		return true;
	}

	/** Returns `[pinnedSquare, targetBehind]` pairs. */
	pinInfo(side: Side): Array<[number, number]> {
		const pins: Array<[number, number]> = [];
		for (const square of this.piecesFor(side)) {
			const piece = this.pieceAt(square);
			if (!piece) continue;
			for (const [df, dr] of [
				[1, 0],
				[0, 1],
				[1, 1],
				[1, -1]
			] as const) {
				const forward = this.ray(square, df, dr);
				const backward = this.ray(square, -df, -dr);
				if (forward.length === 0 || backward.length === 0) continue;
				const possibilities = [
					[forward[0], backward[0]],
					[backward[0], forward[0]]
				] as const;
				for (const [sliderEntry, targetEntry] of possibilities) {
					const slider = sliderEntry.piece;
					if (slider.color === side) continue;
					if (!sliderTypes(df, dr).includes(slider.type)) continue;
					if (targetEntry.piece.color !== side) continue;
					if (PIN_VALUES[targetEntry.piece.type] > PIN_VALUES[piece.type]) {
						pins.push([square, targetEntry.square]);
						break;
					}
				}
			}
		}
		return pins;
	}

	/** `[attacker, front, back]` triples for enemy-through-enemy rays. */
	throughAttacks(side: Side): Array<[number, number, number]> {
		const attacks: Array<[number, number, number]> = [];
		for (const square of this.piecesFor(side)) {
			const piece = this.pieceAt(square);
			if (!piece || !SLIDER_TYPES.includes(piece.type)) continue;
			const directions: readonly (readonly [number, number])[] =
				piece.type === 'r'
					? ORTHOGONAL
					: piece.type === 'b'
						? DIAGONAL
						: [...ORTHOGONAL, ...DIAGONAL];
			for (const [df, dr] of directions) {
				const ray = this.ray(square, df, dr);
				if (ray.length < 2) continue;
				if (ray[0].piece.color !== side && ray[1].piece.color !== side) {
					attacks.push([square, ray[0].square, ray[1].square]);
				}
			}
		}
		return attacks;
	}
}

/** Parse and validate a FEN into the extractor's board model. */
export function parseBoard(fen: string): Board {
	return new Board(fen);
}

export type { Move, PieceSymbol, Square };
