import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { loadDefaultGame } from '../lib/chess/default-game.js';
import { GameTree, type GameNode } from '../lib/chess/game-tree.svelte.js';
import { START_FEN } from '../lib/chess/setup.js';

const feature = await loadFeature('./default-game.feature');

describeFeature(feature, ({ Scenario }) => {
	let tree: GameTree;
	let target: GameNode | null = null;

	Scenario('Select move 23...Qd6', ({ Given, When, Then, And }) => {
		Given('a game tree at the starting position', () => {
			tree = new GameTree(START_FEN);
		});

		When('the default annotated game is loaded', () => {
			target = loadDefaultGame(tree);
		});

		Then('the current move is {string}', (_ctx, san: string) => {
			expect(tree.current.move?.san).toBe(san);
			expect(target).toBe(tree.current);
		});

		And('the current FEN is {string}', (_ctx, fen: string) => {
			expect(tree.current.fen).toBe(fen);
		});

		And('the main line has {int} plies', (_ctx, plies: number) => {
			let node = tree.root;
			let count = 0;
			while (node.children[0]) {
				node = node.children[0];
				count += 1;
			}
			expect(count).toBe(plies);
		});
	});
});
