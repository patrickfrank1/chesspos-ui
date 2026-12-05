import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import { GameTree } from '../lib/chess/game-tree.svelte.js';
import { formatMoveList } from '../lib/chess/notation.js';
import { replayPv, replayPvMoves } from '../lib/engine/pv.js';
import { buildTree, findMove } from './support/tree.js';

const feature = await loadFeature('./principal-variation.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Turn an engine line into moves', ({ Given, When, Then, And }) => {
		let fen = '';
		let moves: string[] = [];
		let text = '';

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, line: string) => {
			moves = line.split(' ');
		});

		When('the line is replayed', () => {
			text = replayPv(fen, moves);
		});

		Then('the moves read {string}', (_ctx, expected: string) => {
			expect(text).toBe(expected);
		});
	});

	Scenario('Replay a line that starts with Black', ({ Given, When, Then, And }) => {
		let fen = '';
		let moves: string[] = [];
		let text = '';

		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		And('the engine line {string}', (_ctx, line: string) => {
			moves = line.split(' ');
		});

		When('the line is replayed', () => {
			text = replayPv(fen, moves);
		});

		Then('the moves read {string}', (_ctx, expected: string) => {
			expect(text).toBe(expected);
		});
	});

	Scenario('Turn an engine line into playable moves', ({ Given, When, Then, And }) => {
		let fen = '';
		let uci: string[] = [];
		let played: ReturnType<typeof replayPvMoves> = [];

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, line: string) => {
			uci = line.split(' ');
		});

		When('the line is replayed as moves', () => {
			played = replayPvMoves(fen, uci);
		});

		Then('the moves are {string}', (_ctx, expected: string) => {
			expect(played.map((move) => move.san).join(' ')).toBe(expected);
		});
	});

	Scenario('Copy an engine line into the game tree', ({ Given, When, Then, And }) => {
		let fen = '';
		let uci: string[] = [];
		let tree: GameTree;

		Given('the starting position', () => {
			fen = new Chess().fen();
			tree = new GameTree(fen);
		});

		And('the engine line {string}', (_ctx, line: string) => {
			uci = line.split(' ');
		});

		When('I copy the line into the tree', () => {
			tree.addLine(replayPvMoves(fen, uci));
		});

		Then('the move list reads {string}', (_ctx, expected: string) => {
			expect(formatMoveList(tree.root.children)).toBe(expected);
		});

		And('the current move is none', () => {
			expect(tree.current.move).toBeNull();
		});

		When('I step to the end', () => {
			tree.goToEnd();
		});

		Then('the last move is {string}', (_ctx, expected: string) => {
			expect(tree.current.move?.san).toBe(expected);
		});
	});

	Scenario('Copy a line as a variation at the current position', ({ Given, When, Then, And }) => {
		let tree: GameTree;
		let uci: string[] = [];

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		And('I step back to the position after {string}', (_ctx, san: string) => {
			tree.goTo(findMove(tree, san));
		});

		And('the engine line {string}', (_ctx, line: string) => {
			uci = line.split(' ');
		});

		When('I copy the line into the tree', () => {
			tree.addLine(replayPvMoves(tree.current.fen, uci));
		});

		Then('the move list reads {string}', (_ctx, expected: string) => {
			expect(formatMoveList(tree.root.children)).toBe(expected);
		});

		And('the current move is {string}', (_ctx, expected: string) => {
			expect(tree.current.move?.san).toBe(expected);
		});
	});
});
