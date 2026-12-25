import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { PhysicalBoard } from '../lib/state/physical-board.svelte.js';
import { Workspace } from '../lib/state/workspace.svelte.js';

const feature = await loadFeature('./board-lifecycle.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function addVirtualBoard(board: PhysicalBoard) {
	return board.conversation.createVirtualBoard({ fen: START_FEN });
}

describeFeature(feature, ({ Scenario }) => {
	let workspace: Workspace;
	let firstBoard: PhysicalBoard;

	Scenario('Reopening a closed board restores its virtual boards', ({ Given, When, Then, And }) => {
		Given('a workspace with a virtual board on the active board', () => {
			workspace = new Workspace();
			addVirtualBoard(workspace.activeBoard);
		});

		When('I close the active board', () => {
			workspace.closeBoard(workspace.activeBoard.id);
		});

		And('I reopen the most recently closed board', () => {
			workspace.reopenLastClosed();
		});

		Then('the active board has {int} virtual board', (_ctx, count: number) => {
			expect(workspace.activeBoard.conversation.virtualBoards).toHaveLength(count);
		});
	});

	Scenario('Evicting a closed board disposes its virtual boards', ({ Given, When, Then }) => {
		Given(
			'a workspace with room for {int} closed board and a virtual board on the active board',
			(_ctx, maxClosed: number) => {
				workspace = new Workspace({ maxClosedBoards: maxClosed });
				firstBoard = workspace.activeBoard;
				addVirtualBoard(firstBoard);
				expect(firstBoard.conversation.virtualBoards).toHaveLength(1);
			}
		);

		When('I open and close two more boards in turn', () => {
			for (let round = 0; round < 2; round += 1) {
				const previous = workspace.activeBoard;
				workspace.createBoard();
				workspace.closeBoard(previous.id);
			}
		});

		Then('the first board has {int} virtual boards', (_ctx, count: number) => {
			expect(firstBoard.conversation.virtualBoards).toHaveLength(count);
		});
	});
});
