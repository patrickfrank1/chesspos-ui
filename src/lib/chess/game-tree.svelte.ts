import type { BoardMove } from './types.js';

export interface StoredMove extends BoardMove {
	san: string;
}

export interface GameNode {
	id: number;
	move: StoredMove | null;
	fen: string;
	parent: GameNode | null;
	children: GameNode[];
}

export interface MoveInput extends StoredMove {
	fen: string;
}

let nextId = 0;

/**
 * A move tree rooted at a position. Every node stores the move that led to it,
 * the resulting FEN and its continuations. The first child is the main line.
 */
export class GameTree {
	root = $state<GameNode>({ id: nextId++, move: null, fen: '', parent: null, children: [] });
	current = $state<GameNode>(this.root);

	constructor(fen: string) {
		this.root = { id: nextId++, move: null, fen, parent: null, children: [] };
		this.current = this.root;
	}

	reset(fen: string): void {
		this.root = { id: nextId++, move: null, fen, parent: null, children: [] };
		this.current = this.root;
	}

	get canGoBack(): boolean {
		return this.current.parent !== null;
	}

	get canGoForward(): boolean {
		return this.current.children.length > 0;
	}

	goTo(node: GameNode): void {
		this.current = node;
	}

	goToStart(): void {
		this.current = this.root;
	}

	goBack(): void {
		if (this.current.parent) this.current = this.current.parent;
	}

	goForward(): void {
		const next = this.current.children[0];
		if (next) this.current = next;
	}

	goToEnd(): void {
		let node = this.current;
		while (node.children[0]) node = node.children[0];
		this.current = node;
	}

	addMove(input: MoveInput): GameNode {
		const parent = this.current;
		const existing = parent.children.find((child) => sameMove(child.move, input));

		if (existing) {
			this.current = existing;
			return existing;
		}

		const node: GameNode = {
			id: nextId++,
			move: {
				from: input.from,
				to: input.to,
				promotion: input.promotion,
				san: input.san
			},
			fen: input.fen,
			parent,
			children: []
		};

		parent.children.push(node);
		const added = parent.children[parent.children.length - 1];
		this.current = added;
		return added;
	}

	/**
	 * Adds a whole line as a variation from the current position, reusing moves
	 * that are already there, and leaves the current position unchanged.
	 */
	addLine(inputs: MoveInput[]): GameNode[] {
		const start = this.current;
		const nodes = inputs.map((input) => this.addMove(input));
		this.current = start;
		return nodes;
	}
}

function sameMove(move: StoredMove | null, input: StoredMove): boolean {
	return (
		move !== null &&
		move.from === input.from &&
		move.to === input.to &&
		move.promotion === input.promotion
	);
}
