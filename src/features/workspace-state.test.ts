import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import type { PhysicalBoard } from '../lib/state/physical-board.svelte.js';
import { Workspace } from '../lib/state/workspace.svelte.js';

const feature = await loadFeature('./workspace-state.feature');

describeFeature(feature, ({ Scenario }) => {
	let workspace: Workspace;

	const boardByTitle = (title: string): PhysicalBoard => {
		const board = [...workspace.boards, ...workspace.closedBoards].find(
			(candidate) => candidate.title === title
		);
		if (!board) throw new Error(`No board titled "${title}"`);
		return board;
	};

	const playSan = (san: string) => {
		const board = workspace.activeBoard;
		const chess = new Chess(board.fen);
		const move = chess.move(san);
		expect(board.playMove({ from: move.from, to: move.to, promotion: move.promotion })).toBe(true);
	};

	const switchTo = (title: string) => {
		workspace.selectBoard(boardByTitle(title).id);
	};

	const remember = (fen: string) => {
		workspace.activeBoard.conversation.rememberPosition(fen, '1. e4');
	};

	Scenario('Start with one board at the standard starting position', ({ Given, Then, And }) => {
		Given('a workspace with default board settings', () => {
			workspace = new Workspace();
		});

		Then('there is {int} open board', (_ctx, count: number) => {
			expect(workspace.boards).toHaveLength(count);
		});

		And('the active board tab is {string}', (_ctx, title: string) => {
			expect(workspace.activeBoard.title).toBe(title);
		});

		And('the active board has the FEN {string}', (_ctx, fen: string) => {
			expect(workspace.activeBoard.fen).toBe(fen);
		});
	});

	Scenario('Create a workspace from the default annotated game', ({ Given, Then }) => {
		Given('a workspace whose initial board is the default game', () => {
			workspace = new Workspace({ initial: { kind: 'default-game' } });
		});

		Then('the active board has the FEN {string}', (_ctx, fen: string) => {
			expect(workspace.activeBoard.fen).toBe(fen);
		});
	});

	Scenario('Create new boards up to the open limit', ({ Given, When, Then, And }) => {
		Given('a workspace with a maximum of {int} open boards', (_ctx, max: number) => {
			workspace = new Workspace({ maxOpenBoards: max });
		});

		When('I create a new board', () => {
			workspace.createBoard();
		});

		And('I create another new board', () => {
			workspace.createBoard();
		});

		Then('there are {int} open boards', (_ctx, count: number) => {
			expect(workspace.boards).toHaveLength(count);
		});

		And('the active board tab is {string}', (_ctx, title: string) => {
			expect(workspace.activeBoard.title).toBe(title);
		});

		And('the add board action is unavailable', () => {
			expect(workspace.canCreateBoard).toBe(false);
		});

		When('I try to create a new board', () => {
			workspace.createBoard();
		});

		Then('there are still {int} open boards', (_ctx, count: number) => {
			expect(workspace.boards).toHaveLength(count);
		});
	});

	Scenario('New boards start at the standard starting position', ({ Given, When, Then, And }) => {
		Given('a workspace whose initial board is the default game', () => {
			workspace = new Workspace({ initial: { kind: 'default-game' } });
		});

		When('I create a new board', () => {
			workspace.createBoard();
		});

		Then('the active board has the FEN {string}', (_ctx, fen: string) => {
			expect(workspace.activeBoard.fen).toBe(fen);
		});

		And('the active board has {int} moves', (_ctx, count: number) => {
			expect(workspace.activeBoard.moveList).toHaveLength(count);
		});
	});

	Scenario(
		"Switching boards preserves each board's game and conversation",
		({ Given, When, Then, And }) => {
			Given('a workspace with default board settings', () => {
				workspace = new Workspace();
			});

			When('I play {string} on the active board', (_ctx, san: string) => {
				playSan(san);
			});

			And('I remember the position {string} on the active board', (_ctx, fen: string) => {
				remember(fen);
			});

			And('I create a new board', () => {
				workspace.createBoard();
			});

			Then('the active board has {int} moves', (_ctx, count: number) => {
				expect(workspace.activeBoard.moveList).toHaveLength(count);
			});

			And('the active board has {int} remembered positions', (_ctx, count: number) => {
				expect(workspace.activeBoard.conversation.positionHistory).toHaveLength(count);
			});

			When('I switch to the board tab {string}', (_ctx, title: string) => {
				switchTo(title);
			});

			Then('the active board has 1 move', () => {
				expect(workspace.activeBoard.moveList).toHaveLength(1);
			});

			And('the active board shows the move {string}', (_ctx, san: string) => {
				expect(workspace.activeBoard.tree.current.move?.san).toBe(san);
			});

			And('the active board remembers {string}', (_ctx, fen: string) => {
				expect(workspace.activeBoard.conversation.positionHistory.at(-1)?.fen).toBe(fen);
			});
		}
	);

	Scenario("Switching boards preserves each board's setup draft", ({ Given, When, Then, And }) => {
		Given('a workspace with default board settings', () => {
			workspace = new Workspace();
		});

		When('I enter setup mode on the active board', () => {
			workspace.activeBoard.enterSetup();
		});

		And('I clear the setup board on the active board', () => {
			workspace.activeBoard.clearSetup();
		});

		And('I create a new board', () => {
			workspace.createBoard();
		});

		When('I switch to the board tab {string}', (_ctx, title: string) => {
			switchTo(title);
		});

		Then('the active board is in setup mode', () => {
			expect(workspace.activeBoard.mode).toBe('setup');
		});

		And('the active board has an empty setup position', () => {
			expect(workspace.activeBoard.setupFen.split(' ')[0]).toBe('8/8/8/8/8/8/8/8');
		});
	});

	Scenario('Switching boards clears a preview', ({ Given, When, Then, And }) => {
		Given('a workspace with default board settings', () => {
			workspace = new Workspace();
		});

		When('I preview a line on the active board', () => {
			const board = workspace.activeBoard;
			board.preview = { base: board.fen, multipv: 1, moves: ['e2e4'] };
		});

		And('I create a new board', () => {
			workspace.createBoard();
		});

		Then('the first board has no preview', () => {
			expect(workspace.boards[0].preview).toBeNull();
		});
	});

	Scenario('Close a board and reopen it from recently closed', ({ Given, When, Then, And }) => {
		Given('a workspace with default board settings', () => {
			workspace = new Workspace();
		});

		When('I create a new board', () => {
			workspace.createBoard();
		});

		And('I play {string} on the active board', (_ctx, san: string) => {
			playSan(san);
		});

		And('I close the active board', () => {
			workspace.closeBoard(workspace.activeBoard.id);
		});

		Then('there is {int} open board', (_ctx, count: number) => {
			expect(workspace.boards).toHaveLength(count);
		});

		And('the active board tab is {string}', (_ctx, title: string) => {
			expect(workspace.activeBoard.title).toBe(title);
		});

		And('there is {int} recently closed board', (_ctx, count: number) => {
			expect(workspace.closedBoards).toHaveLength(count);
		});

		When('I reopen the board {string} from the recently closed list', (_ctx, title: string) => {
			const board = workspace.closedBoards.find((candidate) => candidate.title === title);
			if (!board) throw new Error(`No recently closed board titled "${title}"`);
			workspace.reopenBoard(board.id);
		});

		Then('there are {int} open boards', (_ctx, count: number) => {
			expect(workspace.boards).toHaveLength(count);
		});

		And('the active board is {string}', (_ctx, title: string) => {
			expect(workspace.activeBoard.title).toBe(title);
		});

		And('the active board has 1 move', () => {
			expect(workspace.activeBoard.moveList).toHaveLength(1);
		});
	});

	Scenario(
		'Closing the last board replaces it with a fresh board',
		({ Given, When, Then, And }) => {
			Given('a workspace whose initial board is the default game', () => {
				workspace = new Workspace({ initial: { kind: 'default-game' } });
			});

			When('I close the active board', () => {
				workspace.closeBoard(workspace.activeBoard.id);
			});

			Then('there is {int} open board', (_ctx, count: number) => {
				expect(workspace.boards).toHaveLength(count);
			});

			And('the active board tab is {string}', (_ctx, title: string) => {
				expect(workspace.activeBoard.title).toBe(title);
			});

			And('the active board has the FEN {string}', (_ctx, fen: string) => {
				expect(workspace.activeBoard.fen).toBe(fen);
			});

			And('the active board has {int} moves', (_ctx, count: number) => {
				expect(workspace.activeBoard.moveList).toHaveLength(count);
			});

			And('there is {int} recently closed board', (_ctx, count: number) => {
				expect(workspace.closedBoards).toHaveLength(count);
			});
		}
	);

	Scenario('Reopening is blocked at the open board limit', ({ Given, When, Then, And }) => {
		Given('a workspace with a maximum of {int} open boards', (_ctx, max: number) => {
			workspace = new Workspace({ maxOpenBoards: max });
		});

		When('I create a new board', () => {
			workspace.createBoard();
		});

		And('I close the active board', () => {
			workspace.closeBoard(workspace.activeBoard.id);
		});

		And('I create another new board', () => {
			workspace.createBoard();
		});

		When(
			'I try to reopen the board {string} from the recently closed list',
			(_ctx, title: string) => {
				const board = workspace.closedBoards.find((candidate) => candidate.title === title);
				if (!board) throw new Error(`No recently closed board titled "${title}"`);
				expect(workspace.reopenBoard(board.id)).toBeNull();
			}
		);

		Then('there are {int} open boards', (_ctx, count: number) => {
			expect(workspace.boards).toHaveLength(count);
		});
	});

	Scenario(
		'Recently closed boards are evicted in least-recently-used order',
		({ Given, When, Then }) => {
			Given('a workspace with a maximum of {int} closed boards', (_ctx, max: number) => {
				workspace = new Workspace({ maxClosedBoards: max });
			});

			When('I create and close 3 boards in turn', () => {
				// Start with Board 1 open. Each round opens a new board and closes
				// the board that was active before it.
				for (let round = 0; round < 3; round += 1) {
					const previous = workspace.activeBoard;
					workspace.createBoard();
					workspace.closeBoard(previous.id);
				}
			});

			Then('the recently closed board tabs are {string}', (_ctx, titles: string) => {
				expect(workspace.closedBoards.map((board) => board.title).join(', ')).toBe(titles);
			});

			When(
				'I try to reopen the board {string} from the recently closed list',
				(_ctx, title: string) => {
					const board = workspace.closedBoards.find((candidate) => candidate.title === title);
					if (!board) return;
					workspace.reopenBoard(board.id);
				}
			);

			Then('there is {int} open board', (_ctx, count: number) => {
				expect(workspace.boards).toHaveLength(count);
			});
		}
	);
});
