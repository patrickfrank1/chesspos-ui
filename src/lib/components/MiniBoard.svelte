<script lang="ts">
	import { Chess } from 'chess.js';
	import { cn } from '#lib/utils.js';

	interface Props {
		fen: string;
		class?: string;
	}

	let { fen, class: className = '' }: Props = $props();

	const GLYPHS: Record<string, string> = {
		k: '♚',
		q: '♛',
		r: '♜',
		b: '♝',
		n: '♞',
		p: '♟'
	};

	let rows = $derived.by(() => {
		try {
			const chess = new Chess(fen);
			return chess.board().map((rank) =>
				rank.map((piece) => ({
					glyph: piece ? GLYPHS[piece.type] : '',
					white: piece?.color === 'w'
				}))
			);
		} catch {
			return Array.from({ length: 8 }, () =>
				Array.from({ length: 8 }, () => ({ glyph: '', white: false }))
			);
		}
	});
</script>

<div
	data-testid="mini-board"
	role="img"
	aria-label={`Chess position ${fen}`}
	class={cn('grid aspect-square w-full grid-cols-8 overflow-hidden rounded-sm border', className)}
>
	{#each rows as row, rankIndex (rankIndex)}
		{#each row as square, fileIndex (fileIndex)}
			<div
				class={cn(
					'flex aspect-square items-center justify-center text-[clamp(0.65rem,2.2vw,1.1rem)] leading-none select-none',
					(fileIndex + rankIndex) % 2 === 0 ? 'bg-board-light' : 'bg-board-dark',
					square.white
						? 'text-white [text-shadow:0_1px_1px_rgb(0_0_0/0.75)]'
						: 'text-neutral-900 [text-shadow:0_1px_1px_rgb(255_255_255/0.55)]'
				)}
			>
				{square.glyph}
			</div>
		{/each}
	{/each}
</div>
