import {
	PhysicalBoard,
	type BoardConversationFactory,
	type BoardSource
} from './physical-board.svelte.js';

export const DEFAULT_MAX_OPEN_BOARDS = 5;
export const DEFAULT_MAX_CLOSED_BOARDS = 10;

export interface WorkspaceOptions {
	initial?: BoardSource;
	maxOpenBoards?: number;
	maxClosedBoards?: number;
	conversationFactory?: BoardConversationFactory;
}

/**
 * The workspace owns the open physical boards, the active tab and the bounded
 * recently-closed cache. Closing the last board always leaves a fresh standard
 * starting-position board open.
 */
export class Workspace {
	readonly maxOpenBoards: number;
	readonly maxClosedBoards: number;
	boards = $state<PhysicalBoard[]>([]);
	closedBoards = $state<PhysicalBoard[]>([]);
	activeBoardId = $state('');

	private readonly conversationFactory?: BoardConversationFactory;
	private nextBoardNumber = 1;

	constructor(options: WorkspaceOptions = {}) {
		this.maxOpenBoards = options.maxOpenBoards ?? DEFAULT_MAX_OPEN_BOARDS;
		this.maxClosedBoards = options.maxClosedBoards ?? DEFAULT_MAX_CLOSED_BOARDS;
		this.conversationFactory = options.conversationFactory;
		this.createBoard(options.initial ?? { kind: 'start' });
	}

	get activeBoard(): PhysicalBoard {
		return this.boards.find((board) => board.id === this.activeBoardId) ?? this.boards[0];
	}

	get canCreateBoard(): boolean {
		return this.boards.length < this.maxOpenBoards;
	}

	get canReopenBoard(): boolean {
		return this.boards.length < this.maxOpenBoards && this.closedBoards.length > 0;
	}

	createBoard(source: BoardSource = { kind: 'start' }): PhysicalBoard | null {
		if (!this.canCreateBoard) return null;

		this.clearActivePreview();
		const number = this.nextBoardNumber;
		this.nextBoardNumber += 1;
		const board = new PhysicalBoard({
			id: `board-${number}`,
			title: `Board ${number}`,
			source,
			createConversation: this.conversationFactory
		});
		this.boards = [...this.boards, board];
		this.activeBoardId = board.id;
		return board;
	}

	selectBoard(id: string): void {
		if (id === this.activeBoardId) return;
		if (!this.boards.some((board) => board.id === id)) return;

		this.clearActivePreview();
		this.activeBoardId = id;
	}

	closeBoard(id: string): void {
		const index = this.boards.findIndex((board) => board.id === id);
		if (index === -1) return;

		const board = this.boards[index];
		board.clearPreview();
		const remaining = this.boards.filter((candidate) => candidate.id !== id);
		this.rememberClosed(board);

		if (remaining.length === 0) {
			this.boards = [];
			this.activeBoardId = '';
			this.createBoard();
			return;
		}

		this.boards = remaining;
		if (this.activeBoardId === id) {
			const nextIndex = Math.min(index, remaining.length - 1);
			this.activeBoardId = remaining[nextIndex].id;
		}
	}

	reopenBoard(id: string): PhysicalBoard | null {
		if (!this.canCreateBoard) return null;
		const board = this.closedBoards.find((candidate) => candidate.id === id);
		if (!board) return null;

		this.clearActivePreview();
		this.closedBoards = this.closedBoards.filter((candidate) => candidate.id !== id);
		this.boards = [...this.boards, board];
		this.activeBoardId = board.id;
		return board;
	}

	reopenLastClosed(): PhysicalBoard | null {
		const board = this.closedBoards[0];
		return board ? this.reopenBoard(board.id) : null;
	}

	dispose(): void {
		for (const board of [...this.boards, ...this.closedBoards]) board.dispose();
	}

	private rememberClosed(board: PhysicalBoard): void {
		this.closedBoards = [board, ...this.closedBoards.filter((item) => item.id !== board.id)];
		while (this.closedBoards.length > this.maxClosedBoards) {
			const evicted = this.closedBoards.pop();
			evicted?.dispose();
		}
	}

	private clearActivePreview(): void {
		this.activeBoard?.clearPreview();
	}
}
