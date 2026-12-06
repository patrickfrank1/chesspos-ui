<script lang="ts">
	import { untrack } from 'svelte';
	import {
		Chessboard,
		COLOR,
		INPUT_EVENT_TYPE,
		type MoveInputEvent
	} from 'cm-chessboard/src/Chessboard.js';
	import { Markers, MARKER_TYPE } from 'cm-chessboard/src/extensions/markers/Markers.js';
	import {
		PromotionDialog,
		PROMOTION_DIALOG_RESULT_TYPE
	} from 'cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js';
	import piecesUrl from 'cm-chessboard/assets/pieces/standard.svg?url';
	import markersUrl from 'cm-chessboard/assets/extensions/markers/markers.svg?url';
	import 'cm-chessboard/assets/chessboard.css';
	import 'cm-chessboard/assets/extensions/markers/markers.css';
	import 'cm-chessboard/assets/extensions/promotion-dialog/promotion-dialog.css';
	import { cn } from '#lib/utils.js';
	import type { BoardMove, LegalMove } from '#lib/chess/types.js';

	interface Props {
		fen: string;
		orientation?: 'white' | 'black';
		class?: string;
		interactive?: boolean;
		movableColor?: 'white' | 'black' | 'both';
		mode?: 'play' | 'setup';
		legalMovesFrom?: (square: string) => LegalMove[];
		onMove?: (move: BoardMove) => boolean;
		onSetupMove?: (move: BoardMove) => void;
		onSetupRemove?: (square: string) => void;
		lastMove?: BoardMove | null;
		highlightSquares?: string[];
		arrows?: { from: string; to: string }[];
	}

	let {
		fen,
		orientation = 'white',
		class: className = '',
		interactive = true,
		movableColor = 'both',
		mode = 'play',
		legalMovesFrom,
		onMove,
		onSetupMove,
		onSetupRemove,
		lastMove = null,
		highlightSquares = [],
		arrows = []
	}: Props = $props();

	let container: HTMLDivElement | undefined = $state();
	let board: Chessboard | undefined;
	let lastFen = '';
	let lastOrientation = '';

	const FILES = 'abcdefgh';
	const arrowMarkerId = `board-arrow-${Math.random().toString(36).slice(2, 10)}`;

	function squarePoint(square: string, side: 'white' | 'black'): { x: number; y: number } | null {
		if (!/^[a-h][1-8]$/.test(square)) return null;
		const file = FILES.indexOf(square[0]);
		const rank = Number(square[1]);
		return side === 'white'
			? { x: file + 0.5, y: 8.5 - rank }
			: { x: 7 - file + 0.5, y: rank - 0.5 };
	}

	function arrowLine(
		from: string,
		to: string,
		side: 'white' | 'black'
	): { x1: number; y1: number; x2: number; y2: number } | null {
		const start = squarePoint(from, side);
		const end = squarePoint(to, side);
		if (!start || !end) return null;
		const dx = end.x - start.x;
		const dy = end.y - start.y;
		const length = Math.hypot(dx, dy);
		if (length === 0) return null;
		const trim = 0.3;
		return {
			x1: start.x + (dx / length) * trim,
			y1: start.y + (dy / length) * trim,
			x2: end.x - (dx / length) * trim,
			y2: end.y - (dy / length) * trim
		};
	}

	let arrowLines = $derived(
		arrows
			.map((arrow) => arrowLine(arrow.from, arrow.to, orientation))
			.filter((line): line is NonNullable<typeof line> => line !== null)
	);

	function handleInput(event: MoveInputEvent) {
		const chessboard = event.chessboard;

		if (mode === 'setup') {
			if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
				return Boolean(event.piece);
			}

			if (event.type === INPUT_EVENT_TYPE.validateMoveInput) {
				const from = event.squareFrom ?? '';
				const to = event.squareTo ?? '';
				if (from && to && from !== to) {
					onSetupMove?.({ from, to });
				}
				return true;
			}

			if (event.type === INPUT_EVENT_TYPE.moveInputCanceled) {
				if (event.reason === 'movedOutOfBoard' && event.squareFrom) {
					onSetupRemove?.(event.squareFrom);
				}
				return;
			}

			return;
		}

		if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
			const moves = legalMovesFrom?.(event.squareFrom ?? '') ?? [];
			chessboard.removeLegalMovesMarkers?.();
			chessboard.addLegalMovesMarkers?.(moves);
			return moves.length > 0;
		}

		if (event.type === INPUT_EVENT_TYPE.validateMoveInput) {
			const from = event.squareFrom ?? '';
			const to = event.squareTo ?? '';
			const moves = (legalMovesFrom?.(from) ?? []).filter((move) => move.to === to);

			if (moves.some((move) => !move.promotion)) {
				return onMove?.({ from, to }) ?? false;
			}

			if (moves.length > 0) {
				const color = event.piece?.charAt(0) ?? COLOR.white;
				chessboard.showPromotionDialog?.(to, color, (result) => {
					if (result.type === PROMOTION_DIALOG_RESULT_TYPE.pieceSelected && result.piece) {
						onMove?.({ from, to, promotion: result.piece.charAt(1) });
					} else {
						void chessboard.setPosition(fen, true);
					}
				});
				return true;
			}

			return false;
		}

		if (
			event.type === INPUT_EVENT_TYPE.moveInputFinished ||
			event.type === INPUT_EVENT_TYPE.moveInputCanceled
		) {
			chessboard.removeLegalMovesMarkers?.();
		}
	}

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
			},
			extensions: [
				{ class: Markers, props: { sprite: markersUrl, autoMarkers: null } },
				{ class: PromotionDialog }
			]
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

	$effect(() => {
		if (!board) return;

		if (!interactive) {
			if (board.isMoveInputEnabled()) board.disableMoveInput();
			return;
		}

		if (board.isMoveInputEnabled()) board.disableMoveInput();
		board.enableMoveInput(
			handleInput,
			movableColor === 'white' ? COLOR.white : movableColor === 'black' ? COLOR.black : undefined
		);
	});

	$effect(() => {
		const move = lastMove;
		const highlights = highlightSquares;
		if (!board) return;

		board.removeMarkers?.(MARKER_TYPE.square);
		if (move) {
			board.addMarker?.(MARKER_TYPE.square, move.from);
			board.addMarker?.(MARKER_TYPE.square, move.to);
		}
		for (const square of highlights) {
			if (/^[a-h][1-8]$/.test(square)) board.addMarker?.(MARKER_TYPE.square, square);
		}
	});
</script>

<div class={cn('relative aspect-square w-full', className)}>
	<div class="h-full w-full" bind:this={container}></div>
	{#if arrowLines.length > 0}
		<svg
			class="pointer-events-none absolute inset-0 h-full w-full"
			viewBox="0 0 8 8"
			aria-hidden="true"
			data-testid="board-arrows"
		>
			<defs>
				<marker
					id={arrowMarkerId}
					viewBox="0 0 10 10"
					refX="8"
					refY="5"
					markerWidth="3"
					markerHeight="3"
					orient="auto"
				>
					<path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b"></path>
				</marker>
			</defs>
			{#each arrowLines as line, index (index)}
				<line
					x1={line.x1}
					y1={line.y1}
					x2={line.x2}
					y2={line.y2}
					stroke="#f59e0b"
					stroke-width="0.14"
					stroke-linecap="round"
					marker-end={`url(#${arrowMarkerId})`}
				></line>
			{/each}
		</svg>
	{/if}
</div>
