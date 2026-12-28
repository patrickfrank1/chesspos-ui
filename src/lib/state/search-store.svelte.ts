import { SvelteMap } from 'svelte/reactivity';
import type {
	PositionSearchRequest,
	PositionSearchResponse,
	SteeringVectorMetadata
} from '../search/types.js';

export type PositionSearchSource = 'search-tab' | 'coach';

export interface PositionSearchRecord {
	boardId: string;
	fen: string;
	request: PositionSearchRequest;
	response: PositionSearchResponse;
	source: PositionSearchSource;
	updatedAt: number;
}

export interface PositionSearchService {
	search(request: PositionSearchRequest, signal?: AbortSignal): Promise<PositionSearchResponse>;
	listAllSteeringVectors?(signal?: AbortSignal): Promise<SteeringVectorMetadata[]>;
}

export const UNAVAILABLE_SEARCH_SERVICE: PositionSearchService = {
	search: () => Promise.reject(new Error('Position search is not available yet.')),
	listAllSteeringVectors: () => Promise.reject(new Error('Position search is not available yet.'))
};

/** Board- and position-scoped search records for the workspace. */
export class SearchStore {
	private readonly records = new SvelteMap<string, PositionSearchRecord>();

	recordPhysical(
		boardId: string,
		fen: string,
		request: PositionSearchRequest,
		response: PositionSearchResponse,
		source: PositionSearchSource = 'search-tab'
	): PositionSearchRecord {
		const record: PositionSearchRecord = {
			boardId,
			fen,
			request,
			response,
			source,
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
