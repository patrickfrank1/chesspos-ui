import { Chess } from 'chess.js';
import { GameTree, type GameNode } from '../../lib/chess/game-tree.svelte.js';

export function playSan(tree: GameTree, san: string): GameNode {
	const chess = new Chess(tree.current.fen);
	const move = chess.move(san);

	return tree.addMove({
		from: move.from,
		to: move.to,
		promotion: move.promotion,
		san: move.san,
		fen: chess.fen()
	});
}

export function buildTree(moves: string): GameTree {
	const tree = new GameTree(new Chess().fen());
	for (const san of moves.split(/\s+/)) {
		playSan(tree, san);
	}
	return tree;
}

export function findMove(tree: GameTree, san: string): GameNode {
	const walk = (node: GameNode): GameNode | undefined => {
		if (node.move?.san === san) return node;
		for (const child of node.children) {
			const found = walk(child);
			if (found) return found;
		}
		return undefined;
	};

	const found = walk(tree.root);
	if (!found) throw new Error(`Move ${san} is not in the tree`);
	return found;
}
