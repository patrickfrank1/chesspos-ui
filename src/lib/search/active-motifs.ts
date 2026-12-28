import { extractMotifRecord, type MotifKind } from '#lib/motifs/index.js';

function isActive(kind: MotifKind, values: number[]): boolean {
	if (kind === 'binary') return values.some((value) => value >= 0.5);
	if (kind === 'count') return values.some((value) => value > 0);
	if (kind === 'numeric') return values.some((value) => Math.abs(value) > 1e-9);
	// The backend treats categorical and ordinal features as always active.
	return true;
}

/** Active motif ids for a FEN, matching the backend analyze endpoint. */
export function activeMotifIds(fen: string): string[] {
	const record = extractMotifRecord(fen);
	const active: string[] = [];
	for (const motif of record.motifs) {
		const values = motif.global ?? [...(motif.white ?? []), ...(motif.black ?? [])];
		if (isActive(motif.kind, values)) active.push(motif.id);
	}
	return active;
}
