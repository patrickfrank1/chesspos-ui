import type { GameNode } from './game-tree.svelte.js';

export type MoveToken =
	| { kind: 'move'; key: string; text: string; node: GameNode; spaceBefore: boolean }
	| { kind: 'text'; key: string; text: string; spaceBefore: boolean };

function moveNumber(node: GameNode): { number: number; color: 'w' | 'b' } {
	const [, turn, , , , fullmove] = node.fen.split(' ');
	const fullmoveNumber = Number(fullmove);

	// White's move leaves the full-move number unchanged; black's increments it.
	return turn === 'b'
		? { number: fullmoveNumber, color: 'w' }
		: { number: fullmoveNumber - 1, color: 'b' };
}

/**
 * Turns a move tree into a left-to-right token stream: the main line first,
 * with each variation in parentheses immediately after its main move.
 *
 * White moves always carry a number (`2.`). Black moves carry a number only
 * when they start a variation or the game (`1...`), matching PGN.
 */
export function tokenizeMoveList(nodes: GameNode[]): MoveToken[] {
	const tokens: MoveToken[] = [];

	const spaceBefore = (kind: MoveToken['kind'], text: string): boolean => {
		const previous = tokens[tokens.length - 1];
		return (
			previous !== undefined &&
			!(previous.kind === 'text' && previous.text === '(') &&
			!(kind === 'text' && text === ')')
		);
	};

	const pushText = (key: string, text: string) => {
		tokens.push({ kind: 'text', key, text, spaceBefore: spaceBefore('text', text) });
	};

	const pushMove = (key: string, text: string, node: GameNode) => {
		tokens.push({ kind: 'move', key, text, node, spaceBefore: spaceBefore('move', text) });
	};

	const walk = (siblings: GameNode[], variation: boolean) => {
		const [main, ...alternatives] = siblings;
		if (!main) return;

		const { number, color } = moveNumber(main);
		if (color === 'w' || variation || tokens.length === 0) {
			pushText(`n${main.id}`, color === 'w' ? `${number}.` : `${number}...`);
		}

		pushMove(`m${main.id}`, main.move?.san ?? '', main);

		for (const alternative of alternatives) {
			pushText(`o${alternative.id}`, '(');
			walk([alternative], true);
			pushText(`c${alternative.id}`, ')');
		}

		walk(main.children, false);
	};

	walk(nodes, false);
	return tokens;
}

/** The token stream as one space-separated string, e.g. `1. e4 e5 (1... c5)`. */
export function formatMoveList(nodes: GameNode[]): string {
	return tokenizeMoveList(nodes)
		.map((token, index) => `${index > 0 && token.spaceBefore ? ' ' : ''}${token.text}`)
		.join('');
}
