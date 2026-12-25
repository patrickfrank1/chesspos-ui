import type { AnalysisRequest } from '../llm/analysis-cache.js';
import type { EngineContext } from '../llm/context.js';
import type { PositionSearchMatch, PositionSearchOptions } from './search-store.svelte.js';

export interface VirtualBoardParent {
	kind: 'physical' | 'virtual';
	boardId: string;
	fen: string;
}

export interface VirtualAnalysisRecord {
	fen: string;
	request: AnalysisRequest;
	snapshot: EngineContext;
	createdAt: number;
}

export interface VirtualSearchRecord {
	fen: string;
	options: PositionSearchOptions;
	matches: PositionSearchMatch[];
	createdAt: number;
}

export interface VirtualBoardOptions {
	id: string;
	label: string;
	parent: VirtualBoardParent | null;
	fen: string;
}

let nextVirtualBoardNumber = 0;

export function nextVirtualBoardId(): string {
	nextVirtualBoardNumber += 1;
	return `virtual-${nextVirtualBoardNumber}`;
}

/** A coach-only board, isolated to one conversation and never shown as a tab. */
export class VirtualBoard {
	readonly id: string;
	label: string;
	readonly parent: VirtualBoardParent | null;
	positions = $state<string[]>([]);
	currentFen = $state('');
	analyses = $state<VirtualAnalysisRecord[]>([]);
	searches = $state<VirtualSearchRecord[]>([]);

	constructor(options: VirtualBoardOptions) {
		this.id = options.id;
		this.label = options.label;
		this.parent = options.parent;
		this.currentFen = options.fen;
		this.positions = [options.fen];
	}

	applyFen(fen: string): void {
		if (fen === this.currentFen) return;
		this.currentFen = fen;
		this.positions = [...this.positions, fen];
	}

	recordSearch(fen: string, options: PositionSearchOptions, matches: PositionSearchMatch[]): void {
		this.searches = [...this.searches, { fen, options, matches, createdAt: Date.now() }];
	}

	recordAnalysis(fen: string, request: AnalysisRequest, snapshot: EngineContext): void {
		this.analyses = [...this.analyses, { fen, request, snapshot, createdAt: Date.now() }];
	}

	getAnalysis(fen: string, request: AnalysisRequest): VirtualAnalysisRecord | null {
		return (
			this.analyses.find(
				(record) =>
					record.fen === fen &&
					record.request.engine === request.engine &&
					record.request.network === request.network &&
					record.request.depth === request.depth &&
					record.request.multipv === request.multipv &&
					record.request.hash === request.hash &&
					record.request.threads === request.threads
			) ?? null
		);
	}
}
