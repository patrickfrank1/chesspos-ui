import { validateFen } from 'chess.js';

export interface FenValidation {
	valid: boolean;
	error?: string;
}

/** Validates a FEN and returns the first problem chess.js reports. */
export function validateFenPosition(fen: string): FenValidation {
	const result = validateFen(fen);
	return result.ok ? { valid: true } : { valid: false, error: result.error };
}
