<script lang="ts">
	import ChessBoard from '#lib/components/ChessBoard.svelte';
</script>

<svelte:head>
	<title>Board preview</title>
</svelte:head>

<main class="mx-auto flex w-full max-w-xl flex-col gap-6 p-6">
	<div class="flex flex-col gap-1">
		<h1 class="text-2xl font-semibold tracking-tight">Board preview</h1>
		<p class="text-muted-foreground text-sm">Starting position rendered with cm-chessboard.</p>
	</div>

	<ChessBoard fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" />
</main>
