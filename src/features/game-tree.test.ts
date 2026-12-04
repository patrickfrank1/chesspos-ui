import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { GameTree } from '../lib/chess/game-tree.svelte.js';
import { buildTree, findMove, playSan } from './support/tree.js';

const feature = await loadFeature('./game-tree.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Step through the main line', ({ Given, When, Then }) => {
		let tree: GameTree;

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		When('I step back to the start', () => {
			tree.goToStart();
		});

		Then('the current move is none', () => {
			expect(tree.current.move).toBeNull();
		});

		When('I step forward', () => {
			tree.goForward();
		});

		Then('the current move is {string}', (_ctx, san: string) => {
			expect(tree.current.move?.san).toBe(san);
		});

		When('I step to the end', () => {
			tree.goToEnd();
		});

		Then('the last move is {string}', (_ctx, san: string) => {
			expect(tree.current.move?.san).toBe(san);
		});
	});
	Scenario('Create a variation by stepping back', ({ Given, When, Then, And }) => {
		let tree: GameTree;

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		When('I step back to the position after {string}', (_ctx, san: string) => {
			tree.goTo(findMove(tree, san));
		});

		And('I play {string}', (_ctx, san: string) => {
			playSan(tree, san);
		});

		Then(
			'the position after {string} has {int} continuations',
			(_ctx, san: string, count: number) => {
				expect(findMove(tree, san).children).toHaveLength(count);
			}
		);

		And('the current move is {string}', (_ctx, san: string) => {
			expect(tree.current.move?.san).toBe(san);
		});
	});

	Scenario('Replaying an existing move selects it', ({ Given, When, Then, And }) => {
		let tree: GameTree;

		Given('a tree with the moves {string}', (_ctx, moves: string) => {
			tree = buildTree(moves);
		});

		When('I step back to the position after {string}', (_ctx, san: string) => {
			tree.goTo(findMove(tree, san));
		});

		And('I play {string}', (_ctx, san: string) => {
			playSan(tree, san);
		});

		Then(
			'the position after {string} has {int} continuations',
			(_ctx, san: string, count: number) => {
				expect(findMove(tree, san).children).toHaveLength(count);
			}
		);

		And('the current move is {string}', (_ctx, san: string) => {
			expect(tree.current.move?.san).toBe(san);
		});
	});
});
