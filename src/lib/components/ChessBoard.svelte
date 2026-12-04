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
		lastMove = null
	}: Props = $props();

	let container: HTMLDivElement | undefined = $state();
	let board: Chessboard | undefined;
	let lastFen = '';
	let lastOrientation = '';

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
		if (!board) return;

		board.removeMarkers?.(MARKER_TYPE.square);
		if (!move) return;

		board.addMarker?.(MARKER_TYPE.square, move.from);
		board.addMarker?.(MARKER_TYPE.square, move.to);
	});
</script>

<div class={cn('aspect-square w-full', className)} bind:this={container}></div>
