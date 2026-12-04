<script lang="ts">
	import { untrack } from 'svelte';
	import { Chessboard, COLOR } from 'cm-chessboard/src/Chessboard.js';
	import piecesUrl from 'cm-chessboard/assets/pieces/standard.svg?url';
	import 'cm-chessboard/assets/chessboard.css';
	import { cn } from '#lib/utils.js';

	interface Props {
		fen: string;
		orientation?: 'white' | 'black';
		class?: string;
	}

	let { fen, orientation = 'white', class: className = '' }: Props = $props();

	let container: HTMLDivElement | undefined = $state();
	let board: Chessboard | undefined;
	let lastFen = '';
	let lastOrientation = '';

	$effect(() => {
		if (!container) return;

		const initialFen = untrack(() => fen);
		const initialOrientation = untrack(() => orientation);
		const instance = new Chessboard(container, {
			position: initialFen,
			orientation: initialOrientation === 'black' ? COLOR.black : COLOR.white,
			assetsUrl: '/',
			style: {
				pieces: { file: piecesUrl }
			}
		});

		board = instance;
		lastFen = initialFen;
		lastOrientation = initialOrientation;

		return () => {
			instance.destroy();
			board = undefined;
		};
	});

	$effect(() => {
		if (!board || fen === lastFen) return;
		lastFen = fen;
		void board.setPosition(fen, true);
	});

	$effect(() => {
		if (!board || orientation === lastOrientation) return;
		lastOrientation = orientation;
		void board.setOrientation(orientation === 'black' ? COLOR.black : COLOR.white, true);
	});
</script>

<div class={cn('aspect-square w-full', className)} bind:this={container}></div>
