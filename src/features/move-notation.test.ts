import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { formatMoveList } from '../lib/chess/notation.js';
import type { GameTree } from '../lib/chess/game-tree.svelte.js';
import { buildTree, findMove, playSan } from './support/tree.js';

const feature = await loadFeature('./move-notation.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Number the main line', ({ Given, When, Then }) => {
		let tree: GameTree;
		let formatted = '';

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		When('the move list is formatted', () => {
			formatted = formatMoveList(tree.root.children);
		});

		Then('it reads {string}', (_ctx, expected: string) => {
			expect(formatted).toBe(expected);
		});
	});

	Scenario("Number a variation that replaces black's move", ({ Given, When, Then, And }) => {
		let tree: GameTree;
		let formatted = '';

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		When('I step back to the position after {string}', (_ctx, san: string) => {
			tree.goTo(findMove(tree, san));
		});

		And('I play {string}', (_ctx, san: string) => {
			playSan(tree, san);
		});

		And('the move list is formatted', () => {
			formatted = formatMoveList(tree.root.children);
		});

		Then('it reads {string}', (_ctx, expected: string) => {
			expect(formatted).toBe(expected);
		});
	});

	Scenario("Number a variation that replaces white's move", ({ Given, When, Then, And }) => {
		let tree: GameTree;
		let formatted = '';

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		When('I step back to the position after {string}', (_ctx, san: string) => {
			tree.goTo(findMove(tree, san));
		});

		And('I play {string}', (_ctx, san: string) => {
			playSan(tree, san);
		});

		And('the move list is formatted', () => {
			formatted = formatMoveList(tree.root.children);
		});

		Then('it reads {string}', (_ctx, expected: string) => {
			expect(formatted).toBe(expected);
		});
	});
});
