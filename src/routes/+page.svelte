<script lang="ts">
	import { Chess, type Square } from 'chess.js';
	import { page } from '$app/state';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import * as Resizable from '#lib/components/ui/resizable/index.js';
	import { isValidFen } from '#lib/chess/fen.js';
	import { describeStatus } from '#lib/chess/status.js';
	import type { BoardMove, LegalMove } from '#lib/chess/types.js';

	const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

	const requestedFen = page.url.searchParams.get('fen');
	const startFen = requestedFen && isValidFen(requestedFen) ? requestedFen : START_FEN;

	const chess = new Chess(startFen);

	let fen = $state(chess.fen());
	let lastMove = $state<BoardMove | null>(null);
	let status = $state(describeStatus(chess));

	function legalMovesFrom(square: string): LegalMove[] {
		return chess.moves({ square: square as Square, verbose: true }).map((move) => ({
			to: move.to,
			promotion: move.promotion
		}));
	}

	function playMove(move: BoardMove): boolean {
		try {
			const result = chess.move({ from: move.from, to: move.to, promotion: move.promotion });
			fen = chess.fen();
			lastMove = { from: result.from, to: result.to };
			status = describeStatus(chess);
			return true;
		} catch {
			return false;
		}
	}
</script>

<svelte:head>
	<title>Chess position</title>
</svelte:head>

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

				<div data-testid="import-widget" class="px-4 pb-4"></div>
				<div data-testid="move-history" class="px-4 pb-4"></div>
			</div>
		</Resizable.Pane>

		<Resizable.Handle withHandle />

		<Resizable.Pane defaultSize={50} minSize={20} class="min-w-0">
			<div data-testid="right-pane" class="h-full"></div>
		</Resizable.Pane>
	</Resizable.PaneGroup>
</main>
