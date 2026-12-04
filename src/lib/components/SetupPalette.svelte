<script lang="ts">
	import type { PieceSymbol } from 'chess.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import type { CastlingSelection } from '#lib/chess/setup.js';
	import type { SetupPiece } from '#lib/chess/types.js';

	interface Props {
		turn: 'w' | 'b';
		castling: CastlingSelection;
		error: string;
		onPlace: (piece: SetupPiece, square: string) => void;
		onTurnChange: (turn: 'w' | 'b') => void;
		onCastlingChange: (castling: CastlingSelection) => void;
		onClear: () => void;
		onStartPosition: () => void;
		onStart: () => void;
	}

	let {
		turn,
		castling,
		error,
		onPlace,
		onTurnChange,
		onCastlingChange,
		onClear,
		onStartPosition,
		onStart
	}: Props = $props();

	const PIECES: Array<{ type: PieceSymbol; name: string; white: string; black: string }> = [
		{ type: 'k', name: 'king', white: '♔', black: '♚' },
		{ type: 'q', name: 'queen', white: '♕', black: '♛' },
		{ type: 'r', name: 'rook', white: '♖', black: '♜' },
		{ type: 'b', name: 'bishop', white: '♗', black: '♝' },
		{ type: 'n', name: 'knight', white: '♘', black: '♞' },
		{ type: 'p', name: 'pawn', white: '♙', black: '♟' }
	];

	const COLORS: Array<'w' | 'b'> = ['w', 'b'];

	const CASTLING: Array<{ key: keyof CastlingSelection; label: string; short: string }> = [
		{ key: 'K', label: 'White kingside', short: 'K' },
		{ key: 'Q', label: 'White queenside', short: 'Q' },
		{ key: 'k', label: 'Black kingside', short: 'k' },
		{ key: 'q', label: 'Black queenside', short: 'q' }
	];

	let drag = $state<{ piece: SetupPiece; x: number; y: number } | null>(null);

	function glyphFor(piece: SetupPiece): string {
		const entry = PIECES.find((item) => item.type === piece.type);
		return (piece.color === 'w' ? entry?.white : entry?.black) ?? '';
	}

	function startDrag(event: PointerEvent, piece: SetupPiece) {
		event.preventDefault();
		drag = { piece, x: event.clientX, y: event.clientY };
	}

	function handlePointerMove(event: PointerEvent) {
		if (!drag) return;
		drag = { ...drag, x: event.clientX, y: event.clientY };
	}

	function handlePointerUp(event: PointerEvent) {
		const current = drag;
		if (!current) return;
		drag = null;

		const element = document.elementFromPoint(event.clientX, event.clientY);
		const square = element?.closest('[data-square]')?.getAttribute('data-square');
		if (square) onPlace(current.piece, square);
	}

	function handlePointerCancel() {
		drag = null;
	}

	function handleTurnChange(value: string) {
		if (value === 'w' || value === 'b') onTurnChange(value);
	}
</script>

<section data-testid="setup-palette" class="flex flex-col gap-1 rounded-lg border p-2">
	<div class="flex flex-wrap items-center gap-1">
		{#each COLORS as color (color)}
			{#each PIECES as piece (piece.type)}
				<Button
					variant="outline"
					size="icon-sm"
					class="touch-none text-base"
					aria-label={`${color === 'w' ? 'White' : 'Black'} ${piece.name}`}
					data-testid={`palette-${color}${piece.type}`}
					onpointerdown={(event: PointerEvent) => startDrag(event, { type: piece.type, color })}
				>
					{color === 'w' ? piece.white : piece.black}
				</Button>
			{/each}
			{#if color === 'w'}
				<span class="bg-border mx-0.5 h-6 w-px" aria-hidden="true"></span>
			{/if}
		{/each}
	</div>

	<div class="flex flex-wrap items-center gap-4">
		<div class="flex items-center gap-2">
			<span class="text-muted-foreground text-xs">To move</span>
			<ToggleGroup.Root
				type="single"
				variant="outline"
				size="sm"
				value={turn}
				onValueChange={handleTurnChange}
			>
				<ToggleGroup.Item value="w" data-testid="setup-turn-white">White</ToggleGroup.Item>
				<ToggleGroup.Item value="b" data-testid="setup-turn-black">Black</ToggleGroup.Item>
			</ToggleGroup.Root>
		</div>

		<div class="flex items-center gap-2">
			<span class="text-muted-foreground text-xs">Castling</span>
			<div class="flex flex-wrap items-center gap-2">
				{#each CASTLING as right (right.key)}
					<Field.Field orientation="horizontal" class="w-auto gap-1">
						<Checkbox
							id={`castling-${right.key}`}
							data-testid={`setup-castling-${right.key}`}
							aria-label={right.label}
							checked={castling[right.key]}
							onCheckedChange={(checked: boolean) =>
								onCastlingChange({ ...castling, [right.key]: checked })}
						/>
						<Field.Label for={`castling-${right.key}`} class="text-xs font-normal">
							{right.short}
						</Field.Label>
					</Field.Field>
				{/each}
			</div>
		</div>
	</div>

	<div class="flex flex-wrap gap-2">
		<Button variant="outline" size="xs" data-testid="setup-clear" onclick={onClear}>Clear</Button>
		<Button
			variant="outline"
			size="xs"
			data-testid="setup-start-position"
			onclick={onStartPosition}
		>
			Start position
		</Button>
		<Button size="xs" data-testid="setup-start" onclick={onStart}>Start playing</Button>
	</div>

	{#if error}
		<p data-testid="setup-error" class="text-destructive text-xs">{error}</p>
	{/if}

	{#if drag}
		<div
			class="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 text-3xl"
			style:left={`${drag.x}px`}
			style:top={`${drag.y}px`}
			data-testid="palette-ghost"
			aria-hidden="true"
		>
			{glyphFor(drag.piece)}
		</div>
	{/if}
</section>

<svelte:window
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerCancel}
/>
