<script lang="ts">
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import * as Resizable from '#lib/components/ui/resizable/index.js';

	const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
</script>

<svelte:head>
	<title>Chess position</title>
</svelte:head>

<main class="h-dvh w-full">
	<h1 class="sr-only">Chess position</h1>

	<Resizable.PaneGroup direction="horizontal">
		<Resizable.Pane defaultSize={50} minSize={20} class="min-w-0">
			<div data-testid="left-pane" class="flex h-full flex-col overflow-y-auto">
				<div class="p-4">
					<ChessBoard fen={startFen} />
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
