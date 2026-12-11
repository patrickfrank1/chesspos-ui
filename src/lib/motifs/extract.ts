/**
 * Reference motif extractor.
 *
 * This is a TypeScript port of `chesspos/src/dataset/motifs.py`. Every value is
 * a deterministic function of the position, so the same FEN always produces
 * the same feature vector.
 */

import {
	Board,
	DIAGONAL,
	ORTHOGONAL,
	PIECE_ORDER,
	PIECE_VALUES,
	SLIDER_TYPES,
	SQUARE_COLOUR_LIGHT,
	advanceSquare,
	between,
	fileOf,
	inBounds,
	rankOf,
	relRank,
	squareColour,
	squareDistance,
	squareIndex,
	type Piece,
	type PieceType
} from './board.js';
import {
	defaultMotifSchema,
	type MotifKind,
	type MotifSchema,
	type MotifTier,
	type Side
} from './schema.js';

export const PHASE_OPENING = 0;
export const PHASE_MIDDLEGAME = 1;
export const PHASE_ENDGAME = 2;

export const KING_QUEENSIDE = 0;
export const KING_KINGSIDE = 1;

export const ENDGAME_NONE = 0;
export const ENDGAME_KQK = 1;
export const ENDGAME_KRK = 2;
export const ENDGAME_KPK = 3;
export const ENDGAME_MINOR_ONLY = 4;
export const ENDGAME_MINOR = 5;
export const ENDGAME_ROOK = 6;
export const ENDGAME_QUEEN = 7;
export const ENDGAME_PAWN = 8;
export const ENDGAME_OTHER = 9;

const PHASE_OPENING_MIN_PIECES = 24;
const PHASE_MIDDLEGAME_MIN_PIECES = 14;
const REDUCED_MATERIAL_MAX_PIECES = 10;

const CENTRE_SQUARES = [27, 28, 35, 36]; // d4, e4, d5, e5

type MotifValues = Record<string, number | readonly number[]>;
type ColourMotifs = Record<Side, MotifValues>;

function opponent(side: Side): Side {
	return side === 'w' ? 'b' : 'w';
}

function kingRing(board: Board, square: number): number[] {
	const file = fileOf(square);
	const rank = rankOf(square);
	const ring: number[] = [];
	for (let df = -1; df <= 1; df += 1) {
		for (let dr = -1; dr <= 1; dr += 1) {
			if (df === 0 && dr === 0) continue;
			if (inBounds(file + df, rank + dr)) ring.push(squareIndex(file + df, rank + dr));
		}
	}
	return ring;
}

function combinations<T>(items: readonly T[]): Array<[T, T]> {
	const pairs: Array<[T, T]> = [];
	for (let first = 0; first < items.length; first += 1) {
		for (let second = first + 1; second < items.length; second += 1) {
			pairs.push([items[first], items[second]]);
		}
	}
	return pairs;
}

class MotifComputer {
	private readonly board: Board;
	private readonly countsBySide: Record<Side, Record<PieceType, number>>;

	constructor(board: Board) {
		this.board = board;
		const emptyCounts = (): Record<PieceType, number> => ({
			p: 0,
			n: 0,
			b: 0,
			r: 0,
			q: 0,
			k: 0
		});
		this.countsBySide = { w: emptyCounts(), b: emptyCounts() };
		for (const side of ['w', 'b'] as const) {
			for (const square of board.piecesFor(side)) {
				const piece = board.pieceAt(square);
				if (piece) this.countsBySide[side][piece.type] += 1;
			}
		}
	}

	private piece(square: number): Piece {
		const piece = this.board.pieceAt(square);
		if (!piece) throw new Error(`No piece on square ${square}`);
		return piece;
	}

	private counts(side: Side): Record<PieceType, number> {
		return this.countsBySide[side];
	}

	// -- A. Material and inventory -----------------------------------------

	materialMotifs(side: Side): MotifValues {
		const own = this.counts(side);
		const enemy = this.counts(opponent(side));
		const total = this.board.materialTotal(side);
		const enemyTotal = this.board.materialTotal(opponent(side));
		const denominator = total + enemyTotal;
		const bishops = this.board.piecesOfType(side, 'b');
		const light = bishops.filter((square) => squareColour(square) === SQUARE_COLOUR_LIGHT).length;
		const rookDiff = own.r - enemy.r;
		const minorDiff = own.n + own.b - enemy.n - enemy.b;
		let exchange = 0;
		if (rookDiff >= 1 && minorDiff <= -1) exchange = 1;
		else if (rookDiff <= -1 && minorDiff >= 1) exchange = 2;

		const kingside = this.board.piecesFor(side).reduce((sum, square) => {
			if (fileOf(square) < 4) return sum;
			const piece = this.piece(square);
			return sum + PIECE_VALUES[piece.type];
		}, 0);
		const queenside = this.board.piecesFor(side).reduce((sum, square) => {
			if (fileOf(square) >= 4) return sum;
			const piece = this.piece(square);
			return sum + PIECE_VALUES[piece.type];
		}, 0);

		return {
			'MAT-01': total,
			'MAT-03': PIECE_ORDER.filter((type) => type !== 'p').reduce(
				(sum, type) => sum + own[type],
				0
			),
			'MAT-04': own.p,
			'MAT-05': PIECE_ORDER.map((type) => own[type]),
			'MAT-06': own.b >= 2 ? 1 : 0,
			'MAT-07': own.b,
			'MAT-08': [light, bishops.length - light],
			'MAT-11': own.n,
			'MAT-12': own.r,
			'MAT-13': own.q,
			'MAT-14': own.r + own.q,
			'MAT-15': own.n + own.b,
			'MAT-16': exchange,
			'MAT-17': own.q >= 1 ? 1 : 0,
			'MAT-18': denominator > 0 ? total / denominator : 0.5,
			'MAT-19': kingside,
			'MAT-20': queenside,
			'MAT-21': own.q >= 2 ? 1 : 0
		};
	}

	// -- B. King safety -----------------------------------------------------

	kingMotifs(side: Side): MotifValues {
		const enemy = opponent(side);
		const king = this.board.kingSquare(side);
		const ring = kingRing(this.board, king);
		const attackers = this.board.attackersOf(king, enemy);
		const attackerTypes: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
		for (const square of attackers) attackerTypes[this.piece(square).type] += 1;
		const attackWeight = attackers.reduce(
			(sum, square) => sum + PIECE_VALUES[this.piece(square).type],
			0
		);
		const nearOwn = this.board
			.piecesFor(side)
			.filter((square) => square !== king && squareDistance(square, king) <= 2).length;
		const nearEnemy = this.board
			.piecesFor(enemy)
			.filter((square) => squareDistance(square, king) <= 2).length;
		const ringOccupied = ring.filter((square) => this.board.pieceAt(square)?.color === side).length;
		const ringAttacked = ring.filter((square) =>
			this.board.attackedUnion(enemy).has(square)
		).length;

		const defendedRing = new Set<number>();
		for (const square of this.board.piecesFor(side)) {
			if (square === king) continue;
			for (const target of this.board.attacksFrom(square)) defendedRing.add(target);
		}
		const pawnDefendedRing = this.board.pawnAttacks(side);
		const holes = ring.filter(
			(square) => this.board.pieceAt(square)?.color !== side && !defendedRing.has(square)
		).length;
		const shield = this.board.shieldSquares(side);
		const shieldPawns = shield.filter((square) => {
			const piece = this.board.pieceAt(square);
			return piece?.type === 'p' && piece.color === side;
		}).length;

		const kingFile = fileOf(king);
		const ownPawnsOnFile = this.board.pawns(side).some((pawn) => fileOf(pawn) === kingFile);
		const enemyPawnsOnFile = this.board.pawns(enemy).some((pawn) => fileOf(pawn) === kingFile);
		const front = advanceSquare(king, side);
		const frontPiece = front === null ? null : this.board.pieceAt(front);
		const frontPawn = frontPiece?.type === 'p' && frontPiece.color === side;
		const enemyAttacks = this.board.attackedUnion(enemy);
		const escape = [...this.board.pseudoMoves(king)].filter(
			(square) => !enemyAttacks.has(square)
		).length;

		const central =
			fileOf(king) >= 2 && fileOf(king) <= 5 && rankOf(king) >= 2 && rankOf(king) <= 5;
		const castled = side === 'w' ? king === 6 || king === 2 : king === 62 || king === 58;
		const home = side === 'w' ? king === 4 || king === 3 : king === 60 || king === 59;
		const onEdge = [0, 7].includes(fileOf(king)) || [0, 7].includes(rankOf(king));
		const sideOfBoard = fileOf(king) >= 4 ? KING_KINGSIDE : KING_QUEENSIDE;
		const queenNear = this.board
			.piecesOfType(side, 'q')
			.some((queen) => squareDistance(queen, king) <= 2);
		const smothered = ring.every((square) => this.board.pieceAt(square)?.color === side);

		return {
			'KIN-01': attackers.length > 0 ? 1 : 0,
			'KIN-02': attackers.length,
			'KIN-03': attackWeight,
			'KIN-04': ['p', 'n', 'b', 'r', 'q'].map((type) => attackerTypes[type as PieceType]),
			'KIN-05': attackers.length >= 2 ? 1 : 0,
			'KIN-06': nearOwn,
			'KIN-07': nearEnemy,
			'KIN-08': ringOccupied,
			'KIN-09': ringAttacked,
			'KIN-10': ring.filter((square) => defendedRing.has(square)).length,
			'KIN-11': ring.filter((square) => pawnDefendedRing.has(square)).length,
			'KIN-12': holes,
			'KIN-13': shieldPawns,
			'KIN-14': shield.length - shieldPawns,
			'KIN-15': castled ? 1 : 0,
			'KIN-16': home ? 1 : 0,
			'KIN-17': central ? 1 : 0,
			'KIN-18': onEdge ? 1 : 0,
			'KIN-19': sideOfBoard,
			'KIN-22': ownPawnsOnFile ? 0 : 1,
			'KIN-23': !ownPawnsOnFile && enemyPawnsOnFile ? 1 : 0,
			'KIN-24': frontPawn ? 1 : 0,
			'KIN-25': this.board.piecesOfType(side, 'r').some((rook) => fileOf(rook) === kingFile)
				? 1
				: 0,
			'KIN-26': this.board
				.piecesFor(enemy)
				.some(
					(square) =>
						fileOf(square) === kingFile &&
						(this.piece(square).type === 'r' || this.piece(square).type === 'q')
				)
				? 1
				: 0,
			'KIN-27': escape,
			'KIN-28': this.board.pseudoMoves(king).size,
			'KIN-29': queenNear ? 1 : 0,
			'KIN-30': this.board.backRankWeak(side) ? 1 : 0,
			'KIN-31': this.board.hasLuft(side) ? 1 : 0,
			'KIN-32': smothered ? 1 : 0
		};
	}

	// -- C. Pawn structure --------------------------------------------------

	private pawnComponents(side: Side): number[] {
		const remaining = new Set(this.board.pawns(side));
		const sizes: number[] = [];
		while (remaining.size > 0) {
			const first = remaining.values().next().value;
			if (first === undefined) break;
			remaining.delete(first);
			const stack = [first];
			let size = 0;
			while (stack.length > 0) {
				const square = stack.pop();
				if (square === undefined) break;
				size += 1;
				const file = fileOf(square);
				const rank = rankOf(square);
				for (const df of [-1, 1]) {
					for (const dr of [-1, 1]) {
						if (!inBounds(file + df, rank + dr)) continue;
						const neighbour = squareIndex(file + df, rank + dr);
						if (remaining.has(neighbour)) {
							remaining.delete(neighbour);
							stack.push(neighbour);
						}
					}
				}
			}
			sizes.push(size);
		}
		return sizes;
	}

	private isCandidatePassed(square: number, side: Side): boolean {
		if (this.board.isPassed(square, side)) return false;
		const file = fileOf(square);
		const rank = rankOf(square);
		const support = this.board
			.pawns(side)
			.filter((pawn) => pawn !== square && Math.abs(fileOf(pawn) - file) <= 1).length;
		let blockers = 0;
		for (const pawn of this.board.pawns(opponent(side))) {
			if (Math.abs(fileOf(pawn) - file) > 1) continue;
			const pawnRank = rankOf(pawn);
			const ahead = side === 'w' ? pawnRank > rank : pawnRank < rank;
			if (ahead) blockers += 1;
		}
		return support >= blockers;
	}

	pawnMotifs(side: Side): MotifValues {
		const enemy = opponent(side);
		const pawns = this.board.pawns(side);
		const enemyPawns = this.board.pawns(enemy);
		const fileCounts = Array.from({ length: 8 }, () => 0);
		for (const pawn of pawns) fileCounts[fileOf(pawn)] += 1;

		const doubled = fileCounts.reduce((sum, count) => sum + Math.max(0, count - 1), 0);
		const isolated = pawns.filter((pawn) => this.board.isIsolated(pawn, side)).length;
		const backward = pawns.filter((pawn) => this.board.isBackward(pawn, side)).length;
		const passed = pawns.filter((pawn) => this.board.isPassed(pawn, side));
		const connected = pawns.filter((pawn) => this.board.isConnected(pawn, side)).length;
		const components = this.pawnComponents(side);
		const chains = components.filter((size) => size >= 2).length;
		const longest = components
			.filter((size) => size >= 2)
			.reduce((max, size) => Math.max(max, size), 0);
		const inChains = components.filter((size) => size >= 2).reduce((sum, size) => sum + size, 0);

		let islands = 0;
		const files = [...new Set(pawns.map((pawn) => fileOf(pawn)))].sort((a, b) => a - b);
		if (files.length > 0) {
			islands = 1;
			for (let index = 1; index < files.length; index += 1) {
				if (files[index] - files[index - 1] > 1) islands += 1;
			}
		}

		const ownQueenside = pawns.filter((pawn) => fileOf(pawn) < 4).length;
		const enemyQueenside = enemyPawns.filter((pawn) => fileOf(pawn) < 4).length;
		const ownKingside = pawns.filter((pawn) => fileOf(pawn) >= 4).length;
		const enemyKingside = enemyPawns.filter((pawn) => fileOf(pawn) >= 4).length;

		const central = pawns.filter(
			(pawn) => [3, 4].includes(fileOf(pawn)) && relRank(pawn, side) === 4
		).length;
		const centralDuo = central === 2;
		const inCentre = pawns.filter((pawn) => CENTRE_SQUARES.includes(pawn)).length;
		const advanced = pawns.filter((pawn) => relRank(pawn, side) >= 5).length;
		const onSeventh = pawns.filter((pawn) => relRank(pawn, side) === 7).length;
		const onSixth = pawns.filter((pawn) => relRank(pawn, side) === 6).length;
		const edge = pawns.filter((pawn) => [0, 7].includes(fileOf(pawn))).length;

		let tension = 0;
		for (const pawn of pawns) {
			const attacked = enemyPawns.some((enemyPawn) => this.board.attacksFrom(enemyPawn).has(pawn));
			const attacksEnemy = [...this.board.attacksFrom(pawn)].some((target) => {
				const piece = this.board.pieceAt(target);
				return piece?.color === enemy && piece.type === 'p';
			});
			if (attacked && attacksEnemy) tension += 1;
		}

		let hangingDuo = 0;
		const rankFour = pawns.filter((pawn) => relRank(pawn, side) === 4);
		for (const [first, second] of combinations(rankFour)) {
			if (
				rankOf(first) === rankOf(second) &&
				Math.abs(fileOf(first) - fileOf(second)) === 1 &&
				!this.board.isPawnDefended(first, side) &&
				!this.board.isPawnDefended(second, side)
			) {
				hangingDuo = 1;
				break;
			}
		}

		let holes = 0;
		for (let square = 0; square < 64; square += 1) {
			const rank = relRank(square, side);
			if (rank < 2 || rank > 6) continue;
			const occupant = this.board.pieceAt(square);
			if (occupant?.color === side) continue;
			const file = fileOf(square);
			const absoluteRank = rankOf(square);
			const canDefend = pawns.some((pawn) => {
				if (Math.abs(fileOf(pawn) - file) !== 1) return false;
				const pawnRank = rankOf(pawn);
				return side === 'w' ? pawnRank < absoluteRank : pawnRank > absoluteRank;
			});
			if (!canDefend) holes += 1;
		}

		const outpost = pawns.some((pawn) => this.board.isOutpostSquare(pawn, side));
		let pawnBreak = 0;
		for (const pawn of pawns) {
			const attacksEnemyPawn = [...this.board.attacksFrom(pawn)].some((target) => {
				const piece = this.board.pieceAt(target);
				return piece?.color === enemy && piece.type === 'p';
			});
			if (attacksEnemyPawn) {
				pawnBreak = 1;
				break;
			}
			const target = advanceSquare(pawn, side);
			if (target === null || this.board.pieceAt(target)) continue;
			const file = fileOf(pawn);
			const remaining = [...pawns, ...enemyPawns].some(
				(other) => fileOf(other) === file && other !== pawn
			);
			if (!remaining) {
				pawnBreak = 1;
				break;
			}
		}

		const enemyKingFile = fileOf(this.board.kingSquare(enemy));
		const storm = pawns.filter(
			(pawn) =>
				relRank(pawn, side) >= 4 &&
				relRank(pawn, side) <= 6 &&
				Math.abs(fileOf(pawn) - enemyKingFile) <= 2
		).length;

		const colourCounts = [0, 0];
		for (const pawn of pawns) colourCounts[squareColour(pawn)] += 1;
		const doubledIsolated = pawns.filter(
			(pawn) => fileCounts[fileOf(pawn)] > 1 && this.board.isIsolated(pawn, side)
		).length;

		const blocking = new Set<number>();
		for (const bishop of this.board.piecesOfType(side, 'b')) {
			for (const pawn of pawns) {
				if (Math.abs(fileOf(bishop) - fileOf(pawn)) === Math.abs(rankOf(bishop) - rankOf(pawn))) {
					blocking.add(pawn);
				}
			}
		}

		const candidates = pawns.filter((pawn) => this.isCandidatePassed(pawn, side)).length;
		const protectedPassed = passed.filter((pawn) => this.board.isPawnDefended(pawn, side)).length;
		let blockedPassed = 0;
		for (const pawn of passed) {
			const target = advanceSquare(pawn, side);
			if (target === null) continue;
			const occupant = this.board.pieceAt(target);
			if (occupant && occupant.color === enemy) blockedPassed += 1;
		}
		const passedRank = passed.reduce((max, pawn) => Math.max(max, relRank(pawn, side)), 0);

		return {
			'PAW-01': isolated,
			'PAW-02': isolated > 0 ? 1 : 0,
			'PAW-03': doubled,
			'PAW-04': doubled > 0 ? 1 : 0,
			'PAW-05': fileCounts.some((count) => count >= 3) ? 1 : 0,
			'PAW-06': backward,
			'PAW-07': passed.length,
			'PAW-08': passedRank,
			'PAW-09': protectedPassed,
			'PAW-10': blockedPassed,
			'PAW-11': candidates,
			'PAW-12': connected,
			'PAW-13': chains,
			'PAW-14': longest,
			'PAW-15': inChains,
			'PAW-16': islands,
			'PAW-17': ownQueenside > enemyQueenside ? 1 : 0,
			'PAW-18': ownKingside > enemyKingside ? 1 : 0,
			'PAW-19': central,
			'PAW-20': centralDuo ? 1 : 0,
			'PAW-21': inCentre,
			'PAW-22': advanced,
			'PAW-23': onSeventh,
			'PAW-24': onSixth,
			'PAW-25': edge,
			'PAW-26': tension,
			'PAW-27': hangingDuo,
			'PAW-28': isolated + doubled + backward,
			'PAW-29': holes,
			'PAW-30': outpost ? 1 : 0,
			'PAW-31': pawnBreak,
			'PAW-32': storm,
			'PAW-33': colourCounts,
			'PAW-34': doubledIsolated,
			'PAW-35': blocking.size
		};
	}

	// -- D. Piece activity and development ---------------------------------

	private onHomeSquare(square: number, side: Side): boolean {
		const file = fileOf(square);
		const rank = rankOf(square);
		const piece = this.piece(square);
		const homeRank = side === 'w' ? 0 : 7;
		switch (piece.type) {
			case 'p':
				return rank === (side === 'w' ? 1 : 6);
			case 'n':
				return rank === homeRank && (file === 1 || file === 6);
			case 'b':
				return rank === homeRank && (file === 2 || file === 5);
			case 'r':
				return rank === homeRank && (file === 0 || file === 7);
			case 'q':
				return rank === homeRank && file === 3;
			case 'k':
				return rank === homeRank && file === 4;
		}
	}

	activityMotifs(side: Side): MotifValues {
		const enemy = opponent(side);
		const knights = this.board.piecesOfType(side, 'n');
		const bishops = this.board.piecesOfType(side, 'b');
		const rooks = this.board.piecesOfType(side, 'r');
		const queens = this.board.piecesOfType(side, 'q');

		const undevelopedKnights = knights.filter((square) => this.onHomeSquare(square, side)).length;
		const undevelopedBishops = bishops.filter((square) => this.onHomeSquare(square, side)).length;

		const knightAttacked = new Map<number, number>();
		const knightValuable = new Map<number, number>();
		let knightValue = 0;
		for (const knight of knights) {
			const attacked = [...this.board.attacksFrom(knight)].filter(
				(target) => this.board.pieceAt(target)?.color === enemy
			);
			const valuable = attacked.filter((target) => PIECE_VALUES[this.piece(target).type] >= 3);
			knightAttacked.set(knight, attacked.length);
			knightValuable.set(knight, valuable.length);
			knightValue += attacked.reduce(
				(sum, target) => sum + PIECE_VALUES[this.piece(target).type],
				0
			);
		}
		let knightFork = 0;
		for (const knight of knights) {
			const attacked = knightAttacked.get(knight) ?? 0;
			const valuable = knightValuable.get(knight) ?? 0;
			const kingAttacked = [...this.board.attacksFrom(knight)].some((target) => {
				const piece = this.board.pieceAt(target);
				return piece?.color === enemy && piece.type === 'k';
			});
			if (valuable >= 2 || (kingAttacked && attacked >= 2)) {
				knightFork = 1;
				break;
			}
		}

		const mobility = this.board.pseudoByType(side);
		const allPawnFiles = new Set([
			...this.board.pawns(side).map(fileOf),
			...this.board.pawns(enemy).map(fileOf)
		]);
		const openFiles = new Set(
			Array.from({ length: 8 }, (_, file) => file).filter((file) => !allPawnFiles.has(file))
		);
		const openRooks = rooks.filter((rook) => openFiles.has(fileOf(rook)));
		const ownPawnFiles = new Set(this.board.pawns(side).map(fileOf));
		const enemyPawnFiles = new Set(this.board.pawns(enemy).map(fileOf));
		const semiOpen = new Set(
			Array.from({ length: 8 }, (_, file) => file).filter(
				(file) => !ownPawnFiles.has(file) && enemyPawnFiles.has(file)
			)
		);
		const doubledRooks = rooks.filter(
			(rook) => rooks.filter((other) => fileOf(other) === fileOf(rook)).length >= 2
		).length;

		let connectedRooks = 0;
		for (const [first, second] of combinations(rooks)) {
			if (rankOf(first) !== rankOf(second)) continue;
			if (!between(first, second).some((square) => this.board.pieceAt(square))) {
				connectedRooks = 1;
				break;
			}
		}

		const passed = this.board.pawns(side).filter((pawn) => this.board.isPassed(pawn, side));
		let rookBehind = 0;
		for (const rook of rooks) {
			const behind = passed.some(
				(pawn) =>
					fileOf(rook) === fileOf(pawn) &&
					(side === 'w' ? rankOf(rook) < rankOf(pawn) : rankOf(rook) > rankOf(pawn))
			);
			if (behind) {
				rookBehind = 1;
				break;
			}
		}

		const enemyKing = this.board.kingSquare(enemy);
		const enemyKingFile = fileOf(enemyKing);
		const enemyKingRank = rankOf(enemyKing);
		const rookOpposite = rooks.some(
			(rook) => fileOf(rook) === enemyKingFile || rankOf(rook) === enemyKingRank
		)
			? 1
			: 0;
		const longDiagonal = bishops.some((bishop) => this.board.bishopLongDiagonal(bishop, side))
			? 1
			: 0;

		let fianchetto = 0;
		for (const bishop of bishops) {
			if (side === 'w' && (bishop === 9 || bishop === 14)) fianchetto = 1;
			if (side === 'b' && (bishop === 49 || bishop === 54)) fianchetto = 1;
			if (fianchetto) break;
		}

		let outsideChain = 0;
		for (const bishop of bishops) {
			const directions: readonly (readonly [number, number])[] =
				side === 'w'
					? [
							[1, 1],
							[1, -1]
						]
					: [
							[-1, 1],
							[-1, -1]
						];
			const blocked = directions.some(([df, dr]) =>
				this.board
					.ray(bishop, df, dr)
					.some((entry) => entry.piece.type === 'p' && entry.piece.color === side)
			);
			if (!blocked) {
				outsideChain = 1;
				break;
			}
		}

		const pawnColours = [0, 0];
		for (const pawn of this.board.pawns(side)) pawnColours[squareColour(pawn)] += 1;
		let goodBishop = 0;
		let badBishop = 0;
		for (const bishop of bishops) {
			const ownColour = squareColour(bishop);
			const opposite = 1 - ownColour;
			if (pawnColours[opposite] > pawnColours[ownColour]) goodBishop = 1;
			if (pawnColours[ownColour] > pawnColours[opposite]) badBishop = 1;
		}

		const homePieces = this.board
			.piecesFor(side)
			.filter(
				(square) => this.piece(square).type !== 'k' && this.onHomeSquare(square, side)
			).length;
		const queenDeveloped = queens.length > 0 && !this.onHomeSquare(queens[0], side) ? 1 : 0;
		const trapped = this.board.piecesFor(side).filter((square) => {
			const piece = this.piece(square);
			return piece.type !== 'p' && piece.type !== 'k' && this.board.pseudoMoves(square).size <= 1;
		}).length;
		const enemyHalf = this.board
			.piecesFor(side)
			.filter((square) => relRank(square, side) >= 5).length;

		const enemyAttacks = this.board.attackedUnion(enemy);
		let undefended = 0;
		let defended = 0;
		for (const square of this.board.piecesFor(side)) {
			if (this.piece(square).type === 'k') continue;
			const attacked = enemyAttacks.has(square);
			const supported = this.board.attackersOf(square, side).length > 0;
			if (attacked && !supported) undefended += 1;
			if (supported) defended += 1;
		}

		let batteries = 0;
		const sliders = this.board
			.piecesFor(side)
			.filter((square) => SLIDER_TYPES.includes(this.piece(square).type));
		for (const [first, second] of combinations(sliders)) {
			const aligned =
				rankOf(first) === rankOf(second) ||
				fileOf(first) === fileOf(second) ||
				Math.abs(fileOf(first) - fileOf(second)) === Math.abs(rankOf(first) - rankOf(second));
			if (!aligned) continue;
			if (!between(first, second).some((square) => this.board.pieceAt(square))) {
				batteries += 1;
			}
		}

		const distancePieces = this.board
			.piecesFor(side)
			.filter((square) => this.piece(square).type !== 'k');
		const averageDistance =
			distancePieces.length > 0
				? distancePieces.reduce((sum, square) => sum + squareDistance(square, enemyKing), 0) /
					distancePieces.length
				: 0;

		return {
			'ACT-01': undevelopedKnights + undevelopedBishops,
			'ACT-02': undevelopedKnights,
			'ACT-03': undevelopedBishops,
			'ACT-04': knights.length + bishops.length - undevelopedKnights - undevelopedBishops,
			'ACT-05': knights.some((knight) => [0, 7].includes(fileOf(knight))) ? 1 : 0,
			'ACT-06': knights.some(
				(knight) => [0, 7].includes(fileOf(knight)) || [0, 7].includes(rankOf(knight))
			)
				? 1
				: 0,
			'ACT-07': knights.some((knight) => relRank(knight, side) === 3) ? 1 : 0,
			'ACT-08': knights.some(
				(knight) =>
					fileOf(knight) >= 2 && fileOf(knight) <= 5 && rankOf(knight) >= 2 && rankOf(knight) <= 5
			)
				? 1
				: 0,
			'ACT-09': knights.some((knight) => this.board.isOutpostSquare(knight, side)) ? 1 : 0,
			'ACT-10': knights.some(
				(knight) =>
					this.board.isOutpostSquare(knight, side) &&
					relRank(knight, side) >= 5 &&
					relRank(knight, side) <= 6
			)
				? 1
				: 0,
			'ACT-11': knights.filter((knight) => (knightAttacked.get(knight) ?? 0) >= 2).length,
			'ACT-12': knights.filter((knight) => (knightValuable.get(knight) ?? 0) >= 2).length,
			'ACT-13': knightValue,
			'ACT-14': knightFork,
			'ACT-15': PIECE_ORDER.map((type) => mobility[type]),
			'ACT-16': PIECE_ORDER.reduce((sum, type) => sum + mobility[type], 0),
			'ACT-17': openRooks.length,
			'ACT-18': rooks.filter((rook) => semiOpen.has(fileOf(rook))).length,
			'ACT-19': openRooks.length,
			'ACT-20': rooks.filter((rook) => relRank(rook, side) === 7).length,
			'ACT-21': doubledRooks,
			'ACT-22': connectedRooks,
			'ACT-23': rookBehind,
			'ACT-24': rookOpposite,
			'ACT-25': longDiagonal,
			'ACT-26': fianchetto,
			'ACT-27': outsideChain,
			'ACT-28': goodBishop,
			'ACT-29': badBishop,
			'ACT-30': homePieces,
			'ACT-31': queenDeveloped,
			'ACT-32': trapped,
			'ACT-33': enemyHalf,
			'ACT-34': undefended,
			'ACT-35': defended,
			'ACT-36': batteries,
			'ACT-37': averageDistance
		};
	}

	// -- E. Lines, files and square control --------------------------------

	lineMotifs(side: Side): MotifValues {
		const enemy = opponent(side);
		const ownPawnFiles = new Set(this.board.pawns(side).map(fileOf));
		const enemyPawnFiles = new Set(this.board.pawns(enemy).map(fileOf));
		const halfOpen = new Set(
			Array.from({ length: 8 }, (_, file) => file).filter(
				(file) => !ownPawnFiles.has(file) && enemyPawnFiles.has(file)
			)
		);
		const openFiles = new Set(
			Array.from({ length: 8 }, (_, file) => file).filter(
				(file) => !ownPawnFiles.has(file) && !enemyPawnFiles.has(file)
			)
		);
		const heavy = this.board
			.piecesFor(side)
			.filter((square) => ['r', 'q'].includes(this.piece(square).type));
		const heavyOpen = heavy.filter((square) => openFiles.has(fileOf(square)));

		const bishops = this.board.piecesOfType(side, 'b');
		let bishopOpen = 0;
		for (const bishop of bishops) {
			const blocked = DIAGONAL.some(([df, dr]) =>
				this.board.ray(bishop, df, dr).some((entry) => entry.piece.type === 'p')
			);
			if (!blocked) bishopOpen += 1;
		}

		const attacked = this.board.attacked(side);
		const colourControl = [0, 0];
		for (const square of attacked) colourControl[squareColour(square)] += 1;
		const pawnColours = [0, 0];
		for (const pawn of this.board.pawns(side)) pawnColours[squareColour(pawn)] += 1;
		let weakColour = 0;
		if (pawnColours[0] > pawnColours[1] && colourControl[1] < colourControl[0]) {
			weakColour = 1;
		}
		if (pawnColours[1] > pawnColours[0] && colourControl[0] < colourControl[1]) {
			weakColour = 1;
		}

		let outposts = 0;
		for (let square = 0; square < 64; square += 1) {
			if (!this.board.pieceAt(square) && this.board.isOutpostSquare(square, side)) {
				outposts += 1;
			}
		}

		const attackerCounts = this.board.attackersBySquare(side).map((attackers) => attackers.length);
		const enemyAttackerCounts = this.board
			.attackersBySquare(enemy)
			.map((attackers) => attackers.length);
		const maxAttackers = attackerCounts.reduce((max, count) => Math.max(max, count), 0);
		const maxDefenders = this.board
			.piecesFor(side)
			.reduce((max, square) => Math.max(max, attackerCounts[square]), 0);
		let maxNet = 0;
		for (let square = 0; square < 64; square += 1) {
			maxNet = Math.max(maxNet, attackerCounts[square] - enemyAttackerCounts[square]);
		}
		const twoPlus = attackerCounts.filter((count) => count >= 2).length;
		const threePlus = attackerCounts.filter((count) => count >= 3).length;
		const controlled = this.board.attacked(side, true).size;

		const pins = this.board.pinInfo(side);
		const pinnedSquares = new Set(pins.map(([square]) => square));
		const pinsToKing = new Set(
			pins.filter(([, target]) => this.piece(target).type === 'k').map(([square]) => square)
		).size;
		const pinsToQueen = new Set(
			pins.filter(([, target]) => this.piece(target).type === 'q').map(([square]) => square)
		).size;
		const through = this.board.throughAttacks(side);
		const skewers = new Set(
			through
				.filter(
					([, front, back]) =>
						PIECE_VALUES[this.piece(front).type] >= PIECE_VALUES[this.piece(back).type]
				)
				.map(([square]) => square)
		).size;
		const xray = new Set(through.map(([square]) => square)).size;

		const enemyKing = this.board.kingSquare(enemy);
		let lineToKing = 0;
		for (const square of this.board.piecesFor(side)) {
			const piece = this.piece(square);
			if (!SLIDER_TYPES.includes(piece.type)) continue;
			const directions: readonly (readonly [number, number])[] =
				piece.type === 'r'
					? ORTHOGONAL
					: piece.type === 'b'
						? DIAGONAL
						: [...ORTHOGONAL, ...DIAGONAL];
			for (const [df, dr] of directions) {
				const ray = this.board.ray(square, df, dr);
				const index = ray.findIndex((entry) => entry.square === enemyKing);
				if (index >= 0 && index <= 1) {
					lineToKing += 1;
					break;
				}
			}
		}

		let discoveredCheck = 0;
		for (const square of this.board.piecesFor(side)) {
			const piece = this.piece(square);
			if (!SLIDER_TYPES.includes(piece.type)) continue;
			const directions: readonly (readonly [number, number])[] =
				piece.type === 'r'
					? ORTHOGONAL
					: piece.type === 'b'
						? DIAGONAL
						: [...ORTHOGONAL, ...DIAGONAL];
			for (const [df, dr] of directions) {
				const ray = this.board.ray(square, df, dr);
				if (ray.length >= 2 && ray[0].piece.color === side && ray[1].square === enemyKing) {
					discoveredCheck = 1;
					break;
				}
			}
			if (discoveredCheck) break;
		}

		const backRank = side === 'w' ? 7 : 0;
		let backRankControl = 0;
		for (const square of heavy) {
			if ([...this.board.attacksFrom(square)].some((target) => rankOf(target) === backRank)) {
				backRankControl = 1;
				break;
			}
		}

		let seventh = 0;
		for (const square of heavy) {
			if (
				relRank(square, side) === 7 ||
				[...this.board.attacksFrom(square)].some((target) => relRank(target, side) === 7)
			) {
				seventh = 1;
				break;
			}
		}

		return {
			'LIN-02': halfOpen.size,
			'LIN-04': new Set(heavyOpen.map(fileOf)).size,
			'LIN-05': heavyOpen.length,
			'LIN-07': bishopOpen,
			'LIN-08': colourControl,
			'LIN-09': weakColour,
			'LIN-10': outposts,
			'LIN-11': maxAttackers,
			'LIN-12': maxDefenders,
			'LIN-13': maxNet,
			'LIN-14': twoPlus,
			'LIN-15': threePlus,
			'LIN-17': controlled,
			'LIN-18': pinnedSquares.size,
			'LIN-19': pinsToKing,
			'LIN-20': pinsToQueen,
			'LIN-21': skewers,
			'LIN-22': xray,
			'LIN-23': lineToKing,
			'LIN-24': discoveredCheck,
			'LIN-25': backRankControl,
			'LIN-26': seventh
		};
	}

	// -- F. Tactics and immediate threats ----------------------------------

	tacticsMotifs(side: Side): MotifValues {
		const enemy = opponent(side);
		const enPrise = this.board
			.piecesFor(side)
			.filter(
				(square) => this.piece(square).type !== 'k' && this.board.isEnPrise(square, side)
			).length;

		let hanging = 0;
		let attackedPieces = 0;
		let defendedUnderAttack = 0;
		for (const square of this.board.piecesFor(side)) {
			const attacked = this.board.attackersOf(square, enemy).length > 0;
			const defended = this.board.attackersOf(square, side).length > 0;
			if (attacked) attackedPieces += 1;
			if (attacked && !defended && this.piece(square).type !== 'k') hanging += 1;
			if (attacked && defended) defendedUnderAttack += 1;
		}

		const attackedQueen = this.board
			.piecesOfType(side, 'q')
			.some((square) => this.board.attackersOf(square, enemy).length > 0)
			? 1
			: 0;
		const attackedRook = this.board
			.piecesOfType(side, 'r')
			.some((square) => this.board.attackersOf(square, enemy).length > 0)
			? 1
			: 0;
		const attackedMinor = [
			...this.board.piecesOfType(side, 'n'),
			...this.board.piecesOfType(side, 'b')
		].some((square) => this.board.attackersOf(square, enemy).length > 0)
			? 1
			: 0;
		const attackedPawns = this.board
			.pawns(side)
			.filter((square) => this.board.attackersOf(square, enemy).length > 0).length;

		let forks = 0;
		for (const square of this.board.piecesFor(side)) {
			if (this.piece(square).type === 'k') continue;
			const targets = [...this.board.attacksFrom(square)].filter(
				(target) => this.board.pieceAt(target)?.color === enemy
			);
			const valuable = targets.filter((target) => PIECE_VALUES[this.piece(target).type] >= 3);
			const kingAttacked = targets.some((target) => this.piece(target).type === 'k');
			if (valuable.length >= 2 || (kingAttacked && targets.length >= 2)) forks += 1;
		}

		let doubleAttacks = 0;
		for (const square of this.board.piecesFor(side)) {
			const targets = [...this.board.attacksFrom(square)].filter(
				(target) => this.board.pieceAt(target)?.color === enemy
			);
			if (targets.length >= 2) doubleAttacks += 1;
		}
		for (const target of this.board.piecesFor(enemy)) {
			if (this.board.attackersOf(target, side).length >= 2) doubleAttacks += 1;
		}

		let discovered = 0;
		for (const square of this.board.piecesFor(side)) {
			const piece = this.piece(square);
			if (!SLIDER_TYPES.includes(piece.type)) continue;
			const directions: readonly (readonly [number, number])[] =
				piece.type === 'r'
					? ORTHOGONAL
					: piece.type === 'b'
						? DIAGONAL
						: [...ORTHOGONAL, ...DIAGONAL];
			for (const [df, dr] of directions) {
				const ray = this.board.ray(square, df, dr);
				if (ray.length >= 2 && ray[0].piece.color === side && ray[1].piece.color === enemy) {
					discovered += 1;
				}
			}
		}

		const attackedOwn = new Set(
			this.board
				.piecesFor(side)
				.filter((square) => this.board.attackersOf(square, enemy).length > 0)
		);
		let overloaded = 0;
		for (const defender of this.board.piecesFor(side)) {
			const defended = [...this.board.attacksFrom(defender)].filter((target) => {
				const piece = this.board.pieceAt(target);
				return attackedOwn.has(target) && target !== defender && piece?.color === side;
			}).length;
			if (defended >= 2) overloaded += 1;
		}

		const threats = this.board
			.piecesFor(enemy)
			.filter(
				(square) => this.piece(square).type !== 'k' && this.board.isEnPrise(square, enemy)
			).length;

		return {
			'TAC-06': enPrise,
			'TAC-07': hanging,
			'TAC-08': attackedPieces,
			'TAC-09': attackedQueen,
			'TAC-10': attackedRook,
			'TAC-11': attackedMinor,
			'TAC-12': attackedPawns,
			'TAC-13': defendedUnderAttack,
			'TAC-14': forks,
			'TAC-15': doubleAttacks,
			'TAC-16': discovered,
			'TAC-17': overloaded,
			'TAC-18': threats,
			'TAC-19': threats - enPrise
		};
	}

	// -- G. Space, centre and geometry -------------------------------------

	spaceMotifs(side: Side): MotifValues {
		const enemy = opponent(side);
		const attacked = this.board.attacked(side);
		const centreControl = CENTRE_SQUARES.filter((square) => attacked.has(square)).length;
		const centreOccupancy = this.board
			.piecesFor(side)
			.filter((square) => CENTRE_SQUARES.includes(square)).length;
		const centrePawns = this.board
			.pawns(side)
			.filter((pawn) => CENTRE_SQUARES.includes(pawn)).length;
		const space = [...this.board.attacked(side, true)].filter(
			(square) => relRank(square, side) >= 5
		).length;
		const enemyHalf = this.board
			.piecesFor(side)
			.filter((square) => relRank(square, side) >= 5).length;
		const penetration = this.board
			.piecesFor(side)
			.filter((square) => relRank(square, side) >= 6).length;
		const kingside = this.board.piecesFor(side).filter((square) => fileOf(square) >= 4).length;
		const queenside = this.board.piecesFor(side).filter((square) => fileOf(square) < 4).length;
		const enemyRing = new Set(kingRing(this.board, this.board.kingSquare(enemy)));
		const kingsideAttackers = this.board
			.piecesFor(side)
			.filter((square) =>
				[...this.board.attacksFrom(square)].some((target) => enemyRing.has(target))
			).length;
		const king = this.board.kingSquare(side);
		const distanceKing = Math.min(...CENTRE_SQUARES.map((square) => squareDistance(king, square)));
		const queens = this.board.piecesOfType(side, 'q');
		const distanceQueen =
			queens.length > 0 ? squareDistance(queens[0], this.board.kingSquare(enemy)) : 0;
		const pieces = this.board.piecesFor(side);
		const pairs = combinations(pieces);
		const compactness =
			pairs.length > 0
				? pairs.reduce((sum, [first, second]) => sum + squareDistance(first, second), 0) /
					pairs.length
				: 0;
		const ranks = Array.from({ length: 8 }, () => 0);
		for (const square of pieces) ranks[relRank(square, side) - 1] += 1;

		return {
			'SPA-01': centreControl,
			'SPA-02': centreOccupancy,
			'SPA-03': centrePawns,
			'SPA-04': space,
			'SPA-06': enemyHalf,
			'SPA-07': penetration,
			'SPA-08': kingside,
			'SPA-09': queenside,
			'SPA-10': kingsideAttackers,
			'SPA-11': distanceKing,
			'SPA-12': distanceQueen,
			'SPA-13': compactness,
			'SPA-14': ranks
		};
	}

	endgameMotifs(side: Side): MotifValues {
		const king = this.board.kingSquare(side);
		const mobility = this.board.pseudoMoves(king).size;
		const distance = Math.min(...CENTRE_SQUARES.map((square) => squareDistance(king, square)));
		return { 'END-09': mobility + Math.max(0, 4 - distance) };
	}

	// -- Assembly ----------------------------------------------------------

	perColour(side: Side): MotifValues {
		return {
			...this.materialMotifs(side),
			...this.kingMotifs(side),
			...this.pawnMotifs(side),
			...this.activityMotifs(side),
			...this.lineMotifs(side),
			...this.tacticsMotifs(side),
			...this.spaceMotifs(side),
			...this.endgameMotifs(side)
		};
	}

	private totalNonKing(): number {
		return this.board
			.piecesFor('w')
			.concat(this.board.piecesFor('b'))
			.filter((square) => this.piece(square).type !== 'k').length;
	}

	private phase(): number {
		const total = this.totalNonKing();
		if (total >= PHASE_OPENING_MIN_PIECES) return PHASE_OPENING;
		if (total >= PHASE_MIDDLEGAME_MIN_PIECES) return PHASE_MIDDLEGAME;
		return PHASE_ENDGAME;
	}

	private endgameType(): number {
		const total = this.totalNonKing();
		if (total >= PHASE_MIDDLEGAME_MIN_PIECES) return ENDGAME_NONE;
		const counts: Record<PieceType, number> = {
			p: 0,
			n: 0,
			b: 0,
			r: 0,
			q: 0,
			k: 0
		};
		for (const side of ['w', 'b'] as const) {
			for (const type of PIECE_ORDER) counts[type] += this.counts(side)[type];
		}
		const queens = counts.q;
		const rooks = counts.r;
		const bishops = counts.b;
		const knights = counts.n;
		const pawns = counts.p;
		const minors = bishops + knights;
		if (queens === 1 && rooks === 0 && minors === 0 && pawns === 0) return ENDGAME_KQK;
		if (rooks === 1 && queens === 0 && minors === 0 && pawns === 0) return ENDGAME_KRK;
		if (pawns === 1 && queens === 0 && rooks === 0 && minors === 0) return ENDGAME_KPK;
		if (queens > 0) return ENDGAME_QUEEN;
		if (rooks > 0) return ENDGAME_ROOK;
		if (pawns > 0 && minors === 0) return ENDGAME_PAWN;
		if (minors === 1 && pawns === 0) return ENDGAME_MINOR_ONLY;
		if (minors > 0) return ENDGAME_MINOR;
		return ENDGAME_OTHER;
	}

	private passedPawnRace(): boolean {
		const white = this.board.pawns('w').some((pawn) => this.board.isPassed(pawn, 'w'));
		const black = this.board.pawns('b').some((pawn) => this.board.isPassed(pawn, 'b'));
		return white && black;
	}

	private pawnRaceTempo(): number {
		const side = this.board.turn;
		const enemy = opponent(side);
		const own = this.board.pawns(side).filter((pawn) => this.board.isPassed(pawn, side));
		const other = this.board.pawns(enemy).filter((pawn) => this.board.isPassed(pawn, enemy));
		if (own.length === 0 || other.length === 0) return 0;
		const ownSteps = Math.min(...own.map((pawn) => 8 - relRank(pawn, side)));
		const otherSteps = Math.min(...other.map((pawn) => 8 - relRank(pawn, enemy)));
		return ownSteps < otherSteps ? 1 : 0;
	}

	private castlingMask(): number {
		let mask = 0;
		if (this.board.castling.includes('K')) mask |= 1;
		if (this.board.castling.includes('Q')) mask |= 2;
		if (this.board.castling.includes('k')) mask |= 4;
		if (this.board.castling.includes('q')) mask |= 8;
		return mask;
	}

	private epClass(): number {
		if (!this.board.hasLegalEnPassant || this.board.epSquare === null) return 0;
		const rank = rankOf(this.board.epSquare);
		if (rank === 2) return 1 + (this.board.epSquare - 16);
		if (rank === 5) return 1 + 8 + (this.board.epSquare - 40);
		return 0;
	}

	private capturedValue(move: { captured?: PieceType; flags: string }): number {
		if (move.flags.includes('e')) return PIECE_VALUES.p;
		if (!move.captured) return 0;
		return PIECE_VALUES[move.captured] ?? 0;
	}

	global(perColour: ColourMotifs): MotifValues {
		const whiteCounts = this.counts('w');
		const blackCounts = this.counts('b');
		const total = this.totalNonKing();
		const whiteBishops = this.board.piecesOfType('w', 'b');
		const blackBishops = this.board.piecesOfType('b', 'b');
		let oppositeBishops = 0;
		let sameBishops = 0;
		if (whiteBishops.length === 1 && blackBishops.length === 1) {
			if (squareColour(whiteBishops[0]) !== squareColour(blackBishops[0])) {
				oppositeBishops = 1;
			} else {
				sameBishops = 1;
			}
		}

		const whiteKing = this.board.kingSquare('w');
		const blackKing = this.board.kingSquare('b');
		const fileGap = Math.abs(fileOf(whiteKing) - fileOf(blackKing));
		const rankGap = Math.abs(rankOf(whiteKing) - rankOf(blackKing));
		const opposition = (fileGap === 0 && rankGap === 2) || (rankGap === 0 && fileGap === 2) ? 1 : 0;

		const pawnFiles = new Set([
			...this.board.pawns('w').map(fileOf),
			...this.board.pawns('b').map(fileOf)
		]);
		const openFiles = Array.from({ length: 8 }, (_, file) => file).filter(
			(file) => !pawnFiles.has(file)
		).length;
		const whitePawnFiles = new Set(this.board.pawns('w').map(fileOf));
		const blackPawnFiles = new Set(this.board.pawns('b').map(fileOf));
		const closedFiles = [...whitePawnFiles].filter((file) => blackPawnFiles.has(file)).length;

		const longDiagonals = [
			Array.from({ length: 8 }, (_, index) => squareIndex(index, index)),
			Array.from({ length: 8 }, (_, index) => squareIndex(7 - index, index))
		];
		const openDiagonals = longDiagonals.filter(
			(diagonal) => !diagonal.some((square) => this.board.pieceAt(square)?.type === 'p')
		).length;

		const contested = [...this.board.attackedUnion('w')].filter((square) =>
			this.board.attackedUnion('b').has(square)
		).length;
		const legal = this.board.legalMoves.length;
		const captures = this.board.legalMoves.filter(
			(move) => move.captured !== undefined || move.flags.includes('e')
		);
		let bestCapture = 0;
		let exchangeAvailable = 0;
		for (const move of captures) {
			const captured = this.capturedValue(move);
			bestCapture = Math.max(bestCapture, captured);
			const attackerValue = PIECE_VALUES[move.piece] ?? 0;
			if (attackerValue <= captured) exchangeAvailable = 1;
		}
		const promotionAvailable = this.board.legalMoves.some((move) => move.promotion !== undefined)
			? 1
			: 0;
		const checkEvasions = this.board.isCheck ? legal : 0;
		const zugzwang = legal <= 3 && !this.board.isCheck && captures.length === 0 ? 1 : 0;

		const queens = whiteCounts.q + blackCounts.q;
		const rooks = whiteCounts.r + blackCounts.r;
		const knights = whiteCounts.n + blackCounts.n;
		const bishops = whiteCounts.b + blackCounts.b;
		const minors = knights + bishops;
		const pawnsCount = whiteCounts.p + blackCounts.p;
		const otherNonKing =
			PIECE_ORDER.filter((type) => type !== 'k' && type !== 'q').reduce(
				(sum, type) => sum + whiteCounts[type] + blackCounts[type],
				0
			) +
			whiteCounts.q +
			blackCounts.q;

		return {
			'MAT-02': (perColour.w['MAT-01'] as number) - (perColour.b['MAT-01'] as number),
			'MAT-09': oppositeBishops,
			'MAT-10': sameBishops,
			'MAT-22': total,
			'KIN-20': opposition,
			'KIN-21': squareDistance(whiteKing, blackKing),
			'LIN-01': openFiles,
			'LIN-03': closedFiles,
			'LIN-06': openDiagonals,
			'LIN-16': contested,
			'TAC-01': legal,
			'TAC-02': captures.length,
			'TAC-03': this.board.checks,
			'TAC-04': this.board.mateInOne ? 1 : 0,
			'TAC-05': bestCapture,
			'TAC-21': exchangeAvailable,
			'TAC-22': promotionAvailable,
			'TAC-23': checkEvasions,
			'TAC-24': zugzwang,
			'SPA-05': (perColour.w['SPA-04'] as number) - (perColour.b['SPA-04'] as number),
			'STA-01': this.board.turn === 'w' ? 0 : 1,
			'STA-02': this.castlingMask(),
			'STA-03': this.epClass(),
			'STA-04': this.phase(),
			'STA-05': this.board.isCheck ? 1 : 0,
			'STA-06': this.board.isCheckmate ? 1 : 0,
			'STA-07': this.board.isStalemate ? 1 : 0,
			'STA-08': this.board.isInsufficientMaterial ? 1 : 0,
			'STA-09':
				this.board.isCheckmate || this.board.isStalemate || this.board.isInsufficientMaterial
					? 1
					: 0,
			'END-01': this.endgameType(),
			'END-02': pawnsCount === 0 ? 1 : 0,
			'END-03': total === 0 ? 1 : 0,
			'END-04': queens === 0 && rooks === 0 && minors > 0 ? 1 : 0,
			'END-05': rooks > 0 && queens === 0 ? 1 : 0,
			'END-06': queens > 0 && total <= REDUCED_MATERIAL_MAX_PIECES ? 1 : 0,
			'END-07':
				whiteCounts.b === 1 &&
				blackCounts.b === 1 &&
				otherNonKing === 2 &&
				squareColour(whiteBishops[0]) !== squareColour(blackBishops[0])
					? 1
					: 0,
			'END-08': this.passedPawnRace() ? 1 : 0,
			'END-10': this.pawnRaceTempo()
		};
	}
}

/**
 * Compute the 426-channel motif vector for a FEN.
 *
 * The returned array is aligned with `schema.featureNames`.
 */
export function extractFeatures(
	fen: string,
	schema: MotifSchema = defaultMotifSchema()
): Float32Array {
	const board = new Board(fen);
	const computer = new MotifComputer(board);
	const perColour: ColourMotifs = {
		w: computer.perColour('w'),
		b: computer.perColour('b')
	};
	const global = computer.global(perColour);
	const values = new Float32Array(schema.nFeatures);

	for (let index = 0; index < schema.channels.length; index += 1) {
		const channel = schema.channels[index];
		const source = channel.scope === 'per_colour' ? perColour[channel.side as Side] : global;
		const raw = source[channel.motifId];
		const value = typeof raw === 'number' ? raw : raw[channel.component];
		if (typeof value !== 'number') {
			throw new Error(`Missing motif value for ${channel.motifId}`);
		}
		values[index] = value;
	}
	return values;
}

export interface MotifRecordEntry {
	id: string;
	name: string;
	description: string;
	kind: MotifKind;
	tier: MotifTier;
	heldOut: boolean;
	global?: number[];
	white?: number[];
	black?: number[];
}

export interface MotifRecord {
	fen: string;
	turn: Side;
	schemaVersion: number;
	motifs: MotifRecordEntry[];
}

function asComponents(value: number | readonly number[]): number[] {
	return typeof value === 'number' ? [value] : [...value];
}

/**
 * Compute the motif vector and return it grouped by motif and colour.
 *
 * This is the JSON-friendly form intended for downstream consumers such as a
 * language-model prompt, where named values are easier to use than a flat
 * 426-element array.
 */
export function extractMotifRecord(
	fen: string,
	schema: MotifSchema = defaultMotifSchema()
): MotifRecord {
	const board = new Board(fen);
	const computer = new MotifComputer(board);
	const perColour: ColourMotifs = {
		w: computer.perColour('w'),
		b: computer.perColour('b')
	};
	const global = computer.global(perColour);

	return {
		fen,
		turn: board.turn,
		schemaVersion: schema.version,
		motifs: schema.motifs.map((motif) => {
			const base = {
				id: motif.id,
				name: motif.name,
				description: motif.description,
				kind: motif.kind,
				tier: motif.tier,
				heldOut: motif.heldOut
			};
			if (motif.scope === 'per_colour') {
				return {
					...base,
					white: asComponents(perColour.w[motif.id]),
					black: asComponents(perColour.b[motif.id])
				};
			}
			return { ...base, global: asComponents(global[motif.id]) };
		})
	};
}
