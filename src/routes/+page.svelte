<script lang="ts">
	import { Chess, type Square } from 'chess.js';
	import { page } from '$app/state';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import ImportWidget from '#lib/components/ImportWidget.svelte';
	import MoveHistory from '#lib/components/MoveHistory.svelte';
	import * as Resizable from '#lib/components/ui/resizable/index.js';
	import { GameTree } from '#lib/chess/game-tree.svelte.js';
	import { validateFenPosition } from '#lib/chess/fen.js';
	import { describeStatus } from '#lib/chess/status.js';
	import type { BoardMove, LegalMove } from '#lib/chess/types.js';

	const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

	const requestedFen = page.url.searchParams.get('fen');
	const startFen =
		requestedFen && validateFenPosition(requestedFen).valid ? requestedFen : START_FEN;

	const tree = new GameTree(startFen);

	let fen = $derived(tree.current.fen);
	let lastMove = $derived(tree.current.move);
	let status = $derived(describeStatus(new Chess(tree.current.fen)));

	function legalMovesFrom(square: string): LegalMove[] {
		const chess = new Chess(tree.current.fen);
		return chess.moves({ square: square as Square, verbose: true }).map((move) => ({
			to: move.to,
			promotion: move.promotion
		}));
	}

	function playMove(move: BoardMove): boolean {
		const chess = new Chess(tree.current.fen);

		try {
			const result = chess.move({ from: move.from, to: move.to, promotion: move.promotion });
			tree.addMove({
				from: result.from,
				to: result.to,
				promotion: result.promotion,
				san: result.san,
				fen: chess.fen()
			});
			return true;
		} catch {
			return false;
		}
	}

	function importFen(fen: string) {
		tree.reset(fen);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

		const target = event.target;
		if (
			target instanceof Element &&
			target.closest('input, textarea, select, [contenteditable="true"]')
		) {
			return;
		}

		event.preventDefault();

		// The right arrow follows the first child, which is the main line.
		if (event.key === 'ArrowLeft') {
			tree.goBack();
		} else {
			tree.goForward();
		}
	}
</script>

<svelte:head>
	<title>Chess position</title>
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<main class="h-dvh w-full">
	<h1 class="sr-only">Chess position</h1>

	<Resizable.PaneGroup direction="horizontal">
		<Resizable.Pane defaultSize={50} minSize={20} class="min-w-0">
			<div data-testid="left-pane" class="flex h-full flex-col overflow-y-auto">
				<div class="flex flex-col gap-2 p-4">
					<ChessBoard {fen} {lastMove} {legalMovesFrom} onMove={playMove} />
					<p data-testid="game-status" class="text-muted-foreground text-sm" aria-live="polite">
						{status}
					</p>
				</div>

				<div class="px-4 pb-4">
					<ImportWidget onImportFen={importFen} />
				</div>
				<div class="px-4 pb-4">
					<MoveHistory {tree} />
				</div>
			</div>
		</Resizable.Pane>

		<Resizable.Handle withHandle />

		<Resizable.Pane defaultSize={50} minSize={20} class="min-w-0">
			<div data-testid="right-pane" class="h-full"></div>
		</Resizable.Pane>
	</Resizable.PaneGroup>
</main>
