export {
	MOTIFS,
	MotifSchema,
	defaultMotifSchema,
	type MotifChannel,
	type MotifKind,
	type MotifScope,
	type MotifSpec,
	type MotifTier,
	type Side
} from './schema.js';

export {
	Board,
	DIAGONAL,
	ORTHOGONAL,
	PIECE_ORDER,
	PIECE_VALUES,
	PIN_VALUES,
	SLIDER_TYPES,
	advanceSquare,
	between,
	fileOf,
	inBounds,
	parseSquare,
	rankOf,
	relRank,
	squareColour,
	squareDistance,
	squareIndex,
	squareName,
	type Piece,
	type PieceType
} from './board.js';

export {
	ENDGAME_KPK,
	ENDGAME_KQK,
	ENDGAME_KRK,
	ENDGAME_MINOR,
	ENDGAME_MINOR_ONLY,
	ENDGAME_NONE,
	ENDGAME_OTHER,
	ENDGAME_PAWN,
	ENDGAME_QUEEN,
	ENDGAME_ROOK,
	KING_KINGSIDE,
	KING_QUEENSIDE,
	PHASE_ENDGAME,
	PHASE_MIDDLEGAME,
	PHASE_OPENING,
	extractFeatures,
	extractMotifRecord,
	type MotifRecord,
	type MotifRecordEntry
} from './extract.js';
