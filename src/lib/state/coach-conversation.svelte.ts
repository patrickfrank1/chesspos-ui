import type { AnalysisRequest } from '../llm/analysis-cache.js';
import type { ExplanationChat } from '../llm/chat.svelte.js';
import type { EngineContext } from '../llm/context.js';
import type { AnalysisSettingsRequest } from '../llm/settings-request.js';
import type { PositionSearchRequest, PositionSearchResponse } from '../search/types.js';
import {
	VirtualBoard,
	nextVirtualBoardId,
	type VirtualBoardParent
} from './virtual-board.svelte.js';

export interface CreateVirtualBoardInput {
	fen: string;
	label?: string;
	parent?: VirtualBoardParent | null;
}

/**
 * The coach conversation owned by one physical board. Virtual boards are
 * conversation-scoped and disappear when the conversation is reset.
 */
export class CoachConversation {
	private readonly explanation: ExplanationChat;
	virtualBoards = $state<VirtualBoard[]>([]);
	private nextBoardLabelNumber = 1;

	constructor(chat: ExplanationChat) {
		this.explanation = chat;
	}

	get chat() {
		return this.explanation.chat;
	}

	get fallbackMode() {
		return this.explanation.fallbackMode;
	}

	get positionHistory() {
		return this.explanation.positionHistory;
	}

	get toolLimitReached() {
		return this.explanation.toolLimitReached;
	}

	get settingsRequest(): AnalysisSettingsRequest | null {
		return this.explanation.settingsRequest;
	}

	rememberPosition(fen: string, moveHistory: string): void {
		this.explanation.rememberPosition(fen, moveHistory);
	}

	requestAnalysisSettings(request: Omit<AnalysisSettingsRequest, 'id' | 'createdAt'>): void {
		this.explanation.requestAnalysisSettings(request);
	}

	dismissSettingsRequest(): void {
		this.explanation.dismissSettingsRequest();
	}

	beginTurn(): void {
		this.explanation.beginTurn();
	}

	stop(): void {
		this.explanation.stop();
	}

	createVirtualBoard(input: CreateVirtualBoardInput): VirtualBoard {
		const label = input.label?.trim() || `Virtual board ${this.nextBoardLabelNumber}`;
		this.nextBoardLabelNumber += 1;
		const board = new VirtualBoard({
			id: nextVirtualBoardId(),
			label,
			parent: input.parent ?? null,
			fen: input.fen
		});
		this.virtualBoards = [...this.virtualBoards, board];
		return board;
	}

	getVirtualBoard(id: string): VirtualBoard | null {
		return this.virtualBoards.find((board) => board.id === id) ?? null;
	}

	recordVirtualAnalysis(
		boardId: string,
		fen: string,
		request: AnalysisRequest,
		snapshot: EngineContext
	): VirtualBoard | null {
		const board = this.getVirtualBoard(boardId);
		if (!board) return null;
		board.recordAnalysis(fen, request, snapshot);
		return board;
	}

	recordVirtualSearch(
		boardId: string,
		fen: string,
		request: PositionSearchRequest,
		response: PositionSearchResponse,
		source: 'coach' | 'search-tab' = 'coach'
	): VirtualBoard | null {
		const board = this.getVirtualBoard(boardId);
		if (!board) return null;
		board.recordSearch(fen, request, response, source);
		return board;
	}

	reset(): void {
		this.explanation.reset();
		this.virtualBoards = [];
		this.nextBoardLabelNumber = 1;
	}

	dispose(): void {
		this.explanation.stop();
		this.reset();
	}
}
