import { SvelteMap } from 'svelte/reactivity';

export interface PositionSearchOptions {
	limit?: number;
}

export interface PositionSearchMatch {
	fen: string;
	score?: number;
	label?: string;
}

export interface PositionSearchRecord {
	boardId: string;
	fen: string;
	options: PositionSearchOptions;
	matches: PositionSearchMatch[];
	updatedAt: number;
}

export interface PositionSearchService {
	search(fen: string, options?: PositionSearchOptions): Promise<PositionSearchMatch[]>;
}

export const UNAVAILABLE_SEARCH_SERVICE: PositionSearchService = {
	search: () => Promise.reject(new Error('Position search is not available yet.'))
};

/** Board- and position-scoped search records for the workspace. */
export class SearchStore {
	private readonly records = new SvelteMap<string, PositionSearchRecord>();

	recordPhysical(
		boardId: string,
		fen: string,
		options: PositionSearchOptions,
		matches: PositionSearchMatch[]
	): PositionSearchRecord {
		const record: PositionSearchRecord = {
			boardId,
			fen,
			options,
			matches,
			updatedAt: Date.now()
		};
		this.records.set(recordKey(boardId, fen), record);
		return record;
	}

	getPhysical(boardId: string, fen: string): PositionSearchRecord | null {
		return this.records.get(recordKey(boardId, fen)) ?? null;
	}

	clear(): void {
		this.records.clear();
	}
}

function recordKey(boardId: string, fen: string): string {
	return `${boardId}|${fen}`;
}
