import type { Color, PieceSymbol } from 'chess.js';

export interface BoardMove {
	from: string;
	to: string;
	promotion?: string;
}

export interface LegalMove {
	to: string;
	promotion?: string;
}

export interface SetupPiece {
	type: PieceSymbol;
	color: Color;
}
